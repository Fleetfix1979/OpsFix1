export const egrFlowTraining = {
  title: "EGR Valve Command, Position & Flow Diagnosis",
  summary: "Separate EGR actuation from actual exhaust flow using commanded-position data, permitted vacuum tests and corroborating engine-response measurements.",
  body: `## Purpose and when to use

Use for EGR flow/position faults, poor idle, smoke or power complaints. Correct reported valve movement does not guarantee that the EGR passages or cooler can pass exhaust.

## Equipment

- OEM EGR layout, electronic/vacuum design, enable conditions, flow criteria and test procedure.
- Bidirectional scan tool, high-impedance meter and appropriate breakout leads.
- Regulated hand vacuum pump only for a permitted vacuum-operated device.

## Safety and limits

EGR components carry hot exhaust and may contain hot pressurized coolant. Cool fully before disassembly; follow coolant depressurization instructions if opening a cooler circuit. Use ventilation and keep clear of commanded valve movement.

Never apply battery voltage to an unknown electronic EGR valve or exceed the prescribed vacuum. Do not block, delete or defeat EGR as a repair. Run actuator tests only under the specified safe engine state.

## Step-by-step procedure

1. Save DTCs, freeze frame and complaint conditions. Identify high/low-pressure routing, coolers, bypass valves, feedback sensors and electronic versus vacuum control.
2. Inspect harnesses, hoses, connections and accessible leakage/damage. Retrieve the actual test criteria; a gasoline vacuum example is not a diesel electronic-valve specification.
3. Verify prerequisites such as operating temperature, supply/return, vacuum source and absence of inhibiting faults.
4. Under the OEM actuator test, log commanded position, reported position and relevant airflow/MAP/temperature data. Verify that any reported movement corresponds to the permitted test.
5. Where authorized, test a cooled vacuum actuator with a hand pump for movement and holding using its specified level/time. Check hoses and control transducer separately.
6. Evaluate the prescribed flow response using the relevant airflow, pressure, differential-pressure or temperature evidence. Distinguish feedback movement from actual passage flow.
7. If flow is deficient despite movement, investigate deposits, blocked passages/cooler, bypass operation, pressure conditions or inaccurate supporting sensors before replacing the valve.
8. Repair by the approved cleaning/replacement procedure, restore seals/hoses/coolant and perform required adaptation. Repeat position and flow checks under matched conditions.

## Interpretation and common mistakes

Position agreement proves only what the feedback system measures. A restricted passage can cause inadequate flow despite a passing actuator test. Idle changes from opening EGR on one gasoline example are not expected on every diesel.

A MAF change can support flow assessment only after verifying MAF plausibility and the system's strategy. Low vacuum may originate in supply/control plumbing rather than the EGR diaphragm.

## Required RO documentation

Record EGR design/routing, codes, OEM prerequisites/flow criteria, visual findings, command/position/airflow traces, authorized vacuum results, cooler/passage evidence, verified cause, repair/adaptation, leak checks and retest.

## Reference

- [HELLA — EGR designs, vacuum/electrical tests and restricted-flow limitations](https://www.hella.com/techworld/en/technical/car-electronics-and-electrics/exhaust-gas-recirculation). Example vacuum levels, resistance and idle response are application-specific.
`,
};
