export const acceleratorPedalTraining = {
  title: "Accelerator Pedal Position (APP) Sensor Sweep & Correlation Testing",
  summary: "Check pedal supply, return and redundant signal tracks through a controlled sweep without assuming both channels should have identical voltages or slopes.",
  body: `## Purpose and when to use

Use for reduced-power warnings, poor pedal response or APP correlation/circuit faults. Separate the driver's demand signal from the throttle actuator's response.

## Equipment

- Exact APP pinout, channel relationship, allowed ranges and OEM test conditions.
- Recording scan tool, automotive scope, high-impedance meter and approved breakout leads.
- A second qualified person when needed to operate the pedal while measurements are captured.

## Safety and limits

Perform the sweep with the engine off under the manufacturer's specified ignition state, vehicle secured and unintended starting prevented. Keep clear of electronic throttle movement. Do not run the engine merely to exercise the pedal.

Never apply battery voltage or a test lamp to APP circuits. Do not open a sealed pedal assembly or resistance-test an electronic sensor unless the manufacturer authorizes that method. Do not defeat the redundant safety channels.

## Step-by-step procedure

1. Save DTCs, freeze frame and reduced-power conditions. Inspect the pedal, travel obstruction, floor mat, attachment and accessible harness.
2. Identify all APP channels, supplies and returns from the correct diagram. Obtain the expected relationship; channels can use different scales or directions.
3. Inspect terminals for poor fit, corrosion or strain. Set up approved back-probing/breakout connections without spreading terminals.
4. Verify each required supply and return in the connected state. Shared-reference faults elsewhere must be considered before condemning the pedal.
5. Record all APP PIDs simultaneously through a slow released-to-full and full-to-released sweep with the engine off.
6. Capture raw signals together when needed to detect brief dropouts that scan-tool sampling misses. Compare smoothness, end values and correlation with OEM criteria.
7. Repeat the sweep and gently move accessible wiring to reproduce intermittent faults. Determine whether a discontinuity follows the pedal assembly, supply/return or harness connection.
8. Repair the established fault, perform only required calibration/adaptation and repeat the sweep. Confirm normal driver response afterward using a safe authorized test.

## Interpretation and common mistakes

Two correct channels need not display the same voltage or percentage. A scan-tool percentage may be normalized, so raw signal relationships still matter.

Simultaneous loss of both channels can implicate a shared reference or return. A clean APP sweep does not prove throttle motor, throttle position feedback or engine torque control is functioning correctly.

## Required RO documentation

Record pedal/system identity, complaint/codes, mechanical inspection, pin assignments, OEM channel relationship, supplies/returns, sweep endpoints and captures, intermittent conditions, fault isolation, repair/calibration and repeat results.

## Reference

- [HELLA — accelerator pedal sensor function and oscilloscope/meter diagnosis](https://www.hella.com/techworld/uk/technical/sensors-and-actuators/accelerator-pedal-sensor). Its Mercedes pin numbers and example voltages are not universal.
`,
};
