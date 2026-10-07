export const widebandAirFuelTraining = {
  title: "Wideband Air-Fuel / Lambda Sensor Plausibility Testing",
  summary: "Evaluate wideband lambda data and controlled response without applying narrowband voltage rules or confusing pump-current polarity and scan-tool scaling.",
  body: `## Purpose and when to use

Use for air-fuel sensor codes, incorrect lambda feedback or suspected sensor bias on a confirmed wideband system. These sensors use controlled electrochemical cells and cannot be treated as ordinary voltage-switching oxygen sensors.

## Equipment

- OEM wideband design, pinout, PID definitions, response test and heater/circuit specifications.
- Recording scan tool that supports the actual system; high-impedance meter and automotive scope only for authorized test points.
- Approved breakout equipment and exhaust analyzer when required.

## Safety and limits

Do not apply a narrowband voltage test to a wideband sensor. Never apply power, a test lamp or an ohmmeter to pump-cell or sensing-cell terminals. Check heater resistance only if expressly allowed on the identified isolated heater.

Keep leads away from hot exhaust and rotating parts. Do not spray combustible material into the intake. Use only an authorized mixture-response test and prevent unsafe catalyst heating.

## Step-by-step procedure

1. Record codes, freeze frame, loop status and original mixture corrections. Confirm sensor technology, bank and position from service information, not connector color alone.
2. Read the PID definitions. Identify lambda, equivalence ratio, pump current and any translated voltage; confirm units and whether each is measured or calculated.
3. Inspect connectors, harness routing, exhaust leaks and contamination sources. Verify related airflow, fuel-supply and misfire concerns before blaming feedback.
4. Warm the sensor/system under the specified safe conditions. Confirm heater operation, readiness and active feedback; a not-ready reading may be invalid for diagnosis.
5. Record wideband data at the OEM baseline conditions alongside RPM, load and trims. Compare with independent mixture evidence when the procedure calls for it.
6. Perform the permitted rich/lean response check and capture direction, magnitude and timing. Use the application's pump-current polarity/scaling rather than assuming a universal direction.
7. For an implausible response, follow the OEM circuit and heater checks using approved test points. Do not probe sensitive cell circuits simply because a scope is available.
8. Separate a sensor/circuit bias from a real mixture problem, repair the verified cause and repeat the same readiness/response conditions. Perform adaptations only when required.

## Interpretation and common mistakes

Lambda is actual air-fuel ratio divided by the stoichiometric ratio: below one is rich and above one is lean. An equivalence-ratio PID may use the inverse definition; confirm the scan-tool label. Stoichiometric fuel ratio varies with fuel composition.

A fixed or translated scan voltage is not necessarily a bad sensor. Conventional narrowband switching limits do not apply. Oxygen from misfire or exhaust leakage can create misleading lean feedback even when fuel is present.

## Required RO documentation

Record sensor identity, codes, PID names/units/definitions, readiness and loop state, baseline and response captures, permitted test method, heater/circuit findings, independent mixture evidence, confirmed cause, repair/adaptation and retest.

## Reference

- [HELLA — broadband lambda sensing, pump-cell operation and differences from conventional sensors](https://www.hella.com/techworld/us/technical/sensors-and-actuators/test-lambda-sensor). Actual cell-test points and scan scaling require OEM information.
`,
};
