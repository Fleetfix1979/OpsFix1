export const batteryPerformanceTraining = {
  title: "Battery Load & Conductance Testing",
  summary: "Separate low state of charge from battery failure using chemistry-correct conductance or specified load testing, safe connections, individual battery-bank checks, and recorded results.",
  body: `## Purpose and when to use

Use for slow cranking, repeated discharge, or battery-health verification before diagnosing the starter or charging system. Open-circuit voltage indicates charge condition; it does not prove the battery can deliver adequate starting power.

## Equipment

- Vehicle/battery service information, chemistry, nominal voltage, rating standard and label rating.
- Compatible conductance analyzer or adjustable load tester rated for the battery and required test current.
- Correct terminal adapters, voltmeter, temperature measurement as required, and chemistry-compatible charger.
- Eye/face protection, acid-resistant gloves, insulated tools, and ventilation.

## Safety and applicability

**Do not load-test or charge a frozen, leaking, swollen, or damaged battery.** Stop for excessive heat, electrolyte discharge, or unsafe equipment. Keep sparks/flames away, remove conductive jewelry, and never lean over the battery.

This guide covers compatible low-voltage lead-acid starting batteries, including supported AGM designs—not high-voltage traction batteries or an unspecified lithium battery. Confirm the analyzer's chemistry and voltage range. Never apply a single-battery tester to an unsupported series bank.

Turn an external load off before attaching or removing its clamps. Follow the vehicle's isolation/reconnection procedure when individual testing requires disconnection; do not improvise a memory-saving bypass. On grounded systems, use the specified grounded-cable disconnect/reconnect order.

## Step-by-step procedure

1. Identify each battery's chemistry, voltage, label rating and standard (CCA, EN, SAE, CA/MCA, etc.), age if known, and bank arrangement. Inspect cases, hold-downs, electrolyte condition where serviceable, and connections.
2. Measure charge condition with accessories off under the prescribed conditions. Charge and retest when required by the battery/OEM/tester instructions. Handle surface charge using the prescribed method, not a guessed wait time.
3. Clean the specified test contact points and use proper adapters for stud/side terminals. A threaded stud or steel nut may not provide the required lead-to-lead test connection.
4. **Conductance method:** select correct chemistry, in/out-of-vehicle mode, rating standard, and rated value. Follow the analyzer prompts, including temperature and charge/retest instructions. Save voltage, measured estimate, entered rating, and decision.
5. If a result is suspect or calls for an isolated retest, safely isolate and test the individual battery using the prescribed procedure. Connected parallel batteries can conceal an individual weak battery; record each battery separately.
6. **Load method, when specified:** verify adequate charge first. Set the required current, duration, and temperature-corrected voltage criterion from the applicable procedure. Apply the load, read voltage at the specified time while the load remains applied, then remove the load promptly.
7. Respect tester cooling/repeat-test limits. Do not substitute a conductance estimate for a load-test voltage result or apply a generic load to an unfamiliar battery chemistry.
8. Interpret the results with the prescribed recharge/retest sequence. Restore all connections and hold-downs to specification. If discharge recurs despite good battery performance, investigate charging and key-off draw rather than replacing the battery repeatedly.

## Interpretation and common mistakes

A low-charge result is not automatically a failed battery. Conductance estimates starting capability; it is not a direct reserve-capacity or amp-hour discharge test.

No single voltage or measured-to-rated percentage applies to every chemistry, rating standard, temperature, and tester. Mixing CA/MCA with CCA, entering the wrong rating, poor contacts, and testing an entire parallel bank as one battery can produce misleading decisions.

## Required RO documentation

Record complaint, bank diagram/individual battery identity, chemistry/voltage, label rating and standard, condition, temperature, charge/surface-charge treatment, equipment and connection points, analyzer settings/report or actual load/current/duration/voltage, applicable criteria, isolation/retest results, replacement justification, and restored connections.

## References

- [Midtronics MDX-500 series manual — battery type/rating selection, connection quality, and charge/retest decisions](https://europe.midtronics.com/wp-content/uploads/sites/32/2021/10/167-000739en-a-mdx-500-series-manual.pdf).
- [East Penn commercial battery care — load/conductance methods, temperature correction, and stud-terminal adapters](https://www.eastpennmanufacturing.com/assets/base/poster.pdf). Use its numerical examples only for the applicable battery/procedure.
`,
};
