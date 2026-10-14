import {
  db, organizationsTable, companyTable, valuesTable,
  knowledgeArticlesTable, knowledgeChunksTable,
} from "@workspace/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { ingestArticle, updateArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import {
  MISSION_VALUES_ARTICLE, MISSION_VISION_FAQ_BODY, OBRYAN_CORE_VALUES,
  OBRYAN_MISSION, OBRYAN_VISION, updateHandbookMissionVision, updateOfficialMissionAnswer,
} from "./missionVisionValues";

/**
 * Explicit owner-authorized, one-time content replacement, not a recurring
 * seed reconciler. The new standard is committed last in the same transaction
 * and guards subsequent starts so later manager edits are never reset.
 */
export async function applyMissionVisionValuesForOrganization(organizationId: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${organizationId}, hashtext(${MISSION_VALUES_ARTICLE.title}))`);
    const [installed] = await tx.select({ id: knowledgeArticlesTable.id })
      .from(knowledgeArticlesTable)
      .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.title, MISSION_VALUES_ARTICLE.title))).limit(1);
    if (installed) return false;

    const profiles = await tx.update(companyTable)
      .set({ mission: OBRYAN_MISSION, vision: OBRYAN_VISION })
      .where(eq(companyTable.organizationId, organizationId))
      .returning({ id: companyTable.id });
    if (profiles.length === 0) {
      await tx.insert(companyTable).values({
        organizationId, name: "O'Bryan Auto Repair",
        mission: OBRYAN_MISSION, vision: OBRYAN_VISION,
      });
    }

    // Reuse IDs where possible; preserve display order without touching other orgs.
    const existingValues = await tx.select().from(valuesTable)
      .where(eq(valuesTable.organizationId, organizationId))
      .orderBy(asc(valuesTable.id)).for("update");
    for (const [i, value] of OBRYAN_CORE_VALUES.entries()) {
      if (existingValues[i]) {
        await tx.update(valuesTable).set(value).where(and(
          eq(valuesTable.organizationId, organizationId), eq(valuesTable.id, existingValues[i].id),
        ));
      } else {
        await tx.insert(valuesTable).values({ ...value, organizationId });
      }
    }
    for (const extra of existingValues.slice(OBRYAN_CORE_VALUES.length)) {
      await tx.delete(valuesTable).where(and(
        eq(valuesTable.organizationId, organizationId), eq(valuesTable.id, extra.id),
      ));
    }

    const articles = await tx.select().from(knowledgeArticlesTable)
      .where(eq(knowledgeArticlesTable.organizationId, organizationId)).for("update");
    for (const article of articles) {
      if (article.title === "O'Bryan Auto Repair - Mission and Vision") {
        await updateArticle(tx, organizationId, article.id, {
          body: MISSION_VISION_FAQ_BODY,
          summary: `Mission: ${OBRYAN_MISSION} Vision: ${OBRYAN_VISION}`,
        });
      }
      if (article.title === "Employee Handbook: Introduction") {
        const body = updateHandbookMissionVision(article.body);
        if (body !== article.body) {
          await tx.update(knowledgeArticlesTable).set({ body, updatedAt: new Date() })
            .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
              eq(knowledgeArticlesTable.id, article.id)));
        }
        // Retain every unrelated handbook chunk, its ID, heading and ordering.
        for (const [heading, content] of [
          ["Mission Statement", OBRYAN_MISSION], ["Vision Statement", OBRYAN_VISION],
        ]) {
          await tx.update(knowledgeChunksTable).set({ content }).where(and(
            eq(knowledgeChunksTable.organizationId, organizationId),
            eq(knowledgeChunksTable.articleId, article.id),
            eq(knowledgeChunksTable.heading, heading),
          ));
        }
      }
      if (article.title === "O'Bryan Repair Solutions — General Company Information & Footprint") {
        const body = updateOfficialMissionAnswer(article.body);
        if (body !== article.body) {
          await tx.update(knowledgeArticlesTable).set({ body, updatedAt: new Date() })
            .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
              eq(knowledgeArticlesTable.id, article.id)));
          await tx.update(knowledgeChunksTable).set({ content: OBRYAN_MISSION }).where(and(
            eq(knowledgeChunksTable.organizationId, organizationId),
            eq(knowledgeChunksTable.articleId, article.id),
            eq(knowledgeChunksTable.heading, "What is our official company mission statement?"),
          ));
        }
      }
    }

    await ingestArticle(tx, organizationId, MISSION_VALUES_ARTICLE, [
      { heading: "Our Mission and Vision", content: `O'Bryan Auto Repair\n\nMission: ${OBRYAN_MISSION}\n\nVision: ${OBRYAN_VISION}` },
      ...OBRYAN_CORE_VALUES.map((value, i) => ({
        heading: `The O'BRYANS Way — ${"OBRYANS"[i]} — ${value.title}`,
        content: `O'Bryan Auto Repair core value: ${value.title}\n\n${value.description}`,
      })),
    ]);
    return true;
  });
}

export async function maybeApplyMissionVisionValues(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db.select({ id: organizationsTable.id }).from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com")).limit(1);
    if (!org) return;
    if (await applyMissionVisionValuesForOrganization(org.id)) {
      logger.info({ organizationId: org.id }, "Owner-approved mission, vision and seven core values applied");
    }
  } catch (err) {
    logger.error({ err }, "Mission, vision and core values update failed");
  }
}
