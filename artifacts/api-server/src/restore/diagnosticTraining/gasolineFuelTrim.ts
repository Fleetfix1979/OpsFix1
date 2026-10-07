export const gasolineFuelTrimTraining = {
  title: "Gasoline Fuel-Trim Diagnosis Across Idle & Load",
  summary: "Use short- and long-term trim trends across banks and operating conditions to choose evidence-based leak, fuel-delivery, airflow or feedback tests.",
  body: `## Purpose and when to use

Use for gasoline lean/rich codes, rough running or unexplained mixture correction. Fuel trims narrow the next test; they are not a parts-replacement decision or a direct measure of fuel pressure.

## Equipment

- OEM trim strategy, bank layout, PID definitions, enable conditions and diagnostic criteria.
- Scan tool with recording/graphing and access to trims, lambda/oxygen feedback, RPM, load, MAF/MAP, purge and relevant fuel-pressure data.
- Safe road-test arrangement or an approved controlled-load facility.

## Safety and limits

Do not watch or operate a scan tool while driving. Use secured recording equipment and a qualified assistant, or capture automatically. Do not reproduce hazardous heavy-load conditions or continue with severe misfire, overheating or suspected fuel leakage.

Do not clear codes or reset fuel adaptations before preserving baseline data. Do not spray fuel/solvent to force a trim response or open high-pressure fuel circuits for this screening test.

## Step-by-step procedure

1. Save codes, freeze frame, complaint and fuel/service history. Identify banks, sensor types and whether fuel composition/adaptations are relevant.
2. Confirm warmed-up operation and the applicable closed-loop/trim enable state. Verify PID labels and units; some manufacturers use different correction conventions.
3. Inspect obvious intake/exhaust leakage and review misfire, coolant temperature, purge and airflow data. A trim complaint can originate outside the fuel system.
4. Record each bank's short-term and long-term trim at stabilized idle with RPM, load and mixture feedback. Record learned-cell context if available.
5. Capture the same PIDs at safe light and moderate load, and higher load only when allowed. Log transient/open-loop periods separately rather than treating all samples as equivalent.
6. Compare banks and the pattern across conditions. Large correction concentrated at idle directs attention toward unmetered-air/purge effects; correction persisting or worsening with load calls for airflow and fuel-delivery checks as well.
7. Select and carry out the corroborating test supported by the pattern: intake smoke, authorized purge control, measured fuel pressure/flow, airflow plausibility, sensor response or misfire/mechanical diagnosis.
8. Repair the verified fault and repeat matched conditions. Follow the OEM adaptation/reset procedure only after saving evidence and verify the relevant learned cells/monitor behavior.

## Interpretation and common mistakes

On conventional percent-trim displays, positive correction adds fuel and negative correction subtracts fuel. The control strategy and PID definition still govern interpretation. Combining short- and long-term values is a useful screen only when they represent the same applicable operating cell.

There is no universal trim percentage that diagnoses a particular part. Both-bank correction suggests a shared influence but does not prove one. Purge can push trims rich or lean depending on vapor content; high idle correction is not automatically an intake leak.

## Required RO documentation

Record engine/banks/fuel, codes/freeze frame, loop/enable state, trim PID conventions, RPM/load/temperature and per-bank data at each condition, purge/misfire/airflow context, selected follow-up test/results, confirmed cause, reset decision and matched-condition retest.

## Reference

- [MOTOR — Fuel Trim Data: A Powerful Diagnostic Tool, including load comparisons and purge examples](https://www.motor.com/wp-content/uploads/6_Fuel_0716.pdf). Published road speeds and example percentages are not mandatory test targets or universal thresholds.
`,
};
