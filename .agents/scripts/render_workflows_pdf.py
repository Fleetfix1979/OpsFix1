from pathlib import Path

import fitz


PDF = Path("attached_assets/Workflows_-_Google_Docs_1790133639910.pdf")
OUTPUT = Path(".agents/outputs/workflows-pdf")
OUTPUT.mkdir(parents=True, exist_ok=True)

document = fitz.open(PDF)
print(f"pages={document.page_count}")

for index, page in enumerate(document):
    page_number = index + 1
    text = page.get_text("text")
    (OUTPUT / f"page-{page_number:03d}.txt").write_text(text, encoding="utf-8")
    pixmap = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
    pixmap.save(OUTPUT / f"page-{page_number:03d}.png")
    print(
        f"page={page_number} width={page.rect.width:.0f} "
        f"height={page.rect.height:.0f} text_chars={len(text)}"
    )