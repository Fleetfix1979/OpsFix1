import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout } from "node:timers/promises";
import { AssistantTiming } from "../src/lib/assistantTiming";

test("assistant timing measures success, failed attempts and synchronous ranking without question data", async () => {
  const timing = new AssistantTiming();
  assert.equal(await timing.measure("retrieval", async () => { await setTimeout(8); return 42; }), 42);
  await assert.rejects(timing.measure("groundedGeneration", async () => {
    await setTimeout(8); throw new Error("provider failure");
  }));
  assert.equal(timing.measureSync("ranking", () => 3), 3);
  const result = timing.snapshot();
  assert.ok(result.totalMs >= 10);
  assert.ok(result.stagesMs.retrieval! >= 5);
  assert.ok(result.stagesMs.groundedGeneration! >= 5);
  assert.ok("ranking" in result.stagesMs);
  assert.equal("question" in result, false);
});
