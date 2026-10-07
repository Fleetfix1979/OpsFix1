export const manifoldVacuumTraining = {
  title: "Intake-Manifold Vacuum Testing — Gasoline Engines",
  summary: "Use an approved manifold-vacuum connection to screen suitable gasoline engines, account for altitude and engine controls, and confirm suspected faults with additional tests.",
  body: `## Purpose and applicability

Use when the OEM diagnostic tree calls for manifold-vacuum assessment on a suitable gasoline engine with idle, performance, or suspected mechanical/intake problems. This is a screening measurement, not a cylinder-specific fault diagnosis.

**Do not apply conventional throttled-gasoline vacuum expectations to an unthrottled diesel engine.** Turbocharging, variable valve timing/lift, throttle strategy, altitude, and engine design affect readings. Vacuum-pump output and brake-booster vacuum are separate tests.

## Equipment

- Engine-specific service information, approved manifold connection, expected conditions, and applicable limits.
- Suitable vacuum gauge or pressure transducer, secure hose/adapters, and verified zero/reference.
- Scan tool for RPM, MAP/barometric data, coolant temperature, throttle and valve-control state as available.
- Eye protection and exhaust extraction.

## Safety and setup

Secure the vehicle and install/remove equipment with the engine off and safe to access. Keep hoses/leads clear of fans, belts, and hot exhaust; prevent loose parts from entering the intake.

**Do not disconnect or compromise brake-booster vacuum plumbing for a generic manifold test.** Do not road-test with safety-system vacuum plumbing disturbed. A brake-booster line may have a check valve/reservoir and may not represent manifold pressure.

Use an OEM-approved port; do not drill the manifold or pierce safety-system hoses. The gauge/adapter must withstand any possible pressure at the selected connection. On a boosted engine, an ordinary vacuum-only gauge can be damaged if exposed to boost.

## Step-by-step procedure

1. Identify the engine design, complaint, codes, and relevant control data. Confirm the method is applicable and retrieve the specified connection, temperature, RPM, accessory state, and interpretation criteria.
2. With the engine off, inspect accessible intake hoses and connections. Choose the approved manifold source, not an arbitrary ported-throttle, vacuum-pump, reservoir, or booster connection.
3. Check the gauge zero and units. Fit a sealed adapter without introducing an intake leak; preserve any required control circuits using only the approved arrangement.
4. Provide extraction, start the engine, and bring it to the specified safe temperature/operating state. Record actual RPM, temperature, relevant throttle/valve-control state, altitude or barometric pressure, and vacuum reading.
5. Observe both average level and needle/waveform behavior under the prescribed steady condition. Record whether the signal is stable, regularly fluctuating, or irregular; a heavily damped hose/gauge may hide pulses.
6. Perform additional RPM changes only if specifically permitted by the OEM/tool procedure. Keep within engine and equipment limits; do not perform a generic full-throttle “snap” test on every engine.
7. If readings are abnormal, shut down and verify adapter sealing, the correct source, instrument reference, and control conditions. Recheck before interpreting a suspected mechanical fault.
8. Use confirmatory tests appropriate to the evidence: approved intake-leak testing, compression/leak-down, ignition/fuel checks, cam-timing verification, or exhaust-backpressure measurement. Do not replace an engine component solely from a needle pattern.
9. Shut down, remove equipment, restore the port/hose and clips, and check for introduced leaks. After an approved repair, repeat under equivalent conditions and verify the complaint.

## Interpretation and common mistakes

Manifold vacuum is pressure below local atmospheric pressure; an absolute MAP value is not the same number. Compare using the same pressure reference and units. Do not subtract values reported in different units without conversion.

A low/unstable reading can have several causes, including intake leakage, combustion irregularity, valve/control behavior, timing, or restriction. It does not uniquely prove a burned valve or blocked exhaust.

There is no universal normal vacuum band for every engine and altitude. Avoid applying a conventional gauge leaflet's example as a blanket pass/fail threshold, testing through a ported source, or leaving a disconnected hose that creates the very leak being diagnosed.

## Required RO documentation

Record engine and applicability, complaint/codes, OEM criteria, exact port and preserved circuits, instrument/units/reference, altitude/barometric pressure, RPM/temperature/control states, average and fluctuation readings or waveform, setup checks, confirmatory evidence, repair, repeat result, and restored-port leak check.

## Reference

- [OTC 5613 vacuum/pressure gauge instructions — manifold-source connection and running-engine observation](https://otctools.com/sites/default/files/0001-000-3906_5613_label.pdf). Its conventional gasoline-engine examples are not universal limits. Its fuel-test and PCV procedures are outside the scope of this manifold guide.
`,
};
