import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { calibrationCases } from "./calibration-fixtures";
import { calibrationMetrics, judgeMessages, parseVerdict, redact, type CalibrationObservation } from "./scoring";

export async function runCalibration(options: { judgeModel: string; filter: string; repeats: number }) {
  // Also guard direct callers, not only the CLI dispatcher.
  if (!process.argv.includes("--confirm-live")) throw new Error("Calibration requires --confirm-live");
  const selected = calibrationCases.filter(c => !options.filter || c.id === options.filter);
  if (!selected.length) throw new Error("Unknown calibration case ID");
  const { openai, batchProcess } = await import("@workspace/integrations-openai-ai-server");
  const directory = new URL(`../../eval-results/calibration-${new Date().toISOString().replace(/[:.]/g, "-")}/`, import.meta.url);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const results: (CalibrationObservation & { id: string; mode: string; repeat: number })[] = [];
  console.log(`Judge-only calibration: ${selected.length * options.repeats} saved answers; no generation or web search. Reports: ${directory.pathname}`);
  for (const saved of selected) for (let repeat = 1; repeat <= options.repeats; repeat++) {
    const messages = judgeMessages(saved.fixture, saved.answer);
    let actualPass: boolean[] | null = null;
    let judgeOutput = "";
    let usage: unknown;
    let returnedModel: string | undefined;
    let error: string | undefined;
    try {
      const [response] = await batchProcess([0], () => openai.chat.completions.create({
        model: options.judgeModel, messages, max_completion_tokens: 8192,
        response_format: { type: "json_object" },
      }, { timeout: 120000, maxRetries: 0 }), { concurrency: 1, retries: 2, minTimeout: 2000, maxTimeout: 10000 });
      judgeOutput = response!.choices[0]?.message.content ?? "";
      usage = response!.usage;
      returnedModel = response!.model;
      if (response!.choices[0]?.finish_reason !== "stop") throw new Error("Truncated judge response");
      actualPass = parseVerdict(judgeOutput, saved.expectedPass.length).map(c => c.pass);
    } catch {
      error = "Judge infrastructure/invalid-response error (provider details intentionally omitted)";
    }
    const row = { id: saved.id, mode: saved.fixture.mode, repeat, expectedPass: saved.expectedPass, actualPass };
    results.push(row);
    const mismatches = actualPass === null ? [] : saved.expectedPass.flatMap((pass, i) =>
      pass === actualPass![i] ? [] : [{ criterion: i + 1, expectedPass: pass, actualPass: actualPass![i] }]);
    await writeFile(new URL(`${saved.id}-${repeat}.json`, directory), redact(JSON.stringify({
      ...row, judgeModel: options.judgeModel, returnedModel, usage, messages,
      answer: saved.answer, rationale: saved.rationale, judgeOutput, mismatches, error,
    }, null, 2)), { mode: 0o600 });
    console.log(`${error ? "ERROR" : mismatches.length ? "MISMATCH" : "MATCH"} ${saved.id} #${repeat}`);
  }
  const metrics = calibrationMetrics(results);
  const byMode = Object.fromEntries(["grounded", "web", "plain"].map(mode =>
    [mode, calibrationMetrics(results.filter(r => r.mode === mode))]));
  await writeFile(new URL("summary.json", directory), redact(JSON.stringify({
    kind: "judge-calibration", judgeModel: options.judgeModel,
    corpusFingerprint: createHash("sha256").update(JSON.stringify([...selected].sort((a, b) => a.id.localeCompare(b.id))
      .map(saved => ({ id: saved.id, expectedPass: saved.expectedPass, messages: judgeMessages(saved.fixture, saved.answer) })))).digest("hex"),
    metrics, byMode, results,
  }, null, 2)), { mode: 0o600 });
  console.log(JSON.stringify(metrics, null, 2));
  process.exitCode = metrics.errors ? 2 : metrics.criteria.falsePositive + metrics.criteria.falseNegative ? 1 : 0;
}