export const fuelResidualPressureTraining = {
  title: "Gasoline Low-Pressure Fuel Residual-Pressure / Leak-Down Testing",
  summary: "Measure pressure decay after shutdown and isolate permitted low-pressure sections without assuming every loss is an injector or pump check-valve failure.",
  body: `## Purpose and when to use

Use for extended cranking after parking, suspected fuel leakage or an OEM-directed residual-pressure check. Running supply pressure and shutdown pressure retention are different tests.

## Equipment

OEM fuel-system diagram, pressure/retention criteria and isolation procedure; gasoline-compatible rated gauge/adapters; scan tool; fuel capture equipment and PPE.

## Safety and limits

Depressurize by the OEM method before connecting or disconnecting. Keep fuel away from heat/sparks and check every connection for leakage before testing. Never connect a low-pressure gauge to a GDI high-pressure rail.

Do not pinch rigid, nylon or braided fuel lines. Use only OEM-authorized isolation adapters; do not deadhead a running pump or bypass protection to imitate an older article.

## Step-by-step procedure

1. Record symptom soak duration, temperature, codes and recent fuel-system repairs. Identify return, returnless and direct-injection architecture.
2. Retrieve initial-pressure requirements, shutdown conditions, timing and allowed decay. Confirm that this procedure applies to the low-pressure circuit.
3. Safely connect the specified gauge at the approved point; inspect for external leaks.
4. Prime/run by the authorized method, establish the specified initial pressure and temperature, then shut down as directed.
5. Record pressure at the specified intervals without repeatedly reprime-starting the timing window. Allow for heat-soak effects.
6. If decay exceeds criteria, use the permitted isolation sequence to distinguish supply/check valve, regulator, injector rail and external connections.
7. Corroborate suspected injector leakage or regulator faults with the prescribed follow-up; stop if fuel accumulation or hydrolock is suspected.
8. Repair, relieve pressure before removal, restore fittings and repeat retention and leak checks under matching conditions.

## Interpretation and common mistakes

Pressure loss alone does not identify the leaking component. Some systems intentionally release pressure; all evaluations require the applicable retention specification. Gauge/adapters can themselves leak.

A pressure pass does not prove injector spray, pump flow or high-pressure-system performance.

## Required RO documentation

Record architecture/test point, complaint/soak, OEM criteria, initial temperature/pressure, timed decay, adapter leak check, authorized isolation results, corroborating evidence, repair and repeated retention/leak results.

## Reference

- [MOTOR — residual-pressure causes and system isolation](https://www.motor.com/magazine-summary/fuel-pump-pressure-volume-testing-may-2003). Older line-clamping/deadhead examples are not permission to use them on another system.
`,
};
