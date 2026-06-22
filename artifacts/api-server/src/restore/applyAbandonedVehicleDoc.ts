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

// The exact start-to-finish process is taken from page 2 (the back) of the Kansas
// Mechanic's Lien Sale Affidavit (form TR-96M). The download links point at the PDFs
// served statically from the web app's public/forms directory (base-path-aware in the
// UI). Storing the links in the body keeps everything in one citable article and avoids
// a schema migration that drizzle-kit push would not carry to production on publish.
const ARTICLE = {
  title: "Abandoned Vehicle & Mechanic's Lien Sale — Full Process",
  source: "Standard",
  category: "Legal",
  groupKey: null as string | null,
  summary:
    "The exact start-to-finish Kansas mechanic's lien sale process for an abandoned or unpaid vehicle, with the TR-96M, TR-105, and TR/DL-302 forms to download.",
  body: `When a customer abandons a vehicle at the shop or refuses to pay for completed repairs, we recover our money through a Kansas mechanic's lien sale. Work the steps in order and attach every required document before you sign the Mechanic's Lien Sale Affidavit (TR-96M). This process is the one printed on page 2 (the back) of that form.

## Step 1 — Get the vehicle picked up first
1. After the vehicle has sat about 1 week, notify the customer in writing that it must be picked up within 3 days or a storage fee of $35 per day begins.
2. If you are charging a storage fee and fees have accumulated for 30 days, you must send a CERTIFIED-mail notice to the owner and any lienholder of record. If that notice is not mailed before the 31st day, no storage fee beyond the first 30 days may be added until it is mailed (KSA 58-247).

## Step 2 — Verify the owner and any lienholder
- Submit a Request for Access to Vehicle Records (form TR/DL-302) to the Kansas Department of Revenue, Title and Registration Bureau, Topeka, KS 66626-0001, or to the county treasurer's office. Verifications obtained from www.Kansas.gov are also accepted.
- If you are charging storage, request this verification at least 10 days before the 30th day so you can meet the 30-day notice rule.
- Keep the verification (including a "No Record" verification) — it must be attached to the affidavit.

## Step 3 — Send the 15-day public-auction notice
- By registered mail, send written notice to the last registered owner and every lienholder stating the vehicle will be sold at public auction (include the date, time, and place) unless the amount owed is paid within 15 days of mailing. The names and addresses must match the verification. Keep the registered/certified mail receipt as proof (KSA 58-211, 58-247).

## Step 4 — Publish and post the sale notice
- Newspaper notice (KSA 58-211, 58-212): the ad must list the year, make, complete VIN, and the date, time, and place of sale. If the owner is NOT known, run it once a week for 3 consecutive weeks in the county where the sale will be held. If the owner IS known, it only needs to run once before the auction. Keep the clipping and the invoice that shows all 3 weeks when the owner is unknown.
- Posted notice (KSA 58-211): post written handbills in 5 public places in the city or township, with one in a conspicuous spot at the shop. Each handbill must list the year, make, complete VIN, the date, time, and place of sale, and the required bailee statement.

## Step 5 — Build the itemized statement
- Attach an itemized statement of all charges (parts, labor, and storage). If the owner signed a work order or estimate, attach a copy of it.

## Step 6 — Pick one disposal condition on the TR-96M
Mark ONE condition on the affidavit and attach the matching documents:
- A — Owner Known, value over $100: sell at public auction. Attach the mail receipt, the verification, the newspaper notice, and the itemized statement.
- B — Owner Not Known, value over $100: sell at public auction. Attach the verification, the newspaper notice, and the itemized statement.
- C — Owner Not Known, value $100 or less: sell at public auction. Attach the verification, the posted (handbill) notice, and the itemized statement.
- D — Owner Known, the mechanic keeps the vehicle (no auction): allowed UNLESS the owner or lienholder objects within 15 days of the mailing. If they object, you must dispose of the vehicle under Condition A. Attach the mail receipt and the itemized statement.

## Step 7 — Sell at auction and finish the title
- All A, B, and C dispositions must be sold at PUBLIC AUCTION for cash (KSA 58-212).
- A Motor Vehicle Examination (form MVE-1) from the Kansas Highway Patrol is required before applying for title (minimum $20 fee).
- If the owner is absent, deposit the sale proceeds (after charges and the publication/sale costs) with the county treasurer and keep the receipt (KSA 58-213).
- The purchaser must apply for title and registration within 60 days of the purchase date shown on the affidavit, submitting the affidavit and every attached document to the county treasurer's motor-vehicle office (KSA 8-135). If "D" is marked, or the vehicle does not sell, the claimant applies for the title in the business name.

## Compliance warning
Falsifying any required document is a Severity Level 8 nonperson felony (KSA 21-3711, 21-3710). Audit every line for accuracy before signing.

## Forms (download and complete)
- [TR-96M — Mechanic's Lien Sale Affidavit](forms/tr96m-mechanics-lien-sale-affidavit.pdf) — the full step-by-step process is printed on page 2 (the back of the form).
- [TR-105 — Abandoned Vehicle Affidavit and Certificate of Compliance](forms/tr105-abandoned-vehicle-affidavit.pdf)
- [TR/DL-302 — Request for Access to Vehicle Records](forms/trdl302-request-for-vehicle-records.pdf)`,
};

// Idempotent: upserts the abandoned-vehicle lien-sale article and its chunks for the
// O'Bryan org. Runs on every boot but only writes when the content differs, so the
// article id stays stable (citations reference it). The seed restore skips an
// already-populated production org, so this is how the live workspace gets the doc.
export async function maybeApplyAbandonedVehicleDoc(): Promise<void> {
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

    logger.info({ orgId }, "Applied abandoned-vehicle lien-sale document");
  } catch (err) {
    logger.error({ err }, "maybeApplyAbandonedVehicleDoc failed");
  }
}
