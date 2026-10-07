import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";

export const CYLINDER_LEAK_DOWN_TRAINING = {
  title: "Cylinder Leak-Down Test — Procedure & Diagnosis",
  source: "Training Reference",
  category: "Technical",
  groupKey: "technicians",
  summary: "Cylinder leak-down testing: equipment, compression-stroke TDC setup, tester calibration, leakage-path diagnosis, general interpretation guidelines, common mistakes, and repair-order documentation.",
  body: `# Cylinder Leak-Down Test — Procedure & Diagnosis

## What a leak-down test does

A cylinder leak-down test puts regulated compressed air into one cylinder with the piston at top dead center on the compression stroke, then measures how much air leaks out and where it leaks out. It’s one of the best ways to separate rings, valves, head gasket, or cracked-head issues. (courses.cdxlearning.online)

**Reference status:** The supplied material describes general best practice, not an existing documented company playbook. Use manufacturer specifications and the specific tester instructions first.

## What you need

- Leak-down tester
- Regulated air supply/compressor
- Spark plug socket or injector/glow plug adapter as needed
- Ratchet/breaker bar to rotate engine by hand
- Means to hold the engine at TDC if needed
- Basic hand tools
- Notepad for results by cylinder (mobil.com)

## Step-by-step procedure

1. **Warm the engine if possible, then shut it off.** A warm engine usually gives more realistic sealing results than a cold one. If it won’t run, test it cold and note that. This is general best practice; always compare cylinders to each other. (enginelabs.com)
2. **Disable the engine so it cannot start.** Disable fuel and ignition. On gas engines, remove all spark plugs so the engine turns easily. On diesel, use the correct adapter point and keep the engine disabled. (mobil.com)
3. **Bring the cylinder you’re testing to TDC on the compression stroke.** Both valves must be closed. This is the most important part. If you are not on the compression stroke, shop air will try to rotate the engine. (aviondemand.com)
4. **Lock or hold the crankshaft.** Once air is applied, the piston will want to move off TDC. Use a breaker bar on the crank if needed and keep control of it. (device.report)
5. **Set up and zero/calibrate the tester before connecting to the cylinder.** Follow the tester’s instructions. Many dual-gauge testers are set with regulated shop air first, then zeroed to their reference mark before you hook to the engine. Tester design matters, so use the scale on that specific tool. (snap-on.tw)
6. **Connect the tester hose to the cylinder and apply air gradually.** Don’t slam full pressure into it. Ease the air in while confirming the crank stays at TDC. (snap-on.tw)
7. **Read the leakage value and record it.** Write down the percentage for that cylinder, then test every cylinder the same way. Cylinder-to-cylinder consistency matters almost as much as the absolute number. (courses.cdxlearning.online)
8. **Listen for where the air is escaping.** This tells you the failure path; use the leakage-location guide below.

## Leakage-location diagnosis

- **Throttle body / intake / air cleaner:** intake valve leaking.
- **Tailpipe / exhaust:** exhaust valve leaking.
- **Oil fill / dipstick / crankcase breather:** rings, piston, or cylinder wall leakage.
- **Radiator neck / coolant reservoir bubbles:** head gasket, cracked head, or block issue.

These are standard interpretations used with leak-down diagnosis. (autoedu.info)

## How to interpret the results

Use the manufacturer spec first if you have it. If you do not, these are reasonable general guidelines:

- **0–10% leakage:** very good.
- **10–20%:** usable / moderate wear.
- **Over 20%:** problem area; investigate.
- **Big variation between cylinders:** suspicious even if the numbers are not terrible across the board. (onan.xmsi.net)

**Important caution:** Leak-down percentages are tester-dependent because orifice size and gauge design affect the number. Don’t compare one brand of tester directly to another; compare cylinders on the same engine with the same tester. (en.wikipedia.org)

## Common mistakes to avoid

- Testing at TDC exhaust stroke instead of compression stroke.
- Not holding the crankshaft, letting air push the engine over.
- Reading the gauge without calibrating the tester first.
- Condemning an engine from one cylinder only instead of checking all of them.
- Ignoring where the air is heard escaping.
- On some small engines, not accounting for the compression release mechanism; some may need to be positioned slightly past TDC per the engine design/tester instructions. (snap-on.tw)

## Simple script for the team member

“Bring the cylinder to TDC on the compression stroke, hook up a calibrated leak-down tester, apply regulated shop air, record the leakage percentage, and listen for where the air comes out. Air at the intake means intake valve, exhaust pipe means exhaust valve, crankcase means rings, and bubbles in the cooling system point to a head gasket or crack.” (autoedu.info)

## Good documentation on the RO

Record:

- Engine warm or cold
- Cylinder numbers tested
- Leakage percentage at each cylinder
- Where leakage was heard/seen
- Whether coolant bubbling was present
- Any follow-up recommendation: valve issue, ring/cylinder issue, or head-gasket/crack suspicion

## Web sources supplied with the reference

These source references were provided with the uploaded material; they have not been independently verified here.

- **CDX Learning Systems — LO 7-9: Outline diagnostic techniques used for evaluating the condition of a piston ring-to-cylinder wall seal**
  https://courses.cdxlearning.online/mod/book/tool/print/index.php?id=55253&utm_source=openai
- **Mobil — How to do a leakdown test**
  https://www.mobil.com/en/lubricants/for-personal-vehicles/auto-care/vehicle-maintenance/how-to-do-a-leakdown-test?utm_source=openai
- **EngineLabs — Leak Down Testing: How It Works And What It Tells You**
  https://www.enginelabs.com/engine-tech/engine/leak-down-testing-how-it-works-and-what-it-tells-you/?utm_source=openai
- **AVI OnDemand — ASE_L1masthead.qxd**
  https://aviondemand.com/wp-content/uploads/2015/09/ASE-A1.pdf?utm_source=openai
- **Device.report — tm2026_19_01dec02_390dcg.pdf**
  https://device.report/m/58fb7c93f039504e9269b22a21acee591e7f7185dcbf698a03d0b0b12960524e?utm_source=openai
- **Snap-on — 5609 Cylinder Leakage Tester Kit**
  https://www.snap-on.tw/data/download/files/1768880980729629204.pdf?utm_source=openai
- **AutoEdu — Cylinder leakage test: Testing procedure**
  https://autoedu.info/en/auto-mechanic/engine/engine-mechanical-testing/cylinder-leakage-test/?utm_source=openai
- **Onan — CYLINDER LEAK DOWN TEST PROCEDURE**
  The upload ends with this incomplete source address, preserved as supplied:
  https://onan.xmsi.net/934-0750%20Onan%20L%20series%20%28L317%20L423%20L634%20L634T%`,
};

// Insert only: preserve later manager edits and avoid duplicate articles.
export async function maybeApplyCylinderLeakDownTraining(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(
      "obryanautorepair.com",
      CYLINDER_LEAK_DOWN_TRAINING,
    );
    if (seeded?.created) {
      logger.info({ organizationId: seeded.organizationId }, "Cylinder leak-down training reference added");
    }
  } catch (err) {
    logger.error({ err }, "Cylinder leak-down training ingestion failed");
  }
}
