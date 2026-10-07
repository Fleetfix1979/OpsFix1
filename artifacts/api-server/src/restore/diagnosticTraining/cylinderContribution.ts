export const cylinderContributionTraining = {
  title: "Running Cylinder Contribution & Misfire Localization",
  summary: "Identify repeatable weak combustion events with approved balance tools while separating relative contribution from compression, injector and ignition diagnosis.",
  body: `## Purpose and when to use

Use for rough running or intermittent misfire when localization is uncertain. Contribution testing indicates unequal power, not which part caused it.

## Equipment

OEM supported cylinder-balance routine, firing order and enable conditions; recording scan tool or compatible PicoDiagnostics/scope; authorized leads and synchronization equipment.

## Safety and limits

Use ventilation, secure the vehicle and route leads clear of moving/hot parts. Stop for severe catalyst-damaging misfire, unsafe temperature or mechanical noise.

Never pull ignition leads or unplug injectors while running to create an improvised contribution test. Use only an approved cutout routine. Verify tool compatibility; the cited Pico balance test excludes certain cylinder-deactivation and low-compression eight-plus-cylinder engines.

## Step-by-step procedure

1. Save complaint, codes/freeze frame and misfire counts. Record temperature, speed/load and fuel/control conditions.
2. Identify cylinder numbering/firing order and whether deactivation or another strategy affects expected contribution.
3. Verify the chosen tool supports the engine. Set cylinder count and synchronization exactly as required.
4. Connect the approved equipment with the engine off; for Pico's supported method follow battery-terminal and signal-compatibility instructions.
5. Run the authorized steady-condition test and save repeated balance captures; use approved cutout commands only when directed.
6. Confirm mapping of a weak event to an actual cylinder with appropriate synchronization and scan evidence rather than guessing chart order.
7. Investigate the localized weakness with ignition, fueling, leakage/compression or valve-train checks according to engine type.
8. Repair the proven cause and repeat contribution and complaint-condition checks.

## Interpretation and common mistakes

Relative bars do not quantify cylinder compression or injector flow. Global unstable speed, accessory loads or a tool compatibility failure can distort the comparison.

A contribution pass at idle does not exclude load-only misfire. Repeatability and correct cylinder assignment matter more than one screen.

## Required RO documentation

Record engine compatibility, cylinder mapping/count, codes, conditions, tool/hookup and signal validity, repeated balance results, localization confirmation, follow-up diagnosis, repair and matched-condition retest.

## Reference

- [PicoDiagnostics — cylinder balance purpose, setup and compatibility limitations](https://www.picoauto.com/library/picoscope-automotive-training/knowledge-base/cylinder-balance-misfire-detect).
`,
};
