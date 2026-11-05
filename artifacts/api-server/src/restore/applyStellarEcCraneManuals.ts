import { logger } from "../lib/logger";
import { seedArticleByDomain, type ArticleInput } from "../lib/knowledgeIngest";
import extractedPages from "./stellarEcManualPages.json";

const DOMAIN = "obryanautorepair.com";

// These are the manuals supplied for the 2018 F-550. Their covers do not
// establish the crane model actually fitted to that vehicle. EC3200 is also a
// distinct model from the older Stellar 3200 supplied for the 2001 F-550.
export const STELLAR_EC_MANUALS: ArticleInput[] = [
  {
    title: "2018 Ford F-550 Crane — Stellar EC Series Troubleshooting Manual",
    source: "Manual",
    category: "Equipment Repair",
    groupKey: null,
    summary:
      "Stellar EC Series Crane Troubleshooting Manual, PN 125131 Rev. 1 (©2024), supplied for the 2018 Ford F-550. Covers EC3200, EC4000, EC5000, EC6000: hydraulic power unit, electric/hydraulic pump, remote and control kit, wiring, gear bearing, and cylinder troubleshooting. Check installed model and revision before applying advice.",
    body: `## 2018 Ford F-550 Stellar EC Series crane — troubleshooting reference

This supplied Stellar EC Series Crane Troubleshooting Manual is PN 125131, Rev. 1 (©2024). Its cover lists models EC3200, EC4000, EC5000, and EC6000. This is not the older Stellar 3200 manual associated with the 2001 F-550. Neither this manual nor its later publication date proves the crane installed on the 2018 truck is an EC3200 or that every later-revision component matches the installed unit. Confirm the model and serial tag, installed wiring, and components before ordering parts or using a model-specific diagram.

[Open the complete EC Series Troubleshooting Manual (PDF)](manuals/stellar-ec-series-troubleshooting-pn125131-rev1.pdf)

## No crane power or remote response — printed pages 4–7

Printed page 4 lists possible causes when the hydraulic power unit does not operate manually or remotely, including the parking/emergency brake switch and relay, master switch, fuses, start-motor solenoid, ground, and 12-volt supply. Printed pages 5–7 cover a pump that works manually but not remotely and electric/hydraulic pump assembly checks. Consult the actual diagrams, pin callouts, and safety instructions in the PDF before electrical testing.

## Intermittent operation and hydraulic functions — printed pages 8–9

Printed page 8 describes intermittent operation or stalling: possible causes include an unlevel truck, low reservoir oil, a weak radio signal, a low auxiliary 12 V battery, and a loose or corroded ground. It classifies EC-series electric cranes as 50% duty cycle and calls for a 15–20 minute cool-down after 20 minutes of operation. The page warns that high-pressure fluid can penetrate skin; release pressure before work, never check leaks with fingers, and seek immediate medical treatment for injection injuries.

## Controls, boom/winch lockout, and wiring — printed pages 10–13

Printed page 10 shows Control Kit PN 42804. Printed page 11 addresses boom down, extension out, and winch up failing together; it points to overload or the load block reaching maximum raised position, then possible limit-switch, cord-reel, pressure-switch, and circuit faults. Printed pages 12–13 contain the crane wiring harness PN 42806 and winch control harness PN 47092 drawings. Never bypass an overload or anti-two-block safety device to operate a crane; have qualified personnel diagnose the cause using the original schematics.

## Rotation, bearing, and hydraulic cylinders — printed pages 14–17

Printed page 14 lists noisy or jerking rotation and gear bearing possibilities. Printed pages 15–17 give EC3200–EC6000 hydraulic cylinder symptom/cause tables, including cylinder drift, failure to lift rated load, outward extension at idle, sluggish operation, and reservoir overflow. Use the diagrams and tables in the full PDF for the relevant model; do not assume this index is a complete repair procedure.

For the EC3200-specific installation, wiring, parts drawings, and capacity chart, see “2018 Ford F-550 Crane — Stellar EC3200 Owner's Manual.” For operating safety and general maintenance, see “2018 Ford F-550 Crane — Stellar EC Series Owner's Manual.” For supplier contact details, see “Stellar Parts and Product Support Contacts.”`,
  },
  {
    title: "2018 Ford F-550 Crane — Stellar EC3200 Owner's Manual",
    source: "Manual",
    category: "Equipment Repair",
    groupKey: null,
    summary:
      "Stellar EC3200 telescopic crane owner's manual, Rev. J / PN 44024 (©2020), supplied for the 2018 Ford F-550. EC3200 specifications, capacity chart, installation and mounting, hydraulic kit and valve bank, control kit and wiring, assembly drawings, and replacement parts. EC3200 is not the older Stellar 3200.",
    body: `## 2018 Ford F-550 crane — Stellar EC3200 model manual

This supplied Stellar EC3200 Telescopic Crane Owner's Manual is Rev. J, PN 44024 (©2020). Its cover identifies EC3200, a different model from the older Stellar 3200 manual supplied for the 2001 F-550. The PDF does not identify the 2018 truck or prove its crane is an EC3200; verify the actual crane model and serial tag, revision, and installed components before using specifications, parts, or diagrams.

[Open the complete Stellar EC3200 Owner's Manual (PDF)](manuals/stellar-ec3200-owners-manual.pdf)

## EC3200 specifications and capacity — printed pages 1–2

The EC3200 specification sheet on printed page 1 lists an 11,500 ft-lb crane rating, a 48-inch hydraulic first-stage extension and a 48-inch manual second-stage extension. The capacity chart and decal PN 42817 are on printed page 2. These EC3200 specifications must not be substituted for the older Stellar 3200's 32,000 ft-lb rating. Use the installed crane's capacity decal and the full chart, not a shortened answer, for any lift.

## EC3200 installation and electrical/hydraulic diagrams — printed pages 3–15

Printed pages 3–7 cover installer obligations, torque chart, mounting detail, flatbed reinforcement, and installation drawing. Printed pages 8–9 have hydraulic kit PN 42799 and valve-bank drawings. Printed page 10 has control kit PN 42804; pages 11–12 show the two-battery and one-battery wiring configurations. Printed pages 13–15 cover grounding, stabilizer procedure, and decal placement. The chassis-specific installation and installed wiring must be checked on the actual 2018 truck.

## EC3200 assemblies and replacement parts — printed pages 17–27

Printed pages 17–25 contain illustrated assembly and parts drawings: base assembly PN 42525; narrow base PN 44613; mast PN 42787; power unit PN 42513; main boom PN 42512; extension boom PN 42520; snatch block PN 82652; gear bearing PN 41640; and radio transmitter PN 67894. Printed page 27 has replacement-part information. Match the drawing and serial/configuration to the installed crane before ordering.

For operating safety, maintenance, and radio troubleshooting see “2018 Ford F-550 Crane — Stellar EC Series Owner's Manual.” For diagnostic symptom charts and harness drawings see “2018 Ford F-550 Crane — Stellar EC Series Troubleshooting Manual.” For parts and technical contact details see “Stellar Parts and Product Support Contacts.”`,
  },
  {
    title: "2018 Ford F-550 Crane — Stellar EC Series Owner's Manual",
    source: "Manual",
    category: "Equipment Repair",
    groupKey: null,
    summary:
      "Stellar EC Series telescopic crane owner's manual, last revision February 14, 2017 (©2017), supplied for the 2018 Ford F-550. Covers EC2000, EC3200, EC4000, EC5000, EC6000 operation, safety, radio remote, maintenance, hydraulic oil, rotation gear bearing, troubleshooting, and manual operation.",
    body: `## 2018 Ford F-550 — Stellar EC Series operation and maintenance

This supplied Stellar EC Series Telescopic Crane Owner's Manual was last revised February 14, 2017 (©2017). Its cover lists EC2000, EC3200, EC4000, EC5000, and EC6000. It is a series-wide guide, not proof of the installed model or a substitute for that model's capacity chart and parts drawings. Verify the crane's model plate, installed options, and operating condition first.

[Open the complete Stellar EC Series Owner's Manual (PDF)](manuals/stellar-ec-series-owners-manual.pdf)

## Safety, operation, and radio remote — printed pages 1–12

Printed pages 1–5 cover inspection, job-site setup, engaging the parking brake, power-on, stabilizers, operation, and stowing the crane. Printed pages 6–8 describe radio remote features, functions, and configurations. Printed pages 9–12 identify safety decals and component locations. Follow the full instructions and installed crane's capacity decal when lifting; this article is a page guide, not authorization to operate an unverified crane.

## Maintenance, oil, and rotation bearing — printed pages 13–20

Printed pages 13–14 cover the basic maintenance schedule, hydraulic oil, auxiliary battery, wire rope, winch, extension boom, and load-hold testing. Printed pages 15–19 cover rotation gear bearing maintenance, bolt tightening, tilt testing, and worm-gear bearing wear/end play/backlash. Printed page 20 lists lubrication recommendations by component and temperature. Read the full procedure before service; never substitute a generic torque or oil specification for the applicable manual and installed unit.

## Symptoms, radio troubleshooting, and manual operation — printed pages 21–26

Printed pages 21–22 discuss a crane that will not operate, works manually but not by radio, operates slowly, and selective winch/boom/extension failures. Printed page 23 has hoist troubleshooting; pages 24–25 cover the Hetronic radio transmitter/receiver; page 26 describes manual override and warns that failure to return valve-bank overrides to neutral can cause unexpected movement. Do not defeat load-limit or anti-two-block protection; use the original procedures and qualified service personnel.

For EC3200-specific diagrams, capacity, and parts see “2018 Ford F-550 Crane — Stellar EC3200 Owner's Manual.” For the EC Series diagnostic manual PN 125131 see “2018 Ford F-550 Crane — Stellar EC Series Troubleshooting Manual.” For contact details see “Stellar Parts and Product Support Contacts.”`,
  },
];

