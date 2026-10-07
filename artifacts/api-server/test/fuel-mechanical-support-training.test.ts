import assert from "node:assert/strict";
import test from "node:test";
import {
  DIAGNOSTIC_TEST_TRAINING_ARTICLES,
  ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
  ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
  COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
  ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES,
  FUEL_MECHANICAL_AND_SUPPORT_DIAGNOSTIC_TRAINING_ARTICLES,
} from "../src/restore/applyDiagnosticTestTraining";
import { chunkBody } from "../src/lib/knowledgeIngest";

const batch = FUEL_MECHANICAL_AND_SUPPORT_DIAGNOSTIC_TRAINING_ARTICLES;
const previous = [
  ...DIAGNOSTIC_TEST_TRAINING_ARTICLES,
  ...ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
  ...ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
  ...COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
  ...ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES,
];

function body(title: string): string {
  const article = batch.find((a) => a.title.includes(title));
  assert.ok(article, `Missing guide: ${title}`);
  return article.body;
}

test("thirty complete technician references expand the set to 75 distinct titles and bodies", () => {
  assert.equal(batch.length, 30);
  assert.equal(previous.length, 45);
  const all = [...previous, ...batch];
  assert.equal(new Set(all.map((a) => a.title.toLowerCase())).size, 75);
  assert.equal(new Set(all.map((a) => a.body)).size, 75);
  for (const article of batch) {
    assert.equal(article.source, "Training Reference");
    assert.equal(article.category, "Technical");
    assert.equal(article.groupKey, "technicians");
    assert.ok(article.summary.length > 50, article.title);
    for (const section of [
      "Purpose and when to use", "Equipment", "Safety and limits", "Step-by-step procedure",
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
    for (let step = 1; step <= 8; step++) {
      assert.ok(indexed.includes(`${step}. `), `${article.title}: indexed step ${step}`);
    }
  }
});

test("fuel and EVAP references preserve fuel-system compatibility and ignition/pressure safeguards", () => {
  assert.match(body("Brushed Fuel-Pump"), /does not apply automatically to brushless/);
  assert.match(body("Brushed Fuel-Pump"), /current alone cannot establish fuel delivery/);
  assert.match(body("Residual-Pressure"), /Do not pinch rigid, nylon or braided/);
  assert.match(body("Residual-Pressure"), /Never connect a low-pressure gauge to a GDI high-pressure rail/);
  assert.match(body("Port-Injector Pressure"), /cause hydrolock/);
  assert.match(body("Port-Injector Pressure"), /same starting conditions/);
  assert.match(body("Port-Injector Pressure"), /Never power an injector directly from the battery/);
  assert.match(body("Low-Pressure Smoke"), /Never introduce shop air or oxygen into the fuel tank/);
  assert.match(body("Low-Pressure Smoke"), /inlet supply pressure is not the allowed vehicle test pressure/);
  assert.match(body("Low-Pressure Smoke"), /Zero flow can mean no leak or no flow path/);
  assert.match(body("Purge Valve"), /an audible click or resistance reading does not prove/i);
  assert.match(body("Vent Valve"), /Do not permanently cap the vent/);
  assert.match(body("Vent Valve"), /seal pass alone does not prove ventilation/);
  assert.match(body("Fuel Tank Pressure"), /Never apply shop air, unrestricted vacuum/);
  assert.match(body("Fuel Tank Pressure"), /not a universal FTP zero/);
});

test("engine response guides separate command from physical result and prohibit damaging stimuli", () => {
  assert.match(body("Knock Sensor"), /Never deliberately induce detonation/);
  assert.match(body("Knock Sensor"), /intentional grounded shield is not automatically a short/);
  assert.match(body("Variable Valve Timing"), /correct switching waveform does not prove oil flow/);
  assert.match(body("Variable Valve Timing"), /Solenoid flyback may exceed ordinary probe limits/);
  assert.match(body("Cylinder Contribution"), /Never pull ignition leads or unplug injectors while running/);
  assert.match(body("Cylinder Contribution"), /excludes certain cylinder-deactivation/);
  assert.match(body("Cylinder Contribution"), /Relative bars do not quantify cylinder compression or injector flow/);
});

test("brake and wheel-end guides retain measurement differences and road-safety gates", () => {
  assert.match(body("Vacuum Brake-Booster"), /Do not road-test a vehicle with uncertain braking ability/);
  assert.match(body("Vacuum Brake-Booster"), /not an air-brake, hydroboost/);
  assert.match(body("Lateral-Runout"), /Runout measures sideways movement, not rotor thickness variation/);
  assert.match(body("Lateral-Runout"), /complete revolution/);
  assert.match(body("Disc Thickness Variation"), /maximum-minus-minimum thickness/);
  assert.match(body("Disc Thickness Variation"), /Do not machine below/);
  assert.match(body("Disc-Brake Drag"), /Never clamp a brake hose with pliers/);
  assert.match(body("Disc-Brake Drag"), /do not open a bleeder or line as an improvised pressure test/i);
  assert.match(body("Brake Fluid Level"), /Color alone cannot quantify moisture/);
  assert.match(body("Brake Fluid Level"), /Never add petroleum fluid/);
  assert.match(body("Wheel-Bearing"), /Do not apply a conventional nut-backoff procedure to preset/);
  assert.match(body("Wheel-Bearing"), /Nut torque alone is not proof of correct clearance/);
});

test("driveline and belt tests prohibit rotating-shaft inspection and preserve component-specific behavior", () => {
  assert.match(body("Universal-Joint"), /Never inspect beneath a vehicle with the engine running/);
  assert.match(body("Universal-Joint"), /shaft separation/);
  assert.match(body("Slip-Joint"), /Never approach a rotating driveshaft/);
  assert.match(body("Slip-Joint"), /normal axial slip are different findings/);
  assert.match(body("Belt Tensioner"), /spring-loaded tensioner stores energy/);
  assert.match(body("Belt Tensioner"), /Never touch a running belt/);
  assert.match(body("Overrunning Alternator"), /Do not substitute a solid pulley/);
  assert.match(body("Overrunning Alternator"), /OWC and OAD behavior is different/);
});

test("cooling and A/C guides retain heat, pressure, refrigerant and high-voltage boundaries", () => {
  assert.match(body("Coolant Pump"), /Never remove a cap, pump or hose from a hot\/pressurized/);
  assert.match(body("Coolant Pump"), /outer pulley rotation does not prove impeller drive/);
  assert.match(body("Heater-Core"), /Do not force high-pressure shop air\/water/);
  assert.match(body("Heater-Core"), /not a universal blocked-core verdict/);
  assert.match(body("Radiator Temperature"), /surface map alone does not prove internal blockage/);
  assert.match(body("Radiator Temperature"), /Do not reach through a running fan/);
  assert.match(body("Refrigerant Leak"), /Never vent refrigerant, mix refrigerants or test with oxygen\/compressed air/);
  assert.match(body("Refrigerant Leak"), /high-voltage qualifications\/isolation/);
  assert.match(body("Refrigerant Leak"), /Vacuum retention alone does not prove positive-pressure sealing/);
});

test("steering, clutch and transmission checks require the identified system's procedure", () => {
  assert.match(body("Hydraulic Power-Steering"), /Never search for leaks with hands/);
  assert.match(body("Hydraulic Power-Steering"), /Never block wheels or remove\/bypass relief valves/);
  assert.match(body("Hydraulic Power-Steering"), /Pressure alone does not establish adequate flow/);
  assert.match(body("Hydraulic Clutch"), /Never force a gear engagement/);
  assert.match(body("Hydraulic Clutch"), /Do not press the pedal with a removed\/unsupported slave/);
  assert.match(body("Automatic Transmission"), /Never run a transmission without sufficient fluid/);
  assert.match(body("Automatic Transmission"), /not a list of manual\/heavy-truck transmission fill-plug locations/);
  assert.match(body("Automatic Transmission"), /some designs require diagnostic fill functions/i);
  assert.match(body("Automatic Transmission"), /Never generalize their temperatures or shift sequence/);
});

test("driver-support guides preserve actual tire safety, architecture, blind zones and unexpected wiping", () => {
  assert.match(body("TPMS Actual"), /Do not dismiss a warning or initialize the system before checking actual tire/);
  assert.match(body("TPMS Actual"), /do not search for nonexistent radio sensors/);
  assert.match(body("TPMS Actual"), /Indirect initialization at wrong pressure can conceal a problem/);
  assert.match(body("Ultrasonic Parking"), /never put a person behind a moving vehicle as a target/i);
  assert.match(body("Ultrasonic Parking"), /blind zones/);
  assert.match(body("Ultrasonic Parking"), /Drivers remain responsible/);
  assert.match(body("Rain-Sensing"), /Wipers can start automatically/);
  assert.match(body("Rain-Sensing"), /Do not inject power into LIN\/data wires/);
  assert.match(body("Rain-Sensing"), /This is not a general wiper-motor current or linkage procedure/);
});
