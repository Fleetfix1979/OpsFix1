import assert from "node:assert/strict";
import test from "node:test";
import { pool } from "@workspace/db";
import { dailyReportWindow, renderDailyReport } from "../src/lib/assistantDailyReportContent";
import { generateDailyAssistantReport, sendDailyAssistantReport } from "../src/lib/assistantDailyReport";
import type { ResendProvider } from "../src/lib/resendProvider";

test("noon Central windows include afternoons and handle daylight-saving changes", () => {
  const cases = [
    ["2026-10-20T17:00:00Z", "2026-10-19T17:00:00.000Z", "2026-10-20T17:00:00.000Z"],
    ["2026-10-20T16:59:59Z", "2026-10-18T17:00:00.000Z", "2026-10-19T17:00:00.000Z"],
    ["2026-11-01T18:00:00Z", "2026-10-31T17:00:00.000Z", "2026-11-01T18:00:00.000Z"],
    ["2026-03-08T17:00:00Z", "2026-03-07T18:00:00.000Z", "2026-03-08T17:00:00.000Z"],
    ["2027-01-01T18:00:00Z", "2026-12-31T18:00:00.000Z", "2027-01-01T18:00:00.000Z"],
  ];
  for (const [now, start, end] of cases) {
    const window = dailyReportWindow(new Date(now!));
    assert.equal(window.start.toISOString(), start);
    assert.equal(window.end.toISOString(), end);
  }
});

test("email escapes user text, includes outcomes and handles empty days", () => {
  const window = dailyReportWindow(new Date("2026-10-20T17:00:00Z"));
  const empty = renderDailyReport("O'Bryan", window, []);
  assert.match(empty.text, /No questions were recorded/);
  const report = renderDailyReport("<company>", window, [
    { userName: "<script>name</script>", question: '<img src=x onerror="bad()"> & hello', outcome: "grounded", askedAt: window.start },
    { userName: "Staff", question: "Question 2", outcome: "web", askedAt: window.start },
    { userName: "Staff", question: "Question 3", outcome: "error", askedAt: window.start },
  ]);
  assert.ok(!report.html.includes("<script>"));
  assert.ok(!report.html.includes("<img"));
  assert.match(report.html, /&lt;company&gt;/);
  assert.match(report.html, /3 questions · 1 company playbook · 1 AI\/web guidance · 1 unresolved/);
  assert.match(report.text, /Question 2/);
  assert.match(report.text, /Question 3/);
});

test("daily delivery is scoped, boundary-correct, snapshot-stable and duplicate-safe", async () => {
  const previousEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";
  // This test runs only through the isolated DB harness. No real provider calls.
  const domain = "obryanautorepair.com";
  const { rows: [target] } = await pool.query(
    "INSERT INTO organizations(name,domain) VALUES('Daily report target',$1) RETURNING id", [domain],
  );
  const { rows: [other] } = await pool.query(
    "INSERT INTO organizations(name) VALUES('Unrelated daily report company') RETURNING id",
  );
  const now = new Date("2026-10-20T17:00:00Z");
  const providerCalls: Parameters<ResendProvider["send"]>[0][] = [];
  let failOnce = true;
  const provider: ResendProvider = {
    async send(input) {
      providerCalls.push(input);
      if (failOnce) { failOnce = false; throw new Error("Connection lost"); }
      return { id: "test-digest-provider-id" };
    },
    async get() { return {}; },
    async cancel() {},
  };
  try {
    await assert.rejects(sendDailyAssistantReport(now), /production-only/);
    await pool.query(
      `INSERT INTO assistant_queries(organization_id,user_name,question,outcome,created_at) VALUES
       ($1,'Target Staff','Before window','grounded','2026-10-19 16:59:59'),
       ($1,'Target Staff','At previous noon','grounded','2026-10-19 17:00:00'),
       ($1,'Target Staff','Afternoon question','web','2026-10-19 22:00:00'),
       ($1,'Target Staff','Before next noon','error','2026-10-20 16:59:59'),
       ($1,'Target Staff','At next noon','grounded','2026-10-20 17:00:00'),
       ($2,'Other Staff','Foreign private question','grounded','2026-10-19 22:00:00')`,
      [target.id, other.id],
    );
    const generated = await generateDailyAssistantReport(now);
    assert.equal(generated.count, 3);
    assert.match(generated.message.text, /At previous noon/);
    assert.match(generated.message.text, /Afternoon question/);
    assert.match(generated.message.text, /Before next noon/);
    assert.ok(!generated.message.text.includes("Foreign private question"));
    assert.ok(!generated.message.text.includes("Before window"));
    assert.ok(!generated.message.text.includes("At next noon"));
    await assert.rejects(sendDailyAssistantReport(now, provider), /not confirmed/);
    // A later query must not change the snapshot used for a provider retry.
    await pool.query(
      "INSERT INTO assistant_queries(organization_id,user_name,question,outcome,created_at) VALUES($1,'Staff','Late record','grounded','2026-10-19 23:00:00')",
      [target.id],
    );
    const results = await Promise.all([
      sendDailyAssistantReport(now, provider), sendDailyAssistantReport(now, provider),
    ]);
    assert.ok(results.every((result) => result.status === "accepted"));
    assert.equal(providerCalls.length, 2); // One failed attempt, one confirmed retry.
    assert.deepEqual(providerCalls[0], providerCalls[1]);
    assert.equal(providerCalls[0]!.to, "sean@obryanautorepair.com");
    assert.ok(!providerCalls[0]!.text.includes("Late record"));
    await sendDailyAssistantReport(now, provider);
    assert.equal(providerCalls.length, 2);

    // Ambiguous acceptance beyond the provider retention window never resends.
    await pool.query(
      `UPDATE assistant_daily_reports SET provider_id=NULL,status='retry',
       first_attempt_at=now()-interval '24 hours' WHERE organization_id=$1`, [target.id],
    );
    assert.equal((await sendDailyAssistantReport(now, provider)).status, "review");
    assert.equal(providerCalls.length, 2);
  } finally {
    process.env.NODE_ENV = previousEnv;
    await pool.query("DELETE FROM organizations WHERE id=ANY($1::int[])", [[target.id, other.id]]);
  }
});
