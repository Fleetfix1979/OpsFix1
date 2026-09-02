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
  title: "How to Complete an MVR Check",
  source: "MVR Disclosure and Authorization",
  category: "Human Resources",
  groupKey: "management",
  summary:
    "Managers must give the applicant or employee the standalone MVR disclosure and authorization, have them complete and sign it, and obtain authorization before requesting a driving record for employment or vehicle-driving eligibility.",
  body: `Use this process when a manager needs to run a Motor Vehicle Record (MVR), driving-record, or driver's-license check on an applicant or employee.

## Download the form
[Download the Motor Vehicle Record (MVR) Disclosure and Authorization](forms/MVR-Disclosure-and-Authorization.docx).

## What the MVR may be used for
Lenexa Automotive Management LLC, including WetCreek Diesel and O'Bryan Automotive Repair 2 LLC, may obtain an MVR and driving-history report for employment purposes. This includes:
- Evaluating an application for employment.
- Determining eligibility to drive company or customer vehicles.
- Determining eligibility to operate a personal vehicle on behalf of the company.
- Checks before employment and periodic checks during employment, as permitted by law.

## How to complete an MVR check
1. Give the applicant or employee the MVR disclosure and authorization as a standalone document, separate from the general job application.
2. Let the person read the disclosure and authorization before signing.
3. Have them enter their full legal name, date of birth, driver's-license number, license state, and expiration date.
4. Have the applicant or employee sign and date the form. Do not request the MVR until the authorization is completed and signed.
5. Check that every required field is readable and complete before sending the request to the company's designated background-check agency or representative.
6. Go to the [Kansas.gov MVR Limited Search](https://www.kansas.gov/ssrv-mvr-ltd/search/records?execution=e1s1) to request a Kansas driving record.
7. Complete the requester's contact and organization information, then select the eligibility code that truthfully matches the request. When relying on the employee's signed written consent, the Kansas site lists **B — written consent from the individual**. For an employer requesting information about a commercial driver's license holder, review the site's **K** eligibility option and use it only when it accurately applies.
8. Keep the signed authorization and completed MVR secure. They contain sensitive identity and driving-record information and should only be handled by authorized management or Human Resources personnel.

## What the signature authorizes
The signed form authorizes Lenexa Automotive Management LLC, WetCreek Diesel, O'Bryan Automotive Repair 2 LLC, and their designated background-check agencies or representatives to request, obtain, and review the person's MVR from a state driver-licensing agency.

The authorization remains valid throughout employment to the extent permitted by state and federal law unless the employee revokes it in writing to management or Human Resources. A photocopy or electronic copy is considered as valid as the original.

## Important compliance note
The form states that federal Fair Credit Reporting Act (FCRA) rules require the MVR disclosure to be provided as a standalone document, separate from a general job application. Use the approved form and do not combine its disclosure with unrelated application language.`,
};

export async function maybeApplyMvrCheckStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied MVR check standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyMvrCheckStandard failed");
  }
}