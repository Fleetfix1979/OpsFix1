export const fuelTankPressureTraining = {
  title: "Fuel Tank Pressure (FTP) Sensor Zero & Low-Pressure Response Testing",
  summary: "Verify FTP zero, circuit integrity and measured pressure response before using sensor data to diagnose EVAP leaks or restrictions.",
  body: `## Purpose and when to use

Use for tank-pressure circuit/plausibility faults or questionable EVAP monitor data. These sensors measure very small pressure differences and must not be treated as boost sensors.

## Equipment

OEM FTP location, circuit/transfer curve, equalization method and allowed range; scan tool; high-impedance meter; approved low-pressure reference and EVAP adapter.

## Safety and limits

Never apply shop air, unrestricted vacuum or boost-test pressure to an EVAP sensor or tank. Use approved inert-gas equipment within the specified range. Prevent sparks around fuel vapors.

Equalize pressure by the OEM method before opening connections. Do not apply battery power or an incandescent test lamp to signal/reference pins. Resistance checks require isolated, de-energized wiring.

## Step-by-step procedure

1. Preserve codes, freeze frame, fuel level and temperature. Identify whether the PID is gauge pressure, voltage or a translated value.
2. Retrieve the actual zero/transfer information and sign convention. Confirm sensor ports and hoses where fitted.
3. Safely equalize tank pressure as specified, then record the zero reading against a credible reference.
4. Inspect port/hoses, connector seals and harness for restriction, damage or contamination; do not insert tools into the element.
5. Verify connected supply/return and raw signal by the approved circuit procedure; compare with scan conversion.
6. Apply only the permitted small measured pressure/vacuum steps with the authorized fixture and record response and return to zero.
7. Investigate mismatch by separating sensor bias, blocked connection, shared reference fault and real retained tank pressure.
8. Restore the system, repair the established fault and repeat zero/response and applicable EVAP checks.

## Interpretation and common mistakes

A cap-off example voltage from another vehicle is not a universal FTP zero. Fuel vapor generation, temperature and a blocked vent can create real pressure.

A signal that does not change may result from a blocked hose or an unconnected test path. Incorrect PID sign or units can reverse the apparent conclusion.

## Required RO documentation

Record sensor/PID identity and units, codes/fuel/temperature, OEM zero/range, equalization method, reference pressures, supply/return/raw signal, step responses and zero recovery, port findings, repair and retest.

## Reference

- [Honda 99-075 — FTP atmospheric baseline, hose restrictions and measured EVAP response](https://static.nhtsa.gov/odi/tsbs/2013/SB-10053545-3978.pdf). Its voltages and pressure/vacuum targets apply only to the listed systems.
`,
};
