export const coolingFanTraining = {
  title: "Electric Cooling-Fan Command & Circuit Diagnosis",
  summary: "Compare commanded and actual fan operation, verify loaded power/ground and control signals, and avoid unsafe jumpers or unexpected fan activation.",
  body: `## Purpose and when to use

Use for cooling-fan inactivity, continuous operation, or cooling complaints when an electric-fan diagnostic path is appropriate. A mechanical/hydraulic fan clutch requires a different procedure.

## Equipment

- Exact fan wiring/control diagram, fuse ratings, command conditions, and OEM test limits.
- Bidirectional scan tool where supported, voltmeter, rated current clamp, and approved breakout leads.
- Automotive scope for PWM/communication checks if required, eye protection, and exhaust extraction for running tests.

## Safety and limits

**A cooling fan can start unexpectedly with the engine off.** Keep hands, clothing, and tools out of its sweep. Follow the OEM isolation method before touching the fan or changing electrical connections; allow module sleep where required.

Secure leads before commanding operation. Never bypass a fuse, use an unfused jumper, bridge arbitrary relay terminals, or apply battery voltage to a control/communication pin. High-current integrated fan modules cannot be tested like a simple two-wire motor.

Do not run an overheating engine to wait for a fan. Use a supported stationary command test when permitted, and stop for mechanical contact, excessive current, smoke, or unsafe temperature.

## Step-by-step procedure

1. Identify the fan/module design, symptom, related codes, coolant/A/C pressure data, and OEM activation conditions. Inspect blades, shroud, connectors, fuses and wiring with the system safely isolated.
2. Retrieve power/ground and control pin identities plus allowed current, speed, and signal criteria. Confirm whether command is relay, PWM, or network-based.
3. Restore the permitted test state, secure the vehicle and clear the fan area. Use the scan tool's authorized fan command at the prescribed levels.
4. Record command, reported feedback if available, and observed operation for each fan/stage. Do not assume an audible motor means correct airflow/speed.
5. If operation is missing/weak, check supply and ground under the intended load using approved access. Use a clamp for current; never put a handheld meter in the motor's high-current path.
6. Evaluate the control signal with the prescribed instrument/reference. A meter's average voltage is not necessarily a PWM duty-cycle or network diagnosis.
7. Distinguish fuse/feed, ground, command, motor/module, and mechanical faults. Continuous fan operation can be commanded fail-safe behavior caused by missing temperature data, not necessarily a stuck relay.
8. End commands and isolate before repair/removal. Restore connections, clear only documented test-induced faults, repeat commands, and verify normal control behavior under safe conditions.

## Interpretation and common mistakes

Turning on A/C does not guarantee identical fan operation on every vehicle. Fan command can depend on coolant temperature, refrigerant pressure, speed, battery state and fault strategy.

Avoid universal switch-on temperatures, guessing relay pinouts, unloaded-only circuit checks, or replacing a fan without verifying power, ground and command.

## Required RO documentation

Record design, complaint/codes, OEM criteria and safety isolation, command levels and feedback, actual fan/stage operation, measured supply/drop/current/control with units, temperature/pressure inputs, confirmed defect, repair and repeat/normal-operation checks.

## Reference

- [HELLA cooling-system checks — fan switch-on point, fuse, thermal switch, control unit, and mechanical condition](https://www.hella.com/techworld/us/technical/car-cooling-system/cooling-system-check/). Use the OEM circuit diagram and bidirectional-test instructions for the exact fan.
`,
};
