import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import express, { type Request } from "express";
import { eq, sql } from "drizzle-orm";

test(
  "assistant workflow and knowledge routes enforce organization and group scope",
  { timeout: 30_000 },
  async (t) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
      t.skip("DATABASE_URL for the development database is required");
      return;
    }

    process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ??= "http://127.0.0.1/unused";
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY ??= "test-only";

    const {
      db,
      organizationsTable,
      knowledgeArticlesTable,
      knowledgeChunksTable,
    } = await import("@workspace/db");

    try {
      await db.execute(sql`select 1`);
    } catch {
      t.skip("development database is unavailable");
      return;
    }

    const { SHOP_FAQ_ARTICLES } =
      await import("../src/restore/shopFaqData.ts");
    const workflowFaq = SHOP_FAQ_ARTICLES.find(
      (article) =>
        article.title ===
        "O'Bryan — Shop Workflow: Board, Customer Calls and Escalation",
    );
    assert.ok(workflowFaq, "the real shop workflow FAQ fixture must exist");
    assert.equal(workflowFaq.qa.length, 7);

    const { openai } =
      await import("@workspace/integrations-openai-ai-server");
    const completions = openai.chat.completions as unknown as {
      create: (input: unknown) => Promise<unknown>;
    };
    const responses = openai.responses as unknown as {
      create: (input: unknown) => Promise<unknown>;
    };
    const originalChatCreate = completions.create;
    const originalResponseCreate = responses.create;
    const groundedPrompts: string[] = [];
    const fallbackPrompts: string[] = [];
    const secondaryFallbackPrompts: string[] = [];

    completions.create = async (input: unknown) => {
      const request = input as {
        messages?: Array<{ role?: string; content?: unknown }>;
      };
      const userPrompt = String(request.messages?.at(-1)?.content ?? "");
      if (!userPrompt.includes("===== STANDARDS")) {
        secondaryFallbackPrompts.push(JSON.stringify(input));
        return {
          choices: [{ message: { content: "General best-practice answer." } }],
        };
      }

      groundedPrompts.push(userPrompt);
      if (userPrompt.includes("sentinel-case")) {
        return { choices: [{ message: { content: "NOT_COVERED" } }] };
      }
      if (userPrompt.includes("out-of-range-case")) {
        return {
          choices: [
            {
              message: {
                content: "This has only an invalid model citation [999].",
              },
            },
          ],
        };
      }
      const wantsManagement = userPrompt.includes(
        "management vault authorization",
      );
      const targetTitle = wantsManagement
        ? "Management Vault"
        : workflowFaq.title;
      const citationNumber = Array.from(
        userPrompt.matchAll(/^\[(\d+)\] \([^)]+\) ([^\n]+)/gm),
      ).find((match) => match[2]?.includes(targetTitle))?.[1];
      assert.ok(
        citationNumber,
        `expected ${targetTitle} in the grounded standards`,
      );
      return {
        choices: [
          {
            message: {
              content: `Follow the documented workflow [${citationNumber}].`,
            },
          },
        ],
      };
    };

    responses.create = async (input: unknown) => {
      const serialized = JSON.stringify(input);
      fallbackPrompts.push(serialized);
      if (serialized.includes("secondary-fallback-case")) {
        return { output_text: "", output: [] };
      }
      return {
        output_text: "General best-practice answer.",
        output: [],
      };
    };

    const organizationIds: number[] = [];
    let server: ReturnType<ReturnType<typeof express>["listen"]> | null = null;
    try {
      const marker = `assistant-workflow-test-${Date.now()}-${Math.random()}`;
      const [organization, foreignOrganization] = await db
        .insert(organizationsTable)
        .values([
          {
            name: `${marker}-primary`,
            domain: null,
            accessStatus: "trialing",
          },
          {
            name: `${marker}-foreign`,
            domain: null,
            accessStatus: "trialing",
          },
        ])
        .returning();
      assert.ok(organization);
      assert.ok(foreignOrganization);
      organizationIds.push(organization.id, foreignOrganization.id);

      const workflowBody = [
        ...workflowFaq.qa.map((pair) => `## ${pair.q}\n\n${pair.a}`),
        "[Company workflow form](https://fixtures.invalid/company-workflow.pdf)",
      ].join("\n\n");
      const [workflowArticle, managementArticle, foreignArticle] = await db
        .insert(knowledgeArticlesTable)
        .values([
          {
            organizationId: organization.id,
            title: workflowFaq.title,
            source: "FAQ",
            category: workflowFaq.category,
            groupKey: null,
            summary: workflowFaq.summary,
            body: workflowBody,
          },
          {
            organizationId: organization.id,
            title: "Management Vault",
            source: "Standard",
            category: "Management",
            groupKey: "management",
            summary: "Restricted management material.",
            body:
              "MANAGEMENT_ONLY_SECRET management vault authorization.\n\n" +
              "[Manager packet](https://fixtures.invalid/management-secret.pdf)",
          },
          {
            organizationId: foreignOrganization.id,
            title: "Foreign Tenant Playbook",
            source: "Standard",
            category: "Foreign",
            groupKey: null,
            summary: "Another tenant's material.",
            body:
              "FOREIGN_TENANT_SECRET foreign tenant procedure.\n\n" +
              "[Foreign packet](https://fixtures.invalid/foreign-secret.pdf)",
          },
        ])
        .returning();
      assert.ok(workflowArticle);
      assert.ok(managementArticle);
      assert.ok(foreignArticle);

      await db.insert(knowledgeChunksTable).values([
        ...workflowFaq.qa.map((pair, ordinal) => ({
          organizationId: organization.id,
          articleId: workflowArticle.id,
          heading: pair.q,
          content: pair.a,
          ordinal,
        })),
        {
          organizationId: organization.id,
          articleId: managementArticle.id,
          heading: "Management vault authorization",
          content: "MANAGEMENT_ONLY_SECRET management vault authorization.",
          ordinal: 0,
        },
        {
          organizationId: foreignOrganization.id,
          articleId: foreignArticle.id,
          heading: "Foreign tenant procedure",
          content: "FOREIGN_TENANT_SECRET foreign tenant procedure.",
          ordinal: 0,
        },
        // Deliberately malformed tenant ownership: a chunk labelled as the
        // primary org points at another org's article. The join must reject it.
        {
          organizationId: organization.id,
          articleId: foreignArticle.id,
          heading: "Cross-org mismatch",
          content:
            "CROSS_ORG_MISMATCH_SECRET management vault authorization customer.",
          ordinal: 1,
        },
      ]);

      const contexts = {
        owner: {
          userId: 91001,
          clerkUserId: `${marker}-owner`,
          email: "owner@example.test",
          name: "Olivia Owner",
          organizationId: organization.id,
          role: "owner",
          groupKey: null,
          organization,
        },
        technician: {
          userId: 91002,
          clerkUserId: `${marker}-technician`,
          email: "technician@example.test",
          name: "Terry Technician",
          organizationId: organization.id,
          role: "member",
          groupKey: "technicians",
          organization,
        },
        frontOffice: {
          userId: 91003,
          clerkUserId: `${marker}-front-office`,
          email: "front-office@example.test",
          name: "Fran Front Office",
          organizationId: organization.id,
          role: "member",
          groupKey: "sales",
          organization,
        },
        ungrouped: {
          userId: 91004,
          clerkUserId: `${marker}-ungrouped`,
          email: "member@example.test",
          name: "Uma Ungrouped",
          organizationId: organization.id,
          role: "member",
          groupKey: null,
          organization,
        },
      } as const;

      const [{ default: assistantRouter }, { default: knowledgeRouter }] =
        await Promise.all([
          import("../src/routes/assistant.ts"),
          import("../src/routes/knowledge.ts"),
        ]);
      const app = express();
      app.use(express.json());
      app.use((req, res, next) => {
        const actor = req.header("x-test-actor") as keyof typeof contexts;
        const context = contexts[actor];
        if (!context) {
          res.status(400).json({ error: "Unknown test actor" });
          return;
        }
        (req as Request).orgContext = context;
        next();
      });
      app.use(assistantRouter);
      app.use(knowledgeRouter);

      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve, reject) => {
        server!.once("listening", resolve);
        server!.once("error", reject);
      });
      const { port } = server.address() as AddressInfo;
      const request = async (
        actor: keyof typeof contexts,
        path: string,
        init?: RequestInit,
      ) => {
        const response = await fetch(`http://127.0.0.1:${port}${path}`, {
          ...init,
          headers: {
            "content-type": "application/json",
            "x-test-actor": actor,
            ...init?.headers,
          },
        });
        const text = await response.text();
        return {
          status: response.status,
          body: text ? (JSON.parse(text) as unknown) : null,
        };
      };

      const restrictedMarkers = [
        "MANAGEMENT_ONLY_SECRET",
        "management-secret.pdf",
        "FOREIGN_TENANT_SECRET",
        "foreign-secret.pdf",
        "CROSS_ORG_MISMATCH_SECRET",
      ];
      const assertNoRestrictedMaterial = (value: unknown) => {
        const serialized = JSON.stringify(value);
        for (const restricted of restrictedMarkers) {
          assert.ok(
            !serialized.includes(restricted),
            `member output leaked ${restricted}`,
          );
        }
      };
      const assertCompleteWorkflowPrompt = (prompt: string) => {
        assert.match(
          prompt,
          /owner-confirmed physical board sequence is: 1\. Dispatch; 2\. inspection; 3\. Call and sell; 4\. testing; 5\. Call and sell; 6\. waiting on parts; 7\. in repair; 8\. quality control; 9\. collect/,
        );
        assert.match(
          prompt,
          /There are nine stages, and Call and sell appears twice intentionally/,
        );
        assert.match(
          prompt,
          /10:00 a\.m\., 2:00 p\.m\. and 4:00 p\.m\./,
        );
        assert.match(
          prompt,
          /Never delay emergency response to consult the Playbook or AI/,
        );
      };

      for (const actor of [
        "technician",
        "frontOffice",
        "ungrouped",
      ] as const) {
        const promptCount = groundedPrompts.length;
        const grounded = await request(actor, "/assistant/ask", {
          method: "POST",
          body: JSON.stringify({
            question:
              "The boss is out of town. How do I get the ship going correctly?",
            // A caller-controlled requested group must not grant management
            // access; only the injected membership context is authoritative.
            groupKey: "management",
          }),
        });
        assert.equal(grounded.status, 200);
        assert.equal(groundedPrompts.length, promptCount + 1);
        assert.match(
          groundedPrompts.at(-1)!,
          /O'Bryan — Shop Workflow: Board, Customer Calls and Escalation/,
        );
        assertCompleteWorkflowPrompt(groundedPrompts.at(-1)!);
        assertNoRestrictedMaterial(groundedPrompts.at(-1));
        assertNoRestrictedMaterial(grounded.body);
        const groundedBody = grounded.body as {
          citations: Array<{ articleId: number }>;
          attachments: Array<{ url: string }>;
        };
        assert.deepEqual(
          groundedBody.citations.map((citation) => citation.articleId),
          [workflowArticle.id],
        );
        assert.deepEqual(groundedBody.attachments, [
          {
            name: "Company workflow form",
            url: "https://fixtures.invalid/company-workflow.pdf",
          },
        ]);

        const fallbackCount = fallbackPrompts.length;
        const fallback = await request(actor, "/assistant/ask", {
          method: "POST",
          body: JSON.stringify({
            question: "What is the quasar zephyr protocol?",
            groupKey: "management",
          }),
        });
        assert.equal(fallback.status, 200);
        assert.equal(fallbackPrompts.length, fallbackCount + 1);
        assert.match(
          fallbackPrompts.at(-1)!,
          /Explicitly mark missing company policies/,
        );
        assert.match(fallbackPrompts.at(-1)!, /Emergency-first/);
        assertNoRestrictedMaterial(fallbackPrompts.at(-1));
        assertNoRestrictedMaterial(fallback.body);
        assert.equal(
          (fallback.body as { aiAssisted?: boolean }).aiAssisted,
          true,
        );
        assert.deepEqual(
          (fallback.body as { citations: unknown[] }).citations,
          [],
        );
        assert.deepEqual(
          (fallback.body as { attachments: unknown[] }).attachments,
          [],
        );

        const list = await request(actor, "/knowledge?groupKey=management");
        assert.equal(list.status, 200);
        assertNoRestrictedMaterial(list.body);
        assert.deepEqual(
          (list.body as Array<{ id: number }>).map((article) => article.id),
          [workflowArticle.id],
        );

        const workflowDetail = await request(
          actor,
          `/knowledge/${workflowArticle.id}?groupKey=management`,
        );
        assert.equal(workflowDetail.status, 200);
        assert.equal(
          (workflowDetail.body as { id: number }).id,
          workflowArticle.id,
        );
        assertNoRestrictedMaterial(workflowDetail.body);

        const managementDetail = await request(
          actor,
          `/knowledge/${managementArticle.id}?groupKey=management`,
        );
        assert.equal(managementDetail.status, 404);
        assertNoRestrictedMaterial(managementDetail.body);

        const foreignDetail = await request(
          actor,
          `/knowledge/${foreignArticle.id}?groupKey=management`,
        );
        assert.equal(foreignDetail.status, 404);
        assertNoRestrictedMaterial(foreignDetail.body);
      }

      for (const fallbackCase of [
        {
          marker: "sentinel-case",
          question:
            "The boss is out of town. How do I get the ship going correctly? sentinel-case",
        },
        {
          marker: "out-of-range-case",
          question:
            "The boss is out of town. How do I get the ship going correctly? out-of-range-case",
        },
      ]) {
        const groundedCount = groundedPrompts.length;
        const webCount = fallbackPrompts.length;
        const result = await request("technician", "/assistant/ask", {
          method: "POST",
          body: JSON.stringify({
            question: fallbackCase.question,
            groupKey: "management",
          }),
        });
        assert.equal(result.status, 200);
        assert.equal(
          groundedPrompts.length,
          groundedCount + 1,
          `${fallbackCase.marker} must first exercise grounded orchestration`,
        );
        assert.equal(
          fallbackPrompts.length,
          webCount + 1,
          `${fallbackCase.marker} must proceed to web fallback`,
        );
        assert.match(
          fallbackPrompts.at(-1)!,
          /Explicitly mark missing company policies/,
        );
        assert.match(fallbackPrompts.at(-1)!, /Emergency-first/);
        assertNoRestrictedMaterial(groundedPrompts.at(-1));
        assertNoRestrictedMaterial(fallbackPrompts.at(-1));
        assertNoRestrictedMaterial(result.body);
        assert.equal(
          (result.body as { aiAssisted?: boolean }).aiAssisted,
          true,
        );
        assert.deepEqual(
          (result.body as { citations: unknown[] }).citations,
          [],
        );
        assert.deepEqual(
          (result.body as { attachments: unknown[] }).attachments,
          [],
        );
      }

      const secondaryWebCount = fallbackPrompts.length;
      const secondaryChatCount = secondaryFallbackPrompts.length;
      const secondaryFallback = await request(
        "technician",
        "/assistant/ask",
        {
          method: "POST",
          body: JSON.stringify({
            question:
              "What is the secondary-fallback-case quasar zephyr protocol?",
            groupKey: "management",
          }),
        },
      );
      assert.equal(secondaryFallback.status, 200);
      assert.equal(fallbackPrompts.length, secondaryWebCount + 1);
      assert.equal(
        secondaryFallbackPrompts.length,
        secondaryChatCount + 1,
      );
      assert.match(
        fallbackPrompts.at(-1)!,
        /Explicitly mark missing company policies/,
      );
      assert.match(fallbackPrompts.at(-1)!, /Emergency-first/);
      assert.match(
        secondaryFallbackPrompts.at(-1)!,
        /Explicitly mark missing company policies/,
      );
      assert.match(secondaryFallbackPrompts.at(-1)!, /Emergency-first/);
      assertNoRestrictedMaterial(fallbackPrompts.at(-1));
      assertNoRestrictedMaterial(secondaryFallbackPrompts.at(-1));
      assertNoRestrictedMaterial(secondaryFallback.body);
      assert.equal(
        (secondaryFallback.body as { aiAssisted?: boolean }).aiAssisted,
        true,
      );
      assert.deepEqual(
        (secondaryFallback.body as { citations: unknown[] }).citations,
        [],
      );
      assert.deepEqual(
        (secondaryFallback.body as { attachments: unknown[] }).attachments,
        [],
      );

      const ownerWorkflowPromptCount = groundedPrompts.length;
      const ownerWorkflow = await request("owner", "/assistant/ask", {
        method: "POST",
        body: JSON.stringify({
          question:
            "The boss is out of town. How do I get the ship going correctly?",
          groupKey: null,
        }),
      });
      assert.equal(ownerWorkflow.status, 200);
      assert.equal(
        groundedPrompts.length,
        ownerWorkflowPromptCount + 1,
      );
      assertCompleteWorkflowPrompt(groundedPrompts.at(-1)!);
      assert.doesNotMatch(
        groundedPrompts.at(-1)!,
        /FOREIGN_TENANT_SECRET|CROSS_ORG_MISMATCH_SECRET/,
      );
      const ownerWorkflowBody = ownerWorkflow.body as {
        citations: Array<{ articleId: number }>;
        attachments: Array<{ name: string; url: string }>;
      };
      assert.deepEqual(
        ownerWorkflowBody.citations.map((citation) => citation.articleId),
        [workflowArticle.id],
      );
      assert.deepEqual(ownerWorkflowBody.attachments, [
        {
          name: "Company workflow form",
          url: "https://fixtures.invalid/company-workflow.pdf",
        },
      ]);

      const ownerList = await request(
        "owner",
        "/knowledge?groupKey=management",
      );
      assert.equal(ownerList.status, 200);
      assert.deepEqual(
        new Set(
          (ownerList.body as Array<{ id: number }>).map((article) => article.id),
        ),
        new Set([workflowArticle.id, managementArticle.id]),
      );
      assertNoRestrictedMaterial(
        (ownerList.body as Array<{ id: number }>).filter(
          (article) => article.id === foreignArticle.id,
        ),
      );

      const ownerManagementDetail = await request(
        "owner",
        `/knowledge/${managementArticle.id}`,
      );
      assert.equal(ownerManagementDetail.status, 200);
      assert.match(
        (ownerManagementDetail.body as { body: string }).body,
        /MANAGEMENT_ONLY_SECRET/,
      );
      const ownerForeignDetail = await request(
        "owner",
        `/knowledge/${foreignArticle.id}`,
      );
      assert.equal(ownerForeignDetail.status, 404);

      const ownerPromptCount = groundedPrompts.length;
      const ownerGrounded = await request("owner", "/assistant/ask", {
        method: "POST",
        body: JSON.stringify({
          question: "What is the management vault authorization procedure?",
          groupKey: "management",
        }),
      });
      assert.equal(ownerGrounded.status, 200);
      assert.equal(groundedPrompts.length, ownerPromptCount + 1);
      assert.match(groundedPrompts.at(-1)!, /MANAGEMENT_ONLY_SECRET/);
      assert.doesNotMatch(
        groundedPrompts.at(-1)!,
        /FOREIGN_TENANT_SECRET|CROSS_ORG_MISMATCH_SECRET/,
      );
      const ownerBody = ownerGrounded.body as {
        citations: Array<{ articleId: number }>;
        attachments: Array<{ name: string; url: string }>;
      };
      assert.deepEqual(
        ownerBody.citations.map((citation) => citation.articleId),
        [managementArticle.id],
      );
      assert.deepEqual(ownerBody.attachments, [
        {
          name: "Manager packet",
          url: "https://fixtures.invalid/management-secret.pdf",
        },
      ]);
      assertNoRestrictedMaterial(
        ownerBody.citations.filter(
          (citation) => citation.articleId === foreignArticle.id,
        ),
      );
    } finally {
      if (server) {
        await new Promise<void>((resolve, reject) =>
          server!.close((error) => (error ? reject(error) : resolve())),
        );
      }
      completions.create = originalChatCreate;
      responses.create = originalResponseCreate;
      for (const organizationId of organizationIds) {
        await db
          .delete(organizationsTable)
          .where(eq(organizationsTable.id, organizationId));
      }
    }
  },
);