export const massAirFlowTraining = {
  title: "Mass Air Flow (MAF) Sensor Plausibility & Signal Testing",
  summary: "Compare air-mass data with operating conditions and circuit measurements before blaming the sensor for fuel-trim, power, or driveability complaints.",
  body: `## Purpose and when to use

Use for air-metering faults, hesitation, poor power, or mixture corrections suggesting incorrect measured air. This is a sensor/circuit plausibility test, not a substitute for intake-leak or mechanical testing.

## Equipment

- Engine-specific MAF design, pinout, signal transfer information and expected data under defined conditions.
- Recording scan tool, high-impedance meter, approved breakout leads and, when applicable, an automotive oscilloscope.
- Safe ventilation and a controlled means of reproducing the complaint.

## Safety and limits

Keep tools and leads clear of belts, fans and hot parts. Never touch the sensing element or apply shop air to it. Do not spray arbitrary cleaners onto a hot-wire/film sensor; use cleaning only when the manufacturer authorizes the product and method. Do not apply battery voltage or a test lamp to a signal terminal.

An engine that runs better with the MAF unplugged may be using substitute calculations; this does not prove a defective MAF. Do not unplug it during a running test unless the OEM procedure specifically permits it.

## Step-by-step procedure

1. Save complaint conditions, DTCs, freeze frame and original learned data before clearing anything. Identify gasoline/diesel operation and whether the assembly also contains temperature or pressure sensors.
2. Inspect air filter fit, ducting, flow straighteners, sensor orientation, contamination and leaks downstream of the meter. Check for an incorrect replacement housing or sensor.
3. Identify supply, return and signal from the actual diagram. Determine whether output is analog, frequency or digital before choosing a measurement method.
4. Check supply and return under the specified connected operating conditions. Isolate the circuit with power off for authorized continuity checks; do not resistance-test an energized circuit.
5. Record MAF, RPM, load, MAP/boost, intake temperature and relevant mixture/EGR commands at the OEM baseline conditions.
6. Capture the raw signal using the correct range and reference. Compare its trend with scan data and OEM criteria while changing load only in a safe, authorized manner.
7. If airflow seems low, distinguish electrical bias from restricted intake, boost leakage, EGR operation or an engine that cannot move normal air. Corroborate with independent tests rather than a single idle value.
8. Repair the confirmed cause and repeat the same conditions. Perform adaptations only when directed and document the resulting data.

## Interpretation and common mistakes

Airflow depends on displacement, speed, load, altitude, temperature and system strategy. There is no universal grams-per-second idle pass/fail number. A diesel with commanded EGR cannot be judged against a gasoline example.

A plausible signal at idle can miss an intermittent dropout or load-dependent under-reporting. Fuel trims support an airflow investigation but do not uniquely identify a MAF fault.

## Required RO documentation

Record engine/sensor design, complaint/codes, intake findings, OEM criteria, pin identification, supply/return measurements, signal type and units, RPM/load/temperature/EGR conditions, captured data, corroborating tests, confirmed fault, repair and matched-condition retest.

## Reference

- [HELLA — air-mass sensor function, failure causes and circuit checks](https://www.hella.com/techworld/en/technical/sensors-and-actuators/check-air-mass-sensor).
- [MOTOR — using fuel-trim and load data to select follow-up tests](https://www.motor.com/wp-content/uploads/6_Fuel_0716.pdf). Examples are not specifications for another engine.
`,
};
