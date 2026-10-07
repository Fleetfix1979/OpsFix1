export const turboActuatorTraining = {
  title: "Electronic Turbo Actuator Command & Feedback Testing",
  summary: "Diagnose electronic boost-actuator power, communication, travel and feedback while avoiding unsafe rod adjustments or unsupported actuator/turbo combinations.",
  body: `## Purpose and when to use

Use for electronic boost-control codes, intermittent power loss or command/position mismatch. This differs from charge-air leak testing and evaluates actuator/control operation before blaming the turbocharger.

## Equipment

- OEM turbo/actuator identity, wiring, communication/control type, travel criteria and calibration requirements.
- Compatible bidirectional diagnostic tool, high-impedance meter and approved breakout equipment.
- Safe access and a recording method for position, boost and operating parameters.

## Safety and limits

Cool the turbo/exhaust before close inspection. Actuator linkage can move with ignition changes or commands; keep fingers and tools away. Never apply battery voltage to an unknown actuator or force its gearing/linkage.

Do not adjust the actuator rod or mechanical stop to chase a boost code. Do not swap gears/electronics between actuators. Some actuator/turbo combinations require matched calibration and are not independently serviceable.

## Step-by-step procedure

1. Save codes, freeze frame and complaint conditions. Identify whether control uses an intelligent networked actuator, an analog/PWM command or another design.
2. Retrieve the authorized actuator test and adjustment restrictions. Confirm the installed turbo/actuator part combination is valid.
3. With the assembly cooled and safely isolated as directed, inspect harness, plug, heat/water damage and accessible linkage without forcing movement.
4. Verify supply and return under the OEM conditions. For a networked actuator, verify required communication using its actual diagram and diagnostic procedure.
5. Run the approved actuator test in the specified engine state. Record commanded and actual positions, travel consistency and any faults generated.
6. If motion is incomplete or intermittent, distinguish electrical/control loss from actuator gearing or binding turbo geometry using only approved mechanical isolation methods.
7. When safe, compare demanded/actual boost with position and operating data at the prescribed conditions. Rule out charge-air leakage, sensor bias and other engine/exhaust causes.
8. Repair with the correct matched parts, perform required basic settings/calibration and repeat actuator and boost checks. Stop if calibration cannot be completed by the approved method.

## Interpretation and common mistakes

An underboost or overboost code does not establish actuator failure. The actuator can move correctly while boost is wrong because of leakage, restriction, turbo damage or bad measurement.

Position percentage and movement direction are design-specific. A successful key-on sweep does not prove correct operation when hot or loaded. Calibration is not a workaround for a binding mechanism.

## Required RO documentation

Record turbo/actuator identity and pairing, codes, OEM test/calibration criteria, supply/return/communication results, command/feedback captures, safe linkage findings, matched boost conditions, confirmed cause, repair/basic-settings outcome and retest.

## Reference

- [HELLA — electronic turbo actuator design, failure diagnosis and basic settings](https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/electronic-boost-pressure-control-turbocharger-actuator-testing). Its Mercedes example is not a generic pinout or calibration.
`,
};
