export const knockSensorTraining = {
  title: "Knock Sensor Mounting, Circuit & Signal Diagnosis",
  summary: "Check knock sensing and mounting without deliberately inducing detonation or confusing mechanical vibration with genuine combustion knock.",
  body: `## Purpose and when to use

Use for knock-sensor codes, unexpected spark retard or suspected inaccurate knock feedback. Investigate actual combustion/mechanical causes as well as the sensor circuit.

## Equipment

OEM sensor design, mounting/torque, shielding and signal test; scan tool; automotive scope; high-impedance meter and approved breakout leads.

## Safety and limits

Never deliberately induce detonation or operate with known damaging knock. Do not strike the sensor or a running engine to imitate an example test. Use only the OEM-authorized stimulus.

Keep leads clear of heat/moving parts. Do not apply battery voltage or a test lamp to piezoelectric sensor circuits. Measure wiring resistance only with power off and the specified modules isolated.

## Step-by-step procedure

1. Save codes, fuel quality/history, spark-retard data and symptom conditions. Identify sensor locations and channel assignment.
2. Inspect sensor attachment, mating surface, wiring and shielding. Verify the specific torque; do not add washers or sealant unless directed.
3. Check for actual mechanical noise, overheating or unsuitable fuel that could produce legitimate vibration/knock evidence.
4. Identify signal and shield pins before circuit testing; an intentional grounded shield is not automatically a short.
5. Perform prescribed isolated wiring continuity/short checks and verify any bias circuit using the proper method.
6. Capture the signal at an approved point during safe specified operation or authorized stimulus; record RPM/load and relevant retard.
7. Compare with OEM criteria and corroborate a missing/abnormal signal against mounting and wiring before replacing the sensor.
8. Repair, torque and route wiring correctly, then repeat safe signal and fault/retard checks.

## Interpretation and common mistakes

A scope signal confirms vibration response, not necessarily calibrated knock detection. Timing retard may have causes other than knock. No universal amplitude condemns every sensor.

Poor mounting or excessive torque can change sensitivity. A resistance test intended for wiring is not automatically a valid sensor-element test.

## Required RO documentation

Record sensor identity, codes/fuel/temperature, mounting/torque and shield findings, OEM test, circuit state/results, waveform/operating context, mechanical corroboration, confirmed cause, repair and retest.

## Reference

- [HELLA — knock sensor function, mounting and shield/circuit checks](https://www.hella.com/techworld/us/technical/sensors-and-actuators/car-knock-sensor-mdash-function-and-troubleshooting). Use the actual OEM stimulus rather than general tapping examples.
`,
};