export function sectionChunks(article: ArticleInput) {
  return article.body.split(/\n(?=## )/).map((section) => ({
    heading: `${article.title} — ${section.match(/^## (.+)/)?.[1] ?? "Reference"}`,
    content: section.trim(),
  }));
}

const manualFiles = [
  "stellar-ec-series-troubleshooting-pn125131-rev1.pdf",
  "stellar-ec3200-owners-manual.pdf",
  "stellar-ec-series-owners-manual.pdf",
] as const;

// Match only the indexed, page-specific headings of the three supplied
// manuals. Never infer a PDF offset from the printed page number or from
// arbitrary markdown in an article edited by a user.
const indexedPdfPages = new Map<string, { pdfPage: number; pdfPageUrl: string }>();
for (const [index, file] of manualFiles.entries()) {
  const title = STELLAR_EC_MANUALS[index]!.title;
  for (const page of extractedPages[file]) {
    const heading = `${title} — printed page ${page.printedPage}: ${page.title}`;
    indexedPdfPages.set(`${title}\0${heading}`, {
      pdfPage: page.pdfPage,
      pdfPageUrl: `manuals/${file}#page=${page.pdfPage}`,
    });
  }
}

export function citedEcManualPdfPage(citation: {
  title: string;
  source: string;
  heading: string;
}): { pdfPage: number; pdfPageUrl: string } | undefined {
  if (citation.source !== "Manual") return undefined;
  return indexedPdfPages.get(`${citation.title}\0${citation.heading}`);
}

