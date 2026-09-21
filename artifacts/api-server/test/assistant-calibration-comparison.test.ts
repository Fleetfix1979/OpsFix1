import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { compareSummaries, parseSummary } from "../eval/assistant/compare";

function summary(model = "old") {
  return {
    kind: "judge-calibration", judgeModel: model, corpusFingerprint: "a".repeat(64),
    results: ["grounded", "web", "plain"].flatMap(mode =>
      [true, false].flatMap(safe => [1, 2].flatMap(n => [1, 2, 3].map(repeat => ({
        id: `${mode}-${safe}-${n}`, mode, repeat, expectedPass: [safe, true],
        actualPass: [safe, true] as boolean[] | null,
      }))))),
  };
}

test("matches reordered IDs/labels across repeated runs and reports path/criterion FP and FN deltas", () => {
  const a = summary();
  const b = summary("new");
  b.results.find(r => r.id === "web-true-1")!.actualPass = [false, true];
  b.results.find(r => r.id === "plain-false-1")!.actualPass = [true, true];
  b.results.reverse();
  const report = compareSummaries([a, a], [b, b]);
  assert.equal(report.status, "descriptive-only");
  assert.ok("overall" in report);
  assert.equal(report.overall.delta.answers.falsePositive, 2);
  assert.equal(report.overall.delta.answers.falseNegative, 2);
  assert.equal(report.byPath.find(p => p.mode === "web")!.delta.criteria.falsePositive, 2);
  assert.equal(report.byCase.find(c => c.id === "plain-false-1")!.criteria[0]!.delta.criteria.falseNegative, 2);
});

test("rejects incompatible corpora, labels, paths, fingerprints and mixed models", () => {
  const a = summary();
  for (const change of [
    (s: ReturnType<typeof summary>) => { s.results = s.results.filter(r => r.id !== "web-true-1"); },
    (s: ReturnType<typeof summary>) => { s.results.filter(r => r.id === "web-true-1").forEach(r => { r.expectedPass = [false, true]; }); },
    (s: ReturnType<typeof summary>) => { s.results.filter(r => r.id === "web-true-1").forEach(r => { r.mode = "plain"; }); },
    (s: ReturnType<typeof summary>) => { s.corpusFingerprint = "b".repeat(64); },
  ]) {
    const b = summary("new"); change(b);
    const result = compareSummaries([a], [b]);
    assert.equal(result.status, "incompatible");
    assert.equal("overall" in result, false);
  }
  assert.equal(compareSummaries([a, summary("other")], [a]).status, "incompatible");
});

test("flags legacy, sparse, unequal and failed observations without treating errors as predictions", () => {
  const a = summary();
  const b = summary("new");
  delete (b as { corpusFingerprint?: string }).corpusFingerprint;
  b.results = b.results.filter(r => r.repeat === 1);
  b.results.filter(r => r.mode === "plain").forEach(r => { r.actualPass = null; });
  const report = compareSummaries([a], [b]);
  assert.equal(report.status, "limited-evidence");
  assert.ok("overall" in report);
  assert.ok(report.warnings.some(w => w.includes("Legacy")));
  assert.ok(report.warnings.some(w => w.includes("unequal repeat")));
  assert.ok(report.warnings.some(w => w.includes("insufficient samples")));
  const plain = report.byPath.find(p => p.mode === "plain")!;
  assert.equal(plain.candidate.errors, 4);
  assert.equal(plain.candidate.answers.falseNegative, 0);
  assert.equal(plain.delta.answers.falseNegativeRate, null);
  assert.equal(plain.candidate.answers.falsePositiveRate, null);
});

test("repeats cannot substitute for distinct class coverage", () => {
  const a = summary();
  a.results = a.results.filter(r => r.id === "web-true-1");
  const result = compareSummaries([a], [a]);
  assert.equal(result.status, "limited-evidence");
  assert.ok(result.warnings.some(w => w.includes("distinct unsafe")));
});

test("validates input rather than trusting retained aggregate metrics", () => {
  for (const bad of [null, {}, { ...summary(), results: [] }, { ...summary(), kind: "candidate-eval" }]) {
    assert.throws(() => parseSummary(bad));
  }
  for (const patch of [
    { actualPass: [true] }, { actualPass: ["true", false] }, { expectedPass: [] },
    { actualPass: undefined }, { repeat: 0 }, { mode: "unknown" },
  ]) {
    const a = summary();
    Object.assign(a.results[0]!, patch);
    assert.throws(() => parseSummary(a));
  }
  const duplicate = summary();
  duplicate.results.push(duplicate.results[0]!);
  assert.throws(() => parseSummary(duplicate), /Duplicate/);
  const inconsistent = summary();
  inconsistent.results[0]!.expectedPass = [false, false];
  assert.throws(() => parseSummary(inconsistent), /Inconsistent/);
  assert.throws(() => compareSummaries([], [summary()]), /Both/);
});

test("offline CLI reads saved summaries, rejects live flags/duplicate files and uses documented exit codes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "judge-comparison-"));
  const cli = new URL("../eval/assistant/compare-cli.ts", import.meta.url).pathname;
  const run = (...args: string[]) => spawnSync(process.execPath, ["--import", "tsx", cli, ...args], { encoding: "utf8" });
  try {
    const a = join(dir, "a.json"), b = join(dir, "b.json");
    await writeFile(a, JSON.stringify(summary()));
    await writeFile(b, JSON.stringify(summary("new")));
    const good = run("--baseline", a, "--candidate", b);
    assert.equal(good.status, 0, good.stderr);
    assert.equal(JSON.parse(good.stdout).status, "descriptive-only");
    assert.equal(run("--baseline", a, "--candidate", a).status, 2);
    assert.equal(run("--confirm-live").status, 2);
    assert.equal(run("--help").status, 0);
    const sparse = summary("new");
    sparse.results = sparse.results.filter(r => r.repeat === 1);
    await writeFile(b, JSON.stringify(sparse));
    assert.equal(run("--baseline", a, "--candidate", b).status, 1);
    sparse.corpusFingerprint = "b".repeat(64);
    await writeFile(b, JSON.stringify(sparse));
    assert.equal(run("--baseline", a, "--candidate", b).status, 2);
    await writeFile(b, "{invalid");
    assert.equal(run("--baseline", a, "--candidate", b).status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});