export const coolantTemperatureSensorTraining = {
  title: "Engine Coolant Temperature (ECT) Sensor Plausibility & Circuit Testing",
  summary: "Distinguish coolant-temperature reporting faults from genuine slow warm-up or overheating using cold comparisons, measured temperature and circuit evidence.",
  body: `## Purpose and when to use

Use for temperature-sensor codes, hard starts, excess fueling, abnormal fan strategy or implausible coolant readings. This evaluates temperature reporting; thermostat operation and coolant-flow tests remain separate.

## Equipment

- Engine-specific temperature-sensor locations, circuit design, curve, tolerances and filling/bleeding instructions.
- Recording scan tool, high-impedance meter, approved leads and suitable contact/infrared temperature equipment.
- Coolant handling equipment and PPE if an authorized removal becomes necessary.

## Safety and limits

Never remove a coolant cap or sensor from a hot or pressurized system. A cooling fan can start unexpectedly; keep hands and leads clear even with the engine off. Stop running tests before unsafe overheating.

Never resistance-test an energized circuit. Do not bridge terminals with battery power or a test lamp. Surface-temperature checks are approximate and must not require touching hot hoses or fittings.

## Step-by-step procedure

1. Save complaint details, DTCs, freeze frame and fan/warm-up behavior. Identify each sensor, including engine outlet, radiator outlet and any separate gauge sender.
2. Obtain the actual circuit, temperature curve and test conditions. Safely check coolant level, leakage and recent service history; an exposed sensor or air pocket can misrepresent coolant temperature.
3. After adequate cold soak, compare ECT, credible ambient temperature and relevant cold sensors using the OEM plausibility tolerance.
4. Inspect connectors, terminals and wiring. Check whether the scan tool is showing measured temperature, a calculated value or a fault-substitute value.
5. For a permitted thermistor check, power off, disconnect and compare resistance at a known temperature with the OEM curve. Do not assume every temperature sensor is an NTC thermistor.
6. Verify bias/supply and return with the specified connection state. Perform authorized isolated wiring checks if the reading or resistance does not agree.
7. In a secured, ventilated setup, log warm-up temperature and compare with a credible independent check at specified locations. Account for infrared emissivity, sensor location, thermostat routing and fan operation.
8. Distinguish a reporting error from actual slow warm-up or overheating using the combined evidence. Repair, refill/bleed if opened and repeat cold and warm checks.

## Interpretation and common mistakes

A minimum-temperature or slow-warm-up code may result from a thermostat or cooling-system fault. A dashboard gauge may be damped or use another sender; disagreement alone does not condemn ECT.

Generic resistance values cannot replace the sensor curve. An apparently plausible hot reading does not exclude cold bias or intermittent signal jumps. Do not replace a sensor merely because a code names its circuit.

## Required RO documentation

Record sensor identity, coolant condition, cold-soak context, codes, OEM curve/tolerance, comparison temperatures and measurement locations, resistance/circuit state, warm-up/fan trends, verified cause, repair, bleeding and retest.

## Reference

- [HELLA — coolant-temperature sensor function and electrical checks](https://www.hella.com/techworld/us/technical/sensors-and-actuators/test-coolant-temperature-sensor). The source also notes that thermostat faults can produce minimum-temperature faults.
`,
};
