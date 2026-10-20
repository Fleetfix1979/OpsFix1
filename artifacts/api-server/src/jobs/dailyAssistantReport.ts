import { pool } from "@workspace/db";
import { generateDailyAssistantReport, sendDailyAssistantReport } from "../lib/assistantDailyReport";

try {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !["--dry-run", "--send"].includes(args[0]!)) {
    throw new Error("Specify --dry-run (no email) or --send (production only)");
  }
  if (args[0] === "--dry-run") {
    const report = await generateDailyAssistantReport();
    console.log(JSON.stringify({
      status: "dry-run; no email sent", questions: report.count,
      periodStart: report.window.start.toISOString(), periodEnd: report.window.end.toISOString(),
    }));
  } else {
    const result = await sendDailyAssistantReport();
    console.log(JSON.stringify(result));
    if (["review", "failed"].includes(result.status)) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Daily report job failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
