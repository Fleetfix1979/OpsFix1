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

// Answers common staff questions such as "How do I send someone for a UA?" and
// "Where do I go for a drug test?" Includes the CHC/SEK Employer Service
// Authorization form and the fields/services a manager must complete.
const ARTICLE = {
  title: "How to Send an Employee for a UA or Drug Test",
  source: "Standard",
  category: "Human Resources",
  groupKey: null as string | null,
  summary:
    "To send someone for a UA or drug test, management completes and signs the CHC/SEK Employer Service Authorization form, selects the reason and required test, provides billing and results-contact information, and sends the employee to the CHC/SEK walk-in clinic in downtown Pittsburg.",
  body: `UA means urinalysis or urine drug screen. Use this procedure when someone asks how to send an employee for a UA, urine test, or drug test.

## Step 1 — Download the authorization form
[Download the CHC/SEK Employer Service Authorization form](forms/CHC-SEK-Employer-Service-Authorization.docx).

## Step 2 — Complete the employer and employee information
- Enter the employer name.
- Enter the person who should receive the results, then select phone, email, or fax and provide that contact information.
- Enter the employee's name, date of birth, address, city/state/ZIP, and phone number.

## Step 3 — Select the visit reason
Mark the correct reason: pre-employment, random, return to work/fit for duty, annual testing, reasonable suspicion, medical follow-up, other, or a work-related injury/illness/workers' compensation visit.

## Step 4 — Select the test and who pays
Under services billed to the employer, mark the appropriate service. For a standard non-DOT UA, select **Non-DOT Urine Drug Screen, with confirmation send-off if needed**. For a DOT test, select **DOT Urine Drug Screen**. Other available options include breath alcohol testing and collection-only urine drug screening.

If an authorization or tracking number applies to the urine drug screen, enter it on the form. Do not mark services to be billed to the patient unless management specifically directs that.

## Step 5 — Complete billing and sign
- Select **Bill directly to the Employer** and complete the employer billing name, address, phone, fax, and email.
- If it is a workers' compensation case, complete page 2, including injury date, screening selection, insurance and claim information, and attach the job's physical requirements if available.
- The employer representative must sign and date the authorization and print their name.

## Step 6 — Send the employee to CHC/SEK
After management has approved and completed the form, send the employee with the authorization to the CHC/SEK walk-in clinic in downtown Pittsburg. Do not send an employee without management authorization and the completed form.

## Questions about the authorization
CHC/SEK Workplace Health Services:
- Phone: 620-240-8985
- Email: workplacehealth@chcsek.org`,
};

// Idempotent: upserts the drug-test standard article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so
// the article id stays stable (citations reference it). The seed restore skips
// an already-populated production org, so this is how the live workspace gets
// the doc.
export async function maybeApplyDrugTestStandard(): Promise<void> {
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

    logger.info({ orgId }, "Applied drug-test standard");
  } catch (err) {
    logger.error({ err }, "maybeApplyDrugTestStandard failed");
  }
}
