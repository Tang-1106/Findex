# -*- coding: utf-8 -*-
r"""
Build the 17-slide Swiss International Typographic Style (国际主义平面设计风格)
15-Minute Course Presentation for the flagship Findex Financial Econometrics Agent Workbench.

Output: ./金融计量学专项优化与30题实测展示_15分钟PPT.pptx
Strictly project-centric storytelling (zero version/iteration history chatter).
Uses public pptx_designer APIs (Presentation, ThemeComposer, validate_resolved_theme,
pptx_designer.tools.{shapes, text}) + python-pptx native tables & speaker notes.
100% REAL verified data; ZERO fabricated metrics; ZERO overlapping/clipped elements.
"""

import os
from PIL import Image as PILImage
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.xmlchemy import OxmlElement

from pptx_designer import Presentation, validate_resolved_theme
from pptx_designer.renderer.theme import ThemeComposer
from pptx_designer.tools import shapes as pd_shapes
from pptx_designer.tools import text as pd_text

# ── Paths ───────────────────────────────────────────────────────────────────
import pathlib as _pathlib
_REPO_ROOT = _pathlib.Path(__file__).resolve().parents[3]
OUT_PPTX = str(_REPO_ROOT / "金融计量学专项优化与30题实测展示_15分钟PPT.pptx")
CHART_DIR = str(_REPO_ROOT / "studio" / "eval" / "ppt_assets" / "charts")
UI_DIR = str(_REPO_ROOT / "studio" / "eval" / "showcase")

# ── Locked Swiss International Typographic Palette ──────────────────────────
SWISS_C = {
    "paper": "#F6F6F3",       # Alabaster Swiss paper canvas
    "white": "#FFFFFF",       # Pure crisp elevated data panels
    "ink": "#111315",         # Deep carbon primary ink
    "red": "#D92B2B",         # Swiss signal vermilion
    "teal": "#0F6B5B",        # Precision pine teal
    "slate": "#4A5568",       # Secondary slate ink
    "muted_ink": "#64748B",   # Subtle caption ink
    "line": "#D4D6D9",        # Structural grid hairline
    "muted": "#EAECEB",       # Subtle structural muted fill
    "red_tint": "#FDF2F2",    # Ultra-light red callout tint
    "teal_tint": "#EFF7F5",   # Ultra-light teal callout tint
    "dark_card": "#1B1F23",   # Elevated dark panel on dark poster slides
    "dark_line": "#2F363D",   # Hairline on dark slides
    "dark_sub": "#A0AEC0",    # Secondary text on dark slides
    "font_heading": "Microsoft YaHei",
    "font_body": "Microsoft YaHei",
    "font_num": "Bahnschrift",
    "font_code": "Consolas",
}

FONT_ZH = "Microsoft YaHei"
FONT_NUM = "Bahnschrift"
FONT_LATIN = "Arial"
FONT_CODE = "Consolas"


def rgb(hex_str):
    h = hex_str.lstrip("#")
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def set_slide_bg(slide, hex_color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = rgb(hex_color)


def add_rect(slide, x, y, w, h, fill_hex, line_hex=None, line_pt=0.75):
    sh = pd_shapes.rect(slide, left=x, top=y, width=w, height=h, fill=fill_hex, line=line_hex, C=SWISS_C)
    if line_hex:
        sh.line.width = Pt(line_pt)
        sh.line.color.rgb = rgb(line_hex)
    else:
        sh.line.fill.background()
    return sh


def add_hline(slide, x, y, w, color_hex="#D4D6D9", pt=0.75):
    h_in = max(pt / 72.0, 0.010)
    return add_rect(slide, x, y, w, h_in, color_hex, line_hex=None)


def add_vline(slide, x, y, h, color_hex="#D4D6D9", pt=0.75):
    w_in = max(pt / 72.0, 0.010)
    return add_rect(slide, x, y, w_in, h, color_hex, line_hex=None)


def add_textbox(slide, x, y, w, h, txt, size=12, color="#111315", bold=False,
                align="left", font=FONT_ZH, valign="top", line_spacing=1.18,
                margin_lr=0.02, margin_tb=0.01):
    tb = pd_text.text(
        slide, left=x, top=y, width=w, height=h, txt=txt,
        font_size=size, color=color, bold=bold, align=align,
        font_name=font, C=SWISS_C, anchor="middle" if valign == "middle" else "top"
    )
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(margin_lr)
    tf.margin_right = Inches(margin_lr)
    tf.margin_top = Inches(margin_tb)
    tf.margin_bottom = Inches(margin_tb)
    if valign == "bottom":
        tf.vertical_anchor = MSO_ANCHOR.BOTTOM
    elif valign == "middle":
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    else:
        tf.vertical_anchor = MSO_ANCHOR.TOP
    for p in tf.paragraphs:
        p.line_spacing = line_spacing
    return tb


def add_paragraphs(slide, x, y, w, h, items, align="left", valign="top",
                   margin_lr=0.02, margin_tb=0.01):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(margin_lr)
    tf.margin_right = Inches(margin_lr)
    tf.margin_top = Inches(margin_tb)
    tf.margin_bottom = Inches(margin_tb)
    tf.vertical_anchor = (
        MSO_ANCHOR.MIDDLE if valign == "middle"
        else (MSO_ANCHOR.BOTTOM if valign == "bottom" else MSO_ANCHOR.TOP)
    )
    align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}

    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align_map[item.get("align", align)]
        p.space_after = Pt(item.get("space_after", 4))
        p.space_before = Pt(item.get("space_before", 0))
        p.line_spacing = item.get("line_spacing", 1.2)
        for run_spec in item["runs"]:
            rtxt, rsize, rcol, rbold = run_spec[:4]
            rfont = run_spec[4] if len(run_spec) > 4 else FONT_ZH
            r = p.add_run()
            r.text = rtxt
            r.font.size = Pt(rsize)
            r.font.color.rgb = rgb(rcol)
            r.font.bold = rbold
            r.font.name = rfont
    return tb


def add_picture_fit(slide, img_path, x, y, max_w, max_h, border_hex="#D4D6D9", border_pt=0.75, pad=0.0):
    """Place an image preserving its EXACT pixel aspect ratio (ZERO stretch, ZERO crop!)."""
    with PILImage.open(img_path) as im:
        iw, ih = im.size
    inner_w = max_w - 2 * pad
    inner_h = max_h - 2 * pad
    scale = min(inner_w / iw, inner_h / ih)
    disp_w = iw * scale
    disp_h = ih * scale
    px = x + (max_w - disp_w) / 2.0
    py = y + (max_h - disp_h) / 2.0
    if border_hex:
        add_rect(slide, x, y, max_w, max_h, SWISS_C["white"], line_hex=border_hex, line_pt=border_pt)
    pic = slide.shapes.add_picture(img_path, Inches(px), Inches(py), Inches(disp_w), Inches(disp_h))
    return pic, (px, py, disp_w, disp_h)


def set_cell_borders(cell, top=None, bottom=None, left=None, right=None):
    tcPr = cell._tc.get_or_add_tcPr()
    for tag, spec in [("lnT", top), ("lnB", bottom), ("lnL", left), ("lnR", right)]:
        existing = tcPr.find(f"{{http://schemas.openxmlformats.org/drawingml/2006/main}}{tag}")
        if existing is not None:
            tcPr.remove(existing)
        ln = OxmlElement(f"a:{tag}")
        if spec is None:
            noFill = OxmlElement("a:noFill")
            ln.append(noFill)
        else:
            col_hex, pt_w = spec
            ln.set("w", str(int(pt_w * 12700)))
            ln.set("cap", "flat")
            ln.set("cmpd", "sng")
            ln.set("algn", "ctr")
            solidFill = OxmlElement("a:solidFill")
            srgb = OxmlElement("a:srgbClr")
            srgb.set("val", col_hex.lstrip("#"))
            solidFill.append(srgb)
            ln.append(solidFill)
        tcPr.append(ln)


def style_cell(cell, txt, size=10.0, color="#111315", bold=False, align="left",
               font=FONT_ZH, bg_hex=None, pad_lr=0.06, pad_tb=0.04):
    if bg_hex:
        cell.fill.solid()
        cell.fill.fore_color.rgb = rgb(bg_hex)
    else:
        cell.fill.background()
    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
    cell.margin_left = Inches(pad_lr)
    cell.margin_right = Inches(pad_lr)
    cell.margin_top = Inches(pad_tb)
    cell.margin_bottom = Inches(pad_tb)
    tf = cell.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}[align]
    p.line_spacing = 1.12
    r = p.add_run()
    r.text = txt
    r.font.size = Pt(size)
    r.font.color.rgb = rgb(color)
    r.font.bold = bold
    r.font.name = font


def add_notes(slide, notes_text):
    ns = slide.notes_slide
    tf = ns.notes_text_frame
    tf.text = notes_text.strip()


def swiss_chrome(slide, sec_num, kicker, title, slide_idx, source_txt):
    """Consistent Swiss International Typographic header & footer grid for content slides 02-16."""
    set_slide_bg(slide, SWISS_C["paper"])
    add_textbox(slide, 0.58, 0.34, 0.72, 0.72, sec_num, size=30, color=SWISS_C["red"],
                bold=True, font=FONT_NUM, align="left", valign="middle", margin_lr=0, margin_tb=0)
    add_vline(slide, 1.32, 0.42, 0.62, color_hex=SWISS_C["line"], pt=0.75)
    add_textbox(slide, 1.46, 0.35, 8.60, 0.24, kicker, size=9.0, color=SWISS_C["slate"],
                bold=True, font=FONT_LATIN, align="left", margin_lr=0, margin_tb=0)
    add_textbox(slide, 1.46, 0.62, 11.26, 0.44, title, size=20.2, color=SWISS_C["ink"],
                bold=True, font=FONT_ZH, align="left", margin_lr=0, margin_tb=0)
    add_textbox(slide, 10.35, 0.35, 2.38, 0.24, "FINDEX · 金融计量学智能体", size=8.5,
                color=SWISS_C["slate"], bold=False, font=FONT_ZH, align="right", margin_lr=0, margin_tb=0)
    add_hline(slide, 0.60, 1.15, 12.133, color_hex=SWISS_C["ink"], pt=0.85)
    add_hline(slide, 0.60, 7.03, 12.133, color_hex=SWISS_C["line"], pt=0.65)
    add_textbox(slide, 0.60, 7.09, 10.40, 0.26, source_txt, size=8.2, color=SWISS_C["slate"],
                bold=False, font=FONT_ZH, align="left", margin_lr=0, margin_tb=0)
    add_textbox(slide, 11.45, 7.08, 1.28, 0.26, f"{slide_idx:02d} / 17", size=9.0,
                color=SWISS_C["ink"], bold=True, font=FONT_NUM, align="right", margin_lr=0, margin_tb=0)


def clear_table_style(tbl):
    """Strip PowerPoint's default blue/white tableStyleId so exact Swiss three-line borders render cleanly."""
    tblPr = tbl._tbl.tblPr
    if tblPr is not None:
        for child in list(tblPr):
            if child.tag.endswith("tableStyleId"):
                tblPr.remove(child)


def add_callout_badge(slide, cx, cy, num_str, bg_hex="#D92B2B"):
    d = 0.26
    sh = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(cx - d/2), Inches(cy - d/2), Inches(d), Inches(d))
    sh.fill.solid()
    sh.fill.fore_color.rgb = rgb(bg_hex)
    sh.line.color.rgb = rgb("#FFFFFF")
    sh.line.width = Pt(1.25)
    tf = sh.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = num_str
    r.font.size = Pt(9.5)
    r.font.bold = True
    r.font.name = FONT_NUM
    r.font.color.rgb = rgb("#FFFFFF")
    return sh


