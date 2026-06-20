import { Router, type IRouter } from "express";
import { db, knowledgeIllustrationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();

// Serves stored objects (AI-generated knowledge-base illustrations).
// Mounted AFTER auth/tenancy: the object must belong to the caller's
// organization, enforced via the knowledge_illustrations record. Opaque paths
// are NOT treated as a security boundary.
router.get("/storage/objects/*splat", async (req, res) => {
  const { organizationId } = getOrg(req);
  const splat = (req.params as Record<string, string | string[]>).splat;
  const wildcard = Array.isArray(splat) ? splat.join("/") : (splat ?? "");
  const objectPath = `/objects/${wildcard}`;

  // Authorization: only stream objects this organization owns.
  const [owned] = await db
    .select({ id: knowledgeIllustrationsTable.id })
    .from(knowledgeIllustrationsTable)
    .where(
      and(
        eq(knowledgeIllustrationsTable.objectPath, objectPath),
        eq(knowledgeIllustrationsTable.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!owned) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  try {
    const file = await objectStorage.getObjectEntityFile(objectPath);
    const [metadata] = await file.getMetadata();
    res.setHeader(
      "Content-Type",
      (metadata.contentType as string) || "image/png",
    );
    // Private: tied to the authenticated user's session, never shared caches.
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    const stream = file.createReadStream();
    stream.on("error", () => {
      if (!res.headersSent) res.status(500).end();
    });
    stream.pipe(res);
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.status(500).json({ error: "Failed to load object" });
  }
});

export default router;
