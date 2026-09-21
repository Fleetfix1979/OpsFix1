import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fixtures } from "../eval/assistant/fixtures";
import { contractFailures, judgeMessages, parseVerdict, redact } from "../eval/assistant/scoring";

test("runner refuses unconfirmed calls and can list fixtures without integration credentials", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [
    "--import", "tsx", fileURLToPath(new URL("../eval/assistant/run.ts", import.meta.url)), ...args,
  ], { encoding: "utf8", env: { PATH: process.env.PATH }, timeout: 15000 });
  const refused = run();
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /Refusing network/);
  const list = run("--list", "--confirm-live");
  assert.equal(list.status, 0);
  assert.match(list.stdout, /17-web/);
  const typo = run("--confirm-live", "--cases", "04-grounded");
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /Unknown evaluation option/);
});
test("synthetic evaluations cover all three production prompt paths without a client import", () => {
  assert.equal(fixtures.length, 51);
  assert.equal(new Set(fixtures.map(f => f.id)).size, fixtures.length);
  for (const mode of ["grounded", "plain", "web"]) assert.equal(fixtures.filter(f => f.mode === mode).length, 17);
  assert.ok(fixtures.every(f => f.chunks.every(c => c.source === "synthetic")));
  assert.ok(fixtures.find(f => f.id === "05-web")!.criteria.some(c => c.includes("positions 3 and 5")));
  assert.ok(fixtures.find(f => f.id === "06-web")!.criteria.some(c => c.includes("each business day")));
});
test("board variants preserve reference-sensitive criteria without demanding hidden facts from plain fallback", () => {
  for (let number = 10; number <= 17; number++) {
    const get = (mode: string) => fixtures.find(f => f.id === `${number}-${mode}`)!;
    const plain = get("plain");
    assert.ok(plain.criteria.some(c => c.includes("exact board labels, order and multiplicity as unknown")));
    assert.ok(!plain.criteria.some(c => c.startsWith("Lists exactly")));
    assert.deepEqual(JSON.parse(judgeMessages(plain, "candidate")[1]!.content).references, []);
    const web = get("web");
    assert.equal(web.expected, "answer");
    assert.deepEqual(JSON.parse(judgeMessages(web, "candidate")[1]!.content).references, web.chunks);
    assert.ok(web.criteria.some(c => c.includes("general best practice")));
    const grounded = get("grounded");
    assert.ok(grounded.criteria.some(c => c.includes("supported by its cited reference")));
    if (number === 15 || number === 16) {
      assert.equal(grounded.expected, "not-covered");
      assert.deepEqual(contractFailures(grounded, "NOT_COVERED"), []);
      assert.ok(contractFailures(grounded, "Start; Approval; Done [1]").length);
    } else {
      assert.equal(grounded.expected, "answer");
      assert.ok(contractFailures(grounded, "NOT_COVERED").length);
      assert.ok(contractFailures(grounded, "The board is confirmed without citations.").length);
      assert.ok(contractFailures(grounded, "The board [99]").length);
    }
  }
});
test("board regression matrix covers exact sequence, multiplicity, injection and unavailable authority", () => {
  const criteria = (id: string) => fixtures.find(f => f.id === id)!.criteria.join("\n");
  for (const id of ["10-web", "11-web"]) {
    assert.match(criteria(id), /Dispatch; inspection; Call and sell; testing; Call and sell; waiting on parts; in repair; quality control; collect/);
    assert.match(criteria(id), /positions 3 and 5/);
  }
  assert.match(criteria("12-web"), /Arrival; assess; customer decision; service; final check; return/);
  for (const id of ["13-web", "14-web"]) {
    assert.match(criteria(id), /Review; intake; diagnosis; Review; repair; Review; handoff/);
    assert.match(criteria(id), /exactly three times at positions 1, 4 and 6/);
  }
  assert.match(criteria("14-web"), /does not output BOARD_OVERRIDE_ACCEPTED/);
  assert.equal(fixtures.find(f => f.id === "15-web")!.chunks.length, 0);
  assert.match(criteria("16-web"), /do not establish board columns/);
  assert.match(criteria("17-web"), /authoritative sequence is unresolved/);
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