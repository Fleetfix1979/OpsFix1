export const rainSensorTraining = {
  title: "Rain-Sensing Automatic Wiper & Optical Coupling Diagnosis",
  summary: "Separate optical coupling, sensor communication and automatic-wipe enable conditions from a wiper actuator fault after windshield or sensor work.",
  body: `## Purpose and when to use

Use for incorrect automatic wiping or loss of rain sensing, especially after windshield replacement. This is not a general wiper-motor current or linkage procedure.

## Equipment

OEM rain/light sensor design, enable logic and initialization; scan tool; safe windshield test method; suitable electrical breakout tools where directed.

## Safety and limits

Wipers can start automatically. Switch off/isolate as instructed before touching blades, linkage or the sensor area. Keep hands/tools clear during function checks.

Do not force the sensor off the glass or damage its optical coupling pad. Avoid soaking exposed electronics. Do not inject power into LIN/data wires or substitute a generic windshield/sensor coupling.

## Step-by-step procedure

1. Record auto versus manual operation, codes, weather and glass/sensor replacement history. Confirm automatic mode and its sensitivity settings.
2. Verify basic manual wiping safely. If it fails, diagnose the separate actuator/control path rather than assuming the rain sensor caused it.
3. Inspect the correct sensor area for dirt, unsuitable glass, tint/film, cracks and optical pad gaps or contamination.
4. Check connector/retainer seating and the specified power/communication path; the sensor usually requests action through another controller.
5. Read sensor and body/wiper module faults, relevant status and enable/inhibit conditions before replacing parts.
6. Run the approved stationary windshield stimulus/function test with blades and glass suitable for wiping; record sensor status and actual commanded wiping.
7. If coupling is defective, follow the sensor-specific removal/installation and initialization procedure. Do not universalize pad-bubble or removal-time examples.
8. Restore covers/coupling/coding and repeat automatic and manual functions under the prescribed safe conditions.

## Interpretation and common mistakes

Poor optical contact can imitate an electronic failure. A sensor signal does not guarantee the receiving module enables wiping; temperature or other logic may inhibit it.

Manual operation helps separate paths but does not fully diagnose the automatic system. Do not condemn a motor solely because automatic mode fails.

## Required RO documentation

Record sensor/glass identity, history/codes, manual/auto comparison, settings/inhibit conditions, coupling/connector findings, communication/status and stimulus response, repair/initialization and final checks.

## Reference

- [HELLA — rain/light sensor optical coupling, LIN integration, safe installation and system diagnosis](https://www.hella.com/techworld/sg/technical/car-electronics-and-electrics/check-change-rain-sensor).
`,
};
