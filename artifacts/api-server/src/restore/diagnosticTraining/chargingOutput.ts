export const chargingOutputTraining = {
  title: "Charging-System Output & Alternator Ripple Testing",
  summary: "Check charging voltage/current under defined loads, account for commanded smart-charging behavior, and evaluate alternator ripple without unsafe battery disconnection or universal voltage limits.",
  body: `## Purpose and when to use

Use for a charge warning, low battery state of charge, erratic electrical operation, or suspected alternator output/rectifier fault. Confirm battery health first; a damaged or discharged battery can alter charging behavior.

## Equipment

- Vehicle charging-system diagram, nominal voltage, output specifications, and commanded-test procedure.
- Suitable voltmeter, zeroable DC high-current clamp, and rated leads.
- Automotive oscilloscope with approved probes, input protection, and manufacturer ripple-test instructions.
- Scan tool for charge command, battery sensor data, temperature, and related fault codes.
- Eye protection and engine-running exhaust extraction.

## Safety and setup

Secure the vehicle, route leads clear of belts/fans/hot parts, and install/remove connections with the engine off whenever possible. The alternator B+ terminal is an unfused/high-energy point on many vehicles; use protected probes and prevent accidental grounding.

**Never disconnect a battery cable with the engine running to “test the alternator.”** Do not short output terminals, jumper control wires, or full-field an alternator without a separate approved OEM procedure. Never put a handheld meter's current input in the alternator output path.

This is a low-voltage alternator test. Vehicles with high-voltage motor-generators, DC/DC converters, or unsupported 48-volt architectures require their own procedures and qualifications. Confirm scope input range, ground arrangement, and probe ratings; AC coupling does not make an excessive input voltage safe.

## Step-by-step procedure

1. Identify the system and complaint. Check battery performance/charge, relevant codes, belt/pulley condition with engine off, fuses, connections, and ground paths.
2. Retrieve test RPM, load, temperature, output limits, and any smart-charging enable/command routine. Record commanded voltage/output and battery sensor state where available.
3. With the engine off, connect voltage probes to the specified points. Zero the DC clamp away from the conductor, then clamp the identified single output conductor in the correct direction. A battery cable normally shows net battery current, not necessarily total alternator output.
4. Start and capture voltage/current at the prescribed idle and loaded operating points. Apply only approved vehicle loads or a rated load device used according to its separate instructions. Watch for overheating, unstable leads, or unsafe output and stop if necessary.
5. Compare output with specifications under those actual conditions. Investigate loaded power/ground voltage drop and charge-control faults before condemning the alternator.
6. **Ripple test:** with safe access and engine off, attach the approved scope connection at the specified point. Battery-terminal ripple is a convenient screen, but the battery can damp the signal; alternator B+ may be required for confirmation when safe and authorized.
7. Use the equipment's ripple preset or specified AC-coupling/range/time-base settings. Capture the waveform under the required RPM/load. Record amplitude convention (peak-to-peak or other specified value), pattern, and conditions.
8. Investigate repeated missing pulses, abnormal spikes, or out-of-spec amplitude through the OEM diagnostic tree. Check connection noise and setup before attributing an abnormal trace to a diode or winding.
9. Shut down before relocating/removing leads. Repair the confirmed cause and repeat under equivalent load/command conditions; complete required battery-monitor resets only when specified.

## Interpretation and common mistakes

Smart charging may intentionally reduce alternator output. One idle voltage reading is not enough to condemn it. Rated maximum amperage is not necessarily available at every RPM and temperature.

A meter's AC reading and a scope's peak-to-peak reading are not interchangeable. There is no universal charging-voltage or ripple-amplitude limit across all systems. Avoid confusing net battery current with total output, using an arbitrary scope threshold, or ignoring a resistive cable.

## Required RO documentation

Record system voltage/configuration, complaint/codes, battery result, OEM criteria, measured conductor and probe locations, RPM/load/temperature, commanded and actual voltage/current, cable-drop results, ripple settings/amplitude units/waveform, confirmed diagnosis, repairs, repeat measurements, and restored connections.

## References

- [DENSO charging-system diagnosis — battery, wiring, drive-belt, and performance checks](https://www.densoautoparts.com/charging-system-diagnosis). Its conventional-system examples are not universal smart-charging limits.
- [Pico alternator voltage/current guided test — load response, commanded charging, ripple patterns, and battery damping](https://www.picoauto.com/library/automotive-guided-tests/charging-starting/charging/AGT-001-alternator-voltage-and-current-12-v). This example is for a 12-volt system.
`,
};
