export const manifoldPressureSensorTraining = {
  title: "Manifold Absolute Pressure (MAP) Sensor Plausibility Testing",
  summary: "Check key-on pressure plausibility, pressure-port condition and the correct analog or digital signal while separating real manifold behavior from sensor bias.",
  body: `## Purpose and when to use

Use for MAP/boost plausibility codes, incorrect load calculation, power loss or mixture complaints. This checks the pressure measurement system; it does not repeat a mechanical manifold-vacuum test.

## Equipment

- OEM pressure-sensor location, pressure range, diagram, signal transfer curve and test conditions.
- Recording scan tool, high-impedance meter, automotive scope and approved breakout leads.
- A calibrated pressure/vacuum reference and suitable adapter only when permitted.

## Safety and limits

Never connect unregulated shop air or exceed the sensor's allowed pressure range. Do not put solvent or a probing tool into the pressure port. Keep running-test leads clear of moving and hot components. Resistance checks require a de-energized, isolated circuit.

Do not perform unrestricted high-RPM acceleration to imitate a published example. Use the vehicle manufacturer's safe test conditions. Do not disturb brake-booster plumbing to create a test connection.

## Step-by-step procedure

1. Save DTCs, freeze frame and the condition that produced the fault. Identify whether the part measures manifold pressure, charge pressure or a combined pressure/temperature signal.
2. Obtain the correct transfer information. Determine analog voltage, frequency or serial output; a frequency-output sensor cannot be judged by average voltage alone.
3. Inspect the port and any connecting hose for blockage, collapse, leakage, oil deposits and incorrect routing. Inspect terminals and wiring.
4. At key on with the engine off and pressures equalized, compare MAP with a credible local absolute-pressure reference and the OEM tolerance. A weather report corrected to sea level is not local station pressure.
5. Measure supply and return as specified with the sensor connected. Capture the raw signal and compare its conversion with the scan-tool pressure units.
6. Log pressure, RPM and operating conditions through the authorized idle/load/overrun test. For digital sensors, evaluate frequency or the specified decoded data rather than assuming an analog slope.
7. Where permitted, apply measured pressure/vacuum with a suitable fixture and compare multiple points to the OEM curve. Stop at the allowable limits and check repeatability.
8. Investigate a mismatch by separating sensor/circuit errors from genuine engine airflow, boost-control or mechanical problems. Repair and repeat the same pressure and operating checks.

## Interpretation and common mistakes

Absolute pressure is not gauge boost or vacuum. Compare values only after converting units and references correctly. Analog signal direction and digital coding are application-specific.

An offset with engine off points toward a measurement problem but still needs verified reference pressure and circuit checks. A slow signal may reflect a blocked hose or port, not only a bad sensor.

## Required RO documentation

Record sensor location/design, codes, pressure units/reference, local ambient absolute pressure, OEM tolerance/curve, port/hose findings, supply/return, raw signal, scan values, imposed pressure points or operating conditions, conclusion, repair and retest.

## Reference

- [Pico — digital MAP signal test, pressure behavior and possible circuit/port/mechanical faults](https://www.picoauto.com/library/automotive-guided-tests/sensors/manifold-air-pressure/AGT-025-manifold-absolute-pressure-digital). Its frequency examples apply to the illustrated system, not every MAP sensor.
`,
};
