export const crankCamSignalTraining = {
  title: "Crankshaft & Camshaft Signal / Correlation Testing",
  summary: "Capture simultaneous crank/cam waveforms with sensor-correct connections, compare an exact known-good reference under matched VVT conditions, and confirm timing faults before disassembly.",
  body: `## Purpose and when to use

Use for synchronization/correlation codes, intermittent stalling, or no-start diagnosis when crank/cam signal checks are required. An electrical waveform fault and a mechanical timing fault are different possibilities.

## Equipment

- Exact sensor wiring/type, engine timing references, OEM test conditions and expected waveform.
- Multi-channel automotive scope, rated probes/breakout leads, and differential measurement where needed.
- Scan tool for RPM, synchronization, VVT command/actual position, and battery/cranking checks.
- Eye protection and engine-running extraction when applicable.

## Safety and setup

Connect equipment with engine off and keep clear of fans/belts. Secure the vehicle and use the approved combustion-disable method for a crank-only test. Respect starter duty cycle; stop for abnormal mechanical noise or suspected timing failure.

**Identify Hall/active versus inductive sensors before selecting a test.** Do not apply generic resistance checks to an active sensor. Scope channel grounds may be common; never attach a shared ground clip to a floating signal terminal and short the circuit.

Do not disconnect VVT controls arbitrarily. Establish the prescribed base/commanded timing condition using the OEM procedure; some mechanisms do not return predictably simply because a connector is unplugged.

## Step-by-step procedure

1. Identify engine code, sensor arrangement, complaint/codes, and available RPM/synchronization/VVT data. Confirm adequate battery/cranking condition.
2. Retrieve circuit pins, sensor types, voltage ranges, reference pattern and test state. Obtain a known-good waveform for the exact engine configuration and matching control conditions.
3. With the engine off, connect the approved channels to crank and cam simultaneously using correct returns/probe arrangements. Configure range/time base to capture sufficient cycles without clipping.
4. Perform the permitted cranking or running test. Save raw waveforms with RPM, temperature and VVT state; capture intermittents using the authorized recording method.
5. Check each signal's amplitude, edges and repeatability before comparing phase. Verify active-sensor supply/return or inductive circuit integrity as appropriate.
6. Identify the proper crank reference feature and corresponding cam edge. Compare identical polarity/reference edges over the relevant cycle, not arbitrary screenshots.
7. Compare with the exact known-good trace/OEM tolerance. Account for VVT, sensor polarity, trigger-ring design and speed; a missing-tooth reference is not automatically top dead center.
8. If correlation is abnormal, confirm electrical integrity and follow the OEM mechanical/VVT/trigger-wheel checks before condemning a timing chain or belt.
9. Shut down before removing equipment, restore disturbed connections, record test-induced codes, and repeat the matched-condition capture after repair.

## Interpretation and common mistakes

There is no universal tooth count or phase angle across engines. A shifted trace can reflect mechanical timing, phaser behavior, trigger-wheel movement, wiring polarity or setup error.

Avoid using an unrelated reference engine, changing probe polarity between traces, interpreting different VVT states as chain stretch, or disassembling from a code alone.

## Required RO documentation

Record engine/sensor types, complaint/codes, reference waveform provenance, wiring/probe points, scope settings, RPM/temperature/VVT state, raw captures, reference edges and phase method, electrical/mechanical evidence, repair and matched repeat result.

## Reference

- [Pico cam/crank correlation application note — simultaneous comparison, rotation references and matched engine/VVT conditions](https://www.picoauto.com/library/application-notes/cam-and-crank-correlation). Its example angle and VVT-disconnect suggestion are not universal instructions.
`,
};
