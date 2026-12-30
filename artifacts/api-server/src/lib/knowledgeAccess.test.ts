import assert from "node:assert/strict";
import test from "node:test";
import {
  findVisibleKnowledgeArticle,
  visibleKnowledgeArticles,
} from "./knowledgeAccess";

type Article = {
  id: number;
  title: string;
  groupKey: string | null;
  approved: boolean;
  content: string;
};

const companyWide: Article = {
  id: 1,
  title: "Company handbook",
  groupKey: null,
  approved: true,
  content: "Everyone clocks in at the start of a shift.",
};
const managementLogin: Article = {
  id: 2,
  title: "Management-only login",
  groupKey: "management",
  approved: true,
  content: "Secret management login: manager-only@example.invalid",
};
const technicianStandard: Article = {
  id: 3,
  title: "Technician procedure",
  groupKey: "technicians",
  approved: true,
  content: "Technicians inspect the vehicle before repair.",
};
const articles = [companyWide, managementLogin, technicianStandard];

test("technicians cannot list, open, retrieve, quote, or cite management-only content", () => {
  const technician = { role: "member", groupKey: "technicians" };

  const listResult = visibleKnowledgeArticles(technician, articles);
  assert.deepEqual(
    listResult.map((article) => article.id),
    [companyWide.id, technicianStandard.id],
  );
  assert.equal(
    findVisibleKnowledgeArticle(
      technician,
      articles.filter((article) => article.id === managementLogin.id),
    ),
    undefined,
    "detail route must resolve a restricted article as 404",
  );

  const assistantCandidates = visibleKnowledgeArticles(technician, articles);
  const promptText = assistantCandidates.map((article) => article.content).join("\n");
  const citationIds = assistantCandidates.map((article) => article.id);
  assert.doesNotMatch(promptText, /manager-only@example\.invalid/);
  assert.ok(!citationIds.includes(managementLogin.id));
});

test("owners can list, open, retrieve, quote, and cite management-only content", () => {
  const owner = { role: "owner", groupKey: null };

  assert.deepEqual(visibleKnowledgeArticles(owner, articles), articles);
  assert.equal(
    findVisibleKnowledgeArticle(
      owner,
      articles.filter((article) => article.id === managementLogin.id),
    ),
    managementLogin,
  );
  assert.match(
    visibleKnowledgeArticles(owner, articles)
      .map((article) => article.content)
      .join("\n"),
    /manager-only@example\.invalid/,
  );
});

test("members with no group see only company-wide articles", () => {
  const noGroupMember = { role: "member", groupKey: null };

  assert.deepEqual(visibleKnowledgeArticles(noGroupMember, articles), [companyWide]);
  assert.equal(
    findVisibleKnowledgeArticle(noGroupMember, [managementLogin]),
    undefined,
  );
  assert.equal(
    findVisibleKnowledgeArticle(noGroupMember, [technicianStandard]),
    undefined,
  );
});
test("gate option 2: unapproved entries stay gated for staff, owner still sees them", () => {
  const unreviewed: Article = {
    id: 4,
    title: "Unreviewed standard",
    groupKey: null,
    approved: false,
    content: "Not yet reviewed by Sean.",
  };
  const member = { role: "member", groupKey: null };
  assert.deepEqual(visibleKnowledgeArticles(member, [unreviewed, companyWide]), [companyWide]);
  assert.equal(findVisibleKnowledgeArticle(member, [unreviewed]), undefined);
  const owner = { role: "owner", groupKey: null };
  assert.deepEqual(visibleKnowledgeArticles(owner, [unreviewed]), [unreviewed]);
});
