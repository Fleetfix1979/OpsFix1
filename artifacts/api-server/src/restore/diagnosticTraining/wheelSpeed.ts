export const wheelSpeedTraining = {
  title: "ABS Wheel-Speed Sensor & Encoder Testing",
  summary: "Compare wheel-speed data and sensor-correct waveforms, distinguish active from passive sensors, inspect encoders and wiring, and verify braking-system faults safely.",
  body: `## Purpose and when to use

Use for wheel-speed circuit codes, implausible speed data or unwanted ABS intervention after confirming the relevant diagnostic path. A wheel-speed code can involve wiring, supply, an encoder/tone ring, bearing fitment, or the module—not only the sensor.

## Equipment

- Exact ABS wiring, sensor type, waveform/data criteria, lifting and inspection instructions.
- Scan tool, suitable automotive scope, approved breakout leads and current measurement where specified.
- Properly rated lift/stands/chocks, inspection light, and eye protection.

## Safety and sensor identification

Secure and support the vehicle at approved lift points. **Never work under a vehicle supported only by a jack.** Rotate a lifted wheel by hand only where the OEM permits and keep clear of driveline movement; do not power-spin wheels as a generic test.

**Do not resistance-test an active ABS sensor.** Two wires do not prove it is a passive sensor, and missing supply voltage does not prove the sensor is passive. Confirm the type from manufacturer data first.

Protect encoder surfaces from damage/contamination. Do not road-test with an unresolved unsafe brake condition or disconnected safety-system wiring.

## Step-by-step procedure

1. Record codes/freeze-frame data and wheel-speed values. Identify the affected wheel, sensor type, circuit pins and permitted test method.
2. Inspect harness routing, connector condition, sensor seating, bearing play and encoder/tone-ring condition using the OEM procedure. Check correct bearing/encoder orientation if recently serviced.
3. If lifting is required, secure/support correctly and establish the authorized test state. Connect approved probes without damaging seals or shorting module pins.
4. For a passive inductive sensor, capture its waveform while rotating as permitted. Compare waveform regularity/frequency and speed-dependent amplitude against an equivalent wheel at comparable rotation speed.
5. For an active sensor, verify specified supply/return and capture the prescribed voltage/current-coded signal with compatible equipment. Use its sensor-specific method, not the passive waveform expectation.
6. Compare scan-tool speed with measured signal and look for repeatable dropouts at an encoder location or harness position. Slow scan update rates can miss brief faults.
7. Separate sensor, connector/harness, encoder/air-gap and module faults through OEM follow-up checks. Do not adjust a fixed air gap or damage an integrated encoder to experiment.
8. End testing and restore all wiring, clips and mechanical components. Complete the appropriate ABS self-test/calibration and a safe controlled functional check only after the vehicle is fit to drive.

## Interpretation and common mistakes

Signal amplitude/frequency depends on sensor design and rotation conditions. No universal resistance or waveform magnitude applies to every wheel-speed sensor.

A passed hand-rotation test does not exclude vibration/load-dependent faults. Avoid replacing the sensor based solely on a code, comparing different wheel speeds, or assuming normal base braking means an ABS fault can be ignored.

## Required RO documentation

Record wheel/vehicle, complaint/codes, sensor/encoder type, OEM criteria, support setup, probe/circuit points, supply/return and waveform/current results, wheel rotation conditions, speed-data comparisons, encoder/harness evidence, repair and self-test/functional verification.

## Reference

- [Pico inductive wheel-speed guided test — hand-rotation waveform, encoder defects, and active-sensor resistance-test warning](https://www.picoauto.com/library/automotive-guided-tests/sensors/wheel-speed/AGT-003-wheel-speed-sensor-inductive). The passive test is not an active-sensor procedure.
`,
};
