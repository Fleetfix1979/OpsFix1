export const injectorBalanceTraining = {
  title: "Gasoline Port-Injector Pressure-Drop Balance Testing",
  summary: "Compare injector delivery using equal starting pressure and controlled pulses, separating flow imbalance from unstable supply and unsafe repeated fuel injection.",
  body: `## Purpose and when to use

Use for cylinder-specific fueling concerns after verifying electrical control. Balance assesses relative delivered fuel; it is distinct from voltage/current testing.

## Equipment

Exact OEM supported injector test, pulse settings and allowable pressure-drop spread; rated low-pressure gauge; compatible scan tool or approved injector tester; specified adapters.

## Safety and limits

Test with the engine off as directed. Never use this port-injector procedure on GDI, diesel, CNG/LPG or unknown drivers. Avoid ignition sources and depressurize before adapter removal.

Repeated pulsing can flood cylinders and damage the catalyst or cause hydrolock. Obey pulse limits and fuel-clearing instructions; do not start an engine with suspected fuel accumulation. Never power an injector directly from the battery.

## Step-by-step procedure

1. Save codes, misfire data and complaint. Confirm port-injection compatibility and the actual engine's pulse/temperature requirements.
2. Verify battery state, sufficient fuel and stable base supply pressure. Address excessive residual leak-down before comparing injectors.
3. Connect rated gauge and approved tester by the instructed depressurization/setup procedure; check leaks.
4. Prime to the prescribed starting pressure. Record that pressure and reset gauge min/max memory.
5. Pulse the selected injector by the specified routine and record its ending/minimum pressure and calculated drop.
6. Reestablish the same starting conditions for each injector and repeat the identical pulse setting. Clear min/max after every capture.
7. Compare individual drops and repeatability with OEM criteria; investigate outliers with circuit and approved delivery/leak checks.
8. Complete required fuel-clearing precautions, repair the confirmed cause and repeat the authorized test and leak checks.

## Interpretation and common mistakes

Unequal starting pressure, pulse duration, hot fuel boiling or supply leakage invalidates the comparison. A small drop can reflect restriction or inadequate electrical opening; a large drop needs confirmation, not an automatic leaking-injector verdict.

Equal drops do not prove spray quality or correct total flow. No universal pressure-drop tolerance applies to every engine.

## Required RO documentation

Record injector/system identity, OEM limits/pulse routine, battery/fuel temperature, starting and ending pressure per injector, min/max reset, repeats, calculated drops, safeguards, confirmed fault, repair and retest.

## Reference

- [PSI/Freightliner 6.0L diagnostic manual — injector balance and leak-down prerequisites](https://dtnacontent-dtna.prd.freightliner.com/content/dam/dtna-servicelit/dtna/pdfs/en_us/fccc/engines/6.0L%20Engine%20Diagnostics.pdf). The manual's engines, pulse settings and tolerances are examples, not universal values.
`,
};
