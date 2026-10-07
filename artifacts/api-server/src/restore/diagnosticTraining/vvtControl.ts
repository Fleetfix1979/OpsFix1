export const vvtControlTraining = {
  title: "Variable Valve Timing (VVT) Oil-Control Solenoid & Response Testing",
  summary: "Separate VVT electrical command from oil-control and cam response instead of treating a position mismatch as automatic solenoid failure.",
  body: `## Purpose and when to use

Use for cam timing response faults, sluggish VVT or related driveability complaints. This evaluates commanded actuation; static crank/cam correlation remains a separate check.

## Equipment

OEM oil grade/level requirements, solenoid circuit, enable criteria and response procedure; bidirectional scan tool; rated automotive scope/current clamp; approved breakout leads.

## Safety and limits

Keep clear of belts/fans and hot oil/exhaust. Stop for unsafe oil pressure or engine noise. Do not arbitrarily apply battery voltage or disconnect timing controls while running.

Solenoid flyback may exceed ordinary probe limits. Use rated scope accessories and correct reference/attenuation. Do not force a phaser or reset adaptations to hide a mechanical fault.

## Step-by-step procedure

1. Save codes, freeze frame and cam-command/actual data. Identify the exact bank/cam and oil-control design.
2. Check oil level, grade, condition and service history safely. Resolve incorrect oil or verified pressure problems before response testing.
3. Inspect wiring/connectors and retrieve the authorized activation routine and temperature/RPM prerequisites.
4. Verify supply and controlled return under the correct command; connect rated scope equipment with power off.
5. Run the permitted command steps and capture duty/current with demanded and actual cam angle on the same time basis.
6. Compare electrical actuation and angle response with OEM limits. Duty convention and angle reference differ by design.
7. If electrical operation passes but response fails, investigate oil feed/screens, pressure, sticking valve/phaser and mechanical timing by approved methods.
8. Repair the established fault, perform only required adaptations and repeat response and leak/fault checks.

## Interpretation and common mistakes

A correct switching waveform does not prove oil flow or phaser movement. A timing mismatch can result from mechanical wear, oil conditions or position measurement, not only the solenoid.

Do not compare desired/actual angles with different reference conventions. A generic duty percentage or coil resistance is not an application specification.

## Required RO documentation

Record bank/cam/design, codes, oil findings, OEM prerequisites/response limits, hookup/rating, voltage/duty/current, command/actual traces with temperature/RPM, follow-up mechanical/oil tests, repair and retest.

## Reference

- [Pico — VVT solenoid switching/duty test](https://www.picoauto.com/library/automotive-guided-tests/actuators/variable-valve-timing/AGT-058-vvt-control-solenoid).
- [PSI/Freightliner — cam actuator/solenoid diagnostic context](https://dtnacontent-dtna.prd.freightliner.com/content/dam/dtna-servicelit/dtna/pdfs/en_us/fccc/engines/6.0L%20Engine%20Diagnostics.pdf). Examples do not replace the engine's oil/response specifications.
`,
};
