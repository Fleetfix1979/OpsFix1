export const trailerLightingTraining = {
  title: "Trailer Lighting Connector, Ground & Harness Fault Isolation",
  summary: "Separate tow-vehicle supply, connector, ground, harness and lamp faults with loaded measurements and the verified connector standard rather than wire-color guesses.",
  body: `## Purpose and when to use

Use for dead/dim trailer lights, cross-flashing, intermittent lamps or connector-related lighting faults. This addresses lighting circuits, not electric brake, ABS or breakaway-system certification.

## Equipment

- Actual tractor/tow-vehicle and trailer wiring diagrams, connector standard/pinout, voltage and circuit protection.
- High-impedance meter, suitable breakout connector and an approved compatible lamp/load tester.
- Proper sealed repair materials and safe vehicle/trailer support when access is needed.

## Safety and limits

Secure/chock the vehicle and trailer before testing. Never work underneath equipment supported only by a jack. Use a qualified assistant for brake-lamp commands without allowing vehicle movement.

Do not bridge unidentified connector pins or bypass fuses. Do not inject power into tow-module, ABS or brake circuits. Verify the connector face orientation and standard; do not assume passenger-trailer and heavy-truck pinouts match.

## Step-by-step procedure

1. Record affected functions, connected/disconnected behavior and whether a known-good trailer/tow vehicle changes the symptom. Identify connector type and system voltage.
2. Obtain the actual pinout and permitted load test. Inspect plug/socket fit, corrosion, damaged seals, strain relief, harness abrasion and junction-box water entry.
3. Command one lighting function at a time and verify tow-side supply at the correct pin against its specified return. Electronic outputs may require a compatible recognized load.
4. Test the connector under the authorized load and measure feed and return voltage drops across suspect connections. Open-circuit voltage alone can hide high resistance.
5. Trace the trailer harness from the input to the nearest connection/junction and then the lamp. Compare loaded readings to localize the first abnormal segment.
6. Check lamp power and ground and, where authorized, use a compatible known-good lamp/tester. Verify both function and technology; LED feedback/monitoring can affect results.
7. With all relevant power isolated, perform permitted continuity/short tests only after loaded checks. Do not puncture insulation; use approved accessible terminals or breakout connections.
8. Repair with correct wire size, sealed connections and restored protection/support. Retest individual functions and combined lighting loads to uncover shared-ground cross-feed.

## Interpretation and common mistakes

Multiple lamps reacting to another function often indicate a common return problem, but verify loaded drops rather than assuming the chassis supplies a reliable ground. A lamp with voltage but no usable return cannot operate correctly.

An ohmmeter can pass a damaged connection that fails under load. A good trailer on a different tractor does not completely exclude an intermittent connector fit problem. Do not replace lamps before verifying supply and ground.

## Required RO documentation

Record connector standard/orientation and voltage, affected functions, tow/trailer isolation results, OEM permitted loads, pin-to-return readings, loaded feed/ground drops by segment, lamp/harness findings, sealed repair details and single/combined-function retest.

## Reference

- [Truck-Lite — lamp, pigtail, junction and J560 supply fault isolation](https://www.truck-lite.com/media/wysiwyg/TROUBLESHOOTING.pdf). Its heavy-trailer connector context is not a pinout for every light-duty trailer.
`,
};