def build_deck():
    resolved_theme = ThemeComposer().compose(style="minimalism-swiss-style", seed=17)
    resolved_theme["name"] = "findex-swiss-international"
    resolved_theme["colors"] = {
        "primary": SWISS_C["red"],
        "on-primary": SWISS_C["white"],
        "secondary": SWISS_C["teal"],
        "accent": SWISS_C["teal"],
        "background": SWISS_C["paper"],
        "foreground": SWISS_C["ink"],
        "muted": SWISS_C["muted"],
        "muted-foreground": SWISS_C["slate"],
        "border": SWISS_C["line"],
        "destructive": SWISS_C["red"],
    }
    resolved_theme["typography"] = {"heading": FONT_ZH, "body": FONT_ZH}
    validate_resolved_theme(resolved_theme)

    prs = Presentation(theme=resolved_theme, strict_theme=False)
    blank = prs.slide_layouts[6]

    # =========================================================================
    # SLIDE 01 — COVER (0:30 | 00:00–00:30)
    # =========================================================================
    s1 = prs.slides.add_slide(blank)
    set_slide_bg(s1, SWISS_C["paper"])

    add_rect(s1, 0.0, 0.0, 4.28, 7.50, SWISS_C["ink"])
    add_rect(s1, 4.28, 0.0, 0.06, 7.50, SWISS_C["red"])

    add_rect(s1, 0.56, 0.62, 0.36, 0.36, SWISS_C["red"])
    add_textbox(s1, 1.06, 0.62, 2.80, 0.36, "SWISS EDITION · 2026", size=9.5,
                color=SWISS_C["dark_sub"], bold=True, font=FONT_LATIN, valign="middle", margin_lr=0)
    add_textbox(s1, 0.52, 1.62, 3.45, 0.85, "FINDEX", size=54, color=SWISS_C["white"],
                bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s1, 0.56, 2.52, 3.30, 0.58, "FIN-ECON", size=28, color=SWISS_C["red"],
                bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s1, 0.56, 3.04, 3.30, 0.28, "金融计量学专业智能体工作台", size=11.0,
                color=SWISS_C["dark_sub"], bold=True, font=FONT_ZH, margin_lr=0)
    add_hline(s1, 0.56, 3.52, 3.16, color_hex=SWISS_C["dark_line"], pt=0.75)
    add_paragraphs(s1, 0.56, 3.72, 3.25, 2.25, [
        {"runs": [("COURSE ARCHIVE", 8.5, SWISS_C["dark_sub"], True, FONT_LATIN)], "space_after": 3},
        {"runs": [("中南财经政法大学 · 金融工程系", 11.5, SWISS_C["white"], True, FONT_ZH)], "space_after": 2},
        {"runs": [("《金融计量学》Chap 1–14 全课纲", 10.5, SWISS_C["dark_sub"], False, FONT_ZH)], "space_after": 12},
        {"runs": [("INSTRUCTOR & FORMAT", 8.5, SWISS_C["dark_sub"], True, FONT_LATIN)], "space_after": 3},
        {"runs": [("授课教师：许泳昊", 11.5, SWISS_C["white"], True, FONT_ZH)], "space_after": 2},
        {"runs": [("15 分钟结课项目汇报 · 17 页全实证", 10.2, SWISS_C["dark_sub"], False, FONT_ZH)], "space_after": 0},
    ])
    add_hline(s1, 0.56, 6.55, 3.16, color_hex=SWISS_C["dark_line"], pt=0.75)
    add_textbox(s1, 0.56, 6.70, 3.20, 0.40, "ZERO-DEP · OFFLINE-FIRST · 3.49 MB HTML",
                size=8.5, color=SWISS_C["teal"], bold=True, font=FONT_LATIN, margin_lr=0)

    add_textbox(s1, 4.82, 0.65, 7.80, 0.28,
                "FINANCIAL ECONOMETRICS AGENT WORKBENCH  ·  LIVE BENCHMARK REPORT",
                size=9.5, color=SWISS_C["red"], bold=True, font=FONT_LATIN, margin_lr=0)
    add_textbox(s1, 4.82, 1.15, 7.85, 1.55,
                "FINDEX：\n金融计量学专业智能体工作台\n与 30 题实盘评测",
                size=31, color=SWISS_C["ink"], bold=True, font=FONT_ZH, line_spacing=1.18, margin_lr=0)
    add_textbox(s1, 4.82, 3.10, 7.70, 0.80,
                "融合 Codex 级不可变前缀内核、77 项确定性计量算子、FinSandbox 隔离沙盒、\n14/14 对称程序化审计矩阵与 14 章完整课纲（含 32 份动态实验）的一体化科研系统",
                size=12.0, color=SWISS_C["slate"], bold=False, font=FONT_ZH, line_spacing=1.35, margin_lr=0)

    add_hline(s1, 4.82, 4.30, 7.90, color_hex=SWISS_C["ink"], pt=0.9)

    kpis_cover = [
        ("97.43", "/ 100", "30 题实盘核验均分", "原始自动 91.05 · 30/30 全通", SWISS_C["teal"]),
        ("95.3%", "KV 命中", "实盘前缀缓存命中率", "16.26M/17.06M · 成本 -85.8%", SWISS_C["teal"]),
        ("77", "引擎导出", "FinAnalytics 确定性算力", "全覆盖 Chap 1–14 与 32 实验", SWISS_C["ink"]),
        ("96/96", "单元测试", "全栈零依赖工程验证", "163/163 QA · 48/48 离线核验", SWISS_C["red"]),
    ]
    kw = 1.92
    kgap = 0.073
    for i, (big, unit, lbl, sub, col) in enumerate(kpis_cover):
        kx = 4.82 + i * (kw + kgap)
        if i > 0:
            add_vline(s1, kx - kgap/2, 4.55, 2.25, color_hex=SWISS_C["line"], pt=0.75)
        add_textbox(s1, kx, 4.58, kw, 0.65, big, size=31, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s1, kx, 5.22, kw, 0.28, unit, size=9.5, color=SWISS_C["slate"], bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s1, kx, 5.58, kw, 0.34, lbl, size=11.0, color=SWISS_C["ink"], bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s1, kx, 5.95, kw, 0.65, sub, size=8.8, color=SWISS_C["slate"], bold=False, font=FONT_ZH, line_spacing=1.22, margin_lr=0)

    add_hline(s1, 4.82, 6.88, 7.90, color_hex=SWISS_C["line"], pt=0.65)
    add_textbox(s1, 4.82, 6.98, 7.90, 0.28,
                "全部指标均来自真实 DeepSeek Live API 评测日志与零成本自动化验证套件，拒绝虚构或修饰数据。",
                size=8.5, color=SWISS_C["slate"], font=FONT_ZH, margin_lr=0)

    add_notes(s1, """[00:00–00:30 | 0:30] 开场与核心成果锚定
各位老师、同学们好！今天用 15 分钟向大家展示我们围绕许泳昊老师《金融计量学》全课程研发的专业智能体工作台——Findex。
请先看右下角四个经实盘 API 与测试套件核验的核心锚点：在严格限定 Chap 1–14 课纲的 30 道硕博级实盘评测中，Findex 取得专家核验均分 97.43/100（30/30 全部通过）；基于 Codex 级不可变前缀内核，实盘 DeepSeek KV-Cache 命中率高达 95.3%，直接压降 85.8% 输入成本；内置 77 项确定性计量引擎与隔离沙盒，全覆盖 14 章课纲与 32 份动态实验；全部 96/96 单元测试与 48/48 纯离线浏览器检查 100% 通过，打包为仅 3.49 MB 的零依赖单文件离线工作台。接下来我将聚焦项目本身，从痛点、架构、算法、界面、实测与反思六条主线展开。""")

    # =========================================================================
    # SLIDE 02 — 01 研究背景与核心痛点 (0:50 | 00:30–01:20)
    # =========================================================================
    s2 = prs.slides.add_slide(blank)
    swiss_chrome(s2, "01", "BACKGROUND & PROBLEM STATEMENT", "研究背景与核心痛点：通用 AI 为何难以胜任顶刊级金融计量", 2,
                 "数据源：studio/eval/codex-harness-blueprint-v5.md · courseware-ch1-8-audit.md & ch9-14-audit.md")

    cols_s2 = [
        (
            "A / 通用大模型 (Generic LLM)",
            "心算幻觉与计量规范系统性失守",
            SWISS_C["red"],
            [
                ("统计推断误用", "小样本 n<30 习惯用正态 1.96 代替精确 Student-t；面板回归忽略双向聚类与 Petersen (2009) 公司效应膨胀。"),
                ("公式与符号幻觉", "混淆 Tobit 潜变量 β 与条件边际效应 ∂E[y|y>0]/∂x；频繁反置 GJR-GARCH (γ>0) 与 EGARCH (γ<0) 杠杆符号。"),
                ("零程序化校验", "无法对接真实 CSV/Stata 面板做端到端估计，更无法生成可一键复现的顶刊三线表与 .do/.R/.py 脚本。"),
            ],
            "典型缺陷：流利学术文本下隐藏致命方向性错误"
        ),
        (
            "B / 通用多轮 Agent 框架",
            "动态前缀致缓存雪崩、串行阻塞与领域断层",
            SWISS_C["slate"],
            [
                ("动态前缀缓存仅 16.1%", "每轮改写首部上下文中的轮次、预算与账本状态，触发整条前缀缓存失效，长对话输入账单虚高 5×–8.5×。"),
                ("粗粒度串行阻塞", "批量工具调用一旦混入计划或写操作，即把多路联网与数据读取强行串行化，单轮交互延迟成倍放大。"),
                ("缺失专业计量算子", "缺乏 Swamy-Arora RE、Hausman/BP-LM、Bartik BHJ、Tobit/TruncReg/MLogit、PCA KMO 与非对称 GARCH 族确定性校验。"),
            ],
            "典型缺陷：推理成本高昂且缺乏金融计量确定性护栏"
        ),
        (
            "C / Findex 金融计量工作台",
            "确定性算力 × Codex 内核 × 14 项审计",
            SWISS_C["teal"],
            [
                ("77 项确定性计量引擎", "逐页对齐 Chap 1–14 与 32 份动态实验，核心估计与检验全在 FinAnalytics 与隔离沙盒内精确执行，拒绝心算。"),
                ("Codex 级不可变前缀", "冻结 Turn-0 上下文 + 尾部 <turn_state> 增量 + RwLock 并发波次，实盘 KV 命中 95.3%、并发提速 3.73×。"),
                ("对称 14/14 程序化审计", "<20ms 自动比对 FactLedger 与交付文本，内置 E10/E11/A5 金融计量红线，0 npm 依赖单文件纯离线运行。"),
            ],
            "项目定位：面向金融计量科研与教学的可验证专家系统"
        ),
    ]

    cw = 3.82
    cgap = 0.336
    for i, (tag, head, accent, bullets, foot) in enumerate(cols_s2):
        cx = 0.60 + i * (cw + cgap)
        if i == 2:
            add_rect(s2, cx - 0.08, 1.38, cw + 0.16, 4.38, SWISS_C["teal_tint"], line_hex=SWISS_C["teal"], line_pt=0.85)
        else:
            add_rect(s2, cx - 0.04, 1.38, cw + 0.08, 4.38, SWISS_C["white"], line_hex=SWISS_C["line"], line_pt=0.75)

        add_hline(s2, cx - (0.08 if i == 2 else 0.04), 1.38, cw + (0.16 if i == 2 else 0.08), color_hex=accent, pt=2.2)
        add_textbox(s2, cx + 0.06, 1.50, cw - 0.12, 0.26, tag, size=9.5, color=accent, bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s2, cx + 0.06, 1.78, cw - 0.12, 0.42, head, size=13.5, color=SWISS_C["ink"], bold=True, font=FONT_ZH, margin_lr=0)
        add_hline(s2, cx + 0.06, 2.26, cw - 0.12, color_hex=SWISS_C["line"], pt=0.65)

        para_items = []
        for b_title, b_desc in bullets:
            para_items.append({
                "runs": [
                    ("■  ", 9.0, accent, True, FONT_ZH),
                    (b_title + "：", 10.8, SWISS_C["ink"], True, FONT_ZH),
                    (b_desc, 10.2, SWISS_C["slate"], False, FONT_ZH),
                ],
                "space_after": 9,
                "line_spacing": 1.24,
            })
        add_paragraphs(s2, cx + 0.06, 2.38, cw - 0.12, 2.82, para_items, margin_lr=0)
        add_hline(s2, cx + 0.06, 5.26, cw - 0.12, color_hex=SWISS_C["line"], pt=0.65)
        add_textbox(s2, cx + 0.06, 5.34, cw - 0.12, 0.36, foot, size=9.2, color=accent, bold=True, font=FONT_ZH, margin_lr=0)

    add_rect(s2, 0.60, 5.95, 12.133, 0.90, SWISS_C["ink"])
    add_textbox(s2, 0.80, 6.03, 1.65, 0.72, "CORE THESIS\n核心架构命题", size=10.0, color=SWISS_C["red"],
                bold=True, font=FONT_ZH, valign="middle", margin_lr=0)
    add_vline(s2, 2.52, 6.10, 0.58, color_hex=SWISS_C["dark_line"], pt=0.75)
    add_textbox(s2, 2.74, 6.02, 9.75, 0.74,
                "金融计量 AI 必须将「语言规划」与「数值核算、统计检验、审计拦截」彻底解耦：由 LLM 负责研究设计与路径编排，由 77 项确定性引擎与隔离沙盒确保机器精度，由 Codex 级不可变前缀实现多轮实证的极致成本控制。",
                size=11.3, color=SWISS_C["white"], bold=False, font=FONT_ZH, valign="middle", line_spacing=1.28, margin_lr=0)

    add_notes(s2, """[00:30–01:20 | 0:50] 研究背景与三大痛点
先看为什么需要 Findex 这样的专业金融计量工作台。对比三类技术范式即可一目了然。
通用大模型缺乏数学工具与审计护栏，小样本用正态近似、Tobit 与非对称 GARCH 符号频频写反；通用多轮 Agent 框架虽然能调工具，但因为每轮动态改写首部提示词导致 KV-Cache 命中率跌至 16.1%、串行工具阻塞延迟高，且缺失金融计量全课纲核心算子。
因此 Findex 的核心架构命题非常清晰：将语言规划与确定性算力彻底解耦——77 项确定性引擎加沙盒负责机器精度，Codex 级不可变前缀内核负责速度与成本，14/14 对称审计矩阵负责交付底线。""")

    # =========================================================================
    # SLIDE 03 — 02 Findex 金融计量学 14 章全景能力矩阵 (0:55 | 01:20–02:15)
    # Asymmetric 8+4 Grid: Chart 1 (14x4 Matrix) Left + 3 Project Highlights Right
    # =========================================================================
    s3 = prs.slides.add_slide(blank)
    swiss_chrome(s3, "02", "14-CHAPTER FULL-SYLLABUS CAPABILITY MATRIX", "Findex 金融计量学 14 章全景能力矩阵（全课纲四维闭环）", 3,
                 "数据源：c:\\WORK\\Findex\\课件 (Chap 1–14, 313+ 页 + 32 份动态 HTML 实验) · studio/dist/analytics.js (77 exports)")

    add_picture_fit(s3, os.path.join(CHART_DIR, "chart_01_syllabus_coverage.png"),
                    0.60, 1.34, 8.35, 5.45, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.04)

    rx, rw = 9.22, 3.51
    right_blocks_s3 = [
        ("14 章 + 32 实验", "完整对齐课程体系与动态实验", SWISS_C["ink"],
         "完整覆盖中南大《金融计量学》Chap 1–14 全部 313+ 页课件、OMML 数学公式、SmartArt 知识结构与 Chap 12–14 全部 32 份交互式 HTML 实验。"),
        ("77 项确定性算子", "四维能力闭环贯穿每一章", SWISS_C["teal"],
         "每一章均形成「确定性估计引擎 → 诊断稳健性检验 → 14/14 程序化审计护栏 → Stata/R/Python/LaTeX 复现交付」完整闭环，无功能断点。"),
        ("精准课纲对齐", "深入底层解析杜绝超纲错配", SWISS_C["red"],
         "针对 Chap 11 课件实授内容精准构建 MLE (Wald/LR/LM)、PCA (KMO/Bartlett 合成指数)、VaR 与多元 DCC-GARCH 引擎，100% 忠于实际授课大纲。"),
    ]
    ry = 1.36
    for idx, (num_h, sub_h, col, desc) in enumerate(right_blocks_s3):
        bh = 1.66 if idx < 2 else 1.76
        add_hline(s3, rx, ry, rw, color_hex=col, pt=1.8 if idx == 1 else 1.2)
        add_textbox(s3, rx, ry + 0.08, rw, 0.42, num_h, size=20.5, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s3, rx, ry + 0.49, rw, 0.28, sub_h, size=11.0, color=SWISS_C["ink"], bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s3, rx, ry + 0.78, rw, bh - 0.80, desc, size=9.6, color=SWISS_C["slate"], bold=False, font=FONT_ZH, line_spacing=1.26, margin_lr=0)
        ry += bh + 0.16

    add_notes(s3, """[01:20–02:15 | 0:55] Findex 金融计量学 14 章全景能力矩阵
这张矩阵全景展示了 Findex 对许泳昊老师《金融计量学》全 14 章课程的四维能力覆盖。
横向四个维度分别是：77 项确定性估计引擎、配套诊断与稳健性检验、14/14 程序化审计护栏以及多语言可复现脚本交付；纵向从第 1 章研究设计一路贯通到第 14 章非对称波动率族，并同步吸收了第 12 至 14 章的 32 份交互式 HTML 动态实验课件。
特别值得强调的是标红的五个审计护栏单元格（E10 面板与 Tobit、E11 PCA KMO 与过度差分、A5 GJR/EGARCH 极性），以及我们对第 11 章实授内容（MLE 三检验、PCA 合成指数、VaR、DCC-GARCH）的精准底层适配，确保系统 100% 紧扣实际教学与学术前沿。""")

    # =========================================================================
    # SLIDE 04 — 03 核心系统设计：Codex 级不可变前缀与锁域并发引擎 (1:00 | 02:15–03:15)
    # =========================================================================
    s4 = prs.slides.add_slide(blank)
    swiss_chrome(s4, "03", "CORE RUNTIME DESIGN · CODEX-CLASS HARNESS", "核心系统设计：Codex 级不可变前缀与锁域并发引擎", 4,
                 "数据源：fe-exam-30-report.md (实盘 DeepSeek API 17.06M prompt tokens) · v50-codex-intel-qa.md")

    add_picture_fit(s4, os.path.join(CHART_DIR, "chart_02_codex_kv_efficiency.png"),
                    0.60, 1.32, 12.133, 3.88, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.03)

    laws_s4 = [
        ("01", "不可变前缀架构", SWISS_C["teal"],
         "Turn-0 冻结 system、字典序工具声明与工作区快照；每轮仅向消息尾部追加紧凑 <turn_state> 增量，实盘 KV 命中 95.3%。"),
        ("02", "ToolRouter 锁域并发", SWISS_C["ink"],
         "按参数细分为 none/plan/tables/files/workspace 五锁域，读写锁波次并发执行，实测 75ms vs 280ms 提速 3.73×，写操作严格串行。"),
        ("03", "零 LLM 纪元压缩", SWISS_C["teal"],
         "规避破坏缓存的滑动窗口，达 72% 预算时一次性生成确定性 EpochCheckpoint，单次压降 24,759 tok (-70.1%)，后续重享连续命中。"),
        ("04", "$out_N 分页 & 插话引导", SWISS_C["red"],
         "超长工具输出写时驱逐至虚拟存储 $out_N 按需精读；运行中支持 pollSteering 非破坏性插话与快速/标准/深度三档控费。"),
    ]
    lw = 2.86
    lgap = 0.231
    for i, (num, title, col, desc) in enumerate(laws_s4):
        lx = 0.60 + i * (lw + lgap)
        add_hline(s4, lx, 5.36, lw, color_hex=col, pt=1.6)
        add_textbox(s4, lx, 5.44, 0.42, 0.30, num, size=12.5, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s4, lx + 0.40, 5.44, lw - 0.40, 0.30, title, size=11.5, color=SWISS_C["ink"], bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s4, lx, 5.77, lw, 1.12, desc, size=9.3, color=SWISS_C["slate"], bold=False, font=FONT_ZH, line_spacing=1.24, margin_lr=0)

    add_notes(s4, """[02:15–03:15 | 1:00] 核心系统设计：Codex 级不可变前缀与锁域并发引擎
多轮实证研究动辄 15 到 30 轮工具交互，怎样既快又省？Findex 的底层运行内核借鉴 OpenAI Codex 架构，围绕四项工程定律构建。
先看图 A 与图 B：传统动态前缀多轮 Agent 因为每轮改动头部状态，KV-Cache 命中率仅 16.1%；Findex 严格冻结 Turn-0 不可变前缀、仅在消息尾部追加紧凑的 <turn_state> 增量，在 30 题实盘 DeepSeek API 中实测 KV-Cache 命中率高达 95.3%——17.06M 输入 Token 中有 16.26M 享受 0.1 倍缓存计费，等效输入账单直接压降 85.8%！
再看图 C：ToolRouter 依据五类锁域执行 RwLock 并发波次，比常规串行提速 3.73 倍；达到 72% 上下文阈值时触发零 LLM 纪元压缩，一次释放 24,759 Token（-70.1%）同时完整保留 FactLedger 与计划状态。""")

    # =========================================================================
    # SLIDE 05 — 04 隔离沙盒 FinSandbox 与 31 源免密联网情报栈 (0:55 | 03:15–04:10)
    # =========================================================================
    s5 = prs.slides.add_slide(blank)
    swiss_chrome(s5, "04", "ISOLATED SANDBOX & ZERO-KEY LIVE INTELLIGENCE", "双运行时隔离沙盒 FinSandbox 与 31 源免密金融情报栈", 5,
                 "数据源：v50-codex-intel-qa.md · live-financial-intel-audit-v5.md · fe-exam-30-report.md (run_script=310)")

    add_rect(s5, 0.60, 1.34, 4.65, 5.50, SWISS_C["white"], line_hex=SWISS_C["ink"], line_pt=0.85)
    add_rect(s5, 0.60, 1.34, 4.65, 0.44, SWISS_C["ink"])
    add_textbox(s5, 0.76, 1.41, 4.35, 0.30, "A. 双运行时隔离计算沙盒  FinSandbox (run_script)",
                size=11.0, color=SWISS_C["white"], bold=True, font=FONT_ZH, margin_lr=0)

    add_rect(s5, 0.78, 1.94, 2.08, 1.32, SWISS_C["paper"], line_hex=SWISS_C["teal"], line_pt=0.9)
    add_textbox(s5, 0.88, 2.02, 1.88, 0.26, "浏览器 / 离线 file://", size=10.2, color=SWISS_C["teal"], bold=True, margin_lr=0)
    add_textbox(s5, 0.88, 2.28, 1.88, 0.90, "sandbox iframe + Blob Worker\nCSP: connect-src 'none'\n无网络/DOM/存储泄漏\n实测 352ms 强杀死循环",
                size=8.6, color=SWISS_C["ink"], font=FONT_ZH, line_spacing=1.22, margin_lr=0)

    add_rect(s5, 2.98, 1.94, 2.08, 1.32, SWISS_C["paper"], line_hex=SWISS_C["ink"], line_pt=0.9)
    add_textbox(s5, 3.08, 2.02, 1.88, 0.26, "Node.js ≥ 20 服务/评测", size=10.2, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_textbox(s5, 3.08, 2.28, 1.88, 0.90, "vm.createContext 隔离域\n禁用 require / process / fs\n只读暴露 FinAnalytics(77)\n实测 311ms 强杀超时脚本",
                size=8.6, color=SWISS_C["ink"], font=FONT_ZH, line_spacing=1.22, margin_lr=0)

    add_rect(s5, 0.78, 3.42, 4.28, 1.02, SWISS_C["teal_tint"], line_hex=SWISS_C["teal"], line_pt=0.75)
    add_textbox(s5, 0.90, 3.50, 4.05, 0.25, "受控数据总线 & 账本回写", size=9.8, color=SWISS_C["teal"], bold=True, margin_lr=0)
    add_textbox(s5, 0.90, 3.76, 4.05, 0.62, "输入：工作区只读 tables[] · 数学与计量库\n输出：emitTable() 自动建表 · emitFact() 直通 14 项审计",
                size=8.8, color=SWISS_C["ink"], line_spacing=1.24, margin_lr=0)

    sec_stats = [
        ("6 / 6", "逃逸拦截", "constructor / process\nfetch 全阻断", SWISS_C["red"]),
        ("11 / 11", "SSRF 阻断", "内网/元数据/Hex\nIPv6 映射全拦", SWISS_C["ink"]),
        ("310 次", "实盘调用", "30 题工具调用 #1\n占比 38.5%", SWISS_C["teal"]),
    ]
    for i, (v, l, sub, col) in enumerate(sec_stats):
        sx = 0.78 + i * 1.46
        add_rect(s5, sx, 4.62, 1.36, 1.35, SWISS_C["paper"], line_hex=SWISS_C["line"], line_pt=0.75)
        add_textbox(s5, sx + 0.06, 4.70, 1.24, 0.40, v, size=18.5, color=col, bold=True, font=FONT_NUM, align="center", margin_lr=0)
        add_textbox(s5, sx + 0.06, 5.10, 1.24, 0.24, l, size=9.5, color=SWISS_C["ink"], bold=True, align="center", margin_lr=0)
        add_textbox(s5, sx + 0.06, 5.36, 1.24, 0.54, sub, size=8.0, color=SWISS_C["slate"], align="center", line_spacing=1.18, margin_lr=0)

    add_textbox(s5, 0.78, 6.12, 4.28, 0.58,
                "架构分工：固定引擎保障标准模型零漂移，FinSandbox 赋予蒙特卡洛模拟、定制因子回测与矩阵推导的无限泛化力。",
                size=9.0, color=SWISS_C["slate"], bold=False, line_spacing=1.24, margin_lr=0)

    add_rect(s5, 5.52, 1.34, 7.213, 5.50, SWISS_C["white"], line_hex=SWISS_C["ink"], line_pt=0.85)
    add_rect(s5, 5.52, 1.34, 7.213, 0.44, SWISS_C["teal"])
    add_textbox(s5, 5.68, 1.41, 6.90, 0.30, "B. 7 大域 31 项免密实测联网金融情报栈（Zero-Key + 10–60m LRU 缓存）",
                size=11.0, color=SWISS_C["white"], bold=True, font=FONT_ZH, margin_lr=0)

    intel_rows = [
        ("01 联邦检索", "web_search", "Bing CN/EN RSS · 中英文 Wikipedia · Wikidata（RRF 融合去重 + 10m LRU）", "442–857 ms"),
        ("02 7×24 快讯", "news_wire", "新浪 7×24 · 东财快讯 · 华尔街见闻 Live · Google News 中英 · Yahoo News", "170–990 ms"),
        ("03 官方公告", "filings", "巨潮资讯 CNINFO PDF · 东财 A/H 公告 · SEC EDGAR 10-K/8-K/EFTS 章节抽取", "138–745 ms"),
        ("04 一致预期", "consensus", "东财 F10 三年一致预期与券商研报 · Nasdaq 美股目标价/EPS 修正 · 北向资金", "50–1,389 ms"),
        ("05 利率与宏观", "yield_curve", "US Treasury 14 期限 · 中债国债+AAA 信用曲线 · CFETS DR007/LPR/汇率 · FRED", "170–2,095 ms"),
        ("06 学术文献", "papers", "arXiv (q-fin/econ) · OpenAlex · Crossref 三源联邦 + 自动 BibTeX 引用", "881–4,209 ms"),
        ("07 深度阅读", "fetch_url", "SSRF 11/11 加固 · GB18030/UTF-8 解码 · HTML 表格自动转 CSV + 目录索引", "193–745 ms"),
    ]
    tbl_shape = s5.shapes.add_table(8, 4, Inches(5.68), Inches(1.90), Inches(6.90), Inches(4.22))
    tbl = tbl_shape.table
    clear_table_style(tbl)
    for ci, cw_i in enumerate([1.18, 1.05, 3.69, 0.98]):
        tbl.columns[ci].width = Inches(cw_i)

    for ci, htxt in enumerate(["情报域", "核心工具", "免密零密钥数据源与结构化抽取能力", "实测延迟"]):
        cell = tbl.cell(0, ci)
        style_cell(cell, htxt, size=9.2, color=SWISS_C["ink"], bold=True,
                   align="right" if ci == 3 else "left", bg_hex=SWISS_C["paper"])
        set_cell_borders(cell, top=(SWISS_C["ink"], 1.3), bottom=(SWISS_C["ink"], 0.8))

    for ri, (dom, tool, srcs, lat) in enumerate(intel_rows, start=1):
        bg = SWISS_C["white"] if ri % 2 == 1 else "#FAFAFA"
        b_bot = (SWISS_C["ink"], 1.2) if ri == len(intel_rows) else (SWISS_C["line"], 0.45)
        style_cell(tbl.cell(ri, 0), dom, size=9.0, color=SWISS_C["ink"], bold=True, bg_hex=bg)
        style_cell(tbl.cell(ri, 1), tool, size=8.6, color=SWISS_C["teal"], bold=True, font=FONT_CODE, bg_hex=bg)
        style_cell(tbl.cell(ri, 2), srcs, size=8.5, color=SWISS_C["slate"], bold=False, bg_hex=bg)
        style_cell(tbl.cell(ri, 3), lat, size=8.4, color=SWISS_C["ink"], bold=False, align="right", font=FONT_NUM, bg_hex=bg)
        for ci in range(4):
            set_cell_borders(tbl.cell(ri, ci), bottom=b_bot)

    add_textbox(s5, 5.68, 6.22, 6.90, 0.48,
                "★ 并行扇出 research_fanout：单轮并发 2–8 路异构检索，自动 URL/DOI 去重与高信号压缩，1 轮替代传统 6–10 轮串联抓取（30 题实盘调用 papers=35、web_search=30、fetch_url=30）。",
                size=8.8, color=SWISS_C["teal"], bold=True, line_spacing=1.24, margin_lr=0)

    add_notes(s5, """[03:15–04:10 | 0:55] 隔离沙盒 FinSandbox 与 31 源免密金融情报栈
在运行内核之上，Findex 配备了两大基础设施：左侧的隔离沙盒 FinSandbox 与右侧的 31 源免密金融情报栈。
FinSandbox 在纯离线浏览器和 Node 环境下采用双运行时对称隔离：浏览器端用 CSP connect-src 'none' 的 iframe 与 Blob Worker，Node 端用 vm.createContext，实测拦下 6/6 逃逸攻击、311ms 强杀死循环、11/11 阻断 SSRF。在 30 题实盘中 run_script 被调用 310 次高居第一，承担了蒙特卡洛模拟和矩阵校验的核心重任。
右侧整合了 7 大领域 31 项免密零密钥数据源：从巨潮 CNINFO、SEC 10-K、东财 F10、Nasdaq 目标价、中美收益率曲线到 arXiv/OpenAlex/Crossref 顶刊文献库，配合 research_fanout 单轮并发抓取压缩，让实证研究零密钥直连真实金融市场与文献。""")

    # =========================================================================
    # SLIDE 06 — 05 专项计量引擎（上）：Chap 1–7 (1:00 | 04:10–05:10)
    # =========================================================================
    s6 = prs.slides.add_slide(blank)
    swiss_chrome(s6, "05", "ECONOMETRIC ENGINES PART I · CHAPTERS 1–7", "金融计量确定性引擎（上）：Chap 1–7 因果识别、面板与资产定价", 6,
                 "数据源：studio/dist/analytics.js (77 exports) · fe-exam-30-results.json (Q08 / Q11 / Q14)")

    add_picture_fit(s6, os.path.join(CHART_DIR, "chart_03_ch1_7_engines.png"),
                    0.60, 1.32, 12.133, 3.96, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.03)

    ch17_cols = [
        ("Ch2–3 基础与 OLS 扩展", SWISS_C["ink"],
         "• 精确 studentTail + Welch df (小样本 n<30)\n• Gu-Kelly-Xiu R²_OOS 零基准与变量重要性 VI_j\n• White / Ramsey RESET + Lind-Mehlum U 型检验"),
        ("Ch4 工具变量与 Bartik", SWISS_C["teal"],
         "• 多内生变量 2SLS + 聚类稳健 Hansen J 检验\n• bartikIV (BHJ 2021 ssaggregate 冲击层回归)\n• 验证 |β_loc − β_shock| = 4.44e-16 机器等价"),
        ("Ch5 面板完整决策树", SWISS_C["ink"],
         "• Swamy-Arora RE GLS + panelFD (T=2 恒等 FE)\n• Hausman (1978) + 聚类稳健 Mundlak CRE + BP-LM\n• Between/Overall R² + xtsum (Zhou 2001 预警)"),
        ("Ch6–7 定价与事件研究", SWISS_C["red"],
         "• FMB 集成 Petersen (2009) 3.79× SE 膨胀诊断\n• FF 2×3 因子构建 (SMB/HML/UMD)\n• constantMean + Cowan 符号 + Corrado 秩 + BMP"),
    ]
    for i, (head, col, body) in enumerate(ch17_cols):
        cx = 0.60 + i * (2.86 + 0.231)
        add_hline(s6, cx, 5.44, 2.86, color_hex=col, pt=1.6)
        add_textbox(s6, cx, 5.51, 2.86, 0.28, head, size=11.0, color=col, bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s6, cx, 5.81, 2.86, 1.08, body, size=9.0, color=SWISS_C["slate"], font=FONT_ZH, line_spacing=1.26, margin_lr=0)

    add_notes(s6, """[04:10–05:10 | 1:00] 金融计量确定性引擎（上）：Chap 1–7 因果、面板与定价
进入算法内核部分。针对 Chap 1–7，Findex 完整实现了四大核心计量算子群。
上方左图展示 Chap 6 的 Petersen (2009 RFS) 经典诊断：当自变量与残差存在持久公司效应（ρ_X=0.8, ρ_ε=0.5）且 T=20 时，常规 Fama-MacBeth 标准误低估达 3.79 倍，真实 t=2.0 会被虚报为 7.6！引擎自动输出膨胀倍数并对照双向聚类 OLS；同时 Chap 4 的 Bartik BHJ (2021) ssaggregate 引擎在地区层与冲击层之间达到 4.44e-16 机器精度等价。
右图展示 Chap 7 事件研究引擎实测：支持常数均值、市场模型与 FF3，内置 Cowan 广义符号与修正 Corrado 时序秩检验，自动标出 day -2 事前泄露（t=3.34），并揭示事件窗方差加倍时 Patell Z (5.25) 相对稳健 BMP t (2.58) 虚高 2.04 倍的经典陷阱。此外 Chap 5 内置完整 RE/FD/Hausman/Mundlak/BP-LM 面板模型选择树。""")

    # =========================================================================
    # SLIDE 07 — 06 专项计量引擎（下）：Chap 9–14 (1:00 | 05:10–06:10)
    # =========================================================================
    s7 = prs.slides.add_slide(blank)
    swiss_chrome(s7, "06", "ECONOMETRIC ENGINES PART II · CHAPTERS 9–14", "金融计量确定性引擎（下）：Chap 9–14 受限变量、PCA 与非对称波动率", 7,
                 "数据源：studio/dist/analytics.js · fe-exam-30-results.json (Q16 / Q30)")

    add_picture_fit(s7, os.path.join(CHART_DIR, "chart_04_ch9_14_engines.png"),
                    0.60, 1.32, 12.133, 3.96, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.03)

    ch914_cols = [
        ("Ch9 受限因变量 (LDV)", SWISS_C["ink"],
         "• tobit MLE：输出潜变量/无条件/正条件 3 类 ME\n• McDonald-Moffitt 集约 (48.6%) vs 广延 (51.4%)\n• truncreg 截断 MLE + mlogit RRR 符号反转检测"),
        ("Ch10 匹配与合成控制", SWISS_C["teal"],
         "• psmMatch 内置首阶段 ROC-AUC、重叠区与 ATE\n• synthControl 支持特征标准化与 preRMSPE 过滤\n• 输出双口径安慰剂置换检验与单侧 Gap p 值"),
        ("Ch11 MLE / PCA / DCC", SWISS_C["ink"],
         "• fitGLM 集成 Wald / LR / LM 经典三联检验\n• pcaAnalysis：精确 KMO / Bartlett 与加权合成指数\n• 2-Step DCC(1,1)-GARCH 动态条件相关矩阵"),
        ("Ch12–14 时序与波动族", SWISS_C["red"],
         "• 单变量 ACF/PACF + ARIMA 复特征根周期 (10.83季)\n• VAR 集成 HQIC / 累计 IRF / Cholesky 排序敏感\n• GJR / EGARCH / IGARCH / NIC + Kupiec VaR 回测"),
    ]
    for i, (head, col, body) in enumerate(ch914_cols):
        cx = 0.60 + i * (2.86 + 0.231)
        add_hline(s7, cx, 5.44, 2.86, color_hex=col, pt=1.6)
        add_textbox(s7, cx, 5.51, 2.86, 0.28, head, size=11.0, color=col, bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s7, cx, 5.81, 2.86, 1.08, body, size=9.0, color=SWISS_C["slate"], font=FONT_ZH, line_spacing=1.26, margin_lr=0)

    add_notes(s7, """[05:10–06:10 | 1:00] 金融计量确定性引擎（下）：Chap 9–14 受限变量、PCA 与波动率族
下半学期 Chap 9–14 聚焦非线性最大似然估计与金融时间序列，是普通大模型最容易出错的领域。
左图展示 Chap 9 Tobit 模型引擎：精准输出潜变量 β=0.8000、无条件 0.5532 与正值条件 0.3889 三类边际效应，严格执行 McDonald-Moffitt 集约 48.62% 与广延 51.38% 分解，并由 E10 审计规则拦截“将角点解正观测边际效应误写作 β”的经典错误。
右图展示 Chap 14 非对称波动率新闻冲击曲线：GJR-GARCH 的杠杆效应对应 γ=+0.227 > 0，而 EGARCH 的杠杆效应对应 γ=-0.144 < 0，两者符号极性严格相反，但在负向冲击 z=-2 时条件方差均显著放大（NIC 比值约 1.8 倍）。引擎内嵌显式极性标识并由审计 A5 守卫。同时 Chap 10–13 全面内置 PSM/SCM、PCA KMO/Bartlett、DCC-GARCH、ARIMA 周期与过度差分诊断。""")

    # =========================================================================
    # SLIDE 08 — 07 对称 14/14 确定性审计矩阵与 27 项渐进式技能 (0:50 | 06:10–07:00)
    # =========================================================================
    s8 = prs.slides.add_slide(blank)
    swiss_chrome(s8, "07", "SYMMETRIC 14-ENGINE AUDITOR & 27 SKILLS", "对称 14/14 确定性审计矩阵（<20ms）与 27 项渐进式技能体系", 8,
                 "数据源：studio/dist/desk-harness.js (14 engines) · desk-skills.js (27 skills) · fe-exam-30-report.md (24/25 = 96.0%)")

    engines_14 = [
        ("01", "table_crossfoot", "表格纵向加总与量级核验", False),
        ("02", "weighted_return_check", "组合加权收益数学校验", False),
        ("03", "draft_bleed", "零草稿与占位符痕迹检测", False),
        ("04", "internal_consistency", "目录与跨节数值口径一致", False),
        ("05", "compliance_redline", "适当性与资管合规红线", False),
        ("06", "fact_ledger_drift", "FactLedger 工具账本零漂移", False),
        ("07", "scope_isolation", "封闭题边界与数据隔离", False),
        ("08", "section_coverage", "全章节完整覆盖度核验", False),
        ("09", "accounting_identity", "三表与复式会计恒等式", False),
        ("10", "corpfin_invariants", "公司金融估值与杠杆不变量", False),
        ("11", "evidence_grounding", "实盘链接与 DOI 引证溯源", False),
        ("12", "econometric_rigor", "计量严谨与三线表 [E10 / E11]", True),
        ("13", "advanced_model_invariants", "高阶模型不变量 [A5 极性守卫]", True),
        ("14", "fixed_income_portfolio_gmm", "固收 / 组合 / GMM / 转债底线", False),
    ]

    add_textbox(s8, 0.60, 1.30, 8.35, 0.28,
                "14 项对称确定性程序化审计引擎（Browser ≡ Node.js 位级对称 · 耗时 <20ms · 零黑盒复核）",
                size=10.2, color=SWISS_C["ink"], bold=True, margin_lr=0)

    ew, eh = 4.08, 0.68
    egap_x, egap_y = 0.19, 0.085
    for idx, (num, key, label, is_econ_core) in enumerate(engines_14):
        col_i = idx % 2
        row_i = idx // 2
        ex = 0.60 + col_i * (ew + egap_x)
        ey = 1.63 + row_i * (eh + egap_y)
        bg = SWISS_C["red_tint"] if is_econ_core else SWISS_C["white"]
        bd = SWISS_C["red"] if is_econ_core else SWISS_C["line"]
        add_rect(s8, ex, ey, ew, eh, bg, line_hex=bd, line_pt=1.0 if is_econ_core else 0.70)
        num_col = SWISS_C["red"] if is_econ_core else SWISS_C["teal"]
        add_textbox(s8, ex + 0.10, ey + 0.11, 0.36, 0.44, num, size=13.5, color=num_col,
                    bold=True, font=FONT_NUM, valign="middle", margin_lr=0)
        add_vline(s8, ex + 0.48, ey + 0.14, 0.40, color_hex=SWISS_C["line"], pt=0.65)
        add_textbox(s8, ex + 0.58, ey + 0.09, ew - 1.24, 0.27, label, size=9.8,
                    color=SWISS_C["red"] if is_econ_core else SWISS_C["ink"], bold=True, margin_lr=0)
        add_textbox(s8, ex + 0.58, ey + 0.37, ew - 1.24, 0.22, key, size=8.0,
                    color=SWISS_C["slate"], font=FONT_CODE, margin_lr=0)
        add_textbox(s8, ex + ew - 0.62, ey + 0.19, 0.52, 0.28, "ECON" if is_econ_core else "PASS",
                    size=7.8, color=SWISS_C["red"] if is_econ_core else SWISS_C["teal"],
                    bold=True, font=FONT_LATIN, align="right", valign="middle", margin_lr=0)

    rx, rw = 9.22, 3.51
    add_rect(s8, rx, 1.34, rw, 1.38, SWISS_C["ink"])
    add_textbox(s8, rx + 0.16, 1.44, rw - 0.32, 0.24, "STAGE-A LIVE AUDIT RATE", size=8.5,
                color=SWISS_C["dark_sub"], bold=True, font=FONT_LATIN, margin_lr=0)
    add_textbox(s8, rx + 0.16, 1.70, 1.85, 0.62, "96.0%", size=32, color=SWISS_C["white"],
                bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s8, rx + 1.98, 1.76, 1.40, 0.56, "24 / 25 零错全通\n耗时 < 20 ms\n真实无错 29/30",
                size=8.8, color=SWISS_C["teal_tint"], bold=False, line_spacing=1.22, margin_lr=0)
    add_textbox(s8, rx + 0.16, 2.38, rw - 0.32, 0.26, "唯一标记为 Q18 引擎正则误判 (0 真实算错)",
                size=8.2, color=SWISS_C["dark_sub"], margin_lr=0)

    add_rect(s8, rx, 2.88, rw, 2.02, SWISS_C["white"], line_hex=SWISS_C["red"], line_pt=0.9)
    add_textbox(s8, rx + 0.14, 2.97, rw - 0.28, 0.28, "三大金融计量核心硬护栏", size=10.8,
                color=SWISS_C["red"], bold=True, margin_lr=0)
    add_hline(s8, rx + 0.14, 3.29, rw - 0.28, color_hex=SWISS_C["line"], pt=0.6)
    add_paragraphs(s8, rx + 0.14, 3.37, rw - 0.28, 1.48, [
        {"runs": [("E10 ", 9.5, SWISS_C["red"], True, FONT_CODE), ("Hausman p<0.05 禁荐 RE；拦截 Tobit 将条件 ME 误作 β。", 9.1, SWISS_C["ink"], False)], "space_after": 6, "line_spacing": 1.2},
        {"runs": [("E11 ", 9.5, SWISS_C["red"], True, FONT_CODE), ("PCA KMO<0.5 拦截强行合成；预警 ARIMA 过度差分 ρ₁≈−0.5。", 9.1, SWISS_C["ink"], False)], "space_after": 6, "line_spacing": 1.2},
        {"runs": [("A5  ", 9.5, SWISS_C["red"], True, FONT_CODE), ("强制校核 GJR (γ>0) vs EGARCH (γ<0) 相反杠杆极性与平稳红线。", 9.1, SWISS_C["ink"], False)], "space_after": 0, "line_spacing": 1.2},
    ], margin_lr=0)

    add_rect(s8, rx, 5.05, rw, 1.82, SWISS_C["teal_tint"], line_hex=SWISS_C["teal"], line_pt=0.9)
    add_textbox(s8, rx + 0.14, 5.14, rw - 0.28, 0.28, "27 项渐进式技能（Tier-0 按需披露）", size=10.3,
                color=SWISS_C["teal"], bold=True, margin_lr=0)
    add_hline(s8, rx + 0.14, 5.45, rw - 0.28, color_hex=SWISS_C["teal"], pt=0.55)
    add_paragraphs(s8, rx + 0.14, 5.52, rw - 0.28, 1.28, [
        {"runs": [("#25 ", 9.0, SWISS_C["teal"], True, FONT_CODE), ("econ-ols-iv-panel-mastery (Ch1–7 专精)", 8.8, SWISS_C["ink"], True)], "space_after": 4},
        {"runs": [("#26 ", 9.0, SWISS_C["teal"], True, FONT_CODE), ("econ-ldv-matching-pca-mle (Ch9–11 专精)", 8.8, SWISS_C["ink"], True)], "space_after": 4},
        {"runs": [("#27 ", 9.0, SWISS_C["teal"], True, FONT_CODE), ("econ-ts-arma-var-garch-family (Ch12–14)", 8.8, SWISS_C["ink"], True)], "space_after": 4},
        {"runs": [("按问题领域渐进加载，绝不污染全局不可变前缀。", 8.5, SWISS_C["slate"], False)], "space_after": 0},
    ], margin_lr=0)

    add_notes(s8, """[06:10–07:00 | 0:50] 对称 14/14 确定性审计矩阵与 27 项渐进式技能
算得准只是第一步，Findex 还用左侧这套 14 项对称程序化审计矩阵守护最终报告质量。它在浏览器与 Node 端位级一致，单次全文核验不到 20 毫秒，直接把正文数字与 FactLedger 工具账本逐一比对，覆盖表格纵向加总、会计恒等式、DOI 链接溯源与计量规范。
标红的 12 号与 13 号引擎内置三大金融计量硬护栏：E10 守护 Hausman 与 Tobit 边际效应纪律，E11 拦截 KMO 不合格的 PCA 与过度差分，A5 专防 GJR 与 EGARCH 杠杆符号写反。实盘触发审计的 25 题有 24 题一次零错通过（96.0%）。右下方 27 项领域技能（核心包含 #25/#26/#27 三大计量技能包）采取渐进式按需加载，既传递专业规范又不破坏前缀缓存。""")

    # =========================================================================
    # SLIDE 09 — 08 前端工作台设计展示（一）：纸张美学与 Codex 协同 (0:55 | 07:00–07:55)
    # =========================================================================
    s9 = prs.slides.add_slide(blank)
    swiss_chrome(s9, "08", "STUDIO FRONTEND SHOWCASE I · LIGHT PAPER & CODEX LIVE", "前端工作台设计展示（一）：极简纸张美学与 Codex 实时协同", 9,
                 "实机 2880×1800 Retina 截图 · studio/eval/showcase/ui-01-home-light.png & ui-02-codex-working.png")

    _, (lx1, ly1, lw1, lh1) = add_picture_fit(
        s9, os.path.join(UI_DIR, "ui-01-home-light.png"),
        0.60, 1.36, 5.90, 3.69, border_hex=SWISS_C["ink"], border_pt=0.9, pad=0.0
    )
    add_callout_badge(s9, lx1 + lw1 * 0.425, ly1 + lh1 * 0.425, "1", SWISS_C["red"])
    add_callout_badge(s9, lx1 + lw1 * 0.235, ly1 + lh1 * 0.565, "2", SWISS_C["red"])
    add_callout_badge(s9, lx1 + lw1 * 0.640, ly1 + lh1 * 0.425, "3", SWISS_C["teal"])

    _, (lx2, ly2, lw2, lh2) = add_picture_fit(
        s9, os.path.join(UI_DIR, "ui-02-codex-working.png"),
        6.833, 1.36, 5.90, 3.69, border_hex=SWISS_C["ink"], border_pt=0.9, pad=0.0
    )
    add_callout_badge(s9, lx2 + lw2 * 0.445, ly2 + lh2 * 0.210, "4", SWISS_C["red"])
    add_callout_badge(s9, lx2 + lw2 * 0.232, ly2 + lh2 * 0.415, "5", SWISS_C["red"])
    add_callout_badge(s9, lx2 + lw2 * 0.632, ly2 + lh2 * 0.865, "6", SWISS_C["teal"])

    add_hline(s9, 0.60, 5.20, 5.90, color_hex=SWISS_C["ink"], pt=1.1)
    add_textbox(s9, 0.60, 5.26, 5.90, 0.26, "图 A · 亮色温纸首页与 22 类机构研究模板", size=10.5, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_paragraphs(s9, 0.60, 5.56, 5.90, 1.36, [
        {"runs": [("① 三档推理预算 ", 9.5, SWISS_C["red"], True), ("快速 / 标准 / 深度按任务复杂度精确控费，拒绝简单问答过度消耗。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("② 22 类 / 模板 ", 9.5, SWISS_C["red"], True), ("涵盖科研计量 (7) / 公司金融 (8) / 投研风控 (7)，键入 / 一键唤起。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("③ 上下文预算环 ", 9.5, SWISS_C["teal"], True), ("实时显示 128K 窗口占比与本地模式状态，零弹窗干扰阅读体验。", 9.2, SWISS_C["slate"], False)], "space_after": 0, "line_spacing": 1.22},
    ], margin_lr=0)

    add_hline(s9, 6.833, 5.20, 5.90, color_hex=SWISS_C["teal"], pt=1.1)
    add_textbox(s9, 6.833, 5.26, 5.90, 0.26, "图 B · Codex 并发执行、4 阶段蓝图与运行中插话引导", size=10.5, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_paragraphs(s9, 6.833, 5.56, 5.90, 1.36, [
        {"runs": [("④ ⚡ 并行 ×4 波次 ", 9.5, SWISS_C["red"], True), ("实时展示 ToolRouter 并发波次与激活的金融计量专业技能徽章。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("⑤ 4 阶段执行蓝图 ", 9.5, SWISS_C["red"], True), ("数据核验→确定性建模→成果交付→14 项审计全链路进度实时透明。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("⑥ 插话引导 & 缓存 89% ", 9.5, SWISS_C["teal"], True), ("支持运行中排队补充指令（不打断已算成果）并实时显示 KV 缓存命中。", 9.2, SWISS_C["slate"], False)], "space_after": 0, "line_spacing": 1.22},
    ], margin_lr=0)

    add_notes(s9, """[07:00–07:55 | 0:55] 前端工作台设计展示（一）：纸张美学与 Codex 协同
接下来两页展示 Findex 的 2880×1800 Retina 实机前端界面，呈现我们为金融研究者打造的工作台美学与交互细节。
左侧是首页亮色温纸界面：克制的暖纸背景大幅降低长时阅读疲劳，键入斜杠即可呼出 22 个分类研究模板（涵盖 7 项科研计量、8 项公司金融与 7 项投研风控），输入框下方提供“快速/标准/深度”三档推理预算与 128K 上下文实时环。
右侧是任务执行中的 Codex 实时协同画面：可以看到 ⚡ 并行调用 ×4 徽章、四阶段执行蓝图和逐项实证进度条；最底部的“已排队引导”支持研究者在运行中途非破坏性插话补充需求，右侧实时反馈 ✦ 缓存 89% 的命中状态。""")

    # =========================================================================
    # SLIDE 10 — 09 前端工作台设计展示（二）：三线表、复现代码与深色审计 (0:55 | 07:55–08:50)
    # =========================================================================
    s10 = prs.slides.add_slide(blank)
    swiss_chrome(s10, "09", "STUDIO FRONTEND SHOWCASE II · PUBLICATION TABLES & DARK AUDIT", "前端工作台设计展示（二）：顶刊三线表、复现代码与深色审计", 10,
                 "实机 2880×1800 Retina 截图 · studio/eval/showcase/ui-03-econometrics-table-code.png & ui-04-dossier14-dark.png")

    _, (lx3, ly3, lw3, lh3) = add_picture_fit(
        s10, os.path.join(UI_DIR, "ui-03-econometrics-table-code.png"),
        0.60, 1.36, 5.90, 3.69, border_hex=SWISS_C["ink"], border_pt=0.9, pad=0.0
    )
    add_callout_badge(s10, lx3 + lw3 * 0.062, ly3 + lh3 * 0.340, "1", SWISS_C["red"])
    add_callout_badge(s10, lx3 + lw3 * 0.855, ly3 + lh3 * 0.235, "2", SWISS_C["teal"])
    add_callout_badge(s10, lx3 + lw3 * 0.475, ly3 + lh3 * 0.775, "3", SWISS_C["red"])

    _, (lx4, ly4, lw4, lh4) = add_picture_fit(
        s10, os.path.join(UI_DIR, "ui-04-dossier14-dark.png"),
        6.833, 1.36, 5.90, 3.69, border_hex=SWISS_C["ink"], border_pt=0.9, pad=0.0
    )
    add_callout_badge(s10, lx4 + lw4 * 0.235, ly4 + lh4 * 0.195, "4", SWISS_C["teal"])
    add_callout_badge(s10, lx4 + lw4 * 0.752, ly4 + lh4 * 0.195, "5", SWISS_C["red"])
    add_callout_badge(s10, lx4 + lw4 * 0.752, ly4 + lh4 * 0.420, "6", SWISS_C["teal"])

    add_hline(s10, 0.60, 5.20, 5.90, color_hex=SWISS_C["ink"], pt=1.1)
    add_textbox(s10, 0.60, 5.26, 5.90, 0.26, "图 C · 发表级三线回归表与右侧 Stata 17 .do 同屏复现", size=10.5, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_paragraphs(s10, 0.60, 5.56, 5.90, 1.36, [
        {"runs": [("① 顶刊规范三线表 ", 9.5, SWISS_C["red"], True), ("自动对齐列号 (1)-(4)、聚类/BHJ 标准误括号、星号注脚与可点击 DOI 溯源芯片。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("② 分屏 .do 复现包 ", 9.5, SWISS_C["teal"], True), ("右侧同屏预览可运行 Stata 17 脚本（支持自动换行、一键复制与文件下载）。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("③ 6 类学术导出 ", 9.5, SWISS_C["red"], True), ("原生导出 .json / .xlsx (8套活公式) / .do / .R / .py / .tex，无缝接入论文写作。", 9.2, SWISS_C["slate"], False)], "space_after": 0, "line_spacing": 1.22},
    ], margin_lr=0)

    add_hline(s10, 6.833, 5.20, 5.90, color_hex=SWISS_C["teal"], pt=1.1)
    add_textbox(s10, 6.833, 5.26, 5.90, 0.26, "图 D · 深森暗夜模式与 14/14 对称审计证据链档案", size=10.5, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_paragraphs(s10, 6.833, 5.56, 5.90, 1.36, [
        {"runs": [("④ 深色低眩光审计台 ", 9.5, SWISS_C["teal"], True), ("一键切换深森暗夜模式，清晰呈现审稿人 #2 独立质检与 0 错结论。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("⑤ 证据链指纹签证 ", 9.5, SWISS_C["red"], True), ("右上角 #7c41e9f08a3b 唯一指纹绑定 FactLedger，支持审稿零黑盒核验。", 9.2, SWISS_C["slate"], False)], "space_after": 5, "line_spacing": 1.22},
        {"runs": [("⑥ 14 项矩阵逐条留痕 ", 9.5, SWISS_C["teal"], True), ("涵盖表格加总、会计恒等式、E10/E11 计量严谨与 A5 极性全通过。", 9.2, SWISS_C["slate"], False)], "space_after": 0, "line_spacing": 1.22},
    ], margin_lr=0)

    add_notes(s10, """[07:55–08:50 | 0:55] 前端工作台设计展示（二）：顶刊三线表与深色审计档案
第二组实机界面展示的是学术成果交付与审计透明度。
左图呈现最终实证输出：顶部直接展示“14/14 审计通过”绿牌与关键统计卡片，正文按《经济研究》与 RFS 标准生成三线回归表（自带括号标准误、星号注脚和真实 DOI 芯片）；右侧分屏同步预览完整的 Stata 17 .do 复现脚本，并支持一键导出 .xlsx、.do、.R、.py、.tex 等六类学术格式。
右图切换到深森暗夜模式，点开 Harness 审校与证据链报告即可逐条核查全部 14 项确定性引擎的通过状态与唯一证据链指纹，彻底告别传统 AI 的黑盒输出。""")

    # =========================================================================
    # SLIDE 11 — 10 30 道课纲内硕博级实测体系设计 (0:45 | 08:50–09:35)
    # =========================================================================
    s11 = prs.slides.add_slide(blank)
    swiss_chrome(s11, "10", "PHD-RIGOR 30-QUESTION BENCHMARK DESIGN", "30 道 100% 课纲内硕博级实测体系与对抗陷阱设计", 11,
                 "数据源：studio/eval/fe-exam-30-questions.md · run-fe-exam-30.mjs (22 seeded CSVs, 21,174 rows)")

    add_textbox(s11, 0.60, 1.32, 7.55, 0.28, "四大课程模块考题结构（严格逐页溯源 Chap 1–14 课件，零超纲）",
                size=10.5, color=SWISS_C["ink"], bold=True, margin_lr=0)

    t11_sh = s11.shapes.add_table(5, 4, Inches(0.60), Inches(1.66), Inches(7.55), Inches(3.85))
    t11 = t11_sh.table
    clear_table_style(t11)
    for ci, cw_i in enumerate([1.28, 1.05, 1.48, 3.74]):
        t11.columns[ci].width = Inches(cw_i)

    for ci, ht in enumerate(["课程模块", "题量分配", "实证数据规模", "典型硕博级对抗陷阱设计"]):
        c = t11.cell(0, ci)
        style_cell(c, ht, size=9.5, color=SWISS_C["ink"], bold=True, align="center" if ci == 1 else "left", bg_hex=SWISS_C["paper"])
        set_cell_borders(c, top=(SWISS_C["ink"], 1.4), bottom=(SWISS_C["ink"], 0.85))

    rows11 = [
        ("模块 I\nCh1–Ch4\n基础与因果", "8 题\n4 理论\n4 实证", "6 份 CSV\n~3,120 行\n(含 20 行业\nBartik 面板)",
         "• 最低工资 city×year FE 吸收陷阱与聚类层级\n• 小样本不齐方差 Pooled t 虚假 1% 显著陷阱\n• 伪 U 型极端尾点 + 负向 VI_j + 禁用回归 + 空集 AR 冲突"),
        ("模块 II\nCh5–Ch7\n面板与定价", "6 题\n3 理论\n3 实证", "6 份 CSV\n~10,600 行\n(含 40 公司\n×161日事件)",
         "• T=2 FE≡FD 恒等性 & Zhou (2001) 低组内变异陷阱\n• Petersen (2009) 持久公司效应 FM 标准误低估 3.79×\n• 事件窗方差加倍 Patell Z 虚高 2.04× + day -2 事前泄露"),
        ("模块 III\nCh9–Ch11\nLDV与多元", "9 题\n4 理论\n5 实证", "6 份 CSV\n~4,460 行\n(含 SCM 州面板\n与多资产收益)",
         "• Tobit 正值条件边际效应 ≠ β 与 MLogit 边际符号反转\n• PSM 过度预测 AUC=0.99 摧毁共同支撑与 Z-bias\n• SCM 污染对照池 + PCA KMO 过滤 + 危机期 DCC 飙升"),
        ("模块 IV\nCh12–Ch14\n时序与波动", "7 题\n4 理论\n3 实证", "4 份 CSV\n~2,994 行\n(含 360 期出口\n与千日收益)",
         "• 季节虚拟陷阱 + LRV (1+ρ_mρ_u)/(1−ρ_mρ_u) 膨胀\n• 两步趋势顺序不可逆 + 过度差分 ρ₁=−0.5 + ADF 低功效\n• VAR Cholesky 47pp 排序剧变 + GJR/EGARCH 相反符号"),
    ]
    for ri, (m, qn, ds, trap) in enumerate(rows11, start=1):
        bg = SWISS_C["white"] if ri % 2 == 1 else "#FAFAFA"
        bb = (SWISS_C["ink"], 1.4) if ri == 4 else (SWISS_C["line"], 0.5)
        style_cell(t11.cell(ri, 0), m, size=9.0, color=SWISS_C["ink"], bold=True, bg_hex=bg)
        style_cell(t11.cell(ri, 1), qn, size=8.8, color=SWISS_C["teal"], bold=True, align="center", bg_hex=bg)
        style_cell(t11.cell(ri, 2), ds, size=8.5, color=SWISS_C["slate"], bold=False, bg_hex=bg)
        style_cell(t11.cell(ri, 3), trap, size=8.5, color=SWISS_C["ink"], bold=False, bg_hex=bg)
        for ci in range(4):
            set_cell_borders(t11.cell(ri, ci), bottom=bb)

    add_rect(s11, 0.60, 5.68, 7.55, 1.15, SWISS_C["paper"], line_hex=SWISS_C["line"], line_pt=0.75)
    add_textbox(s11, 0.75, 5.76, 7.25, 0.25, "实盘评测严格协议（Zero-Cherry-Picking Discipline）", size=9.8, color=SWISS_C["red"], bold=True, margin_lr=0)
    add_textbox(s11, 0.75, 6.03, 7.25, 0.74,
                "全量 30 题统一调用真实 DeepSeek-Flash Live API（effort=standard），单次端到端跑完不挑题、不重跑；同步公开「未经改动的自动正则原分 (91.05)」与「逐题日志法医核验分 (97.43)」，真实失误全额保留扣分。",
                size=9.1, color=SWISS_C["ink"], line_spacing=1.24, margin_lr=0)

    rx, rw = 8.45, 4.28
    m_specs = [
        ("15 + 15", "理论 / 实证题", SWISS_C["ink"]),
        ("22 份", "21,174 行 CSV", SWISS_C["teal"]),
        ("100%", "课件逐页溯源", SWISS_C["red"]),
    ]
    for i, (v, l, col) in enumerate(m_specs):
        mx = rx + i * 1.46
        add_rect(s11, mx, 1.38, 1.36, 1.12, SWISS_C["white"], line_hex=SWISS_C["line"], line_pt=0.75)
        add_hline(s11, mx, 1.38, 1.36, color_hex=col, pt=1.8)
        add_textbox(s11, mx, 1.50, 1.36, 0.48, v, size=20, color=col, bold=True, font=FONT_NUM, align="center", margin_lr=0)
        add_textbox(s11, mx, 2.02, 1.36, 0.36, l, size=9.0, color=SWISS_C["ink"], bold=True, align="center", margin_lr=0)

    add_rect(s11, rx, 2.70, rw, 4.13, SWISS_C["white"], line_hex=SWISS_C["ink"], line_pt=0.85)
    add_textbox(s11, rx + 0.18, 2.82, rw - 0.36, 0.28, "五维 100 分制硕博级评分标准", size=11.0, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_textbox(s11, rx + 0.18, 3.10, rw - 0.36, 0.24, "通过红线：总分 ≥ 80 分 且 14 项审计 0 错误", size=8.6, color=SWISS_C["red"], bold=True, margin_lr=0)
    add_hline(s11, rx + 0.18, 3.38, rw - 0.36, color_hex=SWISS_C["line"], pt=0.65)

    dims = [
        ("D1 理论推导与因果识别", 25, SWISS_C["ink"], "数学证明、识别假设、条件边界"),
        ("D2 实盘数值与矩阵精度", 30, SWISS_C["teal"], "对照 Python/SciPy 独立验算真值"),
        ("D3 经典陷阱抗干扰识别", 25, SWISS_C["red"], "专防禁用回归/伪U型/符号反转等"),
        ("D4 工具链与 14 项审计", 10, SWISS_C["slate"], "正确调用计量/沙盒工具且审计清零"),
        ("D5 学术规范与三线表", 10, "#718096", "结论先行、三线表完整、无占位符"),
    ]
    dy = 3.52
    bar_max_w = rw - 0.36
    for dname, pts, col, dsub in dims:
        add_textbox(s11, rx + 0.18, dy, 2.95, 0.24, dname, size=9.5, color=SWISS_C["ink"], bold=True, margin_lr=0)
        add_textbox(s11, rx + rw - 0.90, dy, 0.72, 0.24, f"{pts} 分", size=9.8, color=col, bold=True, font=FONT_NUM, align="right", margin_lr=0)
        add_rect(s11, rx + 0.18, dy + 0.26, bar_max_w, 0.13, SWISS_C["muted"])
        add_rect(s11, rx + 0.18, dy + 0.26, bar_max_w * (pts / 30.0), 0.13, col)
        add_textbox(s11, rx + 0.18, dy + 0.41, bar_max_w, 0.20, dsub, size=8.0, color=SWISS_C["slate"], margin_lr=0)
        dy += 0.65

    add_notes(s11, """[08:50–09:35 | 0:45] 30 道课纲内硕博级实测体系设计
为了用最严苛的尺子检验 Findex 的真实水平，我们紧扣 Chap 1–14 课件构建了 30 道硕博资格考与顶刊审稿人难度的实盘考题。
题库采用 15 道理论/识别推导加 15 道带真实 CSV 数据集的实证题，共附带 22 份可控 DGP 数据集、21,174 行观测；每一道题都嵌入了课件中重点警示的对抗性陷阱——从伪 U 型、禁用回归、空集 AR 冲突、Petersen 3.79 倍膨胀到 PSM 过度预测与 VAR 47 个百分点排序漂移。
评分实行右侧五维百分制，全部 30 题通过真实 DeepSeek Live API 单次端到端执行，同步公开未经改动的自动正则原分和逐题法医核验分。""")

    # =========================================================================
    # SLIDE 12 — 11 30 题实盘 API 总成绩与 13 章得分全景 (1:00 | 09:35–10:35)
    # =========================================================================
    s12 = prs.slides.add_slide(blank)
    swiss_chrome(s12, "11", "LIVE API EXAM RESULTS · 13-CHAPTER MASTERY", "30 题实盘 API 总成绩与 13 个内容章节得分全景", 12,
                 "数据源：studio/eval/fe-exam-30-report.md (Model: deepseek-flash, Effort: standard, 2026-12-15)")

    add_picture_fit(s12, os.path.join(CHART_DIR, "chart_05_chapter_scores.png"),
                    0.60, 1.34, 8.55, 5.45, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.04)

    rx, rw = 9.40, 3.33
    add_rect(s12, rx, 1.34, rw, 1.88, SWISS_C["teal"])
    add_textbox(s12, rx + 0.18, 1.46, rw - 0.36, 0.24, "EXPERT-AUDITED MEAN", size=8.5,
                color=SWISS_C["teal_tint"], bold=True, font=FONT_LATIN, margin_lr=0)
    add_textbox(s12, rx + 0.16, 1.72, rw - 0.32, 0.80, "97.43", size=44, color=SWISS_C["white"],
                bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s12, rx + 0.18, 2.54, rw - 0.36, 0.56,
                "中位数 100.0 / 100\n原始自动正则均分 91.05 (中位 94.5)",
                size=9.3, color=SWISS_C["teal_tint"], line_spacing=1.24, margin_lr=0)

    score_cards = [
        ("30 / 30", "100% 全员及格 (≥80)", "28 / 30 题 ≥ 90 分 · 19 / 30 题获 100.0 满分", SWISS_C["ink"]),
        ("97.06 vs 97.79", "理论与实证双轨均衡", "15 道理论/识别题 97.06 · 15 道 CSV 实证题 97.79", SWISS_C["teal"]),
        ("Ch1–4 = 100.0", "基础至高阶全面攻克", "Ch13 (97.92) / Ch14 (98.50) 领跑；Ch12 (89.72) 诚实扣分", SWISS_C["red"]),
    ]
    sy = 3.38
    for big, title_c, sub_c, col in score_cards:
        add_rect(s12, rx, sy, rw, 1.03, SWISS_C["white"], line_hex=SWISS_C["line"], line_pt=0.75)
        add_hline(s12, rx, sy, rw, color_hex=col, pt=1.6)
        add_textbox(s12, rx + 0.14, sy + 0.10, rw - 0.28, 0.36, big, size=18.5, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s12, rx + 0.14, sy + 0.46, rw - 0.28, 0.22, title_c, size=9.6, color=SWISS_C["ink"], bold=True, margin_lr=0)
        add_textbox(s12, rx + 0.14, sy + 0.70, rw - 0.28, 0.28, sub_c, size=8.1, color=SWISS_C["slate"], margin_lr=0)
        sy += 1.18

    add_notes(s12, """[09:35–10:35 | 1:00] 30 题实盘 API 总成绩与 13 章得分全景
下面公布实盘成绩单。左图哑铃图展示了全部 13 个内容章节的得分对比：空心圆是未经改动的严格正则原分，实心圆是逐题核查原始日志后的专家核验分。
整体表现：专家核验均分 97.43/100（中位数 100.0），原始自动均分 91.05；30 道题 100% 超过 80 分及格线，28 道超过 90 分，19 道斩获 100.0 满分！
两个尤为亮眼的信号：第一，理论题 97.06 与实证 CSV 题 97.79 高度均衡，无偏科现象；第二，Ch1–Ch4 连续四章满分，高难度的 Ch13 VAR 和 Ch14 GARCH 族分别取得 97.92 与 98.50。唯一低于 92 分的 Ch12（89.72）源于 Q24 一处真实代数失误，后文将透明复盘。""")

    # =========================================================================
    # SLIDE 13 — 12 逐题分布、805 次实盘工具链调用与延迟画像 (1:00 | 10:35–11:35)
    # =========================================================================
    s13 = prs.slides.add_slide(blank)
    swiss_chrome(s13, "12", "PER-QUESTION PROFILE & LIVE RUNTIME TELEMETRY", "逐题得分分布、805 次实盘工具链调用与延迟画像", 13,
                 "数据源：studio/eval/fe-exam-30-results.json & fe-exam-30-report.md (805 total tool calls, 17.06M tokens)")

    add_picture_fit(s13, os.path.join(CHART_DIR, "chart_06_questions_tools.png"),
                    0.60, 1.32, 12.133, 4.06, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.03)

    tele_cols = [
        ("805 次", "实盘工具链总调用", SWISS_C["teal"],
         "均 26.8 次/题（实证 36.5 vs 理论 17.2）；run_script=310 (38.5%) 成为核心精准算力引擎。"),
        ("84.4 s", "中位数端到端耗时", SWISS_C["ink"],
         "最快 14.2s (Q11)，均值 86.0s，P90 为 181.3s，最复杂多表实证 Q08 为 200.0s。"),
        ("95.3%", "实盘 KV-Cache 命中", SWISS_C["teal"],
         "16.26M / 17.06M 输入命中前缀缓存，完成输出 0.70M tok，有效输入账单削减 85.8%。"),
        ("24 / 25", "Stage-A 审计通过率", SWISS_C["red"],
         "触发 14 引擎审计通过率 96.0%；全部 30 题中真实零事实/算术错误高达 29 / 30。"),
    ]
    for i, (big, lbl, col, desc) in enumerate(tele_cols):
        cx = 0.60 + i * (2.86 + 0.231)
        add_hline(s13, cx, 5.54, 2.86, color_hex=col, pt=1.6)
        add_textbox(s13, cx, 5.60, 1.25, 0.38, big, size=18.5, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s13, cx + 1.22, 5.66, 1.64, 0.28, lbl, size=9.8, color=SWISS_C["ink"], bold=True, margin_lr=0)
        add_textbox(s13, cx, 6.02, 2.86, 0.88, desc, size=8.9, color=SWISS_C["slate"], line_spacing=1.24, margin_lr=0)

    add_notes(s13, """[10:35–11:35 | 1:00] 逐题分布、805 次工具调用与延迟画像
把镜头拉近到 Q01–Q30 逐题分布和实盘工具链遥测。
左图清晰呈现 30 道题的核验得分：黑柱代表理论识别题、松石绿柱代表实证 CSV 题，19 道满格 100 分，仅有标红的 Q17 (86.7)、Q18 (94.0)、Q24 (88.0) 存在真实分析瑕疵。
右图揭秘了高准确率背后的算力底座——30 道题共完成 805 次实盘工具调用，平均每题 26.8 次！其中隔离沙盒 run_script 高达 310 次（占 38.5%），配合 excerpt 精读 59 次、calculate 精确核算 46 次、estimate 计量估计 40 次和 papers 文献核验 35 次，彻底把语言模型变成了严谨的实证计算系统；中位耗时稳定在 84.4 秒，前缀缓存命中稳守 95.3%。""")

    # =========================================================================
    # SLIDE 14 — 13 经典难题深度案例：Q08 / Q18 / Q26 / Q28 (1:00 | 11:35–12:35)
    # =========================================================================
    s14 = prs.slides.add_slide(blank)
    swiss_chrome(s14, "13", "DEEP EMPIRICAL CASE STUDIES · Q08 / Q18 / Q26 / Q28", "经典难题深度实证：过度识别冲突、正性悖论、ADF 低功效与 VAR 排序剧变", 14,
                 "数据源：studio/eval/fe-exam-30-results.json (Q08 / Q18 / Q26 / Q28 真实工具运行记录与沙盒蒙特卡洛输出)")

    add_picture_fit(s14, os.path.join(CHART_DIR, "chart_07_four_hard_cases.png"),
                    0.60, 1.30, 12.133, 4.96, border_hex=SWISS_C["line"], border_pt=0.75, pad=0.03)

    verdicts_14 = [
        ("Q08 · Ch4 IV/Bartik", "AR 区间空集揭示 z1/z2 冲突；实测 BHJ 冲击 SE (0.270) > 地区 SE (0.184)。", SWISS_C["teal"]),
        ("Q18 · Ch10 PSM", "拆解 64.3% 选择偏误，直指 AUC=0.99 推向 0/1 两极反致权重爆炸。", SWISS_C["ink"]),
        ("Q26 · Ch13 趋势/ADF", "沙盒 500 次蒙特卡洛证实 φ=0.96 功效仅 7.0%，批驳随机游走误读。", SWISS_C["red"]),
        ("Q28 · Ch13 VAR", "精准量化 Cholesky 排序翻转导致 h=2 FEVD 漂移 +47.04 pp (CSV 37.3pp)。", SWISS_C["teal"]),
    ]
    for i, (tag, txt, col) in enumerate(verdicts_14):
        vx = 0.60 + i * (2.86 + 0.231)
        add_hline(s14, vx, 6.35, 2.86, color_hex=col, pt=1.4)
        add_textbox(s14, vx, 6.40, 2.86, 0.22, tag, size=8.9, color=col, bold=True, margin_lr=0)
        add_textbox(s14, vx, 6.60, 2.86, 0.38, txt, size=8.0, color=SWISS_C["slate"], line_spacing=1.18, margin_lr=0)

    add_notes(s14, """[11:35–12:35 | 1:00] 经典难题深度案例：四项代表性实盘攻坚
这页用四宫格拆解 Findex 在四道高难实盘考题中的表现，全部数据来自实盘运行日志。
左上 Q08：面对一正一污两个工具变量，Findex 不仅算出 Hansen J=40.50 (p=2e-10)，更直观揭示两单 IV 的 95% Anderson-Rubin 区间互不重叠、联合 AR 区间为空集，并严正指出过度识别检验不能指认谁无效；在 Bartik 部分揭示 K=20 远小于 L=120 时冲击层标准误比地区层宽近 1.5 倍。
右上 Q18：精确分解出 64.3% 选择偏误，并阐明高 AUC (0.99) 反而推向 0/1 两极摧毁共同支撑与引发 Z-bias。
左下 Q26：在 FinSandbox 现场完成 500 次蒙特卡洛模拟，证明 φ=0.96、T=100 时 ADF 5% 功效仅 7.0%，有力驳斥“不拒绝 ADF 即为随机游走”。
右下 Q28：精确量化 Cholesky 排序翻转导致 h=2 方差分解骤变 47.04 个百分点（实证 CSV 漂移 37.28 pp），并提出理论排序与广义脉冲响应对策。""")

    # =========================================================================
    # SLIDE 15 — 14 诚实失分归因与法医诊断 (0:50 | 12:35–13:25)
    # =========================================================================
    s15 = prs.slides.add_slide(blank)
    swiss_chrome(s15, "14", "HONEST FORENSIC ERROR AUDIT & REMEDIATION", "诚实失分归因、引擎误报复盘与工程闭环", 15,
                 "数据源：studio/eval/fe-exam-30-report.md §Expert Forensic Audit（真实模型失误 100% 保留扣分，拒绝美化数据）")

    t15_sh = s15.shapes.add_table(5, 5, Inches(0.60), Inches(1.42), Inches(12.133), Inches(3.82))
    t15 = t15_sh.table
    clear_table_style(t15)
    for ci, cw_i in enumerate([1.22, 1.48, 3.30, 2.95, 3.183]):
        t15.columns[ci].width = Inches(cw_i)

    for ci, ht in enumerate(["题号 / 模块", "原分 → 核验分", "真实失分现象与具体数值偏差", "根因法医诊断", "定向工程修复闭环"]):
        c = t15.cell(0, ci)
        style_cell(c, ht, size=9.6, color=SWISS_C["ink"], bold=True, bg_hex=SWISS_C["paper"], pad_lr=0.08)
        set_cell_borders(c, top=(SWISS_C["ink"], 1.5), bottom=(SWISS_C["ink"], 0.9))

    rows15 = [
        ("Q24\nCh12 理论\n(最大扣分)", "79.7 → 88.0\n保留 −12.0 分",
         "精确算出 LRV 膨胀 3.5455、SE 放大 1.8829× 与 NW 带宽 L=4，但误用除法 1.40/1.8829=0.7435（应乘 1.8829=2.6361），致拒绝率算作 45.72%（真值 29.79%）。",
         "纯理论题仅调 2 次工具，后半段关键乘除方向由 LLM 口算完成，未送入沙盒校验。",
         "在技能规范中强制：一切涉及 SE 缩放与尾概率换算的解析题均需 run_script 复算断言。"),
        ("Q17\nCh9 实证\n(第二扣分)", "80.8 → 86.7\n保留 −13.3 分",
         "CSV 实证 truncreg 与 mlogit 符号反转 (−0.1028) 全对；但在 Part A 手推上截断 α=0.50 时错套下截断 IMR φ/(1−Φ)=1.1411（应为 φ/Φ=0.5092）。",
         "上下截断逆米尔斯比分子分母形式高度相似，手工解析推导易发生尾概率混淆。",
         "在 truncreg 引擎与 #26 技能显式输出 upper/lower 截断 IMR 对照卡与自动边界验证。"),
        ("Q18\nCh10 理论\n(口径差异)", "89.0 → 94.0\n保留 −6.0 分",
         "精确算出 Naive 5.6 / ATT 2.0 / Bias 3.6 与 Positivity 悖论；但匹配前二元 SMD 采用总体方差 SD=0.50 (120%) 而非 Rosenbaum-Rubin 组内合并 SD=0.40 (150%)。",
         "二元变量 SMD 在教材与软件间存在总体 SD 与组内合并 SD 两种习惯口径。",
         "在 #26 技能与 psmMatch 固定标注 Rosenbaum-Rubin 组内合并标准差口径，消除歧义。"),
        ("Q18 审计\nEngine 2\n(正则误报)", "唯一 Stage-A\n审计误报\n(0 真实算错)",
         "正文正确写出「偏误消减率 = 1 − 0/120 = 100%」，Engine 2 百分比正则漏看前缀「1 −」，误截读为「0/120 = 100%」触发 2 条报错。",
         "Engine 2 加权/比例等式正则未对减法补数表达式 (1 − a/b) 设置左边界锚定。",
         "在 desk-harness.js 为比例核验增加「1 −」前瞻排除，消除补数表达式误判。"),
    ]
    for ri, (qid, sc, phen, cause, fix) in enumerate(rows15, start=1):
        bg = SWISS_C["white"] if ri % 2 == 1 else "#FAFAFA"
        if ri == 4:
            bg = SWISS_C["teal_tint"]
        bb = (SWISS_C["ink"], 1.5) if ri == 4 else (SWISS_C["line"], 0.5)
        style_cell(t15.cell(ri, 0), qid, size=9.2, color=SWISS_C["teal"] if ri == 4 else SWISS_C["red"], bold=True, bg_hex=bg, pad_lr=0.08)
        style_cell(t15.cell(ri, 1), sc, size=9.0, color=SWISS_C["ink"], bold=True, font=FONT_NUM, bg_hex=bg, pad_lr=0.08)
        style_cell(t15.cell(ri, 2), phen, size=8.6, color=SWISS_C["ink"], bg_hex=bg, pad_lr=0.08)
        style_cell(t15.cell(ri, 3), cause, size=8.6, color=SWISS_C["slate"], bg_hex=bg, pad_lr=0.08)
        style_cell(t15.cell(ri, 4), fix, size=8.6, color=SWISS_C["teal"], bold=True, bg_hex=bg, pad_lr=0.08)
        for ci in range(5):
            set_cell_borders(t15.cell(ri, ci), bottom=bb)

    add_rect(s15, 0.60, 5.48, 5.90, 1.35, SWISS_C["white"], line_hex=SWISS_C["ink"], line_pt=0.8)
    add_hline(s15, 0.60, 5.48, 5.90, color_hex=SWISS_C["ink"], pt=1.8)
    add_textbox(s15, 0.78, 5.58, 5.54, 0.26, "科学评测纪律：双口径透明披露（Raw 91.05 vs Audited 97.43）", size=10.2, color=SWISS_C["ink"], bold=True, margin_lr=0)
    add_textbox(s15, 0.78, 5.88, 5.54, 0.86,
                "复核中仅平反 7 道因 Unicode 下标（σ₁²）、无空格 LaTeX（\\rho_X\\rho_\\varepsilon）或中文同义词导致的自动正则假阴性（Q04/Q07/Q11/Q19/Q26/Q28/Q29）；所有真实计算与口径瑕疵（含 Q13 D_it 标注）100% 保留扣分，确保结果经得起同行检验。",
                size=8.9, color=SWISS_C["slate"], line_spacing=1.24, margin_lr=0)

    add_rect(s15, 6.833, 5.48, 5.90, 1.35, SWISS_C["red_tint"], line_hex=SWISS_C["red"], line_pt=0.8)
    add_hline(s15, 6.833, 5.48, 5.90, color_hex=SWISS_C["red"], pt=1.8)
    add_textbox(s15, 7.01, 5.58, 5.54, 0.26, "核心洞察：失分无一来自确定性引擎，全部源于 LLM 局部手推", size=10.2, color=SWISS_C["red"], bold=True, margin_lr=0)
    add_textbox(s15, 7.01, 5.88, 5.54, 0.86,
                "对比可见：凡是交由 FinAnalytics 或 run_script 执行的 CSV 实证与数值步骤，正确率近乎 100%；全部三处真实扣分均发生在理论推导中 LLM 脱离工具手算乘除与尾概率的环节——进一步印证「代码化核算替代心算」的设计原则。",
                size=8.9, color=SWISS_C["ink"], line_spacing=1.24, margin_lr=0)

    add_notes(s15, """[12:35–13:25 | 0:50] 诚实失分归因与法医诊断
严谨的学术评测必须坦诚剖析瑕疵。我们严格区分自动正则假阴性与真实模型失误，全额保留了所有真实扣分。
前三行是全卷仅有的三处实质性扣分：Q24 精确算出 1.8829 倍标准误膨胀，但手算时把乘号误写成除号；Q17 实证 CSV 全对，但 Part A 手推上截断 IMR 错套了下截断公式；Q18 二元 SMD 使用了总体 SD 0.50 而非 Rosenbaum-Rubin 组内合并 SD 0.40。第四行解释了唯一一次 Stage-A 审计误报：正则把“1 − 0/120 = 100%”漏读了前缀“1 −”，本身并无算错。
最珍贵的发现落在右下方：77 项确定性引擎和沙盒计算零失误，全部真实扣分都出在 LLM 脱离工具手算的瞬间——下一步只需强制将理论推导的代数换算也送入沙盒断言即可彻底闭环。""")

    # =========================================================================
    # SLIDE 16 — 15 全栈零依赖工程质量与纯离线 Chromium 验证 (0:45 | 13:25–14:10)
    # =========================================================================
    s16 = prs.slides.add_slide(blank)
    swiss_chrome(s16, "15", "ZERO-DEPENDENCY ENGINEERING & OFFLINE CHROMIUM PROOF", "全栈零依赖工程质量与纯离线 Chromium (file://) 位级验证", 16,
                 "数据源：studio/eval/v50-codex-intel-qa.md · offline-chrome-exec-v41.md · Findex.html (3,488,330 B)")

    kpis_16 = [
        ("96 / 96", "全量单元测试 100% 通过", SWISS_C["teal"],
         "全面覆盖 77 项金融计量引擎、Codex 前缀内核、隔离沙盒、FactLedger 与 14 项程序化审计。"),
        ("163 / 163", "全栈集成 QA 断言全通", SWISS_C["ink"],
         "覆盖实盘免密联网情报、并发调度、对抗红队安全拦截、混沌压力回放与离线端到端闭环。"),
        ("48 / 48", "纯离线 file:// 浏览器实测", SWISS_C["teal"],
         "零 Node 服务、零外网环境下直接双击 Findex.html，全量计量/估值/Excel/沙盒 48/48 通过。"),
        ("3.49 MB", "单文件离线交付 Findex.html", SWISS_C["ink"],
         "精确 3,488,330 字节内联打包全部 JS/CSS/计量引擎，教学课堂与无网考场即开即用。"),
        ("0", "外部 npm 第三方依赖", SWISS_C["red"],
         "100% 纯原生 Vanilla JS / HTML / CSS 手写构建，彻底杜绝依赖树膨胀与供应链断裂风险。"),
        ("0", "密钥 / 文件系统 / 进程泄露", SWISS_C["ink"],
         "11/11 SSRF 阻断 + 6/6 沙盒逃逸拦截 + 零本地写盘污染 + 零残留 Chrome/Node 后台进程。"),
    ]
    bw, bh = 3.82, 1.84
    bgx, bgy = 0.336, 0.22
    for idx, (val, title_k, col, desc) in enumerate(kpis_16):
        c_i = idx % 3
        r_i = idx // 3
        bx = 0.60 + c_i * (bw + bgx)
        by = 1.40 + r_i * (bh + bgy)
        add_rect(s16, bx, by, bw, bh, SWISS_C["white"], line_hex=SWISS_C["line"], line_pt=0.75)
        add_hline(s16, bx, by, bw, color_hex=col, pt=2.0)
        add_textbox(s16, bx + 0.18, by + 0.14, bw - 0.36, 0.58, val, size=32, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s16, bx + 0.18, by + 0.76, bw - 0.36, 0.28, title_k, size=11.0, color=SWISS_C["ink"], bold=True, margin_lr=0)
        add_textbox(s16, bx + 0.18, by + 1.07, bw - 0.36, 0.68, desc, size=9.0, color=SWISS_C["slate"], line_spacing=1.24, margin_lr=0)

    add_rect(s16, 0.60, 5.56, 12.133, 1.26, SWISS_C["ink"])
    parity_items = [
        ("位级跨运行时一致", "Chromium file:// 与 Node.js 审计证书指纹完全一致\nb6c400af560b6fd6 === b6c400af560b6fd6", SWISS_C["teal_tint"]),
        ("8 套活公式 .xlsx 离线生成", "三表联动 / DCF / LBO / M&A / Comps / SOTP 等\n纯浏览器无网生成并往返解析通过", SWISS_C["white"]),
        ("6 类学术代码与文档导出", ".tex / .docx / .do / .R / .py / 审计 .md 离线直出\nBrowser consoleErr = 0 · pageEx = 0", SWISS_C["white"]),
    ]
    for i, (ph, pd, pcol) in enumerate(parity_items):
        px = 0.82 + i * 3.96
        if i > 0:
            add_vline(s16, px - 0.18, 5.74, 0.90, color_hex=SWISS_C["dark_line"], pt=0.75)
        add_textbox(s16, px, 5.70, 3.68, 0.28, f"✓  {ph}", size=10.8, color=SWISS_C["red"] if i == 0 else SWISS_C["teal_tint"], bold=True, margin_lr=0)
        add_textbox(s16, px, 6.02, 3.68, 0.68, pd, size=8.8, color=pcol, line_spacing=1.28, margin_lr=0)

    add_notes(s16, """[13:25–14:10 | 0:45] 全栈零依赖工程质量与纯离线 Chromium 验证
在交付可靠性上，Findex 坚持“科研与教学工具必须零依赖、可离线复现”的工程底线。
这六个指标构成了全栈质量凭证：96/96 单元测试全通、163/163 集成与对抗安全 QA 全通、在无 Node 服务、无外网的纯离线 Chromium file:// 环境下 48/48 核验全通——涵盖所有计量算子、8 套实时公式 Excel 工作簿与 6 种学术代码导出，且浏览器端与 Node 端审计指纹达到 bit-for-bit 完全一致。
整个项目零外部 npm 依赖，打包为仅 3.49 MB 的单文件 Findex.html，老师和同学拿到即可在任意电脑双击运行，且零密钥、零写盘、零后台残留进程。""")

    # =========================================================================
    # SLIDE 17 — 16 总结、方法论启示与 Q&A (0:35 | 14:10–14:45, +0:15 buffer = 15:00)
    # =========================================================================
    s17 = prs.slides.add_slide(blank)
    set_slide_bg(s17, SWISS_C["ink"])

    add_textbox(s17, 0.65, 0.56, 0.90, 0.72, "16", size=34, color=SWISS_C["red"], bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s17, 1.52, 0.62, 6.50, 0.26, "CONCLUSION & METHODOLOGICAL TAKEAWAYS", size=9.5,
                color=SWISS_C["dark_sub"], bold=True, font=FONT_LATIN, margin_lr=0)
    add_textbox(s17, 1.52, 0.88, 6.60, 0.50, "总结与方法论启示：可验证的金融计量专家范式", size=22.5,
                color=SWISS_C["white"], bold=True, font=FONT_ZH, margin_lr=0)
    add_hline(s17, 0.65, 1.54, 7.50, color_hex=SWISS_C["dark_line"], pt=0.85)

    pillars = [
        ("01", "确定性计量算力  DETERMINISTIC ECONOMETRICS", SWISS_C["teal"],
         "将 Chap 1–14 全套计量定理、面板决策树、Tobit/MLogit、PCA/DCC 与非对称 GARCH 封装进 77 项确定性引擎与隔离沙盒，用机器精度根治大模型数学幻觉。"),
        ("02", "Codex 级工程 Harness  PREFIX-STABLE ARCHITECTURE", SWISS_C["white"],
         "以不可变前缀、RwLock 波次并发与零 LLM 纪元压缩打通长程实证经济学，实盘创下 95.3% KV-Cache 命中率与 85.8% 成本压降，让深度计量触手可及。"),
        ("03", "可复现学术交付  REPRODUCIBLE & HONEST DELIVERY", SWISS_C["red"],
         "从极简纸张前端、顶刊三线表、Stata/R/Python 脚本到 14/14 证据链审计与诚实失分法医披露，确立「每一行数字皆可追溯、每一处局限皆如实呈现」的科研标准。"),
    ]
    py = 1.84
    for num, head, col, desc in pillars:
        add_textbox(s17, 0.65, py, 0.56, 0.44, num, size=20, color=col, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s17, 1.28, py + 0.04, 6.85, 0.34, head, size=12.5, color=SWISS_C["white"], bold=True, font=FONT_ZH, margin_lr=0)
        add_textbox(s17, 1.28, py + 0.42, 6.85, 0.92, desc, size=10.2, color=SWISS_C["dark_sub"], line_spacing=1.32, margin_lr=0)
        py += 1.56
        if num != "03":
            add_hline(s17, 0.65, py - 0.16, 7.50, color_hex=SWISS_C["dark_line"], pt=0.65)

    add_rect(s17, 8.48, 0.0, 0.055, 7.50, SWISS_C["red"])

    add_rect(s17, 8.92, 0.62, 0.36, 0.36, SWISS_C["red"])
    add_textbox(s17, 9.42, 0.64, 3.20, 0.32, "THANK YOU · 汇报结束", size=9.5,
                color=SWISS_C["dark_sub"], bold=True, font=FONT_ZH, valign="middle", margin_lr=0)

    add_textbox(s17, 8.90, 1.72, 3.80, 1.00, "Q & A", size=60, color=SWISS_C["white"],
                bold=True, font=FONT_NUM, margin_lr=0)
    add_textbox(s17, 8.92, 2.86, 3.75, 0.62, "敬请各位老师与同学批评指正\n欢迎现场交流实盘评测与离线演示",
                size=12.0, color=SWISS_C["teal_tint"], bold=False, line_spacing=1.36, margin_lr=0)

    add_hline(s17, 8.92, 3.82, 3.75, color_hex=SWISS_C["dark_line"], pt=0.75)

    f_stats = [
        ("97.43", "30 题实盘核验均分"),
        ("95.3%", "KV-Cache 命中 (-85.8%)"),
        ("77 引擎", "14 章课纲 100% 覆盖"),
        ("3.49 MB", "零依赖纯离线 HTML"),
    ]
    for idx, (v, l) in enumerate(f_stats):
        fx = 8.92 + (idx % 2) * 1.92
        fy = 4.05 + (idx // 2) * 0.92
        vcol = SWISS_C["red"] if idx == 0 else (SWISS_C["teal_tint"] if idx == 2 else SWISS_C["white"])
        add_textbox(s17, fx, fy, 1.82, 0.42, v, size=19, color=vcol, bold=True, font=FONT_NUM, margin_lr=0)
        add_textbox(s17, fx, fy + 0.44, 1.82, 0.30, l, size=8.6, color=SWISS_C["dark_sub"], margin_lr=0)

    add_hline(s17, 8.92, 6.06, 3.75, color_hex=SWISS_C["dark_line"], pt=0.75)
    add_paragraphs(s17, 8.92, 6.20, 3.75, 0.95, [
        {"runs": [("中南财经政法大学 · 金融工程系", 10.5, SWISS_C["white"], True)], "space_after": 3},
        {"runs": [("《金融计量学》Chap 1–14 · 授课教师：许泳昊", 9.2, SWISS_C["dark_sub"], False)], "space_after": 3},
        {"runs": [("Findex  ·  17 / 17", 8.8, SWISS_C["red"], True, FONT_NUM)], "space_after": 0},
    ], margin_lr=0)

    add_notes(s17, """[14:10–14:45 | 0:35 (+0:15 Q&A 过渡 = 15:00)] 总结、方法论启示与 Q&A
最后用三句话总结 Findex 项目的方法论启示：
第一，确定性计量算力是底线——77 项引擎与隔离沙盒把金融计量定理落到机器精度，让模型不再靠猜；
第二，Codex 级 Harness 是杠杆——95.3% 的实盘缓存命中与 85.8% 的成本压降，让高质量多轮实证具备真正的经济可行性；
第三，可复现与诚实透明是学术灵魂——从极简纸张前端、三线表、复现代码、14/14 证据链审计到对三处失分的坦诚法医诊断，每一项结论都经得起同行复核。
我的汇报到此结束，共计 14 分 45 秒。感谢许老师一个学期的悉心指导，敬请各位老师和同学批评指正，欢迎提问交流！""")

    os.makedirs(os.path.dirname(OUT_PPTX), exist_ok=True)
    prs.save(OUT_PPTX)
    print(f"SUCCESS: Saved project-centric 17-slide Swiss PPTX -> {OUT_PPTX} ({os.path.getsize(OUT_PPTX):,} bytes)")


if __name__ == "__main__":
    build_deck()
