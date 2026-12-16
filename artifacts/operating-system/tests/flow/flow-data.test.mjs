/**
 * OpsFix Direction #1 Phase 1 — flow content invariants.
 * Run: node --test tests/flow/flow-data.test.mjs
 * (Node >= 22.6 strips the types in flow-data.ts; no build step needed.)
 * Content source of truth: FLOW-SOURCE.md. These tests pin the structure
 * Sean dictated so a later edit cannot silently drop a step, a labeled
 * empty slot, or the standard "If You Don't" wording.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FLOW_POSITIONS,
  flowPositionById,
  stepHash,
  IF_YOU_DONT,
  IF_YOU_DONT_PAGE_LINE,
} from "../../src/flow/flow-data.ts";

const allText = (position) =>
  JSON.stringify(position);

test("home circle: five positions in order, word-labeled", () => {
  assert.deepEqual(
    FLOW_POSITIONS.map((p) => p.label),
    ["Sales", "Parts", "Technicians", "Leadership", "Managers"],
  );
});

test("step counts: Sales 10, Parts 9, Technicians 7, Leadership 7, Managers 7", () => {
  const counts = Object.fromEntries(FLOW_POSITIONS.map((p) => [p.id, p.steps.length]));
  assert.deepEqual(counts, {
    sales: 10,
    parts: 9,
    technicians: 7,
    leadership: 7,
    managers: 7,
  });
});

test("every step is numbered in order and word-labeled", () => {
  for (const position of FLOW_POSITIONS) {
    position.steps.forEach((step, i) => {
      assert.equal(step.number, i + 1, `${position.id} step ${i}`);
      assert.ok(step.label.length > 0, `${position.id} step ${i} label`);
      assert.ok(step.blocks.length > 0, `${position.id} step ${i} blocks`);
    });
  }
});

test("Sales arrow runs Intake to Pickup", () => {
  const sales = flowPositionById("sales");
  assert.equal(sales.steps[0].label, "Intake");
  assert.equal(sales.steps[9].label, "Pickup");
  assert.deepEqual(
    sales.steps.map((s) => s.label),
    ["Intake", "Write-Up", "Quote", "Deposit", "In Person", "Show & Sell", "Parts", "Dispatch", "Quality Control", "Pickup"],
  );
});

test("standard If You Don't block is verbatim", () => {
  assert.equal(
    IF_YOU_DONT,
    "You're failing the customer. You're not following every car, every time, and you are in violation of company standards. Pay more attention to your ShopCoach training and get it drilled in. Repeated misuse will remove you from the bonus structure in ShopCoach until you get it right.",
  );
  assert.equal(
    IF_YOU_DONT_PAGE_LINE,
    "This is not something new. This is the basics. You master the basics, and then you keep remastering the basics.",
  );
});

test("deposit rules present: half down over $1,000, top-up stays at half", () => {
  const sales = allText(flowPositionById("sales"));
  assert.ok(sales.includes("half down on anything over $1,000"));
  assert.ok(sales.includes("$2,000 ticket = $1,000 down"));
  assert.ok(sales.includes("CLOSE OUT the financing THAT DAY"));
});

test("Parts: Checking-In pointer to Sales Step 1, labeled empty slots kept", () => {
  const parts = flowPositionById("parts");
  const checkingIn = parts.steps[5];
  assert.equal(checkingIn.label, "Checking In a Customer");
  const pointer = checkingIn.blocks.find((b) => b.kind === "pointer");
  assert.equal(pointer.href, "/flow/sales#step-1-intake");
  const slots = parts.steps.flatMap((s) => s.blocks.filter((b) => b.kind === "slot"));
  assert.ok(slots.some((s) => s.label.includes("Cash Drawer Count")));
  assert.ok(slots.some((s) => s.label.includes("Lead Sheet")));
});

test("Technicians: 3 test-drive slices, 3 C's standing note, tow-in rule", () => {
  const techs = flowPositionById("technicians");
  const slices = techs.steps.flatMap((s) => s.slices ?? []);
  assert.equal(slices.length, 3);
  assert.ok(slices.every((s) => s.label.startsWith("Test Drive")));
  assert.ok(techs.standingNotes.some((n) => n.includes("Concern, Cause, Correction (the 3 C's)")));
  assert.ok(allText(techs).includes("TOW-IN INSPECTION is charged on ALL tow-ins"));
});

test("Leadership and Managers are Sean-only with notices", () => {
  for (const id of ["leadership", "managers"]) {
    const position = flowPositionById(id);
    assert.equal(position.seanOnly, true, id);
    assert.ok(position.seanOnlyNotice.length > 0, id);
  }
  const leadership = flowPositionById("leadership");
  assert.deepEqual(
    leadership.steps.map((s) => s.label),
    ["Segue — 5 min", "Scorecard — 5 min", "Rock Review — 5 min", "Customer/Employee Headlines — 5 min", "To-Do List — 5 min", "IDS — 60 min", "Conclude — 5 min"],
  );
});

test("Managers: Writer Manager and Store Manager sections present as labeled slots", () => {
  const managers = flowPositionById("managers");
  assert.deepEqual(managers.sections.map((s) => s.label), ["Writer Manager", "Store Manager"]);
  for (const section of managers.sections) {
    assert.ok(section.blocks.some((b) => b.kind === "slot"), section.label);
  }
});

test("deep-link hashes are stable and unique per position", () => {
  for (const position of FLOW_POSITIONS) {
    const hashes = position.steps.map(stepHash);
    assert.equal(new Set(hashes).size, hashes.length, position.id);
    assert.ok(hashes.every((h) => /^step-\d+-[a-z0-9-]+$/.test(h)), position.id);
  }
  assert.equal(stepHash(flowPositionById("sales").steps[3]), "step-4-deposit");
});
