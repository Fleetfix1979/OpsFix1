export const compressionTraining = {
  title: "Compression Testing — Dry, Wet & Relative Compression",
  summary: "Mechanical engine testing with dry compression, gasoline-only wet comparison, and relative compression screening; includes safe setup, cylinder identification, interpretation, and RO records.",
  body: `## Purpose and when to use

Use compression testing for misfires, uneven cranking, hard starting, or suspected loss of cylinder sealing. A dry test measures cranking pressure; a wet comparison can help investigate ring/cylinder sealing on eligible gasoline engines; relative compression screens cylinder balance from starter current or an OEM scan-tool routine. None of these tests alone identifies every cause of a misfire.

## Equipment

- Engine-specific service information, cylinder numbering, and firing order.
- Correct pressure-rated compression gauge or transducer and approved spark-plug, glow-plug, or injector adapters.
- Battery tester and approved battery support equipment.
- Scan tool, or oscilloscope and suitably rated current clamp for relative compression.
- Correct removal tools, torque wrench, eye protection, and results sheet.

## Safety and required setup

Secure the vehicle in Park/Neutral with parking brake applied and wheels chocked. Keep leads, clothing, and hands clear of moving belts and fans; automatic fans can start unexpectedly. Use exhaust extraction if warming the engine.

Disable fuel delivery and ignition by the engine manufacturer's approved method so the engine cannot start or inject fuel during the test. Do not assume disconnecting a coil alone disables injection. Follow OEM precautions for hybrid/EV automatic engine restart and require qualified personnel where isolation is needed.

Use the correct diesel pressure-rated equipment; a gasoline tester is not a substitute. Follow OEM removal procedures for plugs, injectors, and glow plugs, including temperature requirements and contamination control. **Do not perform a wet compression test on a diesel engine.** Oil can cause engine damage or hydraulic lock.

## Dry compression procedure

1. Identify the exact engine and retrieve its required temperature, minimum cranking speed, throttle position, number of compression strokes, pressure limits, and allowable cylinder variation. Verify battery condition.
2. Warm the engine only if safe and required. Shut down and disable starting combustion as described above; record whether the test is warm or cold.
3. Clean around access points before removing components. Remove plugs or other components only as directed by OEM information, label cylinder locations, and protect open ports.
4. Fit the correct adapter without damaging threads. Follow OEM throttle instructions; do not force an electronic throttle plate or wedge objects into the intake.
5. Crank using the approved control method for the specified strokes or duration, respecting starter duty cycle. Record the initial pressure rise and final stabilized pressure. Release gauge pressure between cylinders.
6. Test all cylinders under the same conditions and compare with the engine's specifications. If a reading is questionable, confirm the adapter seal, tester condition, and cranking speed, then repeat.
7. Depressurize and remove equipment. Restore components, seals, connections, and torque to OEM requirements; verify normal operation.

## Wet comparison — eligible gasoline engines only

After recording dry results, verify that both the engine and tester instructions permit a wet test. Add only the specified small, measured quantity of engine oil to the suspect cylinder; never guess the quantity or flood the cylinder. Repeat under the same cranking conditions and record the amount used and the wet result.

A substantial increase can suggest ring/cylinder sealing leakage; little change can suggest valves, head-gasket leakage, or another mechanical issue. These are diagnostic clues, not a final parts-replacement decision. Confirm with leak-down or the applicable mechanical diagnostic tree. **Do not apply this wet-test procedure to diesel engines.**

## Relative compression procedure

1. Leave the engine assembled as required by the chosen OEM routine or scope method. Verify battery condition and disable combustion using the approved method.
2. For an OEM scan-tool routine, follow its engine-specific prompts. For current-waveform testing, zero a suitable high-current clamp and fit it around the appropriate single battery/starter conductor; confirm range, orientation, and scope settings.
3. Capture several consistent cranking cycles without starting the engine. Compare the repeating compression peaks; retest unstable traces after checking battery, starter, and connection problems.
4. Identify cylinder location using verified OEM routine labels or a suitable synchronized reference and the correct firing order. A screen label or first waveform peak is not automatically cylinder #1.
5. Treat imbalance as a screening result. Confirm suspect cylinders with absolute compression and/or leak-down testing before recommending internal engine parts.

## Interpretation and common mistakes

Use engine-specific limits, not one universal PSI or percentage rule. All cylinders being similarly low may reflect test setup, cranking speed, or valve timing—not just uniform wear. Two adjacent low cylinders may suggest a shared sealing issue but require confirmation.

Avoid testing only one cylinder, mixing warm and cold readings, relying on an unstable battery, using the wrong adapter, adding excess oil, or treating relative balance as proof that absolute compression is good.

## Required RO documentation

Record vehicle/engine identity, complaint, relevant codes, OEM reference and limits, warm/cold condition, battery/cranking condition, combustion-disable method, equipment/adapter, and every cylinder's dry result with units. Include wet oil quantity/results if permitted, relative waveform or scan-tool report, verified cylinder mapping, follow-up evidence, and post-restoration checks.

## References

- [Mityvac MV5525 compression tester instructions — dry/wet testing and diesel wet-test prohibition](https://cdn.skfmediahub.skf.com/api/public/0901d19680cc7226/pdf_preview_medium/0901d19680cc7226_pdf_preview_medium.pdf).
- [Pico Technology — compression testing and relative-compression limitations](https://www.picoauto.com/library/picoscope-automotive-training/training/compression-testing-by-pico-technology).
`,
};
