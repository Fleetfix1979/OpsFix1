import { readFile, realpath } from "node:fs/promises";
import { compareSummaries } from "./compare";

const help = `Offline judge-calibration comparison (no model calls).
Usage: eval:assistant:compare --baseline old/summary.json --candidate new/summary.json
Repeat --baseline and --candidate to pool independent saved runs.
Prints JSON with candidate-minus-baseline error counts and rates.
Exit codes: 0 descriptive comparison, 1 limited evidence, 2 invalid/incompatible input.
`;

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--help") { console.log(help); return; }
  const files: { baseline: string[]; candidate: string[] } = { baseline: [], candidate: [] };
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    const file = args[i + 1];
    if ((flag !== "--baseline" && flag !== "--candidate") || !file || file.startsWith("--")) throw new Error(help);
    files[flag === "--baseline" ? "baseline" : "candidate"].push(file);
  }
  const seen = new Set<string>();
  async function load(paths: string[]) {
    const summaries: unknown[] = [];
    for (const path of paths) {
      const canonical = await realpath(path);
      if (seen.has(canonical)) throw new Error("A summary file was supplied more than once; repeats must be independent runs");
      seen.add(canonical);
      summaries.push(JSON.parse(await readFile(canonical, "utf8")));
    }
    return summaries;
  }
  const result = compareSummaries(await load(files.baseline), await load(files.candidate));
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.status === "incompatible" ? 2 : result.status === "limited-evidence" ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Invalid comparison input");
  process.exitCode = 2;
});