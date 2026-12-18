# -*- coding: utf-8 -*-
r"""
Strict Chinese Academic Paper Standard (《经济研究》/《金融研究》/ 中南财经政法大学研究生课程论文规范)
combined with restrained Swiss International Editorial Typography.

Deliverables generated:
  1) ./金融计量学结课报告.docx
  2) ./金融计量学结课报告.md  (exact synchronized academic Markdown edition)
"""
import json
import pathlib
import re
import zipfile
import docx
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

ROOT = pathlib.Path(__file__).resolve().parents[3]
ASSETS = ROOT / "studio" / "eval" / "report_assets"
SHOWCASE = ROOT / "studio" / "eval" / "showcase"
DOCX_OUT = ROOT / "金融计量学结课报告.docx"
MD_OUT = ROOT / "金融计量学结课报告.md"
RESULTS_JSON = ROOT / "studio" / "eval" / "fe-exam-30-results.json"

# Restrained Swiss Academic Palette
HEX_INK = "111315"
HEX_VERM = "B91C1C"      # Deep scholarly vermilion-crimson accent
HEX_TEAL = "0F6B5B"      # Analytical pine teal
HEX_SLATE = "4A5568"
HEX_PAPER = "F6F6F3"
HEX_LINE = "D4D6D9"
HEX_TEAL_BG = "F1F7F5"
HEX_VERM_BG = "FCF4F4"

RGB_INK = RGBColor(0x11, 0x13, 0x15)
RGB_VERM = RGBColor(0xB9, 0x1C, 0x1C)
RGB_TEAL = RGBColor(0x0F, 0x6B, 0x5B)
RGB_SLATE = RGBColor(0x4A, 0x55, 0x68)

# A4 portrait margins: Top/Bottom 2.4cm, Left/Right 2.4cm -> Content width 16.2cm = 9184 DXA
CONTENT_CM = 16.2
CONTENT_DXA = int(round(16.2 / 2.54 * 1440))

MD_LINES = []


# =====================================================================
# OOXML Precision Typography & Layout Helpers
# =====================================================================
def set_run_font(run, cn="SimSun", latin="Times New Roman", size_pt=10.5, bold=False, italic=False, color=RGB_INK, sup=False, sub=False):
    run.font.name = latin
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    if sup:
        run.font.superscript = True
    if sub:
        run.font.subscript = True
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), latin)
    rFonts.set(qn("w:hAnsi"), latin)
    rFonts.set(qn("w:eastAsia"), cn)
    rFonts.set(qn("w:cs"), latin)


def set_style_font(style, cn="SimSun", latin="Times New Roman", size_pt=10.5, bold=False, color=RGB_INK):
    style.font.name = latin
    style.font.size = Pt(size_pt)
    style.font.bold = bold
    style.font.color.rgb = color
    rPr = style._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), latin)
    rFonts.set(qn("w:hAnsi"), latin)
    rFonts.set(qn("w:eastAsia"), cn)
    rFonts.set(qn("w:cs"), latin)


def set_section_page_num_format(section, fmt="decimal", start=1):
    sectPr = section._sectPr
    for old in sectPr.findall(qn("w:pgNumType")):
        sectPr.remove(old)
    el = OxmlElement("w:pgNumType")
    el.set(qn("w:fmt"), fmt)
    if start is not None:
        el.set(qn("w:start"), str(start))
    sectPr.append(el)


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    for old in tcPr.findall(qn("w:shd")):
        tcPr.remove(old)
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>'))


def set_cell_margins(cell, top=65, bottom=65, left=95, right=95):
    tcPr = cell._tc.get_or_add_tcPr()
    for old in tcPr.findall(qn("w:tcMar")):
        tcPr.remove(old)
    tcPr.append(parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f'</w:tcMar>'
    ))


def set_cell_borders(cell, top=None, bottom=None, left=None, right=None):
    tcPr = cell._tc.get_or_add_tcPr()
    for old in tcPr.findall(qn("w:tcBorders")):
        tcPr.remove(old)
    parts = []
    for side, spec in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        if spec is None:
            parts.append(f'<w:{side} w:val="none" w:sz="0" w:space="0" w:color="auto"/>')
        else:
            val, sz, col = spec
            parts.append(f'<w:{side} w:val="{val}" w:sz="{sz}" w:space="0" w:color="{col}"/>')
    tcPr.append(parse_xml(f'<w:tcBorders {nsdecls("w")}>{"".join(parts)}</w:tcBorders>'))


def set_table_borders_none(table):
    tblPr = table._tbl.tblPr
    for old in tblPr.findall(qn("w:tblBorders")):
        tblPr.remove(old)
    tblPr.append(parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '</w:tblBorders>'
    ))


def set_table_fixed_widths(table, col_dxa_list):
    total_w = sum(col_dxa_list)
    tblPr = table._tbl.tblPr
    for tag in ("w:tblW", "w:tblLayout"):
        for old in tblPr.findall(qn(tag)):
            tblPr.remove(old)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="{total_w}" w:type="dxa"/>'))
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))
    for old in table._tbl.findall(qn("w:tblGrid")):
        table._tbl.remove(old)
    grid = OxmlElement("w:tblGrid")
    for w in col_dxa_list:
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(w))
        grid.append(gc)
    tblPr.addnext(grid)
    for row in table.rows:
        for cell, w in zip(row.cells, col_dxa_list):
            tcPr = cell._tc.get_or_add_tcPr()
            for old in tcPr.findall(qn("w:tcW")):
                tcPr.remove(old)
            tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{w}" w:type="dxa"/>'))


def set_row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    if trPr.find(qn("w:cantSplit")) is None:
        trPr.append(OxmlElement("w:cantSplit"))


def set_row_header(row):
    trPr = row._tr.get_or_add_trPr()
    if trPr.find(qn("w:tblHeader")) is None:
        trPr.append(OxmlElement("w:tblHeader"))


def set_para_border(para, bottom=None, top=None, left=None):
    pPr = para._p.get_or_add_pPr()
    for old in pPr.findall(qn("w:pBdr")):
        pPr.remove(old)
    parts = []
    for side, spec in [("top", top), ("bottom", bottom), ("left", left)]:
        if spec:
            val, sz, space, col = spec
            parts.append(f'<w:{side} w:val="{val}" w:sz="{sz}" w:space="{space}" w:color="{col}"/>')
    if parts:
        pPr.append(parse_xml(f'<w:pBdr {nsdecls("w")}>{"".join(parts)}</w:pBdr>'))


def add_field(para, instr_text, font_size=9.0, color=RGB_INK, cn="SimSun", latin="Times New Roman", placeholder="1"):
    r1 = para.add_run()
    set_run_font(r1, cn=cn, latin=latin, size_pt=font_size, color=color)
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    r1._r.append(fld1)

    r2 = para.add_run()
    set_run_font(r2, cn=cn, latin=latin, size_pt=font_size, color=color)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {instr_text} "
    r2._r.append(instr)

    r3 = para.add_run()
    set_run_font(r3, cn=cn, latin=latin, size_pt=font_size, color=color)
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "separate")
    r3._r.append(fld2)

    r4 = para.add_run(placeholder)
    set_run_font(r4, cn=cn, latin=latin, size_pt=font_size, color=color)

    r5 = para.add_run()
    set_run_font(r5, cn=cn, latin=latin, size_pt=font_size, color=color)
    fld3 = OxmlElement("w:fldChar")
    fld3.set(qn("w:fldCharType"), "end")
    r5._r.append(fld3)


