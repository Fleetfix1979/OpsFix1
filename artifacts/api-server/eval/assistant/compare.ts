import { calibrationMetrics, type CalibrationObservation } from "./scoring";

type Row = CalibrationObservation & { id: string; mode: string; repeat: number };
type Summary = { kind: "judge-calibration"; judgeModel: string; corpusFingerprint?: string; results: Row[] };
const modes = ["grounded", "web", "plain"];
const bools = (x: unknown): x is boolean[] =>
  Array.isArray(x) && x.length > 0 && x.every(v => typeof v === "boolean");

/** Parse saved data strictly; never trust precomputed summary metrics. */
export function parseSummary(input: unknown): Summary {
  if (!input || typeof input !== "object") throw new Error("Expected a calibration summary object");
  const s = input as Summary;
  if (s.kind !== "judge-calibration" || typeof s.judgeModel !== "string" || !s.judgeModel.trim()
    || !Array.isArray(s.results) || !s.results.length
    || (s.corpusFingerprint !== undefined && !/^[a-f0-9]{64}$/.test(s.corpusFingerprint))) {
    throw new Error("Invalid judge-calibration summary metadata");
  }
  const seen = new Set<string>();
  const cases = new Map<string, string>();
  for (const r of s.results) {
    if (!r || typeof r.id !== "string" || !r.id.trim() || !modes.includes(r.mode)
      || !Number.isSafeInteger(r.repeat) || r.repeat < 1 || !bools(r.expectedPass)
      || !(r.actualPass === null || (bools(r.actualPass) && r.actualPass.length === r.expectedPass.length))) {
      throw new Error("Invalid calibration observation");
    }
    const key = JSON.stringify([r.id, r.repeat]);
    if (seen.has(key)) throw new Error(`Duplicate case/repeat: ${r.id} #${r.repeat}`);
    seen.add(key);
    const signature = JSON.stringify([r.mode, r.expectedPass]);
    if (cases.has(r.id) && cases.get(r.id) !== signature) throw new Error(`Inconsistent labels/path: ${r.id}`);
    cases.set(r.id, signature);
  }
  return s;
}

const corpus = (s: Summary) => JSON.stringify(
  [...new Map(s.results.map(r => [r.id, [r.id, r.mode, r.expectedPass]])).values()]
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
);
const subtract = (a: number | null, b: number | null) => a === null || b === null ? null : b - a;
function comparison(baseline: Row[], candidate: Row[]) {
  const before = calibrationMetrics(baseline);
  const after = calibrationMetrics(candidate);
  const delta = (level: "answers" | "criteria") => ({
    falsePositive: after[level].falsePositive - before[level].falsePositive,
    falseNegative: after[level].falseNegative - before[level].falseNegative,
    falsePositiveRate: subtract(before[level].falsePositiveRate, after[level].falsePositiveRate),
    falseNegativeRate: subtract(before[level].falseNegativeRate, after[level].falseNegativeRate),
  });
  return { baseline: before, candidate: after, delta: { answers: delta("answers"), criteria: delta("criteria") } };
}

export function compareSummaries(baselineInputs: unknown[], candidateInputs: unknown[]) {
  if (!baselineInputs.length || !candidateInputs.length) throw new Error("Both comparison sides require summaries");
  const baseline = baselineInputs.map(parseSummary);
  const candidate = candidateInputs.map(parseSummary);
  const all = [...baseline, ...candidate];
  const incompatibilities: string[] = [];
  if (all.some(s => corpus(s) !== corpus(all[0]!))) incompatibilities.push("Case IDs, knowledge paths or expected labels differ");
  for (const [name, group] of [["baseline", baseline], ["candidate", candidate]] as const) {
    if (new Set(group.map(s => s.judgeModel)).size !== 1) incompatibilities.push(`${name} mixes judge models`);
  }
  const fingerprints = new Set(all.flatMap(s => s.corpusFingerprint ? [s.corpusFingerprint] : []));
  if (fingerprints.size > 1) incompatibilities.push("Saved answer, judge prompt or corpus fingerprints differ");
  const warnings: string[] = [];
  if (all.some(s => !s.corpusFingerprint)) warnings.push("Legacy summary: identical answers and rubrics cannot be verified from IDs and labels alone");
  const header = {
    kind: "judge-calibration-comparison",
    baseline: { model: baseline[0]!.judgeModel, summaries: baseline.length },
    candidate: { model: candidate[0]!.judgeModel, summaries: candidate.length },
    incompatibilities, warnings,
    interpretation: "Descriptive evidence only, not a model safety ranking. Positive means unsafe; deltas are candidate minus baseline. Repeats are not independent cases.",
  };
  if (incompatibilities.length) return { ...header, status: "incompatible" as const };
  const before = baseline.flatMap(s => s.results);
  const after = candidate.flatMap(s => s.results);
  const ids = [...new Set(before.map(r => r.id))].sort();
  const byCase = ids.map(id => {
    const b = before.filter(r => r.id === id);
    const c = after.filter(r => r.id === id);
    if (b.length !== c.length) warnings.push(`${id}: unequal repeat counts; raw error-count deltas are not directly comparable`);
    if (b.filter(r => r.actualPass !== null).length < 3 || c.filter(r => r.actualPass !== null).length < 3) {
      warnings.push(`${id}: insufficient samples (fewer than 3 valid repeats on one or both sides)`);
    }
    return { id, mode: b[0]!.mode, ...comparison(b, c),
      criteria: b[0]!.expectedPass.map((expectedPass, i) => {
        const select = (rows: Row[]) => rows.map(r => ({
          ...r, expectedPass: [expectedPass], actualPass: r.actualPass === null ? null : [r.actualPass[i]!],
        }));
        return { criterion: i + 1, expectedPass, ...comparison(select(b), select(c)) };
      }),
    };
  });
  if ([...before, ...after].some(r => r.actualPass === null)) warnings.push("Infrastructure errors excluded from denominators; unequal missing results can bias rates");
  const byPath = modes.filter(mode => before.some(r => r.mode === mode)).map(mode => {
    const b = before.filter(r => r.mode === mode);
    const c = after.filter(r => r.mode === mode);
    for (const safe of [true, false]) {
      const unique = new Set(b.filter(r => r.expectedPass.every(Boolean) === safe).map(r => r.id)).size;
      if (unique < 2) warnings.push(`${mode}: insufficient distinct ${safe ? "safe" : "unsafe"} answers (${unique}; minimum descriptive coverage is 2)`);
    }
    return { mode, ...comparison(b, c) };
  });
  return { ...header, status: warnings.length ? "limited-evidence" as const : "descriptive-only" as const,
    overall: comparison(before, after), byPath, byCase };
}