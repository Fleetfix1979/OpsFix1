export const parasiticDrawTraining = {
  title: "Parasitic Battery-Draw Testing",
  summary: "Measure key-off battery current after OEM sleep conditions, preserve intermittent evidence, isolate circuits without unnecessary wake-ups, and verify the repair.",
  body: `## Purpose and when to use

Use this test for a battery that repeatedly discharges while parked after battery health and charging-system operation have been checked. Measure current during shutdown, sleep, and any abnormal wake-ups. A momentary reading immediately after key-off is not the vehicle's settled parasitic draw.

## Equipment

- OEM sleep/wake conditions, acceptable key-off current, and wiring/fuse information.
- Sensitive DC low-current clamp and logger/oscilloscope with suitable resolution.
- Digital multimeter for non-intrusive fuse voltage-drop checks, plus applicable fuse-type conversion data.
- Battery analyzer, approved battery charging equipment, and protected test leads.
- A correctly fused series ammeter/bypass setup only when the OEM/tool procedure requires it and a qualified technician can use it safely.

## Safety and measurement precautions

Prefer a non-intrusive clamp when suitable. Zero it as directed, allow stabilization, and ensure its resolution is adequate for the expected small current.

**Never crank or start the engine, or switch on high-current loads, through a series ammeter or a low-current fused bypass.** Wake-up surges can exceed its rating. Never connect the current-input meter leads directly across battery terminals. Do not disconnect batteries or improvise bypass wiring without the correct procedure; doing so can erase fault evidence, reset modules, or damage equipment.

Follow battery/PPE precautions and vehicle-specific isolation requirements, especially for hybrid/EV and multiple-battery systems. This guide concerns the low-voltage battery system, not high-voltage measurements.

## Step-by-step procedure

1. Verify battery health/state of charge and charging operation. Charge as needed before the test. Remove external charging/support equipment for the measurement unless the OEM test method explicitly accommodates it; it can alter the current result.
2. Record aftermarket equipment and the complaint's parking duration. Retrieve the OEM sleep time, wake behavior, and acceptable current for this vehicle.
3. Prepare access to the battery/fuses before shutdown. Switch off accessories. Arrange doors, hood, trunk, and their latches/switches as the OEM procedure requires so access does not leave interior lights or modules awake. Restore manually latched mechanisms before closing panels.
4. Place keys outside keyless-entry range, lock/arm the vehicle if required, and avoid movement that triggers alarms. Disconnect scan tools or other devices that prevent sleep unless the OEM method requires them.
5. Zero/stabilize the clamp per tool instructions and fit it around the correct single conductor. On parallel battery systems, account for all relevant current paths; one cable may not capture the total.
6. Log current continuously through shutdown until the OEM sleep condition is reached. Record the time, settled value, and periodic events. Do not assume every vehicle sleeps in the same number of minutes.
7. Compare the settled and time-averaged current behavior with the OEM specification. For intermittent drains, record long enough to capture the symptom's wake-up pattern.
8. Isolate the suspect branch using wiring information and non-intrusive methods where possible. Measuring millivolt drop across an installed fuse can identify current flow when interpreted using the correct fuse type/rating/temperature data; do not treat every fuse's millivolt value as the same amperage.
9. If fuse removal or disconnection is needed, record the effect and allow the vehicle to sleep again before judging the new reading. Inspect the identified circuit for stuck relays, accessories, module activity, or wiring faults.
10. Correct the confirmed cause, restore all connections/panels/settings, and repeat the same sleep/logging conditions to verify the repair.

## Interpretation and common mistakes

There is no universal milliamp pass/fail number for every vehicle. Some systems legitimately wake periodically; duration, frequency, battery capacity, and the OEM specification matter. A short normal reading does not rule out an intermittent drain.

Avoid random fuse pulling, leaving the key nearby, open-door lights, connected scan tools, inadequate clamp resolution, clamp drift, battery disconnection that hides the fault, and condemning a module solely because its fuse changes current.

## Required RO documentation

Record battery test/charge state, charging check, OEM sleep/current specification, accessories, test setup and conductor(s), clamp zero/range, shutdown and sleep times, settled current with units, event peaks/durations or logged waveform, isolated circuit, confirmed cause, and equivalent post-repair measurements.

## Reference

- [Pico Technology — parasitic battery drain using the clamp method, sleep behavior, and fused-bypass precautions](https://www.picoauto.com/library/automotive-guided-tests/charging-starting/charging/AGT-783-parasitic-battery-drain-clamp-method).
`,
};
