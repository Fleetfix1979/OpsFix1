import { and, eq, sql } from "drizzle-orm";
import {
  db,
  knowledgeArticlesTable,
  organizationsTable,
  playbooksTable,
} from "@workspace/db";
import { ingestPlaybook } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { UPDATED_CHECK_IN_OUT_WORKFLOWS } from "./updatedCheckInOutWorkflows";

const ORG_DOMAIN = "obryanautorepair.com";

export type UpdatedWorkflowSeedResult = {
  organizationId: number;
  created: number;
  skipped: number;
};

export async function applyUpdatedCheckInOutWorkflowsForOrganization(
  organizationId: number,
): Promise<UpdatedWorkflowSeedResult> {
  let created = 0;
  let skipped = 0;

  for (const workflow of UPDATED_CHECK_IN_OUT_WORKFLOWS) {
    const didCreate = await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(${organizationId}, hashtext(${"workflow-playbook:" + workflow.title}))`,
      );

      const [existingPlaybook] = await tx
        .select({ id: playbooksTable.id })
        .from(playbooksTable)
        .where(
          and(
            eq(playbooksTable.organizationId, organizationId),
            eq(playbooksTable.title, workflow.title),
          ),
        )
        .limit(1);
      if (existingPlaybook) return false;

      const [existingArticle] = await tx
        .select({ id: knowledgeArticlesTable.id })
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, organizationId),
            eq(knowledgeArticlesTable.title, workflow.title),
          ),
        )
        .limit(1);

      const knowledgeArticleId =
        existingArticle?.id ??
        (await ingestPlaybook(tx, organizationId, {
          title: workflow.title,
          category: workflow.category,
          description: workflow.description,
          steps: workflow.steps,
          groupKey: null,
        }));

      await tx.insert(playbooksTable).values({
        organizationId,
        title: workflow.title,
        category: workflow.category,
        description: workflow.description,
        steps: workflow.steps,
        owner: workflow.owner,
        groupKey: null,
        knowledgeArticleId,
      });
      return true;
    });

    if (didCreate) created += 1;
    else skipped += 1;
  }

  return { organizationId, created, skipped };
}

export async function maybeApplyUpdatedCheckInOutWorkflows(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    logger.warn("DATABASE_URL not set; skipping updated workflow playbooks");
    return;
  }

  try {
    const [organization] = await db
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!organization) return;

    const result = await applyUpdatedCheckInOutWorkflowsForOrganization(
      organization.id,
    );
    logger.info(result, "Updated check-in/out workflow playbooks available");
  } catch (error) {
    logger.error(
      { err: error, organizationDomain: ORG_DOMAIN },
      "Failed to apply updated check-in/out workflow playbooks",
    );
  }
}