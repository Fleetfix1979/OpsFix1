export const exhaustBackpressureTraining = {
  title: "Exhaust-Backpressure Testing",
  summary: "Investigate exhaust restriction using an approved pressure port and rated gauge, OEM operating limits, safe exhaust handling, and verified restriction location.",
  body: `## Purpose and when to use

Use when the diagnostic tree calls for checking suspected exhaust restriction associated with low power or other engine/aftertreatment symptoms. This measures pressure at a defined location; it does not automatically identify a failed catalytic converter or DPF.

## Equipment

- Exact engine/exhaust service information, approved port, operating conditions, and pressure limits.
- Suitable low-range pressure gauge or transducer with exhaust-temperature-rated hose/adapter arrangement.
- Scan tool for RPM, relevant codes/data, and commanded exhaust-control states where required.
- Correct sensor/plug tools, eye protection, suitable gloves, and exhaust extraction.

## Safety and scope

Secure the vehicle and provide exhaust extraction; engine exhaust can cause fatal carbon-monoxide poisoning. Let exhaust components cool before removing sensors/plugs or installing/removing adapters. Keep test hoses clear of hot and moving parts.

**Do not start a forced regeneration as part of this generic pressure test.** Follow a separate OEM procedure for regeneration and its heat/fire hazards. Do not drive with a temporary open exhaust port or route exhaust gas into the cabin.

Use equipment rated for the expected pressure and temperature. Stop before over-ranging the gauge, for unsafe readings, or if hoses leak or overheat. Never bypass, drill out, or remove emission-control components as a “repair.”

## Step-by-step procedure

1. Identify the engine/exhaust configuration and complaint. Check codes, visible pipe damage, relevant sensor data, and OEM prerequisites before testing.
2. Retrieve the approved measurement port, required sensor/valve states, pressure limits, RPM/load, and test duration. A gasoline O2-sensor-port test and a diesel DPF differential-pressure test are not the same procedure.
3. With the engine off and exhaust cool, clean the area and install the correct adapter at the specified service port. Use an O2-sensor port only if OEM and tool instructions permit it; do not select a port merely because it is accessible.
4. Inspect and secure the gauge, temperature-rated hoses, and connections. Establish safe ventilation before starting.
5. Run at the specified operating points only. Record pressure, units, RPM/load, temperature conditions, and relevant control state. Do not raise RPM or add load after an unsafe/excessive reading.
6. Compare with the applicable OEM limits. If a result is questionable, shut down and check test equipment, connection sealing, hose obstruction, zero/reference, and port location.
7. Use the OEM diagnostic tree or specified additional test locations to locate the restriction. Investigate damaged pipes, exhaust valves, aftertreatment loading, or other causes as appropriate; one upstream reading does not identify a particular component.
8. Shut down and allow safe cooling. Remove equipment, restore sensors/plugs/seals and torque, then verify after an approved repair. Confirm no exhaust leaks and complete any OEM-required adaptations.

## Interpretation and common mistakes

There is no single PSI limit for all gasoline/diesel engines, ports, and operating conditions. Absolute pressure, gauge backpressure, and pressure differential across a DPF must not be treated as interchangeable.

A DPF sensor's high reading can result from its sensor or sensing lines as well as an actual restriction. Confirm the diagnostic path before recommending replacement.

Avoid using a low-temperature hose on hot exhaust, testing without extraction, applying one tool leaflet's generic threshold to every engine, or attempting a forced regeneration solely because backpressure is high.

## Required RO documentation

Record engine/exhaust configuration, complaint/codes, OEM test reference, port location, gauge/hose ratings, pressure reference and units, RPM/load/temperature/control conditions, readings, confirmed restriction or follow-up checks, repair, repeat result, and restored-port leak check.

## Reference

- [OTC exhaust-backpressure gauge instructions — adapter arrangements and gauge-protection precautions](https://www.otctools.com/sites/default/files/105909_0.pdf). Its example gasoline-test limits do not replace current engine-specific information.
`,
};
