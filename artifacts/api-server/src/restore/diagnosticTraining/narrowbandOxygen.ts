export const narrowbandOxygenTraining = {
  title: "Narrowband Oxygen Sensor Response & Heater Testing",
  summary: "Check a conventional zirconia oxygen sensor's response, heater and circuit integrity while ruling out exhaust leaks, misfire and real mixture faults.",
  body: `## Purpose and when to use

Use for oxygen-sensor circuit/response codes or suspected inaccurate mixture feedback on a confirmed narrowband zirconia system. Wideband and titania sensors require different interpretation.

## Equipment

- OEM sensor type, bank/position, pinout, heater specifications and permitted mixture-response procedure.
- Recording scan tool, high-impedance meter, automotive scope and appropriate breakout leads.
- Approved exhaust analysis equipment when specified and effective extraction/ventilation.

## Safety and limits

Hot exhaust parts and sensor heaters cause burns. Route leads away from exhaust heat, fans and belts. Never apply battery voltage or an incandescent test lamp to a sensor signal.

Do not create a rich condition with sprayed fuel or flammable solvent. Use only an OEM-authorized response test. Resistance checks are limited to identified, de-energized heater circuits; do not ohm-test the sensing element.

## Step-by-step procedure

1. Save DTCs, freeze frame and original fuel trims. Confirm narrowband zirconia technology and identify the correct bank and upstream/downstream position.
2. Inspect wiring, connectors and the exhaust upstream of the sensor for leaks. Review misfire, oil/coolant consumption and contamination history.
3. Bring the system to its prescribed operating temperature under safe conditions. Check whether closed-loop control and the relevant monitor are actually enabled.
4. Capture the specified signal against its proper return and compare with scan data. Evaluate response and switching only under OEM-defined conditions.
5. Run the authorized rich/lean response test and record direction and response time. Restore normal operation immediately after the permitted disturbance.
6. If heater diagnosis is needed, power off and identify heater terminals from the diagram. Compare isolated heater resistance with the temperature-dependent OEM specification.
7. Verify heater feed and controlled return under the appropriate commanded conditions using rated equipment. A PWM control or disabled heater may not give a simple steady battery-voltage reading.
8. Corroborate any flat/slow signal with heater, circuit, exhaust and actual-mixture evidence. Repair the cause and repeat the response test without prematurely resetting learned data.

## Interpretation and common mistakes

A conventional zirconia sensor generally reports rich exhaust with a higher voltage and lean exhaust with a lower voltage; exact operating limits and response requirements come from the OEM. This rule is not a wideband or titania rule.

A lean indication can reflect excess oxygen from misfire or an exhaust leak. A downstream sensor need not switch like an upstream sensor. A heater fault can slow response without proving the sensing element has failed.

## Required RO documentation

Record technology/bank/position, codes, operating temperature and loop state, exhaust/misfire findings, signal reference and captures, authorized response method/timing, heater connection state/specification/readings, confirmed cause, repair and retest.

## Reference

- [HELLA — lambda sensor variants, response evaluation, exhaust-leak checks and heater testing](https://www.hella.com/techworld/us/technical/sensors-and-actuators/test-lambda-sensor). Sensor variants and example ranges must not be interchanged.
`,
};
