from pathlib import Path
import fitz

source = Path("attached_assets/3200manual11-1-98_1790782837792.pdf")
output = Path(".agents/outputs/stellar-3200-manual")
output.mkdir(parents=True, exist_ok=True)
document = fitz.open(source)
for number, page in enumerate(document, start=1):
    image = page.get_pixmap(matrix=fitz.Matrix(1.6, 1.6), alpha=False)
    image.save(output / f"page-{number:02d}.png")
    (output / f"page-{number:02d}.txt").write_text(page.get_text(), encoding="utf-8")
    print(number, len(page.get_text()), page.get_images(full=True).__len__())