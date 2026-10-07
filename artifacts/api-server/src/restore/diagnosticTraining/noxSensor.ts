export const noxSensorTraining = {
  title: "NOx Sensor Readiness, Communication & SCR Plausibility Checks",
  summary: "Separate unavailable or biased NOx measurements from real SCR performance concerns by checking readiness, power, communication and operating conditions first.",
  body: `## Purpose and when to use

Use for NOx sensor communication/readiness faults, SCR efficiency complaints or derate warnings. A downstream NOx value alone cannot identify a failed catalyst, DEF supply problem or biased sensor.

## Equipment

- Engine-specific NOx/SCR sensor layout, network diagram, readiness criteria and diagnostic routine.
- Compatible recording scan tool, high-impedance meter and approved network/circuit test equipment.
- Service information for correct sensor/module identity, adaptation and emission-monitor confirmation.

## Safety and limits

Cool the exhaust before handling the sensor or harness. Keep clear of hot components during permitted operating tests and use effective ventilation. Do not bypass emissions controls or use an emulator to avoid a derate.

The probe and its electronic module are a matched assembly. Do not apply battery voltage, a test lamp or an ohmmeter to the sensing cells or unknown data pins. Do not run an emissions service routine with unresolved safety/prerequisite faults.

## Step-by-step procedure

1. Save all engine/aftertreatment codes, freeze frame and derate status. Map upstream/downstream sensors and verify correct installed part/module positions.
2. Inspect exhaust leakage, harness heat/water damage, terminals and module mountings when cool. Do not ignore an upstream combustion or EGR fault.
3. Verify module power and return under specified connected conditions. Follow OEM communication checks for missing messages before interpreting sensor concentration data.
4. Record heater/readiness/validity flags. A missing, default or not-ready value must not be treated as a measured zero NOx concentration.
5. Under the OEM's safe enabled test conditions, log upstream/downstream NOx, SCR/exhaust temperature, load, dosing status and related faults.
6. Account for exhaust transport delay and sensor response. Do not compare unrelated instantaneous readings during a transient as if both represent the same exhaust sample.
7. If readings are valid but performance is suspect, follow the OEM sequence for sensor plausibility, DEF quality/delivery, exhaust leaks and engine-out NOx before judging catalyst efficiency.
8. Repair the verified cause, use the correct complete sensor/module if replacement is required, perform prescribed adaptation and confirm the relevant diagnostic/monitor results.

## Interpretation and common mistakes

Power and network communication can pass while an aged sensor remains biased. Conversely, a communication fault is not proof the sensing element failed.

SCR reduction depends on temperature, dosing, load and valid sensor operation. There is no universal upstream/downstream percentage or single ppm value that diagnoses every catalyst. Do not clear learned efficiency values merely to suppress a warning.

## Required RO documentation

Record sensor positions/part identity, codes/derate status, OEM enable criteria, power/return/network findings, validity/readiness, NOx and temperature/load/dosing time traces, delay considerations, corroborating DEF/engine tests, repair/adaptation and monitor result.

## Reference

- [HELLA — NOx sensor/module operation, communication diagnosis, parameter checks and replacement notes](https://www.hella.com/techworld/en/technical/car-electronics-and-electrics/nitrogen-oxide-sensor-nox-sensor). Examples and sensor torque/adaptation requirements remain application-specific.
`,
};
