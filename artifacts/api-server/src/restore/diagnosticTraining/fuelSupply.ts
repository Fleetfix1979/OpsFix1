export const fuelSupplyTraining = {
  title: "Low-Pressure Fuel-Supply & Inlet-Restriction Testing",
  summary: "Check the defined low-pressure supply side for pressure, restriction, and aeration before blaming high-pressure components; use fuel-rated tools, OEM ports, and strict pressure-side separation.",
  body: `## Purpose and when to use

Use for hard starting, low power, fuel starvation, or a fuel-pressure complaint when the OEM diagnostic tree calls for checking the supply side. Low-pressure supply and high-pressure injection are different circuits.

## Equipment

- Exact engine/fuel-system diagram, approved ports, pressure/restriction specifications, and priming procedure.
- Fuel-compatible pressure/vacuum instruments, rated hoses, seals and adapters for the identified circuit.
- Scan tool for pump command, actual data, and required diagnostic routines.
- Approved aeration/flow test equipment only when the OEM specifies it.
- Eye protection, fuel-resistant gloves, spill equipment, approved collection container, and ventilation.

## Safety and system identification

**Never connect a low-pressure gauge to a common-rail, gasoline direct-injection rail, or high-pressure injection line.** The word “low-pressure” does not mean every kit is compatible: confirm the circuit's maximum possible pressure, fuel type, temperature, and tool ratings.

Relieve pressure and prevent unintended pump/engine operation before opening the specified circuit. Fuel pumps may operate at key-on or wake-up. Keep fuel away from ignition sources, hot exhaust, sparks, and electrical connections; clean spilled fuel before energizing the system.

**Do not crack high-pressure lines to check for fuel.** Never feel for leaks with a hand; injection injury requires urgent medical attention. Do not use unregulated air to pressurize a tank or improvise transparent tubing. Stop immediately for leaks or unstable connections.

## Step-by-step procedure

1. Identify the exact engine, fuel type, supply-pump arrangement, filter configuration, complaint, and relevant codes/freeze-frame data. Check fuel level in all applicable tanks, recent service, filter condition, and evidence of contamination or external leakage.
2. Retrieve the applicable pressure and/or inlet-restriction procedure, port locations, operating conditions, pump command, tool requirements, and priming instructions. A suction-side diesel circuit and an electric pressure-fed system need different methods.
3. With the engine/pump safely disabled and specified pressure relieved, clean the connection area. Install the approved fuel-rated adapter/gauge at the designated low-pressure port, keeping debris out and avoiding damage to seals/connectors.
4. Restore the permitted test state and prime as required. Check connection integrity using the approved method before running. Do not start or run the engine if the setup leaks.
5. Record supply pressure at the specified key-on, cranking, idle, or other authorized conditions. Compare sensor readings with the mechanical measurement only at comparable locations and pressure references.
6. If the OEM calls for an inlet-restriction test, connect the specified vacuum/differential instrument at its designated port and record under prescribed flow/RPM conditions. Excess restriction must be investigated upstream; do not assume it always means a filter.
7. Check aeration only using the prescribed rated observation equipment/procedure. Distinguish introduced adapter leaks from vehicle air ingress. A suction-side leak may admit air without visibly leaking fuel outward.
8. For an electrically driven supply pump, check command and loaded power/ground as required before recommending replacement. Normal static pressure does not prove sufficient flow under demand; perform a separate approved flow test when indicated.
9. Shut down, disable the pump, and relieve pressure as instructed before removing equipment. Restore fittings/seals, prime using the OEM method, and verify no leakage, acceptable measurements, and symptom resolution after repair.

## Interpretation and common mistakes

There is no universal PSI or inlet-vacuum limit for all fuel systems. State whether a reading is gauge pressure, vacuum, or differential pressure and record its location and units.

Low rail pressure does not alone prove a failed high-pressure pump. Supply restriction, aeration, contamination, electrical control, or other faults can cause similar symptoms. Never clamp a return line or dead-head a pump unless a separate OEM procedure explicitly requires and safely controls it.

## Required RO documentation

Record engine/fuel/filter configuration, complaint/codes, tank levels and fuel condition, OEM criteria, port/circuit identity, gauge/adapter ratings, pressure-relief and priming method, RPM/pump command, pressure/restriction readings with units, aeration or approved flow results, electrical findings, confirmed cause, repairs, repeat results, and restored-line leak checks.

## References

- [Detroit DD-platform diagnostic bulletin — supply pressure, fuel restriction/aeration, filter configuration, and priming requirements](https://static.nhtsa.gov/odi/tsbs/2013/MC-10142009-9999.pdf). Apply only the low-pressure checks relevant to the current engine procedure; its high-pressure operations are outside this guide.
- [Volkswagen diesel fuel-system bulletin — verify low-pressure supply before condemning the high-pressure pump](https://static.nhtsa.gov/odi/tsbs/2023/MC-10247540-0001.pdf). This is diagnostic context for specified TDI models, not a universal test-port or pressure specification.
`,
};