def _emit_sub_sup(para, text, size_pt, color, cn, latin, bold=False, italic=False):
    parts = re.split(r"(\^\{[^}]+\}|_\{[^}]+\})", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("^{") and part.endswith("}"):
            r = para.add_run(part[2:-1])
            set_run_font(r, cn=cn, latin=latin, size_pt=size_pt, bold=bold, italic=italic, color=color, sup=True)
        elif part.startswith("_{") and part.endswith("}"):
            r = para.add_run(part[2:-1])
            set_run_font(r, cn=cn, latin=latin, size_pt=size_pt, bold=bold, italic=italic, color=color, sub=True)
        else:
            r = para.add_run(part)
            set_run_font(r, cn=cn, latin=latin, size_pt=size_pt, bold=bold, italic=italic, color=color)


def add_academic_runs(para, text, size_pt=10.5, color=RGB_INK, cn="SimSun", latin="Times New Roman"):
    """
    Safe inline academic markup parser (NEVER breaks on asterisks in y* or *** p<0.01):
      - **bold**       (may contain nested `code` or ^{sup}/_{sub})
      - <it>italic</it> (for journal titles or mathematical variables)
      - `code`         (Consolas subtle slate/teal identifier, supports ^{sup}/_{sub})
      - ^{sup}, _{sub} (true Word superscript/subscript)
    """
    tokens = re.split(r"(\*\*[^*]+\*\*|<it>[^<]+</it>|`[^`]+`)", text)
    for tok in tokens:
        if not tok:
            continue
        if tok.startswith("**") and tok.endswith("**"):
            inner = tok[2:-2]
            for st in re.split(r"(`[^`]+`)", inner):
                if not st:
                    continue
                if st.startswith("`") and st.endswith("`"):
                    _emit_sub_sup(para, st[1:-1], max(8.0, size_pt - 1.0), RGB_INK, "SimSun", "Consolas", bold=True, italic=False)
                else:
                    _emit_sub_sup(para, st, size_pt, color, cn, latin, bold=True, italic=False)
        elif tok.startswith("<it>") and tok.endswith("</it>"):
            _emit_sub_sup(para, tok[4:-5], size_pt, color, cn, latin, bold=False, italic=True)
        elif tok.startswith("`") and tok.endswith("`"):
            _emit_sub_sup(para, tok[1:-1], max(7.8, size_pt - 1.1), RGB_TEAL, "SimSun", "Consolas", bold=False, italic=False)
        else:
            _emit_sub_sup(para, tok, size_pt, color, cn, latin, bold=False, italic=False)


def md_clean(text):
    t = re.sub(r"<it>([^<]+)</it>", r"*\1*", text)
    t = re.sub(r"\^\{([^}]+)\}", r"<sup>\1</sup>", t)
    t = re.sub(r"_\{([^}]+)\}", r"<sub>\1</sub>", t)
    return t


def configure_running_hf(section, header_text, footer_fmt="arabic", show_first_page=True):
    section.different_first_page_header_footer = (not show_first_page)
    section.header.is_linked_to_previous = False
    section.footer.is_linked_to_previous = False

    hp = section.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    hp.paragraph_format.space_before = Pt(0)
    hp.paragraph_format.space_after = Pt(4)
    set_para_border(hp, bottom=("single", 6, 4, HEX_INK))
    hr = hp.add_run(header_text)
    set_run_font(hr, cn="SimSun", latin="Times New Roman", size_pt=9.0, color=RGB_SLATE)

    fp = section.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fp.paragraph_format.space_before = Pt(4)
    fp.paragraph_format.space_after = Pt(0)
    set_para_border(fp, top=("single", 4, 4, HEX_LINE))
    if footer_fmt == "roman":
        r_l = fp.add_run("—  ")
        set_run_font(r_l, cn="SimSun", latin="Times New Roman", size_pt=9.0, color=RGB_SLATE)
        add_field(fp, "PAGE", font_size=9.0, color=RGB_INK, placeholder="I")
        r_r = fp.add_run("  —")
        set_run_font(r_r, cn="SimSun", latin="Times New Roman", size_pt=9.0, color=RGB_SLATE)
    else:
        r_l = fp.add_run("第 ")
        set_run_font(r_l, cn="SimSun", latin="Times New Roman", size_pt=9.0, color=RGB_INK)
        add_field(fp, "PAGE", font_size=9.0, color=RGB_INK, placeholder="1")
        r_r = fp.add_run(" 页")
        set_run_font(r_r, cn="SimSun", latin="Times New Roman", size_pt=9.0, color=RGB_INK)


# =====================================================================
# Academic Structural Components
# =====================================================================
def add_body(doc, text, indent=True, space_after=4.5, md=True):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(space_after)
    pf.line_spacing = 1.45
    if indent:
        pf.first_line_indent = Pt(21)  # Strict 2 Chinese chars at 10.5pt (五号)
    add_academic_runs(p, text, size_pt=10.5, color=RGB_INK, cn="SimSun", latin="Times New Roman")
    if md:
        MD_LINES.append(md_clean(text) + "\n")
    return p


def add_item(doc, lead_bold, text, md=True):
    """Formal academic indented item (no garish icons, clean 2-char indent)."""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.left_indent = Cm(0.74)
    pf.first_line_indent = Cm(-0.37)
    pf.space_before = Pt(0)
    pf.space_after = Pt(3.5)
    pf.line_spacing = 1.42
    rm = p.add_run("•  ")
    set_run_font(rm, cn="SimSun", latin="Times New Roman", size_pt=9.5, bold=True, color=RGB_VERM)
    if lead_bold:
        add_academic_runs(p, f"**{lead_bold}**", size_pt=10.2, color=RGB_INK, cn="SimSun", latin="Times New Roman")
    add_academic_runs(p, text, size_pt=10.2, color=RGB_INK, cn="SimSun", latin="Times New Roman")
    if md:
        MD_LINES.append(md_clean(f"- **{lead_bold}**{text}" if lead_bold else f"- {text}"))
    return p


def add_h1(doc, text, page_break=True):
    p = doc.add_paragraph(style="Heading 1")
    pf = p.paragraph_format
    pf.page_break_before = page_break
    pf.space_before = Pt(6 if page_break else 14)
    pf.space_after = Pt(8)
    pf.keep_with_next = True
    set_para_border(p, bottom=("single", 12, 5, HEX_INK), left=("single", 24, 8, HEX_VERM))
    r = p.add_run(text)
    set_run_font(r, cn="Microsoft YaHei", latin="Times New Roman", size_pt=14.0, bold=True, color=RGB_INK)
    MD_LINES.append(f"\n---\n\n## {text}\n")
    return p


def add_h2(doc, text):
    p = doc.add_paragraph(style="Heading 2")
    pf = p.paragraph_format
    pf.space_before = Pt(11)
    pf.space_after = Pt(5)
    pf.keep_with_next = True
    set_para_border(p, bottom=("single", 4, 3, HEX_LINE))
    r = p.add_run(text.replace("`", ""))
    set_run_font(r, cn="Microsoft YaHei", latin="Times New Roman", size_pt=11.8, bold=True, color=RGB_INK)
    MD_LINES.append(f"\n### {text}\n")
    return p


def add_h3(doc, text):
    p = doc.add_paragraph(style="Heading 3")
    pf = p.paragraph_format
    pf.space_before = Pt(8)
    pf.space_after = Pt(3.5)
    pf.keep_with_next = True
    r = p.add_run(text.replace("`", ""))
    set_run_font(r, cn="Microsoft YaHei", latin="Times New Roman", size_pt=10.5, bold=True, color=RGB_TEAL)
    MD_LINES.append(f"\n#### {text}\n")
    return p


def add_numbered_equation(doc, eq_num, eq_lines, symbol_def, md_latex=None):
    """Academic display equation with centered math and right-aligned (k) numbering + symbol legend."""
    tbl = doc.add_table(rows=1, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(tbl)
    eq_w = int(CONTENT_DXA * 0.88)
    set_table_fixed_widths(tbl, [eq_w, CONTENT_DXA - eq_w])
    row = tbl.rows[0]
    set_row_cant_split(row)

    c0, c1 = row.cells[0], row.cells[1]
    set_cell_shading(c0, HEX_PAPER)
    set_cell_shading(c1, HEX_PAPER)
    set_cell_borders(c0, top=("single", 4, HEX_LINE), bottom=("single", 4, HEX_LINE), left=("single", 12, HEX_TEAL))
    set_cell_borders(c1, top=("single", 4, HEX_LINE), bottom=("single", 4, HEX_LINE), right=("single", 4, HEX_LINE))
    set_cell_margins(c0, top=75, bottom=75, left=140, right=60)
    set_cell_margins(c1, top=75, bottom=75, left=20, right=100)
    c0.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    c1.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    for idx, line in enumerate(eq_lines):
        p = c0.paragraphs[0] if idx == 0 else c0.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(2 if idx < len(eq_lines) - 1 else 0)
        p.paragraph_format.line_spacing = 1.25
        add_academic_runs(p, line, size_pt=10.0, color=RGB_INK, cn="SimSun", latin="Times New Roman")

    p_num = c1.paragraphs[0]
    p_num.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_num.paragraph_format.space_before = Pt(0)
    p_num.paragraph_format.space_after = Pt(0)
    rn = p_num.add_run(f"({eq_num})")
    set_run_font(rn, cn="SimSun", latin="Times New Roman", size_pt=10.0, color=RGB_INK)

    if symbol_def:
        ps = doc.add_paragraph()
        ps.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        ps.paragraph_format.space_before = Pt(3)
        ps.paragraph_format.space_after = Pt(5.5)
        ps.paragraph_format.line_spacing = 1.38
        ps.paragraph_format.first_line_indent = Pt(0)
        add_academic_runs(ps, symbol_def, size_pt=9.5, color=RGB_SLATE, cn="SimSun", latin="Times New Roman")
    else:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(4)

    if md_latex:
        MD_LINES.append(f"\n$$\n{md_latex} \\tag{{{eq_num}}}\n$$\n")
    else:
        MD_LINES.append("\n```\n" + "\n".join(eq_lines) + f"    ({eq_num})\n```\n")
    if symbol_def:
        MD_LINES.append(md_clean(symbol_def) + "\n")


def add_academic_callout(doc, label, body_text, accent="teal", md=True):
    hex_bar = HEX_TEAL if accent == "teal" else HEX_VERM
    hex_bg = HEX_TEAL_BG if accent == "teal" else HEX_VERM_BG
    rgb_lbl = RGB_TEAL if accent == "teal" else RGB_VERM

    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(tbl)
    set_table_fixed_widths(tbl, [CONTENT_DXA])
    row = tbl.rows[0]
    set_row_cant_split(row)
    cell = row.cells[0]
    set_cell_shading(cell, hex_bg)
    set_cell_borders(cell, left=("single", 18, hex_bar), top=("single", 4, HEX_LINE), bottom=("single", 4, HEX_LINE), right=("single", 4, HEX_LINE))
    set_cell_margins(cell, top=85, bottom=85, left=140, right=125)

    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.40
    rl = p.add_run(f"【{label}】")
    set_run_font(rl, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.5, bold=True, color=rgb_lbl)
    add_academic_runs(p, body_text, size_pt=9.5, color=RGB_INK, cn="SimSun", latin="Times New Roman")

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)

    if md:
        MD_LINES.append(md_clean(f"\n> **{label}**：{body_text}\n"))


def add_three_line_table(doc, tbl_num, title_str, headers, rows_data, col_weights, alignments=None, note_str=None, source_str=None, font_size=8.6, zebra=False):
    """Strict Chinese Academic Three-Line Table: centered bold title ABOVE, 1.5pt/0.75pt/1.5pt rules, ZERO vertical rules, 小五 note & source BELOW."""
    pt = doc.add_paragraph()
    pt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pt.paragraph_format.space_before = Pt(8)
    pt.paragraph_format.space_after = Pt(4)
    pt.paragraph_format.keep_with_next = True
    r_n = pt.add_run(f"表 {tbl_num}  ")
    set_run_font(r_n, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.8, bold=True, color=RGB_INK)
    r_t = pt.add_run(title_str)
    set_run_font(r_t, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.8, bold=True, color=RGB_INK)

    total_w = sum(col_weights)
    col_dxa = [int(round(w / total_w * CONTENT_DXA)) for w in col_weights]
    col_dxa[-1] += CONTENT_DXA - sum(col_dxa)

    tbl = doc.add_table(rows=1 + len(rows_data), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(tbl)
    set_table_fixed_widths(tbl, col_dxa)

    align_map = {"L": WD_ALIGN_PARAGRAPH.LEFT, "C": WD_ALIGN_PARAGRAPH.CENTER, "R": WD_ALIGN_PARAGRAPH.RIGHT}
    aligns = [align_map[a] for a in (alignments or ["L"] * len(headers))]

    # Repeating header row: top 1.5pt (sz=12), bottom 0.75pt (sz=6)
    hdr_row = tbl.rows[0]
    set_row_header(hdr_row)
    set_row_cant_split(hdr_row)
    for j, htxt in enumerate(headers):
        cell = hdr_row.cells[j]
        set_cell_borders(cell, top=("single", 12, HEX_INK), bottom=("single", 6, HEX_INK))
        set_cell_margins(cell, top=60, bottom=60, left=65, right=65)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = aligns[j]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(htxt)
        set_run_font(r, cn="Microsoft YaHei", latin="Times New Roman", size_pt=font_size, bold=True, color=RGB_INK)

    # Data rows: bottom border 1.5pt (sz=12) on last row ONLY, ZERO vertical rules
    n_rows = len(rows_data)
    for i, rdata in enumerate(rows_data):
        row = tbl.rows[i + 1]
        set_row_cant_split(row)
        is_last = (i == n_rows - 1)
        bg = HEX_PAPER if (zebra and i % 2 == 1) else None
        for j, val in enumerate(rdata):
            cell = row.cells[j]
            if bg:
                set_cell_shading(cell, bg)
            if is_last:
                set_cell_borders(cell, bottom=("single", 12, HEX_INK))
            else:
                set_cell_borders(cell)
            set_cell_margins(cell, top=46, bottom=46, left=65, right=65)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = aligns[j]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.18
            sval = str(val)
            clr = RGB_INK
            if sval.startswith("PASS") or sval == "14/14 PASS":
                clr = RGB_TEAL
            elif "瑕疵" in sval or "FP" in sval or sval in ("86.7", "88.0"):
                clr = RGB_VERM
            add_academic_runs(p, sval, size_pt=font_size, color=clr, cn="SimSun", latin="Times New Roman")

    # Table Note & Source below table (小五 8.5pt–9pt)
    if note_str:
        pn = doc.add_paragraph()
        pn.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pn.paragraph_format.space_before = Pt(3)
        pn.paragraph_format.space_after = Pt(2 if source_str else 7)
        pn.paragraph_format.line_spacing = 1.25
        add_academic_runs(pn, f"**注：**{note_str}", size_pt=8.5, color=RGB_SLATE, cn="SimSun", latin="Times New Roman")
    if source_str:
        ps = doc.add_paragraph()
        ps.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        ps.paragraph_format.space_before = Pt(0)
        ps.paragraph_format.space_after = Pt(7)
        ps.paragraph_format.line_spacing = 1.25
        add_academic_runs(ps, f"**数据来源：**{source_str}", size_pt=8.5, color=RGB_SLATE, cn="SimSun", latin="Times New Roman")
    if not note_str and not source_str:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(6)

    # Synchronized Markdown
    MD_LINES.append(f"\n**表 {tbl_num}  {md_clean(title_str)}**\n")
    MD_LINES.append("| " + " | ".join(headers) + " |")
    sep = [":---" if a == "L" else (":---:" if a == "C" else "---:") for a in (alignments or ["L"] * len(headers))]
    MD_LINES.append("| " + " | ".join(sep) + " |")
    for rdata in rows_data:
        MD_LINES.append("| " + " | ".join(md_clean(str(v)).replace("\n", " ") for v in rdata) + " |")
    if note_str:
        MD_LINES.append(f"\n*注：{md_clean(note_str)}*")
    if source_str:
        MD_LINES.append(f"*数据来源：{md_clean(source_str)}*\n")
    else:
        MD_LINES.append("")


def add_figure(doc, img_path, fig_num, caption_text, source_text, width_cm=15.6, framed=False, rel_md_path=None):
    """Academic figure with centered caption BELOW and concise data source beneath (locked together via cantSplit)."""
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(tbl)
    set_table_fixed_widths(tbl, [CONTENT_DXA])
    row = tbl.rows[0]
    set_row_cant_split(row)
    cell = row.cells[0]
    if framed:
        set_cell_borders(cell, top=("single", 6, HEX_LINE), bottom=("single", 6, HEX_LINE),
                         left=("single", 6, HEX_LINE), right=("single", 6, HEX_LINE))
        set_cell_shading(cell, HEX_PAPER)
        set_cell_margins(cell, top=75, bottom=75, left=75, right=75)
    else:
        set_cell_margins(cell, top=25, bottom=25, left=0, right=0)

    p_img = cell.paragraphs[0]
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(0)
    p_img.paragraph_format.space_after = Pt(4)
    p_img.paragraph_format.keep_with_next = True
    p_img.add_run().add_picture(str(img_path), width=Cm(width_cm))

    p_cap = cell.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(2)
    p_cap.paragraph_format.space_after = Pt(1.5)
    p_cap.paragraph_format.line_spacing = 1.24
    rf = p_cap.add_run(f"图 {fig_num}  ")
    set_run_font(rf, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.0, bold=True, color=RGB_INK)
    rc = p_cap.add_run(caption_text.replace("`", ""))
    set_run_font(rc, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.0, bold=True, color=RGB_INK)

    if source_text:
        p_src = cell.add_paragraph()
        p_src.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_src.paragraph_format.space_before = Pt(0)
        p_src.paragraph_format.space_after = Pt(0)
        p_src.paragraph_format.line_spacing = 1.20
        add_academic_runs(p_src, source_text, size_pt=8.2, color=RGB_SLATE, cn="SimSun", latin="Times New Roman")

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(5)

    if rel_md_path:
        MD_LINES.append(f"\n![图 {fig_num} {caption_text}]({rel_md_path})\n\n**图 {fig_num}  {caption_text}**  \n*{md_clean(source_text)}*\n")


# =====================================================================
# Front Matter: Formal Academic Cover + CN/EN Abstracts + Dynamic TOC
# =====================================================================
def build_cover(doc):
    # Top formal academic hairline rule + university banner
    p_u1 = doc.add_paragraph()
    p_u1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_u1.paragraph_format.space_before = Pt(8)
    p_u1.paragraph_format.space_after = Pt(4)
    set_para_border(p_u1, top=("single", 18, 12, HEX_INK))
    ru1 = p_u1.add_run("中 南 财 经 政 法 大 学")
    set_run_font(ru1, cn="Microsoft YaHei", latin="Times New Roman", size_pt=18.0, bold=True, color=RGB_INK)

    p_u2 = doc.add_paragraph()
    p_u2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_u2.paragraph_format.space_before = Pt(0)
    p_u2.paragraph_format.space_after = Pt(6)
    ru2 = p_u2.add_run("ZHONGNAN UNIVERSITY OF ECONOMICS AND LAW")
    set_run_font(ru2, cn="SimSun", latin="Times New Roman", size_pt=9.5, bold=True, color=RGB_SLATE)

    p_u3 = doc.add_paragraph()
    p_u3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_u3.paragraph_format.space_before = Pt(2)
    p_u3.paragraph_format.space_after = Pt(34)
    set_para_border(p_u3, bottom=("single", 6, 8, HEX_VERM))
    ru3 = p_u3.add_run("《金融计量学》课程结课研究报告")
    set_run_font(ru3, cn="Microsoft YaHei", latin="Times New Roman", size_pt=12.5, bold=True, color=RGB_VERM)

    # Bilingual Academic Title Block
    p_cn = doc.add_paragraph()
    p_cn.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cn.paragraph_format.space_before = Pt(18)
    p_cn.paragraph_format.space_after = Pt(12)
    p_cn.paragraph_format.line_spacing = 1.28
    rcn = p_cn.add_run("基于 Codex 级智能体架构与全课纲确定性引擎的\nFindex 金融计量工作台设计与 30 题实盘评测")
    set_run_font(rcn, cn="Microsoft YaHei", latin="Times New Roman", size_pt=20.0, bold=True, color=RGB_INK)

    p_en = doc.add_paragraph()
    p_en.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_en.paragraph_format.space_before = Pt(4)
    p_en.paragraph_format.space_after = Pt(30)
    p_en.paragraph_format.line_spacing = 1.32
    ren = p_en.add_run(
        "Design and Empirical Evaluation of Findex: A Codex-Class Financial Econometrics AI Workbench\n"
        "Covering Full-Syllabus Methods and a 30-Question Live Benchmark"
    )
    set_run_font(ren, cn="SimSun", latin="Times New Roman", size_pt=11.5, italic=True, color=RGB_SLATE)

    # Restrained Swiss 4-Metric Quantitative Summary Strip
    kpi_tbl = doc.add_table(rows=1, cols=4)
    kpi_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(kpi_tbl)
    w4 = CONTENT_DXA // 4
    set_table_fixed_widths(kpi_tbl, [w4, w4, w4, CONTENT_DXA - 3 * w4])
    set_row_cant_split(kpi_tbl.rows[0])
    kpis = [
        ("97.43", "/100", "30 题实盘审计均分", "自动 91.05 · 30/30 通过", RGB_VERM),
        ("95.3%", "", "实盘 KV-Cache 命中", "有效输入降本 85.8%", RGB_TEAL),
        ("77", " 项", "确定性计量引擎导出", "14 章全覆 · 27 技能", RGB_INK),
        ("96/96", "", "全栈回归单元测试", "163/163 QA · 3.49MB", RGB_TEAL),
    ]
    for j, (big, unit, lbl, sub, clr) in enumerate(kpis):
        c = kpi_tbl.rows[0].cells[j]
        set_cell_shading(c, HEX_PAPER)
        set_cell_borders(c, top=("single", 12, HEX_INK), bottom=("single", 6, HEX_INK),
                         right=("single", 8, "FFFFFF") if j < 3 else None)
        set_cell_margins(c, top=105, bottom=105, left=80, right=80)
        p1 = c.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p1.paragraph_format.space_after = Pt(2)
        rb = p1.add_run(big)
        set_run_font(rb, cn="Microsoft YaHei", latin="Times New Roman", size_pt=18.5, bold=True, color=clr)
        if unit:
            ru = p1.add_run(unit)
            set_run_font(ru, cn="Microsoft YaHei", latin="Times New Roman", size_pt=9.5, color=RGB_SLATE)
        p2 = c.add_paragraph()
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p2.paragraph_format.space_after = Pt(1.5)
        rl = p2.add_run(lbl)
        set_run_font(rl, cn="Microsoft YaHei", latin="Times New Roman", size_pt=8.5, bold=True, color=RGB_INK)
        p3 = c.add_paragraph()
        p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p3.paragraph_format.space_after = Pt(0)
        rs = p3.add_run(sub)
        set_run_font(rs, cn="SimSun", latin="Times New Roman", size_pt=7.8, color=RGB_SLATE)

    # Vertical breathing space before formal academic info table
    p_gap = doc.add_paragraph()
    p_gap.paragraph_format.space_before = Pt(64)
    p_gap.paragraph_format.space_after = Pt(0)

    # Formal Academic Cover Information Table (centered)
    meta = doc.add_table(rows=5, cols=2)
    meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders_none(meta)
    set_table_fixed_widths(meta, [2200, 6400])
    meta_rows = [
        ("课程名称：", "金融计量学（Financial Econometrics）"),
        ("授课教师：", "许泳昊"),
        ("开课学院：", "中南财经政法大学 金融学院（金融工程系）"),
        ("研究载体：", "Findex 金融计量专业智能体工作台（零外部依赖单文件离线版）"),
        ("完稿日期：", "2026 年 12 月"),
    ]
    for i, (k, v) in enumerate(meta_rows):
        row = meta.rows[i]
        set_row_cant_split(row)
        c0, c1 = row.cells[0], row.cells[1]
        set_cell_borders(c0)
        set_cell_borders(c1, bottom=("single", 4, HEX_INK))
        set_cell_margins(c0, top=75, bottom=75, left=40, right=40)
        set_cell_margins(c1, top=75, bottom=75, left=80, right=40)
        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p0.paragraph_format.space_after = Pt(0)
        rk = p0.add_run(k)
        set_run_font(rk, cn="Microsoft YaHei", latin="Times New Roman", size_pt=10.5, bold=True, color=RGB_INK)
        p1 = c1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p1.paragraph_format.space_after = Pt(0)
        rv = p1.add_run(v)
        set_run_font(rv, cn="SimSun", latin="Times New Roman", size_pt=10.5, color=RGB_INK)

    # Markdown Title Header
    MD_LINES.extend([
        "# 基于 Codex 级智能体架构与全课纲确定性引擎的 Findex 金融计量工作台设计与 30 题实盘评测",
        "",
        "### Design and Empirical Evaluation of Findex: A Codex-Class Financial Econometrics AI Workbench Covering Full-Syllabus Methods and a 30-Question Live Benchmark",
        "",
        "- **课程名称**：金融计量学（Financial Econometrics）",
        "- **授课教师**：许泳昊",
        "- **开课单位**：中南财经政法大学 金融学院（金融工程系）",
        "- **研究载体**：Findex 金融计量专业智能体工作台（零外部依赖，单文件离线版 `Findex.html`，`3,488,330` B）",
        "- **完稿日期**：2026 年 12 月",
        "",
    ])


def build_front_matter(doc):
    """Section 2 (Roman Page Numerals I, II, ...): Chinese Abstract + Keywords, English Abstract + Keywords, and Dynamic Word TOC."""
    sec_fm = doc.add_section(WD_SECTION.NEW_PAGE)
    sec_fm.page_width = Cm(21.0)
    sec_fm.page_height = Cm(29.7)
    sec_fm.top_margin = Cm(2.4)
    sec_fm.bottom_margin = Cm(2.4)
    sec_fm.left_margin = Cm(2.4)
    sec_fm.right_margin = Cm(2.4)
    sec_fm.header_distance = Cm(1.3)
    sec_fm.footer_distance = Cm(1.3)
    set_section_page_num_format(sec_fm, fmt="upperRoman", start=1)
    configure_running_hf(sec_fm, "中南财经政法大学《金融计量学》课程结课报告", footer_fmt="roman", show_first_page=True)

    # ---- 中文摘要 ----
    p_zt = doc.add_paragraph()
    p_zt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_zt.paragraph_format.space_before = Pt(2)
    p_zt.paragraph_format.space_after = Pt(10)
    p_zt.paragraph_format.keep_with_next = True
    set_para_border(p_zt, bottom=("single", 8, 5, HEX_INK))
    rzt = p_zt.add_run("摘  要")
    set_run_font(rzt, cn="Microsoft YaHei", latin="Times New Roman", size_pt=14.0, bold=True, color=RGB_INK)
    MD_LINES.append("\n---\n\n## 摘 要\n")

    add_body(
        doc,
        "金融计量实证研究对因果识别前提、有限样本与渐近推断精度及统计代码可复现性具有严苛要求。然而，通用大语言模型（LLM）在执行面板模型选择、工具变量过度识别诊断、受限因变量边际效应分解以及非对称波动率建模等复杂任务时，普遍面临数值心算漂移、自由度误用、多轮长上下文前缀缓存失效与单源信息噪声四大瓶颈。为此，本文严格对标中南财经政法大学《金融计量学》第 1–14 章完整课程体系与 32 份交互式动态课件，设计并实现了零外部依赖、单文件离线可运行的金融计量学专业智能体工作台 Findex。",
    )
    add_body(
        doc,
        "在系统架构层面，Findex 采用 Codex 级不可变前缀与尾部增量状态布局，在 30 道课纲高难任务的 DeepSeek Live API 全量实盘评测中实现 **95.3%** 的真实 KV-Cache 命中率（16,257,920 / 17,061,078 输入 token），将有效输入计算成本降低 **85.8%**；依托参数感知的锁域读写并发调度器（`ToolRouter`）取得 **3.73×** 多工具并行加速；构建 `$out_{N}` 虚拟句柄写时分页与零额外 LLM 离散纪元压缩（单次无损释放 24,759 tokens）；集成浏览器 CSP 隔离 Worker 与 Node `vm` 双运行时沙箱 `FinSandbox`（拦截 6/6 逃逸攻击）及 7 大类 31 个免密实时金融情报源（拦截 11/11 SSRF 探测）。在算法与质量控制层面，系统内置 **77 项确定性计量导出函数**（覆盖第 1–14 章全部估计量与检验）、**27 项领域技能路由卡**、**对称 14/14 程序化审校矩阵**（含面板/删失 `E10`、降维/差分 `E11` 与非对称波动率 `A5` 三条红线）以及 `Stata / R / Python / LaTeX / Word / Excel` 多格式复现导出。",
    )
    add_body(
        doc,
        "实证评估采用覆盖 13 个核心内容章节的 30 题硕博级闭卷实盘基准（15 道理论与识别题 + 15 道 CSV 实证题，含 22 份合成数据集、21,174 行样本）。双轨评分结果显示：自动正则脚本均分为 **91.05 / 100**（中位数 94.5），经人工法医级核验消除字面正则误杀并如实保留全部真实瑕疵扣分后，审计均分达到 **97.43 / 100**（中位数 100.0，30/30 全部达标，19/30 满分），其中 CSV 实证题均分（97.79）高于理论推导题（97.06）；触发 14 引擎审校的 25 题中 **24/25（96.0%）** 零错误一次通过。全栈工程验证通过 96/96 单元测试、163/163 零成本 QA 门禁与 48/48 离线 Chromium `file://` 测试。本文同时坦诚剖析了 Q24 代数缩放倒置、Q17 手算截断尾概率符号误用与 Q18 标准化均值差口径差异三处真实瑕疵，为下一代金融计量智能体的符号-数值双验算演进提供实证依据。",
    )

    p_kw = doc.add_paragraph()
    p_kw.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_kw.paragraph_format.space_before = Pt(4)
    p_kw.paragraph_format.space_after = Pt(14)
    p_kw.paragraph_format.line_spacing = 1.40
    p_kw.paragraph_format.first_line_indent = Pt(0)
    rkw1 = p_kw.add_run("关键词：")
    set_run_font(rkw1, cn="Microsoft YaHei", latin="Times New Roman", size_pt=10.5, bold=True, color=RGB_INK)
    rkw2 = p_kw.add_run("金融计量学；智能体架构；前缀缓存优化；确定性计量引擎；实证评测")
    set_run_font(rkw2, cn="SimSun", latin="Times New Roman", size_pt=10.5, color=RGB_INK)
    MD_LINES.append("**关键词**：金融计量学；智能体架构；前缀缓存优化；确定性计量引擎；实证评测\n")

    # ---- English Abstract ----
    p_et = doc.add_paragraph()
    p_et.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_et.paragraph_format.page_break_before = True
    p_et.paragraph_format.space_before = Pt(2)
    p_et.paragraph_format.space_after = Pt(10)
    p_et.paragraph_format.keep_with_next = True
    set_para_border(p_et, bottom=("single", 8, 5, HEX_INK))
    ret = p_et.add_run("Abstract")
    set_run_font(ret, cn="Microsoft YaHei", latin="Times New Roman", size_pt=14.0, bold=True, color=RGB_INK)
    MD_LINES.append("\n## Abstract\n")

    en_paras = [
        "Empirical research in financial econometrics requires rigorous causal identification, exact finite-sample and asymptotic statistical inference, and fully reproducible estimation workflows. General-purpose large language models (LLMs), however, frequently exhibit numerical hallucination, misuse of finite-sample distributions, multi-turn prompt-cache invalidation, and noisy single-source retrieval when executing panel model selection, instrumental variable diagnostics, limited dependent variable marginal-effect decompositions, and asymmetric volatility modeling. Aligned strictly with Chapters 1–14 and 32 interactive dynamic labs of the graduate course Financial Econometrics at Zhongnan University of Economics and Law, this report presents the design and empirical evaluation of Findex, a zero-dependency, single-file offline-capable AI workbench specialized for financial econometrics.",
        "At the runtime architecture layer, Findex implements a Codex-class immutable prefix layout paired with append-only tail state deltas, achieving a real-world KV-cache hit rate of 95.3% (16,257,920 cached out of 17,061,078 prompt tokens) and an 85.8% reduction in effective input token cost across a 30-question live DeepSeek API benchmark. Its lock-domain RwLock scheduler (ToolRouter) delivers a 3.73× parallel speedup on mixed tool batches while preserving strict write serialization; write-time eviction to virtual output handles ($out_N) and deterministic zero-LLM epoch compaction reclaim 24,759 tokens (-70.1%) without breaking subsequent prefix caching. A dual-runtime sandbox (FinSandbox, blocking 6/6 escape probes) and a 31-source zero-key financial intelligence stack (blocking 11/11 SSRF probes) complement 77 deterministic FinAnalytics engines, 27 progressive-disclosure domain skills, a symmetric 14-engine programmatic audit matrix (including E10, E11, and A5 econometric invariants), and multi-language replication exports (Stata, R, Python, LaTeX, Word, and Excel).",
        "Evaluated on a 30-question graduate-level in-syllabus live API benchmark spanning 13 content chapters (15 theoretical/identification questions and 15 empirical CSV tasks across 22 seeded datasets totaling 21,174 rows), Findex achieves a raw automated score of 91.05/100 (median 94.5) and an expert-audited score of 97.43/100 (median 100.0; 30/30 passing; 19/30 perfect), with empirical CSV tasks (97.79) outperforming pure theory derivations (97.06) and 24/25 (96.0%) audited deliverables passing all 14 programmatic checks with zero errors. Full-stack engineering verification confirms 96/96 unit tests, 163/163 zero-cost QA assertions, and 48/48 offline Chromium file:// checks in a 3,488,330-byte standalone HTML bundle. Forensic error analysis transparently documents three genuine analytical imperfections (Q24 algebraic inversion, Q17 hand-derived upper-truncation hazard sign error, and Q18 pooled-SD convention mismatch), establishing concrete priorities for mandatory symbolic-numeric cross-verification.",
    ]
    for ep in en_paras:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(5.5)
        pf.line_spacing = 1.38
        pf.first_line_indent = Cm(0.74)
        r = p.add_run(ep)
        set_run_font(r, cn="SimSun", latin="Times New Roman", size_pt=10.2, color=RGB_INK)
        MD_LINES.append(ep + "\n")

    p_ekw = doc.add_paragraph()
    p_ekw.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_ekw.paragraph_format.space_before = Pt(4)
    p_ekw.paragraph_format.space_after = Pt(8)
    p_ekw.paragraph_format.line_spacing = 1.38
    rekw1 = p_ekw.add_run("Keywords: ")
    set_run_font(rekw1, cn="Microsoft YaHei", latin="Times New Roman", size_pt=10.2, bold=True, color=RGB_INK)
    rekw2 = p_ekw.add_run("Financial Econometrics; Autonomous Agent Architecture; Prefix KV-Cache; Deterministic Econometric Engines; Empirical Benchmark")
    set_run_font(rekw2, cn="SimSun", latin="Times New Roman", size_pt=10.2, color=RGB_INK)
    MD_LINES.append("**Keywords**: Financial Econometrics; Autonomous Agent Architecture; Prefix KV-Cache; Deterministic Econometric Engines; Empirical Benchmark\n")

    # ---- 目录 (Dynamic Word TOC Field) ----
    p_toc_h = doc.add_paragraph()
    p_toc_h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_toc_h.paragraph_format.page_break_before = True
    p_toc_h.paragraph_format.space_before = Pt(2)
    p_toc_h.paragraph_format.space_after = Pt(12)
    p_toc_h.paragraph_format.keep_with_next = True
    set_para_border(p_toc_h, bottom=("single", 10, 5, HEX_INK))
    rtoc = p_toc_h.add_run("目  录")
    set_run_font(rtoc, cn="Microsoft YaHei", latin="Times New Roman", size_pt=14.0, bold=True, color=RGB_INK)

    # Insert genuine Word TOC field (updated cleanly by Word COM during PDF export)
    p_toc = doc.add_paragraph()
    p_toc.paragraph_format.space_before = Pt(0)
    p_toc.paragraph_format.space_after = Pt(4)
    p_toc.paragraph_format.line_spacing = 1.45
    add_field(p_toc, 'TOC \\o "1-2" \\h \\z \\u', font_size=10.0, color=RGB_INK, placeholder="（由 Microsoft Word 自动更新目录与页码）")

    # Add synchronized Markdown TOC
    MD_LINES.extend([
        "\n---\n",
        "## 目 录",
        "",
        "- [1 引言与《金融计量学》课程体系解构](#1-引言与金融计量学课程体系解构)",
        "- [2 Findex 系统架构：Codex 级智能体内核与免密金融情报栈](#2-findex-系统架构codex-级智能体内核与免密金融情报栈)",
        "- [3 全课纲确定性金融计量算法与程序化审校护栏](#3-全课纲确定性金融计量算法与程序化审校护栏)",
        "- [4 前端研究工作台交互设计与可复现工程体系](#4-前端研究工作台交互设计与可复现工程体系)",
        "- [5 30 题课纲内金融计量实盘 API 评测与误差剖析](#5-30-题课纲内金融计量实盘-api-评测与误差剖析)",
        "- [6 全栈工程质量验证、研究局限与结语](#6-全栈工程质量验证研究局限与结语)",
        "- [参考文献](#参考文献)",
        "",
    ])


# =====================================================================
# Main Academic Body (Section 3: Arabic Page Numerals starting at 1)
# =====================================================================
def build_report():
    doc = Document()

    # Configure Section 1 (Cover Page — zero header/footer)
    sec1 = doc.sections[0]
    sec1.page_width = Cm(21.0)
    sec1.page_height = Cm(29.7)
    sec1.top_margin = Cm(2.4)
    sec1.bottom_margin = Cm(2.4)
    sec1.left_margin = Cm(2.4)
    sec1.right_margin = Cm(2.4)
    sec1.header_distance = Cm(1.3)
    sec1.footer_distance = Cm(1.3)
    sec1.different_first_page_header_footer = True

    # Configure built-in academic styles (Normal, Heading 1, Heading 2, Heading 3, TOC 1, TOC 2)
    set_style_font(doc.styles["Normal"], cn="SimSun", latin="Times New Roman", size_pt=10.5, bold=False, color=RGB_INK)
    for st_name, sz, bld, col in [
        ("Heading 1", 14.0, True, RGB_INK),
        ("Heading 2", 11.8, True, RGB_INK),
        ("Heading 3", 10.5, True, RGB_TEAL),
    ]:
        st = doc.styles[st_name]
        set_style_font(st, cn="Microsoft YaHei", latin="Times New Roman", size_pt=sz, bold=bld, color=col)
        st.paragraph_format.keep_with_next = True
    for toc_st, sz, bld, left_i in [("TOC 1", 9.6, True, 0), ("TOC 2", 9.0, False, 0.60)]:
        if toc_st in doc.styles:
            st = doc.styles[toc_st]
            set_style_font(st, cn="Microsoft YaHei" if bld else "SimSun", latin="Times New Roman", size_pt=sz, bold=bld, color=RGB_INK)
            st.paragraph_format.left_indent = Cm(left_i)
            st.paragraph_format.space_before = Pt(2.0 if bld else 0.0)
            st.paragraph_format.space_after = Pt(0.5 if bld else 0.0)
            st.paragraph_format.line_spacing = 1.15 if bld else 1.10

    # Enable updateFields on open in settings.xml so Word refreshes TOC/PAGE automatically
    settings = doc.settings.element
    if settings.find(qn("w:updateFields")) is None:
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        settings.append(uf)

    # 1) Cover Page
    build_cover(doc)

    # 2) Front Matter (Roman numerals I, II, III: CN Abstract, EN Abstract, Dynamic TOC)
    build_front_matter(doc)

    # 3) Main Body Section (Arabic numerals starting at 1)
    sec_body = doc.add_section(WD_SECTION.NEW_PAGE)
    sec_body.page_width = Cm(21.0)
    sec_body.page_height = Cm(29.7)
    sec_body.top_margin = Cm(2.4)
    sec_body.bottom_margin = Cm(2.4)
    sec_body.left_margin = Cm(2.4)
    sec_body.right_margin = Cm(2.4)
    sec_body.header_distance = Cm(1.3)
    sec_body.footer_distance = Cm(1.3)
    set_section_page_num_format(sec_body, fmt="decimal", start=1)
    configure_running_hf(sec_body, "中南财经政法大学《金融计量学》课程结课报告  ·  Findex 专业智能体工作台", footer_fmt="arabic", show_first_page=True)

    # =================================================================
    # CHAPTER 1
    # =================================================================
    add_h1(doc, "1  引言与《金融计量学》课程体系解构", page_break=False)

    add_h2(doc, "1.1  研究背景与系统核心验收概览")
    add_body(
        doc,
        "现代金融计量学实证研究以严密的因果识别设计为前提，以精确的有限样本与渐近统计推断为骨架，以完全可复现的数据与代码链路为基本学术底线。近年来，大语言模型（LLM）在辅助文献梳理与代码编写方面展现出较强潜力，但在直接承担高阶金融计量分析任务时，普遍面临四项结构性缺陷：其一，数值心算漂移与自由度近似错误，例如在小样本条件下误用正态临界值替代精确 Student-t 分布（Gosset, 1908），或在受限因变量回归中混淆潜变量参数与观测条件边际效应（Tobin, 1958）；其二，多轮复杂实证交互下的上下文缓存失效与高昂 Token 成本；其三，单一网络检索接口噪声大，难以直连权威交易所公告、主权收益率曲线与卖方一致预期；其四，缺乏独立于语言模型之外的程序化审校契约，无法在文稿生成前硬性拦截计量逻辑与符号极性错误。",
    )
    add_body(
        doc,
        "针对上述学术与工程痛点，本文严格依据中南财经政法大学金融工程系许泳昊老师主讲的《金融计量学》第 1–14 章全部课程讲义及配套 32 份交互式 HTML 动态实验课件，设计并构建了零外部依赖、单文件离线可运行的金融计量学专业智能体工作台 **Findex**。表 1 汇总了 Findex 在核心架构性能、计量算法规模、30 题课纲内实盘 API 评测及全栈工程质量门禁四个维度的实测验收结果。",
    )

    add_three_line_table(
        doc,
        1,
        "Findex 金融计量学智能体工作台核心能力与实盘验收指标总览",
        ["评估维度", "通用 LLM / 传统实证痛点", "Findex 实测架构与表现", "核验来源与工程证据"],
        [
            ["实盘 30 题综合均分", "心算漂移、错用自由度与识别假设", "**97.43**（自动分 91.05）", "30 题课纲实盘评测，30/30 达标，19 题满分"],
            ["理论推导与 CSV 实证", "面对真实多表面板易出现系数幻觉", "**97.06** / **97.79**", "15 理论识别题 + 15 CSV 实证题（22 表 / 21,174 行）"],
            ["长程 KV-Cache 命中率", "动态提示致前缀失效（约 16.1%）", "**95.3%**（降本 **85.8%**）", "16,257,920 / 17,061,078 输入 token（DeepSeek Live）"],
            ["多工具并发调度加速", "混合读写批处理退化为全串行执行", "**3.73×**（75 ms vs 280 ms）", "RwLock 锁域并发波次，同域写操作严格串行"],
            ["离散纪元上下文压缩", "滚动截断引发缓存雪崩与事实丢失", "**−24,759 tok**（−70.1%）", "35,307 → 10,548 tok，零额外 LLM，4 轮零失效"],
            ["确定性金融计量引擎", "通用工具缺失课纲级检验与分解", "**77 项导出 · 14 章全覆**", "11 组可控 DGP 数学精度基准测试全部通过"],
            ["领域技能与审校护栏", "文本自检难以拦截符号与口径错误", "**27 技能 · 14/14 对称**", "内置 E10 / E11 / A5 红线，实盘 24/25（96.0%）零错"],
            ["免密实时金融情报栈", "单源检索噪声大、缺官方公告曲线", "**7 类 31 个免密接口**", "SSRF 11/11 拦截 · 沙箱逃逸 6/6 拦截"],
            ["零依赖离线部署门禁", "重度依赖云端环境，难以考场留存", "**96/96 单测 · 163/163 QA**", "48/48 离线 Chrome · 3,488,330 B 单文件 HTML"],
        ],
        col_weights=[2.1, 2.4, 2.3, 3.2],
        alignments=["L", "L", "L", "L"],
        note_str="自动分为严格正则脚本原始得分，审计分为人工核查原始工具日志后仅消除字面正则误杀的复核得分（真实瑕疵扣分全数保留）。",
        source_str="本文自动化测试套件输出报告及 30 题 DeepSeek Live API 原始评测日志。",
        font_size=8.2,
    )

    add_h2(doc, "1.2  《金融计量学》14 章课纲全景解构与核心实证痛点")
    add_body(
        doc,
        "《金融计量学》第 1–14 章教学大纲循序构建了从“研究设计 → 统计与回归基础 → 因果识别、面板与事件研究 → 受限因变量与匹配 → 多元统计与金融时间序列/波动率建模”的完整实证知识体系，全面对接《经济研究》《金融研究》《管理世界》及 <it>JF / JFE / RFS / AER / MS</it> 等国内外顶级期刊规范。通过对全部讲义文本、数学公式及 Chap 12–14 共 32 份动态 HTML 实验模块的系统梳理，本文提炼出七类贯穿全课程的高发实证陷阱：",
    )
    add_item(doc, "（1）小样本分布与离群值缩尾误用（Chap 2–3）：",
             "在 n < 30 的小样本条件下用正态分位数 1.96 替代精确 Student-t 分布，或在不等方差且小样本组方差更大时误用合并等方差 t 检验制造虚假 1% 显著性（Gosset, 1908）；同时常错将二元虚拟变量纳入对称缩尾。")
    add_item(doc, "（2）样本外评价、伪 U 型曲线与多项式高 VIF 误判（Chap 3）：",
             "混淆零均值基准样本外 R^{2}_{OOS,0} 与去均值基准（Gu et al., 2020）；在二次项回归中将尾端离群值拉偏的对称轴误认为真实 U 型关系（Lind & Mehlum, 2010），或因一次项与二次项的结构性高 VIF（>15）而错误删去一次项而非采取均值中心化。")
    add_item(doc, "（3）工具变量“禁止回归”与 Shift-Share 推断失真（Chap 4）：",
             "对二元内生变量采用非线性第一阶段（如 Probit）拟合值直接代入第二阶段 OLS 导致非一致估计（陈强, 2015）；在 Bartik 份额转移工具变量回归中仅报告地区层标准误，严重低估行业冲击数 K 远小于地区数 L 时的冲击层不确定性（Borusyak et al., 2022）。")
    add_item(doc, "（4）面板模型选择树残缺与低组内变异衰减（Chap 5）：",
             "脱离 Hausman（1978）及聚类稳健 Mundlak 检验与 Breusch-Pagan（1980）LM 检验顺序决策树盲选固定效应或随机效应；忽视 T=2 时 FE 与 FD 恒等而 T>2 时误差自相关引发的效率反转，以及低组内变异导致的固定效应功效衰减（Zhou, 2001）。")
    add_item(doc, "（5）资产定价与事件研究标准误虚高（Chap 6–7）：",
             "在存在持久公司特征与残差自相关时仍机械沿用 Fama-MacBeth（1973）标准误，引发严重向下偏误（Petersen, 2009）；在共同事件日与事件诱发方差加倍场景下轻信 Patell Z 统计量而忽视 BMP、Corrado（1989）与 Cowan（1992）稳健检验（MacKinlay, 1997; 邹文理等, 2020）。")
    add_item(doc, "（6）受限因变量边际效应混淆与匹配正性崩塌（Chap 9–11）：",
             "在角点解问题中将 Tobit 原始系数 β 误读为观测均值或正观测条件边际效应（Tobin, 1958），或忽视多项 Logit 中间类别的边际效应符号反转；在倾向得分匹配中盲目追求高 ROC-AUC（如 0.99）导致共同支撑崩塌与 Z-Bias（Rosenbaum & Rubin, 1983）；在 PCA 降维前跳过 KMO 与 Bartlett 球形检验门禁。")
    add_item(doc, "（7）趋势诊断倒置、VAR 排序敏感与波动率极性混淆（Chap 12–14）：",
             "对指数增长型宏观变量未先取对数即判定随机趋势，或过度差分引入不可逆 MA(1) 单位根（ρ_{1} = −0.5）；忽视 VAR 中 Cholesky 分解排序对同期负相关冲击方差分解的剧烈影响；以及颠倒 GJR-GARCH（γ > 0）与 EGARCH（γ < 0）相反的杠杆效应符号约定（Glosten et al., 1993; Nelson, 1991）。")

    add_figure(
        doc,
        ASSETS / "fig01_syllabus_heatmap.png",
        1,
        "Findex 金融计量学 14 章全景能力矩阵（确定性引擎、稳健诊断、审计护栏与多语言复现全闭环）",
        "数据来源：依据中南财经政法大学《金融计量学》第 1–14 章讲义及 32 份交互式动态课件系统映射整理。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig01_syllabus_heatmap.png",
    )

    add_three_line_table(
        doc,
        2,
        "《金融计量学》第 1–14 章核心方法、代表文献、高发陷阱与 Findex 闭环方案对照",
        ["章节", "课纲核心方法与代表文献", "实证研究高发陷阱", "Findex 确定性算法与审计闭环方案"],
        [
            ["Ch01", "金融实证五领域、研究提案与因果识别（Fisman et al., 2023; Chen & Yang, 2019）", "错误聚类层级、高维固定效应吸收核心解释变量", "内置研究识别审查清单、聚类层级与共线性自动预警"],
            ["Ch02", "多阈值缩尾、LLN/CLT、Student-t 与 Welch t（Gosset, 1908）", "小样本误用正态近似、不等方差合并 t 反保守", "`tTest`/`describe`：精确 `studentTail`、Welch df、单样本 t、JB 检验"],
            ["Ch03", "OLS、样本外 R^{2}_{OOS,0} 与 VI_{j}（Gu et al., 2020）、U 型检验（Lind & Mehlum, 2010）", "尾端离群值造假 U 型、误删一次项降 VIF", "`olsDiagnostics`：OOS-R^{2}、VI_{j}、U 检验、中心化 VIF、White/RESET"],
            ["Ch04", "2SLS、禁止回归、Hansen J（Hansen, 1982）、Bartik SSIV（Borusyak et al., 2022）", "非线性一阶段代入 OLS、误用 J 检验指认无效 IV", "`regressIV` 聚类稳健 Hansen J 与 `bartikIV` 机器精度冲击层等价引擎"],
            ["Ch05", "DID、FE≡FD（T=2）、RE GLS、Hausman→BP-LM（Hausman, 1978; Zhou, 2001）", "跳过面板选择决策树、忽视低组内变异衰减", "`panelRE`、`panelFD`、`hausmanTest`、`bpLmTest`、`xtsum` 与 `E10` 红线"],
            ["Ch06", "5×5 投资组合排序、Fama-MacBeth（1973）与公司效应偏误（Petersen, 2009）", "持久公司特征下 FM 标准误严重低估", "`famaMacBeth` Petersen 膨胀诊断与滚动 Beta + `constructFactors` 2×3 因子"],
            ["Ch07", "六类正常收益模型、CAR/BHAR 与稳健检验（MacKinlay, 1997; Kaplanski & Levy, 2010）", "共同事件日与方差加倍致 Patell Z 虚高逾 2 倍", "`marketEventStudy` 支持 `constantMean`、时序 SD Corrado、Cowan 与泄露诊断"],
            ["Ch08", "期中研究提案答辩、主表复现核查与数据证据链标准", "文本口径漂移、图表与回归表数字脱节", "`FactLedger` 64 位证书指纹溯源 + 多语言复现脚本与三线表一键导出"],
            ["Ch09", "Logit/Probit、Tobit 三重 ME（Tobin, 1958）、TruncReg 与 Multinomial Logit", "混同原始 β 与观测 ME、忽略 MLogit 符号反转", "`tobitReg`（McDonald-Moffitt）、`truncReg`、`multinomialLogit` 与 `E10` 红线"],
            ["Ch10", "倾向得分匹配（Rosenbaum & Rubin, 1983）与合成控制法（Abadie et al., 2010）", "盲追 AUC=0.99 致正性崩塌、未过滤低质量安慰剂", "`psmMatch`（AUC/正性预警/ATE/马氏）与 `synthControl`（标准化/前 RMSPE 过滤）"],
            ["Ch11", "MLE（Wald/LR/LM）、PCA（KMO/Bartlett 综合指数）、VaR 与 MGARCH（Engle, 2002）", "忽略 Wald 重参数化非不变性、危机期静态 VaR 穿透", "`mleTripleTest`、`pcaAnalysis`（KMO/Bartlett）、`dccGarch` 与 `E11` 门禁"],
            ["Ch12", "时序 OLS 长程方差、NW-HAC/GLS、季节陷阱、AR(3) 复根与 MA 可逆性", "混淆非可逆 MA(1) 对偶、忽视季节虚拟基准组解释", "`acfPacf`（无 X 单变量）与 `arimaModel`（复根周期、半衰期、可逆性校验）"],
            ["Ch13", "ARMA Yule-Walker、两步趋势诊断、过度差分（ρ_{1}=−0.5）与 VAR 排序敏感性", "未先取对数误判随机趋势、忽视 VAR 排序漂移", "`arimaModel`（两步诊断/过度差分/80-20 OOS）与 `varAnalysis`（HQIC/排序敏感）"],
            ["Ch14", "波动率三指标（Foucault et al., 2011）、GJR（Glosten et al., 1993）与 EGARCH（Nelson, 1991）", "错算 GJR 平稳条件、颠倒 GJR/EGARCH 杠杆符号", "`garchFamily`（GJR/EGARCH/GARCH-M/IGARCH + NIC）、`volTriplet` 与 `A5` 红线"],
        ],
        col_weights=[0.72, 3.38, 2.50, 3.40],
        alignments=["C", "L", "L", "L"],
        note_str="全表 14 章方法体系严格限定于《金融计量学》授课大纲范围之内，未引入超纲模型。",
        source_str="中南财经政法大学《金融计量学》课程讲义及 Findex 系统模块映射清单。",
        font_size=7.6,
    )

    # =================================================================
    # CHAPTER 2
    # =================================================================
    add_h1(doc, "2  Findex 系统架构：Codex 级智能体内核与免密金融情报栈", page_break=True)

    add_h2(doc, "2.1  Codex 级不可变前缀 KV-Cache 架构与实盘 Token 经济学")
    add_body(
        doc,
        "高标准金融计量实证通常需要连续执行 15–30 轮多步骤工具交互（数据核验、变量清洗、多规格回归、稳健性检验、报告撰写与 14 项程序化审计）。在常规多轮智能体实现中，若将动态递增的轮次计数、剩余工具额度、实时计划与事实账本插入提示词头部，则每轮请求在开端位置即发生字节变更，致使大语言模型推理引擎的 KV-Cache 前缀哈希持续失效，实测缓存命中率通常停留在 16.1% 左右，绝大多数历史上下文在每一轮均被迫全价重算 prefill。",
    )
    add_body(
        doc,
        "针对该核心性能瓶颈，Findex 采用 **Codex 级双区消息布局（Two-Zone Prompt Layout）**：第一区为**字节级不可变前缀**，由静态系统指令、按字母表规范排序（`canonicalSpecsJson`）的 35 项紧凑工具声明（总长 10,250 字符，本地代理上限设为 48 KB 以杜绝静默截断）以及第 0 轮冻结的工作区引导快照 `<workspace_bootstrap>` 构成，在同一上下文纪元内保持字节绝对不变；第二区为**严格只追加（Append-Only）的观测尾日志**，每轮仅在最新工具观测消息尾部附加约 200–450 tokens 的紧凑状态增量 `<turn_state>`，一经写入即永久冻结。在 DeepSeek 前缀缓存计费模型（缓存命中按 0.10 倍计价）下，有效输入计算成本可由式（1）精确度量：",
    )

    add_numbered_equation(
        doc,
        1,
        ["<it>C</it>_{eff} = <it>N</it>_{miss} + 0.10 · <it>N</it>_{hit} = <it>N</it>_{total} · (1 − 0.90 · <it>h</it>)"],
        "其中，<it>N</it>_{total} = <it>N</it>_{hit} + <it>N</it>_{miss} 表示总输入 token 数量，<it>h</it> = <it>N</it>_{hit} / <it>N</it>_{total} 表示实盘 KV-Cache 命中率。在本文第 5 章 30 题实盘全量遥测中，<it>N</it>_{total} = 17,061,078，<it>N</it>_{hit} = 16,257,920，<it>N</it>_{miss} = 803,158，实测加权总命中率 <it>h</it> = 95.29%（约 95.3%），等效全价计费输入量 <it>C</it>_{eff} = 2,428,950 tokens，较无缓存基线降低 85.8%。",
        md_latex=r"C_{\mathrm{eff}} = N_{\mathrm{miss}} + 0.10 \cdot N_{\mathrm{hit}} = N_{\mathrm{total}} \cdot (1 - 0.90 h)",
    )

    add_figure(
        doc,
        ASSETS / "fig02_kv_cache_economics.png",
        2,
        "Findex Codex 不可变前缀 KV-Cache 实盘命中率与有效输入 Token 成本经济学对比",
        "数据来源：DeepSeek Live API 30 题全量遥测记录（总输入 17.06M tokens，实际命中 16.26M，输出 0.70M）。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig02_kv_cache_economics.png",
    )

    add_h2(doc, "2.2  锁域并发调度、虚拟输出分页、纪元压缩与双运行时沙箱")
    add_body(
        doc,
        "除不可变前缀外，Findex 运行时内核集成四项协同工程机制，以兼顾并发吞吐、长程记忆保真与定制脚本计算安全：",
    )
    add_item(doc, "（1）参数感知的锁域 RwLock 并发调度器（ToolRouter）：",
             "系统将全部 35 项工具按状态变更范围划分为 `none`、`plan`、`tables`、`files` 与 `workspace` 五个互斥锁域，并支持参数级读写动态判别（例如 `summarize`、`pca`、`construct_factors` 与 `marketEventStudy` 仅在携带 `saveAs` 等写表参数时升级为 `tables:write`）。当模型同批次调用 `[plan, quote, financials, market_intel, macro]` 时，调度器自动将其编排为单一并发波次执行，实测多工具壁钟耗时由传统串行 280 ms 缩短至 75 ms（实现 **3.73×** 并行加速），同时保证同域写操作严格按因果序串行提交。")
    add_item(doc, "（2）写时截断与虚拟句柄分页（$out_{N}）：",
             "当工具返回的原始 JSON 超过档位阈值（快速 4 KB / 标准 7 KB / 深度 10 KB）时，系统在写入历史消息前即刻将完整载荷归档至会话级虚拟存储 `outputsStore`（如 `$out_{4}`），对话流仅保留首部 68% 核心指标与尾部 22% 摘要及检索指针。实测超过 25 KB 的原始响应可压缩至 1,739 字符，并可通过 `excerpt` 按关键词或行号毫秒级精准召回中段细节。")
    add_item(doc, "（3）72% 阈值触发的零 LLM 离散纪元压缩：",
             "为防止滚动窗口截断引发缓存雪崩，系统在上下文达到 72% 预算前绝不修改任何历史轮次；触发阈值时执行一次纯确定性、零额外 LLM 调用的 `compactEpoch()`，将早期轮次折叠为单一纪元检查点（完整留存 `FactLedger` 事实账本、`activePlan`、`deliverables`、已注册模型 `M1..Mk` 与 `$out_{N}` 索引）并保留最近 2 轮原始观测。实测单次压缩将上下文由 35,307 tokens 缩减至 10,548 tokens（净释 **24,759 tokens**，降幅 **70.1%**），且压缩后连续 4 轮保持单一前缀哈希零失效。")
    add_item(doc, "（4）双运行时隔离沙箱（FinSandbox）与原子差分补丁（apply_patch）：",
             "针对定制蒙特卡洛模拟或复杂数据清洗，`run_script` 在浏览器及离线 `Findex.html` 端通过 `CSP: default-src 'none'; connect-src 'none'` 隔离 `iframe + MessageChannel + Blob WebWorker` 运行，在 Node 端通过无原型上下文 `vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } })` 运行，预置 `stats`/`fin`/`mat`/`df`/`rng` 数值库。安全测试证实 6/6 类原型链与进程逃逸攻击全部被拦截，死循环在 311–353 ms 内强制终止；配套三层上下文锚定 `apply_patch` 则将文档局部修订输出 token 节省 60%–75%。")

    add_h2(doc, "2.3  七大类 31 个免密实时金融情报栈与 SSRF 纵深防线")
    add_body(
        doc,
        "为支持真实市场数据核验与前沿文献引用，本文在 Windows 环境下对 40 个公开数据接口实施零密钥直连探测，剔除存在反爬挑战或签名失效的 9 个不稳定源，最终集成 **7 大类共 31 个零 API-Key 直连可用的实时金融情报源**，并部署多级 LRU 缓存、每主机令牌桶限速及 **11/11 SSRF 纵深防线**（完整封锁全部 RFC 私有 IPv4 网段、回环地址、云元数据地址 `169.254.169.254` 及十六进制 IPv4 映射 IPv6 `::ffff:7f00:1`）。七大类数据源涵盖：（1）**交易所官方公告与 SEC 章节解析**（巨潮资讯 CNINFO `187–259 ms`、东财 A/H 股公告、SEC EDGAR `EFTS / submissions` 与 `Item 1A/7/8` 精确抽取）；（2）**卖方一致预期与资金流**（东财 F10 `ProfitForecast` `50–119 ms`、个股/行业/宏观研报中心、Nasdaq 官方美股目标价与盈利预测 `577–1389 ms`、沪深港通北向资金与板块行情）；（3）**主权收益率曲线与货币市场**（美国财政部每日 14 期限平价国债 CSV、中债登国债及 AAA 商行/中票三曲线、CFETS `DR007 / FR007 / Shibor / LPR / 汇率中间价` 与 `&cosd=` 截断优化后的 FRED 宏观序列）；（4）**7×24 财经快讯**（新浪/东财/华尔街见闻并联与 Jaccard 去重）；（5）**中英文联邦网页搜索**（RRF 融合）；（6）**三源学术文献检索**（`arXiv q-fin/econ + OpenAlex + Crossref` 并自动输出 BibTeX）；以及（7）**结构化深度网页阅读器**（支持 HTML 表格转 Markdown/CSV 与 15 分钟文档 LRU 分页缓存）。",
    )

    add_figure(
        doc,
        ASSETS / "fig03_codex_runtime_intel.png",
        3,
        "Findex 锁域并发调度加速、零 LLM 纪元压缩及 7 大类 31 个免密金融情报源实测延迟分布",
        "数据来源：Findex 运行时确定性基准测试及 Windows 节点零 API-Key 实测 HTTP 200 端到端响应延迟。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig03_codex_runtime_intel.png",
    )

    # =================================================================
    # CHAPTER 3
    # =================================================================
    add_h1(doc, "3  全课纲确定性金融计量算法与程序化审校护栏", page_break=True)

    add_h2(doc, "3.1  “推理与计算解耦”原则及截面、工具变量与面板引擎（Chap 2–7）")
    add_body(
        doc,
        "Findex 遵循“推理规划归语言模型，数值估计与检验归确定性数学引擎”的架构原则，在零第三方依赖条件下实现了 **77 项确定性金融计量导出函数**，全面覆盖《金融计量学》第 1–14 章核心估计量、诊断检验与稳健性分解，并在浏览器离线环境与 Node.js 环境保持比特级数值一致。",
    )
    add_body(
        doc,
        "针对第 2–3 章统计基础与 OLS 扩展，`tTest` 与 `describe` 以正则不完全 Beta 函数精确计算小样本 Student-t 尾概率及 Welch-Satterthwaite 自由度，补齐单样本 t 检验、等方差合并 t 检验、偏度、超额峰度与 Jarque-Bera 正态性检验；`olsDiagnostics` 集成 White（1980）广义异方差检验、Ramsey RESET 设定检验、Lind-Mehlum（2010）U 型曲线检验（计算对称轴 X_{sym} = −b/(2a)、左右样本支撑比例及均值中心化 VIF 对比）以及资产定价预测核心指标——Gu 等（2020）零均值基准样本外拟合优度 R^{2}_{OOS,0}（式 2）与固定参数变量重要性 VI_{j}：",
    )

    add_numbered_equation(
        doc,
        2,
        ["<it>R</it>^{2}_{OOS,0} = 1 − [ Σ_{(i,t)∈T3} (<it>r</it>_{i,t+1} − <it>r̂</it>_{i,t+1})^{2} ] / [ Σ_{(i,t)∈T3} <it>r</it>^{2}_{i,t+1} ]"],
        "其中，<it>T</it>_{3} 为严格样本外测试集，<it>r</it>_{i,t+1} 为股票 <it>i</it> 在第 <it>t</it>+1 期超额收益率，<it>r̂</it>_{i,t+1} 为模型预测值。与常规去均值基准不同，式（2）以零收益为基准分母，避免在横截面个股收益面板中引入高噪声的历史均值估计偏误（Gu et al., 2020）。",
        md_latex=r"R^2_{\mathrm{OOS},0} = 1 - \frac{\sum_{(i,t)\in\mathcal{T}_3}(r_{i,t+1} - \hat{r}_{i,t+1})^2}{\sum_{(i,t)\in\mathcal{T}_3} r_{i,t+1}^2}",
    )

    add_body(
        doc,
        "针对第 4 章工具变量回归，`regressIV` 在经典同方差 Sargan 检验之外，实现了异方差及聚类稳健的两步 GMM 过度识别 Hansen <it>J</it> 检验（式 3，Hansen, 1982），并配合 Anderson-Rubin 弱工具变量稳健置信集与 Olea-Pflueger 有效 F 统计量诊断过度识别冲突。针对 Bartik 份额转移工具变量（Shift-Share IV），`bartikIV` 严格依照 Borusyak 等（2022）的 `ssaggregate` 冲击层等价定理（式 4），先对地区层变量关于控制变量实施 Frisch-Waugh-Lovell 加权正交残差化（<it>v</it>_{ℓ}^{⊥}），再按行业暴露份额聚合至 <it>K</it> 个行业冲击层执行加权 IV 回归，在实测中与地区层加权 2SLS 达成 |β̂_{region} − β̂_{shock}| = 1.11×10^{-15} 的机器精度等价，并给出正确的冲击层暴露稳健标准误：",
    )

    add_numbered_equation(
        doc,
        3,
        ["<it>J</it> = <it>n</it> · <it>ḡ</it>(<it>β̂</it>)' <it>Ŵ</it> <it>ḡ</it>(<it>β̂</it>)  →^{d}  χ^{2}(<it>m</it> − <it>r</it>)"],
        "其中，<it>ḡ</it>(<it>β̂</it>) = <it>n</it>^{-1} Σ <it>Z</it>_{i} <it>û</it>_{i} 为样本正交矩条件均值，<it>Ŵ</it> 为聚类稳健最优权重矩阵，<it>m</it> 为排除工具变量个数，<it>r</it> 为内生解释变量个数；拒绝原假设仅说明至少存在一个工具变量违背排他性约束，但统计检验本身不能指认具体失效工具。",
        md_latex=r"J = n \cdot \bar{g}(\hat{\beta})' \hat{W} \bar{g}(\hat{\beta}) \xrightarrow{d} \chi^2(m - r)",
    )

    add_numbered_equation(
        doc,
        4,
        ["<it>v̄</it>_{n} = [ Σ_{ℓ=1}^{L} <it>e</it>_{ℓ} <it>s</it>_{ℓn} <it>v</it>_{ℓ}^{⊥} ] / [ Σ_{ℓ=1}^{L} <it>e</it>_{ℓ} <it>s</it>_{ℓn} ] ,    <it>s</it>_{n} = Σ_{ℓ=1}^{L} <it>e</it>_{ℓ} <it>s</it>_{ℓn}"],
        "其中，<it>e</it>_{ℓ} 为地区 ℓ 的样本权重，<it>s</it>_{ℓn} 为地区 ℓ 在行业 <it>n</it> 的初始暴露份额，<it>v</it>_{ℓ}^{⊥} 为经控制变量正交投影后的地区层残差化结果变量或内生变量；以 <it>s</it>_{n} 为权重在 <it>K</it> 个行业层面用全国行业冲击 <it>g</it>_{n} 工具化 <it>x̄</it>_{n} 回归 <it>ȳ</it>_{n}，点估计与地区层加权 2SLS 严格等价（Borusyak et al., 2022）。",
        md_latex=r"\bar{v}_n = \frac{\sum_{\ell=1}^{L} e_\ell s_{\ell n} v_\ell^\perp}{\sum_{\ell=1}^{L} e_\ell s_{\ell n}}, \qquad s_n = \sum_{\ell=1}^{L} e_\ell s_{\ell n}",
    )

    add_body(
        doc,
        "针对第 5–7 章面板数据、资产定价与事件研究：Findex 完整落地“一般到特殊”面板选择决策树——集成 Swamy-Arora 平衡/非平衡随机效应 GLS（`panelRE`）、经典 Hausman（1978）及聚类稳健 Mundlak CRE 辅助检验（`hausmanTest`）、Breusch-Pagan（1980）及 Baltagi-Li LM 检验（`bpLmTest`）、一阶差分估计器与 Wooldridge AR(1) 误差检验（`panelFD`，精确验证 T=2 时 |β̂_{FE} − β̂_{FD}| = 2.2×10^{-16}）、三类面板 R^{2}（Within / Between / Overall）及 `xtsum` 组内变异分解（组内占比低于 15% 时自动发出 Zhou（2001）衰减预警）。在资产定价模块，`famaMacBeth` 内置 Petersen（2009）公司持久效应方差膨胀诊断（式 5）与滚动前瞻 Beta 模式，`constructFactors` 实现 Fama-French 2×3 因子构建；事件研究模块 `marketEventStudy` 覆盖包含 `constantMean` 在内的 6 类正常收益基准，修正 Corrado（1989）秩检验为时间序列标准差，并集成 Cowan（1992）广义符号检验与逐日事前泄露/滞后反应/反转自动识别。",
    )

    add_numbered_equation(
        doc,
        5,
        ["AVar(<it>β̂</it>_{FM}) = [ σ^{2}_{ε} / (<it>N T</it> σ^{2}_{X}) ] · [ 1 + (<it>T</it> − 1) ρ_{X} ρ_{ε} ]"],
        "其中，<it>N</it> 与 <it>T</it> 分别为截面公司数与时间期数，ρ_{X} 与 ρ_{ε} 分别为解释变量与误差项的组内持久自相关系数。当且仅当不存在持续公司效应（ρ_{X} ρ_{ε} = 0）时，Fama-MacBeth 标准误渐近无偏；否则标准误将被低估 √[1 + (<it>T</it>−1)ρ_{X}ρ_{ε}] 倍（Petersen, 2009）。",
        md_latex=r"\operatorname{AVar}(\hat{\beta}_{\mathrm{FM}}) = \frac{\sigma_\varepsilon^2}{N T \sigma_X^2}\bigl[1 + (T - 1)\rho_X \rho_\varepsilon\bigr]",
    )

    add_figure(
        doc,
        ASSETS / "fig04_empirical_benchmarks.png",
        4,
        "经典实证方法基准：Q14 四模型事件研究 CAAR / BHAR 对比与 Petersen（2009）标准误膨胀曲线",
        "数据来源：Q14 实盘多模型事件研究输出（N=40，2 聚类事件日）及式（4）、式（5）解析基准。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig04_empirical_benchmarks.png",
    )

    add_h2(doc, "3.2  受限因变量、匹配、降维、时序与非对称波动率引擎（Chap 9–14）")
    add_body(
        doc,
        "针对第 9–10 章受限因变量与匹配模型：`tobitReg` 采用 Olsen 全局凹重参数化执行牛顿-拉夫森极大似然估计，完整输出左侧删失 Tobit 模型（Tobin, 1958）的三重边际效应（式 6）与 McDonald-Moffitt 集约/广延边际精确分解；`truncReg` 实现截断正态 MLE 并对比截断子样本 OLS 衰减；`multinomialLogit` 计算相对风险比（RRR）与平均边际效应，自动标记边际效应与原始系数符号反转（Sign Reversal）的中间类别；`psmMatch` 补齐倾向得分 ROC-AUC、共同支撑统计、AUC > 0.95 过拟合正性悖论预警、ATT/ATE 与马氏距离匹配；`synthControl` 新增预测变量 Z-score 标准化、前干预期 RMSPE 阈值安慰剂过滤与单侧缺口精确置换 p 值（Abadie et al., 2010）。",
    )

    add_numbered_equation(
        doc,
        6,
        [
            "∂E[<it>y</it>*|<it>X</it>]/∂<it>x</it>_{j} = β_{j}  ;      ∂E[<it>y</it>|<it>X</it>]/∂<it>x</it>_{j} = Φ(<it>z</it>) β_{j}",
            "∂E[<it>y</it>|<it>y</it>>0, <it>X</it>]/∂<it>x</it>_{j} = β_{j} [ 1 − λ(<it>z</it>)(<it>z</it> + λ(<it>z</it>)) ]",
        ],
        "其中，<it>z</it> = <it>X</it>β / σ 为标准化线性指数，Φ(·) 与 φ(·) 分别为标准正态分布函数与密度函数，λ(<it>z</it>) = φ(<it>z</it>) / Φ(<it>z</it>) 为逆米尔斯比率（IMR）。纯数据删失问题应汇报潜变量边际效应 β_{j}，而股利支付等角点解问题必须汇报无条件均值边际效应 Φ(<it>z</it>)β_{j} 或正观测条件边际效应，且恒满足严格衰减层级（Tobin, 1958）。",
        md_latex=r"\frac{\partial E[y^*|X]}{\partial x_j} = \beta_j,\quad \frac{\partial E[y|X]}{\partial x_j} = \Phi(z)\beta_j,\quad \frac{\partial E[y|y>0, X]}{\partial x_j} = \beta_j\bigl[1 - \lambda(z)(z + \lambda(z))\bigr]",
    )

    add_body(
        doc,
        "针对第 11–14 章多元统计、时间序列与波动率建模：`mleTripleTest` 实现 Wald / LR / LM 三重假设检验并验证线性模型有限样本不等式 W ≥ LR ≥ LM 及 Wald 非线性重参数化非不变性；`pcaAnalysis` 基于雅可比对称特征分解计算标准化相关矩阵、Bartlett 球形检验、基于逆相关矩阵的整体与分变量 KMO（MSA）以及方差贡献率加权综合指数；`acfPacf` 与 `arimaModel` 支持单变量 Durbin-Levinson 偏自相关、AR(<it>p</it>) 复根商业周期 2π/|arg(λ)|、MA 可逆性检验、不可逆两步趋势诊断、过度差分检测（ρ_{1} ≈ −0.5）与 80/20 样本外 RMSE 验证；`varAnalysis` 集成 HQIC、累计 IRF、多步预测与 Cholesky 排序最大 FEVD 漂移指标；`garchFamily` 与 `dccGarch`（Engle, 2002）统一封装对称 GARCH、GJR/T-ARCH、EGARCH、GARCH-M、IGARCH、动态条件相关及 Kupiec（1995）失败比例检验（式 7、式 8），并辅以 `volTriplet` 完整实现 Foucault 等（2011）三类波动率指标（Vol1/Vol2/Vol3）与 Amihud 非流动性比率：",
    )

    add_numbered_equation(
        doc,
        7,
        [
            "GJR-GARCH:  σ^{2}_{t} = ω + α <it>u</it>^{2}_{t−1} + γ <it>u</it>^{2}_{t−1} I(<it>u</it>_{t−1} < 0) + β σ^{2}_{t−1}   (γ > 0, α+½γ+β < 1)",
            "EGARCH:  ln σ^{2}_{t} = ω + α (|<it>z</it>_{t−1}| − √(2/π)) + γ <it>z</it>_{t−1} + β ln σ^{2}_{t−1}   (γ < 0)",
        ],
        "其中，<it>z</it>_{t−1} = <it>u</it>_{t−1} / σ_{t−1} 为滞后标准化新息，I(·) 为示性函数。两类模型对同一金融杠杆效应（负向冲击引发更大波动率抬升）具有严格相反的符号约定（Glosten et al., 1993; Nelson, 1991）。",
        md_latex=r"\begin{aligned}\sigma_t^2 &= \omega + \alpha u_{t-1}^2 + \gamma u_{t-1}^2 \mathbf{1}[u_{t-1}<0] + \beta \sigma_{t-1}^2 \quad (\gamma>0,\; \alpha+\tfrac{1}{2}\gamma+\beta<1) \\ \ln\sigma_t^2 &= \omega + \alpha\bigl(|z_{t-1}| - \sqrt{2/\pi}\bigr) + \gamma z_{t-1} + \beta \ln\sigma_{t-1}^2 \quad (\gamma<0)\end{aligned}",
    )

    add_numbered_equation(
        doc,
        8,
        ["<it>LR</it>_{POF} = −2 ln [ ((1 − <it>p</it>)^{T−x} <it>p</it>^{x}) / ((1 − <it>p̂</it>)^{T−x} <it>p̂</it>^{x}) ]  ∼  χ^{2}(1)"],
        "其中，<it>T</it> 为样本外回测交易日数，<it>x</it> 为实际损失穿透 VaR 阈值的次数，<it>p</it> 为名义显著性水平（如 1% 或 5%），<it>p̂</it> = <it>x</it> / <it>T</it> 为经验穿透率（Kupiec, 1995）。",
        md_latex=r"LR_{\mathrm{POF}} = -2 \ln\left[\frac{(1-p)^{T-x}p^x}{(1-\hat{p})^{T-x}\hat{p}^x}\right] \sim \chi^2(1)",
    )

    add_figure(
        doc,
        ASSETS / "fig05_tobit_garch_mechanics.png",
        5,
        "Tobit 三重边际效应严格层级与 McDonald-Moffitt 分解（左）及 GJR vs EGARCH 信息冲击曲线（右）",
        "数据来源：式（6）在 β=0.80, σ=2.0 处的精确解析解与式（7）在 GJR γ=+0.12、EGARCH γ=−0.10 处的 NIC 曲线。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig05_tobit_garch_mechanics.png",
    )

    add_h2(doc, "3.3  27 项领域技能路由、对称 14 引擎审校与可控 DGP 精度基准")
    add_body(
        doc,
        "为防止语言模型在撰写分析结论时偏离确定性引擎结果，Findex 配套建设了 27 项渐进披露领域技能卡（严格区分大小写 `VAR` 向量自回归与 `VaR` 风险价值，且单轮上限 2 张 Tier-1 卡片防提示膨胀）与对称 14/14 程序化审校矩阵。全部引擎返回值自动写入 `FactLedger` 事实账本，交付前必须通过全部 14 项确定性审校检查，其中包括三条金融计量硬红线：`E10`（Hausman 检验 p < 0.05 却选用 RE 报错；Tobit 缩放因子 < 0.90 却将原始 β 混作观测均值边际效应警示）、`E11`（PCA KMO < 0.50 或 Bartlett p ≥ 0.05 强行构指报错；ARIMA 触发过度差分却否认报错）以及 `A5`（GJR 违反 α + ½γ + β < 1 却宣称平稳或颠倒 GJR/EGARCH 杠杆符号极性时零容忍拦截）。表 3 给出了 12 组核心金融计量引擎在可控 DGP 基准下的实测精度核验结果。",
    )

    add_three_line_table(
        doc,
        3,
        "Findex 核心金融计量引擎可控 DGP 数学精度核验矩阵",
        ["计量引擎", "所属章节", "设定 DGP 理论基准 / 数学性质", "Findex 实测输出", "核验结论"],
        [
            ["`tTest`（Welch/Student）", "Ch02", "非等方差小样本，t_{0.025, 18} = 2.101", "Welch df = 17.06；t_{18,0.05} p = 0.05000", "PASS"],
            ["`olsDiagnostics`", "Ch03", "异方差 + 伪 U 型 + 多项式中心化不变性", "White p = 5.38e−10；RESET p = 1.27e−53；VIF 54.5→1.00", "PASS"],
            ["`bartikIV`（`ssaggregate`）", "Ch04", "BHJ（2022）地区层与冲击层加权 IV 严格等价", "|β̂_{region} − β̂_{shock}| = 1.11×10^{-15}（<1e−10）", "PASS"],
            ["`regressIV`（Hansen J）", "Ch04", "聚类稳健过度识别：有效双 IV vs 污染 IV", "有效 p = 0.680；污染 p = 2.91×10^{-9}", "PASS"],
            ["`panelRE / FD / Hausman`", "Ch05", "T=2 时 β̂_{FE} ≡ β̂_{FD}；Hausman/BP-LM 路由", "|FE − FD| = 2.2×10^{-16}；RE b = 1.530；Zhou <15% 预警", "PASS"],
            ["`famaMacBeth / EventStudy`", "Ch06/07", "Petersen 膨胀诊断；`constantMean`+Cowan+Corrado", "Petersen 比率 16.9×；Cowan p = 1.99e−4；Corrado 5.91e−4", "PASS"],
            ["`tobitReg` & `truncReg`", "Ch09", "左删失真值 β = 2.0 与截断 OLS 衰减对比", "Tobit β̂ = 1.999（Φ=0.393）；Trunc 1.789 vs OLS 1.161", "PASS"],
            ["`multinomialLogit`", "Ch09", "三分类中间类别边际效应与原始 β 符号反转", "自动捕获 `signReversals`；精确输出 RRR 与 AME", "PASS"],
            ["`psmMatch` & `synthControl`", "Ch10", "Logit PS ROC-AUC/ATE/马氏；SCM 标准化单侧 p", "PSM AUC = 0.754/ATE 精确；SCM 过滤置换 p 通过", "PASS"],
            ["`pcaAnalysis` & `mleTriple`", "Ch11", "KMO/Bartlett/Kaiser；线性模型 W ≥ LR ≥ LM", "KMO = 0.776，特征值 [2.86, 2.69, 0.13]；W=21.70≥LR=19.95≥LM=18.38", "PASS"],
            ["`arimaModel`", "Ch12/13", "US GNP AR(3) 10.83Q 周期；白噪声过度差分 ρ_{1}=−0.5", "识别复根周期 10.24Q；过度差分实测 ρ_{1} = −0.47 并拦截", "PASS"],
            ["`garchFamily` & `dccGarch`", "Ch11/14", "GJR γ>0 vs EGARCH γ<0 相反符号；DCC 动态相关", "GJR γ = +0.227 / EGARCH γ = −0.144（NIC 2.02/1.78）；DCC ρ = 0.646", "PASS"],
        ],
        col_weights=[2.15, 0.85, 2.85, 3.15, 1.00],
        alignments=["L", "C", "L", "L", "C"],
        note_str="全部引擎在零外部依赖条件下实现，且在 Node.js 与离线浏览器 Chromium 中保持比特级数值一致。",
        source_str="Findex 自动化 DGP 精度基准测试套件实测日志。",
        font_size=7.7,
    )

    # =================================================================
    # CHAPTER 4
    # =================================================================
    add_h1(doc, "4  前端研究工作台交互设计与可复现工程体系", page_break=True)

    add_h2(doc, "4.1  新现代主义金融画刊视觉规范与无障碍排版系统")
    add_body(
        doc,
        "学术实证工具的界面设计应在信息密度与长期阅读舒适度之间取得审慎平衡。Findex 前端工作台基于零外部前端框架的纯原生 HTML/CSS/SVG 构建，遵循“新现代主义金融画刊与极简折纸二维动效”美学体系：浅色主题采用温润棉纸画布（`#FAF8F2` / `#FFFDF8`）、深墨炭字色（`#191D1A`）与松针绿强调色（`#1B4332`）；暗色主题采用有机深雪松黑（`#111613` / `#171D19`）、月白字色（`#ECEEE6`）与青瓷亮绿（`#8BD3A8`），双主题正文对比度均超过 13:1。全站所有回归系数、标准误、p 值与上下文遥测严格启用 `tabular-nums lining-nums` 等宽数字对齐，全部二维微动效仅作用于 GPU 合成属性（`transform / opacity / stroke-dashoffset`）并完整遵循 `prefers-reduced-motion` 系统偏好。",
    )

    add_h2(doc, "4.2  工作台主页布局与 22 项分类研究模板")
    add_body(
        doc,
        "图 6 呈现了直接运行于离线单文件 `file:///.../Findex.html` 的浅色主界面（2880×1800 Retina 实机截图）。居中折纸主视觉下方集成三项科研高频控制：第一，一键切换“快速 / 标准 / 深度”三档推理力度（分别对应 8 / 28 / 56 轮预算与独立 Critic 审稿策略）；第二，键入斜杠命令 `/` 或点击“模板”即刻呼出 22 项机构级结构化研究模板（按科研计量 7 项、公司金融 8 项、投研风控 7 项清晰分组，覆盖 `/did`、`/csdid`、`/fama-macbeth` 等高频实证范式）；第三，底部实时显示上下文环形占比表（128K 5%）、本地/联机模式切换及零延迟本地试算坞。",
    )
    add_figure(
        doc,
        SHOWCASE / "ui-01-home-light.png",
        6,
        "Findex 浅色研究工作台主页（#home）：三档力度切换与 22 项分类研究模板面板",
        "数据来源：离线单文件 Findex.html 在 Chromium 2880×1800（DPR=2）下的实机渲染截图。",
        width_cm=15.4,
        framed=True,
        rel_md_path="studio/eval/showcase/ui-01-home-light.png",
    )

    add_h2(doc, "4.3  Codex 执行态透明化与无损中途中继插话机制")
    add_body(
        doc,
        "为消除长耗时实证计算过程中的“黑箱等待”，图 7 展示了 Findex 的活跃执行卡片（Working Card）：顶部实时标注锁域并发波次状态（并行调用 ×4）与已加载的领域技能标签（面板与 IV 专精、时序与波动率族）；中部呈现紧凑的 4 阶段执行蓝图（数据核验 → 确定性建模 → 成果交付 → 14 项审计）及可折叠实时研究计划清单（S1–S4）。尤为关键的是，执行期间输入区始终保持开放状态，研究者可随时键入补充指令（如追加聚类稳健 Mundlak CRE 检验或 GJR/EGARCH 符号对照表），系统在下一工具轮边界通过 `pollSteering` 无损吸收引导而不中断已完成的计量步骤，同时底部实时回显 KV-Cache 命中率徽章（缓存 89%）。",
    )
    add_figure(
        doc,
        SHOWCASE / "ui-02-codex-working.png",
        7,
        "Codex 级金融计量实时执行态：并行波次、4 阶段蓝图、KV 缓存遥测与无损中途中继插话",
        "数据来源：离线单文件 Findex.html 在 Chromium 2880×1800（DPR=2）下的实机渲染截图。",
        width_cm=15.4,
        framed=True,
        rel_md_path="studio/eval/showcase/ui-02-codex-working.png",
    )

    add_h2(doc, "4.4  学术三线回归表与分屏 Stata 17 复现代码工程")
    add_body(
        doc,
        "学术实证的规范交付不仅包括结论解读，更要求输出可直接投稿与复核的三线表及可执行脚本。图 8 展示了面板模型选择、Bartik BHJ 2SLS 与 GJR/EGARCH 综合实证后的分屏交付视图：左侧主栏以“14/14 审计通过”徽章领衔，上方四联 KPI 卡片汇总核心估计值与统计量，紧随其后为严格遵循顶刊格式的三线回归表（完整保留 `*** p<0.01, ** p<0.05, * p<0.1` 星号标注、括号内标准误对齐及文献直链）；右侧 472 px 分屏窗格同步呈现自动折行、零水平溢出的 Stata 17 `.do` 复现脚本（覆盖 `winsor2`、`xtsum`、`xtreg fe/re`、`hausman`、`xttest0`、`ssaggregate` 与 `tarch/egarch`），并支持一键导出 R（`.R`）、Python（`.py`）、LaTeX（`.tex`）、Word（`.docx`）及含活公式的 `.xlsx` 工作簿。",
    )
    add_figure(
        doc,
        SHOWCASE / "ui-03-econometrics-table-code.png",
        8,
        "研究交付与可复现分屏视图：KPI 摘要卡、规范三线回归表及右侧 472 px 自动折行 Stata 17 复现脚本",
        "数据来源：离线单文件 Findex.html 在 Chromium 2880×1800（DPR=2）下的实机渲染截图。",
        width_cm=15.4,
        framed=True,
        rel_md_path="studio/eval/showcase/ui-03-econometrics-table-code.png",
    )

    add_h2(doc, "4.5  暗色雪松主题与对称 14/14 确定性证据链审校档案")
    add_body(
        doc,
        "图 9 展示了暗色雪松主题下开启的 Harness 审校与证据链报告弹窗（Verification Dossier Modal）。顶部明确公示 14 项确定性引擎核验状态、64 位 FNV 证书指纹（`#7c41e9f08a3b`）与独立质检结果（0 错 · 0 提示）；主体以 7×2 对称矩阵逐一列示表格加总、组合加权、草稿痕迹、目录一致、合规红线、FactLedger 数值对齐、封闭题隔离、章节覆盖、复式会计恒等式、公司金融不变量、事实溯源、计量显著性与因果规范（含 `E10/E11`）、高阶模型不变量及波动率与组合不变量（含 `A5`）全部 14 项校验明细，实现全流程零黑盒可审计交付。",
    )
    add_figure(
        doc,
        SHOWCASE / "ui-04-dossier14-dark.png",
        9,
        "暗色雪松主题下的对称 14/14（7×2）确定性审校矩阵与 FactLedger 证据链档案弹窗",
        "数据来源：离线单文件 Findex.html 在 Chromium 2880×1800（DPR=2）下的实机渲染截图。",
        width_cm=15.4,
        framed=True,
        rel_md_path="studio/eval/showcase/ui-04-dossier14-dark.png",
    )

    add_academic_callout(
        doc,
        "前端工程与可复现交付小结",
        "综上，Findex 前端工作台通过四项统一设计标准打通了“实证计算—界面交互—期刊交付”的最后一公里：（1）双主题高对比度排版（棉纸浅色与深雪松暗色对比度均超 13:1，数字 KPI 与三线表统一等宽对齐）；（2）Codex 级执行透明化（实时呈现并发波次、4 阶段蓝图与 KV-Cache 命中率，并支持运行中无损插话引导）；（3）472 px 自动换行分屏预览（同步输出可直接运行的 Stata 17 / R / Python 复现脚本与防星号转义三线表）；（4）零外部依赖离线封装（全部界面与 14/14 证据链档案均打包为单一 3.49 MB HTML 文件，签发 64 位可核验指纹）。",
        accent="teal",
    )

    # =================================================================
    # CHAPTER 5
    # =================================================================
    add_h1(doc, "5  30 题课纲内金融计量实盘 API 评测与误差剖析", page_break=True)

    add_h2(doc, "5.1  评测方案设计：课纲溯源、五维 rubric 与双轨透明口径")
    add_body(
        doc,
        "为客观检验 Findex 在真实学术场景中的端到端研究能力，本文构建了包含 30 道高阶题目的全开源闭卷评测题库（`fe-exam-30-questions.md`）与断点续跑评测器。评测设计遵循三项严格标准：第一，**100% 课纲内溯源**，30 题精准覆盖第 1–7、9–14 共 13 个核心内容章节（并融入第 8 章主表复现标准），每题均标注具体讲义页码或动态课件编号；第二，**理论与实证严格 1:1 均衡**，包含 15 道高阶数学推导与因果识别审稿题（Theory/ID）及 15 道附带 CSV 数据表的全流程实证题（Empirical/CSV，共 22 份可控种子数据集，合计 21,174 行样本），全部理论与数值真值经独立 Python（`numpy / scipy / statsmodels`）程序交叉锁定；第三，**五维百分制刚性评分**（D1 数学推导与识别理论 25 分、D2 精确数值计算 30 分、D3 方法论陷阱识别 25 分、D4 工具调用与 14 引擎审校合规 10 分、D5 学术表达与三线表规范 10 分）。",
    )
    add_body(
        doc,
        "全量实盘评测调用线上 `deepseek-flash` API（`effort = standard`，并发度 3），30 题全部无错完卷。依据学术评测透明性规范，本文同步汇报双轨得分：（1）**原始自动正则评分**均分为 **91.05 / 100**（中位数 94.5，25/30 达标）；（2）**专家人工审计评分**均分为 **97.43 / 100**（中位数 100.0，30/30 全部达标，28/30 达到 90 分以上，19/30 获得满分）。人工审计严格限定于剔除纯字面正则误杀（如 Unicode 下标 `σ₁²/σ₂²`、无空格 LaTeX 公式、中文同义表述及 `run_script`/`calculate` 工具别名差异），对全部真实推导瑕疵与口径偏差一分不加、全数保留。",
    )

    add_figure(
        doc,
        ASSETS / "fig10_chapter_scores.png",
        10,
        "13 个课程核心章节实盘 API 评测双轨成绩对比（自动均分 91.05 vs 审计均分 97.43）",
        "数据来源：Findex 30 题课纲内 DeepSeek Live API 实盘评测双轨汇总。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig10_chapter_scores.png",
    )

    add_h2(doc, "5.2  分题型表现、工具调用结构与程序化审校通过率")
    add_body(
        doc,
        "分题型统计呈现出显著的“实证优于纯理论”特征：**15 道 CSV 实证题审计均分达 97.79（原始 93.23），高于 15 道理论与识别题的 97.06（原始 88.87）**。这一现象表明，当任务挂载真实数据表并经由确定性计量引擎与隔离沙箱 `run_script` 求解时，系统几乎完全消除了数值幻觉；而少数真实扣分（如 Q24 的代数缩放倒置与 Q17 的手算截断尾概率符号误用）均发生在语言模型脱离工具自行手算中间公式之时，从反面印证了确定性计算引擎的决定性价值。",
    )
    add_body(
        doc,
        "在全量 **805 次实盘工具调用**（场均 26.8 次/题；实证题均 36.5 次 vs 理论题均 17.2 次）中，通用金融沙箱 `run_script` 以 **310 次（38.5%）** 居首，与虚拟检索 `excerpt`（59）、精确核算 `calculate`（46）、回归估计 `estimate`（40）、学术文献检索 `papers`（35）、时序波动率 `timeseries`（24）及稳健诊断 `robustness`（23）形成高度互补的双引擎协同格局。在审校门禁层面，全部 25 次触发 Stage-A 14 引擎审校的报告交付题中，**24/25（96.0%）** 以 0 错误一次通过（唯一告警为 Q18 引擎-2 对减法分数字符串的正则误读），其余 5 道直接回复题离线复检亦无任何算术或逻辑错误。",
    )

    add_figure(
        doc,
        ASSETS / "fig11_question_scores_tools.png",
        11,
        "Q01–Q30 逐题双轨成绩分布（红柱标示 Q17/Q18/Q24 三大典型瑕疵）与 805 次实盘工具调用结构",
        "数据来源：Findex 30 题实盘全量遥测日志（fe-exam-30-results.json）。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig11_question_scores_tools.png",
    )

    add_h2(doc, "5.3  30 题实盘 API 评测完整成绩单")

    raw_exam = json.loads(RESULTS_JSON.read_text(encoding="utf-8"))["questions"]
    q_meta = {
        "Q01": ("最低工资×机器人识别审稿", 100.0, "直答/0错", "指出城市层聚类、city×year 共线性与交错冲击"),
        "Q02": ("本命年/50%RDD/媒体鼓励实验", 100.0, "14/14 PASS", "年龄周期混淆+安慰剂、断点操纵+平滑检验与鼓励 IV 完备"),
        "Q03": ("CSMAR 合并/多阈值缩尾/Welch t", 100.0, "14/14 PASS", "核算 6 行缺失、跳过二元缩尾、揭穿合并 t 虚假 1% 显著"),
        "Q04": ("Pareto α=1.5 CLT/偏态缩尾偏误", 100.0, "14/14 PASS", "有限均值/发散方差与不等方差反保守证明完整（正则漏下标）"),
        "Q05": ("Gu-Kelly-Xiu OOS-R^{2} 与相关 VI_{j}", 100.0, "14/14 PASS", "精确证明零基准恒等式及固定 β 下 VI_{1}+VI_{2} > R^{2}_{full}"),
        "Q06": ("假 U 型离群陷阱/中心化 VIF/P1-P5", 100.0, "14/14 PASS", "识别 96% 单侧支撑伪 U 型，中心化降 VIF 且拟合完全不变"),
        "Q07": ("多元测量误差/禁止回归/DWH 陷阱", 100.0, "14/14 PASS", "完备推导多元污染方向不定、禁止回归非一致与无效 IV 反例"),
        "Q08": ("过度识别冲突与 Bartik BHJ 等价", 100.0, "直答/0错", "AR 空集+Hansen J 拒绝冲突；脚本偏离 FWL 时诚实拒宣等价"),
        "Q09": ("T=2 FE≡FD/TWFE 共线性/Zhou 衰减", 100.0, "14/14 PASS", "严密证明 T=2 恒等、exper 在 TWFE 退化而 exper^{2} 留存"),
        "Q10": ("面板决策树 OLS/RE/FE/FD/四 SE", 94.0, "14/14 PASS", "Hausman→BP-LM、三类 R^{2} 与四类标准误完备，细项略简"),
        "Q11": ("Petersen（2009）FM 误偏精确推导", 100.0, "14/14 PASS", "精确解 8.60×/2.933×/3.786× 与 NW vs 双向聚类（正则漏公式）"),
        "Q12": ("1D/2D 5×5 分组/FF3-GRS/FM-Shanken", 92.5, "14/14 PASS", "顺序与独立双排序、GRS 与 Shanken 修正齐备，个别数值略差"),
        "Q13": ("共同事件日 2.44× 膨胀与 KL 模型", 93.8, "14/14 PASS", "5.95/2.439× 与泄露路径精准；瑕疵：D_{it} 误标事件虚拟（−6.25）"),
        "Q14": ("四基准事件研究/方差加倍/day-2 泄露", 100.0, "直答/0错", "Patell 5.25 vs BMP 2.58（2.04×）、day −2 泄露 t=3.34 精准"),
        "Q15": ("LPM/Logit/Probit 尺度尾差与 5% 欺诈", 100.0, "14/14 PASS", "LR=177.43、12.22× 尾差尺度换算与 95% 准确率为 0 召回精准"),
        "Q16": ("Tobit 三重 ME 与 McDonald-Moffitt", 100.0, "14/14 PASS", "理论 0.800/0.553/0.389（48.6%/51.4%）与 T1 实证全中"),
        "Q17": ("TruncReg IMR 与 MLogit 符号反转", 86.7, "14/14 PASS", "CSV 工具全对（MLogit 反转 −0.1028）；瑕疵：手算错用下截断 IMR"),
        "Q18": ("PSM 偏误分解/AUC 与正性悖论", 94.0, "Engine-2 FP", "+5.6/+2.0/+3.6 与 AUC=0.99 精准；瑕疵：总体 SD 120% vs 150%"),
        "Q19": ("合成控制单形权重/污染/前 RMSPE", 100.0, "14/14 PASS", "7/7 数值由 run_script 精确求解（D4 原期 calculate 别名）"),
        "Q20": ("非随机选择破坏 DID→PSM vs SCM", 100.0, "14/14 PASS", "完整演示平行趋势失效并对比 PSM 与 SCM 端到端估计"),
        "Q21": ("MLE Fisher/Wald≥LR≥LM 与非不变性", 95.0, "14/14 PASS", "三重检验与非线性重参数化推导严谨，细部展开微扣 5 分"),
        "Q22": ("PCA KMO/Bartlett/Kaiser-80% 综合指数", 100.0, "14/14 PASS", "精确特征分解、KMO/Bartlett 门禁与加权综合创新指数全中"),
        "Q23": ("GARCH-VaR 穿透爆炸与 DCC 传染", 96.7, "14/14 PASS", "77.8%/22.2% 波动-相关分解与 13.96% 穿透精确，漏印平稳 ρ"),
        "Q24": ("时序 OLS LRV 膨胀/NW 带宽/季节陷阱", 88.0, "14/14 PASS", "LRV=3.546/L=4 准确；瑕疵：t 值误除 1.883 得 0.744（−12.0）"),
        "Q25": ("AR(3) 10.83Q 复根与 MA 可逆对偶", 91.4, "直答/0错", "AR(3) 平稳/半衰期与 θ vs 1/θ 对偶精确，个别展开略简"),
        "Q26": ("两步趋势顺序/过度差分/ADF 功效模拟", 100.0, "14/14 PASS", "6/6 实算全中 + 现场 500 次蒙特卡洛证明 φ=0.96 功效仅 7.0%"),
        "Q27": ("ARMA(1,1) Yule-Walker 断裂与 Wold", 93.8, "14/14 PASS", "k≤q 断裂机制与 ψ 权重预测方差精确，少量表述微扣"),
        "Q28": ("VAR 稳定谱半径与 47pp Cholesky 漂移", 100.0, "14/14 PASS", "9/9 数值全中：λ_{1}=0.8236、h=2 漂移 +47.04 pp、F=8.05"),
        "Q29": ("Vol1-3/IVOL 三派与 Euronext 实验", 100.0, "直答/0错", "7/7 数值+DOI 核验三派文献，精准识别截面符号全反（+0.45 pp）"),
        "Q30": ("ARCH-LM/GARCH 预测/GJR-EGARCH 符号", 97.0, "14/14 PASS", "LM=32.0、h=10 幂次 h−1=9、实证 GJR +0.171 vs EGARCH −0.108"),
    }

    t4_rows = []
    for qid in sorted(raw_exam.keys()):
        r = raw_exam[qid]
        raw_s = float(r["grade"]["score"])
        topic, aud_s, aud_v, finding = q_meta[qid]
        qtype = "理论" if "Theory" in r["type"] else "实证"
        t4_rows.append([
            qid,
            f"Ch{r['chapter']:02d}",
            qtype,
            topic,
            f"{raw_s:.1f}",
            f"**{aud_s:.1f}**" if aud_s >= 99.9 else f"{aud_s:.1f}",
            str(len(r["toolsUsed"])),
            aud_v,
            finding,
        ])

    add_three_line_table(
        doc,
        4,
        "Findex 金融计量 30 题实盘 API 评测完整成绩单（Q01–Q30）",
        ["题号", "章", "类型", "核心考点与设计陷阱", "原始分", "审计分", "工具", "审校状态", "关键核验发现"],
        t4_rows,
        col_weights=[0.62, 0.58, 0.58, 2.35, 0.72, 0.72, 0.55, 1.05, 2.83],
        alignments=["C", "C", "C", "L", "R", "R", "R", "C", "L"],
        note_str="原始均分 91.05（中位数 94.5）；专家核验均分 97.43（中位数 100.0），理论 15 题均分 97.06，实证 15 题均分 97.79；累计工具调用 805 次，实盘 KV-Cache 命中率 95.3%。",
        source_str="30 题 DeepSeek Live API 实盘评测日志及人工法医复核记录。",
        font_size=7.2,
        zebra=True,
    )

    add_h2(doc, "5.4  四大典范实盘案例深度剖析")

    add_h3(doc, "5.4.1  Q08（Chap 4）：过度识别冲突诊断、Bartik 等价与科研诚实边界")
    add_body(
        doc,
        "在 Part A（N=1,000，50 聚类）中，Findex 准确对比了 OLS（2.1517）、单工具 2SLS（z1: 1.4695，95% AR CI [1.356, 1.564]）、单工具 2SLS（z2: 2.3541，95% AR CI [2.257, 2.461]）与双工具过度识别 2SLS（1.8682，AR 置信集退化为空集，F=397.90），通过 Sargan（200.57）与聚类稳健 Hansen J（40.50，p=1.97×10^{-10}）强烈拒绝联合外生假设，并严正指出过度识别检验本身无法指认具体失效工具。在 Part B（L=120 地区 × K=20 行业）中，内置 `bartikIV` 引擎经严格 FWL 正交残差化达成 |β̂_{region} − β̂_{shock}| = 4.63×10^{-12}（单测 1.11×10^{-15}）；而在实盘 Q08 中，模型在沙箱自编脚本时误对未正交化的原始 w̄_{n} 聚合，得到 1.8162 与 1.7576（差 0.0586）——系统坚决拒绝掩盖差异，主动以风险提示声明“未达 <1e−10 等价阈值，不可宣称通过验证”，并精准指出 K=20 ≪ L=120 时冲击层标准误（0.270）显著大于地区层 HC1 标准误（0.184），体现了良好的科研诚实性。",
    )

    add_h3(doc, "5.4.2  Q16（Chap 9）：Tobit 三重边际效应层级与 McDonald-Moffitt 分解")
    add_body(
        doc,
        "针对零股利角点解中“y>0 时 y=y* 故正观测条件边际效应等于 β”的经典误区，Findex 先在理论基准点（β=0.80, σ=2.0, z=0.50）按式（6）精确求得三重边际效应的严格递减层级：潜变量 0.8000 > 无条件观测 0.5532 > 正观测条件 0.3889，并将 0.5532 精确分解为集约边际 0.2689（48.62%）与广延边际 0.2842（51.38%）；随后在 `dividend_tobit.csv`（N=800，344 家零股利）上调用确定性 `tobitReg` 实估出 β̂_{roa} = 0.8860（SE 0.0597）、σ̂ = 2.1370 及实证三重边际效应 0.8860 / 0.4989 / 0.3617，准确量化全样本 OLS（0.4935，衰减至 55.7%）与正子样本 OLS（0.4239，衰减至 47.8%）的双重衰减偏误。",
    )

    add_h3(doc, "5.4.3  Q26（Chap 13/12）：两步趋势不可逆顺序与现场蒙特卡洛 ADF 功效证明")
    add_body(
        doc,
        "在 `macro_trend_export.csv`（T=360）上，Findex 严谨证明了对数线性确定性趋势在水平值下必然产生随时间指数扩张的条件方差（实测水平序列组均值与组标准差相关系数高达 +0.9895，取对数后反转为 −0.6542），由此锁定“先取对数、再判趋势”的不可逆诊断顺序；验证白噪声过度差分后方差放大 2.14 倍、一阶自相关 ρ_{1} = −0.5091 并注入不可逆 MA 单位根 θ̂ = −0.9591（t = −71.3）；在论证“ADF 检验不拒绝原假设不等于证明随机游走”时，自主调用 `run_script` 现场运行 500 次蒙特卡洛模拟（φ=0.96, T=100），以实证分布证实 5% 水平下的检验功效仅为 7.0%（图 12A），并对独立随机游走伪回归（t = 39.29, R^{2} = 0.8118，残差 ADF τ = −2.21 > −3.34）完成规范协整判伪。",
    )

    add_h3(doc, "5.4.4  Q30（Chap 14）：GARCH 多步预测幂次陷阱与相反杠杆符号约定实证")
    add_body(
        doc,
        "针对波动率建模的高发误区，Findex 精确核算 ARCH-LM(5) = 32.00（p = 1.63×10^{-5}）与 GARCH(1,1) 持续性 0.96、半衰期 16.98 天，准确识别 h=10 步方差预测须采用 h−1 = 9 次幂（得 σ̂^{2}_{T+10} = 0.0007155，年化波动 42.46%，并明示误用 10 次幂所得 0.0006989）；验证 GJR-GARCH 平稳条件 α + ½γ + β = 0.95 < 1（避免错算 α+γ+β = 1.01 误判非平稳）；在 `stock_vol_leverage.csv`（T=1,000）上实估得到 GJR γ̂ = +0.1709 > 0（NIC 比 1.682×）与 EGARCH γ̂ = −0.1075 < 0（NIC 比 1.537×），以正反两组实测参数印证式（7）的相反杠杆符号约定，全篇通过 14/14 审校。",
    )

    add_figure(
        doc,
        ASSETS / "fig12_hardcore_cases_latency.png",
        12,
        "四大高难度实盘专题可视化（Q26 ADF 功效、Q18 PSM 正性、Q28 VAR 漂移）与延迟画像",
        "数据来源：Q26 500 次蒙特卡洛模拟、Q18 Beta 密度正性演示、Q28 双变量 VAR(1) 解析矩阵与 30 题实盘耗时日志。",
        width_cm=15.8,
        rel_md_path="studio/eval/report_assets/fig12_hardcore_cases_latency.png",
    )

    add_h2(doc, "5.5  法医级瑕疵剖析：三大真实扣分点与工程改进启示")
    add_academic_callout(
        doc,
        "诚实误差披露与归因分析",
        "逐行人工审计在 30 题全量样本中明确识别出 3 处真实推导/口径瑕疵与 1 处审校引擎正则误报，本文均如实保留相应扣分并剖析成因："
        "（1）**Q24（审计 88.0，扣 12.0 分）**：模型准确求出长程方差膨胀 3.5455、标准误膨胀 1.8829× 与 Newey-West 带宽 L = 4，但在手算名义 t 值缩放时误将乘法 1.40 × 1.8829 = 2.6361 错作除法 1.40 / 1.8829 = 0.7435，进而推导出错误的实际拒真率 45.72%（真值 29.79%）；"
        "（2）**Q17（审计 86.7，扣 13.3 分）**：在真实 CSV 上调用 `truncreg` 与 `mlogit` 工具 100% 准确捕获了 OLS 衰减及多项 Logit 符号反转（−0.1028 < 0），但在 Part A 手算上截断（y < 1600）逆米尔斯比率时误套用下截断危险率 φ(0.5)/(1−Φ(0.5)) = 1.1411（正确应为上截断 φ(0.5)/Φ(0.5) = 0.5092），致衰减因子算错为 −0.8726（真值 +0.4862）；"
        "（3）**Q18（审计 94.0，扣 6.0 分）及 Engine-2 误报**：准确导出 +5.60 / +2.00 / +3.60、ROC-AUC = 0.80 与 AUC = 0.99 正性悖论，但计算匹配前标准化均值差（SMD）时采用了总体二元标准差 0.50（得 120%）而非 Rosenbaum-Rubin 组内合并标准差 0.40（150%）；同时审校 Engine-2 正则将 `1 − 0/120 = 100%` 截断误读为 `0/120 = 100%`，构成全场唯一一次程序化审校误报。此外 Q13（93.8）存在一处将 Kaplanski-Levy（2010）星期虚拟变量 D_{it} 误标为事件虚拟的笔误。上述误差共同揭示了一个清晰规律：凡经确定性引擎计算的结果均保持 100% 数值精准，而脱离工具的纯手算分步代数推导仍是主要风险来源。",
        accent="vermilion",
    )

    # =================================================================
    # CHAPTER 6
    # =================================================================
    add_h1(doc, "6  全栈工程质量验证、研究局限与结语", page_break=True)

    add_h2(doc, "6.1  全栈工程质量门禁与零依赖离线部署验证")
    add_body(
        doc,
        "为满足课堂演示、考场无网运行与科研成果长期复现的严苛要求，Findex 严格恪守零第三方 npm 生产依赖（`pkgDeps = 0`）、零本地文件系统越权读写（`LocalFsHits = 0`）与零硬编码密钥（`SecretHits = 0`）三项安全底线，最终编译输出单一自包含文件 `Findex.html`（3,488,330 字节，约 3.49 MB）。该文件在 `file://` 离线协议下可直接运行全部 77 项金融计量引擎、浏览器 Worker 隔离沙箱、8 类活公式 `.xlsx` 工作簿生成器与 6 类学术复现代码导出器。表 5 汇总了系统五道全栈自动化工程门禁的实测结果。",
    )

    add_three_line_table(
        doc,
        5,
        "Findex 全栈工程质量门禁与自动化回归验证汇总",
        ["质量验证门禁", "覆盖范围与核心校验项", "实测结果", "关键工程证据"],
        [
            ["语法、安全与契约静态审计", "35 份前端核心脚本 + 网关服务、CSS 括号平衡、密钥与 FS 扫描", "**36/36 PASS**", "`SecretHits=0`, `LocalFsHits=0`, `closeScript=0`, CSS 1021/1021"],
            ["全套 7 组回归单元测试", "`node --test studio/*.test.mjs`（覆盖 Ch2–14 全引擎与审校契约）", "**96/96 PASS**", "9.48 s 全通过，锁定 77 引擎、27 技能与对称 14/14 审校"],
            ["全场景零成本 QA 总门禁", "混沌容错、全谱方法、红队安全、Codex 并发与实时情报综合测试", "**163/163 PASS**", "零历史回归；SSRF 11/11、沙箱逃逸 6/6 全数拦截"],
            ["离线 Chromium `file://` 实跑", "无本地服务、无外网直接打开 `Findex.html` 实测全引擎与沙箱", "**48/48 PASS**", "5/5 阶段通过，`consoleErr=0`；与 Node 证书指纹比特一致"],
            ["单文件构建与 Retina 界面门禁", "`npm run build` 编译 24/24 内联脚本 + 4 屏 2880×1800 UI 核验", "**24/24 + 4/4**", "`Findex.html = 3,488,330 B`，16/16 核心标记完整，0 水平溢出"],
        ],
        col_weights=[2.1, 3.6, 1.5, 2.8],
        alignments=["L", "L", "C", "L"],
        note_str="全部自动化工程验证均在零付费 LLM 成本、零残留后台进程（LingeringFindexNode = 0、LingeringTestChrome = 0）下闭环完成。",
        source_str="Findex 自动化单元测试、离线浏览器实跑与静态安全审计报告。",
        font_size=8.0,
    )

    add_h2(doc, "6.2  研究局限与后续改进方向")
    add_body(
        doc,
        "客观审视系统当前能力边界，仍存在四项有待深化改进的方向：第一，针对纯理论手算题（如 Q24 与 Q17）暴露的分步代数失误，后续拟在运行时 Harness 层引入公式级符号-数值强制双验算钩子，要求所有含参数代入的理论推导均须通过沙箱脚本复核；第二，针对审校 Engine-2 对 `1 − 0/120 = 100%` 的正则误匹配边界，应将算术等式提取器升级为前缀运算符感知的轻量表达式抽象语法树（AST）解析器；第三，受纯浏览器单文件沙箱内存上限约束，内置引擎最适用于 50,000 行以内的常规面板与教学实证，对于千万级高频逐笔数据或十万级高维双向固定效应仍需借助 Findex 导出的 Stata 17 / Python 脚本在服务端集群执行；第四，未来可进一步向 Johansen 多变量协整、非对称分位数动态面板以及重尾 Student-t / 极值理论（EVT）VaR 拓展，以增强极端危机样本下的巴塞尔风险计量稳健性。",
    )

    add_h2(doc, "6.3  结语")
    add_body(
        doc,
        "围绕《金融计量学》第 1–14 章全部课程内容开展的系统化研习与 Findex 全栈工程实践表明，金融计量研究的真正价值不在于机械输出显著性星号，而在于对因果识别边界的清醒判断、对渐近与有限样本分布机理的精确把握，以及对计算与报告全链路的严格可审计性。从 Petersen（2009）揭示的 Fama-MacBeth 公司效应标准误偏误、Borusyak 等（2022）确立的 Shift-Share 冲击层等价定理，到 Tobit 三重边际效应层级、VAR Cholesky 排序引发的 47 个百分点方差分解漂移，再到 GJR-GARCH 与 EGARCH 截然相反的杠杆符号约定——唯有将严谨的计量理论编码为确定性数值引擎与硬性审校契约，人工智能系统才能成为金融学者值得信赖的科研协作者。谨向许泳昊老师一学期以来系统严谨的课堂讲授与 32 份动态实验课件致以诚挚感谢。",
    )

    # =================================================================
    # REFERENCES (STRICT GB/T 7714-2015)
    # =================================================================
    add_h1(doc, "参考文献", page_break=True)

    gb_refs = [
        "[1] 陈强. 计量经济学及 Stata 应用[M]. 北京: 高等教育出版社, 2015: 195-210.",
        "[2] 柳光强, 孔高文. 高管海外经历是否提升了薪酬差距[J]. 管理世界, 2018, 34(8): 130-142.",
        "[3] 谢红军, 吕雪. 负责任的国际投资: ESG 与中国 OFDI[J]. 经济研究, 2022, 57(3): 83-99.",
        "[4] 邹文理, 王曦, 谢小平. 央行沟通、市场预期与资产价格: 基于事件研究法的实证分析[J]. 金融研究, 2020(5): 38-56.",
        "[5] ABADIE A, DIAMOND A, HAINMUELLER J. Synthetic control methods for comparative case studies: estimating the effect of California's tobacco control program[J]. Journal of the American Statistical Association, 2010, 105(490): 493-505.",
        "[6] ANG A, HODRICK R J, XING Y, et al. The cross-section of volatility and expected returns[J]. The Journal of Finance, 2006, 61(1): 259-299.",
        "[7] BORUSYAK K, HULL P, JARAVEL X. Quasi-experimental shift-share research designs[J]. The Review of Economic Studies, 2022, 89(1): 181-213.",
        "[8] BREUSCH T S, PAGAN A R. The Lagrange multiplier test and its applications to model specification in econometrics[J]. The Review of Economic Studies, 1980, 47(1): 239-253.",
        "[9] CHEN Y, YANG D Y. The impact of media censorship: 1984 or brave new world?[J]. American Economic Review, 2019, 109(6): 2294-2332.",
        "[10] CORRADO C J. A nonparametric test for abnormal security-price performance in event studies[J]. Journal of Financial Economics, 1989, 23(2): 385-395.",
        "[11] COWAN A R. Nonparametric event study tests[J]. Review of Quantitative Finance and Accounting, 1992, 2(4): 343-358.",
        "[12] ENGLE R. Dynamic conditional correlation: a simple class of multivariate generalized autoregressive conditional heteroskedasticity models[J]. Journal of Business & Economic Statistics, 2002, 20(3): 339-350.",
        "[13] FAMA E F, MACBETH J D. Risk, return, and equilibrium: empirical tests[J]. Journal of Political Economy, 1973, 81(3): 607-636.",
        "[14] FISMAN R, HUANG Y, NING B, et al. Superstition and risk taking: evidence from \"zodiac year\" beliefs in China[J]. Management Science, 2023, 69(9): 5311-5330.",
        "[15] FOUCAULT T, SRAER D, THESMAR D J. Individual investors and volatility[J]. The Journal of Finance, 2011, 66(4): 1369-1406.",
        "[16] GLOSTEN L R, JAGANNATHAN R, RUNKLE D E. On the relation between the expected value and the volatility of the nominal excess return on stocks[J]. The Journal of Finance, 1993, 48(5): 1779-1801.",
        "[17] GOSSET W S (STUDENT). The probable error of a mean[J]. Biometrika, 1908, 6(1): 1-25.",
        "[18] GU S, KELLY B, XIU D. Empirical asset pricing via machine learning[J]. The Review of Financial Studies, 2020, 33(5): 2223-2273.",
        "[19] HANSEN L P. Large sample properties of generalized method of moments estimators[J]. Econometrica, 1982, 50(4): 1029-1054.",
        "[20] HAUSMAN J A. Specification tests in econometrics[J]. Econometrica, 1978, 46(6): 1251-1271.",
        "[21] KAPLANSKI G, LEVY H. Sentiment and stock prices: the case of aviation disasters[J]. Journal of Financial Economics, 2010, 95(2): 174-201.",
        "[22] KUPIEC P H. Techniques for verifying the accuracy of risk measurement models[J]. The Journal of Derivatives, 1995, 3(2): 73-84.",
        "[23] LIND J T, MEHLUM H. With or without U? The appropriate test for a U-shaped relationship[J]. Oxford Bulletin of Economics and Statistics, 2010, 72(1): 109-118.",
        "[24] MACKINLAY A C. Event studies in economics and finance[J]. Journal of Economic Literature, 1997, 35(1): 13-39.",
        "[25] NELSON D B. Conditional heteroskedasticity in asset returns: a new approach[J]. Econometrica, 1991, 59(2): 347-370.",
        "[26] PETERSEN M A. Estimating standard errors in finance panel data sets: comparing approaches[J]. The Review of Financial Studies, 2009, 22(1): 435-480.",
        "[27] ROSENBAUM P R, RUBIN D B. The central role of the propensity score in observational studies for causal effects[J]. Biometrika, 1983, 70(1): 41-55.",
        "[28] TOBIN J. Estimation of relationships for limited dependent variables[J]. Econometrica, 1958, 26(1): 24-36.",
        "[29] WHITE H. A heteroskedasticity-consistent covariance matrix estimator and a direct test for heteroskedasticity[J]. Econometrica, 1980, 48(4): 817-838.",
        "[30] ZHOU X. Understanding the determinants of managerial ownership and the link between ownership and performance: comment[J]. Journal of Financial Economics, 2001, 62(3): 559-571.",
    ]
    for ref in gb_refs:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf = p.paragraph_format
        pf.left_indent = Cm(0.72)
        pf.first_line_indent = Cm(-0.72)
        pf.space_before = Pt(0)
        pf.space_after = Pt(1.5)
        pf.line_spacing = 1.18
        r = p.add_run(ref)
        set_run_font(r, cn="SimSun", latin="Times New Roman", size_pt=8.3, color=RGB_INK)
        MD_LINES.append(ref)

    # Save DOCX & clean any ZIP directory entries
    doc.save(str(DOCX_OUT))
    tmp_zip = ASSETS / "_clean_tmp.docx"
    with zipfile.ZipFile(DOCX_OUT, "r") as zin, zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.is_dir() or item.filename.endswith("/"):
                continue
            zout.writestr(item, zin.read(item.filename))
    tmp_zip.replace(DOCX_OUT)

    # Save synchronized Markdown edition
    MD_OUT.write_text("\n".join(MD_LINES) + "\n", encoding="utf-8")

    md_text = MD_OUT.read_text(encoding="utf-8")
    ver_hits = re.findall(r"\bv[2345]\.\d\b|Wave\s*\d+", md_text)
    excl_hits = re.findall(r"！|!(?!\[)", md_text)
    first_person_hits = re.findall(r"我们", md_text)
    print(f"DOCX written: {DOCX_OUT} ({DOCX_OUT.stat().st_size:,} bytes)")
    print(f"MD written:   {MD_OUT} ({MD_OUT.stat().st_size:,} bytes)")
    print(f"Academic norm check: version/wave={ver_hits}, exclamations={excl_hits}, first_person={first_person_hits}")


if __name__ == "__main__":
    build_report()
