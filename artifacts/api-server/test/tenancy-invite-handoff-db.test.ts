import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import express from "express";
import { and, eq } from "drizzle-orm";

test(
  "the first authenticated request preserves invited role and team group",
  { timeout: 30_000 },
  async (t) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
      t.skip("DATABASE_URL for the development database is required");
      return;
    }

    const previousFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/cancel")) {
        return new Response(JSON.stringify({ status: "cancelled" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if ((init?.method ?? "GET") === "POST" && url.endsWith("/emails")) {
        return new Response(
          JSON.stringify({ id: "synthetic-invite-handoff" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const {
      db,
      pool,
      invitationsTable,
      membershipsTable,
      organizationsTable,
      usersTable,
    } = await import("@workspace/db");

    try {
      await db
        .select({ id: organizationsTable.id })
        .from(organizationsTable)
        .limit(1);
    } catch {
      globalThis.fetch = previousFetch;
      t.skip("development database is unavailable");
      return;
    }

    const { requireAuthAndOrg } = await import("../src/middlewares/tenancy.ts");
    const marker = `invite-handoff-${Date.now()}-${Math.random()}`;
    const organizationIds: number[] = [];
    const userIds: number[] = [];

    const app = express();
    let clerkUserId = "";
    app.use((req, _res, next) => {
      Object.assign(req, {
        auth: Object.assign(
          () => ({ userId: clerkUserId, tokenType: "session_token" }),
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

    try {
      for (const [index, groupKey] of ["management", null].entries()) {
        const email = `${marker}-${index}@example.test`;
        clerkUserId = `${marker}-clerk-${index}`;

        const [organization] = await db
          .insert(organizationsTable)
          .values({
            name: `${marker}-org-${index}`,
            accessStatus: "free_domain",
          })
          .returning();
        organizationIds.push(organization!.id);

        const [user] = await db
          .insert(usersTable)
          .values({
            clerkUserId,
            email,
            name: `Invite Handoff ${index}`,
          })
          .returning();
        userIds.push(user!.id);

        const [invitation] = await db
          .insert(invitationsTable)
          .values({
            organizationId: organization!.id,
            email,
            role: "member",
            groupKey,
            status: "pending",
          })
          .returning();

        const response = await previousFetch(`http://127.0.0.1:${port}/whoami`);
        assert.equal(response.status, 200);
        const context = (await response.json()) as {
          organizationId: number;
          role: string;
          groupKey: string | null;
        };
        assert.equal(context.organizationId, organization!.id);
        assert.equal(context.role, "member");
        assert.equal(context.groupKey, groupKey);

        const [membership] = await db
          .select()
          .from(membershipsTable)
          .where(
            and(
              eq(membershipsTable.organizationId, organization!.id),
              eq(membershipsTable.userId, user!.id),
            ),
          );
        assert.equal(membership?.role, "member");
        assert.equal(membership?.groupKey, groupKey);

        const [acceptedInvitation] = await db
          .select()
          .from(invitationsTable)
          .where(eq(invitationsTable.id, invitation!.id));
        assert.equal(acceptedInvitation?.status, "accepted");
      }

      const expiredEmail = `${marker}-expired@example.test`;
      clerkUserId = `${marker}-clerk-expired`;
      const [invitedOrganization] = await db
        .insert(organizationsTable)
        .values({
          name: `${marker}-expired-org`,
          accessStatus: "free_domain",
        })
        .returning();
      organizationIds.push(invitedOrganization!.id);
      const [expiredUser] = await db
        .insert(usersTable)
        .values({
          clerkUserId,
          email: expiredEmail,
          name: "Expired Invite",
        })
        .returning();
      userIds.push(expiredUser!.id);
      const [expiredInvitation] = await db
        .insert(invitationsTable)
        .values({
          organizationId: invitedOrganization!.id,
          email: expiredEmail,
          role: "member",
          status: "pending",
          expiresAt: new Date(Date.now() - 60_000),
        })
        .returning();

      const expiredResponse = await previousFetch(
        `http://127.0.0.1:${port}/whoami`,
      );
      assert.equal(expiredResponse.status, 200);
      const expiredContext = (await expiredResponse.json()) as {
        organizationId: number;
        role: string;
      };
      assert.notEqual(expiredContext.organizationId, invitedOrganization!.id);
      assert.equal(expiredContext.role, "owner");
      organizationIds.push(expiredContext.organizationId);

      const [membershipFromExpiredInvite] = await db
        .select()
        .from(membershipsTable)
        .where(
          and(
            eq(membershipsTable.organizationId, invitedOrganization!.id),
            eq(membershipsTable.userId, expiredUser!.id),
          ),
        );
      assert.equal(membershipFromExpiredInvite, undefined);
      const [stillExpiredInvitation] = await db
        .select()
        .from(invitationsTable)
        .where(eq(invitationsTable.id, expiredInvitation!.id));
      assert.equal(stillExpiredInvitation?.status, "pending");
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      for (const organizationId of organizationIds) {
        await db
          .delete(organizationsTable)
          .where(eq(organizationsTable.id, organizationId));
      }
      for (const userId of userIds) {
        await db.delete(usersTable).where(eq(usersTable.id, userId));
      }
      globalThis.fetch = previousFetch;
      await pool.end();
    }
  },
);
