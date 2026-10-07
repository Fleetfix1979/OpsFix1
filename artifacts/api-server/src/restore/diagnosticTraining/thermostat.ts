export const thermostatTraining = {
  title: "Thermostat Operation & Cooling-Temperature Checks",
  summary: "Assess warm-up and temperature behavior with verified readings, account for mapped or multi-thermostat systems, and use an authorized bench test only when needed.",
  body: `## Purpose and when to use

Use for slow warm-up, insufficient heater output, overheating, or thermostat-related faults. Temperature behavior is diagnostic evidence, not automatic proof of a stuck thermostat.

## Equipment

- Exact cooling-system flow diagram, thermostat/control design, opening criteria, and test procedure.
- Scan tool for temperature/command data and approved contact or infrared temperature equipment.
- For an authorized removed-part test: controlled water bath, suitable thermometer, suspension fixture, and heat-resistant PPE.
- Correct coolant, collection and OEM filling/bleeding equipment.

## Safety and limits

**Do not open a hot or pressurized cooling system.** Keep clear of automatic fans, hot surfaces, and moving parts; do not use a hand to judge coolant or hose temperature. Stop a running test before unsafe overheating.

For a permitted bench test, protect against hot-water burns and keep the thermostat off the container bottom as instructed. Never use a flame to heat the thermostat directly. Electrically heated/mapped thermostats need their own procedure; do not apply battery power arbitrarily.

## Step-by-step procedure

1. Identify engine, complaint, coolant/service history, codes, thermostat design, and any multiple cooling circuits. Confirm coolant level/condition safely and address obvious leaks or trapped air.
2. Retrieve the warm-up/test conditions and relevant opening-temperature/lift specifications. Check whether the thermostat is mechanically controlled, mapped, or integrated into a module.
3. Before starting, compare cold temperature data with ambient conditions and other credible sensors. Investigate an implausible sensor reading before interpreting warm-up.
4. In a secured, ventilated setup, log coolant temperature, elapsed time, relevant commands, and temperatures at OEM-specified points during safe warm-up.
5. Account for fan/heater load and actual coolant routing. Infrared readings on shiny metal, different materials, or inaccessible coolant paths may not represent fluid temperature accurately.
6. Compare the trend with the OEM diagnostic criteria. If needed, cool/depressurize fully and remove the thermostat only by the approved procedure.
7. For a permitted mechanical bench test, heat the controlled bath at the specified rate and record opening, lift, and closing behavior at required temperatures. Some integrated/electronic units are not meaningfully tested this way.
8. Repair the confirmed fault, restore orientation/seals/torques, refill/bleed, and repeat the safe warm-up checks. Inspect for leaks and verify heater/temperature behavior.

## Interpretation and common mistakes

Low coolant, air locks, faulty temperature reporting, excessive fan operation, poor flow, or radiator restriction can mimic thermostat trouble. A single cold hose is not a complete diagnosis.

There is no universal opening temperature for every engine. Do not remove the thermostat as a repair or apply a conventional bath-test rule to a mapped system.

## Required RO documentation

Record engine/circuit design, complaint/codes, coolant condition, OEM criteria, cold plausibility checks, measurement locations/method, ambient temperature, warm-up time/temperature/commands, bench results if applicable, confirmed cause, repair, bleeding and repeat/leak checks.

## Reference

- [HELLA cooling-system diagnosis — temperature checks before/after the thermostat and water-bath inspection when appropriate](https://www.hella.com/techworld/us/technical/car-cooling-system/cooling-system-check/). Engine-specific temperature and electronic-control procedures remain required.
`,
};
