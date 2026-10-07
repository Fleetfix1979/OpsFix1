export const intakeAirTemperatureTraining = {
  title: "Intake Air Temperature (IAT) Sensor Cold-Soak & Circuit Testing",
  summary: "Use cold-soak comparisons and the correct temperature/resistance relationship to diagnose intake-temperature bias, intermittent wiring and substitute scan values.",
  body: `## Purpose and when to use

Use for implausible intake-temperature data, IAT circuit codes, starting problems or mixture/power complaints. Establish actual temperature and sensor location before deciding a reading is wrong.

## Equipment

- OEM diagram, sensor type, resistance/temperature or signal curve, tolerances and diagnostic procedure.
- Recording scan tool, high-impedance meter, approved breakout leads and a suitable independent thermometer.
- Authorized controlled-temperature equipment only for a permitted removed-sensor test.

## Safety and limits

Never measure resistance on an energized circuit. Disconnect and isolate the sensor as directed before ohmmeter tests. Do not heat a sensor with a flame or immerse an assembly unless its instructions permit it.

Do not apply battery voltage, an incandescent test lamp or an arbitrary resistor to the signal circuit. Keep leads away from hot and moving parts and prevent unintended starting during setup.

## Step-by-step procedure

1. Record codes, freeze frame and complaint conditions. Identify IAT location and whether it is separate, inside a MAF/MAP assembly, or one of multiple charge-air temperature sensors.
2. Retrieve the relevant curve and determine whether the device is a conventional thermistor or an electronic/digital sensor. Do not apply thermistor resistance checks to the latter.
3. After an adequate OEM-specified cold soak, compare IAT with credible ambient temperature and other cold sensors. Record soak duration and recent engine/sun exposure.
4. Inspect the connector, seals, harness and sensing tip for moisture, corrosion, damage and contamination without damaging the element.
5. For an authorized thermistor check, switch off, disconnect and measure resistance at a measured temperature. Compare with the actual curve, not a generic resistance value.
6. Verify circuit bias/supply and return using the OEM connected/disconnected procedure. Isolate both ends before authorized wiring continuity or short checks.
7. Log temperature during normal safe warm-up or load operation. Watch for abrupt jumps while gently moving accessible wiring; normal heat soak and charge-air heating must be considered.
8. Repair the confirmed fault, reconnect correctly and repeat the cold plausibility and relevant hot-condition check. Clear codes/adaptations only as directed.

## Interpretation and common mistakes

Common NTC sensors decrease resistance as temperature rises, but the exact curve and circuit conversion remain vehicle-specific. A stuck extreme reading may be an open/short interpretation or a substitute value.

A hot intake reading after shutdown is not necessarily a bad sensor. The housing surface and actual intake air are not always the same temperature. A single cold-soak mismatch needs context and electrical corroboration.

## Required RO documentation

Record sensor location/type, codes, soak time, ambient and comparison temperatures, measurement method, OEM curve/tolerance, resistance and circuit results with temperature/connection state, intermittent evidence, repair and repeat cold/hot findings.

## Reference

- [HELLA — intake-air temperature sensor operation and testing](https://www.hella.com/techworld/us/technical/sensors-and-actuators/intake-air-temperature-sensor). Published resistance examples are manufacturer-dependent.
`,
};
