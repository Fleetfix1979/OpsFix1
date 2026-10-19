import {
  db, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable,
  playbooksTable, rolesTable, memosTable, meetingsTable,
} from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { ingestArticle } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import {
  correctMorningSchedule, MORNING_SCHEDULE_ARTICLE, MORNING_SCHEDULE_TITLE,
} from "./morningSchedule";

/**
 * Explicit audit-authorized one-time correction, not seed reconciliation.
 * The standard is inserted last, atomically, as the completion marker.
 * Later manager edits are never reapplied or reset on restart.
 */
export async function applyMorningScheduleForOrganization(organizationId: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${organizationId}, hashtext(${MORNING_SCHEDULE_TITLE}))`);
    const [installed] = await tx.select({ id: knowledgeArticlesTable.id }).from(knowledgeArticlesTable)
      .where(and(eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.title, MORNING_SCHEDULE_TITLE))).limit(1);
    if (installed) return false;
    const articles = await tx.select().from(knowledgeArticlesTable)
      .where(eq(knowledgeArticlesTable.organizationId, organizationId)).for("update");
    for (const article of articles) {
      const body = correctMorningSchedule(article.body, article.title);
      const summary = correctMorningSchedule(article.summary, article.title);
      if (body !== article.body || summary !== article.summary) {
        await tx.update(knowledgeArticlesTable).set({ body, summary, updatedAt: new Date() })
          .where(and(eq(knowledgeArticlesTable.organizationId, organizationId), eq(knowledgeArticlesTable.id, article.id)));
      }
    }
    const articleTitles = new Map(articles.map((article) => [article.id, article.title]));
    const chunks = await tx.select().from(knowledgeChunksTable)
      .where(eq(knowledgeChunksTable.organizationId, organizationId)).for("update");
    for (const chunk of chunks) {
      const content = correctMorningSchedule(chunk.content, articleTitles.get(chunk.articleId));
      if (content !== chunk.content) {
        await tx.update(knowledgeChunksTable).set({ content })
          .where(and(eq(knowledgeChunksTable.organizationId, organizationId), eq(knowledgeChunksTable.id, chunk.id)));
      }
    }
    const playbooks = await tx.select().from(playbooksTable)
      .where(eq(playbooksTable.organizationId, organizationId)).for("update");
    for (const playbook of playbooks) {
      const description = correctMorningSchedule(playbook.description, playbook.title);
      const steps = playbook.steps.map((step) => correctMorningSchedule(step, playbook.title));
      if (description !== playbook.description || steps.some((step, i) => step !== playbook.steps[i])) {
        await tx.update(playbooksTable).set({ description, steps, updatedAt: new Date() })
          .where(and(eq(playbooksTable.organizationId, organizationId), eq(playbooksTable.id, playbook.id)));
      }
    }
    const roles = await tx.select().from(rolesTable).where(eq(rolesTable.organizationId, organizationId)).for("update");
    for (const role of roles) {
      const responsibilities = correctMorningSchedule(role.responsibilities);
      if (responsibilities !== role.responsibilities) {
        await tx.update(rolesTable).set({ responsibilities })
          .where(and(eq(rolesTable.organizationId, organizationId), eq(rolesTable.id, role.id)));
      }
    }
    const memos = await tx.select().from(memosTable).where(eq(memosTable.organizationId, organizationId)).for("update");
    for (const memo of memos) {
      const body = correctMorningSchedule(memo.body);
      if (body !== memo.body) {
        await tx.update(memosTable).set({ body })
          .where(and(eq(memosTable.organizationId, organizationId), eq(memosTable.id, memo.id)));
      }
    }
    const meetings = await tx.select().from(meetingsTable).where(eq(meetingsTable.organizationId, organizationId)).for("update");
    for (const meeting of meetings) {
      const agenda = correctMorningSchedule(meeting.agenda);
      if (agenda !== meeting.agenda) {
        await tx.update(meetingsTable).set({ agenda })
          .where(and(eq(meetingsTable.organizationId, organizationId), eq(meetingsTable.id, meeting.id)));
      }
    }
    await ingestArticle(tx, organizationId, MORNING_SCHEDULE_ARTICLE);
    return true;
  });
}

export async function maybeApplyMorningSchedule(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const organizations = await db.select({ id: organizationsTable.id }).from(organizationsTable)
      .where(eq(organizationsTable.domain, "obryanautorepair.com"));
    if (organizations.length !== 1) {
      logger.warn({ matches: organizations.length }, "Morning schedule correction skipped: expected one company");
      return;
    }
    if (await applyMorningScheduleForOrganization(organizations[0]!.id)) {
      logger.info("Confirmed opening and morning meeting schedule applied");
    }
  } catch (err) {
    logger.error({ err }, "Morning schedule correction failed");
  }
}
