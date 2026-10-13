import type { ArticleInput } from "../lib/knowledgeIngest";

// Codes are strings because leading zeros are significant.
export const SYNCHRONY_PROMO_TERMS = [
  { months: 6, code: "000", processingFee: "No Fee" },
  { months: 12, code: "002", processingFee: "5%" },
  { months: 18, code: "118", processingFee: "8.54%" },
  { months: 24, code: "124", processingFee: "11.5%" },
] as const;

export const SYNCHRONY_PROCESSING_STANDARD: ArticleInput = {
  title: "O'Bryan Auto Repair - Synchrony Promo Codes & Processing Fees",
  source: "Standard",
  category: "Operations",
  groupKey: null,
  summary: "Synchrony processing: 6 months, code 000, no fee; 12 months, code 002, 5%; 18 months, code 118, 8.54%; 24 months, code 124, 11.5%. Terms longer than 6 months must be charged the listed processing fee.",
  body: `# Synchrony Promo Codes & Processing Fees

## Required fee rule

For any Synchrony term longer than 6 months, we must charge the listed processing fee (admin fee). The 6-month term has no processing fee.

## Terms, promo codes and admin fees

${SYNCHRONY_PROMO_TERMS.map((term) =>
  `- ${term.months}-month term: promo code ${term.code}; admin / processing fee: ${term.processingFee}.`
).join("\n")}

Enter promo codes exactly as listed. Preserve the leading zeros in 000 and 002.

Search reference: Synchrony financing, Synchrony processing, promotional codes, promo codes, payment terms, admin fee, processing fee, 6 month, 12 month, 18 month, 24 month.
`,
};
