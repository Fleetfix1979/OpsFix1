export const tpmsDiagnosisTraining = {
  title: "TPMS Actual-Pressure, Sensor Identity & Relearn Diagnosis",
  summary: "Separate genuine tire-pressure loss from direct-sensor, registration and indirect wheel-speed system faults before programming or replacing parts.",
  body: `## Purpose and when to use

Use for pressure warnings, missing wheel readings or faults after tire/wheel work. Direct radio-sensor and indirect wheel-speed systems require different checks.

## Equipment

OEM TPMS architecture, placard pressures and registration routine; calibrated tire gauge; compatible activation/programming tool for direct systems; scan tool.

## Safety and limits

Do not dismiss a warning or initialize the system before checking actual tire safety/pressure. Inflate to the applicable placard/load specification, not the tire sidewall maximum.

Use approved tire equipment and sensor-handling procedures. Never defeat TPMS or program an incompatible sensor to hide a fault. Do not drive on an unsafe tire to complete a relearn.

## Step-by-step procedure

1. Record warning behavior, codes, missing positions and recent tire/rotation work. Identify direct versus indirect TPMS.
2. Inspect all required tires, including a monitored spare where applicable, for damage/leaks and measure actual pressure under specified conditions.
3. Correct verified pressure/tire faults first and record placard, load and temperature context.
4. For direct TPMS, activate each compatible sensor and record ID, pressure, temperature/status and wheel location; distinguish waking from registering.
5. Compare received/registered IDs with the physical wheels and investigate dead/incompatible sensors, interference or receiver faults by the OEM routine.
6. For indirect TPMS, investigate wheel-speed/tire-size faults and follow the prescribed initialization; do not search for nonexistent radio sensors.
7. Perform required programming/registration/relearn only after correctness is established; confirm the system's actual completion conditions.
8. Recheck displayed or monitored status and warning operation, with an authorized safe drive only when required and tires are fit for service.

## Interpretation and common mistakes

A pressure warning and a system-malfunction warning differ by vehicle. A direct sensor can transmit while its ID is absent or assigned incorrectly in the module.

Transmission frequencies, spare monitoring and learning differ; no generic frequency or drive duration applies. Indirect initialization at wrong pressure can conceal a problem.

## Required RO documentation

Record architecture/warning/codes, actual pressures and specification/temperature, tire/leak condition, direct IDs/positions/status or indirect wheel-speed findings, programming/relearn routine, completion and final status.

## Reference

- [HELLA — direct/indirect TPMS, activation, identification and service/relearn distinctions](https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/tyre-pressure-monitoring-system/tyre-pressure-monitoring-system/).
`,
};
