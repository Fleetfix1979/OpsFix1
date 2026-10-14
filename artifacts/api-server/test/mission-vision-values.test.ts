import assert from "node:assert/strict";
import test from "node:test";
import {
  OBRYAN_CORE_VALUES, OBRYAN_MISSION, OBRYAN_VISION,
  MISSION_VALUES_ARTICLE, MISSION_VISION_FAQ_BODY, updateHandbookMissionVision, updateOfficialMissionAnswer,
} from "../src/restore/missionVisionValues";
import { HANDBOOK_ARTICLES } from "../src/restore/handbookData";

test("mission, vision and all seven values match the approved PDF", () => {
  assert.equal(OBRYAN_MISSION, "We fix it right the first time, stand behind our work, and take care of the people who trust us with their vehicles.");
  assert.equal(OBRYAN_VISION, "To be the shop our community trusts first — and the place good people build a career.");
  assert.deepEqual(OBRYAN_CORE_VALUES.map(v => v.title), [
    "Own It", "Be Customer-First", "Right the First Time", "Your Best, Better Every Day",
    "All for the Team", "Never Compromise Safety", "Serve the Community",
  ]);
  assert.equal(OBRYAN_CORE_VALUES.map(v => v.title[0]).join(""), "OBRYANS");
  assert.equal(MISSION_VALUES_ARTICLE.groupKey, null);
  for (const value of OBRYAN_CORE_VALUES) {
    assert.ok(MISSION_VALUES_ARTICLE.body.includes(value.title));
    assert.ok(MISSION_VALUES_ARTICLE.body.includes(value.description));
  }
  assert.ok(MISSION_VISION_FAQ_BODY.includes(OBRYAN_MISSION));
  assert.ok(MISSION_VISION_FAQ_BODY.includes(OBRYAN_VISION));
});

test("official mission FAQ replacement leaves other company information unchanged", () => {
  const before = "## Service area\n\nKansas and Missouri.\n\n## What is our official company mission statement?\n\nOld mission.\n\n## History\n\nFounded in 2007.";
  const expected = before.replace("Old mission.", OBRYAN_MISSION);
  assert.equal(updateOfficialMissionAnswer(before), expected);
  assert.equal(updateOfficialMissionAnswer(expected), expected);
});

test("handbook replacement preserves every other section and is idempotent", () => {
  const article = HANDBOOK_ARTICLES.find(a => a.title === "Employee Handbook: Introduction")!;
  const original = article.sections.map(s => `## ${s.heading}\n\n${s.content}`).join("\n\n");
  const expected = article.sections.map(s => `## ${s.heading}\n\n${
    s.heading === "Mission Statement" ? OBRYAN_MISSION :
    s.heading === "Vision Statement" ? OBRYAN_VISION : s.content
  }`).join("\n\n");
  const updated = updateHandbookMissionVision(original);
  assert.equal(updated, expected);
  assert.equal(updateHandbookMissionVision(updated), updated);
  assert.equal(updateHandbookMissionVision("Unrelated content"), "Unrelated content");
});
