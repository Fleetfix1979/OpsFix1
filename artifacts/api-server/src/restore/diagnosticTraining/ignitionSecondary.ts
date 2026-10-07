export const ignitionSecondaryTraining = {
  title: "Secondary Ignition & Coil-On-Plug Waveform Comparison",
  summary: "Use approved nonintrusive pickups to compare spark firing and burn behavior without exposing high-voltage conductors or assigning universal kV limits.",
  body: `## Purpose and when to use

Use for gasoline misfire, hesitation or suspected plug/boot/lead problems. Secondary comparison shows spark-demand behavior but must be combined with primary, fuel and mechanical evidence.

## Equipment

- OEM ignition layout, firing order, system type and safe test procedure.
- Automotive scope with a purpose-built secondary capacitive pickup or compatible nonintrusive coil-on-plug probe.
- Scan tool for cylinder identification/misfire data and an application-matched reference capture.

## Safety and limits

Secondary ignition carries hazardous high voltage. Never attach an ordinary electrical probe directly to a spark-plug lead or coil output. Do not pull a lead or lift a coil while running, and do not hold a plug by hand to watch it spark.

Install pickups with the engine off according to instrument instructions. Use coil extensions only when expressly approved and rated; do not create an open secondary circuit. Keep clear of fans, belts and hot components.

## Step-by-step procedure

1. Save codes, freeze frame and misfire counts. Identify distributor, waste-spark or COP design and the correct cylinder sequence.
2. Inspect accessible boots, wires, terminals and coil housings with power off. Obtain the correct pickup position/polarity and approved test conditions.
3. Install the nonintrusive pickup securely. Configure scope range, trigger and cylinder synchronization using the equipment instructions.
4. Capture repeat events at the specified safe operating condition. Record RPM, load, supply voltage and cylinder/coil identity.
5. Compare firing event, burn-line behavior, burn duration and post-spark oscillations between like cylinders or a matched known-good example.
6. Repeat with consistent probe orientation and contact/position. A movable COP pickup may change amplitude simply because its coupling changed.
7. Correlate abnormalities with misfire counts, primary energy charging, plug gap/condition and fuel/mechanical checks. Remove and inspect parts only after safe shutdown under the OEM procedure.
8. Repair the verified cause and repeat the same waveform and misfire checks. Confirm performance under the original complaint conditions only when safe.

## Interpretation and common mistakes

High firing demand can arise from excessive gap, resistance, lean mixture or cylinder pressure; low demand can arise from fouling or unintended leakage paths. Neither is a unique coil-failure diagnosis.

A nonintrusive COP probe may provide comparative shape rather than calibrated kilovolts. Waste-spark polarity and paired-cylinder behavior need appropriate interpretation. There is no universal burn-time or peak-kV threshold for every engine.

## Required RO documentation

Record system/cylinder/firing order, codes, probe model/location/orientation, calibration limitations, RPM/load, comparison captures, firing/burn/oscillation findings, primary/fuel/mechanical corroboration, inspected parts, repair and matched retest.

## Reference

- [Pico — secondary ignition training, nonintrusive COP probes and waveform stages](https://www.picoauto.com/library/picoscope-automotive-training/training/pico-automotive-diagnostic-training-secondary-ignition). Example spark gaps and burn times are not universal specifications.
`,
};
