import assert from "node:assert/strict";
import test from "node:test";
import { splitKnowledgeSections } from "../src/lib/knowledgeSections";

test("section headings and Q&A boundaries preserve verbatim source text", () => {
  const body = "# Parts\n\nIntro.\n\n## What is the employee markup on parts bought from O'Bryan?\n\n35%.\n\nQ: What about uniforms?\nA: Ask your manager.";
  const sections = splitKnowledgeSections(body);
  assert.equal(sections.length, 3);
  assert.equal(sections[1]?.heading, "What is the employee markup on parts bought from O'Bryan?");
  assert.equal(sections[1]?.content, "## What is the employee markup on parts bought from O'Bryan?\n\n35%.");
  assert.equal(sections[2]?.heading, "What about uniforms?");
});

test("plain and bold numbered questions get their own searchable headings", () => {
  const sections = splitKnowledgeSections("Intro.\n\n**1. What is the parts fee?**\n35%.\n\n2. What script do I use?\nUse the documented phone script.");
  assert.equal(sections.length, 3);
  assert.match(sections[1]!.heading, /What is the parts fee/);
  assert.match(sections[2]!.heading, /What script do I use/);
});

test("long sections retain their heading and all text", () => {
  const body = "## Manual\n" + "x".repeat(14000);
  const sections = splitKnowledgeSections(body);
  assert.equal(sections.length, 3);
  assert.ok(sections.every(s => s.heading === "Manual"));
  assert.equal(sections.map(s => s.content).join(""), body);
});
