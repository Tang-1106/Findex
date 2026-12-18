/* Findex Pure-JS Multi-Format Deliverable Engine
 * Zero external dependencies — works identically online, in offline Findex.html, and in Node.js.
 * Generates genuine:
 *   - Markdown (.md) & Plain Text (.txt)
 *   - Word OpenXML (.docx) with headings, bold/italic, lists, callouts & native Word tables
 *   - Excel OpenXML (.xlsx) multi-sheet workbooks with typed numbers, styled header & auto widths
 *   - Printable Standalone HTML (.html) reports with MathML, tables, callouts & SVG charts
 *   - CSV (.csv, UTF-8 BOM) & formatted JSON (.json)
 */
(() => {
  "use strict";

  const enc = new TextEncoder();
  const FORMATS = new Set(["md", "docx", "xlsx", "html", "csv", "json", "txt", "dta", "tex", "do", "r", "py"]);

  const xmlEsc = (s) =>
    String(s ?? "")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const safeBaseName = (name, fallback = "Findex-交付文件") => {
    const clean = String(name || fallback)
      .trim()
      .replace(/[\\/:*?"<>|\x00-\x1F]+/g, "_")
      .replace(/\.+$/, "");
    return clean || fallback;
  };

  function detectFormat(format, name = "") {
    const f = String(format || "").trim().toLowerCase().replace(/^\./, "");
    if (FORMATS.has(f)) return f;
    if (f === "markdown") return "md";
    if (f === "word" || f === "doc") return "docx";
    if (f === "excel" || f === "xls") return "xlsx";
    if (f === "latex") return "tex";
    if (f === "stata") return "do";
    if (f === "python") return "py";
    const ext = /\.([a-z0-9]+)$/i.exec(String(name || "").trim())?.[1]?.toLowerCase() || "";
    if (FORMATS.has(ext)) return ext;
    if (ext === "markdown") return "md";
    if (ext === "latex") return "tex";
    if (ext === "stata") return "do";
    if (ext === "python") return "py";
    return "md";
  }

  function ensureExtension(name, format) {
    const fmt = detectFormat(format, name);
    const clean = safeBaseName(name, "Findex-交付文件");
    const rx = new RegExp("\\." + fmt + "$", "i");
    const outExt = fmt === "r" ? "R" : fmt;
    return rx.test(clean) ? clean : clean.replace(/\.(md|markdown|docx|xlsx|html|htm|csv|json|txt|dta|tex|latex|do|r|py)$/i, "") + "." + outExt;
  }

  /* ==================== 1. PURE-JS ZIP ARCHIVER (STORE + CRC-32 + UTF-8) ==================== */
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC_TABLE[i] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZip(entries) {
    const parts = [];
    const central = [];
    let offset = 0;
    const dosDate = 0x5821; // 2024-01-01 valid DOS date
    const dosTime = 0x0000;

    for (const item of entries) {
      const nameBytes = enc.encode(item.name);
      const dataBytes = typeof item.data === "string" ? enc.encode(item.data) : new Uint8Array(item.data);
      const crc = crc32(dataBytes);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true); // version needed
      lhv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lhv.setUint16(8, 0, true); // method 0 = Store
      lhv.setUint16(10, dosTime, true);
      lhv.setUint16(12, dosDate, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, dataBytes.length, true);
      lhv.setUint32(22, dataBytes.length, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      parts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, dosTime, true);
      chv.setUint16(14, dosDate, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, dataBytes.length, true);
      chv.setUint32(24, dataBytes.length, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + dataBytes.length;
    }

    const centralStart = offset;
    let centralSize = 0;
    for (const c of central) {
      parts.push(c);
      centralSize += c.length;
    }

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralStart, true);
    ev.setUint16(20, 0, true);
    parts.push(eocd);

    const total = parts.reduce((n, p) => n + p.length, 0);
    const out = new Uint8Array(total);
    let pos = 0;
    for (const p of parts) {
      out.set(p, pos);
      pos += p.length;
    }
    return out;
  }

  /* ==================== 2. WORD (.DOCX) OPENXML GENERATOR ==================== */
  function docxRuns(text) {
    const raw = String(text || "");
    const tokens = [];
    const rx = /`([^`]+)`|(?<![\d*])\*\*([^\s*\n](?:[^\n]*?[^\s*\n])?)\*\*(?!\*)|(?<![*\d])\*([^*\s][^*\n]*?[^*\s])\*(?![*\d])|\[([^\]\n]+)\]\((https?:\/\/[^\s()]+)\)/g;
    let last = 0, m;
    while ((m = rx.exec(raw))) {
      if (m.index > last) tokens.push({ t: raw.slice(last, m.index) });
      if (m[1] != null) tokens.push({ t: m[1], code: true });
      else if (m[2] != null) tokens.push({ t: m[2], bold: true });
      else if (m[3] != null) tokens.push({ t: m[3], italic: true });
      else if (m[4] != null) tokens.push({ t: `${m[4]} (${m[5]})`, color: "284D3D" });
      last = m.index + m[0].length;
    }
    if (last < raw.length) tokens.push({ t: raw.slice(last) });
    if (!tokens.length) tokens.push({ t: "" });

    return tokens
      .map((tk) => {
        const props = [];
        if (tk.bold) props.push("<w:b/><w:bCs/>");
        if (tk.italic) props.push("<w:i/><w:iCs/>");
        if (tk.code) props.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:shd w:val="clear" w:fill="EFEFE9"/>');
        if (tk.color) props.push(`<w:color w:val="${tk.color}"/>`);
        const rPr = props.length ? `<w:rPr>${props.join("")}</w:rPr>` : "";
        return `<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(tk.t)}</w:t></w:r>`;
      })
      .join("");
  }

  function docxPara(text, { style = "", indent = 0, spaceBefore = 0, spaceAfter = 100, fill = "", leftBorder = "", align = "", mono = false, bold = false, color = "", academicFont = false } = {}) {
    const pPr = [];
    if (style) pPr.push(`<w:pStyle w:val="${style}"/>`);
    if (spaceBefore || spaceAfter) pPr.push(`<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="320" w:lineRule="auto"/>`);
    if (indent) pPr.push(`<w:ind w:left="${indent}"/>`);
    if (align) pPr.push(`<w:jc w:val="${align}"/>`);
    if (fill) pPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>`);
    if (leftBorder) pPr.push(`<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${leftBorder}"/></w:pBdr>`);
    let runs;
    if (mono || bold || color || academicFont) {
      const rPr = [
        mono
          ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/>'
          : academicFont
            ? '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/><w:sz w:val="20"/>'
            : "",
        bold ? "<w:b/><w:bCs/>" : "",
        color ? `<w:color w:val="${color}"/>` : "",
      ].filter(Boolean).join("");
      runs = `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
    } else {
      runs = docxRuns(text);
    }
    return `<w:p>${pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : ""}${runs}</w:p>`;
  }

  function isAcademicRegTable(rows) {
    if (!rows || rows.length < 3) return false;
    const head = rows[0].join(" ");
    const body = rows.slice(1).map((r) => r.join(" ")).join("\n");
    const hasNumberedCols = /\(1\)/.test(head) && /\(2\)/.test(head);
    const hasStarsAndParens = /\d\*{1,3}/.test(body) && /\(\s*-?\d+\.\d+\s*\)/.test(body);
    const hasRegMeta = /(?:Observations|观测值|样本量|Adj\.?\s*R|Within\s*R|R²|R\^2|固定效应|Entity FE|Time FE|聚类|Clusters|三线表)/i.test(body);
    return hasNumberedCols || (hasStarsAndParens && hasRegMeta);
  }

  function buildDocxTable(lines, { academic = "auto" } = {}) {
    const rows = lines
      .filter((l) => !/^\|\s*[:\-| ]+\|$/.test(l.trim()))
      .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
    if (!rows.length) return "";
    const useAcademic = academic === true || (academic === "auto" && isAcademicRegTable(rows));
    const colCount = Math.max(...rows.map((r) => r.length), 1);
    const totalW = 9026;
    const colW = Math.floor(totalW / colCount);
    const stripBold = (s) => String(s ?? "").replace(/(?<![\d*])\*\*([^\s*\n](?:[^\n]*?[^\s*\n])?)\*\*(?!\*)/g, "$1").trim();
    const isNum = (s) => /^[+\-−≈<>~¥$€£(]?\s*\d[\d,.\s]*(?:%|bp|bps|万|亿|M|B|K|x|倍)?\*{0,3}\)?$/i.test(stripBold(s));
    const gridCols = Array.from({ length: colCount }, () => `<w:gridCol w:w="${colW}"/>`).join("");
    const trs = rows
      .map((r, ri) => {
        const isHead = ri === 0;
        const fill = useAcademic ? "FFFFFF" : (isHead ? "E5EBDE" : ri % 2 === 0 ? "F7F8F4" : "FFFFFF");
        const tcs = Array.from({ length: colCount }, (_, ci) => {
          const val = r[ci] ?? "";
          const plain = stripBold(val);
          const isWrappedBold = /^\*\*[^\s*]/.test(String(val).trim()) && /[^\s*]\*\*$/.test(String(val).trim());
          const align = useAcademic
            ? (ci === 0 ? "left" : "center")
            : (ci > 0 && isNum(val) ? "right" : "left");
          let numColor = "";
          if (!useAcademic && !isHead && ci > 0 && /^\+\d[\d,.]*%/.test(plain)) numColor = "256D4F";
          else if (!useAcademic && !isHead && ci > 0 && /^[-−]\d[\d,.]*%/.test(plain)) numColor = "A8423B";
          const inner = useAcademic
            ? docxPara(plain, { spaceBefore: isHead ? 28 : 16, spaceAfter: isHead ? 28 : 16, align, bold: isHead || isWrappedBold, color: "000000", academicFont: true })
            : isHead
              ? docxPara(plain, { spaceBefore: 24, spaceAfter: 24, align, bold: true, color: "284D3D" })
              : numColor
                ? docxPara(plain, { spaceBefore: 20, spaceAfter: 20, align, bold: isWrappedBold, color: numColor })
                : docxPara(val, { spaceBefore: 20, spaceAfter: 20, align });
          const headBorder = useAcademic && isHead
            ? '<w:tcBorders><w:bottom w:val="single" w:sz="6" w:color="000000"/></w:tcBorders>'
            : "";
          return `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${headBorder}<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:tcMar><w:top w:w="65" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>${inner}</w:tc>`;
        }).join("");
        return `<w:tr>${isHead ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${tcs}</w:tr>`;
      })
      .join("");
    const borders = useAcademic
      ? '<w:top w:val="single" w:sz="12" w:color="000000"/><w:bottom w:val="single" w:sz="12" w:color="000000"/><w:insideH w:val="none"/><w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/>'
      : '<w:top w:val="single" w:sz="10" w:color="345C49"/><w:bottom w:val="single" w:sz="10" w:color="345C49"/><w:insideH w:val="single" w:sz="4" w:color="DFE3DA"/><w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/>';
    return `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${trs}</w:tbl><w:p><w:pPr><w:spacing w:after="90"/></w:pPr></w:p>`;
  }

  function buildDocxSideBySide(leftSpec, rightSpec) {
    const colW = 4450;
    const renderCol = (spec) => {
      const paras = [
        docxPara(spec.title, { spaceBefore: 20, spaceAfter: 60, bold: true, color: spec.border }),
        ...spec.lines
          .filter((l) => l.trim())
          .map((l) => {
            const cleaned = l.trim();
            const isBul = /^[-*•]\s+/.test(cleaned);
            return docxPara(isBul ? "•  " + cleaned.replace(/^[-*•]\s+/, "") : cleaned, {
              indent: isBul ? 160 : 0,
              spaceBefore: 16,
              spaceAfter: 44,
            });
          }),
      ];
      return `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${spec.fill}"/><w:tcBorders><w:left w:val="single" w:sz="18" w:color="${spec.border}"/><w:top w:val="single" w:sz="4" w:color="DFE3DA"/><w:right w:val="single" w:sz="4" w:color="DFE3DA"/><w:bottom w:val="single" w:sz="4" w:color="DFE3DA"/></w:tcBorders><w:tcMar><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:right w:w="130" w:type="dxa"/></w:tcMar></w:tcPr>${paras.join("")}</w:tc>`;
    };
    const gap = '<w:tc><w:tcPr><w:tcW w:w="126" w:type="dxa"/><w:tcBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/></w:tcBorders></w:tcPr><w:p/></w:tc>';
    return `<w:tbl><w:tblPr><w:tblW w:w="9026" w:type="dxa"/><w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="${colW}"/><w:gridCol w:w="126"/><w:gridCol w:w="${colW}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${renderCol(leftSpec)}${gap}${renderCol(rightSpec)}</w:tr></w:tbl><w:p><w:pPr><w:spacing w:after="90"/></w:pPr></w:p>`;
  }

  function exportDocx(markdownText, { title = "", brief = null, debate = null, asOf = "", model = "", tableStyle = "auto" } = {}) {
    const CALLOUT_RX = /^\[!(SUMMARY|NOTE|RISK|WARNING|CAUTION|TIP|IMPORTANT|BULL|BEAR|VERDICT|COMPLIANCE)\]\s*(.*)$/i;
    const CALLOUT_STYLE = {
      SUMMARY: { kind: "summary", fill: "EFF4EC", border: "345C49", label: "核心要点" },
      NOTE: { kind: "summary", fill: "EFF4EC", border: "345C49", label: "核心要点" },
      IMPORTANT: { kind: "summary", fill: "EFF4EC", border: "345C49", label: "核心要点" },
      RISK: { kind: "risk", fill: "FBF3E2", border: "A36C24", label: "风险与口径提示" },
      WARNING: { kind: "risk", fill: "FBF3E2", border: "A36C24", label: "风险与口径提示" },
      CAUTION: { kind: "risk", fill: "FBF3E2", border: "A36C24", label: "风险与口径提示" },
      TIP: { kind: "tip", fill: "F2F4F0", border: "4E7360", label: "分析建议" },
      BULL: { kind: "bull", fill: "E8F4EE", border: "256D4F", label: "多头催化 · Bull Case" },
      BEAR: { kind: "bear", fill: "FBECEB", border: "A8423B", label: "空头质疑 · Bear Case" },
      VERDICT: { kind: "verdict", fill: "EBF0F5", border: "36546D", label: "投委会裁定 · IC Verdict" },
      COMPLIANCE: { kind: "compliance", fill: "F6EAEF", border: "7E2E46", label: "合规与适当性底线" },
    };

    const lines = String(markdownText || "").split(/\r?\n/);
    const entries = [];
    const pushBlock = (xml, meta = {}) => entries.push({ xml, ...meta });

    if (title && !/^\s*#\s+/.test(markdownText || "")) {
      pushBlock(docxPara(title, { style: "Heading1", spaceBefore: 0, spaceAfter: 80 }));
    }
    const stampParts = [
      "Findex 金融研究交付",
      asOf || brief?.asOf || new Date().toISOString().slice(0, 10),
      brief?.stance ? `立场：${brief.stance}` : "",
      brief?.source ? `来源：${brief.source}` : "",
      model ? `引擎：${model}` : "",
    ].filter(Boolean);
    if (brief || debate || asOf || model) {
      pushBlock(docxPara(stampParts.join("  ·  "), { spaceBefore: 0, spaceAfter: 140, color: "666E62" }));
    }

    // Optional Executive Brief summary block & KPI table
    if (brief && typeof brief === "object") {
      if (brief.headline) {
        pushBlock(
          docxPara((brief.stance ? `【${brief.stance}】` : "") + brief.headline, {
            fill: "EFF4EC",
            leftBorder: "345C49",
            indent: 160,
            spaceBefore: 40,
            spaceAfter: 90,
            bold: true,
            color: "284D3D",
          })
        );
      }
      if (Array.isArray(brief.kpis) && brief.kpis.length) {
        const cleanCell = (v, fb = "—") => {
          const s = String(v ?? "").replace(/\r?\n/g, " ").replace(/\|/g, "｜").trim();
          return s || fb;
        };
        const kpiLines = [
          "| 核心指标 | 数值 | 变动 | 口径/说明 |",
          "|---|---:|---:|---|",
          ...brief.kpis.map(
            (k) => `| ${cleanCell(k.label, "")} | ${cleanCell(k.value)} | ${cleanCell(k.delta)} | ${cleanCell(k.note)} |`
          ),
        ];
        pushBlock(buildDocxTable(kpiLines, { academic: false }));
      }
      if (Array.isArray(brief.triggers) && brief.triggers.length) {
        const trTxt = brief.triggers
          .map((t) => (typeof t === "string" ? t : [t.label, t.condition || t.trigger, t.action ? "→ " + t.action : ""].filter(Boolean).join(" ")))
          .filter(Boolean)
          .join("；");
        if (trTxt) {
          pushBlock(docxPara("风控触发条件：" + trTxt, { fill: "FBF3E2", leftBorder: "A36C24", indent: 160, spaceBefore: 20, spaceAfter: 80 }));
        }
      }
    }

    // Optional structured Bull vs Bear Debate table
    if (debate && typeof debate === "object") {
      const toLines = (arr) =>
        (Array.isArray(arr) ? arr : [])
          .map((it) => {
            if (typeof it === "string") return "- " + it.trim();
            if (!it || typeof it !== "object") return "";
            const head = it.title ? `**${it.title}**：` : "";
            const body = it.point || it.text || it.argument || "";
            const ev = it.evidence ? `（${it.evidence}）` : "";
            return body || head ? `- ${head}${body}${ev}` : "";
          })
          .filter(Boolean);
      const bullL = toLines(debate.bull);
      const bearL = toLines(debate.bear);
      if (bullL.length || bearL.length) {
        pushBlock(
          buildDocxSideBySide(
            { title: "多头催化 · Bull Case", fill: "E8F4EE", border: "256D4F", lines: bullL.length ? bullL : ["暂无"] },
            { title: "空头质疑 · Bear Case", fill: "FBECEB", border: "A8423B", lines: bearL.length ? bearL : ["暂无"] }
          )
        );
      }
      const vTxt = typeof debate.verdict === "string" ? debate.verdict : [debate.verdict?.stance ? `【${debate.verdict.stance}】` : "", debate.verdict?.summary || debate.verdict?.text || ""].join("");
      if (vTxt.trim()) {
        pushBlock(docxPara("投委会裁定：" + vTxt.trim(), { fill: "EBF0F5", leftBorder: "36546D", indent: 160, spaceBefore: 40, spaceAfter: 80, bold: true, color: "2E4A62" }));
      }
      if (typeof debate.compliance === "string" && debate.compliance.trim()) {
        pushBlock(docxPara("合规与适当性底线：" + debate.compliance.trim(), { fill: "F6EAEF", leftBorder: "7E2E46", indent: 160, spaceBefore: 20, spaceAfter: 80, color: "7E2E46" }));
      }
    }

    let tableBuf = [];
    let quoteBuf = [];
    let codeBuf = [];
    let inCode = false;

    const flushTable = () => {
      if (!tableBuf.length) return;
      const tblMode = tableStyle === "academic" ? true : tableStyle === "standard" ? false : "auto";
      pushBlock(buildDocxTable(tableBuf, { academic: tblMode }));
      tableBuf = [];
    };

    const flushQuote = () => {
      if (!quoteBuf.length) return;
      const first = quoteBuf[0].trim();
      let st = { kind: "summary", fill: "EFF4EC", border: "345C49", label: "" };
      let titleText = "";
      let start = 0;
      const tagM = CALLOUT_RX.exec(first);
      if (tagM) {
        st = CALLOUT_STYLE[tagM[1].toUpperCase()] || CALLOUT_STYLE.SUMMARY;
        titleText = tagM[2].trim() || st.label;
        start = 1;
        if (quoteBuf.length === 1 && tagM[2].trim()) {
          start = 0;
          quoteBuf = [tagM[2].trim()];
          titleText = st.label;
        }
      }
      const bodyLines = quoteBuf.slice(start).filter((l) => l.trim());
      const prev = entries.at(-1);
      if (
        prev &&
        prev.calloutKind &&
        ((prev.calloutKind === "bull" && st.kind === "bear") || (prev.calloutKind === "bear" && st.kind === "bull"))
      ) {
        entries.pop();
        const curSpec = { title: titleText || st.label, fill: st.fill, border: st.border, lines: bodyLines };
        const leftSpec = prev.calloutKind === "bull" ? prev.calloutSpec : curSpec;
        const rightSpec = prev.calloutKind === "bull" ? curSpec : prev.calloutSpec;
        pushBlock(buildDocxSideBySide(leftSpec, rightSpec));
      } else {
        const xmlParts = [];
        if (titleText) {
          xmlParts.push(docxPara(titleText, { fill: st.fill, leftBorder: st.border, indent: 180, spaceBefore: 80, spaceAfter: 36, bold: true, color: st.border }));
        }
        for (const rawL of bodyLines) {
          const t = rawL.trim();
          const isBul = /^[-*•]\s+/.test(t);
          xmlParts.push(
            docxPara(isBul ? "•  " + t.replace(/^[-*•]\s+/, "") : t, {
              fill: st.fill,
              leftBorder: st.border,
              indent: isBul ? 300 : 180,
              spaceBefore: 16,
              spaceAfter: 54,
            })
          );
        }
        pushBlock(xmlParts.join(""), {
          calloutKind: st.kind,
          calloutSpec: { title: titleText || st.label, fill: st.fill, border: st.border, lines: bodyLines },
        });
      }
      quoteBuf = [];
    };

    for (const line of lines) {
      const tr = line.trim();
      if (tr.startsWith("```")) {
        flushTable();
        flushQuote();
        if (inCode) {
          for (const cl of codeBuf) pushBlock(docxPara(cl, { fill: "F3F4F0", indent: 180, spaceBefore: 0, spaceAfter: 20, mono: true }));
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(line);
        continue;
      }
      if (/^\s*\|.+\|\s*$/.test(line)) {
        flushQuote();
        tableBuf.push(line);
        continue;
      }
      flushTable();
      if (/^>\s?/.test(tr)) {
        const qLine = tr.replace(/^>\s?/, "");
        if (quoteBuf.length && CALLOUT_RX.test(qLine.trim())) flushQuote();
        quoteBuf.push(qLine);
        continue;
      }
      flushQuote();
      if (!tr) continue;
      if (/^(?:---+|\*\*\*+|___+)$/.test(tr)) {
        pushBlock('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:color="D8DDD4"/></w:pBdr><w:spacing w:before="80" w:after="120"/></w:pPr></w:p>');
      } else if (/^#\s+/.test(tr)) {
        pushBlock(docxPara(tr.replace(/^#\s+/, ""), { style: "Heading1", spaceBefore: 200, spaceAfter: 120 }));
      } else if (/^##\s+/.test(tr)) {
        pushBlock(docxPara(tr.replace(/^##\s+/, ""), { style: "Heading2", spaceBefore: 220, spaceAfter: 100 }));
      } else if (/^#{3,4}\s+/.test(tr)) {
        pushBlock(docxPara(tr.replace(/^#{3,4}\s+/, ""), { style: "Heading3", spaceBefore: 160, spaceAfter: 70 }));
      } else if (/^[-*•]\s+/.test(tr)) {
        pushBlock(docxPara("•  " + tr.replace(/^[-*•]\s+/, ""), { indent: 320, spaceBefore: 20, spaceAfter: 60 }));
      } else if (/^\d+\.\s+/.test(tr)) {
        pushBlock(docxPara(tr, { indent: 320, spaceBefore: 20, spaceAfter: 60 }));
      } else {
        pushBlock(docxPara(tr, { spaceBefore: 20, spaceAfter: 100 }));
      }
    }
    flushTable();
    flushQuote();
    if (inCode && codeBuf.length) {
      for (const cl of codeBuf) pushBlock(docxPara(cl, { fill: "F3F4F0", indent: 180, spaceBefore: 0, spaceAfter: 20, mono: true }));
    }
    const blocks = entries.map((e) => e.xml).filter(Boolean);
    if (!blocks.length) blocks.push(docxPara(""));

    const contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      "</Types>";

    const rels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      "</Relationships>";

    const docRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      "</Relationships>";

    const styles =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei"/><w:color w:val="292F2A"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:bCs/><w:color w:val="284D3D"/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="C6D2BD"/></w:pBdr></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="284D3D"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:bCs/><w:color w:val="345C49"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>' +
      "</w:styles>";

    const documentXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      "<w:body>" +
      blocks.join("") +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>' +
      "</w:body></w:document>";

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rels },
      { name: "word/_rels/document.xml.rels", data: docRels },
      { name: "word/styles.xml", data: styles },
      { name: "word/document.xml", data: documentXml },
    ]);
  }

  /* ==================== 3. EXCEL (.XLSX) MULTI-SHEET OPENXML GENERATOR ==================== */
  function colToLetters(idx) {
    let n = idx + 1, s = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function sanitizeSheetName(name, used) {
    let base = String(name || "Sheet")
      .replace(/[:\\/?*\[\]\x00-\x1F]/g, "_")
      .trim()
      .slice(0, 28) || "Sheet";
    let cand = base, n = 2;
    while (used.has(cand.toLowerCase())) {
      cand = base.slice(0, 25) + "_" + n++;
    }
    used.add(cand.toLowerCase());
    return cand;
  }

  function exportXlsx(sheetsInput) {
    const rawList = Array.isArray(sheetsInput) ? sheetsInput : [sheetsInput];
    const usedNames = new Set();
    const sheets = rawList
      .filter((s) => s && Array.isArray(s.columns) && s.columns.length)
      .map((s, idx) => ({
        name: sanitizeSheetName(s.name || `Sheet${idx + 1}`, usedNames),
        columns: s.columns.map((c) => String(c ?? "")),
        rows: Array.isArray(s.rows) ? s.rows : [],
        freezeHeader: s.freezeHeader !== false,
      }));
    if (!sheets.length) throw new Error("导出 Excel 需要至少一个包含表头的工作表。");

    const numStrict = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const isExcelNum = (v) => {
      if (typeof v === "number") return Number.isFinite(v);
      const s = String(v ?? "").trim();
      if (!s || /^0\d+$/.test(s)) return false; // Preserve leading-zero stock codes like 000001 as text!
      return numStrict.test(s) && Number.isFinite(Number(s)) && s.length <= 15;
    };

    // Style index resolver matching xl/styles.xml cellXfs (0..16):
    // 0: text, 1: Pine-green header, 2: default number,
    // 3..5: Formula/Black (currency, percent, integer),
    // 6..9: IB Blue Input (currency, percent, integer, text),
    // 10..13: Total bold top-thin/bottom-double (currency, percent, integer, text),
    // 14: Subhead bold pine-green on soft sage,
    // 15..16: Multiple 0.00"x" (formula, total)
    const resolveCellStyle = (style, fmt, hasFormula, isNumVal) => {
      const st = String(style || "").trim().toLowerCase();
      const fm = String(fmt || "").trim().toLowerCase();
      if (st === "header") return 1;
      if (st === "subhead" || st === "section") return 14;
      if (st === "total") {
        if (fm === "percent" || fm === "pct") return 11;
        if (fm === "integer" || fm === "int") return 12;
        if (fm === "multiple" || fm === "mult") return 16;
        if (fm === "text" || (!hasFormula && !isNumVal)) return 13;
        return 10;
      }
      if (st === "input") {
        if (fm === "percent" || fm === "pct") return 7;
        if (fm === "integer" || fm === "int") return 8;
        if (fm === "text" || (!hasFormula && !isNumVal)) return 9;
        return 6;
      }
      if (fm === "percent" || fm === "pct") return 4;
      if (fm === "integer" || fm === "int") return 5;
      if (fm === "multiple" || fm === "mult") return 15;
      if (fm === "currency" || fm === "accounting") return 3;
      if (fm === "text") return 0;
      if (hasFormula || st === "formula") return 3;
      return isNumVal ? 2 : 0;
    };

    const estDisplayWidth = (txt) =>
      Math.min(44, [...String(txt ?? "").slice(0, 40)].reduce((w, ch) => w + (/[\u3000-\uffff]/.test(ch) ? 2 : 1), 0) + 3);

    const entries = [];
    const sheetOverrides = [];
    const wbSheets = [];
    const wbRels = [];

    sheets.forEach((sh, si) => {
      const id = si + 1;
      const widths = sh.columns.map((c) => Math.min(42, Math.max(12, [...c].reduce((w, ch) => w + (/[\u3000-\uffff]/.test(ch) ? 2 : 1), 0) + 4)));
      const rowXml = [];

      // Header row (row 1)
      const headCells = sh.columns
        .map((c, ci) => `<c r="${colToLetters(ci)}1" t="inlineStr" s="1"><is><t xml:space="preserve">${xmlEsc(c)}</t></is></c>`)
        .join("");
      rowXml.push(`<row r="1" ht="22" customHeight="1">${headCells}</row>`);

      // Data rows
      sh.rows.forEach((row, ri) => {
        const rNum = ri + 2;
        const cells = sh.columns
          .map((col, ci) => {
            const raw = Array.isArray(row) ? row[ci] : row?.[col];
            if (raw == null || raw === "") return "";
            const ref = colToLetters(ci) + rNum;

            // 1. Rich IB cell object: { f?, v?, fmt?, style? }
            if (typeof raw === "object" && !Array.isArray(raw)) {
              const rawF = typeof raw.f === "string" ? raw.f.trim() : "";
              const formula = rawF.startsWith("=") ? rawF.slice(1).trim() : rawF;
              const hasF = Boolean(formula);
              const val = raw.v;
              const hasVal = val !== undefined && val !== null && val !== "";
              const isNumV = hasVal && String(raw.fmt || "").toLowerCase() !== "text" && isExcelNum(val);
              const sIdx = resolveCellStyle(raw.style, raw.fmt, hasF, isNumV);
              if (ri < 120) {
                const probe = hasVal ? (isNumV ? Number(val).toFixed(2) : String(val)) : (hasF ? "=" + formula : "");
                const w = estDisplayWidth(probe);
                if (w > widths[ci]) widths[ci] = w;
              }
              if (hasF) {
                if (hasVal) {
                  if (isNumV) {
                    return `<c r="${ref}" s="${sIdx}"><f>${xmlEsc(formula)}</f><v>${Number(val)}</v></c>`;
                  }
                  return `<c r="${ref}" t="str" s="${sIdx}"><f>${xmlEsc(formula)}</f><v>${xmlEsc(val)}</v></c>`;
                }
                return `<c r="${ref}" s="${sIdx}"><f>${xmlEsc(formula)}</f></c>`;
              }
              if (!hasVal) {
                const st = String(raw.style || "").toLowerCase();
                return (st === "subhead" || st === "section" || st === "total" || st === "header") ? `<c r="${ref}" s="${sIdx}"/>` : "";
              }
              if (isNumV) {
                return `<c r="${ref}" t="n" s="${sIdx}"><v>${Number(val)}</v></c>`;
              }
              return `<c r="${ref}" t="inlineStr" s="${sIdx}"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
            }

            // 2. Formula string starting with "="
            const s = String(raw);
            if (typeof raw === "string" && s.trim().startsWith("=") && s.trim().length > 1) {
              const formula = s.trim().slice(1).trim();
              if (ri < 120) {
                const w = Math.min(20, Math.max(12, estDisplayWidth(formula)));
                if (w > widths[ci]) widths[ci] = w;
              }
              return `<c r="${ref}" s="3"><f>${xmlEsc(formula)}</f></c>`;
            }

            // 3. Plain number or plain text (100% backward compatible)
            if (ri < 120) {
              const w = estDisplayWidth(s);
              if (w > widths[ci]) widths[ci] = w;
            }
            if (isExcelNum(raw)) {
              return `<c r="${ref}" t="n" s="2"><v>${Number(raw)}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(s)}</t></is></c>`;
          })
          .filter(Boolean)
          .join("");
        rowXml.push(`<row r="${rNum}">${cells}</row>`);
      });

      const sheetViewsXml = sh.freezeHeader
        ? `<sheetViews><sheetView tabSelected="${si === 0 ? 1 : 0}" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
        : `<sheetViews><sheetView tabSelected="${si === 0 ? 1 : 0}" workbookViewId="0"/></sheetViews>`;
      const colsXml = `<cols>${widths.map((w, ci) => `<col min="${ci + 1}" max="${ci + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`;
      const sheetXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        sheetViewsXml +
        colsXml +
        "<sheetData>" +
        rowXml.join("") +
        "</sheetData></worksheet>";

      entries.push({ name: `xl/worksheets/sheet${id}.xml`, data: sheetXml });
      sheetOverrides.push(`<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      wbSheets.push(`<sheet name="${xmlEsc(sh.name)}" sheetId="${id}" r:id="rId${id}"/>`);
      wbRels.push(`<Relationship Id="rId${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${id}.xml"/>`);
    });

    const stylesId = sheets.length + 1;
    wbRels.push(`<Relationship Id="rId${stylesId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);

    const contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheetOverrides.join("") +
      "</Types>";

    const rootRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>";

    const workbookXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      `<sheets>${wbSheets.join("")}</sheets>` +
      '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';

    const workbookRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      wbRels.join("") +
      "</Relationships>";

    const stylesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="4">' +
      '<numFmt numFmtId="164" formatCode="#,##0.00"/>' +
      '<numFmt numFmtId="165" formatCode="0.00%"/>' +
      '<numFmt numFmtId="166" formatCode="#,##0"/>' +
      '<numFmt numFmtId="167" formatCode="0.00&quot;x&quot;"/>' +
      "</numFmts>" +
      '<fonts count="5">' +
      '<font><sz val="10.5"/><color rgb="FF111111"/><name val="Microsoft YaHei"/></font>' +
      '<font><b/><sz val="10.5"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font>' +
      '<font><sz val="10.5"/><color rgb="FF0033CC"/><name val="Microsoft YaHei"/></font>' +
      '<font><b/><sz val="10.5"/><color rgb="FF111111"/><name val="Microsoft YaHei"/></font>' +
      '<font><b/><sz val="10.5"/><color rgb="FF1B4332"/><name val="Microsoft YaHei"/></font>' +
      "</fonts>" +
      '<fills count="5">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF1B4332"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFEBF1EC"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFF7F9F6"/></patternFill></fill>' +
      "</fills>" +
      '<borders count="4">' +
      "<border><left/><right/><top/><bottom/><diagonal/></border>" +
      '<border><left/><right/><top/><bottom style="medium"><color rgb="FF1B4332"/></bottom><diagonal/></border>' +
      '<border><left/><right/><top style="thin"><color rgb="FF1B4332"/></top><bottom style="double"><color rgb="FF1B4332"/></bottom><diagonal/></border>' +
      '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD0D8D0"/></bottom><diagonal/></border>' +
      "</borders>" +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="17">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="165" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="166" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
      '<xf numFmtId="164" fontId="3" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="165" fontId="3" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="166" fontId="3" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
      '<xf numFmtId="0" fontId="4" fillId="3" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
      '<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      '<xf numFmtId="167" fontId="3" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
      "</cellXfs>" +
      "</styleSheet>";

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rootRels },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", data: workbookRels },
      { name: "xl/styles.xml", data: stylesXml },
      ...entries,
    ]);
  }

  /* ==================== 3B. LIVE FORMULA-LINKED IB MODEL WORKBOOK BUILDER ==================== */
  function buildModelSheets(kindArg, resultArg) {
    const res = resultArg && typeof resultArg === "object" ? resultArg : (kindArg && typeof kindArg === "object" ? kindArg : null);
    const rawKind = String(typeof kindArg === "string" ? kindArg : (res?.kind || "")).trim().toLowerCase();
    if (!res) throw new Error("buildModelSheets 需要有效的金融模型输出对象。");

    const num = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
    const inp = (v, fmt = "currency") => ({ v: num(v), fmt, style: "input" });
    const fml = (f, v, fmt = "currency", style = "formula") => ({ f, ...(v != null && Number.isFinite(Number(v)) ? { v: Number(v) } : {}), fmt, style });
    const tot = (f, v, fmt = "currency") => fml(f, v, fmt, "total");
    const lblTot = (text) => ({ v: text, fmt: "text", style: "total" });
    const subRow = (text, nCols) => [{ v: text, fmt: "text", style: "subhead" }, ...Array(Math.max(0, nCols - 1)).fill({ v: "", style: "subhead" })];

    // 1. Linked Three-Statement Model (Income Statement + Balance Sheet + Cross-Sheet Cash Flow)
    if (["threestatement", "three_statement", "3statement", "fsm"].includes(rawKind)) {
      const yrs = Array.isArray(res.years) ? res.years : [];
      if (!yrs.length) throw new Error("buildModelSheets(threeStatement) 需要非空 years 数组。");
      const cols = ["Line Item / 科目", ...yrs.map((y, i) => `Y${y.year ?? i + 1}`)];
      const colOf = (i) => colToLetters(i + 1);

      // Sheet 1: Income_Statement (exact row indices: R2=Rev, R3=COGS, R4=GP, R5=GM%, R6=OpEx, R7=EBITDA, R8=EBITDAM%, R9=DA, R10=EBIT, R11=EBITM%, R12=NetInt, R13=EBT, R14=Tax, R15=NI, R16=NM%)
      const isRows = [
        ["Revenue (营业收入)", ...yrs.map((y) => inp(y.incomeStatement?.revenue))],
        ["Cost of Goods Sold (营业成本)", ...yrs.map((y) => inp(y.incomeStatement?.cogs))],
        [lblTot("Gross Profit (毛利润)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}2-${c}3`, y.incomeStatement?.grossProfit); })],
        ["Gross Margin % (毛利率)", ...yrs.map((y, i) => { const c = colOf(i); const rev = num(y.incomeStatement?.revenue, 1); return fml(`IF(${c}2<>0,${c}4/${c}2,0)`, num(y.incomeStatement?.grossProfit) / rev, "percent"); })],
        ["Operating Expenses (SG&A + R&D)", ...yrs.map((y) => inp(y.incomeStatement?.opex))],
        [lblTot("EBITDA"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}4-${c}6`, y.incomeStatement?.ebitda); })],
        ["EBITDA Margin %", ...yrs.map((y, i) => { const c = colOf(i); const rev = num(y.incomeStatement?.revenue, 1); return fml(`IF(${c}2<>0,${c}7/${c}2,0)`, num(y.incomeStatement?.ebitda) / rev, "percent"); })],
        ["D&A (折旧与摊销)", ...yrs.map((y) => inp(y.incomeStatement?.da))],
        [lblTot("EBIT (息税前利润)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}7-${c}9`, y.incomeStatement?.ebit); })],
        ["EBIT Margin %", ...yrs.map((y, i) => { const c = colOf(i); const rev = num(y.incomeStatement?.revenue, 1); return fml(`IF(${c}2<>0,${c}10/${c}2,0)`, num(y.incomeStatement?.ebit) / rev, "percent"); })],
        ["Net Interest Expense (净利息支出)", ...yrs.map((y) => inp(num(y.incomeStatement?.interestExpense) - num(y.incomeStatement?.interestIncome)))],
        ["EBT (税前利润)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`${c}10-${c}12`, y.incomeStatement?.ebt); })],
        ["Income Tax (所得税)", ...yrs.map((y) => inp(y.incomeStatement?.tax))],
        [lblTot("Net Income (净利润)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}13-${c}14`, y.incomeStatement?.netIncome); })],
        ["Net Margin % (净利率)", ...yrs.map((y, i) => { const c = colOf(i); const rev = num(y.incomeStatement?.revenue, 1); return fml(`IF(${c}2<>0,${c}15/${c}2,0)`, num(y.incomeStatement?.netIncome) / rev, "percent"); })],
      ];

      // Sheet 2: Balance_Sheet (R2=Subhead, R3..R7 Assets, R8=TotalAssets, R9=Subhead, R10..R13 Liab, R14=TotalLiab, R15=Equity, R16=L+E, R17=BalanceCheck)
      const bsRows = [
        subRow("Assets (资产)", cols.length),
        ["Cash & Equivalents (现金)", ...yrs.map((y) => inp(y.balanceSheet?.cash))],
        ["Accounts Receivable (应收账款)", ...yrs.map((y) => inp(y.balanceSheet?.receivables))],
        ["Inventory (存货)", ...yrs.map((y) => inp(y.balanceSheet?.inventory))],
        ["Net PP&E (固定资产净值)", ...yrs.map((y) => inp(y.balanceSheet?.ppe))],
        ["Other Assets (其他资产)", ...yrs.map((y) => inp(y.balanceSheet?.otherAssets))],
        [lblTot("Total Assets (总资产)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`SUM(${c}3:${c}7)`, y.balanceSheet?.totalAssets); })],
        subRow("Liabilities & Equity (负债与权益)", cols.length),
        ["Accounts Payable (应付账款)", ...yrs.map((y) => inp(y.balanceSheet?.payables))],
        ["Term Debt (长期/定期债务)", ...yrs.map((y) => inp(y.balanceSheet?.termDebt))],
        ["Revolver (循环信贷额度)", ...yrs.map((y) => inp(y.balanceSheet?.revolver))],
        ["Other Liabilities (其他负债)", ...yrs.map((y) => inp(y.balanceSheet?.otherLiabilities))],
        ["Total Liabilities (总负债)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`SUM(${c}10:${c}13)`, y.balanceSheet?.totalLiabilities); })],
        ["Shareholders' Equity (所有者权益)", ...yrs.map((y) => inp(y.balanceSheet?.equity))],
        [lblTot("Total Liabilities & Equity (负债及权益总计)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}14+${c}15`, y.balanceSheet?.liabPlusEquity); })],
        ["Balance Check (Assets - L&E)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`${c}8-${c}16`, y.balanceCheck?.gap ?? 0); })],
      ];

      // Sheet 3: Cash_Flow (live cross-sheet links to Income_Statement!B15 and B9!)
      // R2=NI(=IS!15), R3=DA(=IS!9), R4=DeltaNWC, R5=OCF, R6=CapEx, R7=FCF, R8=Dividends, R9=DebtRepay, R10=RevolverChg, R11=CFF, R12=NetCashChg, R13=BegCash, R14=EndCash
      const cfRows = [
        ["Net Income (from Income Statement)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`Income_Statement!${c}15`, y.cashFlowStatement?.netIncome); })],
        ["(+) D&A (from Income Statement)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`Income_Statement!${c}9`, y.cashFlowStatement?.da); })],
        ["(-) Change in NWC (ΔNWC)", ...yrs.map((y) => inp(y.cashFlowStatement?.deltaNwc))],
        [lblTot("Operating Cash Flow (OCF)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}2+${c}3-${c}4`, y.cashFlowStatement?.ocf); })],
        ["(-) Capital Expenditures (CapEx)", ...yrs.map((y) => inp(y.cashFlowStatement?.capex))],
        [lblTot("Free Cash Flow (FCF = OCF - CapEx)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}5-${c}6`, y.cashFlowStatement?.fcf); })],
        ["(-) Dividends Paid (股利支付)", ...yrs.map((y) => inp(y.cashFlowStatement?.dividends))],
        ["(-) Term Debt Repayment (债务偿还)", ...yrs.map((y) => inp(y.cashFlowStatement?.termDebtRepayment))],
        ["(+/-) Revolver Draw / Sweep (循环信贷变动)", ...yrs.map((y) => inp(y.cashFlowStatement?.revolverChange))],
        ["Financing Cash Flow (CFF)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`-${c}8-${c}9+${c}10`, y.cashFlowStatement?.cff); })],
        ["Net Change in Cash (现金净变动)", ...yrs.map((y, i) => { const c = colOf(i); return fml(`${c}5-${c}6+${c}11`, y.cashFlowStatement?.netCashChange); })],
        ["Beginning Cash (期初现金)", ...yrs.map((y, i) => (i === 0 ? inp(y.cashFlowStatement?.beginningCash) : fml(`${colOf(i - 1)}14`, y.cashFlowStatement?.beginningCash)))],
        [lblTot("Ending Cash (期末现金)"), ...yrs.map((y, i) => { const c = colOf(i); return tot(`${c}13+${c}12`, y.cashFlowStatement?.endingCash); })],
      ];

      return [
        { name: "Income_Statement", columns: cols, rows: isRows },
        { name: "Balance_Sheet", columns: cols, rows: bsRows },
        { name: "Cash_Flow", columns: cols, rows: cfRows },
      ];
    }

    // 2. DCF Valuation Model (Live Discounting + Gordon TV + Equity Bridge + Optional Sensitivity Sheet)
    if (rawKind === "dcf") {
      const yearly = Array.isArray(res.yearly) ? res.yearly : [];
      if (!yearly.length) throw new Error("buildModelSheets(dcf) 需要非空 yearly 数组。");
      const r = num(res.rate, 0.09);
      const g = num(res.terminalGrowth, 0.025);
      const nd = num(res.netDebt, 0);
      const shares = num(res.shares, 0);
      const midYear = Boolean(res.midYear);
      const nYrs = yearly.length;

      // Sheet 1: DCF_Valuation
      // R2: WACC (B2), R3: Terminal g (B3), R4: Net Debt (B4), R5: Shares (B5)
      // R6: Subhead Cash Flows, R7: Subhead cols [Year, UFCF, Discount Factor, PV of UFCF]
      // R8 .. R(7+nYrs): yearly rows
      const cols = ["Metric / Year", "Value / Cash Flow", "Discount Factor", "Present Value"];
      const rows = [
        ["WACC (折现率)", inp(r, "percent"), "", ""],
        ["Terminal Growth Rate (永续增长率 g)", inp(g, "percent"), "", ""],
        ["Net Debt (净债务)", inp(nd, "currency"), "", ""],
        ["Diluted Shares (稀释总股本)", inp(shares || 1, "number"), "", ""],
        subRow("Explicit Free Cash Flow Forecast (显性期自由现金流)", 4),
        [{ v: "Period (年)", style: "subhead" }, { v: "UFCF", style: "subhead" }, { v: "Discount Factor", style: "subhead" }, { v: "PV of UFCF", style: "subhead" }],
      ];
      const firstCfRow = 8;
      yearly.forEach((yr, idx) => {
        const rowN = firstCfRow + idx;
        const periodNum = num(yr.year, idx + 1);
        const cfVal = num(yr.cf ?? yr.cashflow ?? yr.ufcf);
        const expStr = midYear ? `(A${rowN}-0.5)` : `A${rowN}`;
        const dfVal = 1 / Math.pow(1 + r, midYear ? periodNum - 0.5 : periodNum);
        const pvVal = num(yr.pv, cfVal * dfVal);
        rows.push([
          inp(periodNum, "integer"),
          inp(cfVal, "currency"),
          fml(`1/((1+$B$2)^${expStr})`, dfVal, "number"),
          fml(`B${rowN}*C${rowN}`, pvVal, "currency"),
        ]);
      });
      const lastCfRow = firstCfRow + nYrs - 1;
      const pvCfRow = lastCfRow + 2;
      const tvRow = pvCfRow + 1;
      const pvTvRow = tvRow + 1;
      const evRow = pvTvRow + 1;
      const eqRow = evRow + 2;
      const ppsRow = eqRow + 1;

      rows.push(subRow("Valuation Bridge (估值桥)", 4));
      rows.push(["PV of Explicit Cash Flows (显性期现值)", tot(`SUM(D${firstCfRow}:D${lastCfRow})`, res.pvCashflows), "", ""]);
      rows.push(["Terminal Value (永续终值 TV)", fml(`B${lastCfRow}*(1+$B$3)/($B$2-$B$3)`, res.terminalValue), "", ""]);
      rows.push(["PV of Terminal Value (终值现值)", fml(`B${tvRow}/((1+$B$2)^A${lastCfRow})`, res.pvTerminalValue), "", ""]);
      rows.push([lblTot("Enterprise Value (企业价值 EV)"), tot(`B${pvCfRow}+B${pvTvRow}`, res.enterpriseValue), "", ""]);
      rows.push(["Less: Net Debt (减：净债务)", fml("-$B$4", -nd), "", ""]);
      rows.push([lblTot("Equity Value (股权价值)"), tot(`B${evRow}+B${evRow + 1}`, res.equityValue ?? (num(res.enterpriseValue) - nd)), "", ""]);
      if (shares > 0) {
        rows.push([lblTot("Implied Share Price (每股内在价值)"), tot(`B${eqRow}/$B$5`, res.pricePerShare ?? ((num(res.enterpriseValue) - nd) / shares)), "", ""]);
      }

      const outSheets = [{ name: "DCF_Valuation", columns: cols, rows }];
      if (Array.isArray(res.sensitivity) && res.sensitivity.length) {
        const gKeys = Object.keys(res.sensitivity[0]).filter((k) => k !== "rate" && k !== "ratePct");
        if (gKeys.length) {
          outSheets.push({
            name: "Sensitivity",
            columns: ["WACC \\ Terminal g", ...gKeys],
            rows: res.sensitivity.map((sr) => [
              sr.ratePct != null ? `${sr.ratePct}%` : String(sr.rate ?? ""),
              ...gKeys.map((gk) => (Number.isFinite(Number(sr[gk])) ? { v: Number(sr[gk]), fmt: "currency", style: "formula" } : String(sr[gk] ?? "N/A"))),
            ]),
          });
        }
      }
      return outSheets;
    }

    // 3. Capital Budgeting Model (Live Discounting, NPV, IRR, MIRR, PI, EAA)
    if (["capitalbudgeting", "capital_budgeting", "npv", "irr", "mirr", "eaa"].includes(rawKind)) {
      const sched = Array.isArray(res.schedule) ? res.schedule : [];
      if (!sched.length) throw new Error("buildModelSheets(capitalBudgeting) 需要非空 schedule 数组。");
      const r = num(res.discountRatePct, 10) / 100;
      const rFin = num(res.financeRatePct, res.discountRatePct ?? 10) / 100;
      const rReinv = num(res.reinvestRatePct, res.discountRatePct ?? 10) / 100;

      const cols = ["Period (t)", "Cash Flow (CF)", "Discount Factor", "Present Value (PV)", "Cumulative CF", "Cumulative PV"];
      // R2=DiscountRate(B2), R3=FinanceRate(B3), R4=ReinvestRate(B4), R5=Subhead, R6=ColSubhead, R7..=Schedule
      const rows = [
        ["Discount Rate (折现率 WACC)", inp(r, "percent"), "", "", "", ""],
        ["Finance Rate (融资利率)", inp(rFin, "percent"), "", "", "", ""],
        ["Reinvest Rate (再投资利率)", inp(rReinv, "percent"), "", "", "", ""],
        subRow(`Cash Flow Schedule — ${res.name || "Project"}`, 6),
        [{ v: "Year t", style: "subhead" }, { v: "Cash Flow", style: "subhead" }, { v: "DF", style: "subhead" }, { v: "PV", style: "subhead" }, { v: "Cum CF", style: "subhead" }, { v: "Cum PV", style: "subhead" }],
      ];
      const firstRow = 7;
      sched.forEach((sc, idx) => {
        const rn = firstRow + idx;
        const tVal = num(sc.year ?? sc.t, idx);
        const cfVal = num(sc.cashflow ?? sc.cf);
        const dfVal = 1 / Math.pow(1 + r, tVal);
        const pvVal = num(sc.pv, cfVal * dfVal);
        rows.push([
          inp(tVal, "integer"),
          inp(cfVal, "currency"),
          fml(`1/((1+$B$2)^A${rn})`, dfVal, "number"),
          fml(`B${rn}*C${rn}`, pvVal, "currency"),
          fml(idx === 0 ? `B${rn}` : `E${rn - 1}+B${rn}`, sc.cumCashflow ?? sc.cumCf, "currency"),
          fml(idx === 0 ? `D${rn}` : `F${rn - 1}+D${rn}`, sc.cumPv, "currency"),
        ]);
      });
      const lastRow = firstRow + sched.length - 1;
      const life = Math.max(1, num(res.lifeYears, sched.length - 1));
      const npvRow = lastRow + 3;

      rows.push(subRow("Decision Metrics (资本预算核心指标)", 6));
      rows.push(["Total Undiscounted Cash Flow", fml(`SUM(B${firstRow}:B${lastRow})`, sched.reduce((s, x) => s + num(x.cashflow ?? x.cf), 0)), "", "", "", ""]);
      rows.push([lblTot("Net Present Value (NPV)"), tot(`SUM(D${firstRow}:D${lastRow})`, res.npv), "", "", "", ""]);
      rows.push(["Internal Rate of Return (IRR)", fml(`IRR(B${firstRow}:B${lastRow})`, res.irr, "percent"), "", "", "", ""]);
      rows.push(["Modified IRR (MIRR)", fml(`MIRR(B${firstRow}:B${lastRow},$B$3,$B$4)`, res.mirr, "percent"), "", "", "", ""]);
      rows.push(["Profitability Index (PI)", fml(`IF(B${firstRow}<0,1+B${npvRow}/ABS(B${firstRow}),0)`, res.pi, "number"), "", "", "", ""]);
      rows.push(["Equivalent Annual Annuity (EAA)", fml(`PMT($B$2,${life},-B${npvRow})`, res.eaa, "currency"), "", "", "", ""]);

      const outSheets = [{ name: "Capital_Budgeting", columns: cols, rows }];
      if (res.comparison && typeof res.comparison === "object") {
        const cmp = res.comparison;
        outSheets.push({
          name: "Comparison",
          columns: ["Metric", "Value"],
          rows: [
            ["NPV Winner", String(cmp.npvWinner || "")],
            ["IRR Winner", String(cmp.irrWinner || "")],
            ["MIRR Winner", String(cmp.mirrWinner || "")],
            ["EAA Winner", String(cmp.eaaWinner || "")],
            ["Crossover Rate", cmp.crossoverRate != null ? { v: Number(cmp.crossoverRate), fmt: "percent", style: "formula" } : "N/A"],
            ["Recommendation", String(cmp.recommendation || "")],
          ],
        });
      }
      return outSheets;
    }

    // 4. LBO Leveraged Buyout Model (Sources & Uses + Multi-Year Cash Sweep Debt Waterfall + Exit MOIC/IRR)
    if (rawKind === "lbo") {
      const sched = Array.isArray(res.schedule) ? res.schedule : [];
      const years = Math.max(1, num(res.years, sched.length || 5));
      const entryEv = num(res.entryEv);
      const entryDebt = num(res.entryDebt);
      const entryEq = num(res.entryEquity, Math.max(0, entryEv - entryDebt));
      const fees = Math.max(0, entryEq + entryDebt - entryEv);
      const exitEv = num(res.exitEv);
      const endDebt = num(res.endingDebt);
      const endCash = num(res.endingCash);
      const exitNetDebt = num(res.exitNetDebt, endDebt - endCash);
      const exitEq = num(res.exitEquity, exitEv - exitNetDebt);
      const moic = num(res.moic ?? res.mom, entryEq > 0 ? exitEq / entryEq : 0);
      const irr = num(res.irr, entryEq > 0 && exitEq > 0 ? Math.pow(exitEq / entryEq, 1 / years) - 1 : 0);
      const hasSched = sched.length > 0;
      const lastWRow = sched.length + 1;

      // Sheet 1: Sources_Uses_Returns
      // R2=EntryEV(B2), R3=Fees(B3), R4=TotalUses(B4=B2+B3), R5=EntryDebt(B5), R6=EntryEquity(B6=B4-B5)
      // R7=Subhead, R8=Years(B8), R9=ExitEV(B9), R10=EndDebt(B10), R11=EndCash(B11), R12=ExitNetDebt(B12=B10-B11), R13=ExitEq(B13=B9-B12), R14=MOIC, R15=IRR
      const suRows = [
        ["Entry Enterprise Value (入场企业价值)", inp(entryEv), "Entry Multiple × Entry EBITDA"],
        ["Transaction & Financing Fees (交易费用)", inp(fees), "Upfront deal / financing fees"],
        [lblTot("Total Uses (资金用途合计)"), tot("B2+B3", entryEv + fees), "Entry EV + Fees"],
        ["Entry Debt (并购贷款/债务融资)", inp(entryDebt), "Initial leverage tranche"],
        [lblTot("Sponsor Equity (私募基金初始股权)"), tot("B4-B5", entryEq), "Total Uses - Entry Debt"],
        subRow("Exit Valuation & Sponsor Returns (退出估值与回报)", 3),
        ["Holding Period (持有期/年)", inp(years, "integer"), "Investment horizon"],
        ["Exit Enterprise Value (退出企业价值)", inp(exitEv), "Exit Multiple × Exit EBITDA"],
        ["Ending Debt (退出时剩余债务)", hasSched ? fml(`Debt_Waterfall!I${lastWRow}`, endDebt) : inp(endDebt), hasSched ? "Linked to Debt_Waterfall" : "Ending debt"],
        ["Ending Cash (退出时账面现金)", hasSched ? fml(`Debt_Waterfall!J${lastWRow}`, endCash) : inp(endCash), hasSched ? "Linked to Debt_Waterfall" : "Ending cash"],
        ["Exit Net Debt (退出净债务)", fml("B10-B11", exitNetDebt), "Ending Debt - Ending Cash"],
        [lblTot("Exit Equity Value (退出股权价值)"), tot("B9-B12", exitEq), "Exit EV - Exit Net Debt"],
        [lblTot("Sponsor MOIC (投资回报倍数)"), tot("IF(B6>0,B13/B6,0)", moic, "multiple"), "Exit Equity / Sponsor Equity"],
        [lblTot("Sponsor IRR (内部收益率)"), tot("IF(AND(B6>0,B13>0,B8>0),(B13/B6)^(1/B8)-1,0)", irr, "percent"), "(Exit Equity / Entry Equity)^(1/N) - 1"],
      ];

      const outSheets = [{ name: "Sources_Uses_Returns", columns: ["Line Item / 科目", "Amount / Value", "Notes"], rows: suRows }];
      if (hasSched) {
        const wfCols = ["Year", "EBITDA", "Interest", "Taxes", "CapEx", "Delta NWC", "Levered FCF", "Debt Paydown", "Ending Debt", "Ending Cash"];
        const wfRows = sched.map((sc, idx) => {
          const r = idx + 2;
          const prevDebtRef = idx === 0 ? "Sources_Uses_Returns!$B$5" : `I${r - 1}`;
          const prevCashRef = idx === 0 ? "0" : `J${r - 1}`;
          const ebitda = num(sc.ebitda);
          const interest = num(sc.interest);
          const tax = num(sc.tax);
          const capex = num(sc.capex);
          const dNwc = num(sc.deltaNwc);
          const fcf = num(sc.leveredFcf, ebitda - interest - tax - capex - dNwc);
          const paydown = num(sc.debtPaydown);
          const eDebt = num(sc.endDebt);
          const eCash = num(sc.endCash);
          return [
            inp(num(sc.year, idx + 1), "integer"),
            inp(ebitda),
            inp(interest),
            inp(tax),
            inp(capex),
            inp(dNwc),
            fml(`B${r}-C${r}-D${r}-E${r}-F${r}`, fcf),
            fml(`MAX(0,MIN(G${r},${prevDebtRef}))`, paydown),
            fml(`MAX(0,${prevDebtRef}-H${r})`, eDebt),
            fml(`${prevCashRef}+MAX(0,G${r}-H${r})`, eCash),
          ];
        });
        const lRow = sched.length + 1;
        wfRows.push([
          lblTot("Total / Ending"),
          tot(`SUM(B2:B${lRow})`, sched.reduce((s, x) => s + num(x.ebitda), 0)),
          tot(`SUM(C2:C${lRow})`, sched.reduce((s, x) => s + num(x.interest), 0)),
          tot(`SUM(D2:D${lRow})`, sched.reduce((s, x) => s + num(x.tax), 0)),
          tot(`SUM(E2:E${lRow})`, sched.reduce((s, x) => s + num(x.capex), 0)),
          tot(`SUM(F2:F${lRow})`, sched.reduce((s, x) => s + num(x.deltaNwc), 0)),
          tot(`SUM(G2:G${lRow})`, sched.reduce((s, x) => s + num(x.leveredFcf), 0)),
          tot(`SUM(H2:H${lRow})`, sched.reduce((s, x) => s + num(x.debtPaydown), 0)),
          tot(`I${lRow}`, endDebt),
          tot(`J${lRow}`, endCash),
        ]);
        outSheets.push({ name: "Debt_Waterfall", columns: wfCols, rows: wfRows });
      }
      return outSheets;
    }

    // 5. M&A Merger Model (Deal Assumptions & Pro Forma EPS + PPA/Goodwill & Synergy Phase-In Schedule)
    if (["ma", "merger", "accretion"].includes(rawKind)) {
      const offer = num(res.offerValue);
      const cashAmt = num(res.funding?.cashAmount);
      const debtAmt = num(res.funding?.debtAmount);
      const stockAmt = num(res.funding?.stockAmount, Math.max(0, offer - cashAmt - debtAmt));
      const newShares = num(res.funding?.newSharesIssued);
      const acqEps = num(res.acquirerStandaloneEps);
      const finCost = num(res.financingCost?.totalAfterTaxCashDebtCost);
      const synPre = num(res.assumedPreTaxSynergy);
      const pfNi = num(res.proFormaNetIncome);
      const pfShares = num(res.proFormaShares, 1);
      const pfEps = num(res.proFormaEps, pfShares > 0 ? pfNi / pfShares : 0);
      const epsDiff = num(res.epsChange, pfEps - acqEps);
      const epsPct = acqEps !== 0 ? (pfEps - acqEps) / acqEps : num(res.epsChangePct) / 100;

      // Sheet 1: Deal_Assumptions_EPS
      // R2=Offer(B2), R3=Cash(B3), R4=Debt(B4), R5=Stock(B5=B2-B3-B4), R6=NewShares(B6),
      // R7=Subhead, R8=AcqEPS(B8), R9=FinCost(B9), R10=PreTaxSyn(B10), R11=PFNI(B11), R12=PFShares(B12), R13=PFEPS(=B11/B12), R14=EPSDiff(=B13-B8), R15=EPSPct(=(B13-B8)/B8)
      const dealRows = [
        ["Total Offer Value (交易总对价)", inp(offer), "Purchase price / total consideration"],
        ["Cash Consideration (现金支付)", inp(cashAmt), "Funded from balance sheet cash"],
        ["New Debt Issued (新增并购债务)", inp(debtAmt), "Debt financing tranche"],
        ["Stock Consideration (换股支付)", fml("B2-B3-B4", stockAmt), "Total Offer - Cash - Debt"],
        ["New Acquirer Shares Issued (新发行股数)", inp(newShares, "number"), "Stock Consideration / Acquirer Share Price"],
        subRow("Pro Forma EPS Accretion / (Dilution) (备考每股收益增厚/摊薄)", 3),
        ["Acquirer Standalone EPS (收购方独立 EPS)", inp(acqEps), "Pre-deal standalone EPS"],
        ["After-Tax Cash & Debt Financing Cost (税后融资成本)", inp(finCost), "Foregone cash interest + debt interest (after-tax)"],
        ["Assumed Pre-Tax Synergies (假设税前协同)", inp(synPre), "Run-rate pre-tax synergies"],
        ["Pro Forma Net Income (备考净利润)", inp(pfNi), "Acq NI + Target NI + After-Tax Syn - Financing Cost - PPA Amort"],
        ["Pro Forma Diluted Shares (备考总股本)", inp(pfShares, "number"), "Acquirer Shares + New Shares Issued"],
        [lblTot("Pro Forma EPS (备考每股收益)"), tot("IF(B12>0,B11/B12,0)", pfEps), "Pro Forma NI / Pro Forma Shares"],
        ["EPS Accretion / (Dilution) ($)", fml("B13-B8", epsDiff), "Pro Forma EPS - Standalone EPS"],
        [lblTot("EPS Accretion / (Dilution) (%)"), tot("IF(B8<>0,(B13-B8)/B8,0)", epsPct, "percent"), String(res.verdict || "")],
      ];
      const outSheets = [{ name: "Deal_Assumptions_EPS", columns: ["Line Item / 科目", "Value", "Notes"], rows: dealRows }];

      // Sheet 2: PPA_Goodwill_Schedule (if PPA or Multi-Year Synergy Phase-In present)
      const ppa = res.ppa && typeof res.ppa === "object" ? res.ppa : null;
      const mySched = Array.isArray(res.multiYearSchedule) ? res.multiYearSchedule : [];
      if (ppa || mySched.length) {
        const ppaRows = [];
        if (ppa) {
          const bookEq = num(ppa.targetBookEquity);
          const excess = num(ppa.excessPurchasePrice, offer - bookEq);
          const writeUps = num(ppa.identifiableWriteUps, num(ppa.intangibleWriteUp) + num(ppa.ppeWriteUp));
          const taxR = num(ppa.deferredTaxRate, writeUps > 0 ? num(ppa.deferredTaxLiability) / writeUps : 0.25);
          const dtl = num(ppa.deferredTaxLiability, writeUps * taxR);
          const gw = num(ppa.goodwill, excess - writeUps + dtl);
          // R2=Offer(=Deal!B2), R3=BookEq, R4=Excess(=B2-B3), R5=WriteUps, R6=TaxRate, R7=DTL(=B5*B6), R8=Goodwill(=B4-B5+B7)
          ppaRows.push(
            ["Offer Purchase Price (收购对价)", fml("Deal_Assumptions_EPS!B2", offer), "Linked to Deal_Assumptions_EPS"],
            ["Less: Target Book Equity (标的原账面净资产)", inp(bookEq), "Historical book equity"],
            ["Excess Purchase Price (超额收购溢价)", fml("B2-B3", excess), "Offer Value - Target Book Equity"],
            ["Less: Identifiable Asset Write-Ups (可辨认资产公允价值增值)", inp(writeUps), "Intangibles + PP&E step-up"],
            ["Deferred Tax Rate (递延所得税率)", inp(taxR, "percent"), "Applicable tax rate on write-ups"],
            ["Plus: Deferred Tax Liability (DTL 新增递延所得税负债)", fml("B5*B6", dtl), "Write-Ups × Tax Rate"],
            [lblTot("Goodwill Created (确认商誉)"), tot("B4-B5+B7", gw), "Excess - Write-Ups + DTL"]
          );
          if (ppa.annualAfterTaxAmortization != null) {
            ppaRows.push(["Annual After-Tax PPA Amortization (年度税后折旧摊销)", inp(num(ppa.annualAfterTaxAmortization)), "Annual non-cash earnings impact"]);
          }
        }
        if (mySched.length) {
          ppaRows.push(subRow("Multi-Year Synergy Phase-In Trajectory (多年度协同兑现路径)", 3));
          for (const yr of mySched) {
            const pct = yr.epsChangePct != null ? num(yr.epsChangePct) / 100 : 0;
            ppaRows.push([
              `Year ${yr.year} (Phase-In ${yr.phaseInPct != null ? yr.phaseInPct + "%" : ""})`,
              { v: num(yr.proFormaEps), fmt: "currency", style: "formula" },
              `EPS Accretion/Dilution: ${(pct * 100).toFixed(2)}% | PF NI: ${num(yr.proFormaNetIncome).toFixed(2)}`,
            ]);
          }
        }
        outSheets.push({ name: "PPA_Goodwill_Schedule", columns: ["Line Item / 科目", "Value", "Notes"], rows: ppaRows });
      }
      return outSheets;
    }

    // 6. Valuation Football Field Summary (Live Midpoint, Spread, Upside vs Current, Min/Avg/Max Summary)
    if (["footballfield", "football_field", "valuation_summary", "valuationsummary"].includes(rawKind)) {
      const list = Array.isArray(res.methods) ? res.methods : (Array.isArray(res.ranges) ? res.ranges : []);
      if (!list.length) throw new Error("buildModelSheets(footballField) 需要非空 methods 或 ranges 数组。");
      const curP = num(res.currentPrice, 0);
      const hasCur = curP > 0;
      const cols = ["Valuation Methodology (估值方法)", "Low (下限)", "Midpoint (中值)", "High (上限)", "Spread (区间宽度)", "Mid vs Current (%)"];
      const rows = [];
      let firstRow = 2;
      if (hasCur) {
        rows.push(["Reference Current Price (当前参考价)", inp(curP), "", "", "", ""]);
        rows.push(subRow("Valuation Methodologies (分方法估值区间)", 6));
        firstRow = 4;
      }
      const mids = [];
      const lows = [];
      const highs = [];
      list.forEach((m, idx) => {
        const r = firstRow + idx;
        const lo = num(m.low);
        const hi = num(m.high);
        const mid = num(m.mid ?? m.midpoint, (lo + hi) / 2);
        lows.push(lo);
        highs.push(hi);
        mids.push(mid);
        rows.push([
          String(m.name || `Method ${idx + 1}`),
          inp(lo),
          fml(`AVERAGE(B${r},D${r})`, mid),
          inp(hi),
          fml(`D${r}-B${r}`, hi - lo),
          hasCur ? fml(`IF($B$2>0,(C${r}-$B$2)/$B$2,0)`, (mid - curP) / curP, "percent") : "",
        ]);
      });
      const lastRow = firstRow + list.length - 1;
      const sumRow = lastRow + 1;
      const minLo = Math.min(...lows);
      const maxHi = Math.max(...highs);
      const avgMid = mids.reduce((s, v) => s + v, 0) / mids.length;
      rows.push([
        lblTot("Overall Min / Mean Mid / Max"),
        tot(`MIN(B${firstRow}:B${lastRow})`, minLo),
        tot(`AVERAGE(C${firstRow}:C${lastRow})`, avgMid),
        tot(`MAX(D${firstRow}:D${lastRow})`, maxHi),
        tot(`D${sumRow}-B${sumRow}`, maxHi - minLo),
        hasCur ? tot(`IF($B$2>0,(C${sumRow}-$B$2)/$B$2,0)`, (avgMid - curP) / curP, "percent") : "",
      ]);
      return [{ name: "Football_Field", columns: cols, rows }];
    }

    // 7. Trading Comparables Multiples & Implied Valuation Model (Live EV, Multiples, Min/Mean/Median/Max + Cross-Sheet Target Valuation)
    if (["comps", "trading_comps", "tradingcomps", "comparable", "comparables"].includes(rawKind)) {
      const rawPeers = Array.isArray(res.peers) ? res.peers : (Array.isArray(res.companies) ? res.companies : (Array.isArray(res.comparables) ? res.comparables : []));
      if (!rawPeers.length) throw new Error("buildModelSheets(comps) 需要非空 peers 数组。");

      const statOf = (vals) => {
        const clean = vals.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
        if (!clean.length) return { min: null, mean: null, median: null, max: null, count: 0 };
        const n = clean.length;
        const mid = Math.floor(n / 2);
        const median = n % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
        return {
          min: clean[0],
          mean: clean.reduce((s, v) => s + v, 0) / n,
          median,
          max: clean[n - 1],
          count: n,
        };
      };

      const cols1 = [
        "Company", "Market Cap", "Total Debt", "MI + Pref", "Cash",
        "Enterprise Value", "Revenue", "EBITDA", "EBIT", "Net Income",
        "EV / Rev", "EV / EBITDA", "EV / EBIT", "P / E",
      ];

      const peerRows = [];
      const colData = {
        mktCap: [], debt: [], miPref: [], cash: [], ev: [],
        rev: [], ebitda: [], ebit: [], ni: [],
        evRev: [], evEbitda: [], evEbit: [], pe: [],
      };

      rawPeers.forEach((p, idx) => {
        const r = idx + 2;
        const name = String(p.name || p.company || p.ticker || `Peer ${idx + 1}`);
        const mktCap = num(p.marketCap ?? p.mktCap ?? p.equityValue);
        const hasDebt = p.totalDebt != null || p.debt != null;
        const hasCash = p.cash != null || p.cashAndEquivalents != null;
        const netDebtFallback = num(p.netDebt);
        const debt = hasDebt ? num(p.totalDebt ?? p.debt) : Math.max(0, netDebtFallback);
        const cash = hasCash ? num(p.cash ?? p.cashAndEquivalents) : (!hasDebt && netDebtFallback < 0 ? -netDebtFallback : 0);
        const miPref = num(p.minorityInterest ?? p.mi) + num(p.preferredStock ?? p.pref ?? p.preferredEquity);
        const ev = mktCap + debt + miPref - cash;
        const rev = num(p.revenue ?? p.sales);
        const ebitda = num(p.ebitda);
        const ebit = num(p.ebit);
        const ni = num(p.netIncome ?? p.ni);

        const evRev = rev > 0 ? ev / rev : null;
        const evEbitda = ebitda > 0 ? ev / ebitda : null;
        const evEbit = ebit > 0 ? ev / ebit : null;
        const pe = ni > 0 ? mktCap / ni : null;

        colData.mktCap.push(mktCap);
        colData.debt.push(debt);
        colData.miPref.push(miPref);
        colData.cash.push(cash);
        colData.ev.push(ev);
        colData.rev.push(rev);
        colData.ebitda.push(ebitda);
        colData.ebit.push(ebit);
        colData.ni.push(ni);
        if (evRev != null) colData.evRev.push(evRev);
        if (evEbitda != null) colData.evEbitda.push(evEbitda);
        if (evEbit != null) colData.evEbit.push(evEbit);
        if (pe != null) colData.pe.push(pe);

        peerRows.push([
          name,
          inp(mktCap),
          inp(debt),
          inp(miPref),
          inp(cash),
          fml(`B${r}+C${r}+D${r}-E${r}`, ev),
          inp(rev),
          inp(ebitda),
          inp(ebit),
          inp(ni),
          fml(`IF(G${r}>0,F${r}/G${r},"")`, evRev, "multiple"),
          fml(`IF(H${r}>0,F${r}/H${r},"")`, evEbitda, "multiple"),
          fml(`IF(I${r}>0,F${r}/I${r},"")`, evEbit, "multiple"),
          fml(`IF(J${r}>0,B${r}/J${r},"")`, pe, "multiple"),
        ]);
      });

      const lastPeerRow = rawPeers.length + 1;
      const stats = Object.fromEntries(Object.entries(colData).map(([k, arr]) => [k, statOf(arr)]));
      const colKeys = ["mktCap", "debt", "miPref", "cash", "ev", "rev", "ebitda", "ebit", "ni", "evRev", "evEbitda", "evEbit", "pe"];
      const colLetters = ["B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N"];

      const buildStatRow = (label, fnName, statKey, isTotalRow = false) => [
        isTotalRow ? lblTot(label) : label,
        ...colLetters.map((L, ci) => {
          const key = colKeys[ci];
          const fmt = ci >= 9 ? "multiple" : "currency";
          const cached = stats[key][statKey];
          const formula = `${fnName}(${L}2:${L}${lastPeerRow})`;
          return isTotalRow ? tot(formula, cached, fmt) : fml(formula, cached, fmt);
        }),
      ];

      // Row indices on Trading_Comps:
      // 2..lastPeerRow = peers
      // lastPeerRow + 1 = subhead
      // lastPeerRow + 2 = Min, +3 = Mean, +4 = Median, +5 = Max
      const minRow = lastPeerRow + 2;
      const medRow = lastPeerRow + 4;
      const maxRow = lastPeerRow + 5;

      const sheet1Rows = [
        ...peerRows,
        subRow("Peer Group Summary Statistics (可比公司统计汇总)", cols1.length),
        buildStatRow("Min (最小值)", "MIN", "min", false),
        buildStatRow("Mean (均值)", "AVERAGE", "mean", false),
        buildStatRow("Median (中位数)", "MEDIAN", "median", true),
        buildStatRow("Max (最大值)", "MAX", "max", false),
      ];

      const outSheets = [{ name: "Trading_Comps", columns: cols1, rows: sheet1Rows, freezeHeader: true }];

      // Sheet 2: Implied_Valuation (cross-sheet linked to Trading_Comps!)
      const tgt = res.target && typeof res.target === "object" ? res.target : {};
      const tName = String(tgt.name || tgt.company || res.targetName || "Target Company");
      const tRev = num(tgt.revenue ?? tgt.sales);
      const tEbitda = num(tgt.ebitda);
      const tEbit = num(tgt.ebit);
      const tNi = num(tgt.netIncome ?? tgt.ni);
      const tNetDebt = tgt.netDebt != null ? num(tgt.netDebt) : (num(tgt.totalDebt ?? tgt.debt) - num(tgt.cash ?? tgt.cashAndEquivalents));
      const tBridge = tNetDebt + num(tgt.minorityInterest ?? tgt.mi) + num(tgt.preferredStock ?? tgt.pref);
      const tShares = num(tgt.dilutedShares ?? tgt.shares ?? tgt.shareCount);

      const cols2 = [
        "Valuation Metric / 估值维度",
        "Target Input / Low Mult",
        "Median Mult",
        "High Mult",
        "Implied EV (Low)",
        "Implied EV (Mid)",
        "Implied EV (High)",
        "Implied Share Price (Mid)",
      ];

      // Fixed row coordinates on Implied_Valuation:
      // R2=TargetName, R3=TargetRev($B$3), R4=TargetEBITDA($B$4), R5=TargetEBIT($B$5), R6=TargetNI($B$6), R7=TargetBridge($B$7), R8=TargetShares($B$8), R9=Subhead
      const sheet2Rows = [
        ["Target Company (目标公司)", tName, "", "", "", "", "", ""],
        ["Target Revenue (目标营收)", inp(tRev), "", "", "", "", "", ""],
        ["Target EBITDA (目标 EBITDA)", inp(tEbitda), "", "", "", "", "", ""],
        ["Target EBIT (目标 EBIT)", inp(tEbit), "", "", "", "", "", ""],
        ["Target Net Income (目标净利润)", inp(tNi), "", "", "", "", "", ""],
        ["Less: Net Debt + MI + Pref (净债务及少数股东权益)", inp(tBridge), "", "", "", "", "", ""],
        ["Target Diluted Shares (稀释总股本)", inp(tShares, "number"), "", "", "", "", "", ""],
        subRow("Implied Valuation by Trading Multiples (基于可比公司倍数的隐含估值)", cols2.length),
      ];

      const methodDefs = [
        { label: "EV / Revenue", col: "K", key: "evRev", metric: tRev, metricRef: "$B$3", isEq: false },
        { label: "EV / EBITDA", col: "L", key: "evEbitda", metric: tEbitda, metricRef: "$B$4", isEq: false },
        { label: "EV / EBIT", col: "M", key: "evEbit", metric: tEbit, metricRef: "$B$5", isEq: false },
        { label: "P / E (Equity + Bridge -> EV)", col: "N", key: "pe", metric: tNi, metricRef: "$B$6", isEq: true },
      ];

      let activeMethods = methodDefs.filter((m) => m.metric > 0 && stats[m.key].count > 0);
      if (!activeMethods.length) {
        activeMethods = methodDefs.filter((m) => stats[m.key].count > 0).slice(0, 2);
        if (!activeMethods.length) activeMethods = methodDefs.slice(0, 2);
      }

      const firstValRow = sheet2Rows.length + 2; // Row 10
      const evLos = [];
      const evMids = [];
      const evHis = [];
      const pxMids = [];

      activeMethods.forEach((m, idx) => {
        const r = firstValRow + idx;
        const st = stats[m.key];
        const loM = st.min ?? 0;
        const midM = st.median ?? 0;
        const hiM = st.max ?? 0;
        const evLo = m.isEq ? m.metric * loM + tBridge : m.metric * loM;
        const evMid = m.isEq ? m.metric * midM + tBridge : m.metric * midM;
        const evHi = m.isEq ? m.metric * hiM + tBridge : m.metric * hiM;
        const pxMid = tShares > 0 ? (m.isEq ? (m.metric * midM) / tShares : (evMid - tBridge) / tShares) : 0;

        evLos.push(evLo);
        evMids.push(evMid);
        evHis.push(evHi);
        pxMids.push(pxMid);

        sheet2Rows.push([
          m.label,
          fml(`Trading_Comps!${m.col}${minRow}`, st.min, "multiple"),
          fml(`Trading_Comps!${m.col}${medRow}`, st.median, "multiple"),
          fml(`Trading_Comps!${m.col}${maxRow}`, st.max, "multiple"),
          fml(m.isEq ? `${m.metricRef}*B${r}+$B$7` : `${m.metricRef}*B${r}`, evLo),
          fml(m.isEq ? `${m.metricRef}*C${r}+$B$7` : `${m.metricRef}*C${r}`, evMid),
          fml(m.isEq ? `${m.metricRef}*D${r}+$B$7` : `${m.metricRef}*D${r}`, evHi),
          fml(m.isEq ? `IF($B$8>0,(${m.metricRef}*C${r})/$B$8,0)` : `IF($B$8>0,(F${r}-$B$7)/$B$8,0)`, pxMid),
        ]);
      });

      const lastValRow = firstValRow + activeMethods.length - 1;
      const avgEvRow = lastValRow + 1;
      const eqValRow = avgEvRow + 1;
      const pxValRow = eqValRow + 1;
      const meanArr = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
      const avgEvLo = meanArr(evLos);
      const avgEvMid = meanArr(evMids);
      const avgEvHi = meanArr(evHis);
      const avgPxMid = meanArr(pxMids);

      sheet2Rows.push([
        lblTot("Average Implied Enterprise Value (均值隐含 EV)"),
        "", "", "",
        tot(`AVERAGE(E${firstValRow}:E${lastValRow})`, avgEvLo),
        tot(`AVERAGE(F${firstValRow}:F${lastValRow})`, avgEvMid),
        tot(`AVERAGE(G${firstValRow}:G${lastValRow})`, avgEvHi),
        tot(`AVERAGE(H${firstValRow}:H${lastValRow})`, avgPxMid),
      ]);
      sheet2Rows.push([
        lblTot("Implied Equity Value (隐含股权价值 = EV - Net Debt)"),
        "", "", "",
        tot(`E${avgEvRow}-$B$7`, avgEvLo - tBridge),
        tot(`F${avgEvRow}-$B$7`, avgEvMid - tBridge),
        tot(`G${avgEvRow}-$B$7`, avgEvHi - tBridge),
        tot(`IF($B$8>0,F${eqValRow}/$B$8,0)`, tShares > 0 ? (avgEvMid - tBridge) / tShares : 0),
      ]);
      sheet2Rows.push([
        lblTot("Implied Share Price (Low / Mid / High 隐含每股价值)"),
        "", "", "",
        tot(`IF($B$8>0,E${eqValRow}/$B$8,0)`, tShares > 0 ? (avgEvLo - tBridge) / tShares : 0),
        tot(`IF($B$8>0,F${eqValRow}/$B$8,0)`, tShares > 0 ? (avgEvMid - tBridge) / tShares : 0),
        tot(`IF($B$8>0,G${eqValRow}/$B$8,0)`, tShares > 0 ? (avgEvHi - tBridge) / tShares : 0),
        tot(`F${pxValRow}`, tShares > 0 ? (avgEvMid - tBridge) / tShares : 0),
      ]);

      outSheets.push({ name: "Implied_Valuation", columns: cols2, rows: sheet2Rows, freezeHeader: true });
      return outSheets;
    }

    // 8. Sum-of-the-Parts (SOTP) Conglomerate Valuation & HoldCo Discount Bridge Sensitivity
    if (["sotp", "sum_of_the_parts", "sumoftheparts", "conglomerate"].includes(rawKind)) {
      const rawSegs = Array.isArray(res.segments) ? res.segments : (Array.isArray(res.parts) ? res.parts : []);
      if (!rawSegs.length) throw new Error("buildModelSheets(sotp) 需要非空 segments 数组。");

      const corpOh = num(res.corpOverhead);
      const corpOhMult = num(res.corpOverheadMultiple);
      const wacc = res.wacc != null
        ? (num(res.wacc) > 1 ? num(res.wacc) / 100 : num(res.wacc))
        : (res.waccPct != null ? num(res.waccPct) / 100 : 0.09);
      const ohDrag = res.corpOverheadDrag != null
        ? num(res.corpOverheadDrag)
        : (corpOhMult > 0 ? corpOh * corpOhMult : (corpOh > 0 && wacc > 0 ? corpOh / wacc : 0));
      const nonOp = num(res.nonOperatingAssets);
      const netDebt = num(res.netDebt);
      const mi = num(res.minorityInterest);
      const pref = num(res.preferredStock);
      const rawDisc = res.holdcoDiscountPct != null
        ? num(res.holdcoDiscountPct) / 100
        : (res.holdcoDiscount != null ? (num(res.holdcoDiscount) > 1 ? num(res.holdcoDiscount) / 100 : num(res.holdcoDiscount)) : 0);
      const holdcoDisc = Math.max(0, Math.min(0.95, rawDisc));
      const dilutedShares = num(res.dilutedShares ?? res.shares);

      const segEntries = rawSegs.map((sg, idx) => {
        const name = String(sg.name || sg.segment || `Segment ${idx + 1}`);
        const method = String(sg.method || "").trim();
        const label = method && !name.toLowerCase().includes(method.toLowerCase()) ? `${name} (${method})` : name;
        const hasDirect = (sg.directValue != null && Number.isFinite(Number(sg.directValue)))
          || (sg.metric == null && (sg.mid != null || sg.value != null))
          || (method.toLowerCase() === "direct" && (sg.mid != null || sg.value != null));
        let metricVal, loM, midM, hiM;
        if (hasDirect) {
          metricVal = num(sg.directValue ?? sg.mid ?? sg.value);
          midM = 1;
          const loRaw = sg.lowValue ?? sg.low;
          const hiRaw = sg.highValue ?? sg.high;
          loM = loRaw != null && metricVal > 0 ? num(loRaw) / metricVal : 1;
          hiM = hiRaw != null && metricVal > 0 ? num(hiRaw) / metricVal : 1;
        } else {
          metricVal = num(sg.metric);
          midM = num(sg.multiple ?? sg.midMultiple, 1);
          const loRaw = sg.lowValue ?? sg.low;
          const hiRaw = sg.highValue ?? sg.high;
          loM = sg.lowMultiple != null ? num(sg.lowMultiple) : (loRaw != null && metricVal > 0 ? num(loRaw) / metricVal : midM * 0.9);
          hiM = sg.highMultiple != null ? num(sg.highMultiple) : (hiRaw != null && metricVal > 0 ? num(hiRaw) / metricVal : midM * 1.1);
        }
        return {
          label,
          metricVal,
          loM,
          midM,
          hiM,
          loVal: metricVal * loM,
          midVal: metricVal * midM,
          hiVal: metricVal * hiM,
        };
      });

      const grossLo = segEntries.reduce((s, x) => s + x.loVal, 0);
      const grossMid = segEntries.reduce((s, x) => s + x.midVal, 0);
      const grossHi = segEntries.reduce((s, x) => s + x.hiVal, 0);

      const totalEvLo = grossLo - ohDrag + nonOp;
      const totalEvMid = grossMid - ohDrag + nonOp;
      const totalEvHi = grossHi - ohDrag + nonOp;

      const eqBridge = netDebt + mi + pref;
      const preEqLo = totalEvLo - eqBridge;
      const preEqMid = totalEvMid - eqBridge;
      const preEqHi = totalEvHi - eqBridge;

      const postEqLo = preEqLo * (1 - holdcoDisc);
      const postEqMid = preEqMid * (1 - holdcoDisc);
      const postEqHi = preEqHi * (1 - holdcoDisc);

      const pxLo = dilutedShares > 0 ? postEqLo / dilutedShares : 0;
      const pxMid = dilutedShares > 0 ? postEqMid / dilutedShares : 0;
      const pxHi = dilutedShares > 0 ? postEqHi / dilutedShares : 0;

      // Exact row coordinates on Sheet 1: SOTP_Valuation
      const lastSegRow = segEntries.length + 1;
      const grossRow = lastSegRow + 1;
      const ohRow = grossRow + 1;
      const nonOpRow = ohRow + 1;
      const totEvRow = nonOpRow + 1;
      const ndRow = totEvRow + 1;
      const miRow = ndRow + 1;
      const preEqRow = miRow + 1;
      const discRow = preEqRow + 1;
      const postEqRow = discRow + 1;
      const shRow = postEqRow + 1;

      const cols1 = [
        "Segment / Bridge Item (分部与估值桥)",
        "Metric / Base (基础指标)",
        "Low Mult",
        "Mid Mult",
        "High Mult",
        "Implied EV / Value (Mid)",
        "% of Gross EV",
      ];

      const sheet1Rows = segEntries.map((sg, idx) => {
        const r = idx + 2;
        return [
          sg.label,
          inp(sg.metricVal),
          inp(sg.loM, "multiple"),
          inp(sg.midM, "multiple"),
          inp(sg.hiM, "multiple"),
          fml(`B${r}*D${r}`, sg.midVal),
          fml(`IF($F$${grossRow}>0,F${r}/$F$${grossRow},0)`, grossMid > 0 ? sg.midVal / grossMid : 0, "percent"),
        ];
      });

      const effOhMult = corpOh > 0 ? (corpOhMult > 0 ? corpOhMult : (wacc > 0 ? 1 / wacc : 0)) : 0;
      const ohRowCells = corpOh > 0 && effOhMult > 0
        ? ["Less: Corporate Overhead Drag (减：总部费用资本化拖累)", inp(corpOh), "", inp(effOhMult, "multiple"), "", fml(`-B${ohRow}*D${ohRow}`, -ohDrag), fml(`IF($F$${grossRow}>0,F${ohRow}/$F$${grossRow},0)`, grossMid > 0 ? -ohDrag / grossMid : 0, "percent")]
        : ["Less: Corporate Overhead Drag (减：总部费用资本化拖累)", "", "", "", "", inp(-ohDrag), fml(`IF($F$${grossRow}>0,F${ohRow}/$F$${grossRow},0)`, grossMid > 0 ? -ohDrag / grossMid : 0, "percent")];

      sheet1Rows.push(
        [lblTot("Gross Segment EV (分部企业价值合计)"), "", "", "", "", tot(`SUM(F2:F${lastSegRow})`, grossMid), tot(`SUM(G2:G${lastSegRow})`, grossMid > 0 ? 1 : 0, "percent")],
        ohRowCells,
        ["Plus: Non-Operating Assets (加：非经营性资产与股权投资)", "", "", "", "", inp(nonOp), fml(`IF($F$${grossRow}>0,F${nonOpRow}/$F$${grossRow},0)`, grossMid > 0 ? nonOp / grossMid : 0, "percent")],
        [lblTot("Total Implied Enterprise Value (集团总企业价值)"), "", "", "", "", tot(`F${grossRow}+F${ohRow}+F${nonOpRow}`, totalEvMid), ""],
        ["Less: Net Debt (减：净债务)", "", "", "", "", inp(-netDebt), ""],
        ["Less: Minority Interest & Preferred (减：少数股东权益及优先股)", "", "", "", "", inp(-(mi + pref)), ""],
        [lblTot("Pre-Discount Implied Equity Value (折价前隐含股权价值)"), "", "", "", "", tot(`F${totEvRow}+F${ndRow}+F${miRow}`, preEqMid), ""],
        ["Less: Conglomerate / HoldCo Discount (集团折价)", "", "", inp(holdcoDisc, "percent"), "", fml(`-F${preEqRow}*D${discRow}`, -preEqMid * holdcoDisc), ""],
        [lblTot("Post-Discount Implied Equity Value (折价后隐含股权价值)"), "", "", "", "", tot(`F${preEqRow}*(1-D${discRow})`, postEqMid), ""],
        ["Diluted Shares (稀释总股本)", "", "", "", "", inp(dilutedShares, "number"), ""],
        [lblTot("Implied Share Price (Mid 隐含每股价值)"), "", "", "", "", tot(`IF(F${shRow}>0,F${postEqRow}/F${shRow},0)`, pxMid), ""]
      );

      // Sheet 2: Bridge_Sensitivity (Low / Base / High Cases + HoldCo Discount Sensitivity linked to SOTP_Valuation!)
      const cols2 = [
        "Scenario / HoldCo Discount (情景与折价敏感性)",
        "Gross Segment EV",
        "Overhead + Non-Op",
        "Total EV",
        "Pre-Discount Equity",
        "HoldCo Discount",
        "Post-Discount Equity",
        "Implied Share Price",
      ];

      const sheet2Rows = [
        [
          "Low Case (悲观估值情景)",
          fml(`SUMPRODUCT(SOTP_Valuation!B2:B${lastSegRow},SOTP_Valuation!C2:C${lastSegRow})`, grossLo),
          fml(`SOTP_Valuation!$F$${ohRow}+SOTP_Valuation!$F$${nonOpRow}`, -ohDrag + nonOp),
          fml("B2+C2", totalEvLo),
          fml(`D2+SOTP_Valuation!$F$${ndRow}+SOTP_Valuation!$F$${miRow}`, preEqLo),
          fml(`SOTP_Valuation!$D$${discRow}`, holdcoDisc, "percent"),
          fml("E2*(1-F2)", postEqLo),
          fml(`IF(SOTP_Valuation!$F$${shRow}>0,G2/SOTP_Valuation!$F$${shRow},0)`, pxLo),
        ],
        [
          lblTot("Base / Mid Case (基准估值情景)"),
          tot(`SOTP_Valuation!F${grossRow}`, grossMid),
          tot(`SOTP_Valuation!$F$${ohRow}+SOTP_Valuation!$F$${nonOpRow}`, -ohDrag + nonOp),
          tot("B3+C3", totalEvMid),
          tot(`D3+SOTP_Valuation!$F$${ndRow}+SOTP_Valuation!$F$${miRow}`, preEqMid),
          tot(`SOTP_Valuation!$D$${discRow}`, holdcoDisc, "percent"),
          tot("E3*(1-F3)", postEqMid),
          tot(`IF(SOTP_Valuation!$F$${shRow}>0,G3/SOTP_Valuation!$F$${shRow},0)`, pxMid),
        ],
        [
          "High Case (乐观估值情景)",
          fml(`SUMPRODUCT(SOTP_Valuation!B2:B${lastSegRow},SOTP_Valuation!E2:E${lastSegRow})`, grossHi),
          fml(`SOTP_Valuation!$F$${ohRow}+SOTP_Valuation!$F$${nonOpRow}`, -ohDrag + nonOp),
          fml("B4+C4", totalEvHi),
          fml(`D4+SOTP_Valuation!$F$${ndRow}+SOTP_Valuation!$F$${miRow}`, preEqHi),
          fml(`SOTP_Valuation!$D$${discRow}`, holdcoDisc, "percent"),
          fml("E4*(1-F4)", postEqHi),
          fml(`IF(SOTP_Valuation!$F$${shRow}>0,G4/SOTP_Valuation!$F$${shRow},0)`, pxHi),
        ],
        subRow("HoldCo Discount Sensitivity — Base Case (基准情景下集团折价敏感性分析)", cols2.length),
      ];

      const discGrid = [0, 0.1, 0.15, 0.2, 0.25];
      discGrid.forEach((dVal, di) => {
        const r = 6 + di;
        const eqD = preEqMid * (1 - dVal);
        const pxD = dilutedShares > 0 ? eqD / dilutedShares : 0;
        sheet2Rows.push([
          `HoldCo Discount ${(dVal * 100).toFixed(0)}%`,
          fml(`SOTP_Valuation!$F$${grossRow}`, grossMid),
          fml(`SOTP_Valuation!$F$${ohRow}+SOTP_Valuation!$F$${nonOpRow}`, -ohDrag + nonOp),
          fml(`SOTP_Valuation!$F$${totEvRow}`, totalEvMid),
          fml(`SOTP_Valuation!$F$${preEqRow}`, preEqMid),
          inp(dVal, "percent"),
          fml(`E${r}*(1-F${r})`, eqD),
          fml(`IF(SOTP_Valuation!$F$${shRow}>0,G${r}/SOTP_Valuation!$F$${shRow},0)`, pxD),
        ]);
      });

      return [
        { name: "SOTP_Valuation", columns: cols1, rows: sheet1Rows, freezeHeader: true },
        { name: "Bridge_Sensitivity", columns: cols2, rows: sheet2Rows, freezeHeader: true },
      ];
    }

    throw new Error(`buildModelSheets 暂不支持模型类型「${rawKind}」（支持 threeStatement / dcf / capitalBudgeting / lbo / ma / footballField / comps / sotp）。`);
  }

  /* ==================== 3C. OVERLEAF-READY ACADEMIC LATEX (.TEX) MANUSCRIPT EXPORTER ==================== */
  function exportLatex(markdownText, { title = "", author = "Findex Research Desk", lang = "auto", date = "" } = {}) {
    const raw = String(markdownText || "").trim();
    if (!raw) throw new Error("导出 LaTeX (.tex) 需要非空文稿内容。");
    if (/^\s*\\documentclass\b/.test(raw)) return raw;

    const lines = raw.split(/\r?\n/);
    let docTitle = String(title || "").trim();
    const bodyLines = [];
    let titleConsumed = false;
    for (let i = 0; i < lines.length; i++) {
      if (!titleConsumed && /^\s*#\s+(.+)$/.test(lines[i])) {
        const h1 = lines[i].replace(/^\s*#\s+/, "").trim();
        if (!docTitle) docTitle = h1;
        titleConsumed = true;
        continue;
      }
      bodyLines.push(lines[i]);
    }
    if (!docTitle) docTitle = "Findex Empirical & Financial Research Manuscript";

    const hasCjk = lang === "zh" || (lang !== "en" && /[\u4e00-\u9fff]/.test(raw + docTitle));
    const texEscPlain = (s) =>
      String(s ?? "")
        .replace(/\\/g, "\\textbackslash{}")
        .replace(/([&%$#_{}])/g, "\\$1")
        .replace(/~/g, "\\textasciitilde{}")
        .replace(/\^/g, "\\textasciicircum{}");

    // Protect inline math ($...$), statistical star legends, numeric stars (2.012***), inline code, bold, italic, links
    const formatInlineTex = (text) => {
      const slots = [];
      const hold = (tex) => { const idx = slots.length; slots.push(tex); return `\x00TEX${idx}\x00`; };
      let s = String(text ?? "");

      // 1. Preserve inline math $...$ (non-greedy, single-line, not currency like $100)
      s = s.replace(/(?<!\\)\$(?!\s|\d[\d,.]*(?:\s|$|[.,;:)）]))([^$\n]+?)(?<!\\|\s)\$/g, (_, m) => hold(`$${m}$`));
      // 2. Preserve inline code `...`
      s = s.replace(/`([^`\n]+)`/g, (_, code) => hold(`\\texttt{${texEscPlain(code)}}`));
      // 3. Preserve significance star legends (*** p<0.01, ** p<0.05, * p<0.1) so bold regex never swallows them
      s = s.replace(/(?<![\w*])(\*{1,3})(\s*[pP]\s*(?:<=|[<≤])\s*0?\.\d+(?!\d)%?)(?!\*\*)/g, (_, st, rest) => {
        const cleanRest = rest.trim().replace(/≤/g, "\\leq ");
        return hold(`$^{${st}}\\,${cleanRest}$`);
      });
      // 4. Preserve numeric trailing significance stars like 2.012*** or -0.780**
      s = s.replace(/(-?\d+(?:\.\d+)?)(\*{1,3})(?!\*)/g, (_, numStr, st) => hold(`${numStr}$^{${st}}$`));
      // 5. Links [label](url)
      s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s()]+)\)/g, (_, lbl, url) => hold(`\\href{${url.replace(/([%#&])/g, "\\$1")}}{${texEscPlain(lbl)}}`));
      // 6. CommonMark flanking bold **...** and italic *...*
      s = s.replace(/(?<![\d*])\*\*([^\s*\n](?:[^\n]*?[^\s*\n])?)\*\*(?!\*)/g, (_, inner) => hold(`\\textbf{${texEscPlain(inner)}}`));
      s = s.replace(/(?<![*\d])\*([^\s*\n][^*\n]*?[^\s*\n])\*(?![*\d])/g, (_, inner) => hold(`\\textit{${texEscPlain(inner)}}`));

      // Escape remaining plain text and restore slots
      s = texEscPlain(s).replace(/≤/g, "$\\leq$").replace(/≥/g, "$\\geq$").replace(/≠/g, "$\\neq$").replace(/±/g, "$\\pm$").replace(/×/g, "$\\times$");
      return s.replace(/\x00TEX(\d+)\x00/g, (_, i) => slots[Number(i)]);
    };

    const buildBooktabsTable = (tblLines, caption = "", noteLine = "") => {
      const rows = tblLines
        .filter((l) => !/^\|\s*[:\-| ]+\|$/.test(l.trim()))
        .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      if (!rows.length) return "";
      const colCount = Math.max(...rows.map((r) => r.length), 1);
      const colSpec = "l" + "c".repeat(Math.max(0, colCount - 1));
      const headRow = rows[0].map((c) => formatInlineTex(c)).join(" & ") + " \\\\";
      const body = rows.slice(1);
      // Detect summary/FE divider row in regression tables so \midrule separates coefficients from FE/N/R2
      const metaStart = body.findIndex((r) =>
        /^(?:Controls|控制变量|Entity\s*FE|Firm\s*FE|Time\s*FE|Year\s*FE|个体固定效应|年份固定效应|SE\s*\/\s*Cluster|标准误|Observations|观测值|Model|估计模型)/i.test(String(r[0] || "").replace(/\*\*/g, "").trim())
      );
      const out = [
        "\\begin{table}[htbp]",
        "\\centering",
        ...(caption ? [`\\caption{${formatInlineTex(caption)}}`] : []),
        "\\begin{threeparttable}",
        `\\begin{tabular}{${colSpec}}`,
        "\\toprule",
        headRow,
        "\\midrule",
      ];
      body.forEach((r, ri) => {
        if (metaStart > 0 && ri === metaStart) out.push("\\midrule");
        const cells = Array.from({ length: colCount }, (_, ci) => formatInlineTex(r[ci] ?? ""));
        out.push(cells.join(" & ") + " \\\\");
      });
      out.push("\\bottomrule", "\\end{tabular}");
      if (noteLine) {
        out.push("\\begin{tablenotes}[flushleft]", `\\footnotesize \\item ${formatInlineTex(noteLine)}`, "\\end{tablenotes}");
      }
      out.push("\\end{threeparttable}", "\\end{table}");
      return out.join("\n");
    };

    const blocks = [];
    let i = 0;
    let listMode = "";
    const closeList = () => {
      if (listMode) { blocks.push(`\\end{${listMode}}`); listMode = ""; }
    };

    while (i < bodyLines.length) {
      const line = bodyLines[i];
      const tr = line.trim();

      // Fenced code blocks (emit raw LaTeX tables verbatim!)
      if (/^```/.test(tr)) {
        closeList();
        const fenceLang = tr.slice(3).trim().toLowerCase();
        const codeLines = [];
        i++;
        while (i < bodyLines.length && !/^```/.test(bodyLines[i].trim())) {
          codeLines.push(bodyLines[i]);
          i++;
        }
        if (i < bodyLines.length) i++;
        const codeStr = codeLines.join("\n");
        if ((fenceLang === "latex" || fenceLang === "tex") && /\\begin\{(?:table|tabular|equation|align)/.test(codeStr)) {
          blocks.push(codeStr);
        } else {
          blocks.push("\\begin{verbatim}\n" + codeStr + "\n\\end{verbatim}");
        }
        continue;
      }

      // Display math block $$...$$
      if (/^\$\$/.test(tr)) {
        closeList();
        if (tr.length > 4 && tr.endsWith("$$")) {
          blocks.push(`\\[\n${tr.slice(2, -2).trim()}\n\\]`);
          i++;
          continue;
        }
        const mLines = [];
        if (tr.slice(2).trim()) mLines.push(tr.slice(2).trim());
        i++;
        while (i < bodyLines.length && !/\$\$\s*$/.test(bodyLines[i].trim())) {
          mLines.push(bodyLines[i]);
          i++;
        }
        if (i < bodyLines.length) {
          const tail = bodyLines[i].trim().replace(/\$\$\s*$/, "").trim();
          if (tail) mLines.push(tail);
          i++;
        }
        blocks.push(`\\[\n${mLines.join("\n")}\n\\]`);
        continue;
      }

      // GFM Table block
      if (/^\s*\|.+\|\s*$/.test(line)) {
        closeList();
        const tblLines = [];
        while (i < bodyLines.length && /^\s*\|.+\|\s*$/.test(bodyLines[i])) {
          tblLines.push(bodyLines[i]);
          i++;
        }
        // Check if immediately followed by a table footnote line (Notes: ... / 注：...)
        let noteLine = "";
        let probe = i;
        while (probe < bodyLines.length && !bodyLines[probe].trim()) probe++;
        if (probe < bodyLines.length && /^(?:Notes?:|注[：:])/i.test(bodyLines[probe].trim())) {
          noteLine = bodyLines[probe].trim();
          i = probe + 1;
        }
        blocks.push(buildBooktabsTable(tblLines, "", noteLine));
        continue;
      }

      // Blockquote / Callout
      if (/^>\s?/.test(tr)) {
        closeList();
        const qLines = [];
        while (i < bodyLines.length && /^>\s?/.test(bodyLines[i].trim())) {
          qLines.push(bodyLines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        const first = qLines[0] || "";
        const cm = /^\[!(SUMMARY|NOTE|RISK|WARNING|CAUTION|TIP|IMPORTANT|BULL|BEAR|VERDICT|COMPLIANCE)\]\s*(.*)$/i.exec(first);
        if (cm) {
          const tag = cm[1].toUpperCase();
          const rest = [cm[2], ...qLines.slice(1)].filter(Boolean).map(formatInlineTex).join(" \\\\\n");
          blocks.push(`\\begin{quote}\n\\textbf{[${tag}]} ${rest}\n\\end{quote}`);
        } else {
          blocks.push(`\\begin{quote}\n${qLines.map(formatInlineTex).join(" \\\\\n")}\n\\end{quote}`);
        }
        continue;
      }

      if (!tr) {
        closeList();
        i++;
        continue;
      }

      if (/^(?:---+|\*\*\*+|___+)$/.test(tr)) {
        closeList();
        blocks.push("\\medskip\\hrule\\medskip");
        i++;
        continue;
      }
      if (/^##\s+/.test(tr)) {
        closeList();
        blocks.push(`\\section{${formatInlineTex(tr.replace(/^##\s+/, ""))}}`);
        i++;
        continue;
      }
      if (/^###\s+/.test(tr)) {
        closeList();
        blocks.push(`\\subsection{${formatInlineTex(tr.replace(/^###\s+/, ""))}}`);
        i++;
        continue;
      }
      if (/^####\s+/.test(tr)) {
        closeList();
        blocks.push(`\\subsubsection{${formatInlineTex(tr.replace(/^####\s+/, ""))}}`);
        i++;
        continue;
      }
      if (/^[-*•]\s+/.test(tr)) {
        if (listMode !== "itemize") { closeList(); listMode = "itemize"; blocks.push("\\begin{itemize}"); }
        blocks.push(`  \\item ${formatInlineTex(tr.replace(/^[-*•]\s+/, ""))}`);
        i++;
        continue;
      }
      if (/^\d+\.\s+/.test(tr)) {
        if (listMode !== "enumerate") { closeList(); listMode = "enumerate"; blocks.push("\\begin{enumerate}"); }
        blocks.push(`  \\item ${formatInlineTex(tr.replace(/^\d+\.\s+/, ""))}`);
        i++;
        continue;
      }

      closeList();
      blocks.push(formatInlineTex(tr));
      i++;
    }
    closeList();

    const dateStr = date || new Date().toISOString().slice(0, 10);
    const preamble = [
      "% Generated by Findex Pure-JS Academic LaTeX Exporter (Overleaf XeLaTeX / pdfLaTeX Ready)",
      "\\documentclass[11pt]{article}",
      ...(hasCjk ? ["\\usepackage[UTF8]{ctex}"] : ["\\usepackage[T1]{fontenc}", "\\usepackage[utf8]{inputenc}"]),
      "\\usepackage[margin=1in]{geometry}",
      "\\usepackage{booktabs,threeparttable,amsmath,amssymb,array,hyperref,xcolor}",
      "\\hypersetup{colorlinks=true,linkcolor=blue!50!black,urlcolor=blue!60!black,citecolor=green!40!black}",
      `\\title{${formatInlineTex(docTitle)}}`,
      `\\author{${formatInlineTex(author)}}`,
      `\\date{${texEscPlain(dateStr)}}`,
      "",
      "\\begin{document}",
      "\\maketitle",
      "",
    ];
    return [...preamble, blocks.join("\n\n"), "", "\\end{document}", ""].join("\n");
  }

  /* ==================== 3D. VERIFIED ACADEMIC REPLICATION PACKAGE EXPORTER (STATA / R / PYTHON) ==================== */
  function exportReplicationCode(optsArg = {}) {
    const opts = Array.isArray(optsArg) ? { models: optsArg } : (optsArg && typeof optsArg === "object" ? optsArg : {});
    const rawLang = String(opts.lang || "all").trim().toLowerCase();
    const normLang =
      rawLang === "stata" || rawLang === "do" ? "stata" :
      rawLang === "r" ? "r" :
      rawLang === "python" || rawLang === "py" ? "python" :
      "all";
    const title = String(opts.title || "Findex Empirical Replication Package").trim();
    const datasetName = String(opts.datasetName || opts.dataset || "analysis_panel.dta").trim();
    const isCsv = /\.csv$/i.test(datasetName);
    const escQ = (s) => String(s ?? "").replace(/\\/g, "/").replace(/"/g, '\\"');
    const cleanVar = (s) => String(s ?? "").trim().replace(/[^\w.$#:-]/g, "");
    const toList = (v) =>
      Array.isArray(v) ? v.map(cleanVar).filter(Boolean) :
      (typeof v === "string" && v.trim() ? [cleanVar(v)] : []);
    const fmtNum = (v, d = 6) => (v != null && Number.isFinite(Number(v)) ? Number(v).toFixed(d) : null);

    // Collect raw models from opts.models (Array | Map) and/or opts.ledger
    const rawItems = [];
    const pushSource = (src) => {
      if (!src) return;
      if (src instanceof Map) {
        for (const v of src.values()) if (v && typeof v === "object") rawItems.push(v);
      } else if (Array.isArray(src)) {
        for (const v of src) if (v && typeof v === "object") rawItems.push(v);
      } else if (typeof src === "object") {
        if (Array.isArray(src.empiricalModels)) pushSource(src.empiricalModels);
        else if (Array.isArray(src.models)) pushSource(src.models);
        else rawItems.push(src);
      }
    };
    pushSource(opts.models);
    if (!rawItems.length && opts.ledger) pushSource(opts.ledger);

    // Collect full data-cleaning, join & sandbox lineage steps so exported scripts reproduce end-to-end!
    const rawDataSteps = Array.isArray(opts.dataSteps)
      ? opts.dataSteps
      : (Array.isArray(opts.recipes) ? opts.recipes.filter((r) => r && ["join", "transform", "run_script"].includes(r.type)) : []);
    const ledgerScripts = Array.isArray(opts.ledger?.scriptRuns) ? opts.ledger.scriptRuns : [];
    const hasScriptInSteps = rawDataSteps.some((s) => s && s.type === "run_script");
    const dataLineageSteps = [
      ...rawDataSteps,
      ...(!hasScriptInSteps ? ledgerScripts.map((sr) => ({
        type: "run_script",
        purpose: sr.purpose || "sandbox computation",
        scriptHash: sr.scriptHash || "",
        emittedTables: (sr.emittedTables || []).map((nm) => (typeof nm === "string" ? { name: nm } : nm)),
        emittedFacts: sr.facts || null,
      })) : []),
    ];

    const renderDataLineageStata = () => {
      if (!dataLineageSteps.length) return [];
      const lines = [
        `* ----------------------------------------------------------------------------`,
        `* Section 0: Data Merging, Cleaning & Sandbox Lineage (${dataLineageSteps.length} step(s))`,
        `* ----------------------------------------------------------------------------`,
      ];
      for (const st of dataLineageSteps) {
        if (!st || typeof st !== "object") continue;
        if (st.type === "join") {
          const keys = (Array.isArray(st.leftOn) && st.leftOn.length ? st.leftOn : (st.keys || [])).map(cleanVar).filter(Boolean);
          const rightFile = escQ(st.rightName || (st.tables?.[1]?.name) || "right_table.dta");
          const card = ["1:1", "m:1", "1:m"].includes(st.cardinality) ? st.cardinality : "m:1";
          const keepOpt = st.mode === "inner" ? "keep(match)" : "keep(master match)";
          if (keys.length) {
            lines.push(`* Join -> ${st.resultTable || "merged"} (${st.mode || "left"}, rows=${st.rows ?? "N/A"})`);
            if (/\.csv$/i.test(rightFile)) {
              lines.push(`preserve`, `import delimited "${rightFile}", clear varnames(1)`, `tempfile _join_rhs`, `save \`_join_rhs', replace`, `restore`);
              lines.push(`merge ${card} ${keys.join(" ")} using \`_join_rhs', ${keepOpt} nogen`);
            } else {
              lines.push(`merge ${card} ${keys.join(" ")} using "${rightFile}", ${keepOpt} nogen`);
            }
          }
        } else if (st.type === "transform") {
          lines.push(`* Transform (${st.sourceName || st.sourceTable || "source"} -> ${st.resultName || st.resultTable || "cleaned"}: ${st.inputRows ?? "?"} -> ${st.outputRows ?? "?"} rows)`);
          const rawList = Array.isArray(st.rawSteps) && st.rawSteps.length ? st.rawSteps : (st.steps || []);
          for (const opObj of rawList) {
            const op = opObj?.op;
            const d = opObj?.detail || opObj;
            if (op === "dropColumns" && Array.isArray(opObj.columns)) {
              const cs = opObj.columns.map(cleanVar).filter(Boolean);
              if (cs.length) lines.push(`capture drop ${cs.join(" ")}`);
            } else if (op === "keepColumns" && Array.isArray(opObj.columns)) {
              const cs = opObj.columns.map(cleanVar).filter(Boolean);
              if (cs.length) lines.push(`keep ${cs.join(" ")}`);
            } else if (op === "rename" && opObj.mapping && typeof opObj.mapping === "object") {
              for (const [k, v] of Object.entries(opObj.mapping)) {
                if (cleanVar(k) && cleanVar(v)) lines.push(`capture rename ${cleanVar(k)} ${cleanVar(v)}`);
              }
            } else if (op === "dropMissing") {
              const cs = (opObj.columns || d?.columns || []).map(cleanVar).filter(Boolean);
              for (const c of cs) lines.push(`drop if missing(${c})`);
            } else if (op === "deduplicate") {
              const cs = (opObj.keys || opObj.columns || []).map(cleanVar).filter(Boolean);
              lines.push(cs.length ? `duplicates drop ${cs.join(" ")}, force` : `duplicates drop, force`);
            } else if (op === "filter" && (opObj.where || d?.where)) {
              const wStr = typeof (opObj.where || d?.where) === "string"
                ? String(opObj.where || d?.where).replace(/\[([^\]]+)\]/g, "$1").replace(/&&|\band\b/gi, "&").replace(/\|\||\bor\b/gi, "|").replace(/!==|!=/g, "!=")
                : JSON.stringify(opObj.where || d?.where);
              lines.push(`keep if ${wStr}`);
            } else if (op === "winsorize") {
              const cs = (opObj.columns || d?.columns || []).map(cleanVar).filter(Boolean);
              const pct = Number(opObj.pct ?? opObj.lower ?? 0.01) || 0.01;
              const pLo = Number((pct * 100).toFixed(2)), pHi = Number(((1 - pct) * 100).toFixed(2));
              if (cs.length) {
                lines.push(`foreach v of varlist ${cs.join(" ")} {`, `    quietly summarize \`v'`, `    if r(min) < 0 | r(max) > 1 {`, `        quietly _pctile \`v', p(${pLo} ${pHi})`, `        quietly replace \`v' = r(r1) if \`v' < r(r1) & !missing(\`v')`, `        quietly replace \`v' = r(r2) if \`v' > r(r2) & !missing(\`v')`, `    }`, `}`);
              }
            } else if (op === "compute" && (opObj.name || d?.name)) {
              const nm = cleanVar(opObj.name || d?.name);
              const ex = String(opObj.expr || d?.expr || "").replace(/\[([^\]]+)\]/g, "$1");
              if (nm && ex) lines.push(`capture drop ${nm}`, `gen double ${nm} = ${ex}`);
            } else if (op === "panelOp" && opObj.id && (opObj.kind || d?.kind)) {
              const idC = cleanVar(opObj.id), tmC = cleanVar(opObj.time || "year"), vC = cleanVar(opObj.column || "");
              const outC = cleanVar(opObj.name || d?.name || `${opObj.kind}_${vC}`);
              const pLag = Math.max(1, Math.trunc(Number(opObj.periods) || 1));
              if (idC && tmC) lines.push(`xtset ${idC} ${tmC}`);
              if (opObj.kind === "lag" && vC) lines.push(`capture drop ${outC}`, `gen double ${outC} = L${pLag}.${vC}`);
              else if (opObj.kind === "lead" && vC) lines.push(`capture drop ${outC}`, `gen double ${outC} = F${pLag}.${vC}`);
              else if (opObj.kind === "diff" && vC) lines.push(`capture drop ${outC}`, `gen double ${outC} = D${pLag}.${vC}`);
              else if (opObj.kind === "groupMean" && vC && idC) lines.push(`capture drop ${outC}`, `bysort ${idC}: egen double ${outC} = mean(${vC})`);
            }
          }
        } else if (st.type === "run_script") {
          lines.push(`* Sandbox Computation [FinSandbox${st.scriptHash ? " #" + st.scriptHash : ""}]: ${st.purpose || "custom script"}`);
          if (Array.isArray(st.emittedTables) && st.emittedTables.length) {
            for (const et of st.emittedTables) {
              const etFile = /\.csv$/i.test(et.name || "") ? et.name : `${et.name || et.id || "sandbox_output"}.csv`;
              lines.push(`* Derived sandbox table: ${etFile} (${et.rows ?? "?"} rows) — uncomment to load directly:`);
              lines.push(`* import delimited "${escQ(etFile)}", clear varnames(1)`);
            }
          }
          if (st.code) {
            const snippet = String(st.code).split(/\r?\n/).slice(0, 12).map((l) => `*   ${l.trim()}`).join("\n");
            lines.push(`* Original FinSandbox JS logic snapshot:`, snippet);
          }
        }
      }
      lines.push(``);
      return lines;
    };

    const renderDataLineageR = () => {
      if (!dataLineageSteps.length) return [];
      const lines = [
        `# ----------------------------------------------------------------------------`,
        `# Section 0: Data Merging, Cleaning & Sandbox Lineage (${dataLineageSteps.length} step(s))`,
        `# ----------------------------------------------------------------------------`,
      ];
      for (const st of dataLineageSteps) {
        if (!st || typeof st !== "object") continue;
        if (st.type === "join") {
          const lKeys = (Array.isArray(st.leftOn) && st.leftOn.length ? st.leftOn : (st.keys || [])).map(cleanVar).filter(Boolean);
          const rKeys = (Array.isArray(st.rightOn) && st.rightOn.length ? st.rightOn : lKeys).map(cleanVar).filter(Boolean);
          const rightFile = escQ(st.rightName || (st.tables?.[1]?.name) || "right_table.csv");
          const reader = /\.csv$/i.test(rightFile) ? `readr::read_csv("${rightFile}", show_col_types = FALSE)` : `haven::read_dta("${rightFile}")`;
          const byPairs = lKeys.map((lk, idx) => `"${lk}" = "${rKeys[idx] || lk}"`).join(", ");
          const fn = st.mode === "inner" ? "inner_join" : "left_join";
          if (lKeys.length) {
            lines.push(`df_rhs <- ${reader}`);
            lines.push(`df <- dplyr::${fn}(df, df_rhs, by = c(${byPairs}))`);
          }
        } else if (st.type === "transform") {
          lines.push(`# Transform (${st.sourceName || st.sourceTable || "source"} -> ${st.resultName || st.resultTable || "cleaned"}: ${st.inputRows ?? "?"} -> ${st.outputRows ?? "?"} rows)`);
          const rawList = Array.isArray(st.rawSteps) && st.rawSteps.length ? st.rawSteps : (st.steps || []);
          for (const opObj of rawList) {
            const op = opObj?.op;
            const d = opObj?.detail || opObj;
            if (op === "dropMissing") {
              const cs = (opObj.columns || d?.columns || []).map((c) => `"${cleanVar(c)}"`).filter((c) => c !== '""');
              if (cs.length) lines.push(`df <- df[stats::complete.cases(df[, c(${cs.join(", ")})]), ]`);
            } else if (op === "winsorize") {
              const cs = (opObj.columns || d?.columns || []).map((c) => `"${cleanVar(c)}"`).filter((c) => c !== '""');
              const pct = Number(opObj.pct ?? opObj.lower ?? 0.01) || 0.01;
              if (cs.length) lines.push(`for (v in c(${cs.join(", ")})) { x <- df[[v]]; if (is.numeric(x) && length(unique(na.omit(x))) > 2) { qs <- quantile(x, c(${pct}, ${1 - pct}), na.rm = TRUE); df[[v]] <- pmin(pmax(x, qs[1]), qs[2]) } }`);
            } else if (op === "compute" && (opObj.name || d?.name)) {
              const nm = cleanVar(opObj.name || d?.name);
              const ex = String(opObj.expr || d?.expr || "").replace(/\[([^\]]+)\]/g, "$1").replace(/\bln\(/g, "log(");
              if (nm && ex) lines.push(`df <- dplyr::mutate(df, ${nm} = ${ex})`);
            }
          }
        } else if (st.type === "run_script") {
          lines.push(`# Sandbox Computation [FinSandbox${st.scriptHash ? " #" + st.scriptHash : ""}]: ${st.purpose || "custom script"}`);
          if (Array.isArray(st.emittedTables) && st.emittedTables.length) {
            for (const et of st.emittedTables) {
              const etFile = /\.csv$/i.test(et.name || "") ? et.name : `${et.name || et.id || "sandbox_output"}.csv`;
              lines.push(`# df <- readr::read_csv("${escQ(etFile)}", show_col_types = FALSE)  # derived sandbox table`);
            }
          }
        }
      }
      lines.push(``);
      return lines;
    };

    const renderDataLineagePython = () => {
      if (!dataLineageSteps.length) return [];
      const lines = [
        `# ----------------------------------------------------------------------------`,
        `# Section 0: Data Merging, Cleaning & Sandbox Lineage (${dataLineageSteps.length} step(s))`,
        `# ----------------------------------------------------------------------------`,
      ];
      for (const st of dataLineageSteps) {
        if (!st || typeof st !== "object") continue;
        if (st.type === "join") {
          const lKeys = (Array.isArray(st.leftOn) && st.leftOn.length ? st.leftOn : (st.keys || [])).map(cleanVar).filter(Boolean);
          const rKeys = (Array.isArray(st.rightOn) && st.rightOn.length ? st.rightOn : lKeys).map(cleanVar).filter(Boolean);
          const rightFile = escQ(st.rightName || (st.tables?.[1]?.name) || "right_table.csv");
          const reader = /\.csv$/i.test(rightFile) ? `pd.read_csv("${rightFile}")` : `pd.read_stata("${rightFile}")`;
          const how = st.mode === "inner" ? "inner" : "left";
          if (lKeys.length) {
            lines.push(`df_rhs = ${reader}`);
            lines.push(`df = df.merge(df_rhs, left_on=${JSON.stringify(lKeys)}, right_on=${JSON.stringify(rKeys)}, how="${how}")`);
          }
        } else if (st.type === "transform") {
          lines.push(`# Transform (${st.sourceName || st.sourceTable || "source"} -> ${st.resultName || st.resultTable || "cleaned"}: ${st.inputRows ?? "?"} -> ${st.outputRows ?? "?"} rows)`);
          const rawList = Array.isArray(st.rawSteps) && st.rawSteps.length ? st.rawSteps : (st.steps || []);
          for (const opObj of rawList) {
            const op = opObj?.op;
            const d = opObj?.detail || opObj;
            if (op === "dropColumns" && Array.isArray(opObj.columns)) {
              lines.push(`df = df.drop(columns=${JSON.stringify(opObj.columns.map(cleanVar).filter(Boolean))}, errors="ignore")`);
            } else if (op === "keepColumns" && Array.isArray(opObj.columns)) {
              lines.push(`df = df[${JSON.stringify(opObj.columns.map(cleanVar).filter(Boolean))}]`);
            } else if (op === "rename" && opObj.mapping && typeof opObj.mapping === "object") {
              lines.push(`df = df.rename(columns=${JSON.stringify(opObj.mapping)})`);
            } else if (op === "dropMissing") {
              const cs = (opObj.columns || d?.columns || []).map(cleanVar).filter(Boolean);
              if (cs.length) lines.push(`df = df.dropna(subset=${JSON.stringify(cs)})`);
            } else if (op === "deduplicate") {
              const cs = (opObj.keys || opObj.columns || []).map(cleanVar).filter(Boolean);
              lines.push(cs.length ? `df = df.drop_duplicates(subset=${JSON.stringify(cs)})` : `df = df.drop_duplicates()`);
            } else if (op === "filter" && typeof (opObj.where || d?.where) === "string") {
              const qStr = String(opObj.where || d?.where).replace(/\[([^\]]+)\]/g, "`$1`").replace(/&&/g, " and ").replace(/\|\|/g, " or ");
              lines.push(`df = df.query(${JSON.stringify(qStr)}).copy()`);
            } else if (op === "winsorize") {
              const cs = (opObj.columns || d?.columns || []).map(cleanVar).filter(Boolean);
              const pct = Number(opObj.pct ?? opObj.lower ?? 0.01) || 0.01;
              if (cs.length) {
                lines.push(`for _col in ${JSON.stringify(cs)}:`);
                lines.push(`    if _col in df.columns and pd.api.types.is_numeric_dtype(df[_col]) and df[_col].nunique(dropna=True) > 2:`);
                lines.push(`        _lo, _hi = df[_col].quantile([${pct}, ${1 - pct}])`);
                lines.push(`        df[_col] = df[_col].clip(_lo, _hi)`);
              }
            } else if (op === "compute" && (opObj.name || d?.name)) {
              const nm = cleanVar(opObj.name || d?.name);
              const ex = String(opObj.expr || d?.expr || "").replace(/\[([^\]]+)\]/g, "df[\"$1\"]").replace(/\bln\(/g, "np.log(").replace(/\bsqrt\(/g, "np.sqrt(").replace(/\bexp\(/g, "np.exp(");
              if (nm && ex) lines.push(`df["${nm}"] = ${ex}`);
            } else if (op === "panelOp" && opObj.id && (opObj.kind || d?.kind)) {
              const idC = cleanVar(opObj.id), tmC = cleanVar(opObj.time || "year"), vC = cleanVar(opObj.column || "");
              const outC = cleanVar(opObj.name || d?.name || `${opObj.kind}_${vC}`);
              const pLag = Math.max(1, Math.trunc(Number(opObj.periods) || 1));
              if (idC && tmC) lines.push(`df = df.sort_values(${JSON.stringify([idC, tmC])})`);
              if (opObj.kind === "lag" && vC) lines.push(`df["${outC}"] = df.groupby("${idC}")["${vC}"].shift(${pLag})`);
              else if (opObj.kind === "lead" && vC) lines.push(`df["${outC}"] = df.groupby("${idC}")["${vC}"].shift(-${pLag})`);
              else if (opObj.kind === "diff" && vC) lines.push(`df["${outC}"] = df.groupby("${idC}")["${vC}"].diff(${pLag})`);
              else if (opObj.kind === "groupMean" && vC) lines.push(`df["${outC}"] = df.groupby("${idC}")["${vC}"].transform("mean")`);
            }
          }
        } else if (st.type === "run_script") {
          lines.push(`# Sandbox Computation [FinSandbox${st.scriptHash ? " #" + st.scriptHash : ""}]: ${st.purpose || "custom script"}`);
          if (Array.isArray(st.emittedTables) && st.emittedTables.length) {
            for (const et of st.emittedTables) {
              const etFile = /\.csv$/i.test(et.name || "") ? et.name : `${et.name || et.id || "sandbox_output"}.csv`;
              lines.push(`# df = pd.read_csv("${escQ(etFile)}")  # derived sandbox table (${et.rows ?? "?"} rows)`);
            }
          }
          if (st.code) {
            const snippet = String(st.code).split(/\r?\n/).slice(0, 12).map((l) => `#   ${l.trim()}`).join("\n");
            lines.push(`# Original FinSandbox JS logic snapshot:`, snippet);
          }
        }
      }
      lines.push(``);
      return lines;
    };

    // Normalize & flatten entries into canonical replication specs
    const specs = [];
    const normalizeKind = (m, cfg) => {
      const k = String(m.kind || cfg.model || m.model || m.estimator || m.tool || "ols").trim().toLowerCase();
      if (["gmm", "sys_gmm", "system_gmm", "diff_gmm", "difference_gmm", "dynamic_gmm", "ab_gmm", "xtabond2"].includes(k)) return "gmm";
      if (["bartik", "bartik_iv", "shift_share", "shiftshare", "ssaggregate"].includes(k) || m.betaShock != null || Array.isArray(m.shareCols) || Array.isArray(cfg.shareCols)) return "bartik";
      if (["re", "random_effects", "randomeffects", "panel_re", "xtreg_re"].includes(k)) return "re";
      if (["fd", "first_diff", "first_difference", "panel_fd", "firstdiff"].includes(k)) return "fd";
      if (["tobit", "tobit_reg", "censored"].includes(k)) return "tobit";
      if (["truncreg", "trunc_reg", "truncated"].includes(k)) return "truncreg";
      if (["mlogit", "multinomial", "multinomial_logit", "mnl"].includes(k)) return "mlogit";
      if (["pca", "principal_components", "kmo", "bartlett"].includes(k) || (m.kmo != null && m.bartlettP != null)) return "pca";
      if (["arima", "arma", "ar", "ma", "box_jenkins"].includes(k) || /^arima\(/.test(k)) return "arima";
      if (["dcc_garch", "mgarch", "dcc", "multivariate_garch"].includes(k) || m.dccParams != null) return "dcc_garch";
      if (["johansen", "johansen_cointegration", "vecrank", "vecm"].includes(k) || Array.isArray(m.traceStats)) return "johansen";
      if (["garch_family", "gjr", "tarch", "gjr_garch", "gjr-garch(1,1)", "egarch", "egarch(1,1)", "garch_m", "garch-m(1,1)", "garchm", "igarch", "igarch(1,1)", "asymmetric_garch"].includes(k)) return "garch_family";
      if (["iv", "2sls", "ivreghdfe"].includes(k) || m.firstStage || cfg.iv || m.iv) return "iv";
      if (["csdid", "cs", "callaway_santanna"].includes(k)) return "csdid";
      if (["sunab", "sun_abraham", "iw"].includes(k)) return "sunab";
      if (["bacon", "goodman_bacon", "bacon_decomp"].includes(k)) return "bacon";
      if (["eventstudy", "event_study"].includes(k)) return "eventStudy";
      if (["rdd", "rd", "sharp_rdd", "fuzzy_rdd"].includes(k)) return "rdd";
      if (["synth", "scm", "synthetic_control", "synthcontrol"].includes(k)) return "synth";
      if (["psm", "psmmatch", "matching"].includes(k)) return "psm";
      if (["ebalance", "entropybalance", "ebal"].includes(k)) return "ebalance";
      if (["logit", "logistic"].includes(k)) return "logit";
      if (k === "probit") return "probit";
      if (["ppml", "poisson", "poisson_pml"].includes(k)) return "ppml";
      if (["var", "svar", "irf", "fevd"].includes(k) || (Array.isArray(m.vars) && m.vars.length >= 2)) return "var";
      if (["quantile", "qreg", "qr", "lad"].includes(k) || (Array.isArray(m.taus) && m.taus.length)) return "quantile";
      if (["cox", "coxph", "cox_ph", "survival"].includes(k) || m.cIndex != null || m.concordance != null) return "cox";
      if (["famamacbeth", "fama_macbeth", "fm"].includes(k)) return "famaMacBeth";
      if (["garch", "garch11", "garch(1,1)"].includes(k)) return "garch";
      if (["cointegration", "englegranger", "eg", "ecm"].includes(k)) return "cointegration";
      if (["ri", "ritest", "randomization_inference", "randomizationinference", "permutation", "fisher"].includes(k)) return "ri";
      if (["power", "mde", "power_mde", "powermde"].includes(k)) return "power";
      if (["timeseries", "tsdiagnostics", "factormodel"].includes(k)) return "timeseries";
      return "ols";
    };

    const extractSpec = (m, parent = null) => {
      const cfg = (m.settings && typeof m.settings === "object")
        ? m.settings
        : (m.parameters && typeof m.parameters === "object" ? m.parameters : {});
      const pCfg = (parent?.settings && typeof parent.settings === "object")
        ? parent.settings
        : (parent?.parameters && typeof parent.parameters === "object" ? parent.parameters : {});
      const kind = normalizeKind(m, { ...pCfg, ...cfg });
      const y = cleanVar(cfg.y ?? m.y ?? pCfg.y ?? parent?.y ?? m.outcome ?? "y");
      const xList = [...new Set([...toList(cfg.x ?? m.x ?? pCfg.x ?? parent?.x ?? m.treatment ?? cfg.treatment ?? m.treatmentCol)])];
      const rawCtrlList = toList(cfg.controls ?? m.controls ?? pCfg.controls ?? parent?.controls);
      const rawCovList = toList(cfg.covariates ?? m.covariates ?? pCfg.covariates ?? parent?.covariates);
      const controls = [...new Set([...rawCtrlList])].filter((c) => !xList.includes(c));
      const covariates = [...new Set([...(rawCovList.length ? rawCovList : rawCtrlList)])].filter((c) => !xList.includes(c));
      const entity = cleanVar(cfg.idCol ?? cfg.entity ?? cfg.entityCol ?? m.entityCol ?? m.idCol ?? m.entity ?? pCfg.idCol ?? pCfg.entity ?? "");
      const time = cleanVar(cfg.timeCol ?? cfg.time ?? m.timeCol ?? m.time ?? pCfg.timeCol ?? pCfg.time ?? "");
      const entityFE = Boolean(cfg.entityFE ?? m.entityFE ?? (entity && (kind === "ols" || kind === "iv" || kind === "ppml" || kind === "gmm")));
      const timeFE = Boolean(cfg.timeFE ?? m.timeFE ?? (time && (kind === "ols" || kind === "iv" || kind === "ppml")));
      const extraFE = [...new Set([...(Array.isArray(cfg.extraFE) ? cfg.extraFE : (Array.isArray(m.extraFE) ? m.extraFE : []))])].map((s) => String(s || "").trim()).filter(Boolean);
      const clusters = [...new Set([...toList(cfg.clusterCol ?? cfg.cluster ?? m.clusterCol ?? m.cluster ?? pCfg.clusterCol ?? pCfg.cluster)])];
      const seType = String(cfg.seType ?? m.seType ?? (clusters.length >= 2 ? "twoway" : clusters.length === 1 ? "cluster" : "hc1")).trim().toLowerCase();
      const ivs = [...new Set([...toList(cfg.iv ?? m.iv ?? m.instruments ?? m.firstStage?.instruments)])];
      const expected0 = Array.isArray(m.expected) && m.expected[0] ? m.expected[0] : null;
      const firstTerm = Array.isArray(m.terms) ? (m.terms.find((t) => t.name === xList[0] || t.name === `L.${y}`) || m.terms.find((t) => t.name !== "(Intercept)") || m.terms[0]) : null;
      const coef = m.coefficient ?? m.observedCoef ?? m.xTerm?.coef ?? m.tau ?? m.att?.coef ?? (typeof m.att === "number" ? m.att : null) ?? m.attOverall ?? m.avgPostGap ?? m.gamma ?? firstTerm?.coef ?? expected0?.coefficient ?? null;
      const se = m.se ?? m.convSe ?? m.xTerm?.se ?? m.att?.se ?? m.attSe ?? firstTerm?.se ?? expected0?.se ?? null;
      const n = m.n ?? m.nObs ?? m.totalN ?? m.complete ?? m.nEffective ?? m.tEffective ?? expected0?.n ?? null;
      const p = m.p ?? m.riPValue ?? m.xTerm?.p ?? m.pValue ?? m.placeboP ?? firstTerm?.p ?? null;
      const label = String(m.label || m.id || `${kind.toUpperCase()} (${y})`).trim();

      return {
        kind,
        label,
        y,
        x: xList,
        controls,
        covariates,
        entity,
        time,
        entityFE,
        timeFE,
        extraFE,
        clusters,
        seType,
        winsorPct: Number(cfg.winsorPct ?? m.winsorPct ?? 0) || 0,
        weights: cleanVar(cfg.weightCol ?? cfg.weights ?? m.weightCol ?? ""),
        ivs,
        treatment: cleanVar(cfg.treatment ?? m.treatment ?? m.treatmentCol ?? xList[0] ?? "treated"),
        eventTime: cleanVar(cfg.eventTime ?? cfg.eventTimeCol ?? m.eventTimeCol ?? m.eventTime ?? "g"),
        cutoff: Number.isFinite(Number(m.cutoff ?? cfg.cutoff)) ? Number(m.cutoff ?? cfg.cutoff) : 0,
        bandwidth: Number.isFinite(Number(m.bandwidth ?? m.optimalBandwidth ?? cfg.bandwidth)) ? Number(m.bandwidth ?? m.optimalBandwidth ?? cfg.bandwidth) : null,
        poly: Number.isFinite(Number(m.poly ?? cfg.poly)) ? Number(m.poly ?? cfg.poly) : 1,
        kernel: String(m.kernel ?? cfg.kernel ?? "triangular").toLowerCase(),
        fuzzy: Boolean(m.fuzzy ?? cfg.treatCol ?? m.treatCol),
        treatCol: cleanVar(cfg.treatCol ?? m.treatCol ?? ""),
        treatedUnit: m.treatedUnit ?? cfg.treatedUnit ?? "1",
        treatmentTime: m.treatmentTime ?? cfg.treatmentTime ?? 2018,
        vars: toList(m.vars ?? cfg.vars ?? m.varSummary?.vars),
        lags: Number(m.lags ?? cfg.lags ?? m.varSummary?.lags ?? 1) || 1,
        horizon: Number(m.horizon ?? cfg.horizon ?? 10) || 10,
        taus: Array.isArray(m.taus) && m.taus.length ? m.taus.map(Number).filter(Number.isFinite) : (Number.isFinite(Number(m.tau ?? cfg.tau)) ? [Number(m.tau ?? cfg.tau)] : [0.25, 0.5, 0.75]),
        duration: cleanVar(m.duration ?? cfg.duration ?? m.timeCol ?? y ?? "duration"),
        event: cleanVar(m.event ?? cfg.event ?? m.statusCol ?? "event"),
        variant: String(m.variant ?? cfg.variant ?? parent?.variant ?? "system").toLowerCase(),
        maxInstrumentLag: m.maxInstrumentLag ?? cfg.maxInstrumentLag ?? 4,
        collapse: (m.collapse ?? cfg.collapse) !== false,
        twoStep: (m.twoStep ?? cfg.twoStep) !== false,
        timeDummies: Boolean(m.timeDummies ?? cfg.timeDummies),
        hacLags: Number(m.hacLags ?? cfg.hacLags ?? 4) || 4,
        // Benchmarks from Findex
        coef: Number.isFinite(Number(coef)) ? Number(coef) : null,
        se: Number.isFinite(Number(se)) ? Number(se) : null,
        n: Number.isFinite(Number(n)) ? Number(n) : null,
        p: Number.isFinite(Number(p)) ? Number(p) : null,
        firstStageF: Number.isFinite(Number(m.firstStageF ?? m.firstStage?.f)) ? Number(m.firstStageF ?? m.firstStage?.f) : null,
        gamma: Number.isFinite(Number(m.gamma ?? parent?.gamma)) ? Number(m.gamma ?? parent?.gamma) : null,
        ar1P: Number.isFinite(Number(m.ar1P ?? parent?.ar1P)) ? Number(m.ar1P ?? parent?.ar1P) : null,
        ar2P: Number.isFinite(Number(m.ar2P ?? parent?.ar2P)) ? Number(m.ar2P ?? parent?.ar2P) : null,
        hansenP: Number.isFinite(Number(m.hansenP ?? parent?.hansenP)) ? Number(m.hansenP ?? parent?.hansenP) : null,
        instrumentCount: Number.isFinite(Number(m.instrumentCount ?? parent?.instrumentCount)) ? Number(m.instrumentCount ?? parent?.instrumentCount) : null,
        cIndex: Number.isFinite(Number(m.cIndex ?? m.concordance ?? parent?.cIndex)) ? Number(m.cIndex ?? m.concordance ?? parent?.cIndex) : null,
        preRmspe: Number.isFinite(Number(m.preRmspe)) ? Number(m.preRmspe) : null,
        maxEigenModulus: Number.isFinite(Number(m.maxEigenModulus ?? m.varSummary?.maxEigenModulus)) ? Number(m.maxEigenModulus ?? m.varSummary?.maxEigenModulus) : null,
        treat: cleanVar(cfg.treat ?? m.treat ?? cfg.treatment ?? m.treatment ?? xList[0] ?? "treat"),
        feList: [...new Set([...toList(cfg.fe ?? m.fe), ...(entityFE && entity ? [entity] : []), ...(timeFE && time ? [time] : []), ...extraFE])],
        nPerms: Number(cfg.nPerms ?? m.nPerms ?? 300) || 300,
        seed: Number(cfg.seed ?? m.seed ?? 42) || 42,
        riPValue: Number.isFinite(Number(m.riPValue)) ? Number(m.riPValue) : null,
        convP: Number.isFinite(Number(m.convP)) ? Number(m.convP) : null,
        deff: Number.isFinite(Number(m.deff)) ? Number(m.deff) : null,
        mdeVal: Number.isFinite(Number(m.mde)) ? Number(m.mde) : null,
        exPostPower: Number.isFinite(Number(m.exPostPower)) ? Number(m.exPostPower) : null,
        requiredN: Number.isFinite(Number(m.requiredN)) ? Number(m.requiredN) : null,
        icc: Number.isFinite(Number(m.icc ?? cfg.icc)) ? Number(m.icc ?? cfg.icc) : 0,
        r2Power: Number.isFinite(Number(m.r2 ?? cfg.r2)) ? Number(m.r2 ?? cfg.r2) : 0,
        alphaPower: Number.isFinite(Number(m.alpha ?? cfg.alpha)) ? Number(m.alpha ?? cfg.alpha) : 0.05,
        targetPower: Number.isFinite(Number(m.targetPower ?? m.power ?? cfg.power)) ? Number(m.targetPower ?? m.power ?? cfg.power) : 0.80,
        treatShare: Number.isFinite(Number(m.treatShare ?? cfg.treatShare)) ? Number(m.treatShare ?? cfg.treatShare) : 0.5,
        outcomeSd: Number.isFinite(Number(m.outcomeSd ?? cfg.outcomeSd)) && Number(m.outcomeSd ?? cfg.outcomeSd) > 0 ? Number(m.outcomeSd ?? cfg.outcomeSd) : 1,
        // Stage 2 v5.1 Econometrics fields (RE, FD, Tobit, TruncReg, MLogit, Bartik, PCA, ARIMA, GARCH-Family, DCC-GARCH)
        lower: (m.lower ?? cfg.lower ?? cfg.ll) != null && Number.isFinite(Number(m.lower ?? cfg.lower ?? cfg.ll)) ? Number(m.lower ?? cfg.lower ?? cfg.ll) : 0,
        upper: (m.upper ?? cfg.upper ?? cfg.ul) != null && Number.isFinite(Number(m.upper ?? cfg.upper ?? cfg.ul)) ? Number(m.upper ?? cfg.upper ?? cfg.ul) : null,
        baseCategory: m.baseCategory ?? cfg.baseCategory ?? cfg.baseOutcome ?? null,
        shareCols: toList(m.shareCols ?? cfg.shareCols),
        pcaVars: toList(m.variables ?? cfg.columns ?? m.columns ?? cfg.vars ?? m.vars),
        arimaOrder: Array.isArray(m.order) && m.order.length === 3
          ? m.order.map((v) => Math.max(0, Math.trunc(Number(v) || 0)))
          : [Math.max(0, Math.trunc(Number(m.p ?? cfg.p ?? 1) || 0)), Math.max(0, Math.trunc(Number(m.d ?? cfg.d ?? 0) || 0)), Math.max(0, Math.trunc(Number(m.q ?? cfg.q ?? 0) || 0))],
        garchVariant: (() => {
          const v = String(m.variant ?? cfg.variant ?? m.kind ?? m.model ?? "gjr").toLowerCase().replace(/[-\s]/g, "_");
          if (v.includes("egarch")) return "egarch";
          if (v.includes("garch_m") || v.includes("garchm")) return "garch_m";
          if (v.includes("igarch")) return "igarch";
          if (v.includes("tarch") || v.includes("gjr")) return "gjr";
          return "gjr";
        })(),
        sigma: Number.isFinite(Number(m.sigma)) ? Number(m.sigma) : null,
        scaleFactor: Number.isFinite(Number(m.scaleFactor)) ? Number(m.scaleFactor) : null,
        betaShock: Number.isFinite(Number(m.betaShock)) ? Number(m.betaShock) : null,
        kmo: Number.isFinite(Number(m.kmo)) ? Number(m.kmo) : null,
        bartlettP: Number.isFinite(Number(m.bartlettP)) ? Number(m.bartlettP) : null,
        dccA: Number.isFinite(Number(m.dccA ?? m.dccParams?.a)) ? Number(m.dccA ?? m.dccParams?.a) : null,
        dccB: Number.isFinite(Number(m.dccB ?? m.dccParams?.b)) ? Number(m.dccB ?? m.dccParams?.b) : null,
        garchGamma: Number.isFinite(Number(m.gamma ?? m.params?.gamma)) ? Number(m.gamma ?? m.params?.gamma) : null,
        persistence: Number.isFinite(Number(m.persistence)) ? Number(m.persistence) : null,
      };
    };

    for (const item of rawItems) {
      const kGuess = normalizeKind(item, item.settings || item.parameters || {});
      if (kGuess !== "quantile" && Array.isArray(item.models) && item.models.length && !Array.isArray(item.terms) && item.coefficient == null && item.gamma == null) {
        for (const child of item.models) {
          if (child && typeof child === "object") specs.push(extractSpec(child, item));
        }
      } else {
        specs.push(extractSpec(item, null));
      }
    }

    // Helper for benchmark comment string
    const benchText = (s) => {
      const parts = [];
      if (s.coef != null) parts.push(`coef=${fmtNum(s.coef, 5)}`);
      if (s.se != null) parts.push(`se=${fmtNum(s.se, 5)}`);
      if (s.n != null) parts.push(`N=${Math.round(s.n)}`);
      if (s.firstStageF != null) parts.push(`1stStageF=${fmtNum(s.firstStageF, 2)}`);
      if (s.gamma != null) parts.push(`L.y=${fmtNum(s.gamma, 5)}`);
      if (s.ar2P != null) parts.push(`AR2_p=${fmtNum(s.ar2P, 4)}`);
      if (s.hansenP != null) parts.push(`Hansen_p=${fmtNum(s.hansenP, 4)}`);
      if (s.cIndex != null) parts.push(`C_index=${fmtNum(s.cIndex, 4)}`);
      if (s.bandwidth != null) parts.push(`h=${fmtNum(s.bandwidth, 4)}`);
      if (s.preRmspe != null) parts.push(`preRMSPE=${fmtNum(s.preRmspe, 4)}`);
      if (s.maxEigenModulus != null) parts.push(`maxEig=${fmtNum(s.maxEigenModulus, 4)}`);
      if (s.riPValue != null) parts.push(`RI_p=${fmtNum(s.riPValue, 4)}`);
      if (s.convP != null) parts.push(`conv_p=${fmtNum(s.convP, 4)}`);
      if (s.deff != null) parts.push(`DEFF=${fmtNum(s.deff, 3)}`);
      if (s.mdeVal != null) parts.push(`MDE=${fmtNum(s.mdeVal, 4)}`);
      if (s.exPostPower != null) parts.push(`power=${fmtNum(s.exPostPower, 4)}`);
      if (s.sigma != null) parts.push(`sigma=${fmtNum(s.sigma, 4)}`);
      if (s.scaleFactor != null) parts.push(`Phi(z)=${fmtNum(s.scaleFactor, 4)}`);
      if (s.betaShock != null) parts.push(`beta_BHJ=${fmtNum(s.betaShock, 5)}`);
      if (s.kmo != null) parts.push(`KMO=${fmtNum(s.kmo, 4)}`);
      if (s.bartlettP != null) parts.push(`Bartlett_p=${fmtNum(s.bartlettP, 4)}`);
      if (s.dccA != null && s.dccB != null) parts.push(`DCC(a=${fmtNum(s.dccA, 3)},b=${fmtNum(s.dccB, 3)})`);
      if (s.persistence != null) parts.push(`persist=${fmtNum(s.persistence, 4)}`);
      return parts.length ? parts.join(" | ") : "verify against Findex ledger output";
    };

    /* ---------- 1. STATA (.do) GENERATOR ---------- */
    const buildStata = () => {
      const out = [
        `* ============================================================================`,
        `* ${title}`,
        `* Generated by Findex Verified Academic Replication Package Exporter (Stata 17+)`,
        `* Dataset: ${datasetName} | Models: ${specs.length}`,
        `* ============================================================================`,
        `version 17`,
        `clear all`,
        `set more off`,
        `set seed 20250101`,
        ``,
        `* Required community packages (uncomment if not yet installed):`,
        `* ssc install reghdfe, replace`,
        `* ssc install ftools, replace`,
        `* ssc install ivreghdfe, replace`,
        `* ssc install xtabond2, replace`,
        `* ssc install csdid, replace`,
        `* ssc install rdrobust, replace`,
        `* ssc install synth, replace`,
        `* ssc install ppmlhdfe, replace`,
        ``,
        isCsv
          ? `import delimited "${escQ(datasetName)}", clear varnames(1)`
          : `use "${escQ(datasetName)}", clear`,
        ``,
        ...renderDataLineageStata(),
      ];

      if (!specs.length) {
        out.push(
          `* No empirical models were supplied in this export.`,
          `* Example TWFE baseline:`,
          `* reghdfe y x ctrl1 ctrl2, absorb(firm_id year) vce(cluster firm_id)`
        );
        return out.join("\n") + "\n";
      }

      specs.forEach((s, idx) => {
        const num = idx + 1;
        const rhs = [...s.x, ...s.controls].join(" ");
        const feTerms = [
          ...(s.entityFE && s.entity ? [s.entity] : []),
          ...(s.timeFE && s.time ? [s.time] : []),
          ...s.extraFE,
        ];
        const vceOpt = s.clusters.length >= 1
          ? `vce(cluster ${s.clusters.join(" ")})`
          : (s.seType === "classical" ? "" : "vce(robust)");
        const vce1Opt = s.clusters.length >= 1
          ? `vce(cluster ${s.clusters[0]})`
          : (s.seType === "classical" ? "" : "vce(robust)");
        const wtOpt = s.weights ? `[aw=${s.weights}]` : "";

        out.push(`* ----------------------------------------------------------------------------`);
        out.push(`* Model ${num}: ${s.label} [${s.kind}]`);
        out.push(`* Findex benchmark: ${benchText(s)}`);
        out.push(`* ----------------------------------------------------------------------------`);

        const needWinsor = s.winsorPct > 0 && ["ols", "iv", "logit", "probit", "ppml", "eventStudy", "quantile"].includes(s.kind);
        if (needWinsor) {
          const wVars = [...new Set([s.y, ...s.x, ...s.controls])].filter(Boolean);
          const pLo = Number((s.winsorPct * 100).toFixed(2)), pHi = Number(((1 - s.winsorPct) * 100).toFixed(2));
          out.push(`preserve`);
          out.push(`* Winsorize continuous variables at ${pLo}% / ${pHi}%`);
          out.push(`foreach v of varlist ${wVars.join(" ")} {`);
          out.push(`    quietly summarize \`v'`);
          out.push(`    if r(min) < 0 | r(max) > 1 {`);
          out.push(`        quietly _pctile \`v', p(${pLo} ${pHi})`);
          out.push(`        quietly replace \`v' = r(r1) if \`v' < r(r1) & !missing(\`v')`);
          out.push(`        quietly replace \`v' = r(r2) if \`v' > r(r2) & !missing(\`v')`);
          out.push(`    }`);
          out.push(`}`);
        }

        if (s.kind === "ols") {
          if (feTerms.length || s.clusters.length >= 2) {
            const absPart = feTerms.length ? `absorb(${feTerms.join(" ")})` : "noabsorb";
            out.push(`reghdfe ${s.y} ${rhs}${wtOpt ? " " + wtOpt : ""}, ${absPart} ${vceOpt}`.replace(/\s+/g, " ").trim());
          } else {
            out.push(`reg ${s.y} ${rhs}${wtOpt ? " " + wtOpt : ""}${vceOpt ? `, ${vceOpt}` : ""}`.replace(/\s+/g, " ").trim());
          }
          if (s.coef != null && s.x[0]) {
            out.push(`assert abs(_b[${s.x[0]}] - (${fmtNum(s.coef, 6)})) < 1e-2`);
          }
        } else if (s.kind === "iv") {
          const endog = s.x[0] || "x";
          const exog = [...s.x.slice(1), ...s.controls].join(" ");
          const ivStr = s.ivs.length ? s.ivs.join(" ") : "z";
          if (feTerms.length || s.clusters.length >= 2) {
            const absPart = feTerms.length ? `absorb(${feTerms.join(" ")})` : "noabsorb";
            const ivVce = s.clusters.length ? `cluster(${s.clusters.join(" ")})` : (s.seType === "classical" ? "" : "robust");
            out.push(`ivreghdfe ${s.y} ${exog} (${endog} = ${ivStr}), ${absPart} ${ivVce} first`.replace(/\s+/g, " ").trim());
          } else {
            out.push(`ivregress 2sls ${s.y} ${exog} (${endog} = ${ivStr}), ${vceOpt ? `${vceOpt} ` : ""}first`.replace(/\s+/g, " ").trim());
          }
          if (s.coef != null) out.push(`assert abs(_b[${endog}] - (${fmtNum(s.coef, 6)})) < 1e-2`);
        } else if (s.kind === "gmm") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const lagSpec = s.lags > 1 ? `L(1/${s.lags}).${s.y}` : `L.${s.y}`;
          const minGmmLag = s.lags + 1;
          const maxLag = s.maxInstrumentLag != null ? s.maxInstrumentLag : ".";
          const colOpt = s.collapse ? " collapse" : "";
          const stepOpt = s.twoStep ? "twostep robust" : "onestep robust";
          const eqOpt = s.variant === "difference" ? "noleveleq" : "";
          const tdStr = s.timeDummies ? `i.${tm}` : "";
          const ivXRegs = [...s.x, ...s.controls].join(" ");
          const ivXOpt = ivXRegs ? `iv(${ivXRegs}, eq(diff))` : "";
          const ivTdOpt = s.timeDummies ? `iv(i.${tm})` : "";
          out.push(`xtset ${id} ${tm}`);
          out.push(`xtabond2 ${s.y} ${lagSpec} ${rhs} ${tdStr}, gmm(${s.y}, lag(${minGmmLag} ${maxLag})${colOpt}) ${ivXOpt} ${ivTdOpt} ${eqOpt} ${stepOpt} small`.replace(/\s+/g, " ").trim());
          if (s.gamma != null) out.push(`* assert abs(_b[L.${s.y}] - (${fmtNum(s.gamma, 6)})) < 5e-2`);
          out.push(`* Diagnostics target: AR(2) p = ${fmtNum(s.ar2P, 4) ?? "N/A"}, Hansen J p = ${fmtNum(s.hansenP, 4) ?? "N/A"}, Instruments = ${s.instrumentCount ?? "N/A"}`);
        } else if (s.kind === "csdid") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`csdid ${s.y} ${s.controls.join(" ")}, ivar(${id}) time(${tm}) gvar(${g}) method(dripw)`.replace(/\s+/g, " ").trim());
          out.push(`estat simple`);
          if (s.coef != null) out.push(`* Findex ATT benchmark: ${fmtNum(s.coef, 6)}`);
        } else if (s.kind === "sunab") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`gen _never = (${g} == 0 | missing(${g}))`);
          out.push(`* Requires lead/lag indicator variables rel_* around ${g}; install eventstudyinteract`);
          out.push(`eventstudyinteract ${s.y} rel_* ${s.controls.join(" ")}, cohort(${g}) control_cohort(_never) absorb(${id} ${tm}) vce(cluster ${s.clusters[0] || id})`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "bacon") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`xtset ${id} ${tm}`);
          out.push(`bacondecomp ${s.y} ${s.treatment}, ddetail`);
        } else if (s.kind === "eventStudy") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`capture drop _rel_ev`);
          out.push(`gen _rel_ev = ${tm} - ${g} + 100 if !missing(${g}) & ${g} > 0`);
          out.push(`replace _rel_ev = 99 if missing(_rel_ev)`);
          out.push(`reghdfe ${s.y} ib99._rel_ev ${s.controls.join(" ")}, absorb(${id} ${tm}) ${vceOpt || `vce(cluster ${id})`}`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "rdd") {
          const xCol = s.x[0] || "running_var";
          const bwOpt = s.bandwidth != null ? `h(${fmtNum(s.bandwidth, 4)})` : "";
          const fzOpt = s.fuzzy && s.treatCol ? `fuzzy(${s.treatCol})` : "";
          out.push(`rdrobust ${s.y} ${xCol}, c(${s.cutoff}) p(${s.poly}) kernel(${s.kernel}) ${bwOpt} ${fzOpt}`.replace(/\s+/g, " ").trim());
          out.push(`rddensity ${xCol}, c(${s.cutoff})`);
          if (s.coef != null) out.push(`* Findex RDD tau benchmark: ${fmtNum(s.coef, 6)}`);
        } else if (s.kind === "synth") {
          const id = s.entity || "unit_id";
          const tm = s.time || "year";
          const covs = s.covariates.length ? s.covariates.join(" ") : s.y;
          out.push(`tsset ${id} ${tm}`);
          out.push(`synth ${s.y} ${covs}, trunit(${s.treatedUnit}) trperiod(${s.treatmentTime}) nested`);
        } else if (s.kind === "psm") {
          const covs = s.covariates.length ? s.covariates.join(" ") : (s.x.slice(1).join(" ") || "x1");
          out.push(`teffects psmatch (${s.y}) (${s.treatment} ${covs}, logit), atet`);
        } else if (s.kind === "ebalance") {
          const covs = s.covariates.length ? s.covariates.join(" ") : (s.x.slice(1).join(" ") || "x1");
          out.push(`ebalance ${s.treatment} ${covs}, targets(1)`);
          out.push(`reghdfe ${s.y} ${s.treatment} ${s.controls.join(" ")} [pweight=_webal], ${feTerms.length ? `absorb(${feTerms.join(" ")})` : "noabsorb"} ${vceOpt}`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "logit" || s.kind === "probit") {
          out.push(`${s.kind} ${s.y} ${rhs}${vce1Opt ? `, ${vce1Opt}` : ""}`.replace(/\s+/g, " ").trim());
          out.push(`margins, dydx(*)`);
          if (s.coef != null && s.x[0]) out.push(`assert abs(_b[${s.x[0]}] - (${fmtNum(s.coef, 6)})) < 1e-2`);
        } else if (s.kind === "ppml") {
          out.push(`ppmlhdfe ${s.y} ${rhs}, ${feTerms.length ? `absorb(${feTerms.join(" ")})` : "noabsorb"} ${vceOpt}`.replace(/\s+/g, " ").trim());
          if (s.coef != null && s.x[0]) out.push(`assert abs(_b[${s.x[0]}] - (${fmtNum(s.coef, 6)})) < 1e-2`);
        } else if (s.kind === "var") {
          const vStr = (s.vars.length ? s.vars : [s.y, ...s.x]).join(" ");
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`var ${vStr}, lags(1/${s.lags})`);
          out.push(`varstable`);
          out.push(`vargranger`);
          out.push(`irf create var_m${num}, step(${s.horizon}) set(findex_irf, replace)`);
          out.push(`irf table oirf fevd, irf(var_m${num})`);
        } else if (s.kind === "quantile") {
          const qStr = s.taus.map((q) => Number(q).toFixed(2)).join(" ");
          out.push(`sqreg ${s.y} ${rhs}, quantiles(${qStr}) reps(200)`);
        } else if (s.kind === "cox") {
          out.push(`stset ${s.duration}, failure(${s.event}==1)`);
          out.push(`stcox ${rhs}, nohr breslow ${vce1Opt}`.replace(/\s+/g, " ").trim());
          out.push(`estat concordance`);
          if (s.coef != null && s.x[0]) out.push(`assert abs(_b[${s.x[0]}] - (${fmtNum(s.coef, 6)})) < 1e-2`);
        } else if (s.kind === "famaMacBeth") {
          const id = s.entity || "asset_id";
          const tm = s.time || "month";
          out.push(`xtset ${id} ${tm}`);
          out.push(`xtfmb ${s.y} ${rhs}, lag(${s.hacLags})`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "re") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`xtset ${id} ${tm}`);
          out.push(`xtreg ${s.y} ${rhs}, re ${vce1Opt}`.replace(/\s+/g, " ").trim());
          out.push(`xttest0`);
          out.push(`* Compare against FE via Hausman (1978):`);
          out.push(`* quietly xtreg ${s.y} ${rhs}, fe`);
          out.push(`* estimates store fe_m${num}`);
          out.push(`* quietly xtreg ${s.y} ${rhs}, re`);
          out.push(`* estimates store re_m${num}`);
          out.push(`* hausman fe_m${num} re_m${num}`);
        } else if (s.kind === "fd") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const dRhs = [...s.x, ...s.controls].map((v) => `D.${v}`).join(" ");
          const tdOpt = s.timeFE ? ` i.${tm}` : "";
          out.push(`xtset ${id} ${tm}`);
          out.push(`reg D.${s.y} ${dRhs}${tdOpt}, noconstant ${vce1Opt || `vce(cluster ${id})`}`.replace(/\s+/g, " ").trim());
          out.push(`* Wooldridge (2002) panel AR(1) serial correlation test (ssc install xtserial):`);
          out.push(`* xtserial ${s.y} ${rhs}`);
        } else if (s.kind === "tobit") {
          const llOpt = s.lower != null ? `ll(${s.lower})` : "";
          const ulOpt = s.upper != null ? `ul(${s.upper})` : "";
          const loLim = s.lower != null ? s.lower : ".";
          const hiLim = s.upper != null ? s.upper : ".";
          out.push(`tobit ${s.y} ${rhs}, ${llOpt} ${ulOpt} ${vce1Opt}`.replace(/\s+/g, " ").trim());
          out.push(`* Unconditional ME dE[y|x]/dx = Phi(z)*beta (NOT raw latent beta!):`);
          out.push(`margins, dydx(*) predict(ystar(${loLim}, ${hiLim}))`);
          out.push(`* Conditional-on-positive ME dE[y|y>${s.lower ?? 0}, x]/dx:`);
          out.push(`margins, dydx(*) predict(e(${loLim}, ${hiLim}))`);
        } else if (s.kind === "truncreg") {
          const llOpt = s.lower != null ? `ll(${s.lower})` : "";
          const ulOpt = s.upper != null ? `ul(${s.upper})` : "";
          out.push(`truncreg ${s.y} ${rhs}, ${llOpt} ${ulOpt}`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "mlogit") {
          const baseOpt = s.baseCategory != null ? `baseoutcome(${s.baseCategory})` : "";
          out.push(`mlogit ${s.y} ${rhs}, ${baseOpt} rrr`.replace(/\s+/g, " ").trim());
          out.push(`* Average Marginal Effects (check for category sign reversals vs RRR!):`);
          out.push(`margins, dydx(*)`);
        } else if (s.kind === "bartik") {
          const endog = s.x[0] || "x";
          const ctrlStr = s.controls.join(" ");
          const shStr = s.shareCols.length ? s.shareCols.join(" ") : "s_*";
          out.push(`* Borusyak-Hull-Jaravel (2021 ReStud) shock-level Bartik SSIV equivalence (ssc install ssaggregate, replace)`);
          out.push(`* ssaggregate ${s.y} ${endog} ${ctrlStr}, n(industry_id) s(${shStr}) sfilename(shares_long.dta)`);
          out.push(`* ivreg2 ${s.y} (${endog} = g_shock) [aw=s_n], robust`);
          out.push(`* Findex BHJ shock-level benchmark: ${benchText(s)}`);
        } else if (s.kind === "pca") {
          const pVars = (s.pcaVars.length ? s.pcaVars : [...s.x, ...s.controls]).join(" ") || "x1 x2 x3";
          out.push(`factor ${pVars}, pcf`);
          out.push(`estat kmo`);
          out.push(`* ssc install factortest, replace  (Bartlett sphericity test)`);
          out.push(`factortest ${pVars}`);
          out.push(`pca ${pVars}, mineigen(1)`);
          out.push(`predict pc1, score`);
        } else if (s.kind === "arima") {
          const [pOrd, dOrd, qOrd] = s.arimaOrder;
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`arima ${s.y}, arima(${pOrd}, ${dOrd}, ${qOrd})`);
          out.push(`estat aroots`);
          out.push(`predict _res_m${num}, residuals`);
          out.push(`wntestq _res_m${num}`);
        } else if (s.kind === "garch_family") {
          if (s.time) out.push(`tsset ${s.time}`);
          if (s.garchVariant === "egarch") {
            out.push(`* EGARCH(1,1): leverage effect requires earch (gamma) < 0`);
            out.push(`arch ${s.y}, earch(1) egarch(1)`);
          } else if (s.garchVariant === "garch_m") {
            out.push(`arch ${s.y}, arch(1) garch(1) archm archmexp(sqrt(X))`);
          } else if (s.garchVariant === "igarch") {
            out.push(`constraint 1 [ARCH]L1.arch + [ARCH]L1.garch = 1`);
            out.push(`arch ${s.y}, arch(1) garch(1) constraints(1)`);
          } else {
            out.push(`* GJR-GARCH / T-ARCH(1,1): leverage effect requires tarch (gamma) > 0; stationarity alpha + 0.5*gamma + beta < 1`);
            out.push(`arch ${s.y}, arch(1) garch(1) tarch(1)`);
          }
        } else if (s.kind === "dcc_garch") {
          const vStr = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).join(" ");
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`mgarch dcc (${vStr} = ), arch(1) garch(1)`);
          out.push(`predict H_*, variance dynamic(.)`);
        } else if (s.kind === "garch") {
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`arch ${s.y}, arch(1) garch(1)`);
        } else if (s.kind === "johansen") {
          const vStr = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).join(" ");
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`vecrank ${vStr}, lags(${Math.max(2, s.lags || 2)}) trend(constant) max`);
          out.push(`vec ${vStr}, lags(${Math.max(2, s.lags || 2)}) rank(1)`);
        } else if (s.kind === "cointegration") {
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`egranger ${s.y} ${rhs}, ecm`.replace(/\s+/g, " ").trim());
        } else if (s.kind === "ri") {
          const dVar = s.treat || s.x[0] || "treat";
          const ctrlStr = s.controls.filter((c) => c !== dVar).join(" ");
          const clOpt = s.clusters.length ? `cluster(${s.clusters[0]})` : "";
          const cmd = s.feList.length
            ? `reghdfe ${s.y} ${dVar} ${ctrlStr}, absorb(${s.feList.join(" ")})`
            : `reg ${s.y} ${dVar} ${ctrlStr}`;
          out.push(`* ssc install ritest, replace  (Young 2019 QJE Randomization Inference)`);
          out.push(`ritest ${dVar} _b[${dVar}], reps(${s.nPerms}) ${clOpt} seed(${s.seed}): ${cmd}`.replace(/\s+/g, " ").trim());
          if (s.riPValue != null) out.push(`* Findex RI benchmark: obs_coef=${fmtNum(s.coef, 5) ?? "N/A"}, RI_p=${fmtNum(s.riPValue, 4)}, conv_p=${fmtNum(s.convP, 4) ?? "N/A"}`);
        } else if (s.kind === "power") {
          const ratioStr = s.treatShare > 0 && s.treatShare < 1 ? `nratio(${fmtNum(s.treatShare / (1 - s.treatShare), 4)})` : "";
          out.push(`* Cluster-adjusted Power / MDE benchmark (DEFF = ${fmtNum(s.deff, 3) ?? "1.000"}, ICC = ${fmtNum(s.icc, 3)}, R2 = ${fmtNum(s.r2Power, 3)})`);
          out.push(`power twomeans 0 ${fmtNum(s.mdeVal, 4) ?? "0.20"}, sd(${fmtNum(s.outcomeSd, 4)}) power(${fmtNum(s.targetPower, 3)}) alpha(${fmtNum(s.alphaPower, 4)}) ${ratioStr}`.replace(/\s+/g, " ").trim());
          if (s.requiredN != null) out.push(`* Findex cluster-adjusted requiredN = ${Math.round(s.requiredN)}, exPostPower = ${fmtNum(s.exPostPower, 4) ?? "N/A"}`);
        } else {
          if (s.time) out.push(`tsset ${s.time}`);
          out.push(`newey ${s.y} ${rhs}, lag(${s.hacLags})`.replace(/\s+/g, " ").trim());
        }
        if (needWinsor) out.push(`restore`);
        out.push(``);
      });
      return out.join("\n");
    };

    /* ---------- 2. R (.R) GENERATOR ---------- */
    const buildR = () => {
      const libs = new Set([isCsv ? "readr" : "haven", "dplyr", "fixest"]);
      for (const s of specs) {
        if (s.kind === "gmm" || s.kind === "famaMacBeth" || s.kind === "re" || s.kind === "fd") libs.add("plm");
        if (s.kind === "tobit") libs.add("AER");
        if (s.kind === "truncreg") libs.add("truncreg");
        if (s.kind === "mlogit") libs.add("nnet");
        if (s.kind === "bartik") libs.add("ShiftShareSE");
        if (s.kind === "pca") libs.add("psych");
        if (s.kind === "arima") libs.add("forecast");
        if (s.kind === "csdid") libs.add("did");
        if (s.kind === "bacon") libs.add("bacondecomp");
        if (s.kind === "rdd") { libs.add("rdrobust"); libs.add("rddensity"); }
        if (s.kind === "synth") libs.add("tidysynth");
        if (s.kind === "psm") libs.add("MatchIt");
        if (s.kind === "ebalance") libs.add("WeightIt");
        if (s.kind === "var") libs.add("vars");
        if (s.kind === "quantile") libs.add("quantreg");
        if (s.kind === "cox") libs.add("survival");
        if (s.kind === "timeseries" || s.kind === "famaMacBeth") { libs.add("sandwich"); libs.add("lmtest"); }
        if (s.kind === "garch" || s.kind === "garch_family") libs.add("rugarch");
        if (s.kind === "dcc_garch") { libs.add("rugarch"); libs.add("rmgarch"); }
        if (s.kind === "cointegration" || s.kind === "johansen") libs.add("urca");
        if (s.kind === "ri") { libs.add("ri2"); libs.add("randomizr"); }
        if (s.kind === "power") libs.add("pwr");
      }

      const out = [
        `# ============================================================================`,
        `# ${title}`,
        `# Generated by Findex Verified Academic Replication Package Exporter (R 4.x)`,
        `# Dataset: ${datasetName} | Models: ${specs.length}`,
        `# ============================================================================`,
        `set.seed(20250101)`,
        ...[...libs].map((l) => `library(${l})`),
        ``,
        isCsv
          ? `df <- readr::read_csv("${escQ(datasetName)}", show_col_types = FALSE)`
          : `df <- haven::read_dta("${escQ(datasetName)}")`,
        ``,
        ...renderDataLineageR(),
      ];

      if (!specs.length) {
        out.push(
          `# No empirical models were supplied in this export.`,
          `# Example TWFE baseline:`,
          `# m1 <- fixest::feols(y ~ x + ctrl1 | firm_id + year, data = df, vcov = ~firm_id)`
        );
        return out.join("\n") + "\n";
      }

      specs.forEach((s, idx) => {
        const num = idx + 1;
        const rhsTerms = [...s.x, ...s.controls];
        const rhsFormula = rhsTerms.length ? rhsTerms.join(" + ") : "1";
        const feTerms = [
          ...(s.entityFE && s.entity ? [s.entity] : []),
          ...(s.timeFE && s.time ? [s.time] : []),
          ...s.extraFE.map((f) => f.replace(/#/g, "^")),
        ];
        const fePart = feTerms.length ? ` | ${feTerms.join(" + ")}` : "";
        const vcovOpt = s.clusters.length >= 1
          ? `~${s.clusters.join(" + ")}`
          : (s.seType === "classical" ? '"iid"' : '"HC1"');

        out.push(`# ----------------------------------------------------------------------------`);
        out.push(`# Model ${num}: ${s.label} [${s.kind}]`);
        out.push(`# Findex benchmark: ${benchText(s)}`);
        out.push(`# ----------------------------------------------------------------------------`);

        const dfRef = s.winsorPct > 0 && ["ols", "iv", "logit", "probit", "ppml", "eventStudy", "quantile"].includes(s.kind) ? `df_m${num}` : "df";
        if (dfRef !== "df") {
          const wVars = [...new Set([s.y, ...s.x, ...s.controls])].filter(Boolean).map((v) => `"${v}"`).join(", ");
          out.push(`${dfRef} <- df`);
          out.push(`for (v in c(${wVars})) { x <- ${dfRef}[[v]]; if (is.numeric(x) && length(unique(na.omit(x))) > 2) { qs <- quantile(x, c(${s.winsorPct}, ${1 - s.winsorPct}), na.rm = TRUE); ${dfRef}[[v]] <- pmin(pmax(x, qs[1]), qs[2]) } }`);
        }

        if (s.kind === "ols") {
          const wt = s.weights ? `, weights = ~${s.weights}` : "";
          out.push(`m${num} <- fixest::feols(${s.y} ~ ${rhsFormula}${fePart}, data = ${dfRef}, vcov = ${vcovOpt}${wt})`);
          out.push(`summary(m${num})`);
          if (s.coef != null && s.x[0]) {
            out.push(`stopifnot(abs(unname(coef(m${num})["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 1e-2)`);
          }
        } else if (s.kind === "iv") {
          const endog = s.x[0] || "x";
          const exog = [...s.x.slice(1), ...s.controls].join(" + ") || "1";
          const ivStr = (s.ivs.length ? s.ivs : ["z"]).join(" + ");
          const feMid = feTerms.length ? feTerms.join(" + ") : "0";
          out.push(`m${num} <- fixest::feols(${s.y} ~ ${exog} | ${feMid} | ${endog} ~ ${ivStr}, data = ${dfRef}, vcov = ${vcovOpt})`);
          out.push(`summary(m${num}, stage = 1:2)`);
          if (s.coef != null) out.push(`stopifnot(abs(unname(coef(m${num})["fit_${endog}"]) - (${fmtNum(s.coef, 6)})) < 1e-2)`);
        } else if (s.kind === "gmm") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const lagTerm = s.lags > 1 ? `lag(${s.y}, 1:${s.lags})` : `lag(${s.y}, 1)`;
          const xPart = rhsTerms.length ? ` + ${rhsTerms.join(" + ")}` : "";
          const maxLag = s.maxInstrumentLag != null ? s.maxInstrumentLag : 99;
          const transf = s.variant === "difference" ? "d" : "ld";
          const effect = s.timeDummies ? "twoways" : "individual";
          const stepMode = s.twoStep ? "twosteps" : "onestep";
          out.push(`pdata_${num} <- plm::pdata.frame(df, index = c("${id}", "${tm}"))`);
          out.push(`m${num} <- plm::pgmm(${s.y} ~ ${lagTerm}${xPart} | lag(${s.y}, ${s.lags + 1}:${maxLag}), data = pdata_${num}, effect = "${effect}", model = "${stepMode}", transformation = "${transf}", collapse = ${s.collapse ? "TRUE" : "FALSE"})`);
          out.push(`summary(m${num}, robust = TRUE)`);
          out.push(`plm::mtest(m${num}, order = 2)`);
          out.push(`plm::sargan(m${num})`);
          if (s.gamma != null) out.push(`# Findex L.${s.y} benchmark: ${fmtNum(s.gamma, 6)} | AR(2) p=${fmtNum(s.ar2P, 4) ?? "N/A"} | Hansen p=${fmtNum(s.hansenP, 4) ?? "N/A"}`);
        } else if (s.kind === "csdid") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          const xform = s.controls.length ? `~ ${s.controls.join(" + ")}` : "~ 1";
          out.push(`m${num} <- did::att_gt(yname = "${s.y}", tname = "${tm}", idname = "${id}", gname = "${g}", xformla = ${xform}, data = df, est_method = "dr")`);
          out.push(`agg_${num} <- did::aggte(m${num}, type = "simple")`);
          out.push(`summary(agg_${num})`);
          if (s.coef != null) out.push(`stopifnot(abs(agg_${num}$overall.att - (${fmtNum(s.coef, 6)})) < 2e-2)`);
        } else if (s.kind === "sunab") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          const ctrlPart = s.controls.length ? ` + ${s.controls.join(" + ")}` : "";
          out.push(`m${num} <- fixest::feols(${s.y} ~ sunab(${g}, ${tm})${ctrlPart} | ${id} + ${tm}, data = df, vcov = ~${s.clusters[0] || id})`);
          out.push(`summary(m${num}, agg = "att")`);
        } else if (s.kind === "bacon") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`m${num} <- bacondecomp::bacon(${s.y} ~ ${s.treatment}, data = df, id_var = "${id}", time_var = "${tm}")`);
          out.push(`print(m${num})`);
        } else if (s.kind === "eventStudy") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          const ctrlPart = s.controls.length ? ` + ${s.controls.join(" + ")}` : "";
          out.push(`${dfRef}$.rel_ev <- ifelse(!is.na(${dfRef}$${g}) & ${dfRef}$${g} > 0, ${dfRef}$${tm} - ${dfRef}$${g}, -1)`);
          out.push(`m${num} <- fixest::feols(${s.y} ~ i(.rel_ev, ref = -1)${ctrlPart} | ${id} + ${tm}, data = ${dfRef}, vcov = ${vcovOpt})`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "rdd") {
          const xCol = s.x[0] || "running_var";
          const bwOpt = s.bandwidth != null ? `, h = ${fmtNum(s.bandwidth, 4)}` : "";
          const fzOpt = s.fuzzy && s.treatCol ? `, fuzzy = df$${s.treatCol}` : "";
          out.push(`m${num} <- rdrobust::rdrobust(y = df$${s.y}, x = df$${xCol}, c = ${s.cutoff}, p = ${s.poly}, kernel = "${s.kernel}"${bwOpt}${fzOpt})`);
          out.push(`summary(m${num})`);
          out.push(`rddensity::rddensity(X = df$${xCol}, c = ${s.cutoff}) |> summary()`);
          if (s.coef != null) out.push(`stopifnot(abs(m${num}$coef[1] - (${fmtNum(s.coef, 6)})) < 5e-2)`);
        } else if (s.kind === "synth") {
          const id = s.entity || "unit_id";
          const tm = s.time || "year";
          out.push(`m${num} <- df |> tidysynth::synthetic_control(outcome = ${s.y}, unit = ${id}, time = ${tm}, i_unit = "${escQ(s.treatedUnit)}", i_time = ${s.treatmentTime}, generate_placebos = TRUE) |> tidysynth::generate_predictor(time_window = min(df$${tm}):(${s.treatmentTime} - 1), y_pre = mean(${s.y}, na.rm = TRUE)) |> tidysynth::generate_weights(optimization_window = min(df$${tm}):(${s.treatmentTime} - 1)) |> tidysynth::generate_control()`);
          out.push(`tidysynth::grab_balance_table(m${num})`);
        } else if (s.kind === "psm") {
          const covs = s.covariates.length ? s.covariates.join(" + ") : (s.x.slice(1).join(" + ") || "x1");
          out.push(`mt_${num} <- MatchIt::matchit(${s.treatment} ~ ${covs}, data = df, method = "nearest")`);
          out.push(`m${num} <- fixest::feols(${s.y} ~ ${s.treatment}, data = MatchIt::match.data(mt_${num}), weights = ~weights, vcov = "HC1")`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "ebalance") {
          const covs = s.covariates.length ? s.covariates.join(" + ") : (s.x.slice(1).join(" + ") || "x1");
          out.push(`wt_${num} <- WeightIt::weightit(${s.treatment} ~ ${covs}, data = df, method = "ebal", estimand = "ATT")`);
          out.push(`m${num} <- fixest::feols(${s.y} ~ ${s.treatment}${s.controls.length ? " + " + s.controls.join(" + ") : ""}${fePart}, data = df, weights = wt_${num}$weights, vcov = ${vcovOpt})`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "logit" || s.kind === "probit") {
          out.push(`m${num} <- fixest::feglm(${s.y} ~ ${rhsFormula}${fePart}, data = ${dfRef}, family = binomial(link = "${s.kind}"), vcov = ${vcovOpt})`);
          out.push(`summary(m${num})`);
          if (s.coef != null && s.x[0]) out.push(`stopifnot(abs(unname(coef(m${num})["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2)`);
        } else if (s.kind === "ppml") {
          out.push(`m${num} <- fixest::fepois(${s.y} ~ ${rhsFormula}${fePart}, data = ${dfRef}, vcov = ${vcovOpt})`);
          out.push(`summary(m${num})`);
          if (s.coef != null && s.x[0]) out.push(`stopifnot(abs(unname(coef(m${num})["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2)`);
        } else if (s.kind === "var") {
          const vCols = (s.vars.length ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          out.push(`m${num} <- vars::VAR(na.omit(df[, c(${vCols})]), p = ${s.lags}, type = "const")`);
          out.push(`print(vars::roots(m${num}, modulus = TRUE))`);
          out.push(`irf_${num} <- vars::irf(m${num}, n.ahead = ${s.horizon}, ortho = TRUE, boot = TRUE)`);
          out.push(`fevd_${num} <- vars::fevd(m${num}, n.ahead = ${s.horizon})`);
        } else if (s.kind === "quantile") {
          const qVec = s.taus.map((q) => Number(q).toFixed(2)).join(", ");
          out.push(`m${num} <- quantreg::rq(${s.y} ~ ${rhsFormula}, tau = c(${qVec}), data = ${dfRef})`);
          out.push(`summary(m${num}, se = "boot", R = 200)`);
        } else if (s.kind === "cox") {
          const clPart = s.clusters.length ? `, cluster = ${s.clusters[0]}` : "";
          out.push(`m${num} <- survival::coxph(Surv(${s.duration}, ${s.event}) ~ ${rhsFormula}, data = df, ties = "breslow"${clPart})`);
          out.push(`summary(m${num})`);
          if (s.coef != null && s.x[0]) out.push(`stopifnot(abs(unname(coef(m${num})["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2)`);
        } else if (s.kind === "famaMacBeth") {
          const id = s.entity || "asset_id";
          const tm = s.time || "month";
          out.push(`m${num} <- plm::pmg(${s.y} ~ ${rhsFormula}, data = df, index = c("${tm}", "${id}"))`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "re") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`pdata_${num} <- plm::pdata.frame(df, index = c("${id}", "${tm}"))`);
          out.push(`m${num} <- plm::plm(${s.y} ~ ${rhsFormula}, data = pdata_${num}, model = "random", random.method = "swar")`);
          out.push(`summary(m${num})`);
          out.push(`plm::plmtest(m${num}, type = "bp")  # Breusch-Pagan LM test (RE vs Pooled OLS)`);
          out.push(`fe_${num} <- plm::plm(${s.y} ~ ${rhsFormula}, data = pdata_${num}, model = "within")`);
          out.push(`plm::phtest(fe_${num}, m${num})  # Hausman (1978) FE vs RE test`);
        } else if (s.kind === "fd") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`pdata_${num} <- plm::pdata.frame(df, index = c("${id}", "${tm}"))`);
          out.push(`m${num} <- plm::plm(${s.y} ~ ${rhsFormula} - 1, data = pdata_${num}, model = "fd")`);
          out.push(`summary(m${num})`);
          out.push(`plm::pwfdtest(${s.y} ~ ${rhsFormula}, data = pdata_${num})  # Wooldridge (2002) AR(1) test`);
        } else if (s.kind === "tobit") {
          const rLim = s.upper != null ? s.upper : "Inf";
          out.push(`m${num} <- AER::tobit(${s.y} ~ ${rhsFormula}, left = ${s.lower ?? 0}, right = ${rLim}, data = df)`);
          out.push(`summary(m${num})`);
          out.push(`# Unconditional ME scale factor Phi(x'b / sigma):`);
          out.push(`z_${num} <- predict(m${num}) / m${num}$scale; cat("Mean Phi(z) =", mean(pnorm(z_${num})), "\\n")`);
        } else if (s.kind === "truncreg") {
          const dir = s.upper != null && s.lower == null ? "right" : "left";
          const pt = dir === "right" ? s.upper : (s.lower ?? 0);
          out.push(`m${num} <- truncreg::truncreg(${s.y} ~ ${rhsFormula}, data = df, point = ${pt}, direction = "${dir}")`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "mlogit") {
          if (s.baseCategory != null) out.push(`df$${s.y} <- relevel(as.factor(df$${s.y}), ref = "${escQ(s.baseCategory)}")`);
          out.push(`m${num} <- nnet::multinom(${s.y} ~ ${rhsFormula}, data = df)`);
          out.push(`summary(m${num}); exp(coef(m${num}))  # Relative Risk Ratios (RRR)`);
        } else if (s.kind === "bartik") {
          const endog = s.x[0] || "x";
          out.push(`# Borusyak-Hull-Jaravel (2021) Shift-Share IV (Shock-Level Equivalent)`);
          out.push(`# Aggregate Y, X to shock level using share weights s_lk, then run WLS IV on g_k`);
          out.push(`# Findex BHJ benchmark: ${benchText(s)}`);
          out.push(`# ivreg_bhj <- ShiftShareSE::ivreg_ss(${s.y} ~ ${endog} | bartik_z, X = ~ ${s.controls.join(" + ") || "1"}, W = share_matrix, data = df)`);
        } else if (s.kind === "pca") {
          const pCols = (s.pcaVars.length ? s.pcaVars : [...s.x, ...s.controls]).map((c) => `"${c}"`).join(", ");
          out.push(`X_${num} <- na.omit(df[, c(${pCols})])`);
          out.push(`print(psych::KMO(cor(X_${num})))`);
          out.push(`print(psych::cortest.bartlett(cor(X_${num}), n = nrow(X_${num})))`);
          out.push(`m${num} <- prcomp(X_${num}, center = TRUE, scale. = TRUE)`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "arima") {
          const [pOrd, dOrd, qOrd] = s.arimaOrder;
          out.push(`m${num} <- forecast::Arima(na.omit(df$${s.y}), order = c(${pOrd}, ${dOrd}, ${qOrd}))`);
          out.push(`summary(m${num})`);
          out.push(`Box.test(residuals(m${num}), lag = 12, type = "Ljung-Box")`);
          out.push(`print(forecast::forecast(m${num}, h = ${s.horizon}))`);
        } else if (s.kind === "garch_family") {
          const rModel = s.garchVariant === "egarch" ? "eGARCH" : (s.garchVariant === "igarch" ? "iGARCH" : (s.garchVariant === "gjr" ? "gjrGARCH" : "sGARCH"));
          const archm = s.garchVariant === "garch_m" ? ", archm = TRUE, archpow = 1" : "";
          out.push(`spec_${num} <- rugarch::ugarchspec(variance.model = list(model = "${rModel}", garchOrder = c(1, 1)), mean.model = list(armaOrder = c(0, 0)${archm}))`);
          out.push(`m${num} <- rugarch::ugarchfit(spec = spec_${num}, data = na.omit(df$${s.y}))`);
          out.push(`show(m${num})`);
        } else if (s.kind === "dcc_garch") {
          const vCols = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          const kLen = Math.max(2, (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).length);
          out.push(`uspec_${num} <- rugarch::multispec(replicate(${kLen}, rugarch::ugarchspec(variance.model = list(model = "sGARCH", garchOrder = c(1, 1)), mean.model = list(armaOrder = c(0, 0)))))`);
          out.push(`dspec_${num} <- rmgarch::dccspec(uspec = uspec_${num}, dccOrder = c(1, 1), distribution = "mvnorm")`);
          out.push(`m${num} <- rmgarch::dccfit(dspec_${num}, data = na.omit(df[, c(${vCols})]))`);
          out.push(`show(m${num})`);
        } else if (s.kind === "garch") {
          out.push(`spec_${num} <- rugarch::ugarchspec(variance.model = list(model = "sGARCH", garchOrder = c(1, 1)), mean.model = list(armaOrder = c(0, 0)))`);
          out.push(`m${num} <- rugarch::ugarchfit(spec = spec_${num}, data = na.omit(df$${s.y}))`);
          out.push(`show(m${num})`);
        } else if (s.kind === "johansen") {
          const vCols = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          out.push(`m${num} <- urca::ca.jo(na.omit(df[, c(${vCols})]), type = "trace", ecdet = "const", K = ${Math.max(2, s.lags || 2)})`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "cointegration") {
          out.push(`eg_lr_${num} <- lm(${s.y} ~ ${rhsFormula}, data = df)`);
          out.push(`m${num} <- urca::ur.df(resid(eg_lr_${num}), type = "none", selectlags = "AIC")`);
          out.push(`summary(m${num})`);
        } else if (s.kind === "ri") {
          const dVar = s.treat || s.x[0] || "treat";
          const ctrlArr = s.controls.filter((c) => c !== dVar);
          const feFacs = s.feList.map((f) => `factor(${f})`);
          const extraTerms = [...ctrlArr, ...feFacs].join(" + ");
          const form = `${s.y} ~ ${dVar}${extraTerms ? " + " + extraTerms : ""}`;
          const decl = s.clusters.length ? `randomizr::declare_ra(clusters = df$${s.clusters[0]})` : `randomizr::declare_ra(N = nrow(df))`;
          out.push(`set.seed(${s.seed})`);
          out.push(`decl_${num} <- ${decl}`);
          out.push(`m${num} <- ri2::conduct_ri(formula = ${form}, assignment = "${dVar}", declaration = decl_${num}, sharp_hypothesis = 0, sims = ${s.nPerms}, data = df)`);
          out.push(`summary(m${num})`);
          if (s.riPValue != null) out.push(`# Findex RI benchmark: obs_coef=${fmtNum(s.coef, 5) ?? "N/A"}, RI_p=${fmtNum(s.riPValue, 4)}, conv_p=${fmtNum(s.convP, 4) ?? "N/A"}`);
        } else if (s.kind === "power") {
          out.push(`# Cluster-adjusted Power / MDE calculation (DEFF = ${fmtNum(s.deff, 3) ?? "1.000"}, ICC = ${fmtNum(s.icc, 3)}, R2 = ${fmtNum(s.r2Power, 3)})`);
          out.push(`deff_${num} <- ${fmtNum(s.deff, 6) ?? "1.0"}`);
          out.push(`p_tr_${num} <- ${fmtNum(s.treatShare, 4)}; sd_y_${num} <- ${fmtNum(s.outcomeSd, 4)}`);
          out.push(`z_c_${num} <- qnorm(1 - ${fmtNum(s.alphaPower, 4)} / 2); z_p_${num} <- qnorm(${fmtNum(s.targetPower, 4)})`);
          out.push(`req_n_${num} <- ceiling(deff_${num} * ((z_c_${num} + z_p_${num})^2 * sd_y_${num}^2 * (1 - ${fmtNum(s.r2Power, 4)})) / (p_tr_${num} * (1 - p_tr_${num}) * (${fmtNum(s.mdeVal, 5) ?? "0.20"})^2))`);
          out.push(`pwr_${num} <- pwr::pwr.t.test(d = (${fmtNum(s.mdeVal, 5) ?? "0.20"} / sd_y_${num}) / sqrt(1 - ${fmtNum(s.r2Power, 4)}), sig.level = ${fmtNum(s.alphaPower, 4)}, power = ${fmtNum(s.targetPower, 4)}, type = "two.sample")`);
          out.push(`cat("Cluster-adjusted required N:", req_n_${num}, "\\n")`);
        } else {
          out.push(`m${num} <- lm(${s.y} ~ ${rhsFormula}, data = df)`);
          out.push(`lmtest::coeftest(m${num}, vcov = sandwich::NeweyWest(m${num}, lag = ${s.hacLags}, prewhite = FALSE))`);
        }
        out.push(``);
      });
      return out.join("\n");
    };

    /* ---------- 3. PYTHON (.py) GENERATOR ---------- */
    const buildPython = () => {
      const imports = new Set(["import numpy as np", "import pandas as pd"]);
      for (const s of specs) {
        if (["ols", "iv", "ppml", "sunab", "eventStudy", "ebalance", "ri"].includes(s.kind)) imports.add("import pyfixest as pf");
        if (["logit", "probit", "quantile", "timeseries"].includes(s.kind)) imports.add("import statsmodels.formula.api as smf");
        if (s.kind === "johansen") imports.add("from statsmodels.tsa.vector_ar.vecm import coint_johansen");
        if (s.kind === "cointegration") imports.add("from statsmodels.tsa.stattools import coint");
        if (s.kind === "var") imports.add("from statsmodels.tsa.api import VAR");
        if (s.kind === "cox") imports.add("from lifelines import CoxPHFitter");
        if (s.kind === "gmm") imports.add("from pydynpd import regression as dynpd");
        if (s.kind === "rdd") imports.add("from rdrobust import rdrobust");
        if (s.kind === "famaMacBeth" || s.kind === "re" || s.kind === "fd") imports.add("from linearmodels.panel import FamaMacBeth, RandomEffects, FirstDifferenceOLS");
        if (s.kind === "garch" || s.kind === "garch_family" || s.kind === "dcc_garch") imports.add("from arch import arch_model");
        if (s.kind === "mlogit") imports.add("import statsmodels.api as sm");
        if (s.kind === "arima") imports.add("from statsmodels.tsa.arima.model import ARIMA");
        if (s.kind === "pca") { imports.add("from sklearn.preprocessing import StandardScaler"); imports.add("from sklearn.decomposition import PCA"); }
        if (s.kind === "tobit" || s.kind === "truncreg") { imports.add("from scipy.optimize import minimize"); imports.add("from scipy.stats import norm"); }
      }

      const out = [
        `# ============================================================================`,
        `# ${title}`,
        `# Generated by Findex Verified Academic Replication Package Exporter (Python 3.10+)`,
        `# Dataset: ${datasetName} | Models: ${specs.length}`,
        `# ============================================================================`,
        ...[...imports],
        ``,
        `np.random.seed(20250101)`,
        isCsv
          ? `df = pd.read_csv("${escQ(datasetName)}")`
          : `df = pd.read_stata("${escQ(datasetName)}")`,
        ``,
        ...renderDataLineagePython(),
      ];

      if (!specs.length) {
        out.push(
          `# No empirical models were supplied in this export.`,
          `# Example TWFE baseline:`,
          `# m1 = pf.feols("y ~ x + ctrl1 | firm_id + year", data=df, vcov={"CRV1": "firm_id"})`
        );
        return out.join("\n") + "\n";
      }

      specs.forEach((s, idx) => {
        const num = idx + 1;
        const rhsTerms = [...s.x, ...s.controls];
        const rhsFormula = rhsTerms.length ? rhsTerms.join(" + ") : "1";
        const feTerms = [
          ...(s.entityFE && s.entity ? [s.entity] : []),
          ...(s.timeFE && s.time ? [s.time] : []),
          ...s.extraFE.map((f) => f.replace(/#/g, "^")),
        ];
        const fePart = feTerms.length ? ` | ${feTerms.join(" + ")}` : "";
        const vcovOpt = s.clusters.length >= 1
          ? `{"CRV1": "${s.clusters.join(" + ")}"}`
          : (s.seType === "classical" ? '"iid"' : '"hetero"');

        out.push(`# ----------------------------------------------------------------------------`);
        out.push(`# Model ${num}: ${s.label} [${s.kind}]`);
        out.push(`# Findex benchmark: ${benchText(s)}`);
        out.push(`# ----------------------------------------------------------------------------`);

        const pyDf = s.winsorPct > 0 && ["ols", "iv", "logit", "probit", "ppml", "eventStudy", "quantile"].includes(s.kind) ? `df_m${num}` : "df";
        if (pyDf !== "df") {
          const wVars = [...new Set([s.y, ...s.x, ...s.controls])].filter(Boolean).map((v) => `"${v}"`).join(", ");
          out.push(`${pyDf} = df.copy()`);
          out.push(`for _v in [${wVars}]:`);
          out.push(`    if pd.api.types.is_numeric_dtype(${pyDf}[_v]) and ${pyDf}[_v].nunique(dropna=True) > 2:`);
          out.push(`        _lo, _hi = ${pyDf}[_v].quantile([${s.winsorPct}, ${1 - s.winsorPct}])`);
          out.push(`        ${pyDf}[_v] = ${pyDf}[_v].clip(_lo, _hi)`);
        }

        if (s.kind === "ols") {
          const wt = s.weights ? `, weights="${s.weights}"` : "";
          out.push(`m${num} = pf.feols("${s.y} ~ ${rhsFormula}${fePart}", data=${pyDf}, vcov=${vcovOpt}${wt})`);
          out.push(`print(m${num}.tidy())`);
          if (s.coef != null && s.x[0]) {
            out.push(`assert abs(float(m${num}.coef()["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 1e-2`);
          }
        } else if (s.kind === "iv") {
          const endog = s.x[0] || "x";
          const exog = [...s.x.slice(1), ...s.controls].join(" + ") || "1";
          const ivStr = (s.ivs.length ? s.ivs : ["z"]).join(" + ");
          const feMid = feTerms.length ? feTerms.join(" + ") : "0";
          out.push(`m${num} = pf.feols("${s.y} ~ ${exog} | ${feMid} | ${endog} ~ ${ivStr}", data=${pyDf}, vcov=${vcovOpt})`);
          out.push(`print(m${num}.tidy())`);
          if (s.coef != null) out.push(`assert abs(float(m${num}.coef()["${endog}"]) - (${fmtNum(s.coef, 6)})) < 1e-2`);
        } else if (s.kind === "gmm") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const lagSpec = s.lags > 1 ? `L(1:${s.lags}).${s.y}` : `L1.${s.y}`;
          const maxLag = s.maxInstrumentLag != null ? s.maxInstrumentLag : 99;
          const optsParts = [
            s.variant === "difference" ? "nolevel" : "",
            s.twoStep ? "twostep" : "onestep",
            s.collapse ? "collapse" : "",
            s.timeDummies ? "timedumm" : "",
          ].filter(Boolean).join(" ");
          const cmd = `${s.y} ${lagSpec} ${rhsTerms.join(" ")} | gmm(${s.y}, ${s.lags + 1}:${maxLag}) ${rhsTerms.length ? `iv(${rhsTerms.join(" ")})` : ""} | ${optsParts}`.replace(/\s+/g, " ").trim();
          out.push(`m${num} = dynpd.abond("${cmd}", df, ["${id}", "${tm}"])`);
          out.push(`print(m${num}.models[0].regression_table)`);
          if (s.gamma != null) out.push(`# Findex benchmark: L.${s.y}=${fmtNum(s.gamma, 6)} | AR(2) p=${fmtNum(s.ar2P, 4) ?? "N/A"} | Hansen p=${fmtNum(s.hansenP, 4) ?? "N/A"}`);
        } else if (s.kind === "csdid") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`# pip install differences  (Callaway & Sant'Anna 2021)`);
          out.push(`from differences import ATTgt`);
          out.push(`m${num} = ATTgt(data=df.set_index(["${id}", "${tm}"]), cohort_name="${g}").fit(formula="${s.y} ~ ${s.controls.join(" + ") || "1"}")`);
          out.push(`print(m${num}.aggregate("simple"))`);
        } else if (s.kind === "sunab") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`m${num} = pf.event_study(data=df, yname="${s.y}", idname="${id}", tname="${tm}", gname="${g}", estimator="saturated")`);
          out.push(`print(m${num}.aggregate())`);
        } else if (s.kind === "bacon") {
          out.push(`# Goodman-Bacon (2021) 2x2 TWFE decomposition benchmark`);
          out.push(`# Verify weighted sum of 2x2 DID components equals static TWFE (${benchText(s)})`);
          out.push(`m${num} = pf.feols("${s.y} ~ ${s.treatment} | ${s.entity || "firm_id"} + ${s.time || "year"}", data=df)`);
          out.push(`print(m${num}.tidy())`);
        } else if (s.kind === "eventStudy") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          const g = s.eventTime || "first_treat";
          out.push(`${pyDf}["_rel_ev"] = np.where(${pyDf}["${g}"].notna() & (${pyDf}["${g}"] > 0), ${pyDf}["${tm}"] - ${pyDf}["${g}"], -1)`);
          out.push(`m${num} = pf.feols("${s.y} ~ i(_rel_ev, ref=-1) ${s.controls.length ? "+ " + s.controls.join(" + ") : ""} | ${id} + ${tm}", data=${pyDf}, vcov=${vcovOpt})`);
          out.push(`print(m${num}.tidy())`);
        } else if (s.kind === "rdd") {
          const xCol = s.x[0] || "running_var";
          const bwOpt = s.bandwidth != null ? `, h=${fmtNum(s.bandwidth, 4)}` : "";
          const fzOpt = s.fuzzy && s.treatCol ? `, fuzzy=df["${s.treatCol}"]` : "";
          out.push(`m${num} = rdrobust(y=df["${s.y}"], x=df["${xCol}"], c=${s.cutoff}, p=${s.poly}, kernel="${s.kernel}"${bwOpt}${fzOpt})`);
          out.push(`print(m${num})`);
        } else if (s.kind === "synth") {
          const id = s.entity || "unit_id";
          const tm = s.time || "year";
          out.push(`# Abadie-Diamond-Hainmueller (2010) Synthetic Control (treated=${s.treatedUnit}, T0=${s.treatmentTime})`);
          out.push(`piv_${num} = df.pivot(index="${tm}", columns="${id}", values="${s.y}")`);
          out.push(`# Solve min ||Y_pre_treat - Y_pre_donors @ w||^2 s.t. w >= 0, sum(w) = 1 (Findex benchmark: ${benchText(s)})`);
        } else if (s.kind === "psm" || s.kind === "ebalance") {
          const covList = (s.covariates.length ? s.covariates : (s.x.slice(1).length ? s.x.slice(1) : ["x1"])).map((c) => `"${c}"`).join(", ");
          out.push(`# ${s.kind === "psm" ? "Propensity Score Matching" : "Hainmueller Entropy Balancing"} on [${covList}]`);
          out.push(`from sklearn.linear_model import LogisticRegression`);
          out.push(`_sub_${num} = df[["${s.y}", "${s.treatment}", ${covList}]].dropna()`);
          out.push(`ps_${num} = LogisticRegression(penalty=None, max_iter=500).fit(_sub_${num}[[${covList}]], _sub_${num}["${s.treatment}"]).predict_proba(_sub_${num}[[${covList}]])[:, 1]`);
          out.push(`# Findex ATT benchmark: ${benchText(s)}`);
        } else if (s.kind === "logit" || s.kind === "probit") {
          const fePy = feTerms.length ? " + " + feTerms.map((f) => `C(${f.replace(/\^/g, ":")})`).join(" + ") : "";
          const fitCov = s.clusters.length >= 1
            ? `cov_type="cluster", cov_kwds={"groups": ${pyDf}["${s.clusters[0]}"]}`
            : (s.seType === "classical" ? `cov_type="nonrobust"` : `cov_type="HC1"`);
          out.push(`m${num} = smf.${s.kind}("${s.y} ~ ${rhsFormula}${fePy}", data=${pyDf}).fit(${fitCov})`);
          out.push(`print(m${num}.summary())`);
          out.push(`print(m${num}.get_margeff().summary())`);
          if (s.coef != null && s.x[0]) out.push(`assert abs(float(m${num}.params["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2`);
        } else if (s.kind === "ppml") {
          out.push(`m${num} = pf.fepois("${s.y} ~ ${rhsFormula}${fePart}", data=${pyDf}, vcov=${vcovOpt})`);
          out.push(`print(m${num}.tidy())`);
          if (s.coef != null && s.x[0]) out.push(`assert abs(float(m${num}.coef()["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2`);
        } else if (s.kind === "var") {
          const vCols = (s.vars.length ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          out.push(`m${num} = VAR(df[[${vCols}]].dropna()).fit(${s.lags})`);
          out.push(`print("Stable:", m${num}.is_stable(), "Max companion |eig|:", float(np.max(1.0 / np.abs(m${num}.roots))))`);
          out.push(`irf_${num} = m${num}.irf(${s.horizon})`);
          out.push(`print(m${num}.fevd(${s.horizon}).summary())`);
        } else if (s.kind === "quantile") {
          const qArr = s.taus.map((q) => Number(q).toFixed(2)).join(", ");
          out.push(`for q in [${qArr}]:`);
          out.push(`    mq = smf.quantreg("${s.y} ~ ${rhsFormula}", data=${pyDf}).fit(q=q)`);
          out.push(`    print(f"tau={q:.2f}", mq.params.to_dict())`);
        } else if (s.kind === "cox") {
          const clCols = s.clusters.length ? [s.clusters[0]] : [];
          const useCols = [...new Set([s.duration, s.event, ...rhsTerms, ...clCols])].map((c) => `"${c}"`).join(", ");
          const clArg = s.clusters.length ? `, cluster_col="${s.clusters[0]}"` : (s.seType === "classical" ? "" : `, robust=True`);
          out.push(`cph_${num} = CoxPHFitter()`);
          out.push(`cph_${num}.fit(df[[${useCols}]].dropna(), duration_col="${s.duration}", event_col="${s.event}"${clArg})`);
          out.push(`cph_${num}.print_summary()`);
          if (s.coef != null && s.x[0]) out.push(`assert abs(float(cph_${num}.params_["${s.x[0]}"]) - (${fmtNum(s.coef, 6)})) < 2e-2`);
        } else if (s.kind === "famaMacBeth") {
          const id = s.entity || "asset_id";
          const tm = s.time || "month";
          out.push(`m${num} = FamaMacBeth.from_formula("${s.y} ~ 1 + ${rhsFormula}", data=df.set_index(["${id}", "${tm}"])).fit(cov_type="kernel", bandwidth=${s.hacLags})`);
          out.push(`print(m${num}.summary)`);
        } else if (s.kind === "re") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`m${num} = RandomEffects.from_formula("${s.y} ~ 1 + ${rhsFormula}", data=df.set_index(["${id}", "${tm}"])).fit()`);
          out.push(`print(m${num}.summary)`);
        } else if (s.kind === "fd") {
          const id = s.entity || "firm_id";
          const tm = s.time || "year";
          out.push(`m${num} = FirstDifferenceOLS.from_formula("${s.y} ~ ${rhsFormula}", data=df.set_index(["${id}", "${tm}"])).fit(cov_type="clustered", cluster_entity=True)`);
          out.push(`print(m${num}.summary)`);
        } else if (s.kind === "tobit") {
          const xArrPy = rhsTerms.map((c) => `"${c}"`).join(", ");
          out.push(`# Tobit Type-I MLE (lower=${s.lower ?? 0}${s.upper != null ? `, upper=${s.upper}` : ""})`);
          out.push(`_sub_${num} = df[["${s.y}", ${xArrPy}]].dropna()`);
          out.push(`_X_${num} = np.column_stack([np.ones(len(_sub_${num})), _sub_${num}[[${xArrPy}]].values]); _y_${num} = _sub_${num}["${s.y}"].values`);
          out.push(`def _tobit_nll(p):`);
          out.push(`    b, s = p[:-1], np.exp(p[-1]); xb = _X_${num} @ b; unc = _y_${num} > ${s.lower ?? 0}`);
          out.push(`    return -(np.sum(norm.logpdf((_y_${num}[unc] - xb[unc]) / s) - np.log(s)) + np.sum(norm.logcdf((${s.lower ?? 0} - xb[~unc]) / s)))`);
          out.push(`_res_${num} = minimize(_tobit_nll, np.zeros(_X_${num}.shape[1] + 1), method="BFGS")`);
          out.push(`_b_${num}, _s_${num} = _res_${num}.x[:-1], np.exp(_res_${num}.x[-1])`);
          out.push(`print("Tobit latent beta:", _b_${num}, "sigma:", _s_${num}, "Mean Phi(z):", float(np.mean(norm.cdf((_X_${num} @ _b_${num}) / _s_${num}))))`);
        } else if (s.kind === "truncreg") {
          const xArrPy = rhsTerms.map((c) => `"${c}"`).join(", ");
          out.push(`# Truncated Normal Regression MLE (lower=${s.lower ?? 0})`);
          out.push(`_sub_${num} = df[["${s.y}", ${xArrPy}]].dropna(); _sub_${num} = _sub_${num}[_sub_${num}["${s.y}"] > ${s.lower ?? 0}]`);
          out.push(`_X_${num} = np.column_stack([np.ones(len(_sub_${num})), _sub_${num}[[${xArrPy}]].values]); _y_${num} = _sub_${num}["${s.y}"].values`);
          out.push(`def _trunc_nll(p):`);
          out.push(`    b, s = p[:-1], np.exp(p[-1]); xb = _X_${num} @ b`);
          out.push(`    return -np.sum(norm.logpdf((_y_${num} - xb) / s) - np.log(s) - norm.logsf((${s.lower ?? 0} - xb) / s))`);
          out.push(`_res_${num} = minimize(_trunc_nll, np.zeros(_X_${num}.shape[1] + 1), method="BFGS")`);
          out.push(`print("TruncReg beta:", _res_${num}.x[:-1], "sigma:", np.exp(_res_${num}.x[-1]))`);
        } else if (s.kind === "mlogit") {
          const xArrPy = rhsTerms.map((c) => `"${c}"`).join(", ");
          out.push(`_sub_${num} = df[["${s.y}", ${xArrPy}]].dropna()`);
          out.push(`m${num} = sm.MNLogit(_sub_${num}["${s.y}"], sm.add_constant(_sub_${num}[[${xArrPy}]])).fit()`);
          out.push(`print(m${num}.summary()); print("RRR:\\n", np.exp(m${num}.params)); print(m${num}.get_margeff().summary())`);
        } else if (s.kind === "bartik") {
          out.push(`# Borusyak-Hull-Jaravel (2021 ReStud) Bartik Shift-Share IV (Shock-Level Equivalence)`);
          out.push(`# Residualize Y, X on controls; aggregate to shock-level exposure-weighted means y_bar_k, x_bar_k; regress y_bar_k on x_bar_k instrumented by g_k with weights s_k`);
          out.push(`# Findex BHJ benchmark: ${benchText(s)}`);
        } else if (s.kind === "pca") {
          const pCols = (s.pcaVars.length ? s.pcaVars : [...s.x, ...s.controls]).map((c) => `"${c}"`).join(", ");
          out.push(`_X_${num} = StandardScaler().fit_transform(df[[${pCols}]].dropna().values)`);
          out.push(`pca_${num} = PCA().fit(_X_${num})`);
          out.push(`print("Eigenvalues:", pca_${num}.explained_variance_, "CumVar:", np.cumsum(pca_${num}.explained_variance_ratio_))`);
        } else if (s.kind === "arima") {
          const [pOrd, dOrd, qOrd] = s.arimaOrder;
          out.push(`m${num} = ARIMA(df["${s.y}"].dropna(), order=(${pOrd}, ${dOrd}, ${qOrd})).fit()`);
          out.push(`print(m${num}.summary())`);
          out.push(`print(m${num}.get_forecast(steps=${s.horizon}).summary_frame())`);
        } else if (s.kind === "garch_family") {
          if (s.garchVariant === "egarch") {
            out.push(`# EGARCH(1,1): leverage effect requires gamma < 0`);
            out.push(`m${num} = arch_model(df["${s.y}"].dropna() * 100.0, vol="EGARCH", p=1, o=1, q=1).fit(disp="off")`);
          } else {
            out.push(`# GJR-GARCH / T-ARCH(1,1): leverage effect requires gamma > 0 (o=1)`);
            out.push(`m${num} = arch_model(df["${s.y}"].dropna() * 100.0, vol="Garch", p=1, o=1, q=1).fit(disp="off")`);
          }
          out.push(`print(m${num}.summary())`);
        } else if (s.kind === "dcc_garch") {
          const vCols = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          out.push(`# Two-step Engle (2002) DCC-GARCH(1,1): fit univariate GARCH(1,1) per asset, standardize z_t = e_t / h_t^0.5, then maximize DCC(1,1) QML over (a, b)`);
          out.push(`_R_${num} = df[[${vCols}]].dropna()`);
          out.push(`_std_${num} = pd.DataFrame({c: arch_model(_R_${num}[c] * 100.0, vol="Garch", p=1, q=1).fit(disp="off").std_resid for c in [${vCols}]})`);
          out.push(`print("Unconditional corr of standardized residuals:\\n", _std_${num}.corr())`);
          out.push(`# Findex DCC benchmark: ${benchText(s)}`);
        } else if (s.kind === "garch") {
          out.push(`m${num} = arch_model(df["${s.y}"].dropna() * 100.0, vol="Garch", p=1, q=1).fit(disp="off")`);
          out.push(`print(m${num}.summary())`);
        } else if (s.kind === "johansen") {
          const vCols = (s.vars.length >= 2 ? s.vars : [s.y, ...s.x]).map((c) => `"${c}"`).join(", ");
          out.push(`_jh_${num} = coint_johansen(df[[${vCols}]].dropna(), det_order=0, k_ar_diff=${Math.max(1, (s.lags || 2) - 1)})`);
          out.push(`print("Johansen Trace stats:", _jh_${num}.lr1, "\\n5% CV:", _jh_${num}.cvt[:, 1])`);
          out.push(`print("Johansen Max-Eig stats:", _jh_${num}.lr2, "\\n5% CV:", _jh_${num}.cvm[:, 1])`);
        } else if (s.kind === "cointegration") {
          const xCoint = rhsTerms.length ? rhsTerms.map((c) => `"${c}"`).join(", ") : `"x"`;
          out.push(`_eg_${num} = df[["${s.y}", ${xCoint}]].dropna()`);
          out.push(`eg_stat_${num}, eg_p_${num}, eg_cv_${num} = coint(_eg_${num}["${s.y}"], _eg_${num}[[${xCoint}]])`);
          out.push(`print(f"Engle-Granger tau={eg_stat_${num}:.4f}, p={eg_p_${num}:.4f}, cv={eg_cv_${num}}")`);
        } else if (s.kind === "ri") {
          const dVar = s.treat || s.x[0] || "treat";
          const ctrlStr = s.controls.filter((c) => c !== dVar).join(" + ");
          const feStr = s.feList.length ? ` | ${s.feList.join(" + ")}` : "";
          const form = `${s.y} ~ ${dVar}${ctrlStr ? " + " + ctrlStr : ""}${feStr}`;
          out.push(`rng_${num} = np.random.default_rng(${s.seed})`);
          out.push(`obs_${num} = float(pf.feols("${form}", data=df).coef()["${dVar}"])`);
          out.push(`perms_${num} = []`);
          out.push(`for _ in range(${s.nPerms}):`);
          out.push(`    df_p = df.copy()`);
          if (s.clusters.length) {
            out.push(`    cl_u = df_p["${s.clusters[0]}"].unique()`);
            out.push(`    cl_map = dict(zip(cl_u, rng_${num}.permutation(df_p.groupby("${s.clusters[0]}")["${dVar}"].first().values)))`);
            out.push(`    df_p["${dVar}"] = df_p["${s.clusters[0]}"].map(cl_map)`);
          } else {
            out.push(`    df_p["${dVar}"] = rng_${num}.permutation(df_p["${dVar}"].values)`);
          }
          out.push(`    perms_${num}.append(float(pf.feols("${form}", data=df_p).coef()["${dVar}"]))`);
          out.push(`ri_p_${num} = (1 + np.sum(np.abs(perms_${num}) >= abs(obs_${num}))) / (${s.nPerms} + 1)`);
          out.push(`print(f"Observed={obs_${num}:.5f}, RI_p={ri_p_${num}:.4f}")`);
          if (s.riPValue != null) out.push(`# Findex RI benchmark: obs_coef=${fmtNum(s.coef, 5) ?? "N/A"}, RI_p=${fmtNum(s.riPValue, 4)}, conv_p=${fmtNum(s.convP, 4) ?? "N/A"}`);
        } else if (s.kind === "power") {
          out.push(`from scipy.stats import norm`);
          out.push(`z_crit, z_pow = norm.ppf(1.0 - ${fmtNum(s.alphaPower, 4)} / 2.0), norm.ppf(${fmtNum(s.targetPower, 4)})`);
          out.push(`deff_${num}, r2_${num}, mde_${num}, p_tr_${num}, sd_y_${num} = ${fmtNum(s.deff, 6) ?? "1.0"}, ${fmtNum(s.r2Power, 4)}, ${fmtNum(s.mdeVal, 5) ?? "0.20"}, ${fmtNum(s.treatShare, 4)}, ${fmtNum(s.outcomeSd, 4)}`);
          out.push(`req_n_${num} = int(np.ceil(deff_${num} * ((z_crit + z_pow) ** 2 * (sd_y_${num} ** 2) * (1 - r2_${num})) / (p_tr_${num} * (1 - p_tr_${num}) * (mde_${num} ** 2))))`);
          out.push(`print(f"Cluster-adjusted requiredN={req_n_${num}} (Findex benchmark: ${s.requiredN ?? "N/A"})")`);
        } else {
          out.push(`m${num} = smf.ols("${s.y} ~ ${rhsFormula}", data=df).fit(cov_type="HAC", cov_kwds={"maxlags": ${s.hacLags}})`);
          out.push(`print(m${num}.summary())`);
        }
        out.push(``);
      });
      return out.join("\n");
    };

    const base = safeBaseName(title, "Findex_Replication").replace(/\s+/g, "_").slice(0, 48);
    if (normLang === "all") {
      const stata = buildStata();
      const r = buildR();
      const python = buildPython();
      return {
        lang: "all",
        title,
        datasetName,
        modelCount: specs.length,
        stata,
        r,
        python,
        py: python,
        files: [
          { name: `${base}_replication.do`, format: "do", content: stata },
          { name: `${base}_replication.R`, format: "r", content: r },
          { name: `${base}_replication.py`, format: "py", content: python },
        ],
      };
    }

    const code = normLang === "stata" ? buildStata() : (normLang === "r" ? buildR() : buildPython());
    const fmt = normLang === "stata" ? "do" : (normLang === "r" ? "r" : "py");
    const ext = normLang === "stata" ? "do" : (normLang === "r" ? "R" : "py");
    return {
      lang: normLang,
      title,
      datasetName,
      modelCount: specs.length,
      format: fmt,
      filename: `${base}_replication.${ext}`,
      code,
      content: code,
      [normLang]: code,
      ...(normLang === "python" ? { py: code } : {}),
    };
  }

  /* ==================== 3E. VERIFICATION CERTIFICATE MARKDOWN APPENDIX EXPORTER ==================== */
  function exportAuditMarkdown(certInput, { title = "Findex 程序化验证与审计附录" } = {}) {
    const raw = certInput && typeof certInput === "object" ? certInput : null;
    const cert = raw?.certificate && typeof raw.certificate === "object" ? raw.certificate : raw;
    if (!cert) throw new Error("exportAuditMarkdown 需要有效的审计证书对象 (certificate / audit)。");

    const ver = String(cert.version || "4.0");
    const passed = Boolean(cert.passed);
    const fp = String(cert.fingerprint || "N/A");
    const ts = String(cert.timestamp || cert.generatedAt || new Date().toISOString());
    const persona = String(cert.persona || cert.criticPersona || "独立买方风控");
    const domain = String(cert.domain || cert.blueprint?.domain || "institutional_finance");
    const engines = Array.isArray(cert.engineReport) ? cert.engineReport : [];
    const engineCount = Number(cert.engineCount || engines.length || 14);
    const passCount = engines.filter((e) => e.status === "pass").length;
    const errTotal = Number(cert.errors ?? engines.reduce((s, e) => s + Number(e.errorCount || 0), 0));
    const warnTotal = Number(cert.warnings ?? engines.reduce((s, e) => s + Number(e.warningCount || 0), 0));
    const repairs = Number(cert.autoRepairs || 0);
    const ls = cert.ledgerStats && typeof cert.ledgerStats === "object" ? cert.ledgerStats : {};
    const escCell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n+/g, " ").trim();

    const lines = [
      `## ${title}`,
      ``,
      `> **[!VERDICT] ${passed ? "审校通过 (VERIFIED PASS)" : "审校提示 (WARNINGS / ACTION REQUIRED)"}** · 引擎通过率 **${passCount}/${engineCount}** · 证书指纹 \`#${fp}\``,
      ``,
      `| 审计维度 | 核验记录 |`,
      `| :--- | :--- |`,
      `| Harness 版本 | Findex Verification Certificate v${escCell(ver)} |`,
      `| 确定性指纹 (FNV-1a 64-bit) | \`${escCell(fp)}\` |`,
      `| 生成时间戳 (UTC) | ${escCell(ts)} |`,
      `| 独立审校角色 / 领域 | ${escCell(persona)} (${escCell(domain)}) |`,
      `| 阻断错误 / 风险提示 / 自动修补 | ${errTotal} / ${warnTotal} / ${repairs} 轮 |`,
      `| 事实账本覆盖 (FactLedger) | 实时行情 ${Number(ls.quotes || 0)} · 财报 ${Number(ls.financials || 0)} · 计量模型 ${Number(ls.empiricalModels || 0)} · 金融引擎 ${Number(ls.computations || 0)} · 核验链接 ${Number(ls.verifiedUrls || 0)} · DOI ${Number(ls.verifiedDois || 0)} |`,
      ``,
    ];

    if (engines.length) {
      lines.push(
        `### ${engineCount} 项确定性审计引擎明细`,
        ``,
        `| # | 审计引擎 (Engine) | 状态 | 报错 | 提示 | 核验说明 |`,
        `| :---: | :--- | :---: | :---: | :---: | :--- |`
      );
      engines.forEach((e, idx) => {
        const st = e.status === "pass" ? "PASS" : (e.status === "fail" ? "FAIL" : (e.status === "warn" ? "WARN" : "SKIP"));
        const name = e.label || e.name || e.rule || `Engine ${idx + 1}`;
        const note = e.summary || e.detail || (e.status === "pass" ? "核验一致" : (e.status === "skipped" ? "未触发该类对象" : ""));
        lines.push(`| ${idx + 1} | ${escCell(name)} (\`${escCell(e.rule || "")}\`) | **${st}** | ${Number(e.errorCount || 0)} | ${Number(e.warningCount || 0)} | ${escCell(note)} |`);
      });
      lines.push(``);
    }

    const issues = Array.isArray(cert.issues) ? cert.issues : [];
    if (issues.length) {
      lines.push(`### 检出问题摘要`, ``);
      for (const iss of issues.slice(0, 20)) {
        const sev = String(iss.severity || "info").toUpperCase();
        const loc = iss.line ? `L${iss.line}` : "";
        lines.push(`- **[${sev}]** ${iss.rule ? `\`${iss.rule}\` ` : ""}${loc ? `(${loc}) ` : ""}${escCell(iss.message || iss.detail || "")}`);
      }
      lines.push(``);
    }

    lines.push(`*注：本附录由 Findex 纯本地确定性审计引擎自动生成，可与 JSON 审计证书及 Stata/R/Python 复现脚本交叉核验。*`, ``);
    return lines.join("\n");
  }

  /* ==================== 4. STANDALONE PRINTABLE INSTITUTIONAL TEARSHEET HTML ==================== */
  function exportHtml(
    markdownText,
    { title = "Findex 研究报告", brief = null, debate = null, charts = null, sources = null, plan = null, model = "", asOf = "" } = {}
  ) {
    const rawMd = String(markdownText || "");
    const h1Match = /^\s*#\s+([^\n]+)\r?\n?/.exec(rawMd);
    const displayTitle = h1Match && (!title || title === "Findex 研究报告") ? h1Match[1].trim() : title;
    const bodyMd = h1Match && h1Match[1].trim() === displayTitle ? rawMd.slice(h1Match[0].length) : rawMd;
    const body = globalThis.FinUI ? FinUI.renderProse(bodyMd) : `<pre>${xmlEsc(bodyMd)}</pre>`;
    const briefHtml = globalThis.FinUI?.renderBrief && brief ? FinUI.renderBrief(brief) : "";
    const debateHtml = globalThis.FinUI?.renderDebate && debate ? FinUI.renderDebate(debate) : "";
    const chartsHtml =
      globalThis.FinUI?.renderChart && Array.isArray(charts) && charts.length
        ? charts.map((c) => FinUI.renderChart(c)).filter(Boolean).join("")
        : "";
    const dateStamp = asOf || brief?.asOf || new Date().toISOString().slice(0, 10);
    const sourceLine = brief?.source || "";
    const stance = brief?.stance || "";
    const stanceCls = globalThis.FinUI?.stanceTone ? FinUI.stanceTone(stance) : "is-default";
    const birdMark = globalThis.FinArt?.bird ? FinArt.bird(true) : "";
    const planItems = Array.isArray(plan?.items) ? plan.items : [];
    const planDone = planItems.filter((it) => it.status === "done" || it.status === "completed").length;
    const planSummaryHtml = planItems.length
      ? `<div class="ts-plan-strip"><strong>任务核验清单：</strong>已完成 ${planDone}/${planItems.length} 项（${planItems.map((it) => `${xmlEsc(it.id)} ${it.status === "done" || it.status === "completed" ? "✓" : "○"}`).join(" · ")}）</div>`
      : "";
    const sourcesHtml =
      Array.isArray(sources) && sources.length
        ? `<section class="ts-sources"><h3>数据与文献来源</h3><ul>${sources
            .map((s) => {
              const label = xmlEsc(s.label || s.url || "");
              const url = s.url && /^https?:\/\//i.test(s.url) ? xmlEsc(s.url) : "";
              return url ? `<li><a href="${url}" target="_blank" rel="noreferrer">${label}</a> <span class="ts-url">(${url})</span></li>` : `<li>${label}</li>`;
            })
            .join("")}</ul></section>`
        : "";

    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${xmlEsc(displayTitle)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap">
<style>
  :root{
    --desk-paper:#FAF8F2;--desk-sidebar:#F3EFE6;--desk-field:#FFFDF8;--desk-line:rgba(27,67,50,0.13);--desk-line-strong:rgba(27,67,50,0.24);
    --desk-ink:#191D1A;--desk-dim:#525953;--desk-pine:#1B4332;--desk-tint:rgba(27,67,50,0.08);--desk-gold:#B68232;--accent:#1B4332;
    --chart-1:#1B4332;--chart-2:#B68232;--chart-3:#4F7B66;--chart-4:#C85A32;--chart-5:#5B6D82;--chart-6:#8A6B52;
    --chart-pos:#1B6044;--chart-neg:#C85A32;
    --font-display:"Fraunces","Newsreader","Noto Serif SC","Source Han Serif CN","思源宋体 CN","STZhongsong","Songti SC","Baskerville Old Face",Georgia,serif;
    --font-serif:"Newsreader","Noto Serif SC","Source Han Serif CN","思源宋体 CN","STZhongsong","Songti SC",Georgia,serif;
    --font-sans:"Plus Jakarta Sans","Noto Sans SC","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei UI",-apple-system,BlinkMacSystemFont,sans-serif;
    --font-mono:"JetBrains Mono","SF Mono","Cascadia Mono",Consolas,ui-monospace,monospace;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--desk-paper);color:var(--desk-ink);font:15px/1.84 var(--font-sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  .fi{display:inline-block;vertical-align:-2px;flex:none}
  .report-shell{max-width:900px;margin:0 auto;padding:28px 36px 56px}
  .report-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px;padding:10px 14px;border:1px solid var(--desk-line);border-radius:11px;background:var(--desk-field);font-family:var(--font-sans)}
  .report-brand{display:inline-flex;align-items:center;gap:8px;font-weight:650;color:var(--desk-pine);font-size:13px}
  .report-brand .fold-bird{width:26px;height:21px}
  .print-btn{border:1px solid var(--desk-pine);background:var(--desk-pine);color:#FFFDF8;padding:6px 14px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit}
  .print-btn:hover{opacity:.92}
  .ts-masthead{border-top:2.5px solid var(--desk-pine);border-bottom:1px solid var(--desk-line-strong);padding:20px 0 18px;margin-bottom:22px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:end;break-inside:avoid}
  .ts-kicker{display:flex;align-items:center;gap:8px;font:600 11px/1 var(--font-mono);color:var(--desk-pine);letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
  .ts-kicker .fold-bird{width:24px;height:19px}
  .ts-title{margin:0;font:600 28px/1.25 var(--font-display);font-optical-sizing:auto;color:var(--desk-ink);letter-spacing:-0.025em}
  .ts-meta{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font:11.5px/1.45 var(--font-mono);color:var(--desk-dim);font-variant-numeric:tabular-nums lining-nums;text-align:right}
  .ts-meta strong{color:var(--desk-ink);font-weight:600}
  h1{font:600 24px/1.32 var(--font-display);margin:20px 0 12px;color:var(--desk-ink);letter-spacing:-0.02em}
  h2{font:600 19px/1.36 var(--font-display);margin:26px 0 11px;padding-bottom:6px;border-bottom:1px solid var(--desk-line);color:var(--desk-pine);letter-spacing:-0.015em;break-after:avoid}
  h3,h4,.prose-h{font:650 14.5px/1.45 var(--font-sans);margin:16px 0 7px;color:var(--desk-pine);break-after:avoid}
  p,ul,ol{margin:0 0 11px}
  ul,ol{padding-left:20px}
  a{color:var(--desk-pine);text-decoration:none;border-bottom:1px dotted currentColor}
  code{font:12.5px var(--font-mono);background:var(--desk-sidebar);padding:1.5px 5px;border-radius:4px;border:1px solid var(--desk-line)}
  pre.code-block{background:var(--desk-sidebar);padding:12px 14px;border-radius:9px;overflow:auto;font:12px/1.6 var(--font-mono);border:1px solid var(--desk-line)}
  .prose-hr{border:0;border-top:1px solid var(--desk-line);margin:18px 0}
  /* Executive Brief */
  .answer-brief{margin:0 0 18px;padding:15px 17px;border-radius:12px;border:1px solid var(--desk-line-strong);background:var(--desk-field);display:flex;flex-direction:column;gap:12px;font-family:var(--font-sans);break-inside:avoid}
  .brief-top{display:flex;flex-direction:column;gap:6px}
  .brief-head{display:flex;align-items:flex-start;gap:10px}
  .brief-stance{flex:none;display:inline-flex;align-items:center;font-size:11px;font-weight:650;padding:3px 9px;border-radius:999px;background:var(--desk-pine);color:#FFFDF8;margin-top:2px;letter-spacing:.02em}
  .brief-stance.is-bull{background:#1B6044;color:#FFFDF8}
  .brief-stance.is-bear{background:#C85A32;color:#FFFDF8}
  .brief-stance.is-neutral{background:#B68232;color:#FFFDF8}
  .brief-headline{margin:0;font:600 16px/1.48 var(--font-display);color:var(--desk-ink);letter-spacing:-0.015em}
  .brief-meta{display:flex;flex-wrap:wrap;gap:12px;font-family:var(--font-mono);font-size:11px;color:var(--desk-dim)}
  .brief-meta span{display:inline-flex;align-items:center;gap:4px}
  .brief-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:9px}
  .brief-kpi{background:var(--desk-paper);border:1px solid var(--desk-line);border-radius:9px;padding:9px 11px;display:flex;flex-direction:column;gap:3px}
  .brief-kpi small{font-size:11px;color:var(--desk-dim)}
  .brief-kpi strong{font-family:var(--font-mono);font-size:17px;font-weight:650;font-variant-numeric:tabular-nums lining-nums;letter-spacing:-0.02em;color:var(--desk-ink);display:flex;align-items:baseline;gap:5px;flex-wrap:wrap}
  .brief-kpi strong em{font-style:normal;font-size:11.5px;font-weight:600}
  .brief-kpi strong em.is-pos,.brief-kpi.tone-pos strong,.brief-kpi.tone-pos strong em{color:#1B6044}
  .brief-kpi strong em.is-neg,.brief-kpi.tone-neg strong,.brief-kpi.tone-neg strong em{color:#C85A32}
  .brief-kpi.tone-warn strong,.brief-kpi.tone-warn strong em{color:#B68232}
  .brief-kpi span{font-size:10.5px;color:var(--desk-dim);line-height:1.35}
  .kpi-pct-bar{position:relative;height:4px;border-radius:999px;background:linear-gradient(90deg,#1B6044,#B68232 50%,#C85A32);margin-top:4px;opacity:.85}
  .kpi-pct-bar i{position:absolute;top:50%;width:8px;height:8px;border-radius:50%;background:var(--desk-ink);border:1.5px solid #FFFDF8;transform:translate(-50%,-50%)}
  .brief-triggers,.debate-triggers{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap;padding-top:9px;border-top:1px dashed var(--desk-line)}
  .brief-triggers-label{font-size:11px;font-weight:650;color:var(--desk-dim);padding-top:3px;flex:none}
  .trigger-chips{display:flex;flex-wrap:wrap;gap:6px;flex:1}
  .trigger-chip{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;padding:3px 8px;border-radius:7px;background:var(--desk-sidebar);border:1px solid var(--desk-line);color:var(--desk-ink)}
  .trigger-chip.is-warn{background:#FAF4E6;border-color:rgba(182,130,50,0.34);color:#8A5A12}
  .trigger-chip.is-pos{background:#EDF5F0;border-color:rgba(27,96,68,0.28);color:#164D36}
  .brief-risks{display:flex;align-items:flex-start;gap:6px;padding-top:8px;border-top:1px dashed var(--desk-line);font-size:11.5px;color:var(--desk-dim);line-height:1.5}
  .brief-risks .fi{color:var(--desk-gold);margin-top:2px}
  /* Structured Debate Panel & Paired Bull/Bear Callouts */
  .debate-panel{margin:0 0 18px;border:1px solid var(--desk-line);border-radius:12px;background:var(--desk-field);overflow:hidden;font-family:var(--font-sans);break-inside:avoid}
  .debate-panel-head{display:flex;align-items:center;gap:7px;padding:9px 14px;background:var(--desk-sidebar);border-bottom:1px solid var(--desk-line);font-size:12.5px;font-weight:650;color:var(--desk-ink)}
  .debate-grid,.callout-debate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;break-inside:avoid}
  .debate-grid{padding:12px}
  .callout-debate-grid{margin:12px 0 14px}
  .callout-debate-grid .prose-callout{margin:0;height:100%}
  .debate-col{border-radius:10px;padding:12px 13px;border:1px solid var(--desk-line)}
  .debate-col.is-bull{background:#EDF5F0;border-color:rgba(27,96,68,0.22);border-top:2.5px solid #1B6044}
  .debate-col.is-bear{background:#FBF1EC;border-color:rgba(200,90,50,0.24);border-top:2.5px solid #C85A32}
  .debate-col-head{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;margin-bottom:7px}
  .debate-col.is-bull .debate-col-head{color:#164D36}
  .debate-col.is-bear .debate-col-head{color:#9D3F1E}
  .debate-col ul{margin:0;padding-left:16px;font-size:12.5px;line-height:1.62}
  .debate-col li{margin-bottom:5px}
  .debate-item-title{margin-right:4px;color:var(--desk-ink)}
  .debate-ev{display:block;font-family:var(--font-mono);font-size:11px;color:var(--desk-dim);margin-top:1px}
  .debate-verdict{display:flex;align-items:flex-start;gap:9px;padding:11px 14px;background:#EEF2F6;border-top:1px solid rgba(47,77,99,0.2);font-size:12.5px;line-height:1.62}
  .debate-verdict .fi{color:#2F4D63;margin-top:2px}
  .debate-verdict-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px}
  .debate-verdict-top strong{color:#223A4C}
  .debate-conv{font-family:var(--font-mono);font-size:11px;color:var(--desk-dim)}
  .debate-verdict p{margin:0}
  .debate-panel .debate-triggers{padding:9px 14px;border-top:1px solid var(--desk-line);background:var(--desk-paper)}
  .debate-compliance{display:flex;align-items:flex-start;gap:8px;padding:9px 14px;background:#F7ECEF;border-top:1px solid rgba(123,46,69,0.22);font-size:12px;color:#632236}
  .debate-compliance strong{margin-right:6px}
  /* Semantic Callouts */
  .prose-callout{margin:12px 0;padding:11px 14px;border-radius:10px;border:1px solid var(--desk-line);border-left:3px solid var(--desk-pine);background:#EDF5F0;font-family:var(--font-sans);font-size:13px;line-height:1.68;break-inside:avoid}
  .prose-callout p{margin:0 0 5px}.prose-callout p:last-child,.callout-list:last-child{margin-bottom:0}
  .callout-list{margin:0 0 4px;padding-left:18px}
  .callout-list li{margin-bottom:3px}
  .callout-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;margin-bottom:5px;color:var(--desk-pine)}
  .prose-callout.is-risk{border-left-color:var(--desk-gold);background:#FAF4E6}.prose-callout.is-risk .callout-title{color:#8A5A12}
  .prose-callout.is-bull{border-left-color:#1B6044;background:#EDF5F0}.prose-callout.is-bull .callout-title{color:#164D36}
  .prose-callout.is-bear{border-left-color:#C85A32;background:#FBF1EC}.prose-callout.is-bear .callout-title{color:#9D3F1E}
  .prose-callout.is-verdict{border-left-color:#2F4D63;background:#EEF2F6}.prose-callout.is-verdict .callout-title{color:#223A4C}
  .prose-callout.is-compliance{border-left-color:#7B2E45;background:#F7ECEF}.prose-callout.is-compliance .callout-title{color:#632236}
  .prose-callout.is-tip{border-left-color:#4F7B66;background:#F3EFE6}
  .prose-quote{margin:10px 0;padding:8px 13px;border-left:2px solid var(--desk-line-strong);color:var(--desk-dim)}
  /* Financial Tables */
  .table-scroll{overflow-x:auto;margin:14px 0}
  table.results{width:100%;border-collapse:collapse;font:12.5px/1.55 var(--font-sans)}
  table.results th,table.results td{padding:7.5px 10px;border-bottom:1px solid var(--desk-line);text-align:left}
  table.results thead th{background:var(--desk-sidebar);color:var(--desk-pine);font-weight:650;border-top:1.5px solid var(--desk-pine);border-bottom:1.5px solid var(--desk-line-strong)}
  table.results th.num,table.results td.num{text-align:right;font-family:var(--font-mono);font-variant-numeric:tabular-nums lining-nums;white-space:nowrap}
  table.results tbody tr:nth-child(even){background:rgba(243,239,230,0.55)}
  table.results tr{break-inside:avoid}
  .rise{color:#1B6044;font-weight:600}.fall{color:#C85A32;font-weight:600}
  /* Native SVG Charts */
  .fin-chart-card{margin:16px 0;padding:13px 15px;border:1px solid var(--desk-line);border-radius:12px;background:var(--desk-field);font-family:var(--font-sans);break-inside:avoid}
  .fin-chart-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-family:var(--font-display);font-weight:600;font-size:14.5px;margin-bottom:8px;color:var(--desk-ink)}
  .fin-chart-legend{display:flex;flex-wrap:wrap;gap:10px;font-family:var(--font-sans);font-size:11px;font-weight:500;color:var(--desk-dim)}
  .fin-chart-legend span{display:inline-flex;align-items:center;gap:4px}
  .fin-chart-legend i{width:9px;height:8px;border-radius:2px;display:inline-block}
  .fin-chart-legend i.is-dot{width:8px;height:8px;border-radius:50%}
  .fin-chart-kpis{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
  .fin-chart-kpi{background:var(--desk-sidebar);border-radius:7px;padding:4px 9px;display:flex;align-items:baseline;gap:6px}
  .fin-chart-kpi small{font-size:11px;color:var(--desk-dim)}
  .fin-chart-kpi strong{font-family:var(--font-mono);font-size:13px;font-variant-numeric:tabular-nums;color:var(--desk-ink)}
  .plot-svg{width:100%;height:auto;display:block}
  .svg-grid{stroke:rgba(27,67,50,0.12);stroke-dasharray:2 2}.svg-zero{stroke:rgba(27,67,50,0.34);stroke-width:1.1}.svg-axis,.svg-val,.svg-tag{font-size:10px;fill:#525953;font-family:var(--font-mono)}
  .svg-val.is-strong{font-weight:700}.is-radar-label{fill:#191D1A;font-weight:600;font-family:var(--font-sans)}.svg-radar-score{fill:#1B4332;font-weight:700;font-family:var(--font-mono)}
  .fin-chart-formula{padding-top:6px;margin-top:6px;border-top:1px dashed var(--desk-line);font-size:12.5px;color:var(--desk-dim)}
  .fin-chart-foot{margin-top:5px;font-size:11px;color:var(--desk-dim)}
  .math-display{margin:12px 0;text-align:center;overflow-x:auto;font-family:var(--font-serif)}
  .ts-plan-strip{margin:14px 0 0;padding:8px 12px;border-radius:8px;background:var(--desk-sidebar);font:11.5px/1.55 var(--font-mono);color:var(--desk-dim)}
  .ts-sources{margin-top:22px;padding-top:14px;border-top:1px solid var(--desk-line);font:12px/1.6 var(--font-sans);color:var(--desk-dim)}
  .ts-sources h3{margin:0 0 6px;font-size:12.5px;color:var(--desk-ink)}
  .ts-sources ul{margin:0;padding-left:18px}
  .ts-url{font-family:var(--font-mono);font-size:10.5px;opacity:.78;word-break:break-all}
  .ts-footer{margin-top:24px;padding-top:12px;border-top:1px solid var(--desk-line);font:11px/1.5 var(--font-sans);color:var(--desk-dim);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  @media(max-width:680px){.ts-masthead,.debate-grid,.callout-debate-grid{grid-template-columns:1fr}.ts-meta{align-items:flex-start;text-align:left}.report-shell{padding:18px 16px 40px}}
  @media print{
    @page{size:A4;margin:14mm 15mm}
    body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .report-shell{max-width:none;padding:0}
    .report-bar{display:none!important}
  }
</style>
</head>
<body>
  <main class="report-shell">
    <div class="report-bar">
      <span class="report-brand">${birdMark}Findex 机构研报交付 · ${xmlEsc(displayTitle)}</span>
      <button class="print-btn" onclick="window.print()">打印 / 另存为 PDF</button>
    </div>
    <header class="ts-masthead">
      <div>
        <div class="ts-kicker">${birdMark}<span>Findex Institutional Research</span>${stance ? `<span class="brief-stance ${stanceCls}">${xmlEsc(stance)}</span>` : ""}</div>
        <h1 class="ts-title">${xmlEsc(displayTitle)}</h1>
      </div>
      <div class="ts-meta">
        <span>报告日期 <strong>${xmlEsc(dateStamp)}</strong></span>
        ${sourceLine ? `<span>来源口径 <strong>${xmlEsc(sourceLine)}</strong></span>` : ""}
        ${model ? `<span>研究引擎 ${xmlEsc(model)}</span>` : ""}
      </div>
    </header>
    ${briefHtml}
    ${debateHtml}
    ${chartsHtml}
    <article>${body}</article>
    ${planSummaryHtml}
    ${sourcesHtml}
    <footer class="ts-footer">
      <span>Findex 金融研究工作台 · Institutional Tearsheet</span>
      <span>本文件由确定性工具与公开可核验资料生成，仅供研究分析参考，不构成投资承诺或适当性豁免。</span>
    </footer>
  </main>
</body>
</html>`;
  }

  /* ==================== 5. CSV / JSON / UNIFIED BUILDER ==================== */
  function exportCsv(columns, rows) {
    const unwrap = (v) => (v && typeof v === "object" && !Array.isArray(v) ? (v.v ?? (v.f ? "=" + v.f : "")) : v);
    const q = (v) => '"' + String(unwrap(v) ?? "").replaceAll('"', '""') + '"';
    const out = ["\uFEFF" + columns.map(q).join(",")];
    for (const r of rows || []) {
      out.push(columns.map((c, i) => q(Array.isArray(r) ? r[i] : r?.[c])).join(","));
    }
    return out.join("\r\n") + "\r\n";
  }

  function buildDownload(file, targetFormat, reportMeta = null) {
    const fmt = detectFormat(targetFormat || file.format, file.name);
    const filename = ensureExtension(file.name, fmt);
    const content = file.content ?? "";

    if (fmt === "md") {
      return { filename, mime: "text/markdown;charset=utf-8", data: content };
    }
    if (fmt === "tex") {
      const tex = /^\s*\\documentclass\b/.test(content)
        ? content
        : exportLatex(content, { title: filename.replace(/\.tex$/i, ""), ...(reportMeta || {}) });
      return { filename, mime: "application/x-tex;charset=utf-8", data: tex };
    }
    if (fmt === "txt" || fmt === "do" || fmt === "r") {
      return { filename, mime: "text/plain;charset=utf-8", data: content };
    }
    if (fmt === "py") {
      return { filename, mime: "text/x-python;charset=utf-8", data: content };
    }
    if (fmt === "json") {
      let body = typeof content === "string" ? content : JSON.stringify(content, null, 2);
      if (file.sheets && !content) body = JSON.stringify(file.sheets, null, 2);
      return { filename, mime: "application/json;charset=utf-8", data: body };
    }
    if (fmt === "html") {
      const html = /^\s*<!doctype\s+html/i.test(content)
        ? content
        : exportHtml(content, { title: filename.replace(/\.html$/i, ""), ...(reportMeta || {}) });
      return { filename, mime: "text/html;charset=utf-8", data: html };
    }
    if (fmt === "docx") {
      const bytes = exportDocx(content, { title: filename.replace(/\.docx$/i, ""), ...(reportMeta || {}) });
      return { filename, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", data: bytes };
    }
    if (fmt === "xlsx") {
      const sheets = Array.isArray(file.sheets) && file.sheets.length ? file.sheets : null;
      if (!sheets) throw new Error("该文件不包含结构化表格数据，无法导出为 Excel .xlsx。");
      const bytes = exportXlsx(sheets);
      return { filename, mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data: bytes };
    }
    if (fmt === "csv") {
      const text = file.sheets?.length
        ? exportCsv(file.sheets[0].columns, file.sheets[0].rows)
        : content.startsWith("\uFEFF") ? content : "\uFEFF" + content;
      return { filename, mime: "text/csv;charset=utf-8", data: text };
    }
    if (fmt === "dta") {
      if (!globalThis.FinData?.exportStataDTA || !file.sheets?.length) {
        throw new Error("导出 Stata .dta 需要结构化数据表。");
      }
      const sh = file.sheets[0];
      const rows = sh.rows.map((r) => (Array.isArray(r) ? Object.fromEntries(sh.columns.map((c, i) => [c, r[i] ?? ""])) : r));
      const buf = FinData.exportStataDTA({ columns: sh.columns, rows });
      return { filename, mime: "application/octet-stream", data: new Uint8Array(buf) };
    }
    return { filename, mime: "text/plain;charset=utf-8", data: content };
  }

  globalThis.FinFiles = Object.freeze({
    FORMATS,
    detectFormat,
    ensureExtension,
    buildZip,
    exportDocx,
    exportXlsx,
    buildXlsx: exportXlsx,
    buildModelSheets,
    exportLatex,
    exportReplicationCode,
    exportAuditMarkdown,
    exportHtml,
    exportCsv,
    buildDownload,
  });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = globalThis.FinFiles;
  }
})();
