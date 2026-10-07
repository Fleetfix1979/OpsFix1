export const parkingSensorsTraining = {
  title: "Ultrasonic Parking-Sensor System & False-Alert Diagnosis",
  summary: "Separate contamination, mounting, sensor/circuit faults and warning-output problems while recognizing that parking aids cannot guarantee obstacle detection.",
  body: `## Purpose and when to use

Use for false alerts, disabled parking aid or no warning. This covers ultrasonic parking systems, not radar/camera calibration or autonomous parking certification.

## Equipment

OEM activation logic, sensor layout/circuit and test-target routine; compatible scan tool; high-impedance meter/breakouts; prescribed static target and safe test space.

## Safety and limits

Secure the stationary vehicle before selecting a mode that could allow movement. Follow the OEM test setup with a qualified operator; never put a person behind a moving vehicle as a target.

Do not rely on the system to stop the vehicle. Do not inject battery voltage or a test lamp into unknown data/signal pins. Sensors can have blind zones and poor reflection from some objects.

## Step-by-step procedure

1. Record affected position, weather, warning behavior, codes and bumper/trailer history. Verify system enable conditions.
2. Inspect/clean sensors as directed; check ice/dirt, damage, excess paint, alignment and correct decoupling mounts.
3. Identify wiring, shared supplies and whether trailer recognition intentionally disables a zone.
4. Read module faults and supported distance/status parameters with the vehicle in its safe authorized test state.
5. Use the OEM-approved target at defined positions without vehicle motion, recording each zone's measured/indicated response.
6. Check warning speaker/display separately through supported output tests; no sound does not necessarily mean no sensor detection.
7. For a localized failure, test supply/return and wiring by the actual circuit method; swap sensors only if explicitly compatible and authorized.
8. Repair, restore mounting/coding as required and repeat prescribed static target and warning checks.

## Interpretation and common mistakes

One sensor or shared-feed fault may disable the system. A clicking sensor is not proof of valid ranging. Poor mounting or bumper coatings can change the acoustic path.

A successful target test does not guarantee detection of every post, bush or low obstacle. Drivers remain responsible for observing their surroundings.

## Required RO documentation

Record sensor/zone design, conditions/codes, mounting/paint/contamination, activation/trailer state, target type/positions and responses, circuit and warning-output findings, repair/coding and static retest.

## Reference

- [HELLA — ultrasonic PDC operation, mounting, diagnostics and limitations](https://www.hella.com/techworld/en/technical/car-electronics-and-electrics/ultrasound-based-parking-aid-park-distance-control-pdc).
`,
};
