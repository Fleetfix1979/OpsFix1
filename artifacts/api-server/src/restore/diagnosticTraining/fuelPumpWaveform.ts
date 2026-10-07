export const fuelPumpWaveformTraining = {
  title: "Brushed Fuel-Pump Current-Waveform Diagnosis",
  summary: "Assess brushed pump electrical behavior with a current clamp and scope while distinguishing motor patterns from controller PWM and actual delivery capability.",
  body: `## Purpose and when to use

Use for intermittent no-start, pump noise or suspected worn motor contacts. This complements pressure/flow testing; current alone cannot establish fuel delivery.

## Equipment

OEM pump/control design and current criteria; automotive scope; correctly ranged low-current clamp; recording scan tool; approved circuit access.

## Safety and limits

Do not open fuel lines or the tank for a current capture. Stop for fuel leakage and eliminate ignition sources. Never place a handheld ammeter in series with the pump or bypass circuit protection.

Connect with power off and keep leads clear of moving/hot parts. Brushed-motor commutator interpretation does not apply automatically to brushless pumps.

## Step-by-step procedure

1. Save complaint, codes and conditions; identify the pump and whether feed is relay-controlled, PWM or supplied by a smart module.
2. Inspect accessible connectors and verify battery condition, loaded pump feed and return before judging motor current.
3. Retrieve expected current behavior and the safe activation routine. Identify a single conductor carrying the intended pump's current.
4. Zero the clamp away from conductors, install it and enter its scale in the scope software. Clamping both feed and return cancels current.
5. Capture startup and stabilized operation under the prescribed conditions; log voltage, command duty and current together when needed.
6. Compare repeated commutator patterns, interruptions and average current with a matched reference. Distinguish switching-controller artifacts from motor segments.
7. Correlate an abnormal capture with supply/return, module command and approved pressure/flow evidence. Do not infer motor speed without the correct segment count.
8. Repair the verified cause and repeat under matched voltage, temperature and command conditions.

## Interpretation and common mistakes

Uneven repeating humps can suggest contact/commutator problems on a compatible motor, but controller modulation and clamp setup can mislead. High or low current has multiple causes. There is no universal pump amperage or waveform count.

A smooth capture does not prove adequate pressure, flow or check-valve sealing.

## Required RO documentation

Record motor/control design, codes, voltage and command, clamp scale/location, startup and steady captures, current pattern, loaded feed/return results, pressure/flow corroboration, conclusion, repair and retest.

## Reference

- [MOTOR — fuel-pump amperage and scope testing](https://www.motor.com/magazine-summary/amperage-draw-fuel-pump-diagnosis-amp-testing-march-2003/). Example settings concern conventional brushed pumps.
`,
};
