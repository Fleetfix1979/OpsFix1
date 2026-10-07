export const crankcasePressureTraining = {
  title: "Crankcase-Pressure & Blow-By Testing",
  summary: "Measure crankcase pressure with a low-range instrument, inspect ventilation restrictions, distinguish pressure from blow-by flow, and document engine-specific findings.",
  body: `## Purpose and when to use

Use for excessive oil leakage, oil consumption, dipstick displacement, suspected breather restriction, or suspected excessive combustion leakage into the crankcase. Pressure and blow-by flow are different measurements: crankcase pressure alone does not quantify ring wear.

## Equipment

- Exact engine ventilation design, diagnostic procedure, specified port, operating conditions, and limits.
- Suitable low-range differential pressure gauge/manometer or approved sensor and sealed adapter.
- Correct oil-resistant hoses and any tool-required fluid trap.
- OEM-approved blow-by flow meter only when a separate flow test is specified.
- RPM/temperature monitoring, eye protection, and exhaust extraction.

## Safety and applicability

Secure the vehicle and install/remove equipment with the engine off and access safe. Keep hoses clear of fans, belts, hot surfaces, and oil spray.

**Do not block or clamp the crankcase breather to create a reading.** Do not pressurize the crankcase with unregulated shop air. Preserve the required ventilation path during testing and do not introduce manometer fluid into the engine.

Some engines have regulated vacuum, others different ventilation arrangements; some OEMs do not permit a consistent pressure-based evaluation for particular designs. Confirm applicability before using a generic procedure.

## Step-by-step procedure

1. Identify the engine and symptoms. Check oil level/condition and inspect accessible ventilation hoses, separators, filters, valves, and related connections with the engine off. Follow the OEM procedure for required breather-drive/sensor checks.
2. Retrieve the permitted connection point, pressure/vacuum specification, reference convention, temperature, RPM/load conditions, and instrument requirements.
3. Zero the instrument to the required reference and select suitable units and range. Fit a sealed approved adapter at the designated oil-cap, dipstick, or service port without disabling the ventilation system.
4. Run the engine only under the specified safe conditions. Record pressure sign, units, RPM, temperature, and whether the reading is steady or pulsating. Stop for unsafe pressure, oil discharge, leaks, or unstable equipment.
5. If the reading is abnormal, shut down and verify the adapter, zero/reference, hoses, and ventilation condition. Investigate a blocked separator, damaged hose, control-valve fault, or other OEM-listed cause before attributing the result to internal wear.
6. Repair a confirmed ventilation problem and repeat under the same conditions. If excessive pressure remains, follow OEM mechanical checks such as compression/leak-down or the specified blow-by flow test.
7. For an authorized flow test, use the prescribed meter, routing, and operating conditions; preserve ventilation and compare flow in the correct units with the engine's limits. Do not convert pressure directly into blow-by volume without the specified calibrated method.
8. Shut down, remove equipment safely, restore all seals/caps/hoses, and verify no introduced leaks or faults.

## Interpretation and common mistakes

Positive pressure can reflect ventilation restriction or excessive combustion leakage. Excess vacuum can indicate a ventilation-control fault on systems designed to regulate vacuum. Interpret against the exact engine design.

An oil-cap “dance,” visible vapor, or pressure reading on its own is not a valid engine-condemnation test. Do not confuse inches of water with inches of mercury, pressure with vacuum magnitude, or pressure with flow.

## Required RO documentation

Record engine, complaint, oil/breather inspection, OEM procedure and limits, instrument/adapter, measurement reference and units, temperature/RPM/load, pressure sign and readings, ventilation faults, any separate flow measurement, confirmatory mechanical evidence, repair and repeat results, and restored connections.

## References

- [BMW SI B11 03 08 — crankcase ventilation diagnosis and engine-specific measurement limitations, hosted by NHTSA](https://static.nhtsa.gov/odi/tsbs/2018/MC-10145282-9999.pdf). BMW specifications are not universal diesel specifications.
- [Detroit GHG17 DD HD — crankcase breather function, inspection, and engine-off safety, hosted by NHTSA](https://static.nhtsa.gov/odi/tsbs/2019/MC-10161146-9999.pdf). Applicable engine service information is required for pressure/flow limits.
`,
};
