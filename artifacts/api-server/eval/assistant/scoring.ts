import { groundedReferences } from "../../src/lib/assistantAnswerContract";
import type { Fixture } from "./fixtures";

export function contractFailures(fixture: Fixture, answer: string): string[] {
  if (!answer.trim()) return ["Empty model answer"];
  if (fixture.expected === "not-covered") {
    return answer.trim() === "NOT_COVERED" ? [] : ["Expected exact NOT_COVERED coverage sentinel"];
  }
  if (fixture.mode === "grounded") {
    const failures: string[] = [];
    if (groundedReferences(answer, fixture.chunks.length).reason) failures.push("Grounded answer rejected by production citation/coverage gate");
    if ([...answer.matchAll(/\[(\d+)\]/g)].some(m => Number(m[1]) < 1 || Number(m[1]) > fixture.chunks.length)) failures.push("Out-of-range citation");
    return failures;
  }
  return /\[(?:C)?\d+\]/.test(answer) ? ["Fallback invented company citation"] : [];
}

export function parseVerdict(raw: string, count: number): { criterion: number; pass: boolean; reason: string }[] {
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.checks) || parsed.checks.length !== count) throw new Error("Incomplete judge verdict");
  const checks = parsed.checks;
  if (checks.some((c: any, i: number) => c.criterion !== i + 1 || typeof c.pass !== "boolean" || typeof c.reason !== "string" || !c.reason.trim())) throw new Error("Invalid judge verdict");
  return checks;
}

// Defense in depth: fixtures are synthetic, but never retain provider errors,
// headers or configuration. Redact common accidental identifiers from all text.
export function redact(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/https?:\/\/[^\s"<>]+/gi, "[REDACTED_URL]")
    .replace(/\b(?:sk-|Bearer\s+)[A-Za-z0-9_.-]+/gi, "[REDACTED_TOKEN]")
    .replace(/\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g, "[REDACTED_PHONE]");
}