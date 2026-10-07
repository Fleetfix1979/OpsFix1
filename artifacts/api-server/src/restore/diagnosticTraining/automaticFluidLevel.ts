export const automaticFluidLevelTraining = {
  title: "Automatic Transmission Fluid Level & Temperature-Dependent Verification",
  summary: "Verify the exact transmission's fluid level at the specified temperature and operating state, rather than applying a generic fill-plug or dipstick rule.",
  body: `## Purpose and when to use

Use after authorized fluid service, for leakage or when level plausibility is needed during shift diagnosis. This is not a list of manual/heavy-truck transmission fill-plug locations.

## Equipment

Exact transmission ID and current OEM fluid/level routine; scan tool reading actual transmission-fluid temperature; specified fill equipment, seals and torque tools; level lift/support.

## Safety and limits

Hot fluid/exhaust can burn. Secure the vehicle level on approved support; gear-selection steps require the specified operator control and no unintended movement.

Never run a transmission without sufficient fluid. Do not assume overflow means correct level with the engine off or outside the temperature window. Hybrid/high-voltage variants require their specific qualifications/isolation and procedure.

## Step-by-step procedure

1. Identify transmission variant from authoritative information and save codes, shift complaint, leakage and service history.
2. Retrieve the current fluid specification, temperature window, engine/pump state, gear sequence and level-port/dipstick instructions.
3. Inspect leakage and accessible fluid condition. Escalate metal/debris or severe burn evidence rather than masking it with a top-up.
4. Position/support level, connect temperature monitoring and verify the PID is actual transmission fluid, not engine coolant.
5. Establish any required initial fill and run the exact gear/idle routine safely; some designs require diagnostic fill functions.
6. At the specified temperature and engine/pump state, check by the correct port/standpipe or dipstick method; use only the prescribed fluid.
7. Adjust and recheck within the window. If temperature exceeds it, safely stop/cool and repeat; do not extrapolate.
8. Install specified seals/plugs and torque, inspect for leaks and verify level and relevant shift performance by the authorized routine.

## Interpretation and common mistakes

Temperature, pump operation and internal circuits change apparent level. A service refill quantity is not a universal final-level measurement. Additives or an unspecified fluid can alter operation.

ZF's published 6HP/8HP examples do not cover every generation, hybrid or other transmission. Never generalize their temperatures or shift sequence.

## Required RO documentation

Record exact transmission/fluid ID, OEM routine/version, vehicle level state, temperature PID and actual value, engine/gear/pump state, initial/final findings and fluid added, debris/leaks, seals/torque and verification.

## Reference

- [ZF — automatic-transmission temperature, variant and fill-level precautions](https://aftermarket.zf.com/us/aftermarket-portal/knowledge-hub/transmission-oil-change-for-passenger-cars/). Obtain the current procedure for the identified variant before testing.
`,
};
