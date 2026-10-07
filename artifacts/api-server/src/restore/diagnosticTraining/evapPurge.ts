export const evapPurgeTraining = {
  title: "EVAP Purge Valve Sealing & Controlled-Flow Diagnosis",
  summary: "Separate an electrically active purge valve from a valve that seals and meters vapor correctly, accounting for rich or lean purge effects.",
  body: `## Purpose and when to use

Use for rough starts after refueling, idle mixture problems or purge-related faults. An audible click or resistance reading does not prove a closed valve seals.

## Equipment

OEM vapor routing, purge design, seal/flow criteria and enable routine; bidirectional scan tool; approved low-pressure/vacuum equipment; high-impedance meter and breakout leads.

## Safety and limits

Avoid fuel-vapor ignition and use ventilation. Stop if liquid fuel enters a vapor line. Never apply battery voltage to an unknown purge valve or pressurize the tank with shop air.

Disconnect hoses only under the prescribed safe engine/system state. Do not clamp brittle hoses or leave vapor plumbing open after testing. Do not defeat purge as a permanent repair.

## Step-by-step procedure

1. Save codes, refueling history, complaint and original trims. Confirm the correct valve and its commanded closed/open convention.
2. Inspect vapor hoses, wiring and canister contamination. Identify whether fresh fuel vapor or a saturated canister could affect results.
3. Verify required valve feed/driver and the OEM enable conditions without using a test lamp on control pins.
4. With the specified closed command and setup, check for unwanted flow/vacuum using the approved seal test.
5. Run a permitted stepped purge command and record command, valve response and relevant pressure/mixture changes.
6. Compare sealing and flow with OEM criteria. Separate a restricted hose/canister or absent vacuum source from a valve that does not open.
7. If an electrical test passes but sealing fails, corroborate the valve leak independently before replacement; if command is absent, investigate enable logic.
8. Restore hoses/connectors, repair the established fault and repeat closed sealing, commanded flow and complaint conditions.

## Interpretation and common mistakes

Purge can drive correction rich when vapor is concentrated and lean when mostly air flows. Trim direction alone does not identify the valve. A closed-duty PID does not always mean the same electrical state on every application.

An actuator click proves movement/noise, not seal integrity or calibrated flow.

## Required RO documentation

Record architecture, codes/refuel conditions, OEM command/seal criteria, electrical findings, closed flow result, stepped commands and pressure/trim response, hose/canister context, confirmed cause, repair and retest.

## Reference

- [Honda bulletin 99-075 — purge and vapor-system isolation examples](https://static.nhtsa.gov/odi/tsbs/2013/SB-10053545-3978.pdf). Its Honda/Acura valve names, vacuum limits and commands are application-specific.
`,
};
