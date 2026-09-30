from pathlib import Path
import fitz

sources = {
    "troubleshooting": Path("attached_assets/EC_Series_Crane_Troubleshooting-125131Rev1_1790783074586.pdf"),
    "ec3200": Path("attached_assets/EC3200_201303_1790783074587.pdf"),
    "ec-series": Path("attached_assets/ECSeries_201305_1790783074587.pdf"),
}
root = Path(".agents/outputs/stellar-ec-manuals")
for name, source in sources.items():
    out = root / name
    out.mkdir(parents=True, exist_ok=True)
    document = fitz.open(source)
    print(name, "pages", len(document))
    for i, page in enumerate(document):
        text = page.get_text()
        (out / f"page-{i + 1:02d}.txt").write_text(text, encoding="utf-8")
        print(f"{i + 1:02d} {len(text):5d} {text[:70].strip().replace(chr(10), ' ')}")
        if i < 3 or (i < 10 and len(text) < 120):
            page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False).save(
                out / f"page-{i + 1:02d}.png"
            )