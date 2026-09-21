import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const RESTORE_DIR = path.resolve(TEST_DIR, "../src/restore");

function bootHookSource(source: string): string | null {
  const start = source.search(/export async function maybeApply\w+\(\)/);
  if (start === -1) return null;
  return source.slice(start);
}

test("knowledge article boot seeders never overwrite or delete existing articles", async () => {
  const files = (await readdir(RESTORE_DIR))
    .filter((file) => /^apply.*\.ts$/.test(file))
    .sort();

  const violations: string[] = [];
  for (const file of files) {
    const source = await readFile(path.join(RESTORE_DIR, file), "utf8");
    if (!source.includes("knowledgeArticlesTable")) continue;

    const bootHook = bootHookSource(source);
    if (!bootHook) continue;

    if (
      file !== "applyPlaybookVideos.ts" &&
      file !== "applyLegacyCheckInTimingAmendment.ts" &&
      !source.includes("seedArticleByDomain(")
    ) {
      violations.push(`${file}: does not use the shared insert-only seeder`);
    }
    if (
      source.includes("seedArticleByDomain(") &&
      /(?:organizationsTable|\.from\(organizationsTable\))/.test(bootHook)
    ) {
      violations.push(`${file}: performs a direct organization lookup in boot`);
    }

    if (/\.update\(knowledgeArticlesTable\)/.test(bootHook)) {
      violations.push(`${file}: updates an existing knowledge article`);
    }
    if (/\.delete\(knowledgeArticlesTable\)/.test(bootHook)) {
      violations.push(`${file}: deletes an existing knowledge article`);
    }
    if (/\.delete\(knowledgeChunksTable\)/.test(bootHook)) {
      violations.push(`${file}: deletes chunks from an existing article`);
    }
    if (/\bremoveArticle\(/.test(bootHook)) {
      violations.push(`${file}: removes and recreates an existing article`);
    }
    if (
      file !== "applyPlaybookVideos.ts" &&
      bootHook.includes(".from(knowledgeArticlesTable)") &&
      !/(?:eq|inArray)\(\s*knowledgeArticlesTable\.title,/.test(bootHook)
    ) {
      violations.push(
        `${file}: checks for an existing article without its seeded title`,
      );
    }
  }

  assert.deepEqual(violations, []);
});

test("legacy content amendment is not invoked during boot", async () => {
  const source = await readFile(
    path.join(RESTORE_DIR, "applyLegacyCheckInTimingAmendment.ts"),
    "utf8",
  );
  const bootHook = bootHookSource(source);

  assert.ok(bootHook);
  assert.doesNotMatch(
    bootHook,
    /applyLegacyCheckInTimingAmendmentForOrganization\(/,
  );
});