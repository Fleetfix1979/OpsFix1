import { seedArticleByDomain, type ArticleInput } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { compressionTraining } from "./diagnosticTraining/compression";
import { voltageDropTraining } from "./diagnosticTraining/voltageDrop";
import { coolingPressureTraining } from "./diagnosticTraining/coolingPressure";
import { parasiticDrawTraining } from "./diagnosticTraining/parasiticDraw";
import { injectorReturnTraining } from "./diagnosticTraining/injectorReturn";

const referenceStatus = `**Training reference, not a vehicle-specific service procedure or a new company pay/operating policy.** These general guides are based on the linked tool-manufacturer references. The exact vehicle/engine service information and the equipment instructions take priority. If specifications, compatible equipment, or safe setup cannot be confirmed, stop and obtain them before testing.`;

export const DIAGNOSTIC_TEST_TRAINING_ARTICLES: ArticleInput[] = [
  compressionTraining,
  voltageDropTraining,
  coolingPressureTraining,
  parasiticDrawTraining,
  injectorReturnTraining,
].map((article) => ({
  ...article,
  source: "Training Reference",
  category: "Technical",
  groupKey: "technicians",
  body: `# ${article.title}\n\n${referenceStatus}\n\n${article.body}`,
}));

// Each reference is inserted once for O'Bryan; later manager edits survive
// startup and repeated publishing without rechunking or content resets.
export async function maybeApplyDiagnosticTestTraining(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    let created = 0;
    for (const article of DIAGNOSTIC_TEST_TRAINING_ARTICLES) {
      const seeded = await seedArticleByDomain("obryanautorepair.com", article);
      if (!seeded) return;
      if (seeded.created) created++;
    }
    if (created) {
      logger.info({ created }, "Diagnostic test training references added");
    }
  } catch (err) {
    logger.error({ err }, "Diagnostic test training ingestion failed");
  }
}
