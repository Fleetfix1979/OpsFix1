export const oilPressureTraining = {
  title: "Mechanical Engine Oil-Pressure Testing",
  summary: "Verify actual oil-gallery pressure with a properly rated mechanical tester, OEM temperature/RPM limits, immediate shutdown precautions, and comparison with electronic readings.",
  body: `## Purpose and when to use

Use to verify an oil-pressure warning, implausible sensor reading, or suspected lubrication problem before recommending a sensor, oil pump, or internal-engine repair. A mechanical gauge measures pressure at its connection point, not oil flow everywhere in the engine.

## Equipment

- Exact engine service information, approved test port, oil-pressure limits, temperature and RPM conditions.
- Oil-compatible gauge, hose, and adapters rated for the maximum expected cold pressure and operating temperature.
- Correct thread/seal tools, torque wrench, spill collection materials, eye protection, and suitable gloves.
- Scan tool or other approved means of monitoring RPM, oil temperature, and electronic pressure data.

## Safety and stop conditions

Secure the vehicle, prevent unintended starting during installation, and allow safe access to the port. Keep hoses and gauge clear of fans, belts, exhaust, and other hot/moving parts. Use exhaust extraction for engine-running tests.

**Do not keep an engine running with confirmed unsafe oil pressure or abnormal mechanical noise.** Stop immediately if the required startup pressure does not develop within the OEM allowance, pressure is unsafe, or a test connection leaks. Do not warm or rev a potentially oil-starved engine to obtain another reading.

Never loosen a pressurized hot-oil connection. Shut down and allow pressure and heat to dissipate before removing equipment. Do not route a temporary oil hose into the occupied cabin or perform a road test without a separate approved setup.

## Step-by-step procedure

1. Identify the engine and symptom. Check oil level, specified grade, obvious contamination/leaks, filter/service history, and relevant fault data before starting.
2. Retrieve the correct test port and pressure specifications at the required oil temperature and RPM. Confirm whether electronically controlled oil-pump modes need an OEM scan-tool routine.
3. With the engine off and safe, clean the port area. Remove only the specified plug/sender and install the correct adapter, seals, hose, and gauge. Do not force mismatched threads or introduce sealant/debris into the gallery.
4. Secure the equipment and confirm pressure/temperature ratings. Start only if the preliminary checks and OEM procedure allow it; watch startup pressure immediately and follow the stop conditions above.
5. If pressure is safe, bring the engine to the specified conditions. Record actual oil temperature, RPM, gauge pressure, and simultaneous electronic pressure where available. Take only the operating points required by the procedure.
6. If results are questionable, shut down and check gauge zero, range, hose restriction, adapter sealing, and correct test location before concluding the engine has failed.
7. Follow the OEM diagnostic tree for confirmed low/high pressure. Do not condemn the pump solely from one pressure reading; oil condition, pickup, regulation, internal leakage, or test setup may be involved.
8. Shut down, safely remove equipment, restore the plug/sender and wiring to OEM requirements, correct any oil lost, and check for leaks. Verify after repair only when safe.

## Interpretation and common mistakes

Use exact engine and operating-condition limits—not a universal PSI-per-RPM rule. Cold oil pressure can differ substantially from hot pressure. A normal mechanical reading with an abnormal electronic reading directs further diagnosis toward the sensor/circuit/data path, but does not alone identify which part failed.

Avoid ignoring low oil level, testing at the wrong temperature, exceeding gauge range during cold start, mixing pressure units, or continuing to run an engine with unsafe pressure.

## Required RO documentation

Record engine, symptom/warning/codes, oil level/grade/condition, test port, equipment/rating, OEM limits, startup behavior, oil temperature, RPM and pressure with units at each point, electronic comparison, any shutdown reason, diagnosis, restored fittings, and leak/post-repair checks.

## References

- [OTC 5610 — transmission/engine oil-pressure kit and gauge/adapter specifications](https://otctools.com/products/transmissionengine-oil-pressure-kit).
- [Bosch oil-pressure gauge instructions — cold/hot range selection, fitting integrity, and leak precautions](https://boschdiagnostics.com/sites/default/files/documents/0002-002-2404_1.pdf). This is gauge-installation background, not an engine-specific diagnostic procedure.
`,
};
