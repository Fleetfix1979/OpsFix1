import assert from "node:assert/strict";
import test from "node:test";
import extractedPages from "./stellarEcManualPages.json";
import { citedEcManualPdfPage, STELLAR_EC_MANUALS } from "./applyStellarEcCraneManuals";

const files = [
  "stellar-ec-series-troubleshooting-pn125131-rev1.pdf",
  "stellar-ec3200-owners-manual.pdf",
  "stellar-ec-series-owners-manual.pdf",
] as const;

test("indexed citations open the correct PDF page in all three manuals", () => {
  for (const [index, file] of files.entries()) {
    const title = STELLAR_EC_MANUALS[index]!.title;
    for (const page of extractedPages[file]) {
      assert.deepEqual(
        citedEcManualPdfPage({
          title,
          source: "Manual",
          heading: `${title} — printed page ${page.printedPage}: ${page.title}`,
        }),
        {
          pdfPage: page.pdfPage,
          pdfPageUrl: `manuals/${file}#page=${page.pdfPage}`,
        },
      );
    }
  }
});

test("generic citations and non-page manual sections have no PDF-page action", () => {
  const title = STELLAR_EC_MANUALS[0]!.title;
  const heading = `${title} — printed page 4: ${extractedPages[files[0]][3]!.title}`;
  assert.equal(citedEcManualPdfPage({ title, source: "Standard", heading }), undefined);
  assert.equal(citedEcManualPdfPage({ title: "Other manual", source: "Manual", heading }), undefined);
  assert.equal(citedEcManualPdfPage({ title, source: "Manual", heading: `${title} — Controls` }), undefined);
});