"""Regenerate the page text from the supplied PDFs (not OCR for image-only diagrams).

Run from the workspace root: python .agents/scripts/extract-ec-manuals.py
Review the extracted page text against the PDFs before using it for service.
"""
import json
import re
from pathlib import Path
import pymupdf

pdf_root = Path("artifacts/operating-system/public/manuals")
output = Path("artifacts/api-server/src/restore/stellarEcManualPages.json")
sources = [
    ("stellar-ec-series-troubleshooting-pn125131-rev1.pdf", 6, 17),
    ("stellar-ec3200-owners-manual.pdf", 4, 27),
    ("stellar-ec-series-owners-manual.pdf", 4, 26),
]
# The cylinder fault tables mix text and illustrations. These rows were
# checked against rendered printed pages 15–17; the image details are NOT
# interpreted. Keep the original PDF linked for component identification.
cylinder_tables = {
    15: """Hydraulic Cylinder Issues — EC3200 through EC6000
Hydraulic oil pushing up through vented fill cap:
1. Reservoir filled with hydraulic oil while a cylinder was partially extended.
2. Operating the crane on an uneven surface allowing oil to fill to one side of the reservoir.
3. Moisture/water entering the reservoir through a cracked or damaged fill cap.

Problem: Cylinder drifts downward. Possible causes:
- Maladjusted or weak counterbalance / holding valves.
- Hydraulic fluid leaking past solenoid or spool valve.
- Hydraulic fluid leaking through cylinder rod wiper seal due to age, heat, wear, or side loading.
See original PDF for photographs and seal labels.""",
    16: """Hydraulic Cylinder Issues — EC3200 through EC6000
Problem: Cylinder drifts downward (continued). Possible causes:
- Overheated or weather-impacted rod wiper seal; the photo caption describes a brittle, cracked seal.
- Constant side loading of the cylinder or cylinder alignment on the equipment.
See original PDF for photographs and rod wear illustration.""",
    17: """Hydraulic Cylinder Issues — EC3200 through EC6000
Problem: Cylinder will not lift the rated capacity. Possible causes:
- Hydraulic system relief pressure set too low.
- Worn or damaged cylinder piston seals caused by contaminated hydraulic fluid.

Problem: Cylinder rod extends outward while idle, or not being operated. Possible causes:
- Air in the hydraulic system.
- Extreme cold weather.
- Back pressure created by plugged filter screen, hydraulic reservoir fill caps, or collapsed hydraulic return hoses.

Problem: Sluggish operation when first operating the cylinder without allowing the hydraulic system to warm up. Possible cause:
- Hydraulic oil viscosity too high, or pour point too high at starting temperature.

Problem: Cylinder operation is jerky or excessive vibration. Possible cause:
- Air in the hydraulic system.
See original PDF for photographs and full fault table.""",
}
pages_by_file = {}
for filename, offset, last_printed in sources:
    document = pymupdf.open(pdf_root / filename)
    pages = []
    for printed in range(1, last_printed + 1):
        page = document[printed + offset - 1]
        text = page.get_text(sort=True)
        # Strip the repeated footer. Preserve wording, line breaks, and table
        # text rather than synthesizing relationships between diagram labels.
        text = re.sub(
            r"(?:Page\s+\d+\s*\|\s*Stellar®|Stellar®[^\n]*\|\s*Page\s+\d+)[^\n]*",
            "",
            text,
        )
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text).strip()
        title = next((line.strip() for line in text.splitlines() if len(line.strip()) > 4), "")
        if filename.startswith("stellar-ec-series-troubleshooting") and printed in cylinder_tables:
            text = cylinder_tables[printed]
            title = "Hydraulic Cylinder Issues — symptom / possible cause table"
        if filename == "stellar-ec3200-owners-manual.pdf" and printed == 10:
            text = ""
            title = "Control Kit PN 42804 diagram"
        # Vector diagrams and large decal sheets extract as thousands of
        # duplicated letterforms; very short pages are image-only.
        if len(text) < 200 or len(text) > 10000:
            pages.append({
                "printedPage": printed,
                "pdfPage": printed + offset,
                "title": title[:110] or "Illustration / diagram",
                "text": "",
            })
        else:
            pages.append({
                "printedPage": printed,
                "pdfPage": printed + offset,
                "title": title[:110],
                "text": text,
            })
    pages_by_file[filename] = pages
output.write_text(json.dumps(pages_by_file, ensure_ascii=False, indent=2) + "\n")
print(f"Wrote {output} ({output.stat().st_size} bytes)")