import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";

const DOMAIN = "obryanautorepair.com";
const MANUAL_PATH = "manuals/stellar-3200-crane-manual-1998.pdf";

export const STELLAR_3200_CRANE_MANUAL = {
  title: "2001 F-550 Service Truck — Stellar 3200 Crane Manual",
  source: "Manual",
  category: "Equipment Repair",
  groupKey: null as string | null,
  summary:
    "Reference manual supplied for crane repair-information requests about the 2001 F-550 service truck: Stellar 3200 crane, updated November 1, 1998. Includes specifications, load chart, operation, crane assembly, control and hydraulic kit diagrams, installation, decals, and warranty. Confirm the installed crane's model and configuration before using specifications or parts.",
  body: `## 2001 F-550 service truck — crane repair reference

When someone requests repair information for the crane on the 2001 F-550 service truck, use this supplied Stellar 3200 crane manual as the reference. The manual is dated November 1, 1998. The manual identifies the crane model as Stellar 3200; it does not identify the truck or independently verify that this exact crane/configuration is installed. Check the model plate and the installed equipment before using a part number, diagram, or capacity.

[Open the complete Stellar 3200 crane manual (PDF)](${MANUAL_PATH})

For contact information, see the separate “Stellar Parts and Product Support Contacts” reference supplied by O'Bryan; the older PDF lists historical contact numbers.

## Specifications and capacity — pages 3–4

Page 3 specifies a crane rating of 32,000 foot-pounds; hydraulic boom extension of 32 inches; 290-degree powered rotation; PTO and pump supplying 4 gpm at 2,800 psi; a 25-foot-cord handheld controller; and two-speed control. Inner and outer lift cylinders are listed as 4½-inch bore, and the extension cylinder as 2½-inch bore; each is listed with an integral pilot-operated counterbalance valve.

The listed lifting capacities, measured from the crane centerline, are 5,000 lb at 9 ft, 4,000 lb at 11 ft, 2,900 lb at 14 ft, and 2,200 lb at 17 ft. Use the actual capacity chart on page 4, not this summary alone, for operating decisions; account for the installed configuration and condition.

## Operating controls — page 5

The page 5 crane-operation drawing labels inner-boom up/down, outer-boom up/down, extension in/out, and clockwise/counterclockwise rotation. Its instructions state that the handheld controller's push-button switch must first be activated to run a hydraulic function. The crane has fixed high speed and adjustable low speed (the low-speed control is at the manifold in the crane box). The drawing also describes a hydraulic override screw and manual valve-bank overrides for emergency use. Consult the actual page 5 diagram and qualified personnel before operating or troubleshooting controls.

## Repair drawings and parts identification — pages 6–10

- Page 6: exploded crane assembly and itemized parts list for boom, cylinders, rotation, outriggers, hook, and mounting components.
- Page 7: control-kit electrical wiring diagram, switches, controller, solenoids, and parts list. Use the diagram itself for pinouts, wire colors, and component identification.
- Page 8: hydraulic-kit circuit diagram, valves, lines, cylinders, fittings, and parts list. Use the diagram itself for hose routing, component numbers, and connections.
- Page 9: installation-kit diagram, mounting hardware list, and chassis installation instructions. It says to contact the factory for proper tie-down brackets for the chassis; do not assume the generic drawing establishes the F-550 mounting specification.
- Page 10: decal placement diagram and parts list.

## Scope and safety

This is an 11-page specification, operation, drawing, and parts manual, not a full repair diagnostic guide. Do not invent torque settings, wire pin assignments, hydraulic test procedures, or model-specific repairs that are not documented here. For those details, inspect the appropriate page in the PDF and verify against the installed crane and current manufacturer guidance. The historical limited warranty appears on page 11; do not treat a 1998 warranty statement as proof of current coverage.

[Download the full manual with its original diagrams and parts lists](${MANUAL_PATH})`,
};

// Page-oriented chunks keep diagram references discoverable without pretending
// that image-only schematics were fully extracted into searchable text.
export const STELLAR_3200_MANUAL_CHUNKS = [
  {
    heading: "2001 F550 service truck crane repair manual — Stellar 3200 PDF",
    content: STELLAR_3200_CRANE_MANUAL.body.split("## Specifications and capacity")[0]!,
  },
  {
    heading: "Stellar 3200 crane specifications and lifting capacity — manual pages 3–4",
    content: STELLAR_3200_CRANE_MANUAL.body
      .split("## Specifications and capacity — pages 3–4")[1]!
      .split("## Operating controls")[0]!,
  },
  {
    heading: "Stellar 3200 crane operation controls and override — manual page 5",
    content: STELLAR_3200_CRANE_MANUAL.body
      .split("## Operating controls — page 5")[1]!
      .split("## Repair drawings")[0]!,
  },
  {
    heading:
      "Stellar 3200 crane repair diagrams, hydraulic kit, wiring control kit, assembly and parts — manual pages 6–10",
    content: STELLAR_3200_CRANE_MANUAL.body
      .split("## Repair drawings and parts identification — pages 6–10")[1]!
      .split("## Scope and safety")[0]!,
  },
  {
    heading: "Stellar 3200 crane manual limits and safety",
    content: STELLAR_3200_CRANE_MANUAL.body.split("## Scope and safety")[1]!,
  },
];

export const STELLAR_SUPPORT_CONTACTS = {
  title: "Stellar Parts and Product Support Contacts",
  source: "Company Reference",
  category: "Equipment Repair",
  groupKey: null as string | null,
  summary:
    "For Stellar crane technical questions email csr@stellarindustries.com. For parts inquiries or parts orders email parts@stellarindustries.com. Product Support: 800-321-3741; Technical Support ext. 4747, Warranty ext. 4746, Parts ext. 4748. Frank Marshall, Technical Training Specialist: ext. 4564.",
  body: `## Stellar crane parts and support — O'Bryan-provided contact information

- Technical questions by email: csr@stellarindustries.com.
- Parts inquiries and parts orders by email: parts@stellarindustries.com.
- Product Support toll-free phone: 800-321-3741.
- Technical Support: extension 4747.
- Warranty: extension 4746.
- Parts: extension 4748.

## Named technical-training contact

Frank Marshall
Technical Training Specialist / Stellar Industries, Inc.
190 State Street / PO Box 169 / Garner, IA 50438
1-800-321-3741, extension 4564
www.stellarindustries.com

Use these contacts when requesting repair information or parts for the Stellar crane on the 2001 F-550 service truck. This contact information was supplied by O'Bryan and is separate from the historical numbers printed in the November 1998 Stellar 3200 manual. For model-specific parts, confirm the crane model and configuration on the installed unit before ordering.`,
};

export async function maybeApplyStellar3200CraneManual(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const manual = await seedArticleByDomain(DOMAIN, STELLAR_3200_CRANE_MANUAL, {
      chunks: STELLAR_3200_MANUAL_CHUNKS,
    });
    const contacts = await seedArticleByDomain(DOMAIN, STELLAR_SUPPORT_CONTACTS, {
      chunks: [
        {
          heading: "Stellar crane technical support, Frank Marshall training, parts orders, warranty — email and phone",
          content: STELLAR_SUPPORT_CONTACTS.body,
        },
      ],
    });
    if (manual?.created || contacts?.created) {
      logger.info(
        {
          organizationId: manual?.organizationId ?? contacts?.organizationId,
          manualCreated: manual?.created,
          contactsCreated: contacts?.created,
        },
        "Stellar 3200 crane reference and contacts available",
      );
    }
  } catch (err) {
    logger.error({ err }, "Failed to apply Stellar 3200 crane manual");
  }
}