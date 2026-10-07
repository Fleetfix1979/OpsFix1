export const evapVentTraining = {
  title: "EVAP Canister Vent Valve & Fresh-Air Path Testing",
  summary: "Check vent closure and reopening separately from canister restriction, distinguishing normal open ventilation from an actual leak or refueling fault.",
  body: `## Purpose and when to use

Use for EVAP seal faults, hard refueling or abnormal tank vacuum. This tests the fresh-air route and valve, not the purge circuit or the whole-system leak result alone.

## Equipment

OEM canister/vent diagram, valve state and pressure/flow criteria; scan tool; approved EVAP low-pressure tester; meter and breakout equipment.

## Safety and limits

Fuel vapors are flammable. Use only approved inert-gas EVAP equipment and stay away from ignition sources. Never blow shop air into a tank, valve or charcoal canister.

Do not permanently cap the vent or bypass its control. Do not disturb the tank or remove vapor lines while pressure/vacuum remains; equalize by the authorized method.

## Step-by-step procedure

1. Save codes, fuel level, refueling complaint and monitor state. Identify the actual vent/fresh-air valve, filter and canister arrangement.
2. Inspect dirt/water intrusion, damaged hoses, misplaced filters and signs of liquid-fuel saturation.
3. Retrieve normally open/closed behavior and verify supply/driver under the correct command state.
4. Use the specified scan routine to close the vent while checking low-pressure sealing by the approved method.
5. Reopen the valve and confirm the permitted pressure equalization/flow response; a seal pass alone does not prove ventilation.
6. Separate valve failure from blocked filter/line, canister restriction, misrouted plumbing or incorrect control using authorized section tests.
7. Investigate tank-pressure sensor plausibility if indicated pressure does not agree with a credible low-pressure reference.
8. Repair, restore the fresh-air path and repeat closed/open checks and prescribed leak/monitor confirmation.

## Interpretation and common mistakes

Smoke leaving a normally open vent can be expected during filling; it becomes a fault only in the required sealed state. A valve can close correctly but fail to reopen or flow.

Hard refueling can originate in rollover/vapor routing or fill-neck hardware, not just a vent solenoid. Canister dust or liquid fuel can contaminate other components.

## Required RO documentation

Record vent design, complaint/codes, contamination, OEM command/state criteria, supply/driver, sealed and reopened pressure/flow results, section isolation, pressure-sensor cross-check, repair/restoration and monitor result.

## Reference

- [Honda 99-075 — canister vent/bypass commands and vapor-system section testing](https://static.nhtsa.gov/odi/tsbs/2013/SB-10053545-3978.pdf). Use the current vehicle's valve logic and limits.
- [OTC — safe EVAP smoke/flow testing](https://otctools.com/sites/default/files/564766%20EN.pdf).
`,
};
