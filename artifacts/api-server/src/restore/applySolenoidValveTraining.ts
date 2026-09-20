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

const ARTICLE = {
  title: "How a Solenoid-Operated Valve Works — Training Video",
  source: "Training Video",
  category: "Technical",
  groupKey: "technicians",
  summary:
    "A technician training video showing the working principle and internal components of a solenoid-operated fluid-control valve.",
  body: `![Cutaway training model of a solenoid-operated valve](photos/solenoid-operated-valve-training.png)

This training demonstrates the working principle of a solenoid-operated valve using a cutaway model.

## Training video
[Watch the solenoid-operated valve training video on Facebook](https://www.facebook.com/share/v/19bkkEFv7W/?mibextid=wwXIfr).

## Components shown
- Solenoid coil
- Plunger
- Spring
- Valve seat
- Fluid inlet and outlet
- Fluid-flow path

## Search terms
Solenoid valve, solenoid-operated valve, electrical valve, electromagnetic valve, solenoid coil, plunger, valve spring, valve seat, fluid flow, valve inlet, valve outlet, and valve operation.`,
};

export async function maybeApplySolenoidValveTraining(): Promise<void> {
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
          chunks.map((chunk, ordinal) => ({
            organizationId: orgId,
            articleId,
            heading: chunk.heading,
            content: chunk.content,
            ordinal,
          })),
        );
      }
    });

    logger.info({ orgId }, "Applied solenoid valve training");
  } catch (err) {
    logger.error({ err }, "maybeApplySolenoidValveTraining failed");
  }
}