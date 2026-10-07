export const acPerformanceTraining = {
  title: "A/C Pressure & Vent-Temperature Performance Diagnosis",
  summary: "Evaluate refrigerant pressures with ambient conditions, compressor control and airflow rather than adding refrigerant or replacing a compressor from one gauge reading.",
  body: `## Purpose and when to use

Use for weak/no cooling or intermittent A/C performance. This is a controlled performance assessment, not permission to recharge by pressure or open a refrigerant circuit without qualified service equipment.

## Equipment

- OEM refrigerant type/charge mass, system architecture, performance chart and diagnostic test conditions.
- Refrigerant-identification equipment and a compatible rated manifold/service station when the procedure requires connection.
- Scan tool for HVAC/pressure/compressor data, temperature probes and required PPE.

## Safety and limits

Refrigerant is pressurized and can cause frostbite. Never vent refrigerant or mix refrigerant types. Only appropriately trained/qualified personnel may connect or service the system using legally compliant recovery equipment.

R1234yf and electric-compressor/hybrid systems require their specific equipment, oil and safety procedures. Do not touch high-voltage wiring or service an electric compressor without the required qualification/isolation procedure. Never bypass pressure protection or run past OEM pressure limits.

## Step-by-step procedure

1. Save complaint, HVAC/engine codes and service history. Identify refrigerant and compressor/system design from labels and OEM information, not gauge fittings alone.
2. Inspect cabin filter, blower, doors, condenser airflow/fans and visible damage/leak indicators. Verify engine temperature and whether the controller permits compressor operation.
3. Retrieve ambient-dependent test conditions, including RPM, blower setting, doors/windows and recirculation. Establish a repeatable safe ventilated setup.
4. When connection is required and permitted, identify refrigerant and connect rated equipment by its instructions. Record ambient temperature and relevant humidity/conditions.
5. Record low/high pressures, center-vent temperature, compressor command, pressure PID and condenser fan operation after the specified stabilization time.
6. Compare all results with the actual system's chart. Check the plausibility of pressure sensor data against appropriate measurements before blaming compressor control.
7. Use the combined pattern to select further airflow, electrical, leak, restriction or compressor tests. If charge quantity must be established, use approved recovery/weighing and recharge by specified mass, not a pressure guess.
8. Repair the confirmed cause and repeat matched performance conditions. Check leaks and safely recover/disconnect equipment according to its instructions.

## Interpretation and common mistakes

Static pressure alone cannot establish correct charge mass. Variable-displacement and electric compressors need command context; a conventional clutch diagnosis may not apply.

Pressure patterns suggest possibilities rather than uniquely identifying a part. Poor cabin airflow or a blend-door fault can cause warm vents with apparently normal refrigerant pressures. There are no universal high/low pressure or vent-temperature targets.

## Required RO documentation

Record refrigerant/system identity, codes, ambient/humidity and exact test settings, airflow/fan/door findings, pressure/PID/vent temperature/compressor command, OEM chart comparison, follow-up tests and any recovered/charged mass, repair/leak checks and repeat performance.

## Reference

- [HELLA — A/C circuit operation and combined pressure/cooling-capacity diagnosis](https://www.hella.com/techworld/uk/technical/car-air-conditioning/car-air-conditioning). The example expansion-valve pressure table is not a specification for every A/C system.
`,
};
