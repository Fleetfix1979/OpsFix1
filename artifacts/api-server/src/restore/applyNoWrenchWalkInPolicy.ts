import { and, eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { seedArticleByDomain } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { SHOP_FAQ_ARTICLES } from "./shopFaqData";

const DOMAIN = "obryanautorepair.com";

export const NO_WRENCH_POLICY = {
  title: "No-Wrench Walk-In Inspections — Now or Now",
  source: "Standard",
  category: "Customer Check-In",
  groupKey: null,
  summary:
    "Yes, take no-wrench inspections throughout the shop day. Offer a Now or Now arrival; any staff member may perform a no-wrench visual, alignment, or code inspection. Do not gate intake on technician capacity.",
  body: `## Do we take no-wrench inspections all day?

Yes. Our policy is to say, “Yes, I can get you in now or now.” Offer the customer an immediate arrival for a no-wrench inspection throughout the shop day. Do not turn the customer away, delay the inspection, or make the offer conditional on technician capacity.

## Who can perform these inspections?

Any staff member can perform a no-wrench visual inspection, alignment inspection, or code inspection. These entry inspections do not have to wait for an available technician. Assign an available staff member and begin the no-wrench check.

## What happens after the check?

Document the findings and pass along any recommendation for further diagnosis or repair through the normal service workflow. An initial no-wrench inspection is not authorization for wrench work; obtain customer approval before any additional diagnostic or repair work begins.`,
};

// Historical FAQ answers described technicians as the exclusive no-wrench
// inspectors. Only replace a pristine seeded FAQ body + chunk. A manager-edited
// article is left alone for manual review instead of being reset on every boot.
const FAQ_CORRECTIONS = [
  {
    title: "O'Bryan Auto Repair - Sales Roles",
    old:
      'The Technician (The Expert and Producer): The Gatekeeper performs the No-Wrench Analysis (scanning for codes) and the No-Wrench Inspection (visual checks);',
    replacement:
      "Any staff member can perform a no-wrench visual, alignment, or code inspection; these inspections are not gated by technician capacity. The Technician (The Expert and Producer):",
  },
  {
    title: "O'Bryan Auto Repair - Service Roles",
    old:
      'The Gatekeeper: they perform the No-Wrench Analysis (scanning for codes) and the No-Wrench Inspection (visual check), and they don\'t just find what\'s broken, they find everything needed for a complete "Steak Dinner" repair.',
    replacement:
      'Any staff member can perform a no-wrench visual, alignment, or code inspection without waiting for technician capacity. The Technician\'s expert inspection identifies everything needed for a complete "Steak Dinner" repair.',
  },
  {
    title: "O'Bryan Auto Repair - Service Strategy",
    old:
      'The Product: the Technician produces the Free 15-Minute No-Wrench Analysis, which is the most important product they "sell" to the Advisor because it contains the data needed to move to a paid "Steak Dinner" package.',
    replacement:
      'The Product: any staff member can perform the Free 15-Minute No-Wrench Analysis without waiting for technician capacity; document the findings for the Advisor to determine the next step, including any paid "Steak Dinner" package.',
  },
] as const;

export function correctNoWrenchFaqAnswer(title: string, answer: string): string {
  const correction = FAQ_CORRECTIONS.find((item) => item.title === title);
  return correction ? answer.replace(correction.old, correction.replacement) : answer;
}

export async function applyNoWrenchFaqCorrections(
  organizationId: number,
): Promise<number> {
  let corrected = 0;
  for (const { title, old, replacement } of FAQ_CORRECTIONS) {
    const source = SHOP_FAQ_ARTICLES.find((article) => article.title === title);
    if (!source) throw new Error(`Missing FAQ source: ${title}`);
    const pristineOldBody = source.qa
      .map(({ q, a }) => `## ${q}\n\n${a}`)
      .join("\n\n");
    if (!pristineOldBody.includes(old)) {
      throw new Error(`Missing original FAQ text: ${title}`);
    }
    const pristineNewBody = pristineOldBody.replace(old, replacement);
    const didCorrect = await db.transaction(async (tx) => {
      const [article] = await tx
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, organizationId),
            eq(knowledgeArticlesTable.title, title),
          ),
        )
        .for("update");
      if (!article || article.body !== pristineOldBody) return false;
      const [chunk] = await tx
        .select()
        .from(knowledgeChunksTable)
        .where(
          and(
            eq(knowledgeChunksTable.organizationId, organizationId),
            eq(knowledgeChunksTable.articleId, article.id),
          ),
        )
        .for("update");
      const sourceAnswer = source.qa.find(({ a }) => a.includes(old))?.a;
      if (!chunk || !sourceAnswer || chunk.content !== sourceAnswer) {
        return false;
      }
      await tx
        .update(knowledgeArticlesTable)
        .set({ body: pristineNewBody, updatedAt: new Date() })
        .where(eq(knowledgeArticlesTable.id, article.id));
      await tx
        .update(knowledgeChunksTable)
        .set({ content: sourceAnswer.replace(old, replacement) })
        .where(eq(knowledgeChunksTable.id, chunk.id));
      return true;
    });
    if (didCorrect) corrected++;
  }
  return corrected;
}

export async function maybeApplyNoWrenchWalkInPolicy(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [organization] = await db
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, DOMAIN));
    if (!organization) return;
    const seeded = await seedArticleByDomain(DOMAIN, NO_WRENCH_POLICY, {
      chunks: [
        {
          heading: "No-wrench walk-in inspection policy: do we take them all day?",
          content: NO_WRENCH_POLICY.body,
        },
      ],
    });
    const corrected = await applyNoWrenchFaqCorrections(organization.id);
    logger.info(
      { organizationId: organization.id, created: seeded?.created, faqCorrected: corrected },
      "No-wrench walk-in policy available",
    );
  } catch (err) {
    logger.error({ err }, "Failed to apply no-wrench walk-in policy");
  }
}