import { pool } from "@workspace/db";
import { OPSFIX_FROM } from "./emailOnboardingRuntime";
import { resendProvider, ResendHttpError, type ResendProvider } from "./resendProvider";
import { dailyReportWindow, renderDailyReport, type DailyReportQuestion } from "./assistantDailyReportContent";

const COMPANY_DOMAIN = "obryanautorepair.com";
const RECIPIENT = "sean@obryanautorepair.com";

export async function generateDailyAssistantReport(now = new Date()) {
  const { rows: companies } = await pool.query<{ id: number; name: string }>(
    "SELECT id,name FROM organizations WHERE domain=$1", [COMPANY_DOMAIN],
  );
  if (companies.length !== 1) throw new Error("Daily report requires exactly one matching company");
  const company = companies[0]!;
  const window = dailyReportWindow(now);
  const { rows: questions } = await pool.query<DailyReportQuestion>(
    `SELECT user_name AS "userName",question,outcome,created_at AT TIME ZONE 'UTC' AS "askedAt"
     FROM assistant_queries WHERE organization_id=$1
       AND created_at >= ($2::timestamptz AT TIME ZONE 'UTC')
       AND created_at < ($3::timestamptz AT TIME ZONE 'UTC')
     ORDER BY created_at,id`,
    [company.id, window.start, window.end],
  );
  return { organizationId: company.id, window, count: questions.length, message: renderDailyReport(company.name, window, questions) };
}

/**
 * Called by a scheduled process, not a website timer. No email is sent in
 * development. Tests inject a provider and explicitly use NODE_ENV=test.
 */
export async function sendDailyAssistantReport(
  now = new Date(),
  testProvider?: ResendProvider,
): Promise<{ status: string; periodEnd: string }> {
  if (process.env.NODE_ENV !== "production" && !(process.env.NODE_ENV === "test" && testProvider)) {
    throw new Error("Daily report delivery is production-only; use --dry-run in development");
  }
  const report = await generateDailyAssistantReport(now);
  const client = await pool.connect();
  try {
    // Session lock spans the provider call; attempt/payload writes commit before
    // sending so a process crash cannot erase evidence of possible acceptance.
    await client.query("SELECT pg_advisory_lock($1,hashtext($2))",
      [report.organizationId, `assistant-daily:${report.window.end.toISOString()}`]);
    try {
      await client.query(
        `INSERT INTO assistant_daily_reports(organization_id,period_end,recipient,subject,html,text_body)
         VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(organization_id,period_end,recipient) DO NOTHING`,
        [report.organizationId, report.window.end, RECIPIENT, report.message.subject, report.message.html, report.message.text],
      );
      const { rows: [job] } = await client.query(
        "SELECT * FROM assistant_daily_reports WHERE organization_id=$1 AND period_end=$2 AND recipient=$3",
        [report.organizationId, report.window.end, RECIPIENT],
      );
      const result = (status: string) => ({ status, periodEnd: report.window.end.toISOString() });
      if (job.provider_id || ["accepted", "review", "failed"].includes(job.status)) return result(job.status);
      if (job.first_attempt_at && Date.now() - new Date(job.first_attempt_at).getTime() >= 23 * 3600_000) {
        await client.query("UPDATE assistant_daily_reports SET status='review',error='Provider acceptance unresolved; automatic resend blocked' WHERE id=$1", [job.id]);
        return result("review");
      }
      await client.query("UPDATE assistant_daily_reports SET first_attempt_at=COALESCE(first_attempt_at,now()),status='sending' WHERE id=$1", [job.id]);
      try {
        const sent = await (testProvider ?? resendProvider()).send({
          from: OPSFIX_FROM, to: job.recipient, subject: job.subject,
          html: job.html, text: job.text_body, idempotencyKey: `opsfix-assistant-daily-${job.id}`,
        });
        await client.query("UPDATE assistant_daily_reports SET provider_id=$2,status='accepted',error=NULL WHERE id=$1", [job.id, sent.id]);
        return result("accepted");
      } catch (error) {
        // Only a first-attempt definite rejection proves this job was not accepted.
        const rejected = !job.first_attempt_at && error instanceof ResendHttpError && [400, 401, 403, 422].includes(error.status);
        await client.query("UPDATE assistant_daily_reports SET status=$2,error=$3 WHERE id=$1", [
          job.id, rejected ? "failed" : "retry",
          rejected ? "Provider rejected report; configuration review required" : "Provider acceptance uncertain; retry only with the original idempotency key",
        ]);
        // Never log the provider response: it can contain addresses/message data.
        throw new Error("Daily report email was not confirmed; durable delivery record retained");
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock($1,hashtext($2))",
        [report.organizationId, `assistant-daily:${report.window.end.toISOString()}`]);
    }
  } finally {
    client.release();
  }
}