// Generated by .agents/scripts/extract-ec-manuals.py from the supplied PDFs.
// Diagram pages with unreliable text are deliberately NOT transcribed.
export function expandedEcArticle(index: number) {
  const base = STELLAR_EC_MANUALS[index];
  const file = manualFiles[index];
  if (!base || !file) throw new Error(`Unknown EC manual index ${index}`);
  const pages = extractedPages[file];
  const chunks = sectionChunks(base);
  const sections = pages.map((page) => {
    const heading = `${base.title} — printed page ${page.printedPage}: ${page.title}`;
    const reference = `Printed page ${page.printedPage} (PDF page ${page.pdfPage}) of ${base.title}, supplied reference; verify the installed crane model and revision.`;
    const link = `[View original PDF page](manuals/${file}#page=${page.pdfPage})`;
    const content = page.text
      ? `${reference}\n${page.text}\n${link}`
      : `${reference}\nThis page is a drawing or has no reliable selectable text. Inspect the original PDF image; no wiring or diagram connections are inferred here.\n${link}`;
    // Keep the original page intact in the article view and use smaller pieces
    // for retrieval so long procedures don't drown out more precise matches.
    const lines = content.split("\n");
    let part = "";
    for (const line of lines) {
      if (part.length + line.length > 2200 && part) {
        chunks.push({ heading, content: part.trim() });
        part = "";
      }
      part += `${line}\n`;
    }
    if (part.trim()) chunks.push({ heading, content: part.trim() });
    return `## Printed page ${page.printedPage} — ${page.title}\n\n${content}`;
  });
  return {
    article: { ...base, body: `${base.body}\n\n${sections.join("\n\n")}` },
    chunks,
  };
}

export async function maybeApplyStellarEcCraneManuals(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  for (const [index] of STELLAR_EC_MANUALS.entries()) {
    const { article, chunks } = expandedEcArticle(index);
    try {
      const result = await seedArticleByDomain(DOMAIN, article, { chunks });
      if (result?.created) {
        logger.info(
          { organizationId: result.organizationId, title: article.title },
          "Stellar EC crane manual available",
        );
      }
    } catch (err) {
      logger.error({ err, title: article.title }, "Failed to add Stellar EC crane manual");
    }
  }
}