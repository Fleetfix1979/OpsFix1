export const evapSmokeTraining = {
  title: "EVAP Fuel-Vapor System Low-Pressure Smoke / Flow Testing",
  summary: "Locate fuel-vapor leaks with an EVAP-approved inert-gas smoke machine while controlling vent state, pressure and interpretation of flow.",
  body: `## Purpose and when to use

Use for EVAP leak faults after confirming the sensor and monitor conditions. This is not an intake smoke procedure; fuel vapors require different gas and safety controls.

## Equipment

OEM EVAP layout, pressure limit, valve states and access point; EVAP-approved regulated smoke/flow tester; prescribed inert gas and solution; compatible adapters; scan tool; UV-rated PPE if needed.

## Safety and limits

Test with the engine off, away from ignition sources and in ventilation suitable for fuel vapors. Use the tester's specified inert gas for EVAP. Never introduce shop air or oxygen into the fuel tank.

Never connect unregulated gas directly to the vehicle or exceed its EVAP pressure limit. The machine's inlet supply pressure is not the allowed vehicle test pressure. Release test pressure before disconnecting.

## Step-by-step procedure

1. Save codes, freeze frame, fuel level, ambient conditions and monitor status. Inspect cap/filler and accessible vapor lines.
2. Identify EVAP architecture and the approved connection. Confirm that the fuel-tank-pressure reading is plausible before relying on it.
3. Set up the machine with prescribed inert gas/solution and verify its function using the instructed reference check.
4. Connect with the engine off. Configure purge, vent and bypass valves by the actual OEM routine; normally open vents are not faults.
5. Fill at the specified low pressure and allow the system volume to stabilize. Observe both flow and pressure; verify smoke reaches the tested section.
6. Inspect approved points for escaping smoke or fresh dye, including cap/filler, canister, hoses and module seals. Use adequate access without unsafe tank removal.
7. Isolate sections only by the approved method and repeat to pinpoint a leak. Distinguish a blocked path from a genuinely sealed system.
8. Repair, restore every valve/hose/access-port seal, relieve pressure and repeat leak/flow checks and the prescribed monitor confirmation.

## Interpretation and common mistakes

Zero flow can mean no leak or no flow path. Initial flow into a large tank is not automatically leakage. Temperature and fuel evaporation affect pressure decay; monitor enable conditions matter.

A smoke pass at one condition does not exclude an intermittent valve seal or cap fault.

## Required RO documentation

Record codes/fuel/temperature, architecture and valve states, tester/gas/solution, vehicle pressure limit and actual pressure, stabilization/flow, leak location and isolation, repairs/restoration and repeat/monitor results.

## Reference

- [OTC LeakTamer manual — EVAP inert-gas safety and smoke/flow use](https://otctools.com/sites/default/files/564766%20EN.pdf). Follow both the machine instructions and the vehicle's lower applicable limits.
`,
};
