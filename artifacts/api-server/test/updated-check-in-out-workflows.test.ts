import assert from "node:assert/strict";
import test from "node:test";
import { UPDATED_CHECK_IN_OUT_WORKFLOWS } from "../src/restore/updatedCheckInOutWorkflows.ts";

test("updated check-in/out workflows remain separate and searchable", () => {
  assert.equal(UPDATED_CHECK_IN_OUT_WORKFLOWS.length, 13);
  assert.equal(
    new Set(UPDATED_CHECK_IN_OUT_WORKFLOWS.map((workflow) => workflow.title))
      .size,
    UPDATED_CHECK_IN_OUT_WORKFLOWS.length,
  );

  for (const workflow of UPDATED_CHECK_IN_OUT_WORKFLOWS) {
    assert.ok(workflow.title.trim());
    assert.ok(workflow.category.trim());
    assert.ok(workflow.owner.trim());
    assert.ok(workflow.description.length >= 40);
    assert.ok(workflow.steps.length >= 4);
    assert.ok(workflow.steps.every((step) => step.length >= 20));
  }

  const penske = UPDATED_CHECK_IN_OUT_WORKFLOWS.find(
    (workflow) =>
      workflow.title ===
      "Penske Fleet Maintenance Approved Repair Follow-Up Workflow",
  );
  assert.ok(penske);
  assert.match(penske.steps.join("\n"), /invoice, never an estimate/i);
});