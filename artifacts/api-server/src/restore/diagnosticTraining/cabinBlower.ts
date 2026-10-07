export const cabinBlowerTraining = {
  title: "Cabin Blower Motor, Resistor & Electronic Controller Diagnosis",
  summary: "Separate blower feed/return faults, motor problems and speed-control failures using the correct loaded circuit and command measurements for the installed HVAC design.",
  body: `## Purpose and when to use

Use for no blower, missing speeds, intermittent airflow or a blower that will not stop. Determine whether the system uses resistors/relays, a power module or a smart motor before selecting a test.

## Equipment

- OEM HVAC/blower diagram, control type, connector assignments, expected commands and motor current criteria.
- Scan tool, high-impedance meter, low-current clamp and automotive scope for PWM/digital control when needed.
- Properly rated fused load-test equipment only for an OEM-authorized power circuit.

## Safety and limits

The blower can start unexpectedly. Keep hands/tools out of its wheel and disconnect as directed before mechanical inspection. Follow airbag precautions if access is near restraint wiring; do not probe airbag connectors.

Never bypass a fuse or apply battery voltage to an unknown control terminal. Do not use a high-current test lamp on a PWM, reference or data wire. Direct motor powering is allowed only by the exact OEM procedure on a suitable motor, not a smart assembly.

## Step-by-step procedure

1. Save HVAC codes and describe which speeds/modes fail, including ignition-off behavior. Confirm actual airflow versus sound from the motor.
2. Retrieve the circuit architecture and criteria. Inspect filter/duct blockage, wheel debris, water ingress, melted connectors and motor/module mounting.
3. Check the proper fuse and relay/feed path. A fuse that looks intact is not a loaded-circuit test.
4. Command the blower through the specified speeds and record request, module data and motor response. Determine whether the head/controller is sending the correct analog, PWM or digital request.
5. Measure connected feed/return voltage drop under the permitted load. If the motor cannot run, use only an approved load method on identified power circuits.
6. Evaluate module output and motor current using the architecture-specific method. A meter's average voltage may obscure PWM switching; use a scope when the procedure requires it.
7. Distinguish an absent request, inadequate feed/return, failed power module/resistor/relay or defective/binding motor. Address abnormal motor load before replacing a damaged controller alone.
8. Repair the confirmed cause and retest every speed, relevant mode and shutoff state. Verify connector temperature and airflow by the OEM procedure.

## Interpretation and common mistakes

Only-high-speed operation can indicate resistor-path failure on a resistor system, but that rule is not universal for electronic controllers. Voltage at an unplugged connector does not prove the circuit can supply the motor under load.

Motor sound with weak airflow may reflect a filter, duct, wheel or door fault. Do not reuse another vehicle's connector pins or speed-voltage table.

## Required RO documentation

Record HVAC/control design, codes, failed speeds/modes, inspection findings, OEM command/current criteria, loaded feed/return drops, request/output waveform and current, isolated cause, repair and all-speed/shutoff retest.

## Reference

- [Navistar IK1900226 — control-head and blower-speed diagnosis, publicly hosted by NHTSA](https://static.nhtsa.gov/odi/tsbs/2017/MC-10115430-9999.pdf). The bulletin applies to specified TerraStar/TranStar systems; its pins and voltage table are not generic instructions.
`,
};
