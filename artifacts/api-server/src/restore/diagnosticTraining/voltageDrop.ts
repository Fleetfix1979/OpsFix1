export const voltageDropTraining = {
  title: "Loaded Voltage-Drop & Circuit-Load Testing",
  summary: "Locate resistance in power and ground paths under actual load; includes meter setup, segment testing, safe substitute loading, interpretation, and before/after RO evidence.",
  body: `## Purpose and when to use

Use loaded voltage-drop testing for slow cranking, dim lights, intermittent electrical operation, weak motors, or suspected bad grounds and connections. Measure the voltage lost across a specific conductor or connection while current flows. A continuity beep or unloaded supply-voltage reading does not establish that a circuit can carry its working load.

## Equipment

- Vehicle wiring diagram, component operating conditions, and OEM voltage-drop limits.
- High-input-impedance digital multimeter with voltage leads, appropriate back-probes, and MIN/MAX capture if needed.
- Appropriate current clamp and approved fused load tool when required by the OEM diagnostic procedure.
- Battery test/support equipment, eye protection, and terminal inspection tools.

## Safety and scope

This guide applies to conventional low-voltage automotive circuits, not hybrid/EV high-voltage testing. Follow separate isolation and qualification requirements for high-voltage systems.

Set the meter to the correct voltage range, with leads in voltage/common sockets. **Never connect a meter set to current directly across the battery.** Do not short battery terminals or bridge unfused circuits. Keep probes away from moving/hot parts.

Use proper back-probes; do not stretch terminals with oversized meter tips. Do not probe airbag/pretensioner circuits or apply loads to communication, reference-voltage, or module signal circuits unless the OEM procedure specifically authorizes it.

## Loaded voltage-drop procedure

1. Identify the circuit, intended operating load, supply voltage, relevant wiring, and OEM limits. Verify battery condition and reproduce the complaint safely.
2. Activate the component under its specified load. For a starter circuit, use the approved cranking method and observe starter duty-cycle limits; secure the vehicle and prevent unintended starting/movement as the OEM procedure requires.
3. **Power-side measurement:** place the red probe at the upstream power point and the black probe at the component supply terminal. For a battery-to-load cable, use the battery positive post itself as the upstream point. Record the voltage difference while the load operates.
4. **Ground-side measurement:** place the red probe on the component's specified ground terminal/case ground and the black probe at the battery negative post or specified return point. Record the drop under the same load. Do not assume every component case is its electrical ground.
5. If drop exceeds the applicable specification, subdivide that path across individual cables, terminals, fuse connections, switches, splices, or ground points. Measure each segment under load to find where the excessive loss occurs.
6. Repair the confirmed connection or conductor using approved methods. Repeat under the same operating conditions and verify that both the reading and complaint improve.

## Circuit-load testing

If the normal component cannot operate, follow the OEM diagnostic procedure before using a substitute load. Disconnect or protect modules as specified and choose an approved fused load with suitable current demand and ratings. Do not improvise a headlamp load on an unknown circuit.

A normal open-circuit voltage that collapses under the approved load suggests a supply/ground-path problem. If no current is flowing, a near-zero drop across a cable does not prove that cable is healthy. Find and resolve an open circuit or create the approved test condition before interpreting its loaded drop.

## Interpretation and common mistakes

Compare with OEM limits for the exact circuit and load; there is no single acceptable drop for every cable, sensor, and connection. Account for the designed behavior of PWM/controlled circuits and use a scope or OEM method where a DMM average is insufficient.

Do not mistake the intended voltage across a working component for unwanted loss in its feed wire. Avoid measurements on dirty clamp surfaces instead of battery posts, unloaded tests, ignored ground paths, and replacing the component before verifying power and ground.

## Required RO documentation

Record circuit/component, symptom, battery voltage, wiring/specification reference, load condition, meter mode, exact probe locations, power/ground and segment drops in volts, any measured current, confirmed fault, repair performed, and before/after readings under equivalent conditions.

## Reference

- [Fluke — diagnosing automotive voltage drops and the importance of testing with current flowing](https://www.fluke.com/en-us/learn/blog/automotive/electrical-automotive-troubleshooting).
`,
};
