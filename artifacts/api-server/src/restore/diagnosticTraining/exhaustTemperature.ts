export const exhaustTemperatureTraining = {
  title: "Exhaust Gas Temperature (EGT) Sensor Plausibility & Circuit Testing",
  summary: "Check cold-soak and operating temperature trends at the correct exhaust locations while respecting NTC/PTC designs and regeneration safety limits.",
  body: `## Purpose and when to use

Use for exhaust-temperature circuit faults, implausible regeneration data or component-protection complaints. Verify the measurement before assessing DPF/SCR performance or allowing a high-temperature service routine.

## Equipment

- OEM sensor map, naming, sensor type, temperature curve, tolerance and diagnostic procedure.
- Recording scan tool, high-impedance meter and approved breakout leads.
- Suitable independent temperature equipment only where the OEM permits a meaningful comparison.

## Safety and limits

Exhaust components may remain dangerously hot after shutdown. Cool before handling or removal. Do not initiate forced regeneration while exhaust-temperature plausibility faults remain unresolved.

Do not apply a flame to the sensor or substitute a generic resistor to enable regeneration. Resistance tests require an identified passive sensor, isolation and power off. Electronic sensors need their prescribed test.

## Step-by-step procedure

1. Save DTCs, freeze frame, regeneration history and complaint. Map each PID to its actual physical sensor before measuring.
2. Obtain the sensor's NTC, PTC or electronic design and correct temperature/signal relationship. Different exhaust locations may use different sensors.
3. After an adequate cold soak, compare all relevant exhaust temperatures with ambient conditions and the OEM tolerance. Record residual heat and soak duration.
4. Inspect accessible connectors, heat shields and harness routing for abrasion, melting, water entry or vibration damage.
5. For an approved passive-sensor test, isolate and measure resistance at a credible measured temperature using its specific curve. Do not assume resistance decreases with heat on a PTC design.
6. Verify the specified supply/bias, return and isolated wiring tests. An extreme PID may be a circuit-fault substitution, not actual exhaust temperature.
7. Once cold/circuit plausibility is established, record normal safe warm-up trends at the OEM conditions. Sensors at different locations need not rise equally or simultaneously.
8. Repair and repeat cold/circuit and permitted operating checks. Run regeneration or other high-temperature tests only after all OEM prerequisites and safety controls are satisfied.

## Interpretation and common mistakes

Sensor numbering differs by vehicle; replacing the wrong location is a common error. A fixed extreme reading can implicate an open circuit or substitute strategy without identifying which component failed.

Surface infrared readings are not direct exhaust-gas measurements. Temperature differences across a catalyst/DPF depend on operating state and active reactions; they are not a universal restriction or regeneration verdict.

## Required RO documentation

Record sensor location/PID mapping/type, codes, cold-soak context, OEM curve/tolerance, temperature/circuit measurements, harness findings, warm-up trends and conditions, regeneration decision/prerequisites, confirmed cause, repair and retest.

## Reference

- [HELLA — EGT sensor NTC/PTC operation, location mapping and circuit/scan diagnosis](https://www.hella.com/techworld/us/technical/sensors-and-actuators/checking-the-exhaust-gas-temperature-sensor). The illustrated vehicle's sensor numbers and substitute reading are not universal.
`,
};
