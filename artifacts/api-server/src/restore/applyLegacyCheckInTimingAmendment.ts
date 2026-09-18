import { and, eq, inArray, or } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  playbooksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";
const ARTICLE_TITLE = "Technician Master Operational Playbook";
const PLAYBOOK_TITLE = "Service Advisor: Rules of Engagement & Workflow";

const LEGACY_REPLACEMENTS = [
  [
    "Waiters: initial action within 15 minutes. Drop-offs: evaluation started within 60 minutes.",
    "Waiters: hand the clipboard and keys directly to the assigned technician and tell them Show and Sell is needed within 10-15 minutes. Drop-offs: take the items to Dispatch, notify the shop of the new ticket, and require an ANSWER within 60 minutes.",
  ],
  [
    "Complete and process inspections or critical diagnostics **immediately** to hit the front-counter's **15-minute window**.",
    "Hand the clipboard and keys **directly to the assigned technician** and tell them **Show and Sell is needed within 10-15 minutes**.",
  ],
  [
    "Evaluations, inspections, or pressure tests must be actively underway within **60 minutes** of assignment.",
    "Take the items to **Dispatch**, notify the shop of the new ticket, and require an **ANSWER within 60 minutes**.",
  ],
  [
    "Establish critical diagnostic paths for waiters within 15 minutes",
    "For waiters, receive the clipboard and keys directly as the assigned technician and be told Show and Sell is needed within 10-15 minutes",
  ],
  [
    "start drop-off DOT safety checks within 60 minutes",
    "take drop-off items to Dispatch, notify the shop of the new ticket, and require an ANSWER within 60 minutes",
  ],
] as const;

/**
 * Replaces only the legacy check-in clauses verified in the saved operational
 * playbook. In particular, generic 15-minute and 60-minute text is not changed.
 */
export function amendLegacyCheckInTiming(text: string): string {
  return LEGACY_REPLACEMENTS.reduce(
    (amended, [legacy, replacement]) =>
      amended.split(legacy).join(replacement),
    text,
  );
}

export function amendLegacyCheckInSteps(steps: string[]): string[] {
  return steps.map(amendLegacyCheckInTiming);
}

export type LegacyCheckInTimingAmendmentResult = {
  articlesUpdated: number;
  chunksUpdated: number;
  playbooksUpdated: number;
};

/**
 * Applies the amendment to one explicitly selected organization. Rows are
 * locked before their content is read and transformed so an owner's concurrent
 * edit cannot be overwritten. Only changed text columns and updatedAt are
 * written; IDs, headings, ordering, ownership, and scope metadata stay intact.
 */
export async function applyLegacyCheckInTimingAmendmentForOrganization(
  organizationId: number,
): Promise<LegacyCheckInTimingAmendmentResult> {
  return db.transaction(async (tx) => {
    const playbooks = await tx
      .select()
      .from(playbooksTable)
      .where(
        and(
          eq(playbooksTable.organizationId, organizationId),
          eq(playbooksTable.title, PLAYBOOK_TITLE),
        ),
      )
      .for("update");

    const linkedArticleIds = playbooks
      .map((playbook) => playbook.knowledgeArticleId)
      .filter((id): id is number => id !== null);
    const articleIdentity =
      linkedArticleIds.length > 0
        ? or(
            eq(knowledgeArticlesTable.title, ARTICLE_TITLE),
            inArray(knowledgeArticlesTable.id, linkedArticleIds),
          )
        : eq(knowledgeArticlesTable.title, ARTICLE_TITLE);
    const articles = await tx
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, organizationId),
          articleIdentity,
        ),
      )
      .for("update");

    let articlesUpdated = 0;
    for (const article of articles) {
      const body = amendLegacyCheckInTiming(article.body);
      if (body === article.body) continue;
      await tx
        .update(knowledgeArticlesTable)
        .set({ body, updatedAt: new Date() })
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, organizationId),
            eq(knowledgeArticlesTable.id, article.id),
          ),
        );
      articlesUpdated += 1;
    }

    let chunksUpdated = 0;
    const articleIds = articles.map((article) => article.id);
    if (articleIds.length > 0) {
      const chunks = await tx
        .select()
        .from(knowledgeChunksTable)
        .where(
          and(
            eq(knowledgeChunksTable.organizationId, organizationId),
            inArray(knowledgeChunksTable.articleId, articleIds),
          ),
        )
        .for("update");

      for (const chunk of chunks) {
        const content = amendLegacyCheckInTiming(chunk.content);
        if (content === chunk.content) continue;
        await tx
          .update(knowledgeChunksTable)
          .set({ content })
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, organizationId),
              eq(knowledgeChunksTable.id, chunk.id),
            ),
          );
        chunksUpdated += 1;
      }
    }

    let playbooksUpdated = 0;
    for (const playbook of playbooks) {
      const steps = amendLegacyCheckInSteps(playbook.steps);
      if (JSON.stringify(steps) === JSON.stringify(playbook.steps)) continue;
      await tx
        .update(playbooksTable)
        .set({ steps, updatedAt: new Date() })
        .where(
          and(
            eq(playbooksTable.organizationId, organizationId),
            eq(playbooksTable.id, playbook.id),
          ),
        );
      playbooksUpdated += 1;
    }

    return { articlesUpdated, chunksUpdated, playbooksUpdated };
  });
}

/**
 * Content-aware boot updater for only the exact O'Bryan organization domain.
 * Missing articles, chunks, playbooks, or already-amended content safely no-op.
 */
export async function maybeApplyLegacyCheckInTimingAmendment(): Promise<void> {
  if (!process.env.DATABASE_URL) return;

  try {
    const [org] = await db
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;

    const result =
      await applyLegacyCheckInTimingAmendmentForOrganization(org.id);
    if (
      result.articlesUpdated > 0 ||
      result.chunksUpdated > 0 ||
      result.playbooksUpdated > 0
    ) {
      logger.info(
        { orgId: org.id, ...result },
        "Applied legacy check-in timing amendment",
      );
    }
  } catch (err) {
    logger.error(
      { err },
      "maybeApplyLegacyCheckInTimingAmendment failed",
    );
  }
}