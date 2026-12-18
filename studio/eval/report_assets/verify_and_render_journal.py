# -*- coding: utf-8 -*-
import pathlib
import fitz

ROOT = pathlib.Path(__file__).resolve().parents[3]
PDF_PATH = ROOT / "金融计量学结课报告.pdf"
MD_PATH = ROOT / "金融计量学结课报告.md"
DOCX_PATH = ROOT / "金融计量学结课报告.docx"
OUT_DIR = ROOT / "studio" / "eval" / "report_assets" / "rendered_journal"

OUT_DIR.mkdir(parents=True, exist_ok=True)
for old in OUT_DIR.glob("page-*.png"):
    old.unlink()

doc = fitz.open(str(PDF_PATH))
non_black_txt = []
non_black_draw = []
issues = []
all_text = []

for i, p in enumerate(doc, 1):
    pix = p.get_pixmap(dpi=150)
    pix.save(str(OUT_DIR / f"page-{i:02d}.png"))
    txt = p.get_text("text")
    all_text.append(txt)
    if len(txt.strip()) < 30:
        issues.append((i, "blank/thin"))
    for bad in ("`", "<it>", "<b>", "_{", "^{"):
        if bad in txt:
            issues.append((i, f"raw_markup:{bad}"))
    for b in p.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l.get("spans", []):
                if s["text"].strip() and s["color"] != 0:
                    non_black_txt.append((i, hex(s["color"]), s["text"][:20]))
    for d in p.get_drawings():
        for k in ("color", "fill"):
            c = d.get(k)
            if c is not None and not (all(v <= 0.01 for v in c) or all(v >= 0.99 for v in c)):
                non_black_draw.append((i, k, c))

full = "\n".join(all_text)
md = MD_PATH.read_text(encoding="utf-8")
body = md.split("## 参考文献")[0]
authors = [
    "陈强", "邹文理", "Abadie", "Ang", "Borusyak", "Breusch", "Chen", "Corrado",
    "Cowan", "Engle", "Fama", "Fisman", "Foucault", "Glosten", "Gosset", "Gu",
    "Hansen", "Hausman", "Kaplanski", "Kupiec", "Lind", "MacKinlay", "McDonald",
    "Nelson", "Newey", "Petersen", "Rosenbaum", "Tobin", "White", "Zhou",
]
uncited = [a for a in authors if a not in body]

print(f"DOCX size: {DOCX_PATH.stat().st_size:,} B")
print(f"PDF  size: {PDF_PATH.stat().st_size:,} B, pages={len(doc)}, bookmarks={len(doc.get_toc())}")
print(f"MD   size: {MD_PATH.stat().st_size:,} B")
print(f"PDF non-black text spans: {len(non_black_txt)}")
print(f"PDF non-black vector drawings: {len(non_black_draw)}")
print(f"PDF text/blank issues: {issues}")
print(f"Sig stars intact (*** p<0.01): {'*** p<0.01' in full}")
print(f"Bibliography 1-to-1 check ({len(authors)}/30): uncited={uncited}")
print(f"Rendered PNGs: {len(list(OUT_DIR.glob('page-*.png')))} in {OUT_DIR}")
