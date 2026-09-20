import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// Answers a common question: "What is our mailing address?" Kept as a boot
// updater (not a schema change) so it reaches the live O'Bryan org on the next
// deploy without a migration.
const ARTICLE = {
  title: "Our Mailing Address",
  source: "Standard",
  category: "Company Info",
  groupKey: null as string | null,
  summary:
    "If someone asks for our mailing address, it is 101 W 29th, Box G110, Pittsburg, KS 66762.",
  body: `If someone asks for our mailing address, give them this:

101 W 29th
Box G110
Pittsburg, KS 66762

Use this address for any mail or correspondence sent to us.`,
};

// Idempotent: upserts the mailing-address standard article and its chunks for
// the O'Bryan org. Runs on every boot but only writes when the content differs,
// so the article id stays stable (citations reference it). The seed restore
// skips an already-populated production org, so this is how the live workspace
// gets the doc.
export async function maybeApplyMailingAddressStandard(): Promise<void> {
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

    if (existing) return;

    await db.transaction(async (tx) => {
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
      const articleId = created.id;

      const chunks = chunkBody(ARTICLE.body);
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

    logger.info({ orgId }, "Applied mailing-address standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyMailingAddressStandard failed");
  }
}
