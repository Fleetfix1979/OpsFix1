export const throttlePositionTraining = {
  title: "Throttle Position Sensor (TPS) Sweep & Dropout Testing",
  summary: "Evaluate throttle-angle feedback, worn potentiometer tracks and wiring faults while respecting electronic-throttle movement and redundant-channel designs.",
  body: `## Purpose and when to use

Use for hesitation, poor acceleration, TPS circuit codes or position-correlation faults. This guide focuses on feedback signal integrity; a good TPS does not prove that an electronic throttle actuator is sound.

## Equipment

- OEM throttle design, pinout, signal curve, redundant-channel relationship and authorized sweep method.
- Recording scan tool, high-impedance meter, automotive scope and approved breakout leads.
- Ohmmeter only for an isolated potentiometer specifically approved for that test.

## Safety and limits

An electronic throttle blade can move unexpectedly. Keep fingers and tools out of the bore and never force an electronic throttle blade by hand. Use the approved diagnostic command or removal/test procedure.

Do not apply battery voltage to motor or signal pins. Resistance tests apply only to an isolated, de-energized potentiometer permitted by the OEM, not automatically to Hall-effect or integrated electronic assemblies.

## Step-by-step procedure

1. Preserve DTCs, freeze frame and complaint conditions. Identify cable-operated versus electronic throttle and sensor technology.
2. Retrieve the correct test procedure and diagram. Determine whether scan angles are actual, commanded or normalized and identify every position track.
3. Inspect attachment, connectors, terminals and wiring. Inspect deposits or binding only under the approved safe isolation procedure.
4. Verify connected supply and return circuits before interpreting angle data. Do not condemn the assembly for an upstream reference problem.
5. With the engine off and vehicle secured, use the approved sweep method. Log position channels together and compare their endpoints and relationship with OEM criteria.
6. Capture raw signals through repeated slow sweeps, especially the region where the complaint occurs. Look for discontinuities rather than relying only on minimum and maximum readings.
7. For a permitted mechanical potentiometer test, disconnect and measure the specified terminals while moving the shaft by its authorized method. Check smooth resistance change and the actual end-value specifications.
8. Localize a fault to the sensor, connector, wiring, supply or mechanical movement. Repair, perform required adaptation and repeat the sweep and relevant safe driveability check.

## Interpretation and common mistakes

A worn track may fail only at a small angle. A multimeter or scan tool can average over brief dropouts that a scope records. Redundant signals may use different slopes and must be compared with the specified correlation rule.

A throttle-command mismatch can be caused by actuator, mechanical or torque-control conditions rather than feedback failure. Do not use an old potentiometer resistance procedure on every modern throttle body.

## Required RO documentation

Record throttle/sensor design, codes, OEM sweep and correlation criteria, supply/return results, connection state, signal endpoints and suspect-angle captures, mechanical findings, isolated resistance results if applicable, repair/adaptation and retest.

## Reference

- [HELLA — throttle potentiometer function, connector checks and authorized resistance sweep](https://www.hella.com/techworld/sg/technical/sensors-and-actuators/throttle-potentiometer). Its method is for a potentiometer, not every electronic throttle assembly.
`,
};
