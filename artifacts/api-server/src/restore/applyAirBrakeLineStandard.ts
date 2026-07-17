import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Split the body into one chunk per "## Section", carrying the section title
// as the chunk heading so distinctive terms ("air brake", "push connect",
// "compression fitting", "nylon") earn the retrieval heading boost.
function chunkByHeading(body: string): { heading: string; content: string }[] {
  const sections = body.split(/\n(?=## )/);
  const chunks: { heading: string; content: string }[] = [];
  for (const raw of sections) {
    const section = raw.trim();
    if (section.length < 20) continue;
    const m = section.match(/^##\s+(.+?)\r?\n/);
    const heading = m ? m[1]!.trim() : "";
    chunks.push({ heading, content: section });
  }
  return chunks;
}

// Standard for building DOT air brake lines, requested July 16, 2026:
// rubber hose assemblies use the large reusable compression-style fittings
// sized off what they screw into; nylon tubing uses DOT push-to-connect
// fittings. Boot updater so it reaches the live O'Bryan org on the next
// deploy without a migration.
const ARTICLE = {
  title:
    "Making DOT Air Brake Lines: Rubber Hose (Compression Fittings) and Nylon Tubing (Push-to-Connect)",
  source: "Standard",
  category: "Technical",
  groupKey: null as string | null,
  summary:
    "How we build DOT air brake lines in the shop. Rubber air brake hose (SAE J1402) gets the large reusable compression-style fittings, with the fitting end chosen based on what it screws into. Nylon air brake tubing (SAE J844) gets DOT-approved push-to-connect fittings. Only DOT-marked hose, tubing, and fittings are allowed on brake circuits, and every finished line gets a tug test and leak check before the truck leaves. Fitting assortments ride on each service truck in Milwaukee Packout boxes, and every fitting used gets added to the invoice. Lines that have been laying on hot exhaust get replaced end to end unless they can be cut back to unaffected material.",
  body: `## What we use and when: rubber hose vs nylon tubing

We build DOT air brake lines two ways, and the hose material decides the fitting style:

- Rubber air brake hose (SAE J1402, "DOT AIR BRAKE" printed on the hose): use the large reusable compression-style fittings (field-attachable hose ends). Pick the fitting end based on what it screws into on the truck: NPT male pipe thread into a valve or tank port, 45-degree SAE flare, or a swivel end to match the mating connection. Match the fitting to the hose inside diameter (3/8", 1/2", etc.).
- Nylon air brake tubing (SAE J844, "DOT" marked): use DOT-approved push-to-connect (push-in) air brake fittings, again with the thread end chosen by what it screws into.

Never mix the systems: compression-style hose ends do not go on nylon tubing sizes they are not rated for, and push-to-connect fittings are never used on rubber hose. Everything on a brake circuit must be DOT rated - no general-purpose air fittings, no fuel line, no hardware-store tubing.

Video reference (push-to-connect DOT brass fittings): https://www.youtube.com/watch?v=BBo0TYdk65g

## Building a rubber air brake hose with reusable compression fittings

1. Identify what the line screws into at both ends (port thread type and size) and pick the correct fitting ends before cutting anything.
2. Measure the run on the truck, allowing slack for axle movement, suspension travel, and cab tilt if it crosses those points. Never make a brake hose tight.
3. Cut the hose square with a sharp hose knife or cutoff wheel. A crooked or ragged cut will not seal.
4. Take the fitting apart: unscrew the socket (the large outer nut) from the stem/nipple.
5. Thread the socket onto the hose counterclockwise (most sockets are left-hand thread onto the hose) until the hose bottoms out inside the socket, then back it off about a quarter turn.
6. Oil the stem threads lightly, then screw the stem clockwise into the socket and hose until it seats against the socket. Hold the socket with a wrench and drive the stem with a second wrench. The hose is now clamped between the stem and the socket.
7. Check that the hose did not push back out of the socket while the stem went in.
8. Repeat on the other end, keeping both fitting ends oriented the way the routing needs them.
9. Install the line, screwing each end into its mating port with thread sealant appropriate for the connection (paste on pipe threads, nothing on flare seats).
10. Pressure up the system and leak-check every joint with soapy water. Zero bubbles allowed. Then tug and flex the line to confirm the fittings hold.

Note: exact assembly details (thread direction onto the hose, lube, torque) vary by fitting manufacturer. If the fitting maker's instructions differ from the steps above, follow the manufacturer's instructions.

## Building a nylon air brake line with push-to-connect fittings

1. Confirm the tubing is DOT/SAE J844 nylon air brake tubing and the fittings are DOT-approved push-to-connect air brake fittings in the matching tube size.
2. Pick the fitting thread ends based on what they screw into, exactly like the rubber-hose lines.
3. Measure the run with slack for movement and cold-weather shrink. Route away from heat sources (exhaust, turbo) - nylon melts; use rubber hose or heat shielding where heat is unavoidable.
4. Cut the tubing square with a proper tubing cutter. Do not use side cutters - a crushed or angled end will leak.
5. If the fitting requires an insert (inner tube support), make sure it is in place in the tube end. DOT push-to-connect fittings for nylon brake tubing use an internal support so the collet has something solid to grip against.
6. Push the tubing into the fitting firmly until it bottoms out. You will feel it pass the O-ring and stop. A partial insertion will hold air briefly and then blow out.
7. Tug test every connection: pull back on the tube firmly. It must not come out or slide.
8. Screw the fitting ends into their mating ports, pressure up, and soap-test every joint. Zero bubbles.
9. Secure the finished line with clamps or ties so it cannot rub, saw, or hang into moving parts. Nylon wears through fast against a frame rail.

## Rules that apply to every air brake line we build

- DOT-rated components only, on every brake circuit, no exceptions. If the hose, tubing, or fitting does not carry a DOT marking, it does not go on a brake system.
- The fitting end is always chosen by what it screws into. Verify the port thread (NPT, SAE flare, metric on some newer trucks) before you build the line, not after.
- Every finished line gets a tug test and a soapy-water leak check under full system pressure before the truck leaves the bay.
- Route and secure lines away from heat, moving parts, and pinch points. Check full suspension travel and, on tractors, cab tilt.
- Write the line size, fitting types, and leak-check result in the 3Cs on the repair order.

If you are unsure which fitting a port takes, stop and ask a lead before building the line. A brake line failure is a wreck, not a comeback.

## Heat-damaged lines: hoses or tubing that have been laying on hot exhaust

If air brake hoses or nylon lines have been laying on or against hot exhaust, treat them as damaged even if they are still holding air. Heat cooks rubber hose and melts or weakens nylon tubing, and a heat-damaged line can fail under pressure without warning.

The rule: replace every affected line in full, from where it begins to where it ends. The only exception is if you can cut the line back to an area that is completely unaffected by the heat - then you may cut back to good material and rebuild the end with the correct fitting (compression-style end on rubber hose, push-to-connect with insert on nylon).

- Inspect the entire run of every line that was near the exhaust, not just the spot that was touching. Heat travels, and damage can extend well past the visible contact point.
- If there is any doubt about where the damage ends, replace the whole line. Do not gamble on a brake line.
- When you rebuild or replace, reroute and secure the new line away from the exhaust so it cannot end up back on the hot side. Use heat shielding or rubber hose where routing near heat is unavoidable.
- Every repaired or replaced line gets the standard tug test and soapy-water leak check under full pressure, and gets written up in the 3Cs on the repair order.

## Fitting stock on the service trucks: Milwaukee Packouts

Every service truck carries the air brake fitting assortments in Milwaukee Packout boxes:

- One assortment of rubber air brake hose fittings (the large reusable compression-style hose ends and thread adapters).
- One assortment of nylon push-to-connect fittings (DOT push-in fittings in the common tube sizes and thread ends).

![Milwaukee Packout with air brake fitting assortments on a service truck](photos/packout-air-brake-fittings.png)

Rules for the Packout stock:

1. Every fitting you use out of the Packout goes on the invoice. When you pull parts for a job, add them to the repair order right then so the customer gets invoiced for them. Fittings that leave the box without hitting an invoice are lost money.
2. Note what you used and restock it. If you use the last of a size, tell parts or your lead so the assortment gets refilled before the next call.
3. Keep the assortments organized by size and type so the next tech (or you, on the side of the road at night) can find the right fitting fast.`,
};

// Idempotent: upserts the DOT air brake line standard and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs,
// so the article id stays stable (citations reference it).
export async function maybeApplyAirBrakeLineStandard(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const [existing] = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, orgId),
          eq(knowledgeArticlesTable.title, ARTICLE.title),
        ),
      );

    const upToDate =
      existing &&
      existing.body === ARTICLE.body &&
      existing.summary === ARTICLE.summary &&
      existing.source === ARTICLE.source &&
      existing.category === ARTICLE.category &&
      (existing.groupKey ?? null) === ARTICLE.groupKey;
    if (upToDate) return;

    await db.transaction(async (tx) => {
      let articleId: number;
      if (existing) {
        await tx
          .update(knowledgeArticlesTable)
          .set({
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
            updatedAt: new Date(),
          })
          .where(eq(knowledgeArticlesTable.id, existing.id));
        articleId = existing.id;
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, orgId),
              eq(knowledgeChunksTable.articleId, articleId),
            ),
          );
      } else {
        const [created] = await tx
          .insert(knowledgeArticlesTable)
          .values({
            organizationId: orgId,
            title: ARTICLE.title,
            source: ARTICLE.source,
            category: ARTICLE.category,
            groupKey: ARTICLE.groupKey,
            summary: ARTICLE.summary,
            body: ARTICLE.body,
          })
          .returning();
        if (!created) return;
        articleId = created.id;
      }

      const chunks = chunkByHeading(ARTICLE.body);
      if (chunks.length) {
        await tx.insert(knowledgeChunksTable).values(
          chunks.map((c, i) => ({
            organizationId: orgId,
            articleId,
            heading: c.heading,
            content: c.content,
            ordinal: i,
          })),
        );
      }
    });

    logger.info({ orgId }, "Applied DOT air brake line standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyAirBrakeLineStandard failed");
  }
}
