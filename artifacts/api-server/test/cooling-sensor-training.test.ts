import assert from "node:assert/strict";
import test from "node:test";
import {
  DIAGNOSTIC_TEST_TRAINING_ARTICLES,
  ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
  ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
  COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
} from "../src/restore/applyDiagnosticTestTraining";
import { chunkBody } from "../src/lib/knowledgeIngest";

test("ten cooling and sensor references are distinct, complete and indexed without replacing earlier batches", () => {
  const batch = COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES;
  assert.equal(batch.length, 10);
  const earlier = [
    ...DIAGNOSTIC_TEST_TRAINING_ARTICLES,
    ...ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
    ...ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
  ];
  assert.equal(earlier.length, 15);
  assert.equal(new Set([...earlier, ...batch].map((a) => a.title)).size, 25);
  for (const article of batch) {
    assert.equal(article.source, "Training Reference");
    assert.equal(article.category, "Technical");
    assert.equal(article.groupKey, "technicians");
    assert.ok(article.summary.length > 50);
    for (const section of ["Equipment", "Safety", "Step-by-step procedure", "Interpretation", "Required RO documentation", "Reference"]) {
      assert.ok(article.body.includes(section), `${article.title}: ${section}`);
    }
    assert.match(article.body, /vehicle\/engine service information.*take priority/);
    const chunks = chunkBody(article.body);
    assert.ok(chunks.length >= 3, article.title);
    const indexed = chunks.map((c) => c.content).join("\n\n");
    assert.match(indexed, /Required RO documentation/);
    assert.match(indexed, /https:\/\//);
  }
});

test("ten cooling and sensor references retain their critical safety and diagnostic limitations", () => {
  const [smoke, gas, cap, thermostat, fan, glow, reference, correlation, abs, dpf] =
    COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES;
  assert.match(smoke.body, /Test with the engine off and prevent unintended starting/);
  assert.match(smoke.body, /Never connect unregulated shop air/);
  assert.match(gas.body, /Never remove a coolant cap from a hot or pressurized system/);
  assert.match(gas.body, /Do not suck coolant into the tester/);
  assert.match(gas.body, /negative under one condition does not exclude an intermittent/);
  assert.match(cap.body, /Release all bench-test pressure before removing/);
  assert.match(cap.body, /pressure-only pass does not prove the return valve works/);
  assert.match(thermostat.body, /Never use a flame to heat the thermostat directly/);
  assert.match(thermostat.body, /Do not remove the thermostat as a repair/);
  assert.match(fan.body, /A cooling fan can start unexpectedly with the engine off/);
  assert.match(fan.body, /Never bypass a fuse/);
  assert.match(glow.body, /Never apply battery voltage directly to an unknown glow plug/);
  assert.match(glow.body, /Never measure resistance on an energized circuit/);
  assert.match(reference.body, /Never apply battery voltage or an incandescent test lamp/);
  assert.match(reference.body, /implicates that branch, not automatically its sensor/);
  assert.match(correlation.body, /Do not disconnect VVT controls arbitrarily/);
  assert.match(correlation.body, /missing-tooth reference is not automatically top dead center/);
  assert.match(abs.body, /Do not resistance-test an active ABS sensor/);
  assert.match(abs.body, /Never work under a vehicle supported only by a jack/);
  assert.match(dpf.body, /Do not initiate forced regeneration from a high pressure reading alone/);
  assert.match(dpf.body, /Never blow shop air into the sensor/);
  assert.match(dpf.body, /Do not reset soot\/ash counters merely to clear a warning/);
});
