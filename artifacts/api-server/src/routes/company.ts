import { Router, type IRouter } from "express";
import { db, companyTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { UpdateCompanyProfileBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import { ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();

const objectStorageService = new ObjectStorageService();

// Prefix under which uploaded objects are served (see routes/storage.ts mounted
// under the /api router). A committed logo path looks like
// "/api/storage/objects/<id>"; strip the prefix to get the "/objects/<id>" path
// the storage service understands.
const LOGO_PATH_PREFIX = "/api/storage";

/**
 * When a company logo points at an uploaded object, stamp its ACL so it is
 * owned by this org and publicly readable. This binds ownership at commit time
 * and is what allows the unauthenticated serving route to return it. Non-fatal:
 * a failure here just means the logo will not display, not a request error.
 */
async function publishLogoObject(
  logoUrl: string,
  organizationId: number,
): Promise<void> {
  if (!logoUrl.startsWith(`${LOGO_PATH_PREFIX}/objects/`)) return;
  const objectPath = logoUrl.slice(LOGO_PATH_PREFIX.length);
  await objectStorageService.trySetObjectEntityAclPolicy(objectPath, {
    owner: String(organizationId),
    visibility: "public",
  });
}

async function getOrCreate(organizationId: number) {
  const [existing] = await db
    .select()
    .from(companyTable)
    .where(eq(companyTable.organizationId, organizationId))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(companyTable)
    .values({ name: "Your Company", organizationId })
    .returning();
  return created!;
}

router.get("/company", async (req, res) => {
  const { organizationId } = getOrg(req);
  const row = await getOrCreate(organizationId);
  res.json(row);
});

router.put("/company", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = UpdateCompanyProfileBody.parse(req.body);
  const current = await getOrCreate(organizationId);

  // If the logo points at a freshly uploaded object, mark it owned + public so
  // the unauthenticated serving route will return it. Non-fatal on failure.
  if (typeof body.logoUrl === "string" && body.logoUrl) {
    try {
      await publishLogoObject(body.logoUrl, organizationId);
    } catch (err) {
      req.log.error({ err }, "Failed to publish logo object ACL");
    }
  }

  const [row] = await db
    .update(companyTable)
    .set(body)
    .where(
      and(
        eq(companyTable.id, current.id),
        eq(companyTable.organizationId, organizationId),
      ),
    )
    .returning();
  res.json(row);
});

export default router;
