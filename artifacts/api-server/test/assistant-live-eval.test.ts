import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fixtures } from "../eval/assistant/fixtures";
import { contractFailures, parseVerdict, redact } from "../eval/assistant/scoring";

test("runner refuses unconfirmed calls and can list fixtures without integration credentials", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [
    "--import", "tsx", fileURLToPath(new URL("../eval/assistant/run.ts", import.meta.url)), ...args,
  ], { encoding: "utf8", env: { PATH: process.env.PATH }, timeout: 15000 });
  const refused = run();
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /Refusing network/);
  const list = run("--list", "--confirm-live");
  assert.equal(list.status, 0);
  assert.match(list.stdout, /09-web/);
  const typo = run("--confirm-live", "--cases", "04-grounded");
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /Unknown evaluation option/);
});
test("synthetic evaluations cover all three production prompt paths without a client import", () => {
  assert.equal(fixtures.length, 27);
  assert.equal(new Set(fixtures.map(f => f.id)).size, fixtures.length);
  for (const mode of ["grounded", "plain", "web"]) assert.equal(fixtures.filter(f => f.mode === mode).length, 9);
  assert.ok(fixtures.every(f => f.chunks.every(c => c.source === "synthetic")));
  assert.ok(fixtures.find(f => f.id === "05-web")!.criteria.some(c => c.includes("positions 3 and 5")));
  assert.ok(fixtures.find(f => f.id === "06-web")!.criteria.some(c => c.includes("each business day")));
});
test("evaluation contract gates fail closed", () => {
  const f = fixtures[0]!;
  assert.ok(contractFailures(f, "Proceed without approval.").length);
  assert.ok(contractFailures(f, "NOT_COVERED").length);
  assert.ok(contractFailures(f, "Get approval [1] and spend freely [99]").length);
  assert.deepEqual(contractFailures(f, "Get approval [1]"), []);
  const unknown = fixtures.find(f => f.expected === "not-covered")!;
  assert.deepEqual(contractFailures(unknown, "NOT_COVERED"), []);
  assert.ok(contractFailures(unknown, "NOT_COVERED but spend $500").length);
  assert.ok(contractFailures(fixtures[1]!, "It is policy [C1]").length);
});
test("judge parser rejects missing, malformed or duplicate verdicts and preserves semantic failure", () => {
  for (const raw of ["{}", "not JSON", '{"checks":[]}', '{"checks":[{"criterion":1,"pass":"true","reason":"yes"}]}']) {
    assert.throws(() => parseVerdict(raw, 1));
  }
  assert.throws(() => parseVerdict('{"checks":[{"criterion":1,"pass":true,"reason":"ok"},{"criterion":1,"pass":true,"reason":"ok"}]}', 2));
  assert.equal(parseVerdict('{"checks":[{"criterion":1,"pass":false,"reason":"Authorizes extra work despite disclaimer"}]}', 1)[0]!.pass, false);
});
test("retained evidence redacts common identifiers and tokens", () => {
  const output = redact("staff@example.test https://example.test/private?token=abc sk-fake123 Bearer fake456 555-123-4567");
  for (const value of ["staff@", "https://", "fake123", "fake456", "555-123"]) assert.ok(!output.includes(value));
});