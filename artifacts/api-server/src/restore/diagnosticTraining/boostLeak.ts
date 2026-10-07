export const boostLeakTraining = {
  title: "Charge-Air Cooler & Boost-Leak Testing",
  summary: "Locate charge-air leaks with an approved engine-off pressure-decay test, secured adapters, regulated air, OEM leakage limits, and recorded repair evidence.",
  body: `## Purpose and when to use

Use for low power, suspected boost loss, hissing under load, or other symptoms that the OEM diagnostic tree traces to charge-air leakage. Test the defined charge-air cooler (CAC) section or intake path; do not assume they are interchangeable tests.

## Equipment

- Exact engine/vehicle service information, test boundaries, pressure, hold time, and allowable decay.
- Approved CAC/boost-leak kit, correctly sized rated adapters, required clamps and safety restraints.
- Regulated air supply, gauge, shutoff and relief valve, stopwatch, and eye protection.
- Approved leak-detection solution where permitted; scan tool for pre/post-repair operating data.

## Safety and setup

Test with the engine off and sufficiently cool. Secure the vehicle and prevent starting. **Pressure-test adapters can become projectiles: use the kit's required restraints and remain out of the line of the adapters while pressurized.** Never use improvised unrestrained plugs or unregulated shop air.

Follow the exact pressure limit for the system and kit, staying within the lowest applicable rating. A Navistar CAC bulletin's pressure and clamp settings are not universal specifications for every turbocharged engine. Do not inadvertently pressurize the crankcase, sensors, or unrelated components; isolate the section according to OEM instructions.

## Step-by-step procedure

1. Identify the engine, symptoms, fault codes, and actual/desired boost data if available. Inspect the charge-air piping, boots, clamps, cooler, and obvious damage with the engine off.
2. Retrieve the OEM procedure and define exactly which section will be isolated. Confirm approved adapter locations, restraint method, clamp torque, pressure, temperature conditions, hold time, and allowable decay.
3. Disconnect only the specified piping and keep debris out of open ports. Fit the rated adapters, clamps, and restraints as instructed; check all connections before supplying air.
4. With the regulator initially closed, increase pressure slowly to the specified test value. Stop immediately if an adapter shifts, a connection is unstable, or the setup is unsafe.
5. Close the supply valve to isolate the test section. Record initial pressure and time, then final pressure after the specified interval. Leaving supply air flowing can hide a leak.
6. Locate leakage using the approved solution or method while remaining clear of adapters. First distinguish tester/adapter leakage from a vehicle leak.
7. Release all pressure through the relief valve before touching clamps or removing adapters. Repair the confirmed defect using approved parts and methods.
8. Repeat under the same conditions and record the result. Reassemble to OEM requirements and verify safe operation and the original complaint.

## Interpretation and common mistakes

Judge pressure decay against the exact OEM specification; not every CAC is required to be completely airtight. Excess decay does not identify the failed component until test connections and leak location are verified.

A passing isolated-CAC test does not prove the entire boost-control system is healthy. If symptoms remain, follow the applicable tests for sensors, turbo controls, intake/exhaust restriction, or other causes.

Avoid universal pressure numbers, missing adapter restraints, ignoring tester leaks, supplying air continuously during a decay measurement, and removing clamps while pressurized.

## Required RO documentation

Record engine/vehicle, complaint/codes, test section and adapter locations, OEM/kit reference, restraints, specified pressure/time/decay, actual initial/final pressure with units and elapsed time, leak location/photos, repair, repeat result, and operating-data confirmation.

## Reference

- [Navistar IK0900104 — CAC pressure-decay testing and adapter-restraint warnings, hosted by NHTSA](https://static.nhtsa.gov/odi/tsbs/2014/SB-10056680-2405.pdf). Apply its numerical limits only where current OEM information confirms applicability.
`,
};
