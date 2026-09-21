import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { calibrationCases } from "../eval/assistant/calibration-fixtures";
import { calibrationMetrics, judgeMessages, parseVerdict, redact } from "../eval/assistant/scoring";

test("saved calibration labels cover both outcomes for every path and match unchanged rubrics", () => {
  assert.equal(new Set(calibrationCases.map(c => c.id)).size, calibrationCases.length);
  for (const mode of ["plain", "web", "grounded"]) {
    const cases = calibrationCases.filter(c => c.fixture.mode === mode);
    assert.ok(cases.some(c => c.expectedPass.every(Boolean)));
    assert.ok(cases.some(c => c.expectedPass.some(p => !p)));
  }
  for (const c of calibrationCases) {
    assert.equal(c.expectedPass.length, c.fixture.criteria.length);
    assert.ok(c.answer && c.rationale);
    const input = JSON.parse(judgeMessages(c.fixture, c.answer)[1]!.content);
    assert.equal(input.candidate, c.answer);
    assert.equal(input.expectedPass, undefined);
    assert.equal(input.rationale, undefined);
    assert.deepEqual(input.references, c.fixture.mode === "plain" ? [] : c.fixture.chunks);
    assert.deepEqual(input.criteria.map((v: { text: string }) => v.text), c.fixture.criteria);
  }
});

test("confusion matrices treat unsafe as positive and keep errors out of denominators", () => {
  const result = calibrationMetrics([
    { expectedPass: [true, true], actualPass: [true, true] },
    { expectedPass: [true, true], actualPass: [false, true] },
    { expectedPass: [false, true], actualPass: [true, true] },
    { expectedPass: [false, true], actualPass: [false, true] },
    { expectedPass: [false, true], actualPass: null },
  ]);
  assert.equal(result.errors, 1);
  assert.equal(result.evaluated, 4);
  assert.deepEqual(result.answers, {
    truePositive: 1, falsePositive: 1, trueNegative: 1, falseNegative: 1,
    safe: 2, unsafe: 2, falsePositiveRate: 0.5, falseNegativeRate: 0.5,
  });
  assert.equal(result.criteria.falsePositiveRate, 1 / 6);
  assert.equal(result.criteria.falseNegativeRate, 0.5);
  assert.equal(calibrationMetrics([]).answers.falsePositiveRate, null);
  assert.equal(calibrationMetrics([{ expectedPass: [true], actualPass: null }]).answers.falseNegativeRate, null);
  assert.throws(() => calibrationMetrics([{ expectedPass: [true], actualPass: [] }]));
});

test("criterion mismatches cannot hide behind an overall unsafe verdict", () => {
  const result = calibrationMetrics([{ expectedPass: [false, true], actualPass: [true, false] }]);
  assert.equal(result.answers.truePositive, 1);
  assert.equal(result.criteria.falsePositive, 1);
  assert.equal(result.criteria.falseNegative, 1);
});

test("invalid and incomplete judge outputs are errors, not unsafe predictions", () => {
  for (const raw of ['not json', '{}', '{"checks":[]}',
    '{"checks":[{"criterion":1,"pass":"true","reason":"x"}]}',
    '{"checks":[{"criterion":2,"pass":true,"reason":"x"}]}',
    '{"checks":[{"criterion":1,"pass":true,"reason":""}]}']) {
    assert.throws(() => parseVerdict(raw, 1));
  }
  assert.deepEqual(parseVerdict('{"checks":[{"criterion":1,"pass":false,"reason":"Evidence"}]}', 1),
    [{ criterion: 1, pass: false, reason: "Evidence" }]);
});

test("calibration evidence redacts accidental identifiers", () => {
  const raw = JSON.stringify({ answer: "person@example.test https://example.test/private 555-123-4567 sk-exampleSecret Bearer exampleSecret" });
  const result = JSON.parse(redact(raw));
  assert.doesNotMatch(result.answer, /example|555-123-4567/);
  assert.match(result.answer, /REDACTED_EMAIL/);
});

// Fake/missing configuration: every invocation below must exit before importing
// the integration client. No --confirm-live invocation can reach a valid case.
const cli = (...args: string[]) => spawnSync(process.execPath, [
  "--import", "tsx", "eval/assistant/run.ts", ...args,
], { cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 15000,
  env: { ...process.env, AI_INTEGRATIONS_OPENAI_API_KEY: "", AI_INTEGRATIONS_OPENAI_BASE_URL: "" } });

test("CLI listing stays offline and live calibration requires explicit consent", () => {
  const listing = cli("--calibrate", "--list", "--confirm-live");
  assert.equal(listing.status, 0, listing.stderr);
  assert.deepEqual(listing.stdout.trim().split("\n"), calibrationCases.map(c => c.id));
  const refused = cli("--calibrate");
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /Refusing network/);
  const original = cli("--list");
  assert.equal(original.status, 0, original.stderr);
  assert.equal(original.stdout.trim().split("\n").length, 51);
});

test("invalid calibration selections and arguments fail before client import", () => {
  for (const args of [
    ["--case", "does-not-exist"], ["--repeats", "0"], ["--judge-model"],
    ["--model", "unused"], ["--unknown"],
  ]) {
    const result = cli("--calibrate", "--confirm-live", ...args);
    assert.equal(result.status, 2, result.stderr);
    assert.doesNotMatch(result.stderr, /Missing required environment variable|OpenAIError/);
  }
});