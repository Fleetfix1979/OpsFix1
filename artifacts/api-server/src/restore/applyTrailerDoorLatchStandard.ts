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
// as the chunk heading so the distinctive terms ("door latch", "carriage
// bolts") earn the retrieval heading boost.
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

// Trailer door latch reattachment standard for the trailer repair knowledge
// base. Kept as a boot updater (not a schema change) so it reaches the live
// O'Bryan org on the next deploy without a migration. The reference photos
// ship in the web app's public dir (photos/) and are embedded with relative
// markdown image paths, same pattern as the jacking-point diagrams.
const ARTICLE = {
  title: "Trailer Door Latch Repair: Reattaching a Latch That Came Off",
  source: "Standard",
  category: "Technical",
  groupKey: "technicians" as string | null,
  summary:
    "When a trailer door latch comes off, reattach it with special bolts - carriage bolts or elevator bolts - not standard hex bolts. Install them with lock nuts, or lock washers and nuts, so trailer vibration cannot back them off. Inspect the mounting plate area for tears, rot, or elongated holes before bolting the latch back on.",
  body: `## Trailer door latch repair

When a trailer door latch (handle and cam assembly) comes off, it typically requires special bolts to reattach it properly:

- Carriage bolts, or
- Elevator style bolts

Both have a smooth, low-profile head with a square shoulder under it. The head sits nearly flush on the outside of the door, nothing snags on it, and the square shoulder locks into the hole so the bolt cannot spin while you tighten the nut from the inside. A standard hex head bolt is the wrong part here.

## Locking hardware is required

Install the bolts with locking hardware so road vibration cannot back the nuts off:

- Lock nuts (nylon insert / stover style), or
- Lock washers with standard nuts

Trailer doors slam and vibrate constantly, so plain nuts alone will loosen and the latch will come off again.

![Trailer door latch handle and cam assembly that came off](photos/trailer-door-latch-handle-removed.jpeg)

## Check the mounting area before reinstalling

Before bolting the latch back on, inspect the door skin and backing plate where it mounts:

- Look for elongated or wallowed-out bolt holes. If the holes are stretched, use a backing plate or step up one bolt size so the hardware clamps solid.
- Check for rust, rot, or tears in the door skin around the mounting plate. A latch bolted to damaged skin will pull through again.
- Make sure the cam still lines up with the keeper on the trailer body so the door pulls tight and seals when latched.

![Trailer door latch mounting plate area on the rear door](photos/trailer-door-latch-mounting-plate.jpeg)`,
};

// Idempotent: upserts the trailer door latch standard article and its chunks
// for the O'Bryan org. Runs on every boot but only writes when the content
// differs, so the article id stays stable (citations reference it).
export async function maybeApplyTrailerDoorLatchStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied trailer door latch standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyTrailerDoorLatchStandard failed");
  }
}
