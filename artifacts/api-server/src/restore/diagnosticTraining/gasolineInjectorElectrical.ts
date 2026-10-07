export const gasolineInjectorElectricalTraining = {
  title: "Gasoline Port Injector Voltage & Current-Waveform Testing",
  summary: "Check port-injector circuit switching and current rise while separating electrical evidence from actual fuel flow and excluding incompatible direct-injection systems.",
  body: `## Purpose and when to use

Use for port-injector circuit faults, cylinder-specific misfire or suspected inconsistent injection. This procedure addresses a confirmed solenoid multi-point/port-injection system, not a diesel return-flow test or a GDI high-pressure procedure.

## Equipment

- OEM injector/driver type, pinout, control method, expected waveform and test conditions.
- Automotive oscilloscope with suitably rated attenuation/differential accessories, low-current clamp and approved breakout leads.
- Scan tool for injection enable, misfire and operating data.

## Safety and limits

Injector inductive turn-off voltage can exceed ordinary meter/scope limits. Use voltage-rated probes and the correct attenuation setting. A scope ground must not short the driver; follow the instrument's common-ground/differential connection instructions.

Do not open fuel lines for this electrical test. Stop for suspected leakage and keep ignition sources away. Do not apply this port-injector hookup to gasoline direct injection (GDI), piezo injectors or unknown driver circuits.

## Step-by-step procedure

1. Save DTCs, freeze frame and cylinder complaint. Confirm port injection, solenoid/driver design and whether the engine controller has intentionally disabled the injector.
2. Obtain the actual switching circuit, expected voltage/current behavior and safe hookup. Check connectors, supply wiring and visible damage.
3. With power off, connect the correctly rated voltage channel to the specified control circuit. Set probe scaling and safe input limits before enabling power.
4. Zero the current clamp away from conductors, then clamp the specified single injector conductor. Clamping feed and return together cancels the reading.
5. Run/crank only under OEM-authorized conditions and capture voltage/current together. Record supply voltage, RPM, pulse duration and enable state.
6. Compare switching, current-rise shape, peak/limit behavior and turn-off response with OEM or a genuinely comparable known-good injector under matched conditions.
7. If command is present but current is abnormal, distinguish coil, connector, feed and driver-path faults using authorized circuit tests. A missing command requires investigation of enable logic before condemning the driver.
8. Repair the proven fault and repeat the waveform check. If electrical operation is normal but the cylinder problem remains, proceed to approved flow/balance, leakage or mechanical testing.

## Interpretation and common mistakes

A current-ramp feature can support evidence of valve movement on a suitable design; its absence is not a universal stuck-injector verdict. Injector saturation and peak/hold strategies produce different waveforms.

A normal electrical waveform does not prove correct fuel flow, spray pattern or sealing. A noid light cannot quantify current rise or safely substitute for the proper test on every injector driver.

## Required RO documentation

Record injection/driver design, cylinder/codes, enable status, OEM comparison, hookup/attenuation/clamp location, battery voltage/RPM, captured voltage/current/pulse timing, circuit findings, remaining flow/mechanical limitations, repair and retest.

## Reference

- [Pico — MPI injector voltage/current testing and inductive-voltage warning](https://www.picoauto.com/library/automotive-guided-tests/actuators/injector-gasoline/AGT-388-mpi-injector-voltage-and-current). Its settings and pulse examples apply to the illustrated system.
`,
};
