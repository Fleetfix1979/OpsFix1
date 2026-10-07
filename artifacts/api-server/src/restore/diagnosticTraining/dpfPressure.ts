export const dpfPressureTraining = {
  title: "DPF Differential-Pressure Sensor & Sensing-Line Diagnosis",
  summary: "Separate filter restriction from sensor, pressure-line and electrical faults using verified zero/operating data, correct pressure references, and OEM-specific checks before regeneration decisions.",
  body: `## Purpose and when to use

Use for implausible DPF pressure, related sensor codes or a suspected loading problem. Differential pressure measures a difference between specified points; it is not interchangeable with absolute exhaust pressure or a universal soot-mass reading.

## Equipment

- Exact aftertreatment layout, sensor/line routing, pressure specifications and authorized test procedure.
- Scan tool for differential pressure, temperatures, exhaust flow/RPM, estimated soot/ash and related faults.
- Approved low-range reference instrument and adapters only when a verification test is specified.
- High-impedance electrical test tools, eye protection, gloves and exhaust extraction for running tests.

## Safety and limits

**Allow the exhaust system to cool before disconnecting sensing lines or accessing hot components.** Prevent automatic regeneration by the OEM service procedure while working. Keep equipment clear of hot/moving parts and stop running tests for unsafe exhaust conditions.

**Do not initiate forced regeneration from a high pressure reading alone.** Regen eligibility, soot limits and fire precautions require a separate OEM procedure. Do not drill, delete or bypass the DPF.

Never blow shop air into the sensor, apply an arbitrary pressure, or interchange high/low sensing lines. Do not blow debris toward a connected sensor or use a generic gauge on hot exhaust.

## Step-by-step procedure

1. Identify engine/aftertreatment configuration, complaint, codes and previous filter/sensor service. Record relevant pressure, temperature and loading data before clearing/resetting anything.
2. Retrieve the exact sensor design and high/low port routing. Some systems use a different reference arrangement; do not assume every pressure sensor has two DPF hoses.
3. With engine off and prescribed key state, record the specified no-flow plausibility/offset reading. Compare with OEM criteria rather than assuming every display must show an exact zero.
4. After safe cooling/isolation, inspect sensing lines, hoses, clamps and ports for leaks, cracks, kinks, disconnection, condensate or plugging. Confirm routing and correct replacement parts.
5. Check supply/return/signal or digital communication according to the actual circuit. If a reference-pressure test is authorized, use its rated equipment, specified pressure/reference and correct port connections.
6. Restore the system before a permitted running test. Record differential pressure under specified RPM/flow/temperature conditions; compare like-for-like data, including units and pressure convention.
7. Investigate sensor/line faults before interpreting high pressure as filter restriction. Confirm restriction or loading through the OEM diagnostic path and supporting evidence.
8. Repair the confirmed cause and complete only required sensor adaptation/reset. Do not reset soot/ash counters merely to clear a warning or declare a filter clean.
9. Repeat no-flow and operating checks under equivalent conditions. Verify line sealing/routing, related data and symptom resolution before considering any separate regeneration/cleaning procedure.

## Interpretation and common mistakes

Blocked, leaking or reversed lines can distort the reading. Sensor offset and poor electrical return can mimic a filter issue. Differential pressure also changes with exhaust flow and temperature.

There is no universal idle pressure or soot percentage proving the DPF needs replacement. Avoid confusing units, comparing different flows, ignoring ash, or using regeneration as a sensor test.

## Required RO documentation

Record configuration, complaint/codes, OEM limits, no-flow state/offset, sensor/port routing, hose/port condition, electrical/reference-instrument results, RPM/flow/temperature and pressure units, loading evidence, repair/adaptation rationale, and repeat/leak verification.

## References

- [HELLA aftertreatment design and diagnostics — differential-pressure function and data-based diagnosis](https://www.hella.com/techworld/au/technical/exhaust-technology/exhaust-gas-aftertreatment-design-diagnostics).
- [Mack differential-pressure hoses/clamps bulletin — sensing-line leakage as a diagnostic cause](https://static.nhtsa.gov/odi/tsbs/2022/MC-10222625-0001.pdf). Its parts/application apply only to the specified chassis, not every DPF system.
`,
};
