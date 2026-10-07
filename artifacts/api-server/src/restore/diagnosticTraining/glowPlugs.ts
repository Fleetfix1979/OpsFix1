export const glowPlugTraining = {
  title: "Diesel Glow-Plug & Preheat-Circuit Testing",
  summary: "Check preheat faults using plug-type-specific resistance or commanded current/voltage methods, account for controller behavior, and avoid damaging low-voltage or pressure-sensing plugs.",
  body: `## Purpose and when to use

Use for cold-start/preheat complaints or glow-system codes after checking battery/cranking condition. Not every diesel uses conventional glow plugs; intake-grid heaters and other starting aids require separate tests.

## Equipment

- Exact plug/controller identity, rated voltage, wiring, temperature conditions, and permitted test method.
- Suitable digital meter with lead-resistance compensation, approved adapters, and rated current clamp.
- Scan tool for preheat command/faults and scope if PWM current/voltage analysis is specified.
- Eye protection and safe access tools.

## Safety and limits

**Never apply battery voltage directly to an unknown glow plug.** Modern low-voltage, ceramic, or pressure-sensing designs may be damaged. Do not perform a generic removed-plug “glow red” test.

Preheat can operate automatically. Disable/isolate by the OEM method before disconnecting connectors or measuring resistance. **Never measure resistance on an energized circuit.** Treat plugs/terminals as potentially hot.

This guide does not authorize plug removal. Seized/brittle plugs can break in the cylinder head; removal needs the separate OEM temperature, torque and tool procedure.

## Step-by-step procedure

1. Identify engine, starting-aid design, plug/controller type, symptom, ambient temperature and codes. Verify battery and cranking performance first.
2. Retrieve permitted individual-plug tests and command conditions. A pressure-sensing plug may have multiple circuits; identify the heater terminals precisely.
3. With the system safely disabled, inspect connectors, bus bars and harness for poor contacts or damage. Do not disturb a hot/active terminal.
4. Where resistance testing is explicitly permitted, isolate the plug as instructed. Check meter/lead resistance, use the specified heater/reference points, and record compensated resistance at the required temperature.
5. Compare individual readings with the exact plug specification. Similar readings do not guarantee correct heating under power; continuity alone is not a full performance test.
6. Restore connections and perform an authorized preheat command when safe. Record supply, controller output and individual/bank current using the specified instruments. PWM average voltage is not the same as rated continuous voltage.
7. Check controller power/ground and command when several plugs fail to receive output. Total bank current alone does not identify which plug is faulty.
8. Repair only the confirmed cause, following separate removal requirements if needed. Restore circuits, complete prescribed initialization, and verify the preheat response and original cold-start complaint under comparable conditions.

## Interpretation and common mistakes

An open heater or out-of-spec resistance is useful evidence only for a design permitting that test. Low supply, controller faults, connector resistance, or unsuitable temperature conditions can mimic plug failure.

Avoid universal resistance values, direct battery jumpers, uncorrected lead resistance, testing the wrong pins, or declaring the engine healthy from a warm start.

## Required RO documentation

Record engine/plug design and voltage, temperature, symptom/codes, battery/cranking results, OEM method/limits, isolation, lead correction, individual resistance/current/output readings, command duration, controller checks, confirmed fault, repair and comparable repeat result.

## Reference

- [DENSO glow-plug diagnosis — connector inspection, battery checks and resistance compensation](https://www.denso-am.eu/news/deneur20_28_diagnosing-a-glow-plug). Its conventional examples do not authorize testing every modern plug design the same way.
`,
};
