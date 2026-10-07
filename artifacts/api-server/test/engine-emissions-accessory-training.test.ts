import assert from "node:assert/strict";
import test from "node:test";
import {
  DIAGNOSTIC_TEST_TRAINING_ARTICLES,
  ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
  ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
  COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
  ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES,
} from "../src/restore/applyDiagnosticTestTraining";
import { chunkBody } from "../src/lib/knowledgeIngest";

const batch = ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES;

test("twenty new references retain technician scope, complete indexing and 45 distinct titles", () => {
  assert.equal(batch.length, 20);
  const previous = [
    ...DIAGNOSTIC_TEST_TRAINING_ARTICLES,
    ...ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
    ...ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
    ...COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
  ];
  assert.equal(previous.length, 25);
  assert.equal(new Set([...previous, ...batch].map((a) => a.title)).size, 45);
  for (const article of batch) {
    assert.equal(article.source, "Training Reference");
    assert.equal(article.category, "Technical");
    assert.equal(article.groupKey, "technicians");
    assert.ok(article.summary.length > 50, article.title);
    for (const section of [
      "Purpose and when to use", "Equipment", "Safety", "Step-by-step procedure",
      "Interpretation and common mistakes", "Required RO documentation", "Reference",
    ]) {
      assert.ok(article.body.includes(section), `${article.title}: ${section}`);
    }
    assert.match(article.body, /vehicle\/engine service information.*take priority/);
    const chunks = chunkBody(article.body);
    assert.ok(chunks.length >= 3, article.title);
    const indexed = chunks.map((c) => c.content).join("\n\n");
    assert.match(indexed, /Required RO documentation/);
    assert.match(indexed, /\]\(https:\/\//);
    assert.match(indexed, /1\. /);
    assert.match(indexed, /8\. /);
  }
});

test("sensor guides retain technology, reference-pressure and safe sweep distinctions", () => {
  const [maf, map, iat, ect, app, tps, narrow, wide] = batch;
  assert.match(maf.body, /Never touch the sensing element or apply shop air/);
  assert.match(maf.body, /substitute calculations; this does not prove/);
  assert.match(map.body, /Never connect unregulated shop air/);
  assert.match(map.body, /weather report corrected to sea level is not local station pressure/);
  assert.match(iat.body, /Never measure resistance on an energized circuit/);
  assert.match(iat.body, /Do not apply thermistor resistance checks to the latter/);
  assert.match(ect.body, /Never remove a coolant cap or sensor from a hot or pressurized system/);
  assert.match(ect.body, /minimum-temperature or slow-warm-up code may result from a thermostat/);
  assert.match(app.body, /sweep with the engine off/);
  assert.match(app.body, /Do not defeat the redundant safety channels/);
  assert.match(tps.body, /never force an electronic throttle blade by hand/);
  assert.match(tps.body, /not automatically to Hall-effect/);
  assert.match(narrow.body, /Do not create a rich condition with sprayed fuel or flammable solvent/);
  assert.match(narrow.body, /not a wideband or titania rule/);
  assert.match(wide.body, /Never apply power, a test lamp or an ohmmeter to pump-cell or sensing-cell/);
  assert.match(wide.body, /equivalence-ratio PID may use the inverse definition/);
});

test("fuel, ignition and emissions guides retain hazardous-voltage and interpretation boundaries", () => {
  const [, , , , , , , , trims, injector, primary, secondary, egr, turbo, egt, nox, def] = batch;
  assert.match(trims.body, /Do not watch or operate a scan tool while driving/);
  assert.match(trims.body, /no universal trim percentage/);
  assert.match(injector.body, /Do not apply this port-injector hookup to gasoline direct injection/);
  assert.match(injector.body, /normal electrical waveform does not prove correct fuel flow/);
  assert.match(primary.body, /Primary flyback voltage is hazardous/);
  assert.match(primary.body, /Do not apply a switched-primary probe arrangement to a smart-coil trigger wire/);
  assert.match(secondary.body, /Never attach an ordinary electrical probe directly/);
  assert.match(secondary.body, /rather than calibrated kilovolts/);
  assert.match(egr.body, /Do not block, delete or defeat EGR/);
  assert.match(egr.body, /movement does not guarantee/);
  assert.match(turbo.body, /Do not adjust the actuator rod or mechanical stop/);
  assert.match(turbo.body, /matched calibration/);
  assert.match(egt.body, /Do not initiate forced regeneration while exhaust-temperature plausibility faults/);
  assert.match(egt.body, /Do not assume resistance decreases with heat on a PTC/);
  assert.match(nox.body, /not-ready value must not be treated as a measured zero/);
  assert.match(nox.body, /exhaust transport delay/);
  assert.match(def.body, /Never dilute a vehicle's DEF with tap water/);
  assert.match(def.body, /cannot prove the absence of fuel, coolant/);
});

test("accessory guides retain refrigerant, smart-motor and connector safety boundaries", () => {
  const [, , , , , , , , , , , , , , , , , ac, blower, trailer] = batch;
  assert.match(ac.body, /Never vent refrigerant or mix refrigerant types/);
  assert.match(ac.body, /Static pressure alone cannot establish correct charge mass/);
  assert.match(ac.body, /without the required qualification\/isolation procedure/);
  assert.match(blower.body, /Do not use a high-current test lamp on a PWM, reference or data wire/);
  assert.match(blower.body, /not a smart assembly/);
  assert.match(trailer.body, /Do not inject power into tow-module, ABS or brake circuits/);
  assert.match(trailer.body, /do not assume passenger-trailer and heavy-truck pinouts match/);
  assert.match(trailer.body, /Do not puncture insulation/i);
});
