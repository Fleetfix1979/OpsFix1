export const airBrakeTraining = {
  title: "Air-Brake Leakage & Operating Checks",
  summary: "Secured stationary checks of commercial-vehicle air build-up, governor operation, applied/unapplied leakage, warnings, and spring-brake function using applicable specifications.",
  body: `## Purpose and scope

Use for excessive air loss, frequent compressor cycling, slow pressure build-up, warning complaints, or post-repair functional verification. This is a technician training guide, not a substitute for a complete brake inspection, current DOT requirements, or inspector qualifications.

## Equipment

- Current vehicle/component service information and applicable inspection criteria for the vehicle configuration.
- Properly rated wheel chocks, timer, readable dash gauges, and calibrated test gauges if specified.
- Approved leak-detection solution, inspection light, eye/hearing protection, and results sheet.
- Scan tool where needed for ABS/EBS faults and electronically controlled functions.

## Safety and required preparation

Work on level ground with the transmission in Neutral and the vehicle secured according to the OEM procedure. **Chock the wheels before releasing parking brakes for any test.** A tractor/trailer combination must be correctly connected and secured; note which circuits and trailers are included.

Keep people clear of brake linkages, chambers, wheels, and possible vehicle movement. Support any raised vehicle correctly. **Never dismantle a spring-brake chamber: its powerful spring can cause fatal injury.** Drain/depressurize the specified system before disconnecting air lines or removing components.

Do not road-test or release a vehicle with an unresolved unsafe brake condition. Tests that intentionally reduce pressure can cause automatic spring-brake application; conduct them only in the secured, stationary setup required by the OEM.

## Step-by-step procedure

1. Identify single vehicle versus combination, attached trailers, brake system, chamber types, complaint, and current OEM/regulatory criteria. Obtain the correct leakage limits, intervals, build-up conditions, governor limits, warning points, and spring-brake test method.
2. Inspect accessible hoses, fittings, chambers, reservoirs, drains, and connections for damage/leaks. Check both service-system gauges and warning indications. Do not treat a dash gauge as calibrated merely because it displays a number.
3. **Build-up/governor check:** with the vehicle secured, run at the specified engine speed and record pressure-rise time between the prescribed points, compressor cut-out, and cut-in. Avoid excessive cycling and follow the OEM sequence.
4. **Unapplied leakage check:** build to the specified starting pressure, shut off the engine so the compressor cannot replenish lost air, and place the key/brake controls in the required positions. Chock before any parking-brake release. Allow the initial pressure change to stabilize, then time the prescribed interval without applying service brakes and record both circuits' loss.
5. **Applied leakage check:** reset to the specified starting condition if needed. With engine off, chocks in place, and brake controls set as required, make and hold the prescribed service-brake application. After its initial pressure change stabilizes, record starting/ending pressures and elapsed time; calculate loss using the specified method.
6. Locate excessive leakage with the approved solution and component diagnostic instructions. Note whether the leak occurs with brakes released, service brakes applied, or parking brakes applied; normal brief exhaust during a control change is not the same as continuous leakage.
7. **Low-pressure warning/spring-brake checks:** using the OEM stationary procedure and the secured vehicle, reduce pressure in the specified controlled manner. Record warning activation and automatic application behavior. Do not assume one threshold or control sequence applies to every vehicle.
8. Restore pressure, parking brakes, and all controls to the safe prescribed state. Complete any required stroke/mechanical, ABS/EBS, and functional inspection by qualified personnel; an air-leak test alone does not prove braking performance.
9. After repairs, repeat the relevant checks and document compliance with the current applicable criteria. Only undertake a controlled functional driving check after stationary safety checks pass and the vehicle is safe.

## Interpretation and common mistakes

Use criteria for the exact vehicle/configuration and current inspection standard; single vehicles and combinations can have different leakage allowances. Record both circuits. An initial pressure reduction during application must not be confused with the stabilized timed leakage loss.

Frequent compressor cycling can mask leakage while the engine runs. A quiet system can still have insufficient pressure build-up or a defective warning/control function.

Avoid releasing parking brakes without chocks, leaving the compressor running during a leakage measurement, mixing intervals/criteria, ignoring a connected trailer, manually adjusting an automatic slack adjuster as a substitute for diagnosis, or declaring the vehicle safe from one passed check.

## Required RO documentation

Record vehicle/trailer configuration, complaint, criteria source, wheel-chock/security setup, gauge verification, engine/control states, both circuits' starting/ending pressure and units, elapsed times/loss rates, build-up time, cut-in/cut-out, warning/application readings, leak location/photos, repairs, repeat results, and any unresolved hold condition.

## References

- [Bendix BASIC checklist — chocking, stabilization, and applied/unapplied leak checks (manufacturer document hosted by a manual archive)](https://bendix-commercial-vehicle-systems.manymanuals.com/equipment/basic-test-checklist/user-manual-48727).
- [FMCSA — Motorcoach Brake Systems and Safety Technologies](https://www.fmcsa.dot.gov/sites/fmcsa.dot.gov/files/docs/brake_safety_systems_02-14.pdf). This booklet is motorcoach-specific background; do not apply its example limits to every tractor/trailer or use it in place of current inspection requirements.
`,
};
