export const injectorReturnTraining = {
  title: "Diesel Injector Return-Flow / Leak-Off Testing",
  summary: "Investigate excessive injector back leakage with approved return-side equipment and engine-specific conditions; includes high-pressure safety, measured volumes, interpretation, and RO evidence.",
  body: `## Purpose and when to use

Use an approved return-flow/leak-off test for common-rail diesel hard/no-start, low rail-pressure complaints, rough idle, or suspected excessive injector back leakage. Excess return can prevent the fuel system from building required rail pressure, but the symptom alone does not prove an injector fault.

## Equipment and applicability

- Exact engine/injector-system service information and the OEM diagnostic tree.
- Approved return-flow kit with correct connectors, hoses, and graduated containers, or the OEM-specific return-flow measurement equipment.
- Scan tool for actual/desired rail pressure and required engine conditions.
- Timing device, clean protective caps, fuel-safe collection/disposal containers, and PPE.

Not every injector system permits an open graduated-bottle test. Some require controlled return pressure or a different arrangement. Confirm compatibility first; if the OEM requires a dedicated fixture or alternate test, do not substitute this generic bottle method.

## Safety — read before disconnecting anything

**Connect this equipment only to the approved injector return/leak-off side. Never connect it to high-pressure rails or injector supply lines.** Do not loosen high-pressure fuel fittings to diagnose a running engine, check leaks with fingers, or improvise rail blanking.

Shut down and follow the OEM residual-pressure release and waiting procedure before disconnecting permitted fittings. Return circuits are not automatically pressure-free; verify the system design. High-pressure injection injuries require immediate emergency medical attention, even if the wound looks small.

Use eye protection, ventilation/exhaust extraction, and fire precautions. Keep fuel away from hot surfaces and ignition sources. Keep all connections clean and protect against contamination. Do not block an injector outlet or clamp a shared return unless the exact OEM procedure authorizes that action.

## Step-by-step procedure — compatible systems only

1. Identify engine, injector type, symptom, codes, and actual/desired rail pressure. Check the preceding OEM tests, including fuel supply, filter/restriction, air intrusion, battery/cranking condition, and other pressure-control causes as applicable.
2. Retrieve required fuel/engine temperature, cranking or running condition, RPM, test duration, rail-pressure condition, and return-volume/variation limits. Do not use a universal mL or percentage threshold.
3. Shut down, make the fuel system safe per OEM instructions, and clean around return connections. Carefully remove only permitted return fittings; protect brittle connectors, clips, and seals.
4. Install the approved kit on the identified return outlets. Arrange original return plumbing exactly as the OEM/tool procedure requires to prevent spillage without improperly restricting the system.
5. Secure empty, labeled measuring containers upright, away from belts/fans/hot surfaces. Use the kit's specified hoses and layout, confirm seals, and map each container to its actual cylinder.
6. Start the approved timed test at the specified cranking or running condition. Monitor the engine and containers from a safe position. Stop if fuel leaks, hoses move, an unsafe condition develops, or a container approaches its safe capacity; do not let it overflow.
7. Stop the engine/test and record each cylinder's volume, time, units, temperature, RPM/cranking condition, and available rail-pressure data. Repeat only as directed if conditions were inconsistent.
8. Compare each measured return and the permitted cylinder-to-cylinder variation with the exact OEM limits. Use the applicable diagnostic tree to confirm a suspect result.
9. With the system safe again, remove the kit, dispose of collected fuel appropriately, and reinstall approved fittings, clips, and seals. Prime as required and verify connections for leakage by the OEM safe inspection method. Complete any required injector coding/adaptation only if a confirmed repair is performed.

## Interpretation and common mistakes

An excessive return result under valid OEM conditions can support an injector leakage diagnosis. Similar readings do not prove every injector is good, and low/zero return may reflect a restriction, incorrect setup, or system-specific behavior rather than a healthy injector.

Compare results only when time, temperature, RPM, rail pressure, and equipment are equivalent. A relative container-level difference is not a universal replacement rule. Do not substitute contribution results for a return-flow measurement or condemn all injectors because rail pressure is low.

Avoid connecting to the high-pressure side, mixing cylinder labels, dirty adapters, unequal test conditions, overflowing containers, damaging clips, or using an incompatible open-return kit.

## Required RO documentation

Record engine/injector system, symptom/codes, OEM test reference and limits, kit/adapter compatibility, test condition and duration, temperature, RPM/cranking data, actual/desired rail pressure, each cylinder's volume with units, photos, confirmatory findings, repair recommendation, and restored-connection leak check.

## References

- [Laser Tools 5260 — injector return-flow equipment and application](https://www.lasertools.co.uk/Product/5260/Diesel-Injector-Fuel-Return-Flow-Tester).
- [Laser Tools 5260 instructions — return-side-only connection, cleanliness, PPE, and OEM-procedure priority](https://lasertools.toolconnection.co.uk/items/pdf/products/5260_Instructions.pdf).
`,
};
