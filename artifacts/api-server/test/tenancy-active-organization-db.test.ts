import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import express from "express";
import { eq } from "drizzle-orm";

test(
  "active organization selection is deterministic and membership-scoped",
  { timeout: 30_000 },
  async (t) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
      t.skip("DATABASE_URL for the development database is required");
      return;
    }

    const {
      db,
      pool,
      membershipsTable,
      organizationsTable,
      usersTable,
    } = await import("@workspace/db");
    try {
      await db.select({ id: organizationsTable.id }).from(organizationsTable).limit(1);
    } catch {
      t.skip("development database is unavailable");
      return;
    }

    const { requireAuthAndOrg } =
      await import("../src/middlewares/tenancy.ts");
    const marker = `active-org-${Date.now()}-${Math.random()}`;
    const [firstOrg, secondOrg, foreignOrg] = await db
      .insert(organizationsTable)
      .values([
        { name: `${marker}-first`, accessStatus: "free_domain" },
        { name: `${marker}-second`, accessStatus: "free_domain" },
        { name: `${marker}-foreign`, accessStatus: "free_domain" },
      ])
      .returning();
    const [user] = await db
      .insert(usersTable)
      .values({
        clerkUserId: marker,
        email: `${marker}@example.test`,
        name: "Multi Company User",
      })
      .returning();
    await db.insert(membershipsTable).values([
      {
        userId: user!.id,
        organizationId: secondOrg!.id,
        role: "member",
        groupKey: "sales",
      },
      {
        userId: user!.id,
        organizationId: firstOrg!.id,
        role: "owner",
        groupKey: null,
      },
    ]);

    const app = express();
    app.use((req, _res, next) => {
      Object.assign(req, {
        auth: Object.assign(
          () => ({ userId: marker, tokenType: "session_token" }),
          { [Symbol.for("@clerk/express.auth")]: true },
        ),
      });
      next();
    });
    app.use(requireAuthAndOrg);
    app.get("/whoami", (req, res) => res.json(req.orgContext));
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const { port } = server.address() as AddressInfo;
    const request = (organizationId?: number) =>
      fetch(`http://127.0.0.1:${port}/whoami`, {
        headers: organizationId
          ? { "x-organization-id": String(organizationId) }
          : undefined,
      });

    try {
      const defaultResponse = await request();
      assert.equal(defaultResponse.status, 200);
      assert.equal(
        ((await defaultResponse.json()) as { organizationId: number }).organizationId,
        Math.min(firstOrg!.id, secondOrg!.id),
      );

      const selectedResponse = await request(secondOrg!.id);
      assert.equal(selectedResponse.status, 200);
      const selected = (await selectedResponse.json()) as {
        organizationId: number;
        role: string;
        groupKey: string | null;
      };
      assert.equal(selected.organizationId, secondOrg!.id);
      assert.equal(selected.role, "member");
      assert.equal(selected.groupKey, "sales");

      assert.equal((await request(foreignOrg!.id)).status, 403);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      await db.delete(organizationsTable).where(eq(organizationsTable.id, firstOrg!.id));
      await db.delete(organizationsTable).where(eq(organizationsTable.id, secondOrg!.id));
      await db.delete(organizationsTable).where(eq(organizationsTable.id, foreignOrg!.id));
      await db.delete(usersTable).where(eq(usersTable.id, user!.id));
      await pool.end();
    }
  },
);