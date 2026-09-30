import { and, eq } from "drizzle-orm";
import {
  db,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  organizationsTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const DOMAIN = "obryanautorepair.com";
const ARTICLE_TITLE = "Company SOP & Operational Guidelines";
const CHUNK_HEADING = "PHONES AND PHONE SYSTEM";
const SECTION_START = "\nPHONES AND PHONE SYSTEM\n";
const SECTION_END = "\n-- 23 of 33 --";

export const PHONE_OUTAGE_INSTRUCTION = `When the shop phones go down, you must call Oktorocket Technical Support:
- Phone: (847) 243-6921
- Email: support@oktorocket.com
- Website: oktorocket.com
- Address: 660 Bakers Bridge Avenue, Franklin, Tennessee, 37067`;

// Only replace the known legacy SOP section. After the contact-only section is
// installed, later manager edits must not be reset on subsequent server boots.
export function replacePhoneOutageSection(body: string): string {
  const start = body.indexOf(SECTION_START);
  const end = body.indexOf(SECTION_END, start + SECTION_START.length);
  if (start < 0 || end < 0 || body.indexOf(SECTION_START, start + 1) !== -1) {
    throw new Error("Phone-system SOP section not found uniquely");
  }
  const current = body.slice(start + SECTION_START.length, end).trim();
  if (current === PHONE_OUTAGE_INSTRUCTION) return body;
  if (!current.includes("Restart the phone modem and the phone system") ||
      !current.includes("call Craw Kan") ||
      !current.includes("Call Dan Ellis") ||
      !current.includes("Sean will also have to check with Oktorocket")) {
    // Another edit has already changed the section. Do not replace it.
    if (current.includes(PHONE_OUTAGE_INSTRUCTION)) return body;
    throw new Error("Phone-system SOP was edited; review before replacing it");
  }
  return (
    body.slice(0, start + SECTION_START.length) +
    PHONE_OUTAGE_INSTRUCTION +
    "\n" +
    body.slice(end)
  );
}

export async function maybeApplyPhoneOutageSupport(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [organization] = await db
      .select({ id: organizationsTable.id })
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, DOMAIN));
    if (!organization) return;

    const updated = await db.transaction(async (tx) => {
      const [article] = await tx
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, organization.id),
            eq(knowledgeArticlesTable.title, ARTICLE_TITLE),
          ),
        )
        .for("update");
      if (!article) throw new Error("Master SOP article not found");

      const chunks = await tx
        .select()
        .from(knowledgeChunksTable)
        .where(
          and(
            eq(knowledgeChunksTable.organizationId, organization.id),
            eq(knowledgeChunksTable.articleId, article.id),
          ),
        )
        .for("update");
      const chunk = chunks.find((candidate) => candidate.heading === CHUNK_HEADING);
      const legacyChunks = chunks.filter(
        (candidate) =>
          candidate.heading.startsWith("a. CrawKan -- ") ||
          candidate.heading.startsWith("a. Call Dan Ellis ---- "),
      );
      if (!chunk) throw new Error("Phone-system SOP search chunk not found");

      const body = replacePhoneOutageSection(article.body);
      if (body === article.body && legacyChunks.length === 0) return false;
      if (body === article.body || legacyChunks.length !== 2 ||
          !chunk.content.includes("Restart the phone modem and the phone system")) {
        throw new Error("Phone-system SOP chunks differ from the expected legacy section");
      }
      if (body !== article.body) {
        await tx
          .update(knowledgeArticlesTable)
          .set({ body, updatedAt: new Date() })
          .where(
            and(
              eq(knowledgeArticlesTable.organizationId, organization.id),
              eq(knowledgeArticlesTable.id, article.id),
            ),
          );
      }
      await tx
        .update(knowledgeChunksTable)
        .set({ content: PHONE_OUTAGE_INSTRUCTION })
        .where(
          and(
            eq(knowledgeChunksTable.organizationId, organization.id),
            eq(knowledgeChunksTable.id, chunk.id),
          ),
        );
      for (const legacyChunk of legacyChunks) {
        await tx
          .delete(knowledgeChunksTable)
          .where(
            and(
              eq(knowledgeChunksTable.organizationId, organization.id),
              eq(knowledgeChunksTable.id, legacyChunk.id),
            ),
          );
      }
      return true;
    });
    if (updated) {
      logger.info(
        { organizationId: organization.id },
        "Phone-system section replaced with Oktorocket-only instruction",
      );
    }
  } catch (err) {
    logger.error({ err }, "Phone-outage support amendment needs review");
  }
}