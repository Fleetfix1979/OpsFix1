export const ignitionPrimaryTraining = {
  title: "Ignition Coil Primary Voltage, Current & Dwell Testing",
  summary: "Evaluate an inductive ignition coil's primary charging and switching with rated probes, distinguishing conventional switched-primary circuits from smart-coil logic inputs.",
  body: `## Purpose and when to use

Use for misfire, weak-spark or ignition circuit complaints where the primary circuit can be tested by the OEM method. The test evaluates energy charging/control, not spark-plug condition by itself.

## Equipment

- OEM coil design, pinout, dwell/current criteria, switching strategy and approved hookup.
- Automotive scope, suitably voltage-rated attenuator/differential probe, low-current clamp and approved breakout leads.
- Scan tool for misfire counts, enable conditions and engine operating data.

## Safety and limits

Primary flyback voltage is hazardous and can damage equipment. Use correctly rated attenuation and set the matching probe factor in the software. Do not assume a low supply voltage means a low-voltage primary waveform.

Never connect an ordinary scope lead directly to the secondary ignition output. Do not pull ignition leads or coils while running. Make connections with power off, route leads clear of heat/moving parts and follow scope common-ground limitations.

## Step-by-step procedure

1. Save DTCs, freeze frame, cylinder counts and symptom conditions. Identify conventional external primary switching versus an internally switched smart coil with a logic input.
2. Obtain the correct test circuit and specifications. Do not apply a switched-primary probe arrangement to a smart-coil trigger wire expecting the same waveform.
3. Inspect coil connections, power supply, returns and visible damage. Verify the engine controller is enabling ignition under the test conditions.
4. With power off, connect the voltage-rated probe at the authorized primary point and zero the current clamp before clamping the specified conductor.
5. Set input range, attenuation factor, time base and trigger to capture the complete charging/turn-off event without exceeding instrument limits.
6. Capture at the specified idle/cranking or safe load conditions. Record supply voltage, RPM, dwell duration, current rise/peak and switching/flyback behavior.
7. Compare with OEM data or matched known-good captures. Investigate low supply, poor return, abnormal coil current, missing trigger or driver-path resistance independently.
8. Repair the proven fault and repeat the primary test. Use an approved secondary-ignition or mechanical/fuel test if the misfire persists despite normal primary operation.

## Interpretation and common mistakes

Current rise and dwell describe primary energy charging. Peak current, dwell and flyback limits are design-specific; a published waveform is not a universal ignition specification.

Secondary load can influence reflected primary events. A logic trigger with no coil current is not necessarily a controller fault. Shared-feed current may combine multiple coils; identify the measured conductor before attributing peaks to a cylinder.

## Required RO documentation

Record coil/control design, codes/cylinder, OEM criteria, test point and reference, rated probe/attenuation, clamp location, supply/RPM/load, dwell/current/flyback captures, isolated cause, repair and repeat results.

## Reference

- [Pico — primary voltage/current test, rated attenuation and dwell/current diagnosis](https://www.picoauto.com/library/automotive-guided-tests/ignition/distributor-/AGT-399-primary-voltage-and-current).
- [Pico — externally switched coil-on-plug primary test scope](https://www.picoauto.com/library/automotive-guided-tests/ignition/coil-on-plug/AGT-161-primary-voltage-and-current). Neither hookup is a universal smart-coil procedure.
`,
};
