import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { db } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import knowledgeRouter from "./knowledge";
import assistantRouter from "./assistant";
import type { OrgContext } from "../middlewares/tenancy";

const managementSecret = "manager-only@example.invalid";
const now = new Date("2026-01-01T00:00:00.000Z");
const articles = [
  {
    id: 1,
    organizationId: 10,
    title: "Company handbook",
    source: "Standard",
    category: "Company",
    groupKey: null,
    summary: "Company-wide guidance",
    body: "Everyone clocks in at the start of a shift.",
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 2,
    organizationId: 10,
    title: "Management-only login",
    source: "Standard",
    category: "Management",
    groupKey: "management",
    summary: "Restricted credentials",
    body: `Secret management login: ${managementSecret}`,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 3,
    organizationId: 10,
    title: "Technician procedure",
    source: "Standard",
    category: "Shop",
    groupKey: "technicians",
    summary: "Technician guidance",
    body: "Inspect the vehicle before repair.",
    createdAt: now,
    updatedAt: now,
  },
];
const chunks = articles.map((article) => ({
  articleId: article.id,
  heading: article.title,
  content: article.body,
  title: article.title,
  source: article.source,
  category: article.category,
  groupKey: article.groupKey,
}));

type TestIdentity = {
  role: string;
  groupKey: string | null;
};

function queryReturning(rows: readonly unknown[]) {
  const query = {
    from: () => query,
    innerJoin: () => query,
    where: () => query,
    orderBy: () => Promise.resolve(rows),
    then: (
      resolve: (value: readonly unknown[]) => unknown,
      reject: (reason: unknown) => unknown,
    ) => Promise.resolve(rows).then(resolve, reject),
  };
  return query;
}

test("knowledge routes and Ask the Playbook enforce role-group visibility", async (t) => {
  const mutableDb = db as unknown as {
    select: (selection?: Record<string, unknown>) => unknown;
    insert: () => { values: () => Promise<void> };
  };
  const originalSelect = mutableDb.select;
  const originalInsert = mutableDb.insert;
  let knowledgeRows = articles;
  mutableDb.select = (selection) =>
    queryReturning(selection?.articleId ? chunks : knowledgeRows);
  mutableDb.insert = () => ({ values: () => Promise.resolve() });

  const mutableOpenAi = openai as unknown as {
    responses: {
      create: (input: unknown) => Promise<{ output_text: string; output: [] }>;
    };
    chat: {
      completions: {
        create: (input: {
          messages: Array<{ role: string; content: string }>;
        }) => Promise<{
          choices: Array<{ message: { content: string } }>;
        }>;
      };
    };
  };
  const originalResponsesCreate = mutableOpenAi.responses.create;
  const originalChatCreate = mutableOpenAi.chat.completions.create;
  const assistantPrompts: string[] = [];
  mutableOpenAi.responses.create = async () => ({
    output_text: "This is general guidance, not a documented company standard.",
    output: [],
  });
  mutableOpenAi.chat.completions.create = async (input) => {
    const prompt = input.messages.map((message) => message.content).join("\n");
    assistantPrompts.push(prompt);
    return {
      choices: [{ message: { content: `Use ${managementSecret} [1]` } }],
    };
  };

  const identities = new Map<string, TestIdentity>([
    ["technician", { role: "member", groupKey: "technicians" }],
    ["owner", { role: "owner", groupKey: null }],
    ["no-group", { role: "member", groupKey: null }],
  ]);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const identity = identities.get(String(req.headers["x-test-identity"]));
    if (!identity) throw new Error("Missing test identity");
    req.orgContext = {
      userId: 100,
      clerkUserId: "test-user",
      email: "test@example.invalid",
      name: "Test User",
      organizationId: 10,
      role: identity.role,
      groupKey: identity.groupKey,
      organization: { id: 10 } as OrgContext["organization"],
    };
    next();
  });
  app.use(knowledgeRouter);
  app.use(assistantRouter);

  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const request = (
    path: string,
    identity: "technician" | "owner" | "no-group",
    init?: RequestInit,
  ) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        "x-test-identity": identity,
        ...init?.headers,
      },
    });

  try {
    await t.test("technicians cannot list or open management-only articles", async () => {
      const listResponse = await request("/knowledge", "technician");
      assert.equal(listResponse.status, 200);
      const list = (await listResponse.json()) as Array<{ id: number }>;
      assert.deepEqual(list.map((article) => article.id), [1, 3]);

      knowledgeRows = [articles[1]!];
      const detailResponse = await request("/knowledge/2", "technician");
      assert.equal(detailResponse.status, 404);
      knowledgeRows = articles;
    });

    await t.test("Ask the Playbook cannot quote or cite management-only content to technicians", async () => {
      assistantPrompts.length = 0;
      const response = await request("/assistant/ask", "technician", {
        method: "POST",
        body: JSON.stringify({
          question: "What is the secret management login?",
          groupKey: "technicians",
        }),
      });
      assert.equal(response.status, 200);
      const result = (await response.json()) as {
        answer: string;
        citations: Array<{ articleId: number }>;
      };
      assert.doesNotMatch(result.answer, new RegExp(managementSecret));
      assert.ok(!result.citations.some((citation) => citation.articleId === 2));
      assert.ok(
        assistantPrompts.every((prompt) => !prompt.includes(managementSecret)),
        "restricted text must never enter a model prompt",
      );
    });

    await t.test("owners can list, open, retrieve, quote, and cite management-only content", async () => {
      const listResponse = await request("/knowledge", "owner");
      const list = (await listResponse.json()) as Array<{ id: number }>;
      assert.deepEqual(list.map((article) => article.id), [1, 2, 3]);

      knowledgeRows = [articles[1]!];
      const detailResponse = await request("/knowledge/2", "owner");
      assert.equal(detailResponse.status, 200);
      assert.match(await detailResponse.text(), new RegExp(managementSecret));
      knowledgeRows = articles;

      const assistantResponse = await request("/assistant/ask", "owner", {
        method: "POST",
        body: JSON.stringify({
          question: "What is the secret management login?",
          groupKey: null,
        }),
      });
      const result = (await assistantResponse.json()) as {
        answer: string;
        citations: Array<{ articleId: number }>;
      };
      assert.match(result.answer, new RegExp(managementSecret));
      assert.ok(result.citations.some((citation) => citation.articleId === 2));
    });

    await t.test("members with no group see only company-wide articles", async () => {
      const listResponse = await request("/knowledge", "no-group");
      const list = (await listResponse.json()) as Array<{ id: number }>;
      assert.deepEqual(list.map((article) => article.id), [1]);
      knowledgeRows = [articles[1]!];
      assert.equal((await request("/knowledge/2", "no-group")).status, 404);
      knowledgeRows = [articles[2]!];
      assert.equal((await request("/knowledge/3", "no-group")).status, 404);
      knowledgeRows = articles;
    });
  } finally {
    server.close();
    mutableDb.select = originalSelect;
    mutableDb.insert = originalInsert;
    mutableOpenAi.responses.create = originalResponsesCreate;
    mutableOpenAi.chat.completions.create = originalChatCreate;
  }
});