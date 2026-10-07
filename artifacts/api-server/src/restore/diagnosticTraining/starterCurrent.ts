export const starterCurrentTraining = {
  title: "Starter Current-Draw & Cranking-Speed Testing",
  summary: "Diagnose slow or failed cranking by correlating current, battery voltage, cranking speed, and loaded circuit drops while preventing starting and respecting starter duty cycle.",
  body: `## Purpose and when to use

Use for slow cranking, intermittent cranking, or suspected starter overload after battery condition is confirmed. Current alone cannot distinguish a faulty starter from an engine mechanical problem or circuit resistance.

## Equipment

- OEM starter/engine specifications, wiring diagram, combustion-disable method, and cranking duty cycle.
- Rated DC high-current clamp, voltmeter, and secure insulated leads.
- Scan tool or approved means to measure cranking RPM.
- Automotive scope if a waveform capture is needed; battery performance tester and voltage-drop tools.

## Safety and stop conditions

Secure the vehicle in the OEM-prescribed Park/Neutral state, apply the parking brake, and use chocks as required. Keep people, leads, and clamps clear of rotating/hot parts and unintended vehicle movement.

**Disable combustion with the approved OEM method before cranking; do not improvise by opening high-pressure fuel lines.** Confirm remote-start and automatic stop/start cannot activate unexpectedly. Connect test equipment with the engine off.

**Never place a handheld meter in series with the starter cable.** Use a correctly rated current clamp; never bridge starter terminals or bypass safety interlocks as a generic test. Respect the exact maximum crank duration and cooling interval. Stop for smoke, overheated cables, abnormal mechanical noise, or an engine that appears locked.

## Step-by-step procedure

1. Identify engine/starter type, system voltage, symptom, and conditions when it occurs. Verify each relevant battery's performance/charge and inspect starter connections, mounting, and accessible wiring.
2. Retrieve the OEM current, cranking-voltage and RPM limits, temperature conditions, disable method, and duty cycle. A hybrid/EV motor-generator starting system needs a separate procedure.
3. Prevent starting and secure the vehicle. Zero the clamp away from the conductor and fit it around the specified single starter feed/return conductor; verify direction/range. If using a battery conductor, account for other loads and parallel current paths.
4. Connect the voltmeter at battery posts or the specified measurement point. Configure RPM logging or scope capture so voltage, current, and speed correspond to the same cranking event.
5. Crank only for the permitted interval. Record engagement/inrush separately from sustained cranking current, minimum specified voltage measurement, and cranking RPM. End promptly and allow the prescribed cooling period before another attempt.
6. Compare all three readings with engine-specific limits. If slow cranking occurs, perform loaded positive- and ground-side voltage-drop checks to isolate circuit resistance.
7. If excessive current and low speed remain with adequate supply and acceptable drops, follow OEM checks for starter or engine/accessory mechanical drag. Do not keep trying to crank a suspected locked or liquid-filled engine.
8. If there is no cranking, use the OEM control-circuit/interlock diagnostic path. A near-zero current reading alone does not prove the starter motor is defective.
9. Repair the confirmed cause, restore the combustion/starting controls, and verify normal starting. Save an equivalent post-repair capture if safe.

## Interpretation and common mistakes

High sustained current with low speed can reflect starter internal trouble or engine mechanical drag. Low current with slow speed can indicate excessive circuit resistance, but interpretation requires measured voltage, loaded drops, and battery health.

Do not compare the brief engagement peak with a sustained-current specification, use another engine's amperage/RPM values, or equate a relative-compression waveform with a starter performance test. Parallel feeds may require multiple measurements.

## Required RO documentation

Record vehicle/engine/starter, complaint and temperature, battery tests, OEM limits/duty cycle, security and disable method, clamp conductor/zero/range, simultaneous sustained/inrush current, cranking voltage/RPM, loaded voltage drops, mechanical/control findings, repair, repeat result, and restored starting controls.

## Reference

- [DENSO Starters & Alternators technical manual — starting-system current draw, cranking speed/voltage, voltage drops, and overheating precautions](https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf). Use current OEM limits rather than the manual's typical numerical examples.
`,
};
