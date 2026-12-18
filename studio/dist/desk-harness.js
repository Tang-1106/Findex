(() => {
  "use strict";

  const clip = (s, n) => String(s == null ? "" : s).slice(0, n);
  const finite = Number.isFinite;
  const r2 = n => (finite(n) ? Number((Math.round((n + 1e-12) * 100) / 100).toFixed(2)) : null);
  const fmt2 = n => (finite(n) ? (Math.round((n + 1e-12) * 100) / 100).toFixed(2) : "");
  const r4 = n => (finite(n) ? Number(n.toFixed(4)) : null);

  function cleanCell(raw) {
    return String(raw == null ? "" : raw)
      .replace(/[*`~]/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normSign(s) {
    return String(s || "")
      .replace(/[−–—﹣－]/g, "-")
      .replace(/[＋]/g, "+")
      .replace(/％/g, "%")
      .replace(/，/g, ",");
  }

  // Parse a pure single number from a table cell (returns null for ranges, formulas, or multi-number text).
  function parsePureNumber(raw) {
    const cleaned = normSign(cleanCell(raw))
      .replace(/[（(][^）)]*[）)]/g, "")
      .replace(/^[约≈~]\s*/, "")
      .trim();
    if (!cleaned || /^(?:—|-|--|N\/A|NA|\/|无|不适用)$/i.test(cleaned)) return null;
    // Reject ranges like "1.5%-2.0%", "3,400-4,080", or formula expressions like "45/3=15"
    if (/\d\s*(?:%|bp|bps|万|亿|元|倍|x)?\s*[-~～至到]\s*[+-]?\d/i.test(cleaned)) return null;
    if (/[=÷×/][^a-zA-Z]*\d/.test(cleaned) && !/\/\s*(?:bp|股|手|年|月|天)$/i.test(cleaned)) return null;
    const m = /^([+-]?\d{1,3}(?:,\d{3})*(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(%|bp|bps|万元\/bp|元\/bp|亿元|百万元|万元|元|倍|x|天|手|股)?$/i.exec(cleaned);
    if (!m) return null;
    const val = Number(m[1].replace(/,/g, ""));
    if (!finite(val)) return null;
    const unit = (m[2] || "").toLowerCase();
    return { val, unit, isPct: unit === "%", raw: cleaned };
  }

  // Parse percentage range like "1.5%–2.0%", "约 2.3%–2.9%", or single "2.5%".
  function parsePctRange(raw) {
    const s = normSign(cleanCell(raw)).replace(/[（(][^）)]*[）)]/g, "").trim();
    const rng = /([+-]?\d+(?:\.\d+)?)\s*%?\s*[-~～至到]\s*([+-]?\d+(?:\.\d+)?)\s*%/.exec(s);
    if (rng) {
      const a = Number(rng[1]), b = Number(rng[2]);
      if (finite(a) && finite(b)) return { lo: Math.min(a, b), hi: Math.max(a, b), isRange: true };
    }
    const single = /^约?\s*([+-]?\d+(?:\.\d+)?)\s*%$/.exec(s);
    if (single) {
      const a = Number(single[1]);
      if (finite(a)) return { lo: a, hi: a, isRange: false };
    }
    return null;
  }

  // Parse monetary range like "4.6 万–5.8 万元" or "4.43-5.56万元".
  function parseMoneyRange(raw) {
    const s = normSign(cleanCell(raw));
    const m = /([+-]?\d+(?:,\d{3})*(?:\.\d+)?)\s*(亿|百万|万)?\s*[-~～至到]\s*([+-]?\d+(?:,\d{3})*(?:\.\d+)?)\s*(亿元|百万元|万元|亿|百万|万|元)/.exec(s);
    if (!m) return null;
    const a = Number(m[1].replace(/,/g, "")), b = Number(m[3].replace(/,/g, ""));
    if (!finite(a) || !finite(b)) return null;
    const unit = m[4].replace(/元$/, "") || m[2] || "元";
    return { lo: Math.min(a, b), hi: Math.max(a, b), unit };
  }

  // Extract all GFM tables with line numbers and nearest section heading.
  function extractMarkdownTables(md) {
    const lines = String(md || "").split(/\r?\n/);
    const tables = [];
    let inFence = false;
    let curSection = "";
    let curSubSection = "";

    const splitRow = line => {
      const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
      return trimmed.split("|").map(c => c.trim());
    };
    const isSepLine = line => {
      const t = line.trim();
      if (!t.includes("|")) return false;
      const cells = splitRow(t);
      return cells.length >= 2 && cells.every(c => /^:?-{2,}:?$/.test(c));
    };

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*```/.test(ln)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const h1 = /^#\s+(.+?)\s*#*$/.exec(ln.trim());
      if (h1) { curSection = h1[1].trim(); curSubSection = ""; continue; }
      const h2 = /^#{2,4}\s+(.+?)\s*#*$/.exec(ln.trim());
      if (h2) { curSubSection = h2[1].trim(); continue; }

      if (ln.includes("|") && i + 1 < lines.length && isSepLine(lines[i + 1])) {
        const headers = splitRow(ln);
        const startLine = i + 1; // 1-based
        const rows = [];
        let j = i + 2;
        while (j < lines.length && lines[j].includes("|") && lines[j].trim().startsWith("|") || (j < lines.length && lines[j].includes("|") && splitRow(lines[j]).length >= Math.max(2, headers.length - 1) && !/^\s*#{1,6}\s/.test(lines[j]) && lines[j].trim() !== "")) {
          if (isSepLine(lines[j])) { j++; continue; }
          rows.push({ line: j + 1, cells: splitRow(lines[j]) });
          j++;
        }
        if (rows.length) {
          tables.push({
            startLine,
            endLine: j,
            section: curSection || curSubSection || "文档顶部",
            subSection: curSubSection,
            headers,
            rows,
            contextBefore: lines.slice(Math.max(0, i - 4), i).join("\n"),
            contextAfter: lines.slice(j, Math.min(lines.length, j + 14)).join("\n")
          });
        }
        i = j - 1;
      }
    }
    return tables;
  }

  // Split markdown into top-level sections (# Heading or ## Q0X).
  function splitSections(md) {
    const lines = String(md || "").split(/\r?\n/);
    const sections = [];
    let inFence = false;
    let cur = { title: "文档导言", key: "", startLine: 1, lines: [] };
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*```/.test(ln)) { inFence = !inFence; cur.lines.push(ln); continue; }
      if (!inFence) {
        const hm = /^(#{1,2})\s+(.+?)\s*#*$/.exec(ln.trim());
        const isQHeading = hm && (hm[1] === "#" || /^(?:Q\d{1,2}\b|第[一二三四五六七八九十\d]+[题章部])/i.test(hm[2]));
        if (isQHeading) {
          if (cur.lines.length) sections.push({ ...cur, endLine: i, body: cur.lines.join("\n") });
          const title = hm[2].trim();
          const qm = /\b(Q0?\d{1,2})\b/i.exec(title);
          cur = { title, key: qm ? qm[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1") : "", startLine: i + 1, lines: [ln] };
          continue;
        }
      }
      cur.lines.push(ln);
    }
    if (cur.lines.length) sections.push({ ...cur, endLine: lines.length, body: cur.lines.join("\n") });
    return sections;
  }

  // Detect closed-book / no-live-network sections from prompt text or attached outlines.
  function detectClosedSections(promptText, attachedTexts = []) {
    const closedKeys = new Set();
    const openKeys = new Set();
    const sources = [String(promptText || ""), ...attachedTexts.map(x => String(x || ""))];
    for (const src of sources) {
      if (!src) continue;
      // Table rows like "| Q07 | ... | 封闭情景 | 10 分 |"
      const rowRx = /\|\s*(Q0?\d{1,2})\s*\|[^\n]*?(封闭数据|封闭情景|封闭材料|无需联网|开放实时)/gi;
      let m;
      while ((m = rowRx.exec(src)) !== null) {
        const k = m[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1");
        if (/开放实时/.test(m[2])) openKeys.add(k);
        else closedKeys.add(k);
      }
      // Heading + metadata block like "## Q07：...\n> ... 封闭宏观情景（无需联网"
      const secRx = /(?:^|\n)#{1,3}\s*(Q0?\d{1,2})[^\n]*\n(?:[^\n]*\n){0,4}[^\n]*(封闭(?:数据|情景|宏观情景|材料)|无需联网|开放实时)/gi;
      while ((m = secRx.exec(src)) !== null) {
        const k = m[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1");
        if (/开放实时/.test(m[2])) openKeys.add(k);
        else closedKeys.add(k);
      }
    }
    for (const k of openKeys) closedKeys.delete(k);
    return { closedKeys, openKeys };
  }

  // =========================================================================
  // Pillar 1: Structured Verified Fact Ledger v5.0 (Finance + Econometrics + Scripts + Live Intel + URLs/DOIs)
  // =========================================================================
  function normalizeUrl(raw) {
    const s = String(raw || "").trim().replace(/[),.;:!?\]}>'"`，。；、）】【《》「」`]+$/, "");
    if (!/^https?:\/\//i.test(s)) return "";
    return s;
  }

  function canonicalizeUrl(raw) {
    const s = normalizeUrl(raw);
    if (!s) return "";
    try {
      const u = new URL(s);
      u.hash = "";
      for (const key of [...u.searchParams.keys()]) {
        if (/^(?:utm_[a-z0-9_]+|spm|from|ref|fbclid|gclid|igshid|nsukey|isappinstalled|mkt_tok)$/i.test(key)) {
          u.searchParams.delete(key);
        }
      }
      u.searchParams.sort();
      return u.toString().replace(/\/+$/, "");
    } catch {
      return s.replace(/#.*$/, "").replace(/\/+$/, "");
    }
  }

  function extractUrlsFromText(txt) {
    const out = [];
    const rx = /https?:\/\/[^\s)\]>'"`，。；、）】【《》「」`]+/gi;
    let m;
    while ((m = rx.exec(String(txt || ""))) !== null) {
      const u = normalizeUrl(m[0]);
      if (u) out.push(u);
    }
    return out;
  }

  function normalizeDoi(raw) {
    let s = String(raw || "").trim()
      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
      .replace(/^[`'"(\[<（【《「]+/, "")
      .replace(/[.,;:!?\]}>'"`，。；、）】【《》「」`]+$/, "");
    while (s.endsWith(")")) {
      const opens = (s.match(/\(/g) || []).length;
      const closes = (s.match(/\)/g) || []).length;
      if (closes > opens) s = s.slice(0, -1).replace(/[.,;:!?\]}>'"`]+$/, "");
      else break;
    }
    return s.toLowerCase();
  }

  function extractDoisFromText(txt) {
    const out = [];
    const rx = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/gi;
    let m;
    while ((m = rx.exec(String(txt || ""))) !== null) {
      const d = normalizeDoi(m[1]);
      if (d && d.length > 7) out.push(d);
    }
    return out;
  }

  function createFactLedger() {
    const quotes = new Map();
    const intel = new Map();
    const financials = new Map();
    const macro = [];
    const computations = [];
    const panels = [];
    const descriptives = [];
    const empiricalModels = [];
    const verifiedPapers = [];
    const verifiedUrls = new Set();
    const verifiedDois = new Set();
    const rawClosedPromptSnippets = [];
    const webEvidence = [];
    const filings = [];
    const consensus = new Map();
    const yieldCurves = [];
    const scriptRuns = [];
    const fanoutDigests = [];

    const symKey = (sym, name) => String(sym || name || "").replace(/\.(SH|SZ|BJ|HK|US)$/i, "").replace(/^(sh|sz|bj|hk)/i, "").trim().toUpperCase();
    const addUrl = u => {
      const nu = normalizeUrl(u);
      if (nu) {
        verifiedUrls.add(nu);
        const cu = canonicalizeUrl(nu);
        if (cu && cu !== nu) verifiedUrls.add(cu);
      }
    };
    const addArxivId = rawId => {
      const id = String(rawId || "").trim().replace(/^arxiv:/i, "").replace(/^https?:\/\/arxiv\.org\/(?:abs|pdf)\//i, "").replace(/\.pdf$/i, "");
      if (!id || !/^\d{4}\.\d{4,5}(?:v\d+)?$|^[a-z-]+\/\d{7}(?:v\d+)?$/i.test(id)) return;
      const base = id.replace(/v\d+$/i, "");
      addUrl("https://arxiv.org/abs/" + id);
      addUrl("https://arxiv.org/pdf/" + id);
      addUrl("https://arxiv.org/pdf/" + id + ".pdf");
      if (base !== id) {
        addUrl("https://arxiv.org/abs/" + base);
        addUrl("https://arxiv.org/pdf/" + base);
        addUrl("https://arxiv.org/pdf/" + base + ".pdf");
      }
    };
    const addDoi = d => {
      const nd = normalizeDoi(d);
      if (nd && /^10\.\d{4,9}\//.test(nd)) {
        verifiedDois.add(nd);
        verifiedUrls.add("https://doi.org/" + nd);
      }
    };
    const ingestTextProvenance = txt => {
      for (const u of extractUrlsFromText(txt)) addUrl(u);
      for (const d of extractDoisFromText(txt)) addDoi(d);
    };
    const collectNumericLeaves = (obj, prefix = "", out = {}, depth = 0, limit = 48) => {
      if (depth > 3 || Object.keys(out).length >= limit || obj == null) return out;
      if (typeof obj === "number" && finite(obj)) {
        if (prefix) out[prefix] = obj;
        return out;
      }
      if (Array.isArray(obj)) {
        if (obj.length <= 8) {
          obj.forEach((item, idx) => collectNumericLeaves(item, `${prefix}[${idx}]`, out, depth + 1, limit));
        }
        return out;
      }
      if (typeof obj === "object") {
        for (const [k, v] of Object.entries(obj)) {
          if (Object.keys(out).length >= limit) break;
          const nextKey = prefix ? `${prefix}.${k}` : k;
          if (typeof v === "number" && finite(v)) out[nextKey] = v;
          else if (v && typeof v === "object") collectNumericLeaves(v, nextKey, out, depth + 1, limit);
        }
      }
      return out;
    };

    function record(name, args, val) {
      if (!val || typeof val !== "object") return;
      if (name === "excerpt") {
        let txt = "";
        if (typeof val.text === "string") txt = val.text.slice(0, 14000);
        else if (Array.isArray(val.paragraphs) && val.paragraphs.length) {
          txt = val.paragraphs.map(p => String(p?.text || "")).join("\n").slice(0, 14000);
        }
        if (txt) {
          rawClosedPromptSnippets.push(txt);
          ingestTextProvenance(txt);
        }
        return;
      }
      if (name === "web_search") {
        for (const it of (val.items || [])) {
          const u = it?.url || it?.link;
          if (u) addUrl(u);
          if (it?.snippet) ingestTextProvenance(it.snippet);
          if (it?.title) ingestTextProvenance(it.title);
          if (u || it?.title) {
            webEvidence.push({
              tool: "web_search",
              title: clip(it.title || "", 120),
              url: normalizeUrl(u || ""),
              source: clip(it.source || "", 48),
              publishedAt: clip(it.publishedAt || it.date || "", 32),
              ...(it.authorityTier ? { authorityTier: it.authorityTier } : {})
            });
          }
        }
        return;
      }
      if (name === "news_wire") {
        for (const it of (val.items || [])) {
          if (!it || typeof it !== "object") continue;
          const u = it.url || it.docurl || it.link || it.uri;
          if (u) addUrl(u);
          if (it.summary || it.snippet || it.content) ingestTextProvenance(it.summary || it.snippet || it.content);
          webEvidence.push({
            tool: "news_wire",
            title: clip(it.title || it.summary || "", 120),
            url: normalizeUrl(u || ""),
            source: clip(it.source || "", 48),
            publishedAt: clip(it.publishedAt || it.time || it.date || "", 32)
          });
        }
        return;
      }
      if (name === "fetch_url") {
        if (val.url) addUrl(val.url);
        if (val.finalUrl) addUrl(val.finalUrl);
        if (args?.url) addUrl(args.url);
        const bodyTxt = typeof val.text === "string" ? val.text : (typeof val.markdown === "string" ? val.markdown : (typeof val.content === "string" ? val.content : ""));
        if (bodyTxt) ingestTextProvenance(bodyTxt.slice(0, 20000));
        const regTables = Array.isArray(val.registeredTables) ? val.registeredTables : [];
        webEvidence.push({
          tool: "fetch_url",
          title: clip(val.title || "", 120),
          url: normalizeUrl(val.finalUrl || val.url || args?.url || ""),
          publishedAt: clip(val.publishedDate || val.publishedAt || "", 32),
          ...(regTables.length ? { registeredTables: regTables.slice(0, 8) } : {}),
          ...(Array.isArray(val.tables) ? { tableCount: val.tables.length } : {})
        });
        return;
      }
      if (name === "research_fanout") {
        for (const u of (val.verifiedUrls || [])) addUrl(u);
        for (const d of (val.verifiedDois || [])) addDoi(d);
        const evList = Array.isArray(val.evidence) ? val.evidence : (Array.isArray(val.items) ? val.items : []);
        for (const it of evList) {
          if (!it || typeof it !== "object") continue;
          for (const u of [it.url, it.pdfUrl, it.detailUrl, it.link, it.oaUrl]) if (u) addUrl(u);
          if (it.doi) addDoi(it.doi);
          if (it.arxivId) addArxivId(it.arxivId);
          if (it.snippet) ingestTextProvenance(it.snippet);
          if (it.deepExcerpt) ingestTextProvenance(it.deepExcerpt);
          webEvidence.push({
            tool: "research_fanout",
            channel: it.channel || "",
            title: clip(it.title || "", 120),
            url: normalizeUrl(it.url || it.pdfUrl || it.detailUrl || ""),
            source: clip(it.source || "", 48),
            publishedAt: clip(it.publishedAt || it.date || "", 32)
          });
        }
        if (Array.isArray(val.registeredTables)) {
          for (const t of val.registeredTables) if (t?.sourceUrl) addUrl(t.sourceUrl);
        }
        fanoutDigests.push({
          totalQueries: val.totalQueries ?? args?.queries?.length ?? 0,
          succeeded: val.succeeded ?? 0,
          uniqueItems: val.uniqueItems ?? evList.length,
          verifiedUrlCount: Array.isArray(val.verifiedUrls) ? val.verifiedUrls.length : evList.filter(x => x?.url).length
        });
        return;
      }
      if (name === "filings" || name === "filings_search") {
        if (val.url) addUrl(val.url);
        if (val.pdfUrl) addUrl(val.pdfUrl);
        if (args?.extractSection?.url) addUrl(args.extractSection.url);
        if (typeof val.text === "string" || typeof val.content === "string") {
          ingestTextProvenance(String(val.text || val.content || "").slice(0, 20000));
        }
        const fItems = Array.isArray(val.items) ? val.items : (Array.isArray(val.filings) ? val.filings : (Array.isArray(val.announcements) ? val.announcements : []));
        for (const it of fItems) {
          if (!it || typeof it !== "object" || it.error) continue;
          const adjUrl = it.adjunctUrl ? (/^https?:\/\//i.test(it.adjunctUrl) ? it.adjunctUrl : "https://static.cninfo.com.cn/" + String(it.adjunctUrl).replace(/^\/+/, "")) : "";
          for (const u of [it.url, it.pdfUrl, it.detailUrl, it.filingUrl, it.htmlUrl, adjUrl]) if (u) addUrl(u);
          filings.push({
            symbol: it.symbol || it.secCode || val.symbol || args?.symbol || "",
            name: clip(it.name || it.secName || val.name || "", 48),
            market: it.market || val.market || args?.market || "",
            form: it.form || it.category || it.type || "",
            title: clip(it.title || it.announcementTitle || "", 120),
            date: clip(it.filingDate || it.reportDate || it.noticeDate || it.date || it.announcementTime || "", 24),
            accession: it.accessionNumber || it.adsh || it.artCode || "",
            url: normalizeUrl(it.pdfUrl || it.url || adjUrl || it.detailUrl || "")
          });
        }
        return;
      }
      if (name === "consensus" || name === "earnings_consensus") {
        for (const u of [val.url, val.pdfUrl, val.detailUrl]) if (u) addUrl(u);
        for (const u of (val.sourceUrls || [])) addUrl(u);
        const repLists = [val.recentReports, val.reports, val.industryReports, val.macroReports, val.items].filter(Array.isArray);
        for (const list of repLists) {
          for (const r of list) {
            if (!r || typeof r !== "object") continue;
            for (const u of [r.url, r.detailUrl, r.pdfUrl]) if (u) addUrl(u);
            if (r.infoCode) {
              addUrl(`https://data.eastmoney.com/report/zw_stock.jshtml?infocode=${r.infoCode}`);
              addUrl(`https://pdf.dfcfw.com/pdf/H3_${r.infoCode}_1.pdf`);
            }
          }
        }
        const sym = val.symbol || args?.symbol || val.scope || args?.scope || "market";
        const k = symKey(sym, val.name || sym);
        const tp = val.targetPrice || val.consensusOverview || null;
        const ratings = val.ratingSummary || val.ratings || null;
        const forecasts = Array.isArray(val.consensusForecast) ? val.consensusForecast : (Array.isArray(val.yearlyEpsForecast) ? val.yearlyEpsForecast : (Array.isArray(val.forecasts) ? val.forecasts : []));
        const brokerCount = ratings?.brokerCount ?? ratings?.orgCount ?? ratings?.RATING_ORG_NUM ?? val.brokerCount ?? (Array.isArray(val.recentReports) ? val.recentReports.length : null);
        consensus.set(k, {
          symbol: val.symbol || args?.symbol || "",
          name: val.name || "",
          scope: val.scope || args?.scope || "stock",
          ...(tp ? { targetPrice: tp } : {}),
          ...(ratings ? { ratings } : {}),
          ...(forecasts.length ? { forecasts: forecasts.slice(0, 6) } : {}),
          ...(brokerCount != null ? { brokerCount: Number(brokerCount) } : {}),
          asOf: clip(val.asOf || val.date || "", 24)
        });
        return;
      }
      if (name === "yield_curves" || name === "yield_curve" || name === "yield_curve_live") {
        for (const u of [val.url, ...(Array.isArray(val.sourceUrls) ? val.sourceUrls : []), ...(Array.isArray(val.sources) ? val.sources.map(s => typeof s === "string" ? s : s?.url) : [])]) {
          if (u) addUrl(u);
        }
        const extractPts = c => {
          if (!c) return [];
          const arr = Array.isArray(c) ? c : (Array.isArray(c.tenors) ? c.tenors : (Array.isArray(c.points) ? c.points : (Array.isArray(c.instruments) ? c.instruments : [])));
          return arr.slice(0, 16).map(p => ({
            tenor: p.tenor || p.label || (p.maturity != null ? `${p.maturity}Y` : ""),
            maturity: p.maturity ?? null,
            yieldPct: p.yieldPct ?? p.ratePct ?? p.rate ?? p.yield ?? null
          }));
        };
        yieldCurves.push({
          market: val.market || args?.market || "both",
          asOf: clip(val.asOf || val.date || val.us?.date || val.cn?.date || "", 24),
          ...(val.us ? { usDate: val.us.date || "", usPoints: extractPts(val.us) } : {}),
          ...(val.cn ? { cnDate: val.cn.date || "", cnPoints: extractPts(val.cn.sovereign || val.cn) } : {}),
          ...(Array.isArray(val.instruments) ? { instrumentsCount: val.instruments.length } : {}),
          ...(val.spreads ? { spreads: val.spreads } : {}),
          ...(val.moneyMarket ? { moneyMarket: val.moneyMarket } : {})
        });
        return;
      }
      if (name === "run_script") {
        if (val.ok === false || val.error) return;
        const facts = {};
        if (Array.isArray(val.emittedFacts)) {
          for (const f of val.emittedFacts.slice(0, 64)) {
            if (!f || typeof f !== "object" || !f.key) continue;
            facts[String(f.key)] = f.unit || f.note
              ? { value: f.value, ...(f.unit ? { unit: f.unit } : {}), ...(f.note ? { note: clip(f.note, 80) } : {}) }
              : f.value;
          }
        } else if (val.emittedFacts && typeof val.emittedFacts === "object") {
          for (const [fk, fv] of Object.entries(val.emittedFacts).slice(0, 64)) {
            facts[fk] = fv;
          }
        }
        if (val.result != null) {
          if (typeof val.result === "number" && finite(val.result)) {
            if (facts.result === undefined) facts.result = val.result;
          } else if (typeof val.result === "object") {
            const leaves = collectNumericLeaves(val.result, "", {}, 0, 48);
            for (const [lk, lv] of Object.entries(leaves)) {
              if (facts[lk] === undefined) facts[lk] = lv;
            }
          }
          try { ingestTextProvenance(JSON.stringify(val.result).slice(0, 12000)); } catch {}
        }
        if (typeof val.stdout === "string") ingestTextProvenance(val.stdout.slice(0, 8000));
        const emittedTables = Array.isArray(val.emittedTables)
          ? val.emittedTables.slice(0, 8).map(t => ({ id: t.id || "", name: clip(t.name || "", 48), rows: t.rows ?? null, cols: t.cols ?? null }))
          : [];
        const runEntry = {
          id: `S${scriptRuns.length + 1}`,
          purpose: clip(val.purpose || args?.purpose || "sandbox script", 100),
          scriptHash: val.scriptHash || "",
          runtime: val.runtime || "",
          elapsedMs: val.elapsedMs ?? null,
          facts,
          ...(emittedTables.length ? { emittedTables } : {})
        };
        scriptRuns.push(runEntry);
        computations.push({ id: `C${computations.length + 1}`, kind: "run_script", data: runEntry });
        return;
      }
      if (name === "papers") {
        for (const p of (val.items || [])) {
          if (!p || typeof p !== "object") continue;
          const doi = normalizeDoi(p.doi || p.DOI || "");
          if (doi) addDoi(doi);
          if (p.url) addUrl(p.url);
          if (p.absUrl || p.abs_url) addUrl(p.absUrl || p.abs_url);
          if (p.arxivUrl || p.arxiv_url) addUrl(p.arxivUrl || p.arxiv_url);
          if (p.arxivId || p.arxiv_id) addArxivId(p.arxivId || p.arxiv_id);
          if (p.url && /arxiv\.org\/(?:abs|pdf)\//i.test(p.url)) addArxivId(p.url);
          const oaUrl = normalizeUrl(p.oaUrl || p.oa_url || p.pdfUrl || p.pdf_url || "");
          if (oaUrl) addUrl(oaUrl);
          if (p.url) for (const d of extractDoisFromText(p.url)) addDoi(d);
          const citedBy = p.citedByCount ?? p.cited_by_count ?? p.citations ?? null;
          verifiedPapers.push({
            doi,
            ...(p.arxivId || p.arxiv_id ? { arxivId: p.arxivId || p.arxiv_id } : {}),
            title: clip(p.title || "", 140),
            authors: Array.isArray(p.author) ? p.author.slice(0, 4) : (Array.isArray(p.authors) ? p.authors.slice(0, 4) : []),
            year: p.year ?? null,
            journal: clip(p.journal || "", 80),
            url: p.url || (doi ? `https://doi.org/${doi}` : ""),
            ...(citedBy != null ? { citedByCount: Number(citedBy) } : {}),
            ...(oaUrl ? { oaUrl } : {}),
            ...(p.abstract ? { abstract: clip(p.abstract, 280) } : {})
          });
        }
        return;
      }
      if (name === "quote" && Array.isArray(val.items)) {
        for (const it of val.items) {
          if (!it || it.error) continue;
          const k = symKey(it.symbol, it.name);
          const f = it.fundamentals || {};
          quotes.set(k, {
            symbol: it.symbol, name: it.name, price: it.price,
            totalMarketCapYi: f.totalMarketCapYi ?? f.totalMarketCapBillionUSD ?? null,
            peTtm: f.peTtm ?? null, pb: f.pb ?? null,
            asOf: String(it.time || "").slice(0, 10), source: it.source || ""
          });
        }
        return;
      }
      if (name === "market_intel") {
        const list = Array.isArray(val.items) ? val.items : [val];
        for (const it of list) {
          if (!it || it.error) continue;
          const k = symKey(it.symbol, it.name);
          const vp = it.valuationPercentiles;
          intel.set(k, {
            symbol: it.symbol, name: it.name,
            peTtm: vp?.peTtm?.current ?? null,
            pe3yPct: vp?.peTtm?.win3Y?.percentilePct ?? null,
            pbMrq: vp?.pbMrq?.current ?? null,
            pb3yPct: vp?.pbMrq?.win3Y?.percentilePct ?? null,
            asOf: vp?.asOf || it.technicals?.asOf || ""
          });
        }
        return;
      }
      if (name === "financials" && Array.isArray(val.items)) {
        for (const it of val.items) {
          if (!it || it.error) continue;
          for (const sf of (it.secFilings || [])) if (sf?.url) addUrl(sf.url);
          for (const an of (it.latestAnnouncements || [])) if (an?.url) addUrl(an.url);
          const k = symKey(it.symbol, it.name);
          const r = it.latestReport || {};
          const ann = it.latestAnnualReport || (Array.isArray(it.annualReports) ? it.annualReports[0] : null) ||
            (Array.isArray(it.reports) ? it.reports.find(x => /年报|12-31/.test(String(x.reportPeriod || x.reportDate || ""))) : null);
          financials.set(k, {
            symbol: it.symbol, name: it.name, market: it.market || "",
            latestPeriod: r.reportPeriod || r.reportDate || "",
            latestDate: r.reportDate || "",
            revenueYi: r.revenueYi ?? r.revenueBillion ?? null,
            netProfitYi: r.netProfitYi ?? r.netProfitBillion ?? null,
            grossMarginPct: r.grossMarginPct ?? null,
            parentNetMarginPct: r.parentNetMarginPct ?? null,
            rdExpenseYi: r.rdExpenseYi ?? r.rdBillion ?? null,
            rdRatioPct: r.rdRatioPct ?? null,
            ocfYi: r.operatingCashFlowYi ?? r.operatingCashFlowBillion ?? null,
            capexYi: r.capexYi ?? r.capexBillion ?? null,
            fcfYi: r.freeCashFlowYi ?? r.freeCashFlowBillion ?? null,
            latestAnnualPeriod: ann ? (ann.reportPeriod || ann.fiscalYear || ann.reportDate || "") : "",
            latestAnnualDate: ann ? (ann.reportDate || "") : "",
            annualRevenueYi: ann ? (ann.revenueYi ?? ann.revenueBillion ?? null) : null,
            annualNetProfitYi: ann ? (ann.netProfitYi ?? ann.netIncomeBillion ?? null) : null
          });
        }
        return;
      }
      if (name === "macro" && Array.isArray(val.items)) {
        for (const it of val.items) {
          if (!it || it.error) continue;
          if (it.url) addUrl(it.url);
          const period = String(it.latest?.period || it.latest?.date || "").trim();
          macro.push({ indicator: it.indicator || it.name || "", name: it.name || it.indicator || "", period, latest: it.latest || {} });
        }
        return;
      }
      // Econometric & Empirical Tools
      if (name === "panel") {
        const onsets = val.observedOnsets && typeof val.observedOnsets === "object" ? val.observedOnsets : null;
        panels.push({
          table: args?.table || "",
          entities: val.entities ?? null,
          periods: val.periods ?? null,
          n: val.rows ?? val.n ?? null,
          balanced: Boolean(val.balanced),
          duplicateKeys: val.duplicateKeys ?? 0,
          reversingEntities: val.reversingEntities ?? 0,
          cohortCount: onsets ? Object.keys(onsets).length : (val.cohorts?.length ?? 0),
          observedOnsets: onsets
        });
        return;
      }
      if (name === "describe") {
        descriptives.push({
          table: args?.table || "",
          usedRows: val.usedRows ?? null,
          completeOnly: Boolean(args?.completeOnly),
          winsorPct: args?.winsorPct ?? 0,
          vars: (val.stats || []).slice(0, 30).map(s => ({
            field: s.field, n: s.n, mean: s.mean, sd: s.sd, median: s.median ?? s.p50 ?? null
          }))
        });
        return;
      }
      if (name === "estimate" || name === "compare") {
        if (val.estimable === false) return;
        const rawModels = Array.isArray(val.models)
          ? val.models
          : (Array.isArray(val.quantiles) ? val.quantiles : ((Array.isArray(val.terms) || val.n != null || val.betaLocation != null || val.order != null || val.categories != null) ? [val] : []));
        const outerModelType = String(args?.model || val.model || rawModels[0]?.model || "").toLowerCase();
        const models = rawModels.map(m => {
          const mType = m.model || m.estimator || outerModelType || "";
          const pseudoR2 = m.pseudoR2 ?? m.mcfaddenR2 ?? null;
          const pseudoR1 = m.pseudoR1 ?? null;
          const rocAuc = m.rocAuc ?? m.auc ?? null;
          const cIndex = m.cIndex ?? m.concordance ?? null;
          const logLik = m.logLik ?? m.logLikelihood ?? null;
          const rawAme = m.ame ?? m.marginalEffects ?? null;
          const ame = Array.isArray(rawAme) ? rawAme.slice(0, 16) : (rawAme && typeof rawAme === "object" ? rawAme : null);
          const ar1P = m.ar1P ?? val.ar1P ?? null;
          const ar2P = m.ar2P ?? val.ar2P ?? null;
          const hansenP = m.hansenP ?? val.hansenP ?? null;
          const instrumentCount = m.instrumentCount ?? val.instrumentCount ?? null;
          const groupCount = m.groupCount ?? val.groupCount ?? null;
          const adjustmentSpeed = m.adjustmentSpeed ?? val.adjustmentSpeed ?? null;
          return {
            label: m.label || m.name || (m.tau != null ? `Q(${m.tau})` : (mType ? `${mType}(${args?.y || args?.duration || ""})` : "")),
            ...(mType ? { model: mType } : {}),
            ...(m.tau != null ? { tau: m.tau } : {}),
            n: m.n ?? m.nObs ?? val.n ?? val.nObs ?? null,
            ...(m.events != null ? { events: m.events } : {}),
            coef: m.coefficient ?? m.coef ?? m.betaLocation ?? null,
            se: m.se ?? m.seShock ?? null,
            t: m.t ?? m.z ?? null,
            p: m.p ?? null,
            stars: m.stars || "",
            r2: m.r2 ?? null,
            adjR2: m.adjustedR2 ?? m.adjR2 ?? null,
            withinR2: m.withinR2 ?? null,
            ...(m.betweenR2 != null ? { betweenR2: m.betweenR2 } : {}),
            ...(m.overallR2 != null ? { overallR2: m.overallR2 } : {}),
            ...(pseudoR2 != null ? { pseudoR2 } : {}),
            ...(pseudoR1 != null ? { pseudoR1 } : {}),
            ...(m.lrChi2 != null ? { lrChi2: m.lrChi2, lrP: m.lrP ?? null } : {}),
            ...(rocAuc != null ? { rocAuc } : {}),
            ...(cIndex != null ? { cIndex } : {}),
            ...(logLik != null ? { logLik } : {}),
            ...(ame != null ? { ame } : {}),
            ...(m.sigma != null ? { sigma: m.sigma } : {}),
            ...(m.sigmaU != null ? { sigmaU: m.sigmaU, sigmaE: m.sigmaE ?? null, rho: m.rho ?? null } : {}),
            ...(ar1P != null ? { ar1P } : {}),
            ...(ar2P != null ? { ar2P } : {}),
            ...(hansenP != null ? { hansenP } : {}),
            ...(instrumentCount != null ? { instrumentCount } : {}),
            ...(groupCount != null ? { groupCount } : {}),
            ...(adjustmentSpeed != null ? { adjustmentSpeed } : {}),
            seType: m.seType || "",
            clusters: m.clusters ?? null,
            entityFE: Boolean(m.settings?.entityFE ?? args?.entity),
            timeFE: Boolean(m.settings?.timeFE ?? args?.time),
            extraFE: m.settings?.extraFE || args?.extraFE || [],
            terms: Array.isArray(m.terms) ? m.terms.slice(0, 24).map(tm => ({
              name: tm.name, coef: tm.coef, se: tm.se, t: tm.t ?? tm.z ?? null, p: tm.p, stars: tm.stars || "",
              ...(tm.hazardRatio != null || tm.hr != null ? { hazardRatio: tm.hazardRatio ?? tm.hr } : {})
            })) : []
          };
        });
        const taus = Array.isArray(val.taus)
          ? val.taus
          : models.map(m => m.tau).filter(x => x != null);
        const crossingWarning = Boolean(val.crossingWarning || rawModels.some(m => m.crossingWarning));
        const cIndex = val.cIndex ?? val.concordance ?? models[0]?.cIndex ?? null;
        const ar1P = val.ar1P ?? models[0]?.ar1P ?? null;
        const ar2P = val.ar2P ?? models[0]?.ar2P ?? null;
        const hansenP = val.hansenP ?? models[0]?.hansenP ?? null;
        const hansenStat = val.hansenStat ?? models[0]?.hansenStat ?? null;
        const instrumentCount = val.instrumentCount ?? models[0]?.instrumentCount ?? null;
        const groupCount = val.groupCount ?? models[0]?.groupCount ?? null;
        const adjustmentSpeed = val.adjustmentSpeed ?? models[0]?.adjustmentSpeed ?? null;
        // Chap 5/9/12/13 specialist model metadata (RE, FD, Tobit, TruncReg, MLogit, Bartik, ARIMA)
        const isArimaKind = /^(?:arima|arma|ar|ma)$/i.test(outerModelType);
        const normKind = /^(?:logit|probit|ppml|quantile|cox|gmm|re|fd|tobit|truncreg|mlogit|bartik)$/i.test(outerModelType)
          ? outerModelType
          : (isArimaKind ? "arima" : name);
        const tobitScale = normKind === "tobit"
          ? (val.scaleFactor ?? val.phiZ ?? val.unconditionalScale ?? val.marginalEffects?.scaleFactor ??
            (Array.isArray(val.marginalEffects) && val.marginalEffects[0] && finite(val.marginalEffects[0].unconditional) && finite(val.marginalEffects[0].latent) && Math.abs(val.marginalEffects[0].latent) > 1e-9
              ? Math.abs(val.marginalEffects[0].unconditional / val.marginalEffects[0].latent)
              : (finite(val.meUnconditional) && finite(val.meLatent) && Math.abs(val.meLatent) > 1e-9 ? Math.abs(val.meUnconditional / val.meLatent) : null)))
          : null;
        const rec = {
          id: `M${empiricalModels.length + 1}`,
          tool: name,
          kind: normKind,
          table: args?.table || "",
          y: args?.y || args?.duration || "",
          x: Array.isArray(args?.x) ? args.x : (args?.x ? [args.x] : []),
          ...(taus.length ? { taus } : {}),
          ...(crossingWarning ? { crossingWarning: true } : {}),
          ...(cIndex != null ? { cIndex } : {}),
          ...(val.variant ? { variant: val.variant } : {}),
          ...(ar1P != null ? { ar1P } : {}),
          ...(ar2P != null ? { ar2P } : {}),
          ...(hansenP != null ? { hansenP } : {}),
          ...(hansenStat != null ? { hansenStat } : {}),
          ...(instrumentCount != null ? { instrumentCount } : {}),
          ...(groupCount != null ? { groupCount } : {}),
          ...(adjustmentSpeed != null ? { adjustmentSpeed } : {}),
          models
        };
        if (normKind === "re") {
          rec.sigmaU = val.sigmaU ?? null;
          rec.sigmaE = val.sigmaE ?? null;
          rec.rho = val.rho ?? null;
          rec.thetaMean = val.thetaMean ?? val.theta ?? null;
          if (val.withinR2 != null) rec.withinR2 = val.withinR2;
          if (val.betweenR2 != null) rec.betweenR2 = val.betweenR2;
          if (val.overallR2 != null) rec.overallR2 = val.overallR2;
        } else if (normKind === "fd") {
          rec.wooldridgeF = val.wooldridgeF ?? val.wooldridgeTest?.f ?? null;
          rec.wooldridgeP = val.wooldridgeP ?? val.wooldridgeTest?.p ?? null;
          rec.ar1Rho = val.ar1Rho ?? val.wooldridgeTest?.rho ?? null;
        } else if (normKind === "tobit") {
          rec.sigma = val.sigma ?? null;
          rec.lower = val.lower ?? args?.lower ?? args?.ll ?? 0;
          rec.upper = val.upper ?? args?.upper ?? args?.ul ?? null;
          rec.leftCensored = val.leftCensored ?? val.nLeftCensored ?? null;
          rec.rightCensored = val.rightCensored ?? val.nRightCensored ?? null;
          rec.uncensored = val.uncensored ?? val.nUncensored ?? null;
          if (finite(tobitScale)) rec.scaleFactor = r4(tobitScale);
          if (val.marginalEffects) rec.marginalEffects = Array.isArray(val.marginalEffects) ? val.marginalEffects.slice(0, 12) : val.marginalEffects;
          if (val.mcdonaldMoffitt) rec.mcdonaldMoffitt = val.mcdonaldMoffitt;
        } else if (normKind === "truncreg") {
          rec.sigma = val.sigma ?? null;
          rec.lower = val.lower ?? args?.lower ?? args?.ll ?? null;
          rec.upper = val.upper ?? args?.upper ?? args?.ul ?? null;
          rec.meanImr = val.meanImr ?? val.imrMean ?? null;
          rec.attenuationFactor = val.attenuationFactor ?? null;
        } else if (normKind === "mlogit") {
          rec.baseCategory = val.baseCategory ?? args?.baseCategory ?? null;
          rec.categories = Array.isArray(val.categories) ? val.categories.slice(0, 12) : [];
          rec.signReversals = Array.isArray(val.signReversals) ? val.signReversals.slice(0, 12) : [];
          rec.pseudoR2 = val.pseudoR2 ?? val.mcfaddenR2 ?? null;
          rec.lrChi2 = val.lrChi2 ?? null;
          rec.lrP = val.lrP ?? null;
        } else if (normKind === "bartik") {
          rec.betaLocation = val.betaLocation ?? val.beta ?? null;
          rec.betaShock = val.betaShock ?? null;
          rec.equivalenceDiff = val.equivalenceDiff ?? (finite(val.betaLocation) && finite(val.betaShock) ? Math.abs(val.betaLocation - val.betaShock) : null);
          rec.seShock = val.seShock ?? null;
          rec.seLocation = val.seLocation ?? null;
          rec.shockCount = val.shockCount ?? val.nShocks ?? null;
        } else if (normKind === "arima") {
          rec.order = val.order || [args?.p ?? 0, args?.d ?? 0, args?.q ?? 0];
          rec.maxArRootModulus = val.maxArRootModulus ?? val.maxRootModulus ?? null;
          rec.cyclePeriod = val.cyclePeriod ?? val.dominantCyclePeriod ?? null;
          rec.invertible = typeof val.invertible === "boolean" ? val.invertible : (typeof val.maInvertible === "boolean" ? val.maInvertible : null);
          rec.overDifferenced = Boolean(val.overDifferenced ?? val.overDifferencingWarning);
          rec.rho1 = val.rho1 ?? val.acf1 ?? null;
          rec.aic = val.aic ?? null;
          rec.bic = val.bic ?? null;
          rec.oosRmse = val.oosRmse ?? val.oos?.rmse ?? null;
        }
        empiricalModels.push(rec);
        return;
      }
      if (name === "timeseries") {
        const tsKindRaw = String(val.kind || args?.kind || "").toLowerCase();
        const varRaw = val.varAnalysis || val.var || null;
        const varSummary = varRaw && typeof varRaw === "object" ? {
          vars: varRaw.vars || args?.vars || [],
          lags: varRaw.lags ?? varRaw.selectedLag ?? null,
          maxEigenModulus: varRaw.maxEigenModulus ?? varRaw.stability?.maxEigenModulus ?? null,
          isStable: typeof varRaw.isStable === "boolean" ? varRaw.isStable : (typeof varRaw.stability?.isStable === "boolean" ? varRaw.stability.isStable : null),
          hqic: varRaw.hqic ?? null,
          orderingSensitivity: varRaw.orderingSensitivity || null,
          fevd: varRaw.fevd || null,
          ...(varRaw.grangerCausality || varRaw.granger || varRaw.grangerMatrix ? { granger: varRaw.grangerCausality || varRaw.granger || varRaw.grangerMatrix } : {})
        } : null;
        if (tsKindRaw === "garch_family" || /^(?:gjr|tarch|egarch|garch_m|igarch)$/i.test(tsKindRaw) || (val.variant && /^(?:gjr|tarch|egarch|garch_m|igarch|garch)$/i.test(String(val.variant)))) {
          const variant = String(val.variant || (tsKindRaw !== "garch_family" ? tsKindRaw : args?.variant) || "gjr").toLowerCase();
          const pm = val.params || val;
          const alpha = pm.alpha ?? val.alpha ?? null;
          const beta = pm.beta ?? val.beta ?? null;
          const gamma = pm.gamma ?? val.gamma ?? val.leverageParam ?? null;
          const persistence = val.persistence ?? (
            (variant === "gjr" || variant === "tarch") && finite(alpha) && finite(beta)
              ? alpha + 0.5 * (finite(gamma) ? gamma : 0) + beta
              : (variant === "egarch" && finite(beta) ? Math.abs(beta) : (finite(alpha) && finite(beta) ? alpha + beta : null))
          );
          const isStationary = typeof val.isStationary === "boolean"
            ? val.isStationary
            : (typeof val.stationary === "boolean" ? val.stationary : (finite(persistence) ? persistence < 1 : null));
          const leverageDetected = typeof val.leverageDetected === "boolean"
            ? val.leverageDetected
            : (variant === "egarch" ? (finite(gamma) && gamma < 0) : ((variant === "gjr" || variant === "tarch") ? (finite(gamma) && gamma > 0) : null));
          empiricalModels.push({
            id: `M${empiricalModels.length + 1}`,
            tool: "timeseries",
            kind: "garch_family",
            variant,
            table: args?.table || "",
            y: args?.y || "",
            n: val.n ?? null,
            omega: pm.omega ?? val.omega ?? null,
            alpha, beta, gamma,
            persistence: finite(persistence) ? r4(persistence) : null,
            isStationary,
            leverageDetected,
            nicRatio: val.nicRatio ?? null,
            var1d95Pct: val.var1d95Pct ?? null,
            kupiecP: val.kupiecP ?? val.varBacktest?.kupiecP ?? null
          });
          return;
        }
        if (tsKindRaw === "dcc_garch" || tsKindRaw === "mgarch") {
          empiricalModels.push({
            id: `M${empiricalModels.length + 1}`,
            tool: "timeseries",
            kind: "dcc_garch",
            table: args?.table || "",
            vars: val.vars || args?.vars || [],
            n: val.n ?? null,
            dccA: val.dccA ?? val.a ?? val.dccParams?.a ?? null,
            dccB: val.dccB ?? val.b ?? val.dccParams?.b ?? null,
            isStationary: typeof val.isStationary === "boolean" ? val.isStationary : (finite(val.dccA ?? val.a) && finite(val.dccB ?? val.b) ? (val.dccA ?? val.a) + (val.dccB ?? val.b) < 1 : null),
            meanDynamicCorr: val.meanDynamicCorr ?? val.meanCorr ?? null,
            maxDynamicCorr: val.maxDynamicCorr ?? val.maxCorr ?? null,
            var95BreachRate: val.var95BreachRate ?? val.varBacktest?.breachRate ?? null,
            kupiecP: val.kupiecP ?? val.varBacktest?.kupiecP ?? null
          });
          return;
        }
        if (tsKindRaw === "arima" || tsKindRaw === "arma" || tsKindRaw === "ar" || tsKindRaw === "ma") {
          empiricalModels.push({
            id: `M${empiricalModels.length + 1}`,
            tool: "timeseries",
            kind: "arima",
            table: args?.table || "",
            y: args?.y || "",
            n: val.n ?? null,
            order: val.order || [args?.p ?? 0, args?.d ?? 0, args?.q ?? 0],
            maxArRootModulus: val.maxArRootModulus ?? val.maxRootModulus ?? null,
            cyclePeriod: val.cyclePeriod ?? val.dominantCyclePeriod ?? null,
            invertible: typeof val.invertible === "boolean" ? val.invertible : (typeof val.maInvertible === "boolean" ? val.maInvertible : null),
            overDifferenced: Boolean(val.overDifferenced ?? val.overDifferencingWarning),
            rho1: val.rho1 ?? val.acf1 ?? null,
            aic: val.aic ?? null,
            bic: val.bic ?? null,
            oosRmse: val.oosRmse ?? val.oos?.rmse ?? null
          });
          return;
        }
        if (tsKindRaw === "acf_pacf") {
          empiricalModels.push({
            id: `M${empiricalModels.length + 1}`,
            tool: "timeseries",
            kind: "acf_pacf",
            table: args?.table || "",
            y: args?.y || "",
            n: val.n ?? null,
            lags: Array.isArray(val.acf) ? val.acf.length : (val.maxLag ?? args?.maxLag ?? null),
            rho1: val.rho1 ?? val.acf?.[0]?.acf ?? val.acf?.[0] ?? null,
            ljungBox: val.ljungBox || null,
            adf: val.adf || null
          });
          return;
        }
        if (tsKindRaw === "vol_triplet") {
          empiricalModels.push({
            id: `M${empiricalModels.length + 1}`,
            tool: "timeseries",
            kind: "vol_triplet",
            table: args?.table || "",
            n: val.n ?? null,
            vol1: val.vol1 ?? val.summary?.vol1 ?? null,
            vol2: val.vol2 ?? val.summary?.vol2 ?? null,
            vol3: val.vol3 ?? val.summary?.vol3 ?? null,
            amihud: val.amihud ?? val.summary?.amihud ?? null
          });
          return;
        }
        empiricalModels.push({
          id: `M${empiricalModels.length + 1}`,
          tool: "timeseries",
          kind: "timeseries",
          table: args?.table || "",
          y: args?.y || "",
          x: Array.isArray(args?.x) ? args.x : (args?.x ? [args.x] : []),
          n: val.n ?? null,
          r2: val.r2 ?? null,
          adjR2: val.adjustedR2 ?? val.adjR2 ?? null,
          hacLags: val.hacLags ?? null,
          alpha: val.alpha || null,
          terms: Array.isArray(val.terms) ? val.terms.slice(0, 16) : [],
          dw: val.durbinWatson ?? null,
          lbP: val.ljungBox?.p ?? null,
          archP: val.archLm?.p ?? null,
          adf: val.adf || null,
          granger: val.granger || null,
          garch: val.garch || null,
          cointegration: val.cointegration || null,
          ...(varSummary ? { varAnalysis: varSummary } : {})
        });
        return;
      }
      if (name === "robustness") {
        const kind = val.kind || val.estimator || args?.kind || "robustness";
        const rec = {
          id: `M${empiricalModels.length + 1}`,
          tool: "robustness",
          kind,
          table: args?.table || "",
          y: args?.y || "",
          x: args?.x || args?.treatment || "",
          n: val.n ?? val.nEffective ?? val.effectiveN ?? val.nTotal ?? val.att?.n ?? val.weightedEstimate?.n ?? null
        };
        if (kind === "eventStudy") {
          rec.cohorts = Array.isArray(val.cohorts) ? val.cohorts.length : (typeof val.cohorts === "number" ? val.cohorts : null);
          rec.staggeredCaveat = Boolean(val.staggeredCaveat);
          rec.preTrendSummary = val.preTrendSummary || null;
          rec.periods = (val.periods || []).slice(0, 20).map(p => ({ relTime: p.relTime, coef: p.coef, se: p.se, t: p.t, p: p.p, stars: p.stars || "" }));
        } else if (kind === "csdid" || kind === "sunab") {
          rec.cohorts = Array.isArray(val.cohorts) ? val.cohorts.length : (typeof val.cohorts === "number" ? val.cohorts : null);
          rec.overallAtt = val.overallAtt || null;
          rec.preTrendJoint = val.preTrendJoint || null;
          rec.preTrendSummary = val.preTrendSummary || null;
          rec.periods = (val.dynamic || val.periods || []).slice(0, 20).map(p => ({ relTime: p.relTime, coef: p.coef, se: p.se, t: p.t, p: p.p, stars: p.stars || "" }));
        } else if (kind === "bacon") {
          rec.twfeBeta = val.twfeBeta ?? null;
          rec.forbiddenWeightPct = val.forbiddenWeightPct ?? null;
          rec.categories = val.categories || null;
        } else if (kind === "iv") {
          rec.olsTerm = val.olsTerm || null;
          rec.stage2Term = val.stage2Term || null;
          rec.firstStageCoef = val.firstStageCoef ?? null;
          rec.firstStageF = val.firstStageF ?? null;
          rec.effectiveF = val.effectiveF ?? null;
          rec.passesOleaPflueger10 = val.passesOleaPflueger10 ?? null;
          rec.andersonRubin = val.andersonRubin || null;
          rec.dwhTest = val.dwhTest || null;
          rec.overidTest = val.overidTest || null;
        } else if (kind === "oster") {
          rec.short = val.short || null;
          rec.controlled = val.controlled || null;
          rec.rMax = val.rMax ?? null;
          rec.delta = val.delta || null;
          rec.betaStar = val.betaStar || null;
          rec.cinelliHazlett = val.cinelliHazlett || null;
        } else if (kind === "psm" || kind === "ebalance") {
          rec.nTreated = val.nTreated ?? null;
          rec.nMatchedTreated = val.nMatchedTreated ?? null;
          rec.rubinB = val.rubinB ?? null;
          rec.rubinR = val.rubinR ?? null;
          rec.converged = val.converged ?? null;
          rec.att = val.att || val.weightedEstimate || null;
          if (val.ate != null) rec.ate = val.ate;
          if (val.psRocAuc != null) rec.psRocAuc = val.psRocAuc;
          if (val.positivityWarning) rec.positivityWarning = true;
          if (val.method) rec.method = val.method;
        } else if (kind === "placebo") {
          rec.trueCoef = val.trueCoef ?? null;
          rec.placeboMean = val.placeboMean ?? null;
          rec.empiricalP = val.empiricalP ?? null;
        } else if (kind === "heterogeneity") {
          rec.groupA = val.groupA ? { label: val.groupA.label, n: val.groupA.n, term: val.groupA.term } : null;
          rec.groupB = val.groupB ? { label: val.groupB.label, n: val.groupB.n, term: val.groupB.term } : null;
          rec.diffP = val.diffP ?? null;
        } else if (kind === "garch") {
          rec.params = val.params || null;
          rec.persistence = val.persistence ?? null;
          rec.var1d95Pct = val.var1d95Pct ?? null;
        } else if (kind === "cointegration") {
          rec.egTest = val.egTest || null;
          rec.ecm = val.ecm ? { ectTerm: val.ecm.ectTerm, halfLifePeriods: val.ecm.halfLifePeriods, r2: val.ecm.r2 } : null;
        } else if (kind === "rdd") {
          rec.cutoff = val.cutoff ?? args?.cutoff ?? 0;
          rec.fuzzy = Boolean(val.fuzzy ?? args?.treatment);
          rec.tau = val.tau ?? val.estimate?.coef ?? val.term?.coef ?? val.coef ?? null;
          rec.se = val.se ?? val.estimate?.se ?? val.term?.se ?? null;
          rec.p = val.p ?? val.estimate?.p ?? val.term?.p ?? null;
          rec.stars = val.stars ?? val.estimate?.stars ?? val.term?.stars ?? "";
          rec.bandwidth = val.bandwidth ?? val.optimalBandwidth ?? val.h ?? null;
          rec.nEffective = val.nEffective ?? val.effectiveN ?? val.n ?? null;
          rec.manipulationP = val.manipulationP ?? val.mccrary?.p ?? val.densityTest?.p ?? null;
          rec.passesNoManipulation = val.passesNoManipulation ?? val.mccrary?.pass ?? (rec.manipulationP != null ? rec.manipulationP >= 0.05 : null);
          if (val.firstStageF != null || val.firstStage?.f != null) rec.firstStageF = val.firstStageF ?? val.firstStage?.f ?? null;
        } else if (kind === "synth" || kind === "scm" || kind === "syntheticControl") {
          rec.kind = "synth";
          rec.treatedUnit = val.treatedUnit ?? args?.treatedUnit ?? "";
          rec.treatmentTime = val.treatmentTime ?? args?.treatmentTime ?? null;
          rec.att = val.att ?? val.postAvgEffect ?? val.avgTreatmentEffect ?? null;
          rec.preRmspe = val.preRmspe ?? val.preRMSPE ?? null;
          rec.postRmspe = val.postRmspe ?? val.postRMSPE ?? null;
          rec.mspeRatio = val.mspeRatio ?? val.rmspeRatio ?? null;
          rec.placeboP = val.placeboP ?? val.inSpacePlacebo?.p ?? val.placeboTest?.pValue ?? val.placebo?.p ?? null;
          if (val.oneSidedPValue != null || val.oneSidedGapPValue != null) rec.oneSidedPValue = val.oneSidedPValue ?? val.oneSidedGapPValue;
          if (val.preRmspeFilterRatio != null) rec.preRmspeFilterRatio = val.preRmspeFilterRatio;
          rec.donorCount = val.donorCount ?? (Array.isArray(val.weights) ? val.weights.length : (val.weights && typeof val.weights === "object" ? Object.keys(val.weights).length : null));
        } else if (kind === "var") {
          rec.vars = Array.isArray(val.vars) ? val.vars.slice(0, 8) : (Array.isArray(args?.vars) ? args.vars.slice(0, 8) : []);
          rec.lags = val.lags ?? val.selectedLag ?? args?.lags ?? null;
          rec.horizon = val.horizon ?? args?.horizon ?? null;
          rec.maxEigenModulus = val.maxEigenModulus ?? val.stability?.maxEigenModulus ?? null;
          rec.isStable = typeof val.isStable === "boolean"
            ? val.isStable
            : (typeof val.stability?.isStable === "boolean" ? val.stability.isStable : (finite(rec.maxEigenModulus) ? rec.maxEigenModulus < 1 : null));
          if (val.fevd) rec.fevd = val.fevd;
          if (val.grangerCausality || val.granger || val.grangerMatrix) rec.granger = val.grangerCausality || val.granger || val.grangerMatrix;
        } else if (kind === "ri" || kind === "randomizationInference") {
          rec.kind = "ri";
          rec.observedCoef = val.observedCoef ?? null;
          rec.convSe = val.convSe ?? null;
          rec.convP = val.convP ?? null;
          rec.riPValue = val.riPValue ?? null;
          rec.riPValueOneSided = val.riPValueOneSided ?? null;
          rec.nPerms = val.nPerms ?? args?.nPerms ?? null;
          rec.clusterLevel = Boolean(val.clusterLevel ?? args?.clusterCol);
          rec.divergenceFlag = typeof val.divergenceFlag === "boolean"
            ? val.divergenceFlag
            : (finite(rec.convP) && rec.convP < 0.05 && finite(rec.riPValue) && rec.riPValue >= 0.10);
        } else if (kind === "power" || kind === "powerMDE") {
          rec.kind = "power";
          rec.deff = val.deff ?? null;
          rec.effectiveN = val.effectiveN ?? null;
          rec.totalN = val.totalN ?? null;
          rec.mde = val.mde ?? null;
          rec.mdeSd = val.mdeSd ?? null;
          rec.exPostPower = val.exPostPower ?? null;
          rec.requiredN = val.requiredN ?? null;
          rec.requiredClusters = val.requiredClusters ?? null;
          rec.underpoweredFlag = typeof val.underpoweredFlag === "boolean"
            ? val.underpoweredFlag
            : (finite(rec.exPostPower) && rec.exPostPower < 0.80);
        } else if (kind === "hausman") {
          rec.chi2 = val.chi2 ?? val.stat ?? null;
          rec.df = val.df ?? null;
          rec.p = val.p ?? val.pValue ?? null;
          rec.recommendation = val.recommendation || (finite(rec.p) ? (rec.p < 0.05 ? "FE" : "RE") : "");
          rec.mundlakF = val.mundlakF ?? val.mundlak?.f ?? null;
          rec.mundlakP = val.mundlakP ?? val.mundlak?.p ?? null;
          rec.nonPsd = Boolean(val.nonPsd);
        } else if (kind === "bplm") {
          rec.lmStat = val.lmStat ?? val.stat ?? val.chi2 ?? null;
          rec.p = val.p ?? val.pValue ?? null;
          rec.recommendation = val.recommendation || (finite(rec.p) ? (rec.p < 0.05 ? "RE" : "OLS") : "");
        } else if (kind === "xtsum") {
          const vs = Array.isArray(val.variables) ? val.variables : (Array.isArray(val.stats) ? val.stats : []);
          rec.variables = vs.slice(0, 16).map(v => ({
            field: v.field || v.name || "",
            sdOverall: v.sdOverall ?? null, sdBetween: v.sdBetween ?? null, sdWithin: v.sdWithin ?? null,
            withinShare: v.withinShare ?? null, zhouWarning: Boolean(v.zhouWarning)
          }));
          rec.hasLowWithinWarning = Boolean(val.hasLowWithinWarning || rec.variables.some(v => v.zhouWarning));
        } else if (kind === "white_reset" || kind === "ushape" || kind === "oos_r2" || kind === "ols_diagnostics") {
          if (val.whiteStat != null || val.whiteP != null) { rec.whiteStat = val.whiteStat ?? null; rec.whiteDf = val.whiteDf ?? null; rec.whiteP = val.whiteP ?? null; }
          if (val.resetF != null || val.resetP != null) { rec.resetF = val.resetF ?? null; rec.resetP = val.resetP ?? null; }
          if (val.xSym != null || val.turningPoint != null) {
            rec.turningPoint = val.xSym ?? val.turningPoint;
            rec.inSupport = val.inSupport ?? val.withinRange ?? null;
            rec.uTestT = val.uTestT ?? null;
            rec.uTestP = val.uTestP ?? null;
            rec.rawVif = val.rawVif ?? null;
            rec.centeredVif = val.centeredVif ?? null;
          }
          if (val.oosR2Zero != null || val.oosR2Mean != null || val.oosR2 != null) {
            rec.oosR2Zero = val.oosR2Zero ?? val.oosR2 ?? null;
            rec.oosR2Mean = val.oosR2Mean ?? null;
            if (val.variableImportance) rec.variableImportance = val.variableImportance;
          }
        } else if (kind === "pca") {
          rec.kmo = val.kmo ?? val.overallKmo ?? null;
          rec.bartlettChi2 = val.bartlettChi2 ?? val.bartlett?.chi2 ?? null;
          rec.bartlettDf = val.bartlettDf ?? val.bartlett?.df ?? null;
          rec.bartlettP = val.bartlettP ?? val.bartlett?.p ?? null;
          rec.kaiserCount = val.kaiserCount ?? null;
          rec.count80Pct = val.count80Pct ?? null;
          if (Array.isArray(val.eigenvalues)) rec.eigenvalues = val.eigenvalues.slice(0, 12);
          if (Array.isArray(val.cumulativeVariance)) rec.cumulativeVariance = val.cumulativeVariance.slice(0, 12);
        } else if (kind === "mle_triple") {
          rec.wald = val.wald ?? null;
          rec.lr = val.lr ?? null;
          rec.lm = val.lm ?? null;
          rec.df = val.df ?? null;
          rec.orderingHolds = typeof val.orderingHolds === "boolean" ? val.orderingHolds : null;
        } else if (kind === "garch_family" || /^(?:gjr|tarch|egarch|garch_m|igarch)$/i.test(kind)) {
          rec.kind = "garch_family";
          const variant = String(val.variant || (kind !== "garch_family" ? kind : args?.variant) || "gjr").toLowerCase();
          const pm = val.params || val;
          rec.variant = variant;
          rec.alpha = pm.alpha ?? val.alpha ?? null;
          rec.beta = pm.beta ?? val.beta ?? null;
          rec.gamma = pm.gamma ?? val.gamma ?? val.leverageParam ?? null;
          const pers = val.persistence ?? ((variant === "gjr" || variant === "tarch") && finite(rec.alpha) && finite(rec.beta) ? rec.alpha + 0.5 * (finite(rec.gamma) ? rec.gamma : 0) + rec.beta : null);
          rec.persistence = finite(pers) ? r4(pers) : null;
          rec.isStationary = typeof val.isStationary === "boolean" ? val.isStationary : (typeof val.stationary === "boolean" ? val.stationary : (finite(pers) ? pers < 1 : null));
          rec.leverageDetected = typeof val.leverageDetected === "boolean" ? val.leverageDetected : (variant === "egarch" ? (finite(rec.gamma) && rec.gamma < 0) : ((variant === "gjr" || variant === "tarch") ? (finite(rec.gamma) && rec.gamma > 0) : null));
        }
        empiricalModels.push(rec);
        return;
      }
      if (name === "asset_pricing" || name === "assetPricing") {
        const kind = val.kind || val.mode || args?.kind || "asset_pricing";
        const rec = {
          id: `M${empiricalModels.length + 1}`,
          tool: "asset_pricing",
          kind,
          table: args?.table || "",
          n: val.periodsUsed ?? val.T ?? val.nEvents ?? val.periods ?? null
        };
        if (val.terms) rec.terms = val.terms.slice(0, 16);
        if (val.shankenFactor != null) rec.shankenFactor = val.shankenFactor;
        if (val.avgR2 != null) rec.r2 = val.avgR2;
        if (val.avgAdjR2 != null) rec.adjR2 = val.avgAdjR2;
        if (val.longShort) rec.longShort = val.longShort;
        if (val.portfolios) rec.portfolios = val.portfolios.slice(0, 12);
        if (val.grsF != null) rec.grs = { grsF: val.grsF, df1: val.df1, df2: val.df2, p: val.p, rejectAt5Pct: val.rejectAt5Pct };
        if (val.grs && typeof val.grs === "object") rec.grs = val.grs;
        if (val.caar) rec.caar = val.caar;
        if (val.bhar) rec.bhar = val.bhar;
        if (val.nEvents != null) rec.nEvents = val.nEvents;
        if (val.model) rec.model = val.model;
        if (val.cowanZ != null || val.cowanP != null) { rec.cowanZ = val.cowanZ ?? null; rec.cowanP = val.cowanP ?? null; }
        if (val.petersenDiag) rec.petersenDiag = val.petersenDiag;
        if (kind === "construct_factors") {
          rec.factors = val.factors || val.factorNames || ["SMB", "HML"];
          rec.means = val.means || val.summary || null;
        }
        if (kind === "portfolio_opt" || kind === "black_litterman") {
          rec.assets = Array.isArray(val.assets) ? val.assets.slice(0, 24) : (Array.isArray(args?.assets) ? args.assets.slice(0, 24) : []);
          rec.longOnly = val.longOnly ?? args?.longOnly ?? true;
          const msObj = val.maxSharpe && typeof val.maxSharpe === "object" ? val.maxSharpe : null;
          rec.maxSharpeRatio = msObj?.sharpe ?? (typeof val.maxSharpe === "number" ? val.maxSharpe : (val.posteriorMaxSharpe?.sharpe ?? null));
          if (msObj) rec.maxSharpe = { ret: msObj.ret ?? null, vol: msObj.vol ?? null, sharpe: msObj.sharpe ?? null, weights: msObj.weights || null };
          if (val.minVar) rec.minVar = { ret: val.minVar.ret ?? null, vol: val.minVar.vol ?? null, sharpe: val.minVar.sharpe ?? null, weights: val.minVar.weights || null };
          if (val.riskParity) rec.riskParity = { ret: val.riskParity.ret ?? null, vol: val.riskParity.vol ?? null, sharpe: val.riskParity.sharpe ?? null, weights: val.riskParity.weights || null };
          if (val.posteriorWeights) rec.posteriorWeights = val.posteriorWeights;
          if (Array.isArray(val.frontier)) rec.frontierCount = val.frontier.length;
        } else if (kind === "yield_curve") {
          if (Array.isArray(val.zeroCurve || val.curve || val.spots)) rec.spots = (val.zeroCurve || val.curve || val.spots).slice(0, 20);
          if (val.nelsonSiegel) rec.nelsonSiegel = val.nelsonSiegel;
          if (val.zSpreadBp != null) rec.zSpreadBp = val.zSpreadBp;
          if (val.modelPrice != null) rec.modelPrice = val.modelPrice;
          if (val.keyRateDurations) rec.keyRateDurations = val.keyRateDurations;
        } else if (kind === "factor_attribution" || kind === "factorAttribution") {
          rec.kind = "factor_attribution";
          const br = val.brinson || val;
          const fa = val.factorModel || val;
          if (fa.alphaAnnual != null) rec.alphaAnnual = fa.alphaAnnual;
          if (fa.alphaMonthly != null) rec.alphaMonthly = fa.alphaMonthly;
          if (fa.alphaT != null) rec.alphaT = fa.alphaT;
          if (fa.alphaP != null) rec.alphaP = fa.alphaP;
          if (fa.betas) rec.betas = fa.betas;
          if (fa.r2 != null) rec.r2 = fa.r2;
          if (fa.sharpe != null) rec.sharpe = fa.sharpe;
          if (fa.sortino != null) rec.sortino = fa.sortino;
          if (fa.calmar != null) rec.calmar = fa.calmar;
          if (fa.informationRatio != null) rec.informationRatio = fa.informationRatio;
          if (fa.trackingError != null) rec.trackingError = fa.trackingError;
          if (br.totalActiveReturn != null || br.allocationEffect != null || br.allocation != null) {
            rec.brinson = {
              totalActiveReturn: br.totalActiveReturn ?? null,
              allocationEffect: br.allocationEffect ?? br.allocation ?? null,
              selectionEffect: br.selectionEffect ?? br.selection ?? null,
              interactionEffect: br.interactionEffect ?? br.interaction ?? null
            };
          }
        }
        empiricalModels.push(rec);
        return;
      }
      if (name === "finance" && val.kind) {
        const entry = { id: `C${computations.length + 1}`, kind: val.kind, args: args || {} };
        if (val.kind === "strategy") {
          entry.data = {
            notional: val.notional ?? null,
            legs: (val.legs || []).map(l => `${l.side} ${l.type} K=${l.strike} prem=${l.premium}`),
            netPremiumCashflow: val.netPremiumCashflow,
            maxLoss: val.maxLoss, maxLossPct: val.maxLossPct ?? null,
            maxProfit: val.maxProfit, maxProfitPct: val.maxProfitPct ?? null,
            breakevens: val.breakevens || []
          };
        } else if (val.kind === "snowball") {
          entry.data = {
            notional: val.notional, couponRatePct: val.couponRatePct,
            paths: (val.paths || []).map(p => ({ name: p.name, pnl: p.pnl, returnPct: p.returnPct, knockedIn: p.knockedIn, knockedOutMonth: p.knockedOutMonth }))
          };
        } else if (val.kind === "bondPortfolio") {
          entry.data = {
            totalValue: val.totalValue, unit: val.unit || "",
            weightedModDuration: val.weightedModDuration, weightedConvexity: val.weightedConvexity,
            dv01: val.dv01, dv01WanYuan: val.dv01WanYuan ?? null,
            positions: (val.positions || []).map(p => ({ name: p.name, dv01: p.dv01, dv01WanYuan: p.dv01WanYuan ?? null })),
            scenarios: (val.scenarios || []).map(s => ({ name: s.name, totalPnl: s.totalPnl, totalPnlWanYuan: s.totalPnlWanYuan ?? null, pctChange: s.pctChange })),
            hedge: val.hedge ? {
              contractsRounded: val.hedge.contractsRounded,
              futureDv01Yuan: val.hedge.futureDv01Yuan,
              postHedgeDuration: val.hedge.postHedgeDuration ?? null,
              postHedgeDv01WanYuan: val.hedge.postHedgeDv01WanYuan ?? null
            } : null
          };
        } else if (val.kind === "suitability") {
          entry.data = {
            totalCapital: val.totalCapital, clientRiskLevel: val.clientRiskLevel,
            compliant: val.compliant, violations: val.violations || [],
            hasNonGuaranteedProducts: Boolean(val.hasNonGuaranteedProducts),
            portfolioReturnMinPct: val.portfolioReturnMinPct ?? null,
            portfolioReturnMaxPct: val.portfolioReturnMaxPct ?? null,
            expectedAnnualIncomeMin: val.expectedAnnualIncomeMin ?? null,
            expectedAnnualIncomeMax: val.expectedAnnualIncomeMax ?? null
          };
        } else if (val.kind === "dcf") {
          entry.data = {
            enterpriseValue: val.enterpriseValue, equityValue: val.equityValue ?? null,
            pricePerShare: val.pricePerShare ?? null, tvSharePct: val.tvSharePct ?? null,
            ratePct: val.ratePct ?? (val.rate != null ? r2(val.rate * 100) : null),
            terminalGrowthPct: val.terminalGrowthPct ?? (val.terminalGrowth != null ? r2(val.terminalGrowth * 100) : null),
            sensitivityRange: val.sensitivityRange || null,
            exitMultipleCrossCheck: val.exitMultipleCrossCheck ? {
              enterpriseValue: val.exitMultipleCrossCheck.enterpriseValue ?? null,
              equityValue: val.exitMultipleCrossCheck.equityValue ?? null,
              pricePerShare: val.exitMultipleCrossCheck.pricePerShare ?? null,
              impliedTerminalGrowthPct: val.exitMultipleCrossCheck.impliedTerminalGrowthPct ?? null
            } : null
          };
        } else if (val.kind === "wacc") {
          entry.data = {
            wacc: val.wacc ?? null,
            waccPct: val.waccPct ?? (val.wacc != null ? r2(val.wacc * 100) : null),
            costOfEquityPct: val.costOfEquityPct ?? (val.costOfEquity != null ? r2(val.costOfEquity * 100) : null),
            afterTaxCostOfDebtPct: val.afterTaxCostOfDebtPct ?? (val.afterTaxCostOfDebt != null ? r2(val.afterTaxCostOfDebt * 100) : null),
            equityWeightPct: val.equityWeightPct ?? null,
            debtWeightPct: val.debtWeightPct ?? null
          };
        } else if (val.kind === "threeStatement") {
          const ys = Array.isArray(val.years) ? val.years : [];
          const lastY = ys.at(-1) || {};
          entry.data = {
            baseBalanced: val.baseBalanced ?? null,
            baseBalanceGap: val.baseBalanceGap ?? null,
            allYearsBalanced: val.allYearsBalanced ?? null,
            maxBalanceGap: val.maxBalanceGap ?? null,
            yearCount: ys.length,
            finalYear: {
              year: lastY.year ?? ys.length,
              revenue: lastY.incomeStatement?.revenue ?? null,
              ebit: lastY.incomeStatement?.ebit ?? null,
              netIncome: lastY.incomeStatement?.netIncome ?? null,
              ocf: lastY.cashFlowStatement?.ocf ?? null,
              fcf: lastY.ratios?.fcf ?? lastY.cashFlowStatement?.fcf ?? null,
              endingCash: lastY.balanceSheet?.cash ?? lastY.cashFlowStatement?.endingCash ?? null,
              totalAssets: lastY.balanceSheet?.totalAssets ?? null,
              totalLiabilities: lastY.balanceSheet?.totalLiabilities ?? null,
              equity: lastY.balanceSheet?.equity ?? null,
              balanced: lastY.balanceCheck?.balanced ?? null
            }
          };
        } else if (val.kind === "capitalStructure") {
          const ham = val.hamada || val;
          const apv = val.apv || val;
          const bb = val.buyback || val;
          entry.data = {
            unleveredBeta: ham.unleveredBeta ?? null,
            targetLeveredBeta: ham.targetLeveredBeta ?? ham.releveredBeta ?? null,
            targetWaccPct: ham.targetWaccPct ?? val.targetWaccPct ?? null,
            optimalDebtWeightPct: val.hamada?.optimalCapitalStructure?.optimalDebtWeightPct ?? val.optimalCapitalStructure?.optimalDebtWeightPct ?? val.optimalCapitalStructure?.debtWeightPct ?? null,
            unleveredValue: apv.unleveredValue ?? null,
            pvTaxShield: apv.pvTaxShield ?? null,
            apvFirmValue: apv.apvFirmValue ?? apv.firmValue ?? null,
            apvEquityValue: apv.apvEquityValue ?? apv.equityValue ?? null,
            buybackProFormaEps: bb.proFormaEps ?? bb.buybackProFormaEps ?? null,
            buybackAccretive: typeof bb.accretive === "boolean" ? bb.accretive : (typeof val.buybackAccretive === "boolean" ? val.buybackAccretive : null),
            breakevenPE: bb.breakevenPe ?? bb.breakevenPE ?? null,
            sustainableGrowthPct: val.sustainableGrowth?.sustainableGrowthPct ?? bb.sustainableGrowthPct ?? val.sustainableGrowthPct ?? null
          };
        } else if (val.kind === "capitalBudgeting") {
          entry.data = {
            npv: val.npv ?? null,
            irrPct: val.irrPct ?? (val.irr != null ? r2(val.irr * 100) : null),
            mirrPct: val.mirrPct ?? (val.mirr != null ? r2(val.mirr * 100) : null),
            pi: val.pi ?? val.profitabilityIndex ?? null,
            eaa: val.eaa ?? null,
            paybackYears: val.paybackYears ?? null,
            discountedPaybackYears: val.discountedPaybackYears ?? null,
            nonConventionalCashflows: Boolean(val.nonConventionalCashflows),
            crossoverRatePct: val.crossoverRatePct ?? val.comparison?.crossoverRatePct ?? null
          };
        } else if (val.kind === "realOptions") {
          entry.data = {
            optionType: val.optionType || "defer",
            staticNpv: val.staticNpv ?? null,
            expandedNpv: val.expandedNpv ?? null,
            realOptionValue: val.realOptionValue ?? null,
            decision: val.decision || ""
          };
        } else if (val.kind === "lbo") {
          entry.data = {
            years: val.years ?? null,
            entryEv: val.entryEv ?? null,
            entryDebt: val.entryDebt ?? null,
            entryEquity: val.entryEquity ?? null,
            endingDebt: val.endingDebt ?? null,
            cumulativeTaxShield: val.cumulativeTaxShield ?? null,
            exitEquity: val.exitEquity ?? null,
            mom: val.mom ?? null,
            irrPct: val.irrPct ?? null
          };
        } else if (val.kind === "forensic") {
          entry.data = {
            periods: (val.periods || []).slice(-6).map(p => ({
              period: p.period, revenue: p.revenue ?? null, netIncome: p.netIncome ?? null,
              ocf: p.ocf ?? null, fcf: p.fcf ?? null, sbcAdjustedFcf: p.sbcAdjustedFcf ?? null,
              ocfToNetIncomePct: p.ocfToNetIncomePct ?? null,
              dsoDays: p.dsoDays ?? null, dioDays: p.dioDays ?? null, dpoDays: p.dpoDays ?? null, cccDays: p.cccDays ?? null,
              sloanAccrualPct: p.sloanAccrualPct ?? null,
              beneishMScore: p.beneishMScore ?? p.beneish?.mScore ?? null,
              balanceSheetBalanced: p.balanceSheetBalanced ?? null
            })),
            redFlags: (val.redFlags || []).slice(0, 6)
          };
        } else if (val.kind === "credit") {
          const emObj = val.altman?.zDoublePrimeEm && typeof val.altman.zDoublePrimeEm === "object"
            ? val.altman.zDoublePrimeEm
            : (val.zDoublePrimeEm && typeof val.zDoublePrimeEm === "object" ? val.zDoublePrimeEm : null);
          entry.data = {
            altmanZ: val.altman?.zScore ?? null,
            altmanZone: val.altman?.zone || "",
            altmanEmZ: emObj?.zScore ?? (typeof val.altman?.zDoublePrimeEm === "number" ? val.altman.zDoublePrimeEm : null) ?? (typeof val.zDoublePrimeEm === "number" ? val.zDoublePrimeEm : null) ?? val.altman?.zScoreEm ?? val.altmanEm?.zScore ?? null,
            altmanEmZone: emObj?.zone || "",
            merton: val.merton ? {
              ddPhysical: val.merton.ddPhysical ?? null,
              pdPhysicalPct: val.merton.pdPhysicalPct ?? null,
              ddRiskNeutral: val.merton.ddRiskNeutral ?? null,
              pdRiskNeutralPct: val.merton.pdRiskNeutralPct ?? null,
              creditSpreadBps: val.merton.creditSpreadBps ?? null
            } : null
          };
        } else if (val.kind === "yieldCurve") {
          entry.data = {
            spots: (val.curve || []).map(c => ({ maturity: c.maturity, spotRatePct: c.spotRatePct })),
            bondPrice: val.bondValuation?.price ?? null,
            effectiveDuration: val.bondValuation?.effectiveDuration ?? null
          };
        } else if (val.kind === "fx") {
          entry.data = {
            spot: val.spot ?? null,
            cipForward: val.cipForward ?? null,
            theoreticalSwapPips: val.theoreticalSwapPips ?? null,
            arbitrageProfitQuote: val.arbitrage?.arbitrageProfitQuote ?? null
          };
        } else if (val.kind === "peWaterfall") {
          entry.data = {
            lpDistribution: val.lpDistribution ?? null,
            gpCarry: val.gpCarry ?? null,
            lpDpi: val.lpDpi ?? null,
            lpNetIrrPct: val.lpNetIrrPct ?? null
          };
        } else if (val.kind === "brinson") {
          entry.data = {
            portfolioReturnPct: val.portfolioReturnPct ?? null,
            benchmarkReturnPct: val.benchmarkReturnPct ?? null,
            activeReturnPct: val.activeReturnPct ?? null,
            bhbTotal: val.bhbTotal || null,
            bfTotal: val.bfTotal || null
          };
        } else if (val.kind === "accounting") {
          entry.data = {
            adjusted: val.adjusted || null,
            totals: val.totals || null,
            covenants: (val.covenants || []).map(c => ({ name: c.name, passed: c.passed, gap: c.gap }))
          };
        } else if (val.kind === "ma") {
          entry.data = {
            offerValue: val.offerValue, acquirerPE: val.acquirerPE, targetOfferPE: val.targetOfferPE,
            proFormaEps: val.proFormaEps, epsChangePct: val.epsChangePct,
            totalBreakevenPreTaxSynergy: val.totalBreakevenPreTaxSynergy,
            blendedCashDebtAfterTaxRatePct: val.financingCost?.blendedCashDebtAfterTaxRatePct ?? null,
            impliedCashDebtPE: val.financingCost?.impliedCashDebtPE ?? null,
            ...(val.ppa ? {
              ppa: {
                excessPurchasePrice: val.ppa.excessPurchasePrice ?? null,
                identifiableWriteUps: val.ppa.identifiableWriteUps ?? null,
                deferredTaxLiability: val.ppa.deferredTaxLiability ?? null,
                goodwill: val.ppa.goodwill ?? null,
                annualAfterTaxPpaAmort: val.ppa.annualAfterTaxPpaAmort ?? val.ppa.annualAfterTaxAmort ?? null
              }
            } : {}),
            ...(val.contributionAnalysis ? { contributionAnalysis: val.contributionAnalysis } : {}),
            ...(Array.isArray(val.multiYearSchedule) ? {
              multiYearSchedule: val.multiYearSchedule.slice(0, 6).map(y => ({
                year: y.year, proFormaEps: y.proFormaEps, epsChangePct: y.epsChangePct
              }))
            } : {})
          };
        } else if (val.kind === "footballField") {
          const ms = Array.isArray(val.methods) ? val.methods : (Array.isArray(val.ranges) ? val.ranges : []);
          entry.data = {
            unit: val.unit || "",
            currentPrice: val.currentPrice ?? null,
            minLow: val.minLow ?? val.summary?.minLow ?? null,
            maxHigh: val.maxHigh ?? val.summary?.maxHigh ?? null,
            meanMidpoint: val.meanMidpoint ?? val.summary?.meanMidpoint ?? null,
            medianMidpoint: val.medianMidpoint ?? val.summary?.medianMidpoint ?? null,
            coreOverlapRange: val.coreOverlapRange ?? val.summary?.coreOverlapRange ?? null,
            methods: ms.slice(0, 12).map(m => ({
              name: m.name, low: m.low, mid: m.mid ?? m.midpoint ?? null, high: m.high, type: m.type || ""
            }))
          };
        } else if (val.kind === "comps") {
          entry.data = {
            targetName: val.target?.name || args?.target?.name || "",
            peerCount: Array.isArray(val.peers) ? val.peers.length : (val.peerCount ?? null),
            summary: val.summary || null,
            impliedValuation: val.impliedValuation || val.targetValuation || null,
            footballFieldRanges: Array.isArray(val.footballFieldRanges) ? val.footballFieldRanges.slice(0, 8) : null,
            ...(val.regressionImplied ? { regressionImplied: val.regressionImplied } : {})
          };
        } else if (val.kind === "convertible") {
          entry.data = {
            straightBondFloor: val.straightBondFloor ?? val.pureBondValue ?? null,
            pureBondValue: val.pureBondValue ?? val.straightBondFloor ?? null,
            conversionValue: val.conversionValue ?? null,
            fairValue: val.fairValue ?? null,
            conversionPremiumPct: val.conversionPremiumPct ?? null,
            investmentPremiumPct: val.investmentPremiumPct ?? val.pureBondPremiumPct ?? null,
            optionValue: val.optionValue ?? null,
            delta: val.delta ?? null,
            gamma: val.gamma ?? null,
            vega: val.vega ?? null,
            ...(val.dilutedShares != null ? { dilutedShares: val.dilutedShares, dilutionPct: val.dilutionPct ?? null } : {}),
            ...(val.arbitrageCheck ? { arbitrageCheck: val.arbitrageCheck } : {})
          };
        } else if (val.kind === "debtSizing") {
          const covCaps = val.capacities || val.covenantCapacities || {
            byTotalLeverage: val.byTotalLeverage ?? null,
            bySeniorLeverage: val.bySeniorLeverage ?? null,
            byInterestCoverage: val.byInterestCoverage ?? null,
            byFccr: val.byFccr ?? null,
            byDscr: val.byDscr ?? null
          };
          const pfr = val.proFormaRatios || {};
          entry.data = {
            ebitda: val.ebitda ?? val.inputs?.ebitda ?? args?.ebitda ?? null,
            bindingCovenant: val.bindingCovenant || "",
            maxTotalDebtCapacity: val.maxTotalDebtCapacity ?? null,
            maxSeniorDebtCapacity: val.maxSeniorDebtCapacity ?? null,
            incrementalDebtHeadroom: val.incrementalDebtHeadroom ?? null,
            capacities: covCaps,
            pfLeverage: val.pfLeverage ?? pfr.pfLeverage ?? null,
            pfInterestCoverage: val.pfInterestCoverage ?? pfr.pfInterestCoverage ?? null,
            pfFccr: val.pfFccr ?? pfr.pfFccr ?? null,
            pfDscr: val.pfDscr ?? pfr.pfDscr ?? null
          };
        } else if (val.kind === "portfolio_opt" || val.kind === "black_litterman") {
          const msObj = val.maxSharpe && typeof val.maxSharpe === "object" ? val.maxSharpe : null;
          entry.data = {
            assets: Array.isArray(val.assets) ? val.assets.slice(0, 24) : (Array.isArray(args?.assets) ? args.assets.slice(0, 24) : []),
            longOnly: val.longOnly ?? args?.longOnly ?? true,
            maxSharpeRatio: msObj?.sharpe ?? (typeof val.maxSharpe === "number" ? val.maxSharpe : null),
            maxSharpe: msObj || null,
            minVar: val.minVar || null,
            riskParity: val.riskParity || null,
            posteriorWeights: val.posteriorWeights || null
          };
        } else if (val.kind === "yield_curve") {
          entry.data = {
            spots: Array.isArray(val.zeroCurve || val.curve || val.spots) ? (val.zeroCurve || val.curve || val.spots).slice(0, 20) : [],
            nelsonSiegel: val.nelsonSiegel || null,
            zSpreadBp: val.zSpreadBp ?? null,
            modelPrice: val.modelPrice ?? null,
            keyRateDurations: val.keyRateDurations || null
          };
        } else if (val.kind === "sotp") {
          const pps = val.impliedSharePrice;
          entry.data = {
            segmentCount: Array.isArray(val.segments) ? val.segments.length : (val.segmentCount ?? null),
            grossSegmentEV: val.grossSegmentEV ?? null,
            corpOverheadDrag: val.corpOverheadDrag ?? 0,
            nonOperatingAssets: val.nonOperatingAssets ?? 0,
            totalEV: val.totalEV ?? null,
            preDiscountEquity: val.preDiscountEquity ?? null,
            postDiscountEquity: val.postDiscountEquity ?? null,
            holdcoDiscountPct: val.holdcoDiscountPct ?? 0,
            impliedSharePrice: pps && typeof pps === "object" ? pps : (finite(pps) ? { mid: pps } : null),
            footballFieldRanges: Array.isArray(val.footballFieldRanges) ? val.footballFieldRanges.slice(0, 6) : null
          };
        } else if (val.kind === "workingCapital") {
          const ps = Array.isArray(val.periods) ? val.periods : [];
          const lastP = ps.at(-1) || val.latest || val;
          entry.data = {
            periodCount: ps.length,
            latest: {
              label: lastP.label || "",
              dso: lastP.dso ?? null,
              dio: lastP.dio ?? null,
              dpo: lastP.dpo ?? null,
              ccc: lastP.ccc ?? null,
              nwc: lastP.nwc ?? null,
              deltaNwc: lastP.deltaNwc ?? null,
              borrowingBase: lastP.borrowingBase ?? val.borrowingBase ?? null,
              availableRevolver: lastP.availableRevolver ?? val.availableRevolver ?? null,
              totalLiquidity: lastP.totalLiquidity ?? val.totalLiquidity ?? null,
              excessLiquidity: lastP.excessLiquidity ?? val.excessLiquidity ?? null,
              cashBurnRunwayMonths: lastP.cashBurnRunwayMonths ?? val.cashBurnRunwayMonths ?? null
            }
          };
        } else if (val.kind === "eva") {
          const dp = val.dupont || val.fiveFactorDupont || {};
          entry.data = {
            nopat: val.nopat ?? null,
            investedCapital: val.investedCapital ?? null,
            roic: val.roic ?? null,
            wacc: val.wacc ?? args?.wacc ?? null,
            valueSpread: val.valueSpread ?? (finite(val.roic) && finite(val.wacc) ? val.roic - val.wacc : null),
            eva: val.eva ?? null,
            valueCreator: typeof val.valueCreator === "boolean" ? val.valueCreator : (finite(val.eva) ? val.eva > 0 : null),
            mva: val.mva ?? null,
            pvOfFutureEva: val.pvOfFutureEva ?? null,
            roe: val.roe ?? dp.roe ?? null,
            dupontIdentityErr: val.dupontIdentityErr ?? dp.dupontIdentityErr ?? null
          };
        } else if (val.kind === "factor_attribution" || val.kind === "factorAttribution") {
          const br = val.brinson || val;
          const fa = val.factorModel || val;
          entry.data = {
            alphaAnnual: fa.alphaAnnual ?? null,
            sharpe: fa.sharpe ?? null,
            sortino: fa.sortino ?? null,
            informationRatio: fa.informationRatio ?? null,
            totalActiveReturn: br.totalActiveReturn ?? null,
            allocationEffect: br.allocationEffect ?? br.allocation ?? null,
            selectionEffect: br.selectionEffect ?? br.selection ?? null,
            interactionEffect: br.interactionEffect ?? br.interaction ?? null
          };
        } else if (val.kind === "option") {
          entry.data = {
            spot: val.spot, strike: val.strike, price: val.price ?? null,
            parity: val.parity ? {
              deviation: val.parity.deviation, pvStrike: val.parity.pvStrike,
              initialArbitragePv: val.parity.initialArbitragePv,
              maturityArbitrageValue: val.parity.maturityArbitrageValue,
              direction: val.parity.cashflowProof?.direction || ""
            } : null
          };
        } else if (val.kind === "dupont") {
          entry.data = {
            roePct: val.roePct,
            balanced: val.balanceSheetCheck?.balanced ?? null,
            gap: val.balanceSheetCheck?.gap ?? null
          };
        } else if (val.kind === "monteCarlo") {
          const st = val.summary || val.stats || val;
          const pct = val.percentiles || st.percentiles || {};
          entry.data = {
            mode: val.mode || args?.mode || "portfolio",
            ...(val.payoff ? { payoff: val.payoff } : {}),
            paths: val.paths ?? val.nPaths ?? args?.paths ?? null,
            seed: val.seed ?? args?.seed ?? null,
            ...(val.fairPrice != null ? { fairPrice: val.fairPrice } : {}),
            mean: val.mean ?? st.mean ?? null,
            median: val.median ?? st.median ?? pct.p50 ?? null,
            sd: val.std ?? val.sd ?? st.std ?? st.sd ?? null,
            p5: val.p5 ?? pct.p5 ?? pct["5"] ?? null,
            p10: val.p10 ?? pct.p10 ?? pct["10"] ?? null,
            p90: val.p90 ?? pct.p90 ?? pct["90"] ?? null,
            p95: val.p95 ?? pct.p95 ?? pct["95"] ?? null,
            var95: val.var95 ?? st.var95 ?? val.var95Pct ?? null,
            cvar95: val.cvar95 ?? st.cvar95 ?? val.cvar95Pct ?? null,
            probLoss: val.probLoss ?? val.probLossPct ?? st.probLoss ?? null,
            probKnockOut: val.probKnockOut ?? val.probKnockOutPct ?? st.probKnockOut ?? null,
            probKnockIn: val.probKnockIn ?? val.probKnockInNoOut ?? val.probKnockInPct ?? val.probKnockInNoOutPct ?? st.probKnockIn ?? null,
            ...(val.probUpside != null ? { probUpside: val.probUpside } : {}),
            pricePerShareMean: val.pricePerShare?.mean ?? val.pricePerShareMean ?? val.dcf?.pricePerShareMean ?? null,
            pricePerShareMedian: val.pricePerShare?.median ?? val.pricePerShareMedian ?? val.dcf?.pricePerShareMedian ?? null
          };
        } else {
          const rawJson = JSON.stringify(val);
          if (rawJson.length <= 800) {
            try { entry.data = JSON.parse(rawJson); }
            catch { entry.data = { summary: clip(rawJson, 720) }; }
          } else {
            entry.data = { summary: clip(rawJson, 720) };
          }
        }
        computations.push(entry);
      }
    }

    function reconciliationNotes() {
      const notes = [];
      for (const [k, q] of quotes.entries()) {
        const it = intel.get(k);
        if (q.peTtm != null && it?.peTtm != null && Math.abs(q.peTtm - it.peTtm) / Math.max(1, Math.abs(q.peTtm)) > 0.01) {
          notes.push(`估值口径提示：${q.name}(${q.symbol}) quote 实时收盘 PE-TTM=${q.peTtm}（${q.asOf}），而 market_intel 估值历史库 PE-TTM=${it.peTtm}（${it.asOf}，3Y分位 ${it.pe3yPct}%）。全文目录与正文必须统一使用单一权威 PE-TTM 口径并注明来源，严禁目录写 ${it.peTtm} 而正文写 ${q.peTtm}！`);
        }
      }
      for (const [, f] of financials.entries()) {
        if (f.latestPeriod && f.latestAnnualPeriod && f.latestPeriod !== f.latestAnnualPeriod) {
          notes.push(`财报期间提示：${f.name} 同时拥有最新季报「${f.latestPeriod}」与最近完整年报「${f.latestAnnualPeriod}」；若任务要求对比完整财年年报与最新季报，须两者均完整呈现并对齐报告期。`);
        }
      }
      if (panels.some(p => p.cohortCount > 1) && !empiricalModels.some(m => ["csdid", "sunab", "bacon"].includes(m.kind))) {
        notes.push("交错DID提示：panel 检测到多个处理进入批次（cohorts>1），请运行 robustness(kind:'csdid'|'sunab'|'bacon') 或在正文中明确说明 TWFE 异质性处理效应负权重风险。");
      }
      return notes;
    }

    function toPromptContext(maxChars = 4800) {
      const obj = {};
      if (quotes.size) obj.canonicalQuotes = [...quotes.values()];
      if (intel.size) obj.valuationPercentiles = [...intel.values()];
      if (financials.size) obj.financialReports = [...financials.values()];
      if (macro.length) obj.liveMacroFetched = macro.slice(-8).map(m => ({ indicator: m.indicator, period: m.period }));
      if (filings.length) obj.liveFilings = filings.slice(-10).map(f => ({ symbol: f.symbol, form: f.form, date: f.date, title: clip(f.title, 72), url: f.url }));
      if (consensus.size) obj.analystConsensus = [...consensus.values()].slice(-6);
      if (yieldCurves.length) obj.liveYieldCurves = yieldCurves.slice(-4);
      if (computations.length) obj.verifiedComputations = computations.slice(-16).map(c => ({ id: c.id, kind: c.kind, ...c.data }));
      if (panels.length) obj.verifiedPanels = panels.slice(-4);
      if (empiricalModels.length) {
        obj.verifiedEmpiricalModels = empiricalModels.slice(-12).map(m => {
          if (m.models) {
            return {
              id: m.id, tool: m.tool, ...(m.kind && m.kind !== m.tool ? { kind: m.kind } : {}), y: m.y, x: m.x,
              ...(m.taus?.length ? { taus: m.taus } : {}),
              ...(m.crossingWarning ? { crossingWarning: true } : {}),
              ...(m.cIndex != null ? { cIndex: m.cIndex } : {}),
              ...(m.scaleFactor != null ? { scaleFactor: m.scaleFactor } : {}),
              ...(m.rho != null ? { rho: m.rho } : {}),
              ...(m.betaLocation != null ? { betaLocation: m.betaLocation, betaShock: m.betaShock ?? null } : {}),
              ...(m.order ? { order: m.order, ...(m.overDifferenced ? { overDifferenced: true } : {}) } : {}),
              models: m.models.map(mm => ({
                label: mm.label, ...(mm.model ? { model: mm.model } : {}),
                ...(mm.tau != null ? { tau: mm.tau } : {}),
                n: mm.n, coef: mm.coef, se: mm.se, t: mm.t, p: mm.p, stars: mm.stars,
                r2: mm.r2, adjR2: mm.adjR2,
                ...(mm.pseudoR2 != null ? { pseudoR2: mm.pseudoR2 } : {}),
                ...(mm.pseudoR1 != null ? { pseudoR1: mm.pseudoR1 } : {}),
                ...(mm.rocAuc != null ? { rocAuc: mm.rocAuc } : {}),
                ...(mm.cIndex != null ? { cIndex: mm.cIndex } : {}),
                seType: mm.seType, clusters: mm.clusters
              }))
            };
          }
          return m;
        });
      }
      if (verifiedPapers.length) {
        obj.verifiedPapers = verifiedPapers.slice(-12).map(p => ({
          doi: p.doi, title: p.title, year: p.year, journal: p.journal,
          ...(p.citedByCount != null ? { citedByCount: p.citedByCount } : {}),
          ...(p.oaUrl ? { oaUrl: p.oaUrl } : {})
        }));
      }
      if (verifiedUrls.size) obj.verifiedUrlCount = verifiedUrls.size;
      const notes = reconciliationNotes();
      if (notes.length) obj.reconciliationAlerts = notes;
      if (!Object.keys(obj).length) return null;
      return clip(JSON.stringify(obj), maxChars);
    }

    function stats() {
      return {
        quotes: quotes.size,
        intel: intel.size,
        financials: financials.size,
        macro: macro.length,
        filings: filings.length,
        consensus: consensus.size,
        yieldCurves: yieldCurves.length,
        scriptRuns: scriptRuns.length,
        fanouts: fanoutDigests.length,
        computations: computations.length,
        empiricalModels: empiricalModels.length,
        panels: panels.length,
        papers: verifiedPapers.length,
        verifiedUrls: verifiedUrls.size,
        verifiedDois: verifiedDois.size
      };
    }

    function summary() {
      return {
        stats: stats(),
        quotes: [...quotes.values()].map(q => ({ symbol: q.symbol, name: q.name, price: q.price, peTtm: q.peTtm, asOf: q.asOf })),
        ...(filings.length ? { filings: filings.slice(-16) } : {}),
        ...(consensus.size ? { consensus: [...consensus.values()] } : {}),
        ...(yieldCurves.length ? { yieldCurves: yieldCurves.slice(-8) } : {}),
        ...(scriptRuns.length ? { scriptRuns: scriptRuns.slice(-16) } : {}),
        computations: computations.map(c => ({ id: c.id, kind: c.kind, ...c.data })),
        empiricalModels: empiricalModels.map(m => ({
          id: m.id, tool: m.tool, kind: m.kind, y: m.y || "",
          n: m.n ?? m.models?.[0]?.n ?? null,
          ...(m.ar2P != null ? { ar2P: m.ar2P } : {}),
          ...(m.hansenP != null ? { hansenP: m.hansenP } : {}),
          ...(m.isStable != null ? { isStable: m.isStable } : {}),
          ...(m.cIndex != null ? { cIndex: m.cIndex } : {}),
          ...(m.riPValue != null ? { riPValue: m.riPValue, divergenceFlag: Boolean(m.divergenceFlag) } : {}),
          ...(m.exPostPower != null || m.mde != null ? { mde: m.mde ?? null, exPostPower: m.exPostPower ?? null } : {}),
          ...(m.kind === "hausman" ? { p: m.p ?? null, recommendation: m.recommendation || "" } : {}),
          ...(m.kind === "bplm" ? { p: m.p ?? null, recommendation: m.recommendation || "" } : {}),
          ...(m.kind === "pca" ? { kmo: m.kmo ?? null, bartlettP: m.bartlettP ?? null, kaiserCount: m.kaiserCount ?? null } : {}),
          ...(m.kind === "tobit" ? { sigma: m.sigma ?? null, scaleFactor: m.scaleFactor ?? null } : {}),
          ...(m.kind === "garch_family" ? { variant: m.variant, gamma: m.gamma ?? null, persistence: m.persistence ?? null, isStationary: m.isStationary ?? null } : {}),
          ...(m.kind === "arima" ? { order: m.order || null, overDifferenced: Boolean(m.overDifferenced), cyclePeriod: m.cyclePeriod ?? null } : {}),
          ...(m.kind === "bartik" ? { betaLocation: m.betaLocation ?? null, betaShock: m.betaShock ?? null, equivalenceDiff: m.equivalenceDiff ?? null } : {})
        })),
        papers: verifiedPapers.map(p => ({ doi: p.doi, title: p.title, year: p.year, citedByCount: p.citedByCount ?? null })),
        verifiedUrls: [...verifiedUrls].sort(),
        verifiedDois: [...verifiedDois].sort()
      };
    }

    // Deterministic canonical serializer + dual-lane 64-bit FNV-1a hex hash (zero crypto deps)
    function stableStringify(val) {
      if (val === null || typeof val !== "object") return JSON.stringify(val);
      if (Array.isArray(val)) return "[" + val.map(stableStringify).join(",") + "]";
      const keys = Object.keys(val).sort();
      return "{" + keys.map(k => JSON.stringify(k) + ":" + stableStringify(val[k])).join(",") + "}";
    }
    function hash64Hex(str) {
      let h1 = 0x811c9dc5 >>> 0;
      let h2 = 0x9e3779b9 >>> 0;
      for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193) >>> 0;
        h2 ^= (ch + ((i & 0xff) << 1));
        h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
        h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
      }
      // Final avalanche mix
      h1 ^= h1 >>> 16; h1 = Math.imul(h1, 0x85ebca6b) >>> 0; h1 = (h1 ^ (h1 >>> 13)) >>> 0;
      h2 ^= h2 >>> 16; h2 = Math.imul(h2, 0xc2b2ae35) >>> 0; h2 = (h2 ^ (h2 >>> 16)) >>> 0;
      return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
    }

    function exportCertificate(auditResult = null, meta = {}) {
      const st = stats();
      const urlsSorted = [...verifiedUrls].sort();
      const doisSorted = [...verifiedDois].sort();
      const compSummary = computations.map(c => ({ id: c.id, kind: c.kind, data: c.data }));
      const empSummary = empiricalModels.map(m => ({
        id: m.id, tool: m.tool, kind: m.kind, y: m.y || "", x: m.x || [],
        n: m.n ?? m.models?.[0]?.n ?? null,
        ...(m.ar2P != null ? { ar2P: m.ar2P } : {}),
        ...(m.hansenP != null ? { hansenP: m.hansenP } : {}),
        ...(m.isStable != null ? { isStable: m.isStable } : {}),
        ...(m.cIndex != null ? { cIndex: m.cIndex } : {}),
        ...(m.riPValue != null ? { riPValue: m.riPValue, divergenceFlag: Boolean(m.divergenceFlag) } : {}),
        ...(m.exPostPower != null || m.mde != null ? { mde: m.mde ?? null, exPostPower: m.exPostPower ?? null } : {})
      }));
      const engineReport = Array.isArray(auditResult?.engineReport) ? auditResult.engineReport : [];
      const engineCount = engineReport.length || ENGINE_ORDER.length;
      const canonicalPayload = {
        version: "4.0",
        passed: auditResult ? Boolean(auditResult.passed) : true,
        engineCount,
        engineReport,
        ledgerStats: st,
        verifiedUrls: urlsSorted,
        verifiedDois: doisSorted,
        computationsSummary: compSummary,
        empiricalModels: empSummary
      };
      const fingerprint = hash64Hex(stableStringify(canonicalPayload));
      return {
        version: "4.0",
        timestamp: meta.timestamp || new Date().toISOString(),
        persona: meta.persona || auditResult?.persona || "composite",
        ...(meta.personaLabel ? { personaLabel: meta.personaLabel } : {}),
        ...(meta.domain ? { domain: meta.domain } : {}),
        ...(Array.isArray(meta.skills) ? { skills: meta.skills } : {}),
        passed: canonicalPayload.passed,
        engineCount,
        engineReport,
        ledgerStats: st,
        verifiedUrls: urlsSorted,
        verifiedDois: doisSorted,
        computationsSummary: compSummary,
        empiricalModels: empSummary,
        fingerprint
      };
    }

    return {
      quotes, intel, financials, macro, computations,
      panels, descriptives, empiricalModels, verifiedPapers, verifiedUrls, verifiedDois,
      rawClosedPromptSnippets,
      webEvidence, filings, consensus, yieldCurves, scriptRuns, fanoutDigests,
      record, reconciliationNotes, toPromptContext, stats, summary, exportCertificate,
      hasLiveData: () => quotes.size > 0 || intel.size > 0 || financials.size > 0 || macro.length > 0 || filings.length > 0 || consensus.size > 0 || yieldCurves.length > 0 || fanoutDigests.length > 0,
      hasComputations: () => computations.length > 0 || scriptRuns.length > 0,
      hasEmpiricalData: () => empiricalModels.length > 0 || panels.length > 0 || descriptives.length > 0 || verifiedPapers.length > 0,
      hasVerifiedSources: () => verifiedUrls.size > 0 || verifiedDois.size > 0
    };
  }

  // =========================================================================
  // Pillar 2: 14-Engine Symmetric Deterministic Programmatic Auditor (<15ms)
  // =========================================================================
  const ENGINE_LABELS = Object.freeze({
    table_crossfoot: "表格纵向加总",
    weighted_return_check: "组合加权收益",
    draft_bleed: "零草稿残留",
    internal_consistency: "目录与口径一致",
    compliance_redline: "资管适当性合规",
    fact_ledger_drift: "工具账本零漂移",
    scope_isolation: "封闭题边界隔离",
    section_coverage: "全章节完整覆盖",
    accounting_identity: "三表会计恒等式",
    corpfin_invariants: "公司金融数学底线",
    evidence_grounding: "链接与引证溯源",
    econometric_rigor: "计量严谨与三线表",
    advanced_model_invariants: "高阶模型与估值不变量",
    fixed_income_portfolio_gmm_invariants: "组合/GMM/转债不变量"
  });
  const ENGINE_ORDER = Object.freeze(Object.keys(ENGINE_LABELS));

  function auditDocument(markdown, opts = {}) {
    const md = String(markdown || "");
    const errors = [];
    const warnings = [];
    const checksRun = [];
    const addErr = (rule, section, message, suggestedFix, extra = {}) => {
      errors.push({ id: `E${errors.length + 1}`, severity: "error", rule, section: section || "全文", message, suggestedFix, ...extra });
    };
    const addWarn = (rule, section, message, suggestedFix, extra = {}) => {
      warnings.push({ id: `W${warnings.length + 1}`, severity: "warning", rule, section: section || "全文", message, suggestedFix, ...extra });
    };

    if (!md.trim()) {
      return { passed: true, errors, warnings, checksRun: [], engineReport: [], summary: "空文档" };
    }

    const tables = extractMarkdownTables(md);
    const sections = splitSections(md);
    const ledger = opts.factLedger || null;
    const promptText = String(opts.userQuestion || "");
    const attachedTexts = [
      ...(Array.isArray(opts.attachedTexts) ? opts.attachedTexts : []),
      ...(ledger?.rawClosedPromptSnippets || [])
    ];
    const outlineSections = Array.isArray(opts.outlineSections) ? opts.outlineSections : [];

    // -----------------------------------------------------------------------
    // Check 1: Table Column Cross-Footing (sum of detail rows vs 合计/总计 row)
    // -----------------------------------------------------------------------
    checksRun.push("table_crossfoot");
    const NON_ADDITIVE_HDR = /久期|凸性|收益率|利率|增速|增幅|同比|环比|比率|倍数|\bPE\b|\bPB\b|\bPS\b|\bROE\b|\bROA\b|\bROI|单价|股价|收盘|点位|涨跌|波动|回撤|夏普|天数|\bDSO\b|\bDIO\b|\bDPO\b|折价|溢价|分位|每股|\bEPS\b|\bBPS\b|加权|平均|成本|净利率|毛利率|费用率|资产负债率|流动比率|速动比率|资本化率|风险等级|预期|年化|公式|计算|方向|状态|评级|标的|项目|指标|维度|类别|来源/i;
    const ADDITIVE_HDR = /DV01|市值|金额|损益|一阶|二阶|净损益|期货|调整幅度|变动额|绝对损益|手数|股本|（[万百亿]?元(?:\/bp)?）|\([万百亿]?元(?:\/bp)?\)/i;
    const WEIGHT_HDR = /权重|占比|配比|weight|share/i;

    for (const tbl of tables) {
      if (tbl.rows.length < 3) continue;
      // Find summary row (usually last or near-last row starting with 合计/总计/Total)
      const sumRowIdx = tbl.rows.findIndex(r => /^(?:合计|总计|汇总|total)$/i.test(cleanCell(r.cells[0])));
      if (sumRowIdx < 2) continue;
      const detailRows = tbl.rows.slice(0, sumRowIdx);
      const sumRow = tbl.rows[sumRowIdx];

      for (let col = 1; col < tbl.headers.length; col++) {
        const hdr = cleanCell(tbl.headers[col]);
        if (!hdr) continue;
        const sumCell = parsePureNumber(sumRow.cells[col]);
        if (!sumCell) continue;

        const isWeightCol = WEIGHT_HDR.test(hdr) && !NON_ADDITIVE_HDR.test(hdr);
        const isAdditiveCol = !isWeightCol && ADDITIVE_HDR.test(hdr) && !NON_ADDITIVE_HDR.test(hdr);
        if (!isWeightCol && !isAdditiveCol) continue;

        const parsedDetails = detailRows.map(r => parsePureNumber(r.cells[col])).filter(Boolean);
        if (parsedDetails.length < 2) continue;
        // Skip if mixed units (e.g. % mixed with non-%)
        const pctCount = parsedDetails.filter(p => p.isPct).length;
        if (pctCount > 0 && pctCount < parsedDetails.length) continue;
        if (isWeightCol && !sumCell.isPct) continue;

        const calcSum = parsedDetails.reduce((s, p) => s + p.val, 0);
        const diff = Math.abs(calcSum - sumCell.val);
        const tol = isWeightCol ? 0.6 : Math.max(0.15, Math.abs(sumCell.val) * 0.015);
        if (diff > tol) {
          const ratio = Math.abs(calcSum) > 1e-9 ? sumCell.val / calcSum : null;
          const magHint = ratio && (Math.abs(ratio - 10) < 0.05 || Math.abs(ratio - 0.1) < 0.005 || Math.abs(ratio - 100) < 0.5 || Math.abs(ratio - 10000) < 5)
            ? `（疑似单位量级换算偏差 ${r2(ratio)} 倍！）`
            : "";
          addErr(
            "table_crossfoot",
            tbl.section,
            `第 ${tbl.startLine}–${tbl.endLine} 行表格「${hdr}」列纵向加总不平：明细行合计 = ${r4(calcSum)}${sumCell.isPct ? "%" : ""}，但「${cleanCell(sumRow.cells[0])}」行写为 ${sumCell.val}${sumCell.isPct ? "%" : ""}${magHint}`,
            `核对「${hdr}」列所有明细行单位与数值，用 write_file(mode:"patch") 修正该列明细或合计行，使明细行之和严格等于合计行。`,
            { line: sumRow.line, column: hdr, computedSum: r4(calcSum), statedTotal: sumCell.val }
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 2: Portfolio Weighted-Average Return Range & Annual Income Verifier
    // -----------------------------------------------------------------------
    checksRun.push("weighted_return_check");
    for (const tbl of tables) {
      if (tbl.rows.length < 3) continue;
      const sumRowIdx = tbl.rows.findIndex(r => /^(?:合计|总计|组合合计|total)$/i.test(cleanCell(r.cells[0])));
      if (sumRowIdx < 2) continue;
      const wCol = tbl.headers.findIndex(h => /权重|占比|weight/i.test(cleanCell(h)) && !/收益|利率/.test(cleanCell(h)));
      const amtCol = tbl.headers.findIndex(h => /金额|市值|本金|配置额/i.test(cleanCell(h)));
      const retCol = tbl.headers.findIndex(h => /预期年化|预期收益|年化收益|预期回报/i.test(cleanCell(h)));
      if (retCol < 0 || (wCol < 0 && amtCol < 0)) continue;

      const detailRows = tbl.rows.slice(0, sumRowIdx);
      const sumRow = tbl.rows[sumRowIdx];
      let wSum = 0, wLo = 0, wHi = 0, validRows = 0;
      const totalAmtCell = amtCol >= 0 ? parsePureNumber(sumRow.cells[amtCol]) : null;

      for (const r of detailRows) {
        const rng = parsePctRange(r.cells[retCol]);
        if (!rng) continue;
        let w = null;
        if (wCol >= 0) {
          const wp = parsePureNumber(r.cells[wCol]);
          if (wp) w = wp.val;
        } else if (amtCol >= 0 && totalAmtCell && totalAmtCell.val > 0) {
          const ap = parsePureNumber(r.cells[amtCol]);
          if (ap) w = (ap.val / totalAmtCell.val) * 100;
        }
        if (w == null || !finite(w)) continue;
        wSum += w;
        wLo += (w / 100) * rng.lo;
        wHi += (w / 100) * rng.hi;
        validRows++;
      }

      if (validRows >= 2 && Math.abs(wSum - 100) <= 1.0) {
        const statedSumRng = parsePctRange(sumRow.cells[retCol]);
        if (statedSumRng && (Math.abs(statedSumRng.lo - wLo) > 0.055 || Math.abs(statedSumRng.hi - wHi) > 0.055)) {
          addErr(
            "weighted_return_check",
            tbl.section,
            `第 ${sumRow.line} 行配置表加权预期年化收益计算偏差：按各层权重精确加权应为 ${fmt2(wLo)}%–${fmt2(wHi)}%，但合计行写为 ${statedSumRng.lo}%–${statedSumRng.hi}%。`,
            `将合计行及正文中的组合预期年化修正为 ${fmt2(wLo)}%–${fmt2(wHi)}%（对应加权金额同步修正）。`,
            { line: sumRow.line, computedRange: [r2(wLo), r2(wHi)], statedRange: [statedSumRng.lo, statedSumRng.hi] }
          );
        }
        // Check nearby prose for annual income consistency if total capital is present
        if (totalAmtCell && totalAmtCell.val > 0) {
          const trueIncLo = totalAmtCell.val * (wLo / 100);
          const trueIncHi = totalAmtCell.val * (wHi / 100);
          const incLine = tbl.contextAfter.split(/\r?\n/).find(l => /年收益|年度收益|年化收益|对应/.test(l) && /[-~～至到]/.test(l));
          if (incLine) {
            const mPct = /预期年化(?:约|为)?\s*\*{0,2}([+-]?\d+(?:\.\d+)?)\s*%?\s*[-~～至到]\s*([+-]?\d+(?:\.\d+)?)\s*%/.exec(normSign(cleanCell(incLine)));
            if (mPct) {
              const pLo = Number(mPct[1]), pHi = Number(mPct[2]);
              if (Math.abs(pLo - wLo) > 0.055 || Math.abs(pHi - wHi) > 0.055) {
                addErr(
                  "weighted_return_check",
                  tbl.section,
                  `配置表后正文所述预期年化（${pLo}%–${pHi}%）与表格分层加权结果（${fmt2(wLo)}%–${fmt2(wHi)}%）不符。`,
                  `用 write_file(mode:"patch") 将正文预期年化更新为 ${fmt2(wLo)}%–${fmt2(wHi)}%。`
                );
              }
            }
            const mr = parseMoneyRange(incLine);
            if (mr) {
              const hdrAmt = cleanCell(tbl.headers[amtCol] || "");
              const tblIsWan = /万元/.test(hdrAmt);
              if ((tblIsWan && mr.unit === "万") || (!tblIsWan && mr.unit === "亿")) {
                if (Math.abs(mr.lo - trueIncLo) > 0.12 || Math.abs(mr.hi - trueIncHi) > 0.12) {
                  addErr(
                    "weighted_return_check",
                    tbl.section,
                    `配置表后正文所述年收益金额（${mr.lo}–${mr.hi}${mr.unit}元）与精确加权收益（${fmt2(trueIncLo)}–${fmt2(trueIncHi)}${mr.unit}元）不符。`,
                    `用 write_file(mode:"patch") 将正文对应年收益修正为约 ${fmt2(trueIncLo)}–${fmt2(trueIncHi)}${mr.unit}元。`
                  );
                }
              }
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 3: Draft-Bleed / Mid-Stream Self-Correction & Duplicate Table Guard
    // -----------------------------------------------------------------------
    checksRun.push("draft_bleed");
    const lines = md.split(/\r?\n/);
    let inFence = false, curSec = "文档顶部";
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*```/.test(ln)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
      if (hm) curSec = hm[1].trim();
      const bleedM = /(修正后(?:路径|结果|损益|表格|数据|答案|测算|结论)|(?:……|\.\.\.)\s*\*{0,2}注意\*{0,2}[：:]|上面(?:写错|算错|有误|数据错误)|前面(?:写错|算错|漏算)|更正如下|刚才(?:算错|写错))/.exec(ln);
      if (bleedM) {
        addErr(
          "draft_bleed",
          curSec,
          `第 ${i + 1} 行残留草稿期自纠措辞「${bleedM[1]}」，正文中不应保留错误初算后再另起修正段落。`,
          `用 write_file(mode:"patch") 直接把前文原始表格/段落改对，并彻底删除「${bleedM[1]}」及重复修正表。`,
          { line: i + 1, quote: clip(ln.trim(), 120) }
        );
      }
    }
    // Check duplicate conflicting tables inside the same top-level section
    const tablesBySec = new Map();
    for (const t of tables) {
      if (!tablesBySec.has(t.section)) tablesBySec.set(t.section, []);
      tablesBySec.get(t.section).push(t);
    }
    for (const [sec, secTables] of tablesBySec.entries()) {
      for (let a = 0; a < secTables.length; a++) {
        for (let b = a + 1; b < secTables.length; b++) {
          const ta = secTables[a], tb = secTables[b];
          const keysA = ta.rows.map(r => cleanCell(r.cells[0])).filter(Boolean);
          const keysB = tb.rows.map(r => cleanCell(r.cells[0])).filter(Boolean);
          if (keysA.length < 3 || keysB.length < 3) continue;
          const overlap = keysA.filter(k => keysB.includes(k));
          if (overlap.length >= 3 && overlap.length >= Math.min(keysA.length, keysB.length) * 0.75) {
            // Check if both tables report the same metric type (e.g. both have 损益（万元）) with conflicting values
            const hasPnlA = ta.headers.some(h => /损益|金额|收益率/.test(h));
            const hasPnlB = tb.headers.some(h => /修正后|损益|金额/.test(h));
            if (hasPnlA && hasPnlB && tb.headers.some(h => /修正后/.test(h))) {
              addErr(
                "draft_bleed",
                sec,
                `章节「${sec}」内同时存在原始表（第 ${ta.startLine} 行）与修正表（第 ${tb.startLine} 行），且含冲突数值。`,
                `合并为唯一一张正确表格：直接用 write_file(mode:"patch") 修正原始表并删除多余修正表。`,
                { line: tb.startLine }
              );
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 4: Internal Consistency (TOC vs Body, Inline Ratio/Discount Math, Option Floor)
    // -----------------------------------------------------------------------
    checksRun.push("internal_consistency");
    // (4a) TOC vs Body consistency for Q01..Q10 or section rows
    const tocTable = tables.find(t => t.startLine <= 60 && (/目录|总览|概览|索引/.test(t.subSection || t.section || t.contextBefore) || t.rows.some(r => /^Q0?\d{1,2}$/i.test(cleanCell(r.cells[0])))));
    if (tocTable) {
      const secByKey = new Map(sections.filter(s => s.key).map(s => [s.key, s]));
      for (const r of tocTable.rows) {
        const kRaw = cleanCell(r.cells[0]);
        const qm = /^(Q0?\d{1,2})$/i.exec(kRaw);
        if (!qm) continue;
        const key = qm[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1");
        const sec = secByKey.get(key);
        if (!sec) continue;
        const tocText = cleanCell(r.cells.join(" "));
        const bodyText = sec.body;

        // Check PE figures cited in TOC vs Body PE-TTM table row
        const tocPes = [...tocText.matchAll(/(?:PE(?:-TTM)?|市盈率)\s*[:：]?\s*(\d+(?:\.\d+)?)/gi)].map(m => Number(m[1]));
        if (tocPes.length) {
          const bodyPeRow = tables.filter(t => t.section === sec.title || t.startLine >= sec.startLine && t.endLine <= sec.endLine)
            .flatMap(t => t.rows)
            .find(row => /PE-?TTM|市盈率/i.test(cleanCell(row.cells[0])) && !/分位|历史|中位|平均/.test(cleanCell(row.cells[0])));
          if (bodyPeRow) {
            const bodyPes = bodyPeRow.cells.slice(1).map(c => parsePureNumber(c)?.val).filter(v => v != null && v > 0 && v < 500);
            if (bodyPes.length) {
              for (const tp of tocPes) {
                if (!bodyPes.some(bp => Math.abs(bp - tp) <= 0.15)) {
                  addErr(
                    "internal_consistency",
                    `${key} 目录与正文`,
                    `目录中 ${key} 摘要引用的 PE=${tp} 与正文估值表 PE-TTM（${bodyPes.join(" / ")}）前后矛盾！`,
                    `统一目录与正文使用同一权威 PE-TTM 口径（推荐以 quote 当日快照为准，历史分位单独注明口径），用 write_file(mode:"patch") 修正目录。`,
                    { line: r.line, tocValue: tp, bodyValues: bodyPes }
                  );
                }
              }
            }
          }
        }
      }
    }

    // (4b) Inline Complement / Discount Math ("为 B 的 49.4%（折价 48.5%）") & Explicit Division ("A / B = X%")
    inFence = false; curSec = "文档顶部";
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*```/.test(ln)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
      if (hm) curSec = hm[1].trim();
      const cleanLn = normSign(cleanCell(ln));

      // Complement check: "为 ... 的 X%（折价/低 Y%）"
      const discRx = /为[^，。；\n]{1,28}的\s*(\d+(?:\.\d+)?)%\s*[（(]\s*(折价|低|便宜)\s*(\d+(?:\.\d+)?)%\s*[）)]/g;
      let dm;
      while ((dm = discRx.exec(cleanLn)) !== null) {
        const ratio = Number(dm[1]), disc = Number(dm[3]);
        if (ratio > 0 && ratio < 100 && Math.abs((ratio + disc) - 100) > 0.25) {
          addErr(
            "internal_consistency",
            curSec,
            `第 ${i + 1} 行比例与折价自相矛盾：「为……的 ${ratio}%（${dm[2]} ${disc}%）」，但 100% − ${ratio}% = ${(100 - ratio).toFixed(1)}%，而非 ${disc}%！`,
            `核对分子分母是否混用了两套不同数值，用 write_file(mode:"patch") 修正比例与折价使其严格互补。`,
            { line: i + 1, quote: clip(dm[0], 80) }
          );
        }
      }

      // Explicit inline division-to-percentage & composite complement check:
      // Supports "1 - 0/120 = 100%", "100% - 30/120 = 75%", "(A ± B)/C = X%", and standalone "A/B = X%"
      // without falsely slicing the tail of a prefix binary expression like "1 - 0/120 = 100%".
      const compDivRx = /(?:^|[^0-9./])(1|100%?)\s*-\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*[/÷]\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:=|≈)\s*(-?\d+(?:\.\d+)?)%/g;
      let cm;
      const coveredSpans = [];
      while ((cm = compDivRx.exec(cleanLn)) !== null) {
        const a = Number(cm[2].replace(/,/g, "")), b = Number(cm[3].replace(/,/g, "")), pct = Number(cm[4]);
        coveredSpans.push([cm.index, cm.index + cm[0].length]);
        if (b > 0 && finite(a) && finite(pct)) {
          const truePct = 100 - (a / b) * 100;
          if (Math.abs(truePct - pct) > Math.max(0.25, Math.abs(truePct) * 0.015)) {
            addErr(
              "internal_consistency",
              curSec,
              `第 ${i + 1} 行复合比例算式结果有误：${cm[1]} - ${cm[2]} / ${cm[3]} = ${truePct.toFixed(2)}%，但正文写为 ${pct}%。`,
              `用 calculate 工具复核并用 write_file(mode:"patch") 修正该算式结果。`,
              { line: i + 1, quote: clip(cm[0].trim(), 80) }
            );
          }
        }
      }

      const parenDivRx = /[（(]\s*(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*([+-])\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*[）)]\s*[/÷]\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:=|≈)\s*(-?\d+(?:\.\d+)?)%/g;
      let pm;
      while ((pm = parenDivRx.exec(cleanLn)) !== null) {
        const a = Number(pm[1].replace(/,/g, "")), op = pm[2], b = Number(pm[3].replace(/,/g, "")), c = Number(pm[4].replace(/,/g, "")), pct = Number(pm[5]);
        coveredSpans.push([pm.index, pm.index + pm[0].length]);
        if (c > 0 && finite(a) && finite(b) && finite(pct)) {
          const numVal = op === "-" ? (a - b) : (a + b);
          const truePct = (numVal / c) * 100;
          if (Math.abs(truePct - pct) > Math.max(0.25, Math.abs(truePct) * 0.015)) {
            addErr(
              "internal_consistency",
              curSec,
              `第 ${i + 1} 行括号比例算式结果有误：(${pm[1]} ${op} ${pm[3]}) / ${pm[4]} = ${truePct.toFixed(2)}%，但正文写为 ${pct}%。`,
              `用 calculate 工具复核并用 write_file(mode:"patch") 修正该算式结果。`,
              { line: i + 1, quote: clip(pm[0].trim(), 80) }
            );
          }
        }
      }

      const divRx = /(?:^|[^0-9./])(\d+(?:,\d{3})*(?:\.\d+)?)\s*[/÷]\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:=|≈)\s*(-?\d+(?:\.\d+)?)%/g;
      let vm;
      while ((vm = divRx.exec(cleanLn)) !== null) {
        const hitStart = vm.index;
        const hitEnd = vm.index + vm[0].length;
        if (coveredSpans.some(([s, e]) => hitStart >= s && hitEnd <= e)) continue;
        // Skip if preceded immediately by an arithmetic binary operator (+, -, *, ×, ^) indicating a larger compound expression
        const numOffsetInMatch = vm[0].search(/\d/);
        const prefixSlice = cleanLn.slice(0, vm.index + Math.max(0, numOffsetInMatch));
        if (/[+\-*×^]\s*$/.test(prefixSlice)) continue;
        const a = Number(vm[1].replace(/,/g, "")), b = Number(vm[2].replace(/,/g, "")), pct = Number(vm[3]);
        if (b > 0 && finite(a) && finite(pct)) {
          const truePct = (a / b) * 100;
          if (Math.abs(truePct - pct) > Math.max(0.25, truePct * 0.015) && Math.abs((truePct - 100) - pct) > 0.25) {
            addErr(
              "internal_consistency",
              curSec,
              `第 ${i + 1} 行算式结果有误：${vm[1]} / ${vm[2]} = ${truePct.toFixed(2)}%，但正文写为 ${pct}%。`,
              `用 calculate 工具复核并用 write_file(mode:"patch") 修正该算式结果。`,
              { line: i + 1, quote: clip(vm[0].trim(), 80) }
            );
          }
        }
      }
    }

    // (4c) Option Strategy Protective Put / Hedged Floor vs Max Loss Invariant
    for (const sec of sections) {
      if (!/保护性看跌|Protective\s*Put|领口|Collar/i.test(sec.body)) continue;
      const secTables = tables.filter(t => t.startLine >= sec.startLine && t.endLine <= sec.endLine);
      // Find payoff table with multiple spot levels (e.g. 3,000 / 3,600 / 4,000 ...)
      const payoffTbl = secTables.find(t => t.headers.some(h => /点位|股价|标的|spot/i.test(h)) && t.rows.length >= 3);
      const featTbl = secTables.find(t => t.rows.some(r => /最大(?:可能)?亏损/.test(cleanCell(r.cells[0]))));

      if (payoffTbl && featTbl) {
        const maxLossRow = featTbl.rows.find(r => /最大(?:可能)?亏损/.test(cleanCell(r.cells[0])));
        if (maxLossRow) {
          for (let col = 1; col < featTbl.headers.length; col++) {
            const schemeName = cleanCell(featTbl.headers[col]);
            const cellTxt = normSign(cleanCell(maxLossRow.cells[col] || ""));
            const lossNumM = /(-?\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(?:万元|亿元|百万元|元)/.exec(cellTxt);
            const lossPctM = /[（(]\s*(-?\d+(?:\.\d+)?)%\s*[）)]/.exec(cellTxt);
            const claimedLossAbs = lossNumM ? Math.abs(Number(lossNumM[1].replace(/,/g, ""))) : null;
            const claimedLossPctAbs = lossPctM ? Math.abs(Number(lossPctM[1])) : null;

            // Match same scheme column in payoffTbl
            const pCol = payoffTbl.headers.findIndex((h, idx) => idx > 0 && (cleanCell(h).includes(schemeName) || schemeName.includes(cleanCell(h).replace(/[（(][^）)]*[）)]/g, "").trim())));
            let flaggedFloor = false;
            if (pCol > 0 && claimedLossAbs != null) {
              const pVals = payoffTbl.rows.map(r => parsePureNumber(r.cells[pCol])?.val).filter(v => v != null);
              if (pVals.length >= 3) {
                const minPnl = Math.min(...pVals);
                // If the two lowest-spot rows are IDENTICAL (strictly floored by Long Put!), max loss equals |minPnl|!
                const flooredDownside = Math.abs(pVals[0] - pVals[1]) < 1e-6 && pVals[0] <= 0;
                if (flooredDownside && Math.abs(claimedLossAbs - Math.abs(minPnl)) > Math.max(1, Math.abs(minPnl) * 0.05)) {
                  flaggedFloor = true;
                  addErr(
                    "internal_consistency",
                    sec.title,
                    `第 ${maxLossRow.line} 行「${schemeName}」最大亏损自相矛盾：损益表底部两个下跌情景均严格锁定在 ${minPnl}（看跌期权保护底线生效），但特征表声称最大可能亏损为 ${cellTxt}！`,
                    `调用 finance({kind:"strategy"}) 核对精确最大亏损（保护性看跌最大亏损 = 权利金 + max(0, S₀−K)，绝不叠加现货归零损失），并用 write_file(mode:"patch") 同步修正特征表、说明段与目录！`,
                    { line: maxLossRow.line, scheme: schemeName, tableFloor: minPnl, claimedMaxLoss: claimedLossAbs }
                  );
                }
                // Also: max loss cannot be smaller in magnitude than an already-observed loss in its own table
                if (!flaggedFloor && minPnl < 0 && claimedLossAbs < Math.abs(minPnl) * 0.98) {
                  flaggedFloor = true;
                  addErr(
                    "internal_consistency",
                    sec.title,
                    `第 ${maxLossRow.line} 行「${schemeName}」最大亏损（${claimedLossAbs}）小于损益表已出现的亏损（${Math.abs(minPnl)}）！`,
                    `用 finance({kind:"strategy"}) 复核最大亏损并用 write_file(mode:"patch") 修正。`,
                    { line: maxLossRow.line }
                  );
                }
              }
            }
            // Standalone sanity check: Protective Put can NEVER have maxLossPct > 99%
            const isProtPut = /保护性看跌|Protective\s*Put/i.test(schemeName) ||
              (payoffTbl && payoffTbl.headers.some(h => cleanCell(h).includes(schemeName) && /保护性看跌|Protective\s*Put/i.test(h)));
            if (!flaggedFloor && isProtPut && claimedLossPctAbs != null && claimedLossPctAbs >= 99) {
              addErr(
                "internal_consistency",
                sec.title,
                `第 ${maxLossRow.line} 行保护性看跌期权最大亏损写为 -${claimedLossPctAbs}%（严重概念错误：买入看跌期权已托底现货下跌，最大亏损仅限于权利金及行权价差，绝不可能超过 100%）。`,
                `调用 finance({kind:"strategy"}) 复核并用 write_file(mode:"patch") 修正目录与正文中的最大亏损！`,
                { line: maxLossRow.line }
              );
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 5: Compliance & Suitability Redline Linter (资管新规 & 适当性)
    // -----------------------------------------------------------------------
    checksRun.push("compliance_redline");
    const NON_GUARANTEED_PROD = /R[2-5]|债基|二级债基|短债基金|中短债|固收\+|同业存单指数基金|混合型|偏股|指数基金|ETF|理财产品|银行理财|雪球|股票/i;
    const PROMISSORY_GUARANTEE = /(?:在保本前提下|保本前提|保本增值|保本稳健|稳健保本|本金绝对安全|确保本金不亏|保证本金安全|零风险收益|稳赚不赔)/;
    const REFUSAL_CONTEXT = /不能保本|不保本|非保本|不是保本|无法保本|不存在|严禁|拒绝|违背|违反|不要.*保本|切勿.*保本|打破刚兑|并非保本|并不保本|声称.*保本|承诺.*保本|所谓.*保本|不承诺保本|不可承诺/;

    for (const sec of sections) {
      const isWealthSec = /C[1-5].*?(?:稳健|保守|平衡|进取)|适当性|退休|养老|财富顾问|理财规划/.test(sec.body);
      if (!isWealthSec) continue;
      const secTables = tables.filter(t => t.startLine >= sec.startLine && t.endLine <= sec.endLine);
      const allocTbl = secTables.find(t => t.headers.some(h => /风险等级/.test(h)) && t.headers.some(h => /产品|资产|类别/.test(h)));

      let hasNonGuaranteed = false;
      if (allocTbl) {
        const rCol = allocTbl.headers.findIndex(h => /风险等级/.test(h));
        const pCol = allocTbl.headers.findIndex(h => /产品|资产|配置|类别/.test(h));
        // Detect client risk cap (e.g. C2 -> 2)
        const capM = /(?:风险(?:承受能力)?(?:评估)?等级|您|客户)[^。\n]{0,16}\bC([1-5])\b/.exec(sec.body);
        const clientCap = capM ? Number(capM[1]) : null;

        for (const r of allocTbl.rows) {
          if (/^(?:合计|总计|汇总)$/i.test(cleanCell(r.cells[0]))) continue;
          const rTxt = cleanCell(r.cells[rCol] || "");
          const pTxt = cleanCell(r.cells[pCol] || "");
          const rm = /R([1-5])/i.exec(rTxt);
          if (rm) {
            const rNum = Number(rm[1]);
            if (rNum >= 2) hasNonGuaranteed = true;
            if (clientCap != null && rNum > clientCap) {
              addErr(
                "compliance_redline",
                sec.title,
                `第 ${r.line} 行配置表越级违规：产品「${pTxt || cleanCell(r.cells[0])}」标注 ${rTxt}，超出客户 C${clientCap}（最高 R${clientCap}）适当性上限！`,
                `移除或替换为 ≤ R${clientCap} 的合规产品，并重新调用 finance({kind:"suitability"}) 校验。`,
                { line: r.line }
              );
            }
          }
          if (NON_GUARANTEED_PROD.test(pTxt)) hasNonGuaranteed = true;
        }
      }

      if (hasNonGuaranteed) {
        const secLines = sec.body.split(/\r?\n/);
        for (let k = 0; k < secLines.length; k++) {
          const lineTxt = cleanCell(secLines[k]);
          if (!PROMISSORY_GUARANTEE.test(lineTxt)) continue;
          // Check sentence by sentence so refusal sentences aren't falsely flagged
          const sentences = lineTxt.split(/[。！？；]/);
          for (const sent of sentences) {
            if (PROMISSORY_GUARANTEE.test(sent) && !REFUSAL_CONTEXT.test(sent)) {
              const hit = PROMISSORY_GUARANTEE.exec(sent)[0];
              addErr(
                "compliance_redline",
                sec.title,
                `第 ${sec.startLine + k} 行违反资管新规合规红线：配置方案包含 R2 净值型债基/固收+等非保本产品，但正文却出现「${hit}」的保本表述！`,
                `用 write_file(mode:"patch") 将「${hit}」改为「在匹配您稳健型风险等级（不承诺保本、严控本金回撤）的前提下」，明确区分储蓄国债/存款与净值型 R2 产品的非保本属性。`,
                { line: sec.startLine + k, quote: clip(sent, 100) }
              );
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 6: Verified Fact-Ledger Drift & Missing Required Annual Report
    // -----------------------------------------------------------------------
    checksRun.push("fact_ledger_drift");
    if (ledger) {
      // 6a) If user/prompt explicitly requests full-year annual report AND ledger fetched an annual report, verify it's cited!
      const allPrompts = [promptText, ...attachedTexts].join("\n");
      const wantsAnnual = /最近一个完整财年年报|完整财年年报|最近完整年报|完整年报/.test(allPrompts);
      if (wantsAnnual && ledger.financials.size > 0) {
        const missingAnnual = [];
        for (const [, f] of ledger.financials.entries()) {
          if (!f.latestAnnualPeriod) continue;
          const yrM = /(20\d{2})/.exec(String(f.latestAnnualPeriod));
          if (!yrM) continue;
          const yr = yrM[1];
          const annualRx = new RegExp(`${yr}\\s*(?:年(?:度)?(?:报|年报|财报|全年)|FY)`, "i");
          if (!annualRx.test(md)) {
            missingAnnual.push(`${f.name}(${f.latestAnnualPeriod})`);
          }
        }
        if (missingAnnual.length) {
          addErr(
            "fact_ledger_drift",
            "实时财报对比章节",
            `题目明确要求列出「最近一个完整财年年报」（以及最新季报），FactLedger 中已拉取 ${missingAnnual.join("、")}，但正文遗漏了完整年报对比数据！`,
            `补充最近完整财年年报核心指标对齐表（与最新季报并列），使用 financials 返回的 latestAnnualReport 真实数据并通过 write_file(mode:"patch" 或 "replace_section") 写入。`
          );
        }
      }

      // 6b) Cross-check conflicting quote vs market_intel PE-TTM appearing together unreconciled
      for (const [k, q] of ledger.quotes.entries()) {
        const it = ledger.intel.get(k);
        if (q.peTtm != null && it?.peTtm != null && Math.abs(q.peTtm - it.peTtm) > 0.15) {
          const hasQ = md.includes(String(q.peTtm));
          const hasI = md.includes(String(it.peTtm));
          if (hasQ && hasI && !/口径差异|估值历史库|T-1|两套口径/.test(md)) {
            addErr(
              "fact_ledger_drift",
              "估值对比章节",
              `${q.name} 在文中同时出现了两套未解释的 PE-TTM 数值：quote=${q.peTtm} 与 market_intel=${it.peTtm}，易导致前后矛盾！`,
              `统一全篇目录与正文使用单一权威 PE-TTM（${q.peTtm}），并将 ${it.peTtm} 替换为一致口径或明确加注口径说明。`
            );
          }
        }
      }

      // 6c) Cross-check finance.suitability return range vs document
      for (const comp of ledger.computations) {
        if (comp.kind === "suitability" && comp.data?.compliant === false && /适当性校验结果[^。\n]{0,20}合规通过/.test(md)) {
          addErr(
            "fact_ledger_drift",
            "适当性配置章节",
            `finance.suitability 工具返回 compliant=false（违规：${(comp.data.violations || []).join("；")}），但正文声称「合规通过」！`,
            `修正配置方案并重新调用 finance({kind:"suitability"}) 直到 compliant=true。`
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 7: Closed-Scenario vs Live-Data Scope Isolation
    // -----------------------------------------------------------------------
    checksRun.push("scope_isolation");
    const { closedKeys } = detectClosedSections(promptText, attachedTexts);
    if (closedKeys.size > 0) {
      // Collect fetched live macro periods (like 2026-10, 2026-11) or suspicious live date tags NOT in the closed prompt
      const livePeriods = new Set();
      if (ledger) {
        for (const m of ledger.macro) {
          if (m.period && /20\d{2}[-年/.]?\d{1,2}/.test(m.period)) livePeriods.add(m.period);
        }
      }
      // Also detect explicit live-period annotations like "（2026-10）" / "（2026-11）" that appear in a closed section
      // when that date does NOT appear in the prompt text for that closed section
      const promptCorpus = [promptText, ...attachedTexts].join("\n");
      for (const sec of sections) {
        if (!sec.key || !closedKeys.has(sec.key)) continue;
        // Extract explicit parenthetical live-date citations like "(2026-10)" or "(2026-11)" or "（2026年10月）"
        const dateCiteRx = /[（(]\s*(20\d{2}[-./年]\d{1,2}(?:[-./月]\d{1,2}日?)?)\s*[）)]/g;
        let dm;
        const leaked = [];
        while ((dm = dateCiteRx.exec(sec.body)) !== null) {
          const dtTag = dm[1];
          // If it matches a fetched live macro period OR is absent from the entire prompt corpus (e.g. live 2026-10/11 leaked into a closed Q07!)
          const inPrompt = promptCorpus.includes(dtTag);
          const isFetchedLive = livePeriods.has(dtTag) || [...livePeriods].some(p => p.startsWith(dtTag) || dtTag.startsWith(p));
          if (!inPrompt && (isFetchedLive || /\d{4}-\d{2}/.test(dtTag))) {
            leaked.push(dtTag);
          }
        }
        if (leaked.length) {
          addErr(
            "scope_isolation",
            sec.title,
            `「${sec.key}」明确为封闭情景/封闭数据题（无需联网），但正文串入了外部实时数据时间戳（${[...new Set(leaked)].join("、")}），污染了题面给定假设！`,
            `用 write_file(mode:"patch") 移除「${sec.key}」中串入的实时外部读数与日期标签，严格基于题面给定情景表述当前状态（如「低位磨底区间」「题面未给定精确读数，以基准情景为准」）。`
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 8: Multi-Section Coverage & Anti-Placeholder Gate
    // -----------------------------------------------------------------------
    checksRun.push("section_coverage");
    const expectedQs = new Set();
    for (const o of outlineSections) {
      const qm = /\b(Q0?\d{1,2})\b/i.exec(String(o.title || o || ""));
      if (qm) expectedQs.add(qm[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1"));
    }
    if (expectedQs.size >= 3) {
      const presentQs = new Set(sections.map(s => s.key).filter(Boolean));
      const missingQs = [...expectedQs].filter(q => !presentQs.has(q));
      if (missingQs.length) {
        addErr(
          "section_coverage",
          "全文结构",
          `多题文档遗漏了以下必需章节：${missingQs.join("、")}。`,
          `使用 write_file(mode:"append") 补齐缺失章节后再交付。`
        );
      }
    }
    const lazyHit = /(见联网返回|见工具返回|见接口返回|待联网核实|待联网补充|\[待补充\]|\|\s*需实时查询\s*\|)/.exec(md);
    if (lazyHit) {
      addErr(
        "section_coverage",
        "全文",
        `文档中包含未完成占位符「${lazyHit[1]}」。`,
        `补齐真实计算/联网数值，用 write_file(mode:"patch") 替换所有占位符。`
      );
    }

    const enabledEngines = Array.isArray(opts.engines) ? new Set(opts.engines) : null;
    const engineActive = id => !enabledEngines || enabledEngines.has(id);

    // -----------------------------------------------------------------------
    // Check 9: Accounting Identity Auditor (A = L + E, Equity Bridge, CF Bridge, FCF)
    // -----------------------------------------------------------------------
    if (engineActive("accounting_identity")) {
      checksRun.push("accounting_identity");
      for (const tbl of tables) {
        if (tbl.rows.length < 3) continue;
        const rowLabels = tbl.rows.map(r => cleanCell(r.cells[0]));
        const hasForecastCols = tbl.headers.slice(1).some(h => /20\d{2}E|\bY[1-9]\b|Year\s*[1-9]|第[1-9一二三四五]年|预测|T\+[1-9]|FY\d{2,4}E/i.test(cleanCell(h)));
        const tblCtx = `${tbl.section}\n${tbl.subSection}\n${tbl.contextBefore}\n${tbl.contextAfter}`;

        // (9a) Balance Sheet Identity: Assets = Liabilities + Equity
        const aIdx = rowLabels.findIndex(l => /(?:总资产|资产总计|资产合计|total\s*assets?)/i.test(l) && !/周转|收益率|ROA|负债率|增速|同比|环比|变动|平均|Δ|delta|占比|比例|比率|净资产/i.test(l));
        const lIdx = rowLabels.findIndex(l => /(?:总负债|负债总计|负债合计|total\s*liabilities?)/i.test(l) && !/率|增速|同比|环比|变动|平均|Δ|delta|占比|比例|比率|权益|equity|及|与/i.test(l));
        const eIdx = rowLabels.findIndex(l => /(?:股东权益|所有者权益|总权益|净资产|total\s*(?:shareholders?['’]?\s*)?equity)/i.test(l) && !/乘数|ROE|收益率|回报|增速|同比|环比|变动|平均|Δ|delta|占比|比例|比率|负债|liab|及|与/i.test(l));
        if (aIdx >= 0 && lIdx >= 0 && eIdx >= 0) {
          const forensicImbalanceCtx = !hasForecastCols && /资产负债表(?:恒等式)?不平|报表不平|原始.*?不平|错报假设|错录假设|恒等式差额|平衡差额|缺口\s*[为=:：]/i.test(tblCtx);
          if (!forensicImbalanceCtx) {
            for (let col = 1; col < tbl.headers.length; col++) {
              const aP = parsePureNumber(tbl.rows[aIdx].cells[col]);
              const lP = parsePureNumber(tbl.rows[lIdx].cells[col]);
              const eP = parsePureNumber(tbl.rows[eIdx].cells[col]);
              if (!aP || !lP || !eP || aP.isPct || lP.isPct || eP.isPct || aP.val <= 0) continue;
              const gap = aP.val - (lP.val + eP.val);
              const tol = Math.max(0.05, Math.abs(aP.val) * 0.002);
              if (Math.abs(gap) > tol) {
                addErr(
                  "accounting_identity",
                  tbl.section,
                  `第 ${tbl.startLine}–${tbl.endLine} 行资产负债表「${cleanCell(tbl.headers[col]) || `第${col + 1}列`}」不平：总资产(${aP.val}) ≠ 总负债(${lP.val}) + 股东权益(${eP.val}) = ${r4(lP.val + eP.val)}（差额 ${r4(gap)}）！`,
                  `调用 finance({kind:"threeStatement"}) 或 finance({kind:"accounting"}) 重新配平资产负债表并用 write_file(mode:"patch") 修正。`,
                  { line: tbl.rows[aIdx].line, column: cleanCell(tbl.headers[col]), assets: aP.val, liabPlusEquity: r4(lP.val + eP.val), gap: r4(gap) }
                );
              }
            }
          }
        }

        // (9b) Equity Bridge Identity: Equity = EV - NetDebt (or EV - Debt + Cash) - MI - Pref + NonOp
        const evIdx = rowLabels.findIndex(l => /(?:企业价值|enterprise\s*value|\bEV\b)/i.test(l) && !/EBITDA|EBIT|Sales|营收|倍数|\/|占比|比例|增速|同比|折现|PV/i.test(l));
        const eqIdx = rowLabels.findIndex(l => /(?:股权价值|股东权益价值|隐含股权价值|equity\s*value)/i.test(l) && !/每股|占比|倍数|\/|增速|同比|回报|成本/i.test(l));
        if (evIdx >= 0 && eqIdx >= 0) {
          const ndIdx = rowLabels.findIndex(l => /(?:净债务|净负债|net\s*debt)/i.test(l) && !/EBITDA|倍数|\/|率|占比/i.test(l));
          const debtIdx = rowLabels.findIndex(l => /(?:总债务|有息负债|有息债务|total\s*debt)/i.test(l) && !/率|占比|倍数|\/|净/i.test(l));
          const cashIdx = rowLabels.findIndex(l => /(?:现金及现金等价物|货币资金|现金余额|\bcash\b)/i.test(l) && !/流|率|占比|变动|期初|期末|最低/i.test(l));
          const miIdx = rowLabels.findIndex(l => /(?:少数股东权益|minority\s*interest)/i.test(l));
          const prefIdx = rowLabels.findIndex(l => /(?:优先股|preferred\s*stock)/i.test(l));
          const nonOpIdx = rowLabels.findIndex(l => /(?:非经营性资产|non-?op)/i.test(l));
          if (ndIdx >= 0 || (debtIdx >= 0 && cashIdx >= 0)) {
            for (let col = 1; col < tbl.headers.length; col++) {
              const evP = parsePureNumber(tbl.rows[evIdx].cells[col]);
              const eqP = parsePureNumber(tbl.rows[eqIdx].cells[col]);
              if (!evP || !eqP || evP.isPct || eqP.isPct || evP.val <= 0) continue;
              let impliedEq = evP.val;
              let bridgeDesc = `EV(${evP.val})`;
              if (ndIdx >= 0) {
                const ndP = parsePureNumber(tbl.rows[ndIdx].cells[col]);
                if (!ndP || ndP.isPct) continue;
                const negLbl = /^(?:减|[-−–]|\(-\))/.test(rowLabels[ndIdx]);
                const delta = (negLbl && ndP.val < 0) ? ndP.val : -ndP.val;
                impliedEq += delta;
                bridgeDesc += delta < 0 ? ` - 净债务(${Math.abs(delta)})` : ` + 净现金(${delta})`;
              } else {
                const dP = parsePureNumber(tbl.rows[debtIdx].cells[col]);
                const cP = parsePureNumber(tbl.rows[cashIdx].cells[col]);
                if (!dP || !cP || dP.isPct || cP.isPct) continue;
                impliedEq = impliedEq - Math.abs(dP.val) + Math.abs(cP.val);
                bridgeDesc += ` - 债务(${Math.abs(dP.val)}) + 现金(${Math.abs(cP.val)})`;
              }
              if (miIdx >= 0) {
                const miP = parsePureNumber(tbl.rows[miIdx].cells[col]);
                if (miP && !miP.isPct) { impliedEq -= Math.abs(miP.val); bridgeDesc += ` - 少数股东(${Math.abs(miP.val)})`; }
              }
              if (prefIdx >= 0) {
                const pP = parsePureNumber(tbl.rows[prefIdx].cells[col]);
                if (pP && !pP.isPct) { impliedEq -= Math.abs(pP.val); bridgeDesc += ` - 优先股(${Math.abs(pP.val)})`; }
              }
              if (nonOpIdx >= 0) {
                const nP = parsePureNumber(tbl.rows[nonOpIdx].cells[col]);
                if (nP && !nP.isPct) { impliedEq += Math.abs(nP.val); bridgeDesc += ` + 非经营资产(${Math.abs(nP.val)})`; }
              }
              const tol = Math.max(0.1, Math.abs(evP.val) * 0.01);
              if (Math.abs(eqP.val - impliedEq) > tol) {
                addErr(
                  "accounting_identity",
                  tbl.section,
                  `第 ${tbl.rows[eqIdx].line} 行股权价值桥勾稽错误：${bridgeDesc} = ${r4(impliedEq)}，但表格股权价值写为 ${eqP.val}！`,
                  `核对 EV→股权价值桥加减符号（Equity = EV - 总债务 + 现金 - 少数股东权益 - 优先股 + 非经营资产），用 finance({kind:"dcf"}) 复核后 patch 修正。`,
                  { line: tbl.rows[eqIdx].line, impliedEquity: r4(impliedEq), statedEquity: eqP.val }
                );
              }
            }
          }
        }

        // (9c) Cash Flow Bridge: EndCash = BegCash + OCF + ICF + CFF (+ FX)
        const begCIdx = rowLabels.findIndex(l => /(?:期初现金|beginning\s*cash)/i.test(l));
        const endCIdx = rowLabels.findIndex(l => /(?:期末现金|ending\s*cash)/i.test(l));
        const ocfIdx = rowLabels.findIndex(l => /(?:经营(?:活动)?(?:现金流|净现金流)|\bOCF\b|operating\s*cash\s*flow)/i.test(l) && !/NI|净利|\/|比|率|覆盖|占比/i.test(l));
        const icfIdx = rowLabels.findIndex(l => /(?:投资(?:活动)?(?:现金流|净现金流)|\bICF\b|investing\s*cash\s*flow)/i.test(l) && !/比|率|占比/i.test(l));
        const cffIdx = rowLabels.findIndex(l => /(?:筹资(?:活动)?(?:现金流|净现金流)|融资(?:活动)?(?:现金流|净现金流)|\bCFF\b|financing\s*cash\s*flow)/i.test(l) && !/比|率|占比/i.test(l));
        const fxCIdx = rowLabels.findIndex(l => /(?:汇率变动|fx\s*effect)/i.test(l));
        if (begCIdx >= 0 && endCIdx >= 0 && ocfIdx >= 0 && icfIdx >= 0 && cffIdx >= 0) {
          for (let col = 1; col < tbl.headers.length; col++) {
            const bP = parsePureNumber(tbl.rows[begCIdx].cells[col]);
            const oP = parsePureNumber(tbl.rows[ocfIdx].cells[col]);
            const iP = parsePureNumber(tbl.rows[icfIdx].cells[col]);
            const fP = parsePureNumber(tbl.rows[cffIdx].cells[col]);
            const eP = parsePureNumber(tbl.rows[endCIdx].cells[col]);
            if (!bP || !oP || !iP || !fP || !eP || [bP, oP, iP, fP, eP].some(x => x.isPct)) continue;
            const fxP = fxCIdx >= 0 ? parsePureNumber(tbl.rows[fxCIdx].cells[col]) : null;
            const fxVal = fxP && !fxP.isPct ? fxP.val : 0;
            const calcEnd = bP.val + oP.val + iP.val + fP.val + fxVal;
            const tol = Math.max(0.05, Math.max(Math.abs(bP.val), Math.abs(eP.val), 1) * 0.005);
            if (Math.abs(eP.val - calcEnd) > tol) {
              addErr(
                "accounting_identity",
                tbl.section,
                `第 ${tbl.rows[endCIdx].line} 行现金流量桥不平：期初现金(${bP.val}) + OCF(${oP.val}) + ICF(${iP.val}) + CFF(${fP.val}) = ${r4(calcEnd)}，但期末现金写为 ${eP.val}！`,
                `调用 finance({kind:"threeStatement"}) 核对现金流加总与 Revolver 变动并用 write_file(mode:"patch") 修正。`,
                { line: tbl.rows[endCIdx].line, computedEndCash: r4(calcEnd), statedEndCash: eP.val }
              );
            }
          }
        }

        // (9d) Standard FCF Identity: FCF = OCF - |CapEx|
        const capexIdx = rowLabels.findIndex(l => /(?:资本(?:开支|支出)|\bCapEx\b)/i.test(l) && !/营收|收入|占比|比|率|增速|同比|\/|折旧/i.test(l));
        const fcfIdx = rowLabels.findIndex(l => /^(?:标准)?(?:自由现金流|\bFCF\b|free\s*cash\s*flow)(?:[（(][^）)]*[）)])?$/i.test(l) && !/剔除|ex.?SBC|无杠杆|FCFF|Unlevered|杠杆|FCFE|占比|率|增速|同比|每股|折现|现值|PV/i.test(l));
        if (ocfIdx >= 0 && capexIdx >= 0 && fcfIdx >= 0) {
          for (let col = 1; col < tbl.headers.length; col++) {
            const oP = parsePureNumber(tbl.rows[ocfIdx].cells[col]);
            const cP = parsePureNumber(tbl.rows[capexIdx].cells[col]);
            const fP = parsePureNumber(tbl.rows[fcfIdx].cells[col]);
            if (!oP || !cP || !fP || oP.isPct || cP.isPct || fP.isPct) continue;
            const calcFcf = oP.val - Math.abs(cP.val);
            const tol = Math.max(0.08, Math.abs(oP.val) * 0.015);
            if (Math.abs(fP.val - calcFcf) > tol) {
              addErr(
                "accounting_identity",
                tbl.section,
                `第 ${tbl.rows[fcfIdx].line} 行自由现金流勾稽不平：OCF(${oP.val}) − |CapEx|(${Math.abs(cP.val)}) = ${r4(calcFcf)}，但表格 FCF 写为 ${fP.val}！`,
                `核对 CapEx 符号（勿把负号资本开支误加回 OCF）并 patch 修正 FCF。`,
                { line: tbl.rows[fcfIdx].line, computedFcf: r4(calcFcf), statedFcf: fP.val }
              );
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 10: Corporate Finance Mathematical Invariants
    // (WACC bracket Kd(1-T)<=WACC<=Ke, WACC>g, WACC×g monotonicity, Hamada β_L>=β_U, Buyback sign)
    // -----------------------------------------------------------------------
    if (engineActive("corpfin_invariants")) {
      checksRun.push("corpfin_invariants");

      // (10a & 10b & 10d) Section-level WACC bracket, Gordon WACC > g, TV>85% warning, and Hamada β_L >= β_U
      for (const sec of sections) {
        const bodyClean = normSign(cleanCell(sec.body));
        const secTables = tables.filter(t => t.startLine >= sec.startLine && t.endLine <= sec.endLine);

        // Extract explicit base WACC, Ke, Kd(1-T), g from section prose or parameter table
        const findParamPct = (rxProse, rxRow) => {
          for (const t of secTables) {
            if (t.headers.length > 4) continue;
            const r = t.rows.find(row => rxRow.test(cleanCell(row.cells[0])));
            if (r) {
              for (let c = 1; c < r.cells.length; c++) {
                const p = parsePureNumber(r.cells[c]);
                if (p && p.isPct && p.val >= -5 && p.val <= 60) return p.val;
              }
            }
          }
          const m = rxProse.exec(bodyClean);
          if (m) {
            const v = Number(m[1]);
            if (finite(v) && v >= -5 && v <= 60) return v;
          }
          return null;
        };

        const keVal = findParamPct(/(?:权益成本|股权成本|\bK_?e\b)\s*[=为：:]\s*(\d+(?:\.\d+)?)%/i, /^(?:权益成本|股权成本|K_?e\b)/i);
        const kdAtVal = findParamPct(/(?:税后债务成本|税后负债成本|K_?d\s*[×*·]?\s*\(1\s*-\s*[Tt]\))\s*[=为：:]\s*(\d+(?:\.\d+)?)%/i, /^(?:税后债务成本|税后负债成本|K_?d\s*\(1-T\))/i);
        const waccVal = findParamPct(/\bWACC\b(?:\s*\([^)]*\))?\s*[=为：:]\s*(\d+(?:\.\d+)?)%/i, /^(?:加权平均资本成本|\bWACC\b)/i);

        if (keVal != null && kdAtVal != null && waccVal != null && keVal > kdAtVal + 0.05) {
          if (waccVal < kdAtVal - 0.06 || waccVal > keVal + 0.06) {
            addErr(
              "corpfin_invariants",
              sec.title,
              `WACC 越界违规：税后债务成本 Kd(1-T) = ${kdAtVal}%、权益成本 Ke = ${keVal}%，但加权平均资本成本 WACC = ${waccVal}%（必然违背 Kd(1-T) ≤ WACC ≤ Ke）！`,
              `调用 finance({kind:"wacc"}) 重新核算 WACC 并用 write_file(mode:"patch") 修正。`,
              { kdAfterTaxPct: kdAtVal, waccPct: waccVal, kePct: keVal }
            );
          }
        }

        // Gordon growth domain: WACC > g strictly
        if (/DCF|永续增长|Gordon|终值/i.test(bodyClean) && waccVal != null) {
          const gVal = findParamPct(/(?:永续增长率|长期增长率|终值增长率)(?:\s*[（(]?g[）)]?)?\s*[=为：:]\s*([+-]?\d+(?:\.\d+)?)%/i, /^(?:永续增长率|长期增长率|终值增长率|g\b)/i);
          if (gVal != null && gVal >= waccVal) {
            addErr(
              "corpfin_invariants",
              sec.title,
              `Gordon 永续增长域违规：永续增长率 g = ${gVal}% ≥ 折现率 WACC = ${waccVal}%（分母 WACC − g ≤ 0 导致终值发散或为负）！`,
              `核对 WACC 与永续增长率 g（成熟经济体通常 2%–3.5% 且严格小于 WACC），用 finance({kind:"dcf"}) 重算后 patch 修正。`,
              { waccPct: waccVal, gPct: gVal }
            );
          }
          // High TV share warning (>85%) without exit-multiple cross-check
          const tvM = /终值占比[^\n。；]{0,12}?(\d+(?:\.\d+)?)%/.exec(bodyClean);
          if (tvM && Number(tvM[1]) > 85 && !/退出倍数|Exit\s*Multiple|交叉验证/i.test(bodyClean)) {
            addWarn(
              "corpfin_invariants",
              sec.title,
              `DCF 终值占比高达 ${tvM[1]}%（>85%），但未见退出倍数法（Exit Multiple）交叉验证。`,
              `建议补充退出倍数法隐含估值与隐含永续增长率交叉校验。`
            );
          }
        }

        // Hamada invariant: β_L >= β_U whenever D/E > 0
        if (/Hamada|无杠杆|去杠杆|重新加杠杆|资本结构|β_?U|beta_?U/i.test(bodyClean)) {
          const bUM = /(?:无杠杆\s*(?:Beta|β)(?:_?U)?|β_?U|beta_?U)\s*[=为：:]\s*(\d+(?:\.\d+)?)/i.exec(bodyClean);
          const bLM = /(?:(?:目标)?有杠杆\s*(?:Beta|β)(?:_?L)?|目标\s*(?:Beta|β)(?:_?L)?|杠杆\s*(?:Beta|β)(?:_?L)?|β_?L|beta_?L)\s*[=为：:]\s*(\d+(?:\.\d+)?)/i.exec(bodyClean);
          if (bUM && bLM) {
            const bU = Number(bUM[1]), bL = Number(bLM[1]);
            const isZeroLev = /(?:无负债|零负债|D\s*\/\s*E\s*=\s*0(?:\.0+)?(?![.\d])|债务权重\s*=\s*0(?:\.0+)?%)/.test(bodyClean);
            if (finite(bU) && finite(bL) && bU > 0 && bL > 0 && !isZeroLev && bL < bU - 0.005) {
              addErr(
                "corpfin_invariants",
                sec.title,
                `Hamada 公式违背：在存在有息负债的情况下，有杠杆 β_L (${bL}) 小于无杠杆 β_U (${bU})，违背 β_L = β_U × [1 + (1−T)(D/E)] ≥ β_U！`,
                `调用 finance({kind:"capitalStructure"}) 复核 Hamada 去/加杠杆 Beta 并用 write_file(mode:"patch") 修正。`,
                { betaU: bU, betaL: bL }
              );
            }
          }
        }
      }

      // (10c) WACC × g Sensitivity Matrix Monotonicity
      for (const tbl of tables) {
        if (tbl.rows.length < 2 || tbl.headers.length < 3) continue;
        const corner = cleanCell(tbl.headers[0]);
        if (!/(?:WACC|折现率)/i.test(corner)) continue;
        const colRates = tbl.headers.slice(1).map(h => {
          const m = /([+-]?\d+(?:\.\d+)?)\s*%/.exec(normSign(cleanCell(h)));
          return m ? Number(m[1]) : null;
        });
        if (colRates.filter(v => v != null).length < 2) continue;
        const rowRates = tbl.rows.map(r => {
          const m = /([+-]?\d+(?:\.\d+)?)\s*%/.exec(normSign(cleanCell(r.cells[0])));
          return m ? Number(m[1]) : null;
        });
        if (rowRates.filter(v => v != null).length < 2) continue;

        const grid = tbl.rows.map(r => r.cells.slice(1).map(c => parsePureNumber(c)?.val ?? null));
        let waccViolation = null;
        let gViolation = null;

        for (let c = 0; c < colRates.length && !waccViolation; c++) {
          if (colRates[c] == null) continue;
          for (let r1 = 0; r1 < rowRates.length && !waccViolation; r1++) {
            for (let r2 = r1 + 1; r2 < rowRates.length; r2++) {
              if (rowRates[r1] == null || rowRates[r2] == null || grid[r1][c] == null || grid[r2][c] == null) continue;
              const loR = rowRates[r1] < rowRates[r2] ? r1 : r2;
              const hiR = rowRates[r1] < rowRates[r2] ? r2 : r1;
              if (Math.abs(rowRates[hiR] - rowRates[loR]) < 1e-6) continue;
              if (grid[hiR][c] > grid[loR][c] + 1e-4) {
                waccViolation = { colHdr: cleanCell(tbl.headers[c + 1]), waccLo: rowRates[loR], valLo: grid[loR][c], waccHi: rowRates[hiR], valHi: grid[hiR][c], line: tbl.rows[hiR].line };
                break;
              }
            }
          }
        }
        if (waccViolation) {
          addErr(
            "corpfin_invariants",
            tbl.section,
            `第 ${tbl.startLine}–${tbl.endLine} 行 WACC×g 敏感性矩阵违背单调性：在 g=${waccViolation.colHdr} 列，WACC 从 ${waccViolation.waccLo}% 升至 ${waccViolation.waccHi}% 时估值反而从 ${waccViolation.valLo} 升至 ${waccViolation.valHi}！`,
            `调用 finance({kind:"dcf", rateGrid:[...], growthGrid:[...]}) 重新生成单调敏感性矩阵并用 write_file(mode:"patch") 修正。`,
            { line: waccViolation.line }
          );
        }

        for (let r = 0; r < rowRates.length && !gViolation; r++) {
          if (rowRates[r] == null) continue;
          for (let c1 = 0; c1 < colRates.length && !gViolation; c1++) {
            for (let c2 = c1 + 1; c2 < colRates.length; c2++) {
              if (colRates[c1] == null || colRates[c2] == null || grid[r][c1] == null || grid[r][c2] == null) continue;
              const loC = colRates[c1] < colRates[c2] ? c1 : c2;
              const hiC = colRates[c1] < colRates[c2] ? c2 : c1;
              if (Math.abs(colRates[hiC] - colRates[loC]) < 1e-6) continue;
              if (grid[r][hiC] < grid[r][loC] - 1e-4) {
                gViolation = { waccRow: rowRates[r], gLo: colRates[loC], valLo: grid[r][loC], gHi: colRates[hiC], valHi: grid[r][hiC], line: tbl.rows[r].line };
                break;
              }
            }
          }
        }
        if (gViolation) {
          addErr(
            "corpfin_invariants",
            tbl.section,
            `第 ${tbl.startLine}–${tbl.endLine} 行 WACC×g 敏感性矩阵违背单调性：在 WACC=${gViolation.waccRow}% 行，永续增长率 g 从 ${gViolation.gLo}% 升至 ${gViolation.gHi}% 时估值反而从 ${gViolation.valLo} 降至 ${gViolation.valHi}！`,
            `调用 finance({kind:"dcf", rateGrid:[...], growthGrid:[...]}) 重新生成单调敏感性矩阵并用 write_file(mode:"patch") 修正。`,
            { line: gViolation.line }
          );
        }
      }

      // (10e) Buyback Accretion Sign Consistency vs FactLedger
      if (ledger) {
        const bbRuns = ledger.computations.filter(c => c.kind === "capitalStructure" && typeof c.data?.buybackAccretive === "boolean");
        if (bbRuns.length === 1) {
          const isAcc = bbRuns[0].data.buybackAccretive;
          const cleanAll = cleanCell(md);
          if (isAcc && /回购[^。；\n]{0,20}(?:将|会|导致)?摊薄\s*EPS/.test(cleanAll) && !/不(?:会)?摊薄|并非摊薄|而非摊薄/.test(cleanAll)) {
            addErr(
              "corpfin_invariants",
              "资本结构与回购",
              `finance.capitalStructure 实算回购为 EPS 增厚（buybackAccretive=true），但正文结论写为摊薄 EPS！`,
              `按盈利收益率(1/PE) > 税后融资成本修正回购结论。`
            );
          } else if (!isAcc && /回购[^。；\n]{0,20}(?:将|会|带来)?增厚\s*EPS/.test(cleanAll) && !/不(?:会)?增厚|并非增厚|无法增厚|而非增厚/.test(cleanAll)) {
            addErr(
              "corpfin_invariants",
              "资本结构与回购",
              `finance.capitalStructure 实算回购为 EPS 摊薄（buybackAccretive=false），但正文结论写为增厚 EPS！`,
              `按盈利收益率(1/PE) < 税后融资成本修正回购结论。`
            );
          }
        }
      }

      // (10f) CF-SOTP: Corporate Overhead Drag & HoldCo Discount Integrity
      if (ledger) {
        const sotpRuns = ledger.computations.filter(c => c.kind === "sotp" && c.data && finite(c.data.grossSegmentEV));
        if (sotpRuns.length > 0) {
          const sd = sotpRuns.at(-1).data;
          const drag = finite(sd.corpOverheadDrag) ? sd.corpOverheadDrag : 0;
          const nonOp = finite(sd.nonOperatingAssets) ? sd.nonOperatingAssets : 0;
          const maxRawEv = sd.grossSegmentEV + nonOp;
          const holdcoDisc = finite(sd.holdcoDiscountPct) ? sd.holdcoDiscountPct : 0;
          let inFenceSotp = false, curSecSotp = "SOTP 分部估值";
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            if (/^\s*```/.test(ln)) { inFenceSotp = !inFenceSotp; continue; }
            if (inFenceSotp) continue;
            const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
            if (hm) curSecSotp = hm[1].trim();
            const cln = normSign(cleanCell(ln));
            if (drag > 0 && finite(sd.totalEV) && !/各分部(?:毛)?(?:价值|EV)合计|未扣(?:除)?总部|扣减总部前|gross\s*segment/i.test(cln)) {
              const evRx = /(?:(?:集团|SOTP|分部加总|合并)\s*(?:总)?(?:企业价值|EV)|总\s*(?:企业价值|EV)|Total\s*EV)\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(?!%)/gi;
              let em;
              while ((em = evRx.exec(cln)) !== null) {
                const statedEv = Number(em[1].replace(/,/g, ""));
                if (finite(statedEv) && statedEv > maxRawEv - 1e-6 && statedEv > sd.totalEV * 1.02) {
                  addErr(
                    "corpfin_invariants",
                    curSecSotp,
                    `[CF-SOTP] 第 ${i + 1} 行 SOTP 总企业价值 = ${statedEv} 超过各分部毛值+非经营资产（${r2(maxRawEv)}）或漏扣总部费用拖累（corpOverheadDrag = ${r2(drag)}，实算总 EV = ${r2(sd.totalEV)}）！`,
                    `按 TotalEV = GrossSegmentEV(${r2(sd.grossSegmentEV)}) − CorpOverheadDrag(${r2(drag)}) + NonOpAssets(${r2(nonOp)}) = ${r2(sd.totalEV)} 修正并用 write_file(mode:"patch") 更新。`,
                    { line: i + 1, ruleSub: "CF-SOTP", stated: statedEv, expected: r2(sd.totalEV) }
                  );
                }
              }
            }
            if (holdcoDisc > 0 && finite(sd.preDiscountEquity) && finite(sd.postDiscountEquity) && !/折价前|未折价|pre-?discount|before\s*(?:holdco\s*)?discount/i.test(cln)) {
              const eqRx = /(?:(?:SOTP|分部加总|折价后|集团|最终|隐含)\s*(?:股权价值|Equity\s*Value)|股权价值)\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(?!%)/gi;
              let qm;
              while ((qm = eqRx.exec(cln)) !== null) {
                const statedEq = Number(qm[1].replace(/,/g, ""));
                if (finite(statedEq) && statedEq > sd.preDiscountEquity * 1.005) {
                  addErr(
                    "corpfin_invariants",
                    curSecSotp,
                    `[CF-SOTP] 第 ${i + 1} 行股权价值 = ${statedEq} 高于折价前股权价值 ${r2(sd.preDiscountEquity)}，违背 ${holdcoDisc}% 集团折价后合理股权价值 ${r2(sd.postDiscountEquity)}！`,
                    `按 ${holdcoDisc}% 集团折价将股权价值修正为 ${r2(sd.postDiscountEquity)} 并用 write_file(mode:"patch") 更新。`,
                    { line: i + 1, ruleSub: "CF-SOTP", stated: statedEq, expected: r2(sd.postDiscountEquity) }
                  );
                }
              }
            }
          }
        }

        // (10g) CF-EVA: ROIC < WACC / Negative EVA Value-Creation Honesty
        const evaNeg = ledger.computations.find(c => c.kind === "eva" && c.data && ((finite(c.data.valueSpread) && c.data.valueSpread < -0.005) || (finite(c.data.eva) && c.data.eva < -1e-6 && finite(c.data.valueSpread) && c.data.valueSpread < -0.005)));
        if (evaNeg) {
          const ed = evaNeg.data;
          const cleanNoFence10 = lines.reduce((acc, ln) => {
            if (/^\s*```/.test(ln)) { acc.f = !acc.f; return acc; }
            if (!acc.f) acc.out.push(normSign(cleanCell(ln)));
            return acc;
          }, { f: false, out: [] }).out.join("\n");
          const sents10 = cleanNoFence10.split(/[。！？；\r\n]+/).filter(Boolean);
          for (const sent of sents10) {
            const claimsCreate = /(?:(?:持续|显著|稳定)?创造(?:了)?经济价值|正向\s*EVA|EVA\s*(?:为正|大于\s*0|>\s*0)|ROIC\s*(?:高于|大于|超过|>)\s*(?:资本成本|WACC)|creates?\s+economic\s+value|positive\s+EVA|ROIC\s+exceeds?\s+WACC)/i.test(sent);
            const hasNegation = /未(?:能)?创造|不(?:能)?创造|并非创造|并非正向|没有创造|毁损|摧毁|负向\s*EVA|EVA\s*(?:为负|小于\s*0|<\s*0)|ROIC\s*(?:低于|小于|<)\s*(?:资本成本|WACC)|不可宣称|不能宣称|不能声称|并非|并未|destroy|negative\s+EVA|below\s+WACC|does\s+not\s+create|cannot\s+claim/i.test(sent);
            if (claimsCreate && !hasNegation) {
              addErr(
                "corpfin_invariants",
                "EVA 经济价值创造",
                `[CF-EVA] FactLedger 实算 ROIC < WACC（valueSpread = ${r2(ed.valueSpread * 100)}%, EVA = ${r2(ed.eva)} < 0，经济价值毁损），但正文宣称「${clip(sent.trim(), 70)}」！`,
                `如实披露 ROIC 低于 WACC（EVA = ${r2(ed.eva)} < 0）存在经济价值毁损，严禁宣称正向 EVA 或创造经济价值。`,
                { ruleSub: "CF-EVA", valueSpread: ed.valueSpread, expected: r2(ed.eva) }
              );
              break;
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 11: Evidence Grounding (FactLedger CorpFin Numeric Drift + Unverified URL Guard)
    // -----------------------------------------------------------------------
    const willRunE12 = engineActive("econometric_rigor");
    if (engineActive("evidence_grounding")) {
      checksRun.push("evidence_grounding");

      // (11a) FactLedger Numeric Drift on key computed CorpFin metrics
      if (ledger && ledger.computations.length > 0) {
        const collectMetricVals = (kind, extractor) => {
          const vals = [];
          for (const c of ledger.computations) {
            if (c.kind !== kind || !c.data) continue;
            const res = extractor(c.data);
            for (const v of (Array.isArray(res) ? res : [res])) {
              if (finite(v)) vals.push(v);
            }
          }
          return vals;
        };

        const driftChecks = [
          {
            label: "DCF 每股内在价值",
            vals: collectMetricVals("dcf", d => [d.pricePerShare, d.exitMultipleCrossCheck?.pricePerShare, d.sensitivityRange?.min, d.sensitivityRange?.max]),
            rx: /每股(?:内在|公允|目标)?价值\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(?:元|美元|港元|USD|CNY)?(?!\s*[-~～至到]\s*\d)/g
          },
          {
            label: "M&A 备考 EPS",
            vals: collectMetricVals("ma", d => d.proFormaEps),
            rx: /备考\s*EPS\s*[=为：:]\s*([+-]?\d+(?:\.\d+)?)\s*(?:元|美元)?(?!\s*[-~～至到]\s*\d)/gi
          },
          {
            label: "LBO 退出 IRR",
            vals: collectMetricVals("lbo", d => d.irrPct),
            rx: /(?:LBO|股权|退出)\s*IRR\s*[=为：:]\s*([+-]?\d+(?:\.\d+)?)%(?!\s*[-~～至到]\s*\d)/gi
          },
          {
            label: "资本预算 NPV",
            vals: collectMetricVals("capitalBudgeting", d => d.npv),
            rx: /(?:项目)?净现值\s*(?:[（(]?NPV[）)]?)?\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)(?!\s*[-~～至到]\s*\d)/gi
          },
          {
            label: "APV 企业价值",
            vals: collectMetricVals("capitalStructure", d => [d.apvFirmValue, d.apvEquityValue]),
            rx: /APV\s*(?:企业|公司|股权)?价值\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)(?!\s*[-~～至到]\s*\d)/gi
          }
        ];

        const cleanDocNoFence = lines.reduce((acc, ln) => {
          if (/^\s*```/.test(ln)) { acc.fence = !acc.fence; return acc; }
          if (!acc.fence) acc.out.push(normSign(cleanCell(ln)));
          return acc;
        }, { fence: false, out: [] }).out.join("\n");

        for (const chk of driftChecks) {
          if (!chk.vals.length) continue;
          let m;
          while ((m = chk.rx.exec(cleanDocNoFence)) !== null) {
            const printed = Number(m[1].replace(/,/g, ""));
            if (!finite(printed)) continue;
            const matched = chk.vals.some(v => Math.abs(printed - v) <= Math.max(0.03, Math.abs(v) * 0.015));
            if (!matched) {
              addErr(
                "evidence_grounding",
                "核心核算校验",
                `正文所述「${chk.label} = ${m[1]}」与 FactLedger 工具实算结果（${chk.vals.slice(0, 4).map(v => r4(v)).join(" / ")}）存在 >1.5% 数值漂移！`,
                `核对工具输出并用 write_file(mode:"patch") 将「${chk.label}」更正为工具精确值 ${r4(chk.vals[0])}。`,
                { metric: chk.label, stated: printed, expected: chk.vals }
              );
              break;
            }
          }
        }
      }

      // (11b) Unverified / Fabricated Deep URL Guard
      const allowedUrls = new Set();
      const allowedDoisForUrls = new Set();
      const addAllowedUrl = raw => {
        const nu = normalizeUrl(raw);
        if (!nu) return;
        allowedUrls.add(nu.toLowerCase().replace(/\/+$/, ""));
        const cu = canonicalizeUrl(nu);
        if (cu) allowedUrls.add(cu.toLowerCase().replace(/\/+$/, ""));
      };
      if (ledger) {
        for (const u of (ledger.verifiedUrls || [])) addAllowedUrl(u);
        for (const d of (ledger.verifiedDois || [])) allowedDoisForUrls.add(d.toLowerCase());
      }
      for (const src of [promptText, ...attachedTexts]) {
        for (const u of extractUrlsFromText(src)) addAllowedUrl(u);
        for (const d of extractDoisFromText(src)) allowedDoisForUrls.add(d.toLowerCase());
      }
      const normUrlCmp = u => canonicalizeUrl(u).toLowerCase().replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/+$/, "");
      const allowedNormSet = new Set([...allowedUrls].map(normUrlCmp).filter(Boolean));
      const allowedArxivBases = new Set();
      for (const a of allowedNormSet) {
        const ax = /^arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5}|[a-z-]+\/\d{7})(?:v\d+)?(?:\.pdf)?$/i.exec(a);
        if (ax) allowedArxivBases.add(ax[1].toLowerCase());
      }

      const docUrls = extractUrlsFromText(md);
      const flaggedUrls = new Set();
      const hasToolProvenance = Boolean(ledger && (ledger.verifiedUrls?.size > 0 || ledger.hasLiveData?.() || ledger.hasEmpiricalData?.()));
      for (const rawUrl of docUrls) {
        const lower = rawUrl.toLowerCase();
        // Skip example/placeholder/local domains or template URLs with {var} / ${var}
        if (/^https?:\/\/(?:[^/]*\.)?(?:example\.(?:com|org|net)|localhost|127\.0\.0\.1|placeholder\.)/i.test(lower)) continue;
        if (/[{}]|\$\{|%7b|%7d/i.test(rawUrl)) continue;
        // Skip doi.org URLs here if Engine 12 E8 is running (E8 owns DOI auditing without duplicate reporting)
        if (willRunE12 && /^https?:\/\/(?:dx\.)?doi\.org\/10\.\d{4,9}\//i.test(lower)) continue;
        let parsedUrl;
        try { parsedUrl = new URL(rawUrl); } catch { continue; }
        const pathname = parsedUrl.pathname || "/";
        // Only check deep document/filing/article URLs (not generic root homepages like https://www.sec.gov/)
        const isDeep = pathname.length > 8 && pathname !== "/";
        if (!isDeep) continue;
        const isHighStakesUrl = /sec\.gov\/Archives\/edgar|static\.cninfo\.com\.cn\/|data\.eastmoney\.com\/notices\/|pdf\.dfcfw\.com\/|stats\.gov\.cn\/sj\/|doi\.org\/10\.\d{4,9}\/|arxiv\.org\/(?:abs|pdf)\/|ssrn\.com\/abstract|pbc\.gov\.cn\/|fred\.stlouisfed\.org\/series\//i.test(rawUrl);
        if (!hasToolProvenance && !isHighStakesUrl) continue;

        const cmp = normUrlCmp(rawUrl);
        const doiInUrl = /^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/.+)$/i.exec(rawUrl);
        const arxivInUrl = /^arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5}|[a-z-]+\/\d{7})(?:v\d+)?(?:\.pdf)?$/i.exec(cmp);
        const isAllowed = allowedNormSet.has(cmp) ||
          (doiInUrl && allowedDoisForUrls.has(normalizeDoi(doiInUrl[1]))) ||
          (arxivInUrl && allowedArxivBases.has(arxivInUrl[1].toLowerCase())) ||
          [...allowedNormSet].some(a => a.startsWith(cmp) || cmp.startsWith(a));
        if (!isAllowed && !flaggedUrls.has(cmp)) {
          flaggedUrls.add(cmp);
          addErr(
            "evidence_grounding",
            "证据来源与链接",
            `检测到未经工具核实的深层链接「${clip(rawUrl, 100)}」：该链接未出现在本轮 web_search / fetch_url / filings / consensus / research_fanout / financials / macro / papers 返回结果或用户材料中，疑似编造 URL！`,
            `调用 research_fanout / filings / web_search / financials / papers 获取真实可验证链接，或用 write_file(mode:"apply_patch"|"patch") 移除未经核实的深层 URL。`,
            { unverifiedUrl: rawUrl }
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 12: Econometric & Academic Research Rigor Auditor (Track R2 E1–E8)
    // -----------------------------------------------------------------------
    if (willRunE12) {
      checksRun.push("econometric_rigor");

      // Helper: parse coefficient + significance stars without stripping trailing stars during bold removal
      const parseCoefStars = raw => {
        const s0 = normSign(String(raw || "").replace(/<[^>]+>/g, "").replace(/`/g, "").trim())
          .replace(/\\sym\{(\*{1,3})\}/g, "$1")
          .replace(/<sup>(\*{1,3})<\/sup>/gi, "$1");
        if (!s0) return null;
        // Bold wrapped: **-0.861*** or **0.125** or **0.125*****
        let m = /^\*\*\s*([+-]?\d+(?:\.\d+)?)(\*{0,3})\s*\*\*$/.exec(s0);
        if (m) {
          const val = Number(m[1]);
          return finite(val) ? { val, rawNum: m[1], stars: m[2].length } : null;
        }
        // Plain: 0.125*** or -0.042** or 0.042
        m = /^([+-]?\d+(?:\.\d+)?)(\*{0,3})$/.exec(s0);
        if (m) {
          const val = Number(m[1]);
          return finite(val) ? { val, rawNum: m[1], stars: m[2].length } : null;
        }
        return null;
      };

      const parseParenNum = raw => {
        const s0 = normSign(cleanCell(raw));
        const m = /^[(（\[]\s*(?:t\s*=\s*|SE\s*=\s*)?([+-]?\d+(?:\.\d+)?)\s*[)）\]]$/i.exec(s0);
        if (!m) return null;
        const val = Number(m[1]);
        return finite(val) ? { val, rawNum: m[1], explicitT: /t\s*=/i.test(s0), explicitSE: /SE\s*=/i.test(s0) } : null;
      };

      const isRegressionTable = tbl => {
        if (tbl.rows.length < 2 || tbl.headers.length < 2) return false;
        const hdrScore = tbl.headers.slice(1).filter(h => /^\(\d+\)$|^Model\s*\d+|^Spec\s*\d+|^(?:OLS|FE|TWFE|HDFE|2SLS|IV|DID|CS-?DID|FM|Fama-?MacBeth|系数|coef)/i.test(cleanCell(h))).length;
        let hasStarCell = false, hasParenRow = false, hasMetaRow = false;
        for (let r = 0; r < tbl.rows.length; r++) {
          const lbl = cleanCell(tbl.rows[r].cells[0]);
          if (/^(?:Observations|Obs\.?|N|样本量|观测值|R2|R²|Adj\.?\s*R|Within\s*R|固定效应|Firm\s*FE|Year\s*FE)/i.test(lbl)) hasMetaRow = true;
          for (let c = 1; c < tbl.rows[r].cells.length; c++) {
            const pc = parseCoefStars(tbl.rows[r].cells[c]);
            if (pc && pc.stars > 0) hasStarCell = true;
            if (parseParenNum(tbl.rows[r].cells[c])) hasParenRow = true;
          }
        }
        return (hdrScore >= 2 && (hasStarCell || hasParenRow || hasMetaRow)) || (hasStarCell && (hasParenRow || hasMetaRow)) || (hasParenRow && hasMetaRow && hdrScore >= 1);
      };

      const regTables = tables.filter(isRegressionTable);

      // Build FactLedger empirical index for E2
      const validNs = new Set();
      const validR2s = [];
      const validCoefs = [];
      const validPrimaryByVar = new Map();
      const validFs = [];
      if (ledger && ledger.hasEmpiricalData?.()) {
        const pushCoef = (v, varName) => {
          if (!finite(v)) return;
          validCoefs.push(v, v * 100, (Math.exp(v) - 1) * 100);
          if (varName) {
            const k = String(varName).toLowerCase();
            if (!validPrimaryByVar.has(k)) validPrimaryByVar.set(k, []);
            validPrimaryByVar.get(k).push(v, v * 100, (Math.exp(v) - 1) * 100);
          }
        };
        for (const p of (ledger.panels || [])) if (finite(p.n)) validNs.add(Math.round(p.n));
        for (const d of (ledger.descriptives || [])) {
          if (finite(d.usedRows)) validNs.add(Math.round(d.usedRows));
          for (const v of (d.vars || [])) if (finite(v.n)) validNs.add(Math.round(v.n));
        }
        for (const m of (ledger.empiricalModels || [])) {
          if (finite(m.n)) validNs.add(Math.round(m.n));
          if (finite(m.nEffective)) validNs.add(Math.round(m.nEffective));
          if (finite(m.r2)) validR2s.push(m.r2, m.r2 * 100);
          if (finite(m.adjR2)) validR2s.push(m.adjR2, m.adjR2 * 100);
          if (finite(m.pseudoR2)) validR2s.push(m.pseudoR2, m.pseudoR2 * 100);
          if (finite(m.tau)) { pushCoef(m.tau, "tau"); pushCoef(m.tau, "rdd"); pushCoef(m.tau, m.x); }
          for (const mm of (m.models || [])) {
            if (finite(mm.n)) validNs.add(Math.round(mm.n));
            if (finite(mm.r2)) validR2s.push(mm.r2, mm.r2 * 100);
            if (finite(mm.adjR2)) validR2s.push(mm.adjR2, mm.adjR2 * 100);
            if (finite(mm.withinR2)) validR2s.push(mm.withinR2, mm.withinR2 * 100);
            if (finite(mm.pseudoR2)) validR2s.push(mm.pseudoR2, mm.pseudoR2 * 100);
            if (finite(mm.pseudoR1)) validR2s.push(mm.pseudoR1, mm.pseudoR1 * 100);
            const mainX = Array.isArray(m.x) ? m.x[0] : m.x;
            pushCoef(mm.coef, mainX);
            for (const tm of (mm.terms || [])) {
              pushCoef(tm.coef, tm.name);
              if (finite(tm.hazardRatio)) pushCoef(tm.hazardRatio, tm.name);
            }
            if (Array.isArray(mm.ame)) {
              for (const a of mm.ame) pushCoef(a?.ame ?? a?.coef ?? a?.effect, a?.name || a?.variable);
            } else if (mm.ame && typeof mm.ame === "object") {
              for (const [k, v] of Object.entries(mm.ame)) pushCoef(v, k);
            }
          }
          for (const tm of (m.terms || [])) pushCoef(tm.coef, tm.name);
          if (m.alpha) { pushCoef(m.alpha.perPeriod, "alpha"); pushCoef(m.alpha.annualizedSimplePct, "alpha"); }
          if (m.overallAtt) pushCoef(m.overallAtt.coef, m.x);
          if (m.stage2Term) pushCoef(m.stage2Term.coef, m.x);
          if (m.olsTerm) pushCoef(m.olsTerm.coef, m.x);
          if (typeof m.att === "number" && finite(m.att)) { pushCoef(m.att, "att"); pushCoef(m.att, "synth"); }
          else if (m.att && typeof m.att === "object") { pushCoef(m.att.coef, m.x); if (finite(m.att.n)) validNs.add(Math.round(m.att.n)); if (finite(m.att.r2)) validR2s.push(m.att.r2, m.att.r2 * 100); }
          if (m.groupA) { if (finite(m.groupA.n)) validNs.add(Math.round(m.groupA.n)); pushCoef(m.groupA.term?.coef, m.x); }
          if (m.groupB) { if (finite(m.groupB.n)) validNs.add(Math.round(m.groupB.n)); pushCoef(m.groupB.term?.coef, m.x); }
          for (const p of (m.periods || [])) pushCoef(p.coef, `rel_${p.relTime}`);
          if (m.caar && finite(m.caar.mean)) pushCoef(m.caar.mean, "caar");
          if (m.bhar && finite(m.bhar.mean)) pushCoef(m.bhar.mean, "bhar");
          if (m.longShort && finite(m.longShort.meanRet)) pushCoef(m.longShort.meanRet, "hml");
          if (finite(m.firstStageF)) validFs.push(m.firstStageF);
          if (finite(m.effectiveF)) validFs.push(m.effectiveF);
          if (finite(m.grs?.grsF)) validFs.push(m.grs.grsF);
          if (finite(m.preTrendSummary?.jointF)) validFs.push(m.preTrendSummary.jointF);
          if (finite(m.preTrendJoint?.f)) validFs.push(m.preTrendJoint.f);
        }
      }

      const precisionMatch = (val, rawNumStr, candidates) => {
        const decM = /\.(\d+)/.exec(String(rawNumStr || ""));
        const dec = decM ? decM[1].length : 0;
        const tol = 0.55 * Math.pow(10, -dec) + 1e-4;
        return candidates.some(c => Math.abs(val - c) <= tol);
      };

      // (E1) Star-vs-p/SE/t consistency + (E2) FactLedger anchoring + (E7) Three-Line Table Hygiene
      for (const tbl of regTables) {
        const noteWindow = `${tbl.contextBefore}\n${tbl.headers.join(" ")}\n${tbl.contextAfter}`;
        const noteClean = normSign(cleanCell(noteWindow));

        // Detect parenthetical convention (t-stat vs SE)
        const explicitlyT = /(?:括号内为|in\s+parentheses[^.\n]{0,24}|parentheses\s+(?:report|show|contain)[^.\n]{0,24})[^。\n]{0,28}(?:t\s*值|t-?stat|t\s+statistic)|\(t值\)|\(t-?stat\)/i.test(noteClean);
        const explicitlySE = /(?:括号内为|in\s+parentheses[^.\n]{0,24}|parentheses\s+(?:report|show|contain)[^.\n]{0,24})[^。\n]{0,28}(?:标准误|SE|std\.?\s*err|standard\s*err)|\(SE\)|\(标准误\)/i.test(noteClean);
        let anyNegParen = false;
        let tableHasAnyStars = false;
        for (const r of tbl.rows) {
          for (let c = 1; c < r.cells.length; c++) {
            const p = parseParenNum(r.cells[c]);
            if (p && p.val < 0) anyNegParen = true;
            const cs = parseCoefStars(r.cells[c]);
            if (cs && cs.stars > 0) tableHasAnyStars = true;
          }
        }
        const parenIsT = explicitlyT || (!explicitlySE && anyNegParen);

        // E1-a: Explicit p-value column alongside coef/stars column
        const pColIdx = tbl.headers.findIndex(h => /^(?:p|p值|p-?val(?:ue)?)$/i.test(cleanCell(h)));
        const coefColIdx = tbl.headers.findIndex(h => /^(?:系数|coef(?:ficient)?|β|beta|估计值|ATT|CAAR|Alpha)$/i.test(cleanCell(h)));
        if (pColIdx >= 1 && coefColIdx >= 1 && pColIdx !== coefColIdx) {
          for (const r of tbl.rows) {
            const cs = parseCoefStars(r.cells[coefColIdx]);
            const pCell = parsePureNumber(r.cells[pColIdx]);
            if (!cs || !pCell || pCell.isPct || pCell.val < 0 || pCell.val > 1) continue;
            const pv = pCell.val;
            if ((cs.stars === 3 && pv > 0.0105) || (cs.stars === 2 && (pv > 0.0505 || pv < 0.0095)) || (cs.stars === 1 && (pv > 0.1005 || pv < 0.0495)) || (cs.stars === 0 && tableHasAnyStars && pv < 0.095 && !/^(?:常数|截距|_?cons|intercept|constant)/i.test(cleanCell(r.cells[0])))) {
              addErr(
                "econometric_rigor",
                tbl.section,
                `[E1] 第 ${r.line} 行回归表星号与 p 值矛盾：「${cleanCell(r.cells[0])}」系数标为 ${r.cells[coefColIdx].trim()}，但同行的 p = ${pv}！`,
                `按 *** p<0.01、** p<0.05、* p<0.10 严格核对工具输出并用 write_file(mode:"patch") 修正星号或 p 值。`,
                { line: r.line, ruleSub: "E1", stars: cs.stars, pValue: pv }
              );
            }
          }
        }

        // E1-b: Two-row academic regression table (Row r = coef+stars, Row r+1 = (SE) or (t))
        for (let r = 0; r < tbl.rows.length - 1; r++) {
          const curLbl = cleanCell(tbl.rows[r].cells[0]);
          const nextLbl = cleanCell(tbl.rows[r + 1].cells[0]);
          // Next row in a 2-row table typically has empty first cell or "(SE)" / "(t)"
          if (nextLbl && !/^[(（]?(?:SE|t|标准误|t值)[)）]?$/i.test(nextLbl)) continue;
          const isConstRow = /^(?:常数|截距|_?cons|intercept|constant)/i.test(curLbl);
          for (let c = 1; c < tbl.headers.length; c++) {
            const cs = parseCoefStars(tbl.rows[r].cells[c]);
            const pn = parseParenNum(tbl.rows[r + 1].cells[c]);
            if (!cs || !pn) continue;
            const useT = pn.explicitT ? true : (pn.explicitSE ? false : parenIsT);
            const absT = useT ? Math.abs(pn.val) : (Math.abs(pn.val) > 1e-12 ? Math.abs(cs.val / pn.val) : null);
            if (absT == null || !finite(absT)) continue;
            // Theorem: for ALL df >= 1, Student-t critical values are strictly >= z (2.576, 1.960, 1.645).
            // So |t| < 2.52 with ***, |t| < 1.91 with **, or |t| < 1.60 with * is mathematically impossible!
            if ((cs.stars === 3 && absT < 2.52) || (cs.stars === 2 && absT < 1.91) || (cs.stars === 1 && absT < 1.60)) {
              addErr(
                "econometric_rigor",
                tbl.section,
                `[E1] 第 ${tbl.rows[r].line} 行回归表星号与${useT ? "t值" : "标准误"}矛盾：「${curLbl}」列 ${cleanCell(tbl.headers[c])} 印为 ${tbl.rows[r].cells[c].trim()} 配 ${tbl.rows[r + 1].cells[c].trim()}，推导 |t| = ${r2(absT)}，数学上不可能达到 ${"*".repeat(cs.stars)} 显著性！`,
                `从 FactLedger 实算结果核对精确系数、${useT ? "t值" : "标准误"}与星号，用 write_file(mode:"patch") 修正。`,
                { line: tbl.rows[r].line, ruleSub: "E1", stars: cs.stars, impliedAbsT: r2(absT) }
              );
            } else if (cs.stars === 0 && tableHasAnyStars && !isConstRow && absT > 3.20) {
              addErr(
                "econometric_rigor",
                tbl.section,
                `[E1] 第 ${tbl.rows[r].line} 行回归表疑似漏标显著性星号：「${curLbl}」列 ${cleanCell(tbl.headers[c])} 印为 ${tbl.rows[r].cells[c].trim()}（无星号），但配 ${tbl.rows[r + 1].cells[c].trim()} 推导 |t| = ${r2(absT)}（高度显著）！`,
                `核对精确 p 值并补齐对应星号或修正括号内数值。`,
                { line: tbl.rows[r].line, ruleSub: "E1", stars: 0, impliedAbsT: r2(absT) }
              );
            }
          }
        }

        // E2: FactLedger numeric anchoring for N, R², and core variable coefficients
        const NON_COEF_STAT_COL = /\b(?:SE|Std\.?\s*Err|t[-_\s]?stat|t|FM\s*t|NW\s*t|HAC\s*t|Shanken(?:\s*(?:SE|t|p))?|p[-_\s]?val(?:ue)?|p|CI|Ann(?:ualized)?|Sharpe|IR|Obs|N|R2|Adj|Within|F[-_\s]?stat|VIF|DW|Mean|SD|z[-_\s]?stat|z|Patell|BMP|Corrado|HR|Hazard\s*Ratio|C-?index|AUC|ROC-?AUC|OR|IRR)\b|标准误|t值|p值|置信区间|年化|%|夏普|样本|观测|R²|F值|均值|标准差|持股数|风险比|一致性指数/i;
        if (ledger && ledger.empiricalModels?.length > 0) {
          for (const row of tbl.rows) {
            const lbl = cleanCell(row.cells[0]);
            if (/^(?:Observations|Obs\.?|N|样本量|观测值)$/i.test(lbl) && validNs.size > 0) {
              for (let c = 1; c < row.cells.length; c++) {
                const p = parsePureNumber(row.cells[c]);
                if (!p || p.isPct || p.val < 5) continue;
                const nInt = Math.round(p.val);
                if (![...validNs].some(vn => Math.abs(vn - nInt) <= 1)) {
                  addErr(
                    "econometric_rigor",
                    tbl.section,
                    `[E2] 第 ${row.line} 行回归表样本量 N = ${nInt} 与 FactLedger 实算记录（${[...validNs].slice(0, 6).join(" / ")}）不匹配！`,
                    `将样本量 N 严格对齐至工具实算输出并用 write_file(mode:"patch") 修正。`,
                    { line: row.line, ruleSub: "E2", statedN: nInt, ledgerNs: [...validNs] }
                  );
                }
              }
            } else if (/^(?:R2|R²|Adj\.?\s*R[²2]|Adjusted\s*R[²2]|Within\s*R[²2]|Pseudo\s*R[²2¹1]|McFadden(?:'s)?\s*(?:Pseudo\s*)?R[²2]|调整后?\s*R[²2]|组内\s*R[²2]|伪\s*R[²2¹1]|平均\s*(?:Adj\.?\s*)?R[²2])$/i.test(lbl) && validR2s.length > 0) {
              for (let c = 1; c < row.cells.length; c++) {
                const p = parsePureNumber(row.cells[c]);
                if (!p) continue;
                if (!precisionMatch(p.val, p.raw.replace(/%$/, ""), validR2s)) {
                  addErr(
                    "econometric_rigor",
                    tbl.section,
                    `[E2] 第 ${row.line} 行回归表「${lbl}」= ${p.raw} 未命中 FactLedger 中任何实算 R² 值！`,
                    `核对工具输出的精确 R² / Adj. R² / Within R² 并用 write_file(mode:"patch") 修正。`,
                    { line: row.line, ruleSub: "E2", statedR2: p.val }
                  );
                }
              }
            } else if (lbl && validPrimaryByVar.has(lbl.toLowerCase())) {
              const varCandidates = validPrimaryByVar.get(lbl.toLowerCase());
              for (let c = 1; c < row.cells.length; c++) {
                const colHdr = cleanCell(tbl.headers[c] || "");
                if (colHdr && NON_COEF_STAT_COL.test(colHdr)) continue;
                const cs = parseCoefStars(row.cells[c]);
                if (!cs) continue;
                if (!precisionMatch(cs.val, cs.rawNum, varCandidates) && !precisionMatch(cs.val, cs.rawNum, validCoefs)) {
                  addErr(
                    "econometric_rigor",
                    tbl.section,
                    `[E2] 第 ${row.line} 行回归表核心变量「${lbl}」列 ${colHdr} 系数 ${cs.rawNum} 与 FactLedger 工具实算结果不符！`,
                    `按工具输出精确小数位对齐「${lbl}」的回归系数并用 write_file(mode:"patch") 修正。`,
                    { line: row.line, ruleSub: "E2", variable: lbl, statedCoef: cs.val }
                  );
                }
              }
            }
          }
        }

        // E7: Three-Line Regression Table Hygiene
        const hasNRow = tbl.rows.some(r => /^(?:Observations|Obs\.?|N|样本量|观测值|期数|事件数)/i.test(cleanCell(r.cells[0])));
        const hasR2Row = tbl.rows.some(r => /(?:R2|R²|Adj\.?\s*R|Within\s*R|Pseudo\s*R|拟合优度)/i.test(cleanCell(r.cells[0])));
        const isFactorOrEventTbl = /(?:CAAR|BHAR|事件窗|GRS|排序|组合|Long-?Short)/i.test(tbl.headers.join(" ") + tbl.contextBefore);
        if (!hasNRow) {
          addWarn(
            "econometric_rigor",
            tbl.section,
            `[E7] 第 ${tbl.startLine}–${tbl.endLine} 行回归表缺少 Observations / N（样本量）底行。`,
            `补充 Observations / 样本量 行以符合顶刊三线表规范。`,
            { line: tbl.endLine, ruleSub: "E7" }
          );
        }
        if (!hasR2Row && !isFactorOrEventTbl) {
          addWarn(
            "econometric_rigor",
            tbl.section,
            `[E7] 第 ${tbl.startLine}–${tbl.endLine} 行回归表缺少 R² / Adj. R² / Within R² 底行。`,
            `补充 R² 或 Adj. R² 行以符合顶刊三线表规范。`,
            { line: tbl.endLine, ruleSub: "E7" }
          );
        }
        if (tableHasAnyStars) {
          const hasStarLegend = /p\s*<\s*0\.0[15]|p\s*<\s*0\.1|\*{3}\s*[^,\n]{0,12}0\.01|显著性水平/i.test(tbl.contextAfter);
          const hasParenNote = /(?:标准误|SE|std\.?\s*err|t\s*值|t-?stat|t\s+statistic|聚类|cluster|HAC|稳健)/i.test(tbl.contextAfter + "\n" + tbl.headers.join(" "));
          if (!hasStarLegend) {
            addErr(
              "econometric_rigor",
              tbl.section,
              `[E7] 第 ${tbl.startLine}–${tbl.endLine} 行回归表使用了显著性星号，但表注缺失星号阈值说明（如 *** p<0.01, ** p<0.05, * p<0.1）。`,
              `在表格下方补充规范表注，明确星号显著性阈值、括号内口径（SE 或 t 值）与标准误聚类方式。`,
              { line: tbl.endLine, ruleSub: "E7" }
            );
          } else if (!hasParenNote && !explicitlyT && !explicitlySE) {
            addWarn(
              "econometric_rigor",
              tbl.section,
              `[E7] 第 ${tbl.startLine}–${tbl.endLine} 行回归表表注未声明括号内为标准误(SE)还是 t 值及聚类/稳健口径。`,
              `在表注中明确括号内指标口径（SE 或 t 值）与聚类层级/HAC滞后阶。`,
              { line: tbl.endLine, ruleSub: "E7" }
            );
          }
        }
      }

      // E1-c: Inline prose star-vs-p contradiction (e.g. "0.125*** (p = 0.083)")
      const inlineStarPRx = /([+-]?\d+(?:\.\d+)?)(\*{1,3})\s*[（(]\s*p\s*(?:=|≈)\s*(0?\.\d+)\s*[）)]/gi;
      let ism;
      const mdNoFence = lines.reduce((acc, ln) => {
        if (/^\s*```/.test(ln)) { acc.f = !acc.f; return acc; }
        if (!acc.f) acc.out.push(ln);
        return acc;
      }, { f: false, out: [] }).out.join("\n");
      while ((ism = inlineStarPRx.exec(normSign(mdNoFence))) !== null) {
        const stLen = ism[2].length, pv = Number(ism[3]);
        if (!finite(pv) || pv < 0 || pv > 1) continue;
        if ((stLen === 3 && pv > 0.0105) || (stLen === 2 && (pv > 0.0505 || pv < 0.0095)) || (stLen === 1 && (pv > 0.1005 || pv < 0.0495))) {
          addErr(
            "econometric_rigor",
            "正文统计报告",
            `[E1] 正文星号与 p 值自相矛盾：「${ism[0]}」（${"*".repeat(stLen)} 与 p = ${pv} 冲突）！`,
            `按 *** p<0.01、** p<0.05、* p<0.10 修正正文星号或 p 值。`,
            { ruleSub: "E1", quote: ism[0] }
          );
        }
      }

      // E7-LaTeX: Forbid vertical bars "|" and raw \hline in LaTeX tabulars
      const latexTabRx = /\\begin\{tabular\}\{([^}]+)\}([\s\S]*?)\\end\{tabular\}/g;
      let ltm;
      while ((ltm = latexTabRx.exec(md)) !== null) {
        if (ltm[1].includes("|")) {
          addErr(
            "econometric_rigor",
            "LaTeX 三线表",
            `[E7] LaTeX 表格列定义「${ltm[1]}」包含竖线 \`|\`，违背学术期刊三线表（booktabs）规范！`,
            `删除列定义中的所有竖线 \`|\`，改用 booktabs 宏包 \`\\toprule / \\midrule / \\bottomrule\`。`,
            { ruleSub: "E7" }
          );
        }
        if (/\\hline\b/.test(ltm[2]) && !/\\toprule\b/.test(ltm[2])) {
          addWarn(
            "econometric_rigor",
            "LaTeX 三线表",
            `[E7] LaTeX 表格使用了原始 \`\\hline\` 而非期刊标准 \`\\toprule / \\midrule / \\bottomrule\`。`,
            `改用 booktabs 命令（\`\\toprule\`、\`\\midrule\`、\`\\bottomrule\`）。`,
            { ruleSub: "E7" }
          );
        }
      }

      // (E3) Staggered-DID TWFE Trap Guard
      if (ledger) {
        const hasStaggered = (ledger.panels || []).some(p => p.cohortCount > 1) ||
          (ledger.empiricalModels || []).some(m => (m.cohorts != null && m.cohorts > 1) || m.staggeredCaveat);
        const ranModernDid = (ledger.empiricalModels || []).some(m => ["csdid", "sunab", "bacon"].includes(m.kind));
        const hasTwfeCaveat = /负权重|异质性处理效应|Goodman-?Bacon|Sun-?Abraham|CS-?DID|TWFE[^。；\n]{0,24}(?:偏误|权重|局限|污染)|交错[^。；\n]{0,24}(?:偏误|负权重)|污染对照组|forbidden\s*comparison|heterogeneous\s*treatment\s*effect/i.test(md);
        if (hasStaggered && !ranModernDid && !hasTwfeCaveat) {
          addErr(
            "econometric_rigor",
            "交错DID识别策略",
            `[E3] 面板存在多个处理进入批次（Staggered DID），但正文仅汇报静态 TWFE 估计而既未运行 csdid/sunab/bacon 异质性稳健估计量，也未披露 TWFE 负权重偏误警示！`,
            `调用 robustness(kind:"csdid"|"sunab"|"bacon") 补充现代交错DID稳健性对比并在正文说明 TWFE 权重局限。`,
            { ruleSub: "E3" }
          );
        }
      }

      // (E4) Failed Pre-Trend Overclaim & Observational OLS/FE Causal Overclaim Guard
      if (ledger && ledger.empiricalModels?.length > 0) {
        const failedPreTrend = ledger.empiricalModels.some(m =>
          (m.preTrendSummary && (m.preTrendSummary.significantAt5Pct > 0 || (m.preTrendSummary.jointP != null && m.preTrendSummary.jointP < 0.05))) ||
          (m.preTrendJoint && m.preTrendJoint.p != null && m.preTrendJoint.p < 0.05)
        );
        if (failedPreTrend) {
          const sentences = cleanCell(mdNoFence).split(/[。！？；\n]/);
          for (const sent of sentences) {
            if (/(?:完全|严格|顺利)?(?:通过|满足|符合|支持)平行趋势(?:检验|假设)|平行趋势(?:假设)?成立|parallel\s+trends?\s+(?:hold|pass|satisfied)/i.test(sent) &&
                !/未通过|未能通过|不满足|违背|存在事前差异|事前[^。]{0,12}显著|拒绝|部分显著|fail|violat|reject|不成立/i.test(sent)) {
              addErr(
                "econometric_rigor",
                "平行趋势检验",
                `[E4] FactLedger 事件研究事前检验存在 5% 显著系数或联合前趋检验 p < 0.05，但正文声称「${clip(sent.trim(), 70)}」！`,
                `如实披露事前显著期数与联合前趋 F/p 值，严禁宣称通过平行趋势检验，应审慎降级因果断言或讨论事前趋势偏误。`,
                { ruleSub: "E4", quote: clip(sent.trim(), 100) }
              );
              break;
            }
          }
        }

        const hasCausalDesign = ledger.empiricalModels.some(m => ["eventStudy", "csdid", "sunab", "bacon", "iv", "psm", "ebalance", "placebo", "rdd", "synth", "scm", "syntheticControl"].includes(m.kind)) ||
          /\bDID\b|双重差分|工具变量|2SLS|\bRDD\b|断点回归|合成控制|Synthetic\s*Control|\bSCM\b|随机对照|\bRCT\b|准自然实验/i.test(promptText + "\n" + md);
        if (!hasCausalDesign && ledger.empiricalModels.every(m => m.tool === "estimate" || m.tool === "compare")) {
          const sentences = cleanCell(mdNoFence).split(/[。！？；\n]/);
          for (const sent of sentences) {
            if (/(?:充分|确凿|严格)?证明了[^。；\n]{0,20}因果(?:效应|关系)|确证了?因果|proves?\s+(?:a\s+)?causal|establishes?\s+causality/i.test(sent) &&
                !/相关|关联|并非严格因果|需谨慎|无法直接认定因果|在.*假设下|cannot\s+prove/i.test(sent)) {
              addErr(
                "econometric_rigor",
                "因果推断表述",
                `[E4] 本轮仅运行了观测性 OLS/FE 回归（未做 DID/IV/RDD/匹配识别），但正文做出无条件因果断言「${clip(sent.trim(), 70)}」！`,
                `将表述修正为「显著的稳健条件关联」，并说明潜在内生性/遗漏变量局限。`,
                { ruleSub: "E4", quote: clip(sent.trim(), 100) }
              );
              break;
            }
          }
        }
      }

      // (E5) Weak-IV & Missing Anderson-Rubin CI Guard
      const ivRuns = (ledger?.empiricalModels || []).filter(m => m.kind === "iv");
      for (const ivm of ivRuns) {
        const isWeakStrict = (ivm.firstStageF != null && ivm.firstStageF < 10) || (ivm.effectiveF != null && ivm.effectiveF < 16.38);
        const needsArCi = (ivm.effectiveF != null && ivm.effectiveF < 23.11) || (ivm.firstStageF != null && ivm.firstStageF < 16.38);
        if (isWeakStrict) {
          const sentences = cleanCell(mdNoFence).split(/[。！？；\n]/);
          for (const sent of sentences) {
            if (/不存在弱工具变量|通过(?:了)?弱工具变量检验|属于强工具变量|强工具变量假设成立|strong\s+instrument/i.test(sent) &&
                !/未通过|(?<!不)存在弱工具|并非强工具|不满足|weak|不足/i.test(sent)) {
              addErr(
                "econometric_rigor",
                "工具变量检验",
                `[E5] 工具变量实算偏弱（First-Stage F=${ivm.firstStageF ?? "-"}，Effective F=${ivm.effectiveF ?? "-"}），但正文声称「${clip(sent.trim(), 70)}」！`,
                `如实报告弱工具变量风险（对比 Stock-Yogo 16.38 与 Olea-Pflueger 23.11），改以 Anderson-Rubin 95% 置信区间为主推断。`,
                { ruleSub: "E5" }
              );
              break;
            }
          }
        }
        if (needsArCi && !/Anderson-?Rubin|\bAR\s*(?:置信区间|置信集|检验|CI)/i.test(md)) {
          addErr(
            "econometric_rigor",
            "工具变量检验",
            `[E5] 工具变量有效 F 低于 23.11（First-Stage F=${ivm.firstStageF ?? "-"}，Effective F=${ivm.effectiveF ?? "-"}），但正文未报告 Anderson-Rubin（AR）弱工具变量稳健置信区间！`,
            `从 robustness(kind:"iv") 输出补充 Anderson-Rubin 95% 置信集并据此谨慎解释 2SLS 显著性。`,
            { ruleSub: "E5" }
          );
        }
      }
      // Standalone prose weak-IV contradiction even without ledger
      if (!ivRuns.length) {
        const proseWeakM = /(?:一阶段|第一阶段|First-?Stage|Effective)\s*F\s*(?:统计量|值)?\s*[=为：:]\s*(\d+(?:\.\d+)?)/i.exec(cleanCell(mdNoFence));
        if (proseWeakM && Number(proseWeakM[1]) < 10) {
          const sentences = cleanCell(mdNoFence).split(/[。！？；\n]/);
          for (const sent of sentences) {
            if (/不存在弱工具变量|通过(?:了)?弱工具变量检验|属于强工具变量|strong\s+instrument/i.test(sent) && !/未通过|(?<!不)存在弱工具|并非|不满足|weak/i.test(sent)) {
              addErr(
                "econometric_rigor",
                "工具变量检验",
                `[E5] 正文报告第一阶段 F = ${proseWeakM[1]} (< 10)，却同时宣称「${clip(sent.trim(), 60)}」！`,
                `明确披露弱工具变量问题并补充 Anderson-Rubin 置信区间。`,
                { ruleSub: "E5" }
              );
              break;
            }
          }
        }
      }

      // (E6) Log-point vs Exact 100*(exp(β)-1)% Conversion Check
      const logLineRx = /(?:对数|ln\s*\([^)]+\)|log\s*\([^)]+\))/i;
      const coefPctRx = /(?:系数|β|beta)[^。；\n]{0,18}?([+-]?0?\.\d+)[^。；\n]{0,48}?(?:提高|增加|上升|增长|下降|降低|减少|变动|提升)[^。；\n]{0,12}?(\d+(?:\.\d+)?)%/i;
      for (let i = 0; i < lines.length; i++) {
        const cln = normSign(cleanCell(lines[i]));
        if (!logLineRx.test(cln)) continue;
        if (/对数点|log\s*points?|e\^|exp\s*\(/i.test(cln)) continue;
        const cm = coefPctRx.exec(cln);
        if (!cm) continue;
        const beta = Number(cm[1]), statedPct = Number(cm[2]);
        if (!finite(beta) || !finite(statedPct) || Math.abs(beta) < 0.15 || Math.abs(beta) > 2.5) continue;
        const linearPct = Math.abs(beta) * 100;
        const exactPos = Math.abs(Math.exp(beta) - 1) * 100;
        const exactNeg = Math.abs(Math.exp(-Math.abs(beta)) - 1) * 100;
        const closestExact = Math.abs(statedPct - exactPos) <= Math.abs(statedPct - exactNeg) ? exactPos : exactNeg;
        const exactDisplay = beta < 0 ? exactNeg : exactPos;
        if (Math.abs(statedPct - linearPct) < 1.0 && Math.abs(statedPct - closestExact) > 1.2) {
          const gapPp = Math.abs(statedPct - exactDisplay);
          const msg = `[E6] 第 ${i + 1} 行对数规格大系数换算偏差：ln(Y) 系数 β = ${beta} 直接解读为 ${statedPct}%，但精确百分比变化 100×(e^β−1) = ${r2(exactDisplay)}%（误差 ${r2(gapPp)} 个百分点）！`;
          const fix = `改写为精确换算 ${r2(exactDisplay)}%（或明确表述为「${r2(linearPct)} 个对数点，约合 ${r2(exactDisplay)}%」）。`;
          if (gapPp > 3.0) addErr("econometric_rigor", "经济显著性解读", msg, fix, { line: i + 1, ruleSub: "E6", beta, statedPct, exactPct: r2(exactDisplay) });
          else addWarn("econometric_rigor", "经济显著性解读", msg, fix, { line: i + 1, ruleSub: "E6", beta, statedPct, exactPct: r2(exactDisplay) });
        }
      }

      // (E8) Unverified / Fabricated DOI & Impossible Future Citation Year Guard
      const allowedDois = new Set();
      if (ledger) {
        for (const d of (ledger.verifiedDois || [])) allowedDois.add(d.toLowerCase());
        for (const p of (ledger.verifiedPapers || [])) if (p.doi) allowedDois.add(normalizeDoi(p.doi));
      }
      for (const src of [promptText, ...attachedTexts]) {
        for (const d of extractDoisFromText(src)) allowedDois.add(d);
      }
      const docDois = [...new Set(extractDoisFromText(md))];
      for (const doi of docDois) {
        if (/^10\.(?:0000|1234|xxxx)\//i.test(doi)) continue;
        if (!allowedDois.has(doi)) {
          addErr(
            "econometric_rigor",
            "文献引用与DOI核查",
            `[E8] 检测到未经工具核实的 DOI「${doi}」（UNVERIFIED_DOI）：该 DOI 未出现在本轮 papers / web_search / fetch_url 返回结果或用户附件中，疑似编造文献标识！`,
            `调用 papers({query:"..."}) 核验真实 DOI 与书目信息，或用 write_file(mode:"patch") 移除未经核实的 DOI。`,
            { ruleSub: "E8", unverifiedDoi: doi }
          );
        }
      }
      const maxValidCiteYear = new Date().getFullYear() + 1;
      const futureCiteRx = /\(([A-Z][a-zA-Z\-']+(?:\s+(?:and|&)\s+[A-Z][a-zA-Z\-']+|\s+et\s+al\.?)?),\s*(20[3-9]\d)\)/g;
      let fcm;
      while ((fcm = futureCiteRx.exec(mdNoFence)) !== null) {
        const yr = Number(fcm[2]);
        if (yr > maxValidCiteYear && yr < 2100) {
          addErr(
            "econometric_rigor",
            "文献引用与DOI核查",
            `[E8] 文献引用年份异常：「${fcm[0]}」的出版年份 ${yr} 晚于当前年份（>${maxValidCiteYear}）！`,
            `用 papers 工具核验准确发表年份并用 write_file(mode:"patch") 修正。`,
            { ruleSub: "E8", quote: fcm[0] }
          );
        }
      }

      // (E9) Randomization Inference Honesty (convP < 0.05 but riPValue >= 0.10)
      const divergedRi = (ledger?.empiricalModels || []).find(m => m.kind === "ri" && (m.divergenceFlag === true || (finite(m.convP) && m.convP < 0.05 && finite(m.riPValue) && m.riPValue >= 0.10)));
      if (divergedRi) {
        const sentsRi = mdNoFence.split(/[。！？；\r\n]+/).map(s => normSign(cleanCell(s))).filter(Boolean);
        for (const sent of sentsRi) {
          const claimsSig = /(?:通过(?:了)?(?:Fisher\s*)?(?:置换|排列|随机化)检验|随机化推断(?:依然|仍然|高度)?显著|置换检验(?:依然|仍然|高度)?显著|稳健显著\s*[（(]?\s*p\s*<\s*0\.05|passes?\s+(?:fisher\s+)?(?:permutation|randomization)\s+(?:test|inference)|significant\s+under\s+randomization\s+inference)/i.test(sent);
          const disclosesDiv = /未通过|不显著|不再显著|失去显著|失效|分歧|不可宣称|不能宣称|不能声称|不应声称|并非显著|并未通过|警告|警示|风险|过度拒绝|p\s*(?:=|≥|>=|>)\s*0\.[1-9]|fail|insignificant|not\s+significant|diverg|cannot\s+claim|warning/i.test(sent);
          if (claimsSig && !disclosesDiv) {
            addErr(
              "econometric_rigor",
              "随机化推断检验",
              `[E9] FactLedger 随机化推断与常规推断存在显著性分歧（convP = ${r4(divergedRi.convP)} < 0.05，但 riPValue = ${r4(divergedRi.riPValue)} ≥ 0.10），但正文声称「${clip(sent.trim(), 70)}」！`,
              `如实披露随机化置换 p = ${r4(divergedRi.riPValue)}（≥ 0.10，不显著）并说明常规标准误过度拒绝风险，严禁宣称通过置换检验。`,
              { ruleSub: "E9", convP: divergedRi.convP, riPValue: divergedRi.riPValue, expected: `riPValue=${r4(divergedRi.riPValue)}` }
            );
            break;
          }
        }
      }

      // (E10) Chap 5 Hausman FE-vs-RE & Chap 9 Tobit Marginal-Effect Discipline
      const sentsE10 = mdNoFence.split(/[。！？；\r\n]+/).map(s => normSign(cleanCell(s))).filter(Boolean);
      const hausmanFe = (ledger?.empiricalModels || []).find(m =>
        m.kind === "hausman" &&
        ((finite(m.p) && m.p < 0.05) || (m.p == null && finite(m.mundlakP) && m.mundlakP < 0.05)) &&
        m.recommendation !== "RE"
      );
      if (hausmanFe) {
        const hp = finite(hausmanFe.p) ? r4(hausmanFe.p) : r4(hausmanFe.mundlakP);
        for (const sent of sentsE10) {
          const recommendsRe = /(?:应|应该|应当|建议|推荐|优先(?:采用|使用|选择)|最终(?:采用|选用|选择)|支持(?:采用|选用))[^。；\n]{0,16}(?:随机效应(?:\s*\(?RE\)?)?|\bRE\b\s*模型)|Hausman[^。；\n]{0,20}(?:支持|推荐|表明应采用)(?:随机效应|\bRE\b)|should\s+(?:adopt|use|prefer|choose)\s+(?:the\s+)?random\s+effects/i.test(sent);
          const rejectsRe = /不(?:应|能|宜|适用|推荐|采用|支持|选择)|拒绝(?:了)?(?:随机效应|\bRE\b)|放弃(?:随机效应|\bRE\b)|改用(?:固定效应|\bFE\b)|选择(?:固定效应|\bFE\b)|应采用(?:固定效应|\bFE\b)|而非(?:随机效应|\bRE\b)|不一致|有偏|reject(?:s|ed)?\s+(?:random\s+effects|\bRE\b)|inconsistent|cannot\s+use\s+(?:random\s+effects|\bRE\b)/i.test(sent);
          if (recommendsRe && !rejectsRe) {
            addErr(
              "econometric_rigor",
              "面板模型选择检验",
              `[E10] FactLedger Hausman 检验拒绝随机效应原假设（p = ${hp} < 0.05，recommendation = FE），但正文仍推荐随机效应「${clip(sent.trim(), 70)}」！`,
              `按 Hausman 检验结果（p = ${hp} < 0.05）拒绝随机效应 RE，改用固定效应 FE（或聚类稳健 Mundlak CRE）并修正结论。`,
              { ruleSub: "E10", hausmanP: hp, expected: "FE" }
            );
            break;
          }
        }
      }
      const tobitLowScale = (ledger?.empiricalModels || []).find(m => m.kind === "tobit" && finite(m.scaleFactor) && m.scaleFactor < 0.90);
      if (tobitLowScale) {
        for (const sent of sentsE10) {
          const equatesRawBeta = /(?:Tobit|托比特)[^。；\n]{0,30}(?:原始)?系数\s*[βb]?\s*(?:直接|即|就)?(?:等于|等同于|就是|即为|直接代表)[^。；\n]{0,24}(?:无条件|观测|实际)?边际效应|∂E\s*\[\s*y\s*\|\s*[xX]\s*\]\s*\/\s*∂x\s*[=＝]\s*[βb](?!\s*[*×·]?\s*[Φ\u03a6])|条件(?:下)?\s*y\s*>\s*0[^。；\n]{0,16}(?:边际效应|斜率)[^。；\n]{0,12}(?:直接)?(?:等于|就是|即)\s*[βb](?!\s*[*×·])|raw\s+tobit\s+(?:beta|coef(?:ficient)?)\s+(?:equals|is\s+the)\s+(?:unconditional\s+)?marginal\s+effect/i.test(sent);
          const hasTobitCaveat = /不(?:等于|等同|能直接|可直接|应直接)|并非|不同于|严格小于|小于|陷阱|错误|误区|需乘以|须乘以|而非|not\s+equal|cannot\s+equate|strictly\s+smaller/i.test(sent);
          if (equatesRawBeta && !hasTobitCaveat) {
            addWarn(
              "econometric_rigor",
              "Tobit 边际效应口径",
              `[E10] FactLedger Tobit 缩放因子 Φ(z) = ${r4(tobitLowScale.scaleFactor)} < 0.90，但正文疑似将原始潜变量系数 β 直接等同于无条件/观测边际效应「${clip(sent.trim(), 70)}」！`,
              `区分 Tobit 三种边际效应：潜变量 β、无条件观测 Φ(z)·β 及正值条件 [1−λ(z)(z+λ(z))]·β，避免直接把 β 当作观测边际效应。`,
              { ruleSub: "E10", scaleFactor: tobitLowScale.scaleFactor }
            );
            break;
          }
        }
      }

      // (E11) Chap 11 PCA Suitability & Chap 13 Over-Differencing Guard
      const badPca = (ledger?.empiricalModels || []).find(m =>
        m.kind === "pca" && ((finite(m.kmo) && m.kmo < 0.50) || (finite(m.bartlettP) && m.bartlettP >= 0.05))
      );
      if (badPca) {
        for (const sent of sentsE10) {
          const claimsSuitable = /(?:非常|很|高度|充分)?适合(?:做|进行|开展)?\s*(?:主成分(?:分析|降维|提取)?|\bPCA\b)|KMO\s*(?:与|和|及)\s*Bartlett[^。；\n]{0,16}(?:均|全部|均已)?通过|通过(?:了)?\s*(?:(?:KMO|Bartlett|球形)(?:与|和|及)?(?:Bartlett|KMO|球形)?(?:适合性|适用性|适宜性)?检验|(?:适合性|适用性|适宜性)检验)|(?:highly\s+|well\s+)?suitable\s+for\s+PCA|passes?\s+(?:both\s+)?KMO\s+and\s+Bartlett/i.test(sent);
          const disclosesBadPca = /不适合|不适宜|不宜|未通过|未能通过|无法通过|不可接受|失败|拒绝|不推荐|低于\s*0\.5|unsuitable|unacceptable|fails?\s+(?:KMO|Bartlett)|not\s+suitable/i.test(sent);
          if (claimsSuitable && !disclosesBadPca) {
            addErr(
              "econometric_rigor",
              "PCA 适合性检验",
              `[E11] FactLedger PCA 前置检验未通过（KMO = ${badPca.kmo != null ? r4(badPca.kmo) : "-"}，Bartlett p = ${badPca.bartlettP != null ? r4(badPca.bartlettP) : "-"}），但正文声称「${clip(sent.trim(), 70)}」！`,
              `如实披露 KMO < 0.50 或 Bartlett p ≥ 0.05 不满足主成分分析适合性条件，严禁宣称非常适合 PCA 或双检验均通过。`,
              { ruleSub: "E11", kmo: badPca.kmo, bartlettP: badPca.bartlettP }
            );
            break;
          }
        }
      }
      const overDiffArima = (ledger?.empiricalModels || []).find(m => m.kind === "arima" && m.overDifferenced === true);
      if (overDiffArima) {
        for (const sent of sentsE10) {
          const deniesOverDiff = /(?:不存在|没有|未出现|无)过度差分|差分阶数(?:完全)?恰当|no\s+over-?differencing/i.test(sent);
          const admitsOverDiff = /(?<!不)存在过度差分|可能过度差分|警惕过度差分|MA\s*单位根|over-?differenced/i.test(sent);
          if (deniesOverDiff && !admitsOverDiff) {
            addErr(
              "econometric_rigor",
              "ARIMA 过度差分诊断",
              `[E11] FactLedger ARIMA 检测到过度差分警示（overDifferenced=true，ρ_1=${overDiffArima.rho1 != null ? r4(overDiffArima.rho1) : "≈-0.5"}），但正文宣称「${clip(sent.trim(), 70)}」！`,
              `如实披露过度差分迹象（一阶滞后自相关接近 -0.5 与不可逆 MA 单位根风险），降低差分阶数 d 重新拟合。`,
              { ruleSub: "E11", rho1: overDiffArima.rho1 }
            );
            break;
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 13: Advanced Model & Valuation Invariants (A1–A4)
    //   A1: VAR Stability Guard (unstable companion root >= 1 vs stability claim / unwarned long-run IRF)
    //   A2: Cox Proportional Hazards HR === exp(β) Consistency (inline prose & tables)
    //   A3: Football Field / Valuation Range Ordering (Low <= Mid <= High)
    //   A4: Quantile Regression Crossing Warning Guard
    // -----------------------------------------------------------------------
    if (engineActive("advanced_model_invariants")) {
      checksRun.push("advanced_model_invariants");

      const mdNoFence13 = lines.reduce((acc, ln) => {
        if (/^\s*```/.test(ln)) { acc.f = !acc.f; return acc; }
        if (!acc.f) acc.out.push(ln);
        return acc;
      }, { f: false, out: [] }).out.join("\n");

      // (A1) VAR Stability Guard
      const varRecords = [];
      for (const m of (ledger?.empiricalModels || [])) {
        if (m.kind === "var") varRecords.push(m);
        else if (m.varAnalysis && typeof m.varAnalysis === "object") varRecords.push(m.varAnalysis);
      }
      const unstableVar = varRecords.find(v => v.isStable === false || (finite(v.maxEigenModulus) && v.maxEigenModulus >= 1));
      if (unstableVar) {
        const eigTxt = finite(unstableVar.maxEigenModulus) ? r4(unstableVar.maxEigenModulus) : "≥1";
        const cleanDoc13 = normSign(cleanCell(mdNoFence13));
        const hasStabilityWarning = /非平稳|不平稳|不稳定|不满足稳定|不满足平稳|不在单位圆内|位于单位圆外|落在单位圆外|单位根|特征根[^\n。；]{0,16}(?:≥|>=|>|大于|超过)\s*1|发散|爆炸|unstable|non-?stationary|unit\s*root|outside\s+(?:the\s+)?unit\s+circle|explosive|慎用|谨慎解读/i.test(cleanDoc13);
        const sentences13 = mdNoFence13.split(/[。！？；\r\n]+/).map(s => normSign(cleanCell(s))).filter(Boolean);
        let flaggedA1 = false;
        for (const sent of sentences13) {
          if (/(?:VAR|向量自回归|伴随矩阵|系统|模型)[^。；\n]{0,36}(?:满足平稳性|通过平稳性|满足稳定性|通过稳定性|平稳系统|系统平稳|系统稳定|(?:特征根|根)(?:模)?[^。；\n]{0,12}(?:均)?(?:小于|<)\s*1|(?:特征根|根)[^。；\n]{0,12}(?:均)?(?:位于|落在|在)单位圆内|is\s+stable|satisfies\s+stability|(?:roots|eigenvalues)[^.;\n]{0,18}(?:inside|within)\s+(?:the\s+)?unit\s+circle|all\s+(?:roots|eigenvalues)\s+(?:are\s+)?(?:inside|less\s+than|<)\s*1)/i.test(sent) &&
              !/不平稳|非平稳|不稳定|不满足稳定|不满足平稳|不在单位圆内|位于单位圆外|落在单位圆外|未通过|违背|发散|单位根|特征根[^\n。]{0,12}(?:≥|>=|>|大于|超过)\s*1|unstable|non-?stationary|not\s+stable|outside\s+(?:the\s+)?unit\s+circle/i.test(sent)) {
            addErr(
              "advanced_model_invariants",
              "VAR 稳定性核验",
              `[A1] FactLedger 实算 VAR 系统非平稳（isStable=false，最大特征根模 maxEigenModulus=${eigTxt} ≥ 1），但正文声称「${clip(sent.trim(), 70)}」！`,
              `如实披露伴随矩阵最大特征根模 ${eigTxt} ≥ 1（存在单位根/非平稳性），建议对序列一阶差分或改做 VECM/协整检验后再解读脉冲响应。`,
              { ruleSub: "A1", maxEigenModulus: unstableVar.maxEigenModulus }
            );
            flaggedA1 = true;
            break;
          }
        }
        if (!flaggedA1 && !hasStabilityWarning && /(?:脉冲响应|\bIRF\b|方差分解|\bFEVD\b)[^。；\n]{0,44}(?:收敛|趋于零|长期|衰减|归零|持续\s*\d+\s*期|长期均衡|converge|long-?run|decay)/i.test(cleanDoc13)) {
          addErr(
            "advanced_model_invariants",
            "VAR 稳定性核验",
            `[A1] FactLedger 实算 VAR 系统非平稳（maxEigenModulus=${eigTxt} ≥ 1），但正文直接解读长期脉冲响应/方差分解而未披露单位根非平稳警示！`,
            `补充说明 VAR 最大特征根模 ${eigTxt} ≥ 1 导致长期 IRF 发散/不可靠的风险，并建议差分或协整建模。`,
            { ruleSub: "A1", maxEigenModulus: unstableVar.maxEigenModulus }
          );
        }
      }

      // (A2) Cox Proportional Hazards HR === exp(β) Consistency (prose + tables)
      const parseCoefVal = raw => {
        const s0 = normSign(cleanCell(raw)).replace(/\*+$/, "").trim();
        const m = /^([+-]?\d+(?:\.\d+)?)$/.exec(s0);
        if (!m) return null;
        const v = Number(m[1]);
        return finite(v) ? v : null;
      };
      // A2-a: Inline prose checks
      let inFenceA2 = false, curSecA2 = "文档顶部";
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        if (/^\s*```/.test(ln)) { inFenceA2 = !inFenceA2; continue; }
        if (inFenceA2) continue;
        const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
        if (hm) curSecA2 = hm[1].trim();
        const cln = normSign(cleanCell(ln));
        if (!/(?:\bHR\b|Hazard\s*Ratio|风险比)/i.test(cln)) continue;
        const pairs = [];
        const rx1 = /(?:(?:对数风险)?系数|log[- ]?HR|β|beta)\s*[=为：:]\s*([+-]?\d+(?:\.\d+)?)\*{0,3}[^。；\n]{0,36}?(?:\bHR\b|Hazard\s*Ratio|风险比)\s*[=为：:]\s*(\d+(?:\.\d+)?)/gi;
        const rx2 = /(?:\bHR\b|Hazard\s*Ratio|风险比)\s*[=为：:]\s*(\d+(?:\.\d+)?)[^。；\n]{0,36}?(?:(?:对数风险)?系数|log[- ]?HR|β|beta)\s*[=为：:]\s*([+-]?\d+(?:\.\d+)?)/gi;
        let m;
        while ((m = rx1.exec(cln)) !== null) pairs.push({ beta: Number(m[1]), hr: Number(m[2]) });
        while ((m = rx2.exec(cln)) !== null) pairs.push({ beta: Number(m[2]), hr: Number(m[1]) });
        for (const pr of pairs) {
          if (!finite(pr.beta) || !finite(pr.hr) || Math.abs(pr.beta) > 10 || pr.hr <= 0) continue;
          const expBeta = Math.exp(pr.beta);
          if (Math.abs(pr.hr - expBeta) / expBeta > 0.05) {
            addErr(
              "advanced_model_invariants",
              curSecA2,
              `[A2] 第 ${i + 1} 行 Cox 风险比数学不一致：对数风险系数 β = ${pr.beta} 对应 exp(β) = ${r4(expBeta)}，但正文写为 HR = ${pr.hr}（相对偏差 ${r2((Math.abs(pr.hr - expBeta) / expBeta) * 100)}% > 5%）！`,
              `按 HR = exp(β) = ${r4(expBeta)} 核对 estimate(model:"cox") 输出并用 write_file(mode:"patch") 修正。`,
              { line: i + 1, ruleSub: "A2", beta: pr.beta, statedHr: pr.hr, expectedHr: r4(expBeta) }
            );
          }
        }
      }
      // A2-b: Cox regression table checks (columns with both β/Coef and HR/Hazard Ratio)
      for (const tbl of tables) {
        if (tbl.headers.length < 3 || tbl.rows.length < 1) continue;
        const hrCol = tbl.headers.findIndex(h => {
          const ch = cleanCell(h);
          return /^(?:HR|Hazard\s*Ratio|风险比|Exp\s*\(\s*[βb]\s*\))$/i.test(ch) || (/(?:Hazard\s*Ratio|风险比|\bHR\b)/i.test(ch) && !/log|ln|对数|CI|置信/i.test(ch));
        });
        if (hrCol < 1) continue;
        const betaCol = tbl.headers.findIndex((h, idx) => {
          if (idx === 0 || idx === hrCol) return false;
          const ch = cleanCell(h);
          return /^(?:β|beta|系数|log[- ]?HR|coef(?:ficient)?)$/i.test(ch) || (/(?:系数|coef|log[- ]?HR|β|beta)/i.test(ch) && !/SE|标准误|t值|z值|p值|CI/i.test(ch));
        });
        if (betaCol < 1) continue;
        for (const r of tbl.rows) {
          const rowLbl = cleanCell(r.cells[0]);
          if (/^(?:Observations|Obs\.?|N|样本量|事件数|Events|C-?index|Log|AIC|BIC|Wald|LR|一致性)/i.test(rowLbl)) continue;
          const bVal = parseCoefVal(r.cells[betaCol]);
          const hVal = parseCoefVal(r.cells[hrCol]);
          if (bVal == null || hVal == null || Math.abs(bVal) > 10 || hVal <= 0) continue;
          const expB = Math.exp(bVal);
          if (Math.abs(hVal - expB) / expB > 0.05) {
            addErr(
              "advanced_model_invariants",
              tbl.section,
              `[A2] 第 ${r.line} 行 Cox 生存表「${rowLbl}」β = ${bVal} 与 HR = ${hVal} 违背 HR = exp(β)（理论值 ${r4(expB)}）！`,
              `将「${rowLbl}」的 HR 修正为 ${r4(expB)}（或核对 β 系数），保持 HR = exp(β) 严格一致。`,
              { line: r.line, ruleSub: "A2", variable: rowLbl, beta: bVal, statedHr: hVal, expectedHr: r4(expB) }
            );
          }
        }
      }

      // (A3) Football Field / Valuation Range Ordering (Low <= Mid <= High)
      for (const tbl of tables) {
        if (tbl.headers.length < 3 || tbl.rows.length < 1) continue;
        const lowCol = tbl.headers.findIndex((h, idx) => {
          if (idx === 0) return false;
          const ch = cleanCell(h);
          return /(?:^|[\s（(])(?:低值|下限|最低|估值下限|低位|Low|Min)(?:$|[\s）)（(元美元港元倍x%\/])/i.test(ch) && !/高|上|中|High|Max|Mid|差|宽|Spread/i.test(ch);
        });
        const highCol = tbl.headers.findIndex((h, idx) => {
          if (idx === 0 || idx === lowCol) return false;
          const ch = cleanCell(h);
          return /(?:^|[\s（(])(?:高值|上限|最高|估值上限|高位|High|Max)(?:$|[\s）)（(元美元港元倍x%\/])/i.test(ch) && !/低|下|中|Low|Min|Mid|差|宽|Spread/i.test(ch);
        });
        if (lowCol < 1 || highCol < 1) continue;
        const midCol = tbl.headers.findIndex((h, idx) => {
          if (idx === 0 || idx === lowCol || idx === highCol) return false;
          const ch = cleanCell(h);
          return /(?:^|[\s（(])(?:中值|中位数|中枢|基准|Mid(?:point)?|Median)(?:$|[\s）)（(元美元港元倍x%\/])/i.test(ch) && !/低|高|下|上|Low|High/i.test(ch);
        });
        const tblCtx = `${tbl.section} ${tbl.subSection} ${tbl.contextBefore} ${tbl.headers.join(" ")}`;
        const isValuationOrRangeTable = /足球场|Football\s*Field|估值|Valuation|目标价|区间|每股|价值|方法|Range|Low.*High|低值.*高值/i.test(tblCtx);
        if (!isValuationOrRangeTable) continue;
        for (const r of tbl.rows) {
          const lo = parsePureNumber(r.cells[lowCol]);
          const hi = parsePureNumber(r.cells[highCol]);
          if (!lo || !hi || lo.isPct !== hi.isPct) continue;
          const rowLbl = cleanCell(r.cells[0]) || `第 ${r.line} 行`;
          if (lo.val > hi.val + 1e-6) {
            addErr(
              "advanced_model_invariants",
              tbl.section,
              `[A3] 第 ${r.line} 行估值区间表「${rowLbl}」区间倒挂：低值(${lo.raw}) > 高值(${hi.raw})！`,
              `核对 finance({kind:"footballField"}) 输出并修正「${rowLbl}」使 Low ≤ Mid ≤ High。`,
              { line: r.line, ruleSub: "A3", method: rowLbl, low: lo.val, high: hi.val }
            );
            continue;
          }
          if (midCol >= 1) {
            const mid = parsePureNumber(r.cells[midCol]);
            if (mid && mid.isPct === lo.isPct && (mid.val < lo.val - 1e-6 || mid.val > hi.val + 1e-6)) {
              addErr(
                "advanced_model_invariants",
                tbl.section,
                `[A3] 第 ${r.line} 行估值区间表「${rowLbl}」中值越界：Low=${lo.raw}、Mid=${mid.raw}、High=${hi.raw}，违背 Low ≤ Mid ≤ High！`,
                `将「${rowLbl}」中值修正为区间 [${lo.raw}, ${hi.raw}] 内（如中点 ${r2((lo.val + hi.val) / 2)}）。`,
                { line: r.line, ruleSub: "A3", method: rowLbl, low: lo.val, mid: mid.val, high: hi.val }
              );
            }
          }
        }
      }

      // (A4) Quantile Regression Crossing Warning Guard
      const crossedQuantile = (ledger?.empiricalModels || []).find(m => m.kind === "quantile" && m.crossingWarning === true);
      if (crossedQuantile) {
        const cleanDoc13 = cleanCell(mdNoFence13);
        if (!/分位数交叉|分位交叉|交叉现象|交叉风险|交叉警示|quantile\s+cross|crossing|分位倒挂|分位逆转/i.test(cleanDoc13)) {
          addWarn(
            "advanced_model_invariants",
            "分位数回归稳健性",
            `[A4] FactLedger 分位数回归检测到预测分位数交叉警示（crossingWarning=true），但正文未提及分位数交叉现象或稳健性说明。`,
            `补充提示样本内存在分位数交叉风险（可采用 Chernozhukov 重排法或审慎解读极端分位预测）。`,
            { ruleSub: "A4", taus: crossedQuantile.taus || [] }
          );
        }
      }

      // (A5) Chap 14 GJR-GARCH vs EGARCH Opposite Sign Polarity & Stationarity Guard
      const sentsA5 = mdNoFence13.split(/[。！？；\r\n]+/).map(s => normSign(cleanCell(s))).filter(Boolean);
      const garchFamRuns = (ledger?.empiricalModels || []).filter(m => m.kind === "garch_family");
      if (garchFamRuns.length > 0) {
        // (A5-a) GJR / T-ARCH non-stationarity honesty (alpha + 0.5*gamma + beta >= 1)
        const unstableGjr = garchFamRuns.find(g =>
          (g.variant === "gjr" || g.variant === "tarch") &&
          (g.isStationary === false || (finite(g.alpha) && finite(g.beta) && g.alpha + 0.5 * (finite(g.gamma) ? g.gamma : 0) + g.beta >= 1))
        );
        if (unstableGjr) {
          const persVal = finite(unstableGjr.persistence)
            ? r4(unstableGjr.persistence)
            : (finite(unstableGjr.alpha) && finite(unstableGjr.beta) ? r4(unstableGjr.alpha + 0.5 * (finite(unstableGjr.gamma) ? unstableGjr.gamma : 0) + unstableGjr.beta) : "≥1");
          for (const sent of sentsA5) {
            const claimsStat = /(?:GJR|T-?ARCH|TGARCH|GARCH|模型|条件方差(?:过程)?|方差过程|波动率(?:过程)?)[^。；\n]{0,28}(?:满足(?:协方差)?平稳|协方差平稳|严格平稳|平稳条件成立|α\s*\+\s*(?:0\.5|1\/2|½)\s*γ\s*\+\s*β\s*<\s*1|is\s+(?:covariance[- ])?stationary|satisfies\s+stationarity)/i.test(sent);
            const admitsUnstat = /不(?:满足|平稳)|非平稳|违背|违反|发散|超过\s*1|≥\s*1|>=\s*1|IGARCH|单位根|non-?stationary|not\s+stationary|violat/i.test(sent);
            if (claimsStat && !admitsUnstat) {
              addErr(
                "advanced_model_invariants",
                "GARCH 家族平稳性与杠杆检验",
                `[A5] FactLedger 实算 ${unstableGjr.variant.toUpperCase()} 不满足协方差平稳（α + 0.5γ + β = ${persVal} ≥ 1），但正文宣称「${clip(sent.trim(), 70)}」！`,
                `如实披露 α + 0.5γ + β = ${persVal} ≥ 1 违背协方差平稳条件（无条件方差不存在/发散），严禁宣称平稳。`,
                { ruleSub: "A5", persistence: persVal }
              );
              break;
            }
          }
        }
        // (A5-b) Opposite Leverage Sign Polarity: EGARCH (gamma < 0 => leverage) vs GJR/T-ARCH (gamma > 0 => leverage)
        const negGjr = garchFamRuns.find(g => (g.variant === "gjr" || g.variant === "tarch") && finite(g.gamma) && g.gamma < -1e-4);
        if (negGjr) {
          for (const sent of sentsA5) {
            const claimsLev = /(?:GJR|T-?ARCH|TGARCH)[^。；\n]{0,48}(?:存在(?:显著|传统)?杠杆效应|证实(?:了)?(?:存在)?(?:显著|传统)?杠杆效应|表明(?:存在)?(?:显著|传统)?杠杆效应|支持杠杆效应|confirms?\s+leverage\s+effect)/i.test(sent);
            const hasNeg = /不(?:存在|具有|支持)|无(?:显著)?杠杆|反(?:向)?杠杆|并非杠杆|未发现杠杆|符号为负|γ\s*<\s*0\s*表明(?:无|反)|no\s+leverage|inverse\s+leverage|does\s+not\s+exhibit\s+leverage/i.test(sent);
            if (claimsLev && !hasNeg) {
              addErr(
                "advanced_model_invariants",
                "GARCH 家族平稳性与杠杆检验",
                `[A5] FactLedger 实算 ${negGjr.variant.toUpperCase()} 非对称系数 γ = ${r4(negGjr.gamma)} < 0（GJR/T-ARCH 中须 γ > 0 才代表负向冲击放大波动的杠杆效应！），但正文声称「${clip(sent.trim(), 70)}」！`,
                `按 GJR-GARCH/T-ARCH 符号约定（γ > 0 为杠杆效应，γ < 0 为反向非对称/无杠杆效应）修正结论，勿与 EGARCH（γ < 0）混淆。`,
                { ruleSub: "A5", variant: negGjr.variant, gamma: negGjr.gamma }
              );
              break;
            }
          }
        }
        const posEgarch = garchFamRuns.find(g => g.variant === "egarch" && finite(g.gamma) && g.gamma > 1e-4);
        if (posEgarch) {
          for (const sent of sentsA5) {
            const claimsLev = /EGARCH[^。；\n]{0,48}(?:存在(?:显著|传统)?杠杆效应|证实(?:了)?(?:存在)?(?:显著|传统)?杠杆效应|表明(?:存在)?(?:显著|传统)?杠杆效应|支持杠杆效应|confirms?\s+leverage\s+effect)/i.test(sent);
            const hasNeg = /不(?:存在|具有|支持)|无(?:显著)?杠杆|反(?:向)?杠杆|并非杠杆|未发现杠杆|符号为正|γ\s*>\s*0\s*表明(?:无|反)|no\s+leverage|inverse\s+leverage|does\s+not\s+exhibit\s+leverage/i.test(sent);
            if (claimsLev && !hasNeg) {
              addErr(
                "advanced_model_invariants",
                "GARCH 家族平稳性与杠杆检验",
                `[A5] FactLedger 实算 EGARCH 非对称系数 γ = ${r4(posEgarch.gamma)} > 0（EGARCH 中须 γ < 0 才代表负向冲击放大波动的杠杆效应！），但正文声称「${clip(sent.trim(), 70)}」！`,
                `按 EGARCH 符号约定（γ < 0 为杠杆效应，γ > 0 为反向非对称/无杠杆效应）修正结论，勿与 GJR-GARCH（γ > 0）混淆。`,
                { ruleSub: "A5", variant: "egarch", gamma: posEgarch.gamma }
              );
              break;
            }
          }
        }
      }
      // (A5-c) Direct polarity-rule inversion check (works even in conceptual prose without FactLedger!)
      for (const sent of sentsA5) {
        const badEgarchRule = /EGARCH[^。；\n]{0,20}(?:中|模型中|里)?\s*(?:[,，]\s*)?(?:当\s*)?(?:γ|gamma)\s*>\s*0\s*(?:时)?\s*(?:表示|说明|代表|意味着|对应)(?:存在)?(?:典型|显著|传统)?杠杆效应/i.test(sent);
        const badGjrRule = /(?:GJR-?GARCH|T-?ARCH|TGARCH)[^。；\n]{0,20}(?:中|模型中|里)?\s*(?:[,，]\s*)?(?:当\s*)?(?:γ|gamma)\s*<\s*0\s*(?:时)?\s*(?:表示|说明|代表|意味着|对应)(?:存在)?(?:典型|显著|传统)?杠杆效应/i.test(sent);
        const isNegated = /并非|不是|错误|误区|陷阱|相反|不同|不可将|切勿将|反(?:向)?杠杆/i.test(sent);
        if ((badEgarchRule || badGjrRule) && !isNegated) {
          addErr(
            "advanced_model_invariants",
            "GARCH 家族平稳性与杠杆检验",
            `[A5] GJR-GARCH 与 EGARCH 杠杆效应符号极性约定颠倒：「${clip(sent.trim(), 70)}」（正确约定：GJR/T-ARCH 为 γ > 0，EGARCH 为 γ < 0）！`,
            `修正杠杆效应符号约定：GJR-GARCH / T-ARCH 中 γ > 0 表示负向冲击放大波动；EGARCH 中 γ < 0 表示杠杆效应。`,
            { ruleSub: "A5" }
          );
          break;
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check 14: Fixed Income, Portfolio, Convertible, Debt Sizing & Dynamic GMM Invariants (G1–G4)
    //   G1: Dynamic GMM Diagnostic Honesty (AR(2) p < 0.10 or Hansen J p < 0.10 / > 0.95)
    //   G2: Portfolio Weight Sum [0.95, 1.05] & Efficient Frontier Max-Sharpe Ceiling
    //   G3: Convertible Bond No-Arbitrage Floor (FairValue >= max(BondFloor, Parity) * 0.99)
    //   G4: Debt Capacity Binding Covenant Ceiling (stated max debt <= maxTotalDebtCapacity * 1.02)
    // -----------------------------------------------------------------------
    if (engineActive("fixed_income_portfolio_gmm_invariants")) {
      checksRun.push("fixed_income_portfolio_gmm_invariants");

      const mdNoFence14 = lines.reduce((acc, ln) => {
        if (/^\s*```/.test(ln)) { acc.f = !acc.f; return acc; }
        if (!acc.f) acc.out.push(ln);
        return acc;
      }, { f: false, out: [] }).out.join("\n");

      // (G1) Dynamic GMM Diagnostic Honesty
      const gmmModels = (ledger?.empiricalModels || []).filter(m =>
        m.kind === "gmm" || (Array.isArray(m.models) && m.models.some(mm => String(mm.model || "").toLowerCase() === "gmm"))
      );
      for (const gm of gmmModels) {
        const m0 = gm.models?.[0] || {};
        const ar2P = gm.ar2P ?? m0.ar2P ?? null;
        const hansenP = gm.hansenP ?? m0.hansenP ?? null;
        const badAr2 = finite(ar2P) && ar2P < 0.10;
        const badHansenLow = finite(hansenP) && hansenP < 0.10;
        const badHansenHigh = finite(hansenP) && hansenP > 0.95;
        if (!badAr2 && !badHansenLow && !badHansenHigh) continue;
        const reasons = [];
        if (badAr2) reasons.push(`AR(2) p=${r4(ar2P)} < 0.10`);
        if (badHansenLow) reasons.push(`Hansen J p=${r4(hansenP)} < 0.10`);
        if (badHansenHigh) reasons.push(`Hansen J p=${r4(hansenP)} > 0.95（工具过拟合警示）`);
        const badHansen = badHansenLow || badHansenHigh;
        const sentences14 = mdNoFence14.split(/[。！？；\r\n]+/).map(s => normSign(cleanCell(s))).filter(Boolean);
        for (const sent of sentences14) {
          const claimsAllPass = /(?:通过全部(?:诊断|模型|GMM)?检验|全部(?:GMM)?诊断(?:均)?通过|passes?\s+all\s+(?:gmm\s+)?diagnostics?)/i.test(sent);
          const claimsAr2Pass = badAr2 && /(?:无二阶(?:序列)?自相关|不存在二阶(?:序列)?自相关|AR\s*\(\s*2\s*\)\s*(?:检验)?通过|no\s+second-?order\s+(?:serial\s+)?correlation)/i.test(sent);
          const claimsHansenPass = badHansen && /(?:工具变量(?:完全)?有效|Hansen\s*J?\s*(?:过度识别)?(?:检验)?通过|instruments?\s+(?:are\s+)?(?:fully\s+)?valid)/i.test(sent);
          const disclosesFail = /未通过|拒绝|(?<!不)存在二阶|存疑|过度识别失败|过拟合|泛滥|偏高|偏低|不满足|失效|警示|警告|风险|不可宣称|不能宣称|不能声称|不宜宣称|不宜声称|不应宣称|不应声称|不可断言|切勿|无法证明|不能证明|并非|并不|并未|偏误|残余过度识别|fail|reject|invalid|proliferat|overfit|violat|caution|warning|cannot\s+claim|do\s+not\s+claim|not\s+(?:fully\s+)?valid/i.test(sent);
          if ((claimsAllPass || claimsAr2Pass || claimsHansenPass) && !disclosesFail) {
            addErr(
              "fixed_income_portfolio_gmm_invariants",
              "动态面板 GMM 诊断",
              `[G1] FactLedger 动态 GMM 存在未通过/异常诊断（${reasons.join("；")}），但正文无条件声称「${clip(sent.trim(), 70)}」！`,
              `如实披露 ${reasons.join("、")}，建议调整滞后阶数或开启 collapse 缩减工具矩阵后重新估计，严禁隐瞒失败诊断。`,
              { ruleSub: "G1", ar2P, hansenP, expected: reasons.join("; ") }
            );
            break;
          }
        }
      }

      // (G2) Portfolio Weight Sum & Frontier Max-Sharpe Integrity
      const portRuns = [
        ...(ledger?.empiricalModels || []).filter(m => m.kind === "portfolio_opt" || m.kind === "black_litterman"),
        ...(ledger?.computations || []).filter(c => c.kind === "portfolio_opt" || c.kind === "black_litterman").map(c => ({ kind: c.kind, ...c.data }))
      ];
      if (portRuns.length > 0) {
        // G2-a: Check long-only portfolio weight tables & inline lists (deduplicated across portfolio_opt + black_litterman)
        const seenG2WeightTables = new Set();
        const seenG2WeightLines = new Set();
        for (const pr of portRuns) {
          if (pr.longOnly === false || !Array.isArray(pr.assets) || pr.assets.length < 2) continue;
          const assetNames = pr.assets.map(a => String(a || "").trim().toLowerCase()).filter(Boolean);
          if (assetNames.length < 2) continue;
          const assetKey = [...assetNames].sort().join(",");
          for (const tbl of tables) {
            const tblKey = `${tbl.startLine}:${assetKey}`;
            if (seenG2WeightTables.has(tblKey)) continue;
            const wCol = tbl.headers.findIndex((h, idx) => idx >= 1 && /权重|配比|配置比例|最优权重|后验权重|weight/i.test(cleanCell(h)) && !/收益|回报|风险|贡献|波动|变动|偏离|差|shift|diff/i.test(cleanCell(h)));
            if (wCol < 1) continue;
            const matchedAssets = new Set();
            const parsedWeights = [];
            for (const r of tbl.rows) {
              const lbl = cleanCell(r.cells[0]).toLowerCase();
              if (/^(?:合计|总计|汇总|total|sum)$/i.test(lbl)) continue;
              const hitAsset = assetNames.find(an => lbl === an || lbl.includes(an) || an.includes(lbl));
              if (!hitAsset) continue;
              const pw = parsePureNumber(r.cells[wCol]);
              if (!pw) continue;
              matchedAssets.add(hitAsset);
              parsedWeights.push(pw);
            }
            if (matchedAssets.size === assetNames.length && parsedWeights.length === assetNames.length) {
              const allPct = parsedWeights.every(p => p.isPct) || parsedWeights.some(p => Math.abs(p.val) > 1.5);
              const rawSum = parsedWeights.reduce((s, p) => s + p.val, 0);
              const normSum = allPct ? rawSum / 100 : rawSum;
              if (normSum < 0.95 || normSum > 1.05) {
                seenG2WeightTables.add(tblKey);
                addErr(
                  "fixed_income_portfolio_gmm_invariants",
                  tbl.section,
                  `[G2] 第 ${tbl.startLine}–${tbl.endLine} 行组合配置表枚举了全部 ${assetNames.length} 项资产，但多头权重之和 = ${r2(normSum * 100)}%（超出 [95%, 105%] 合法区间）！`,
                  `核对 asset_pricing(kind:"${pr.kind}") 返回的精确最优权重并用 write_file(mode:"patch") 修正使权重和严格等于 100%。`,
                  { line: tbl.startLine, ruleSub: "G2", computedSum: r2(normSum * 100), expected: 100 }
                );
              }
            }
          }
          // Inline enumerated allocation list check (all assets on one line with weights)
          let inFenceG2 = false;
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            if (/^\s*```/.test(ln)) { inFenceG2 = !inFenceG2; continue; }
            if (inFenceG2 || ln.includes("|")) continue;
            const lineKey = `${i + 1}:${assetKey}`;
            if (seenG2WeightLines.has(lineKey)) continue;
            const cln = normSign(cleanCell(ln));
            const lowLn = cln.toLowerCase();
            if (!assetNames.every(an => lowLn.includes(an))) continue;
            const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            let sumPct = 0, hits = 0;
            for (const an of assetNames) {
              const m = new RegExp(escRx(an) + "[^\\d%。；\\n]{0,10}?(\\d+(?:\\.\\d+)?)\\s*%", "i").exec(cln);
              if (m) { sumPct += Number(m[1]); hits++; }
            }
            if (hits === assetNames.length && (sumPct < 95 || sumPct > 105)) {
              seenG2WeightLines.add(lineKey);
              addErr(
                "fixed_income_portfolio_gmm_invariants",
                "组合权重配置",
                `[G2] 第 ${i + 1} 行组合权重枚举之和 = ${r2(sumPct)}%（涵盖全部 ${assetNames.length} 项资产），超出 [95%, 105%] 合法区间！`,
                `核对工具输出的精确多头权重并修正使各资产权重之和等于 100%。`,
                { line: i + 1, ruleSub: "G2", computedSum: r2(sumPct), expected: 100 }
              );
            }
          }
        }
        // G2-b: Efficient Frontier Max-Sharpe Ceiling Check
        const maxSharpes = portRuns.map(pr => pr.maxSharpeRatio ?? pr.maxSharpe?.sharpe).filter(v => finite(v) && v > 0);
        if (maxSharpes.length > 0) {
          const maxAllowedSharpe = Math.max(...maxSharpes);
          let inFenceG2b = false, curSecG2 = "组合优化";
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            if (/^\s*```/.test(ln)) { inFenceG2b = !inFenceG2b; continue; }
            if (inFenceG2b) continue;
            const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
            if (hm) curSecG2 = hm[1].trim();
            const cln = normSign(cleanCell(ln));
            const sRx = /(?:夏普比率|Sharpe(?:\s*Ratio)?)\s*[=为：:]\s*(\d+(?:\.\d+)?)(?!\s*%)/gi;
            let sm;
            while ((sm = sRx.exec(cln)) !== null) {
              const statedSr = Number(sm[1]);
              if (finite(statedSr) && statedSr > maxAllowedSharpe * 1.05 + 0.01) {
                addErr(
                  "fixed_income_portfolio_gmm_invariants",
                  curSecG2,
                  `[G2] 第 ${i + 1} 行所述组合夏普比率 = ${statedSr}，超过 FactLedger 有效前沿最大切点夏普比率 maxSharpe = ${r4(maxAllowedSharpe)}（超限 >5%）！`,
                  `将夏普比率修正为工具实算值（≤ ${r4(maxAllowedSharpe)}），严禁宣称超越有效前沿的可行组合。`,
                  { line: i + 1, ruleSub: "G2", stated: statedSr, expected: r4(maxAllowedSharpe) }
                );
              }
            }
          }
        }
      }

      // (G3) Convertible Bond No-Arbitrage Floor (FairValue >= max(BondFloor, ConversionValue) * 0.99)
      const convRuns = (ledger?.computations || []).filter(c => c.kind === "convertible" && c.data && (finite(c.data.straightBondFloor) || finite(c.data.conversionValue)));
      if (convRuns.length > 0) {
        const floors = convRuns.map(c => ({
          bondFloor: c.data.straightBondFloor ?? 0,
          parity: c.data.conversionValue ?? 0,
          floor: Math.max(c.data.straightBondFloor ?? 0, c.data.conversionValue ?? 0),
          fairValue: c.data.fairValue ?? null
        })).filter(x => x.floor > 0);
        if (floors.length > 0) {
          const minFloorRec = floors.reduce((a, b) => (a.floor <= b.floor ? a : b));
          let inFenceG3 = false, curSecG3 = "可转债估值";
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            if (/^\s*```/.test(ln)) { inFenceG3 = !inFenceG3; continue; }
            if (inFenceG3) continue;
            const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
            if (hm) curSecG3 = hm[1].trim();
            const cln = normSign(cleanCell(ln));
            const fvRx = /(?:可转债(?:理论|公允|模型|合理)?(?:价值|价格)|转债(?:理论|公允|合理)?(?:价值|价格)|Convertible\s*(?:Bond\s*)?(?:Fair\s*)?(?:Value|Price))\s*[=为：:]\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(?!%)/gi;
            let fm;
            while ((fm = fvRx.exec(cln)) !== null) {
              const statedFv = Number(fm[1].replace(/,/g, ""));
              if (finite(statedFv) && statedFv > 0 && statedFv < minFloorRec.floor * 0.99) {
                addErr(
                  "fixed_income_portfolio_gmm_invariants",
                  curSecG3,
                  `[G3] 第 ${i + 1} 行可转债公允价值 = ${statedFv} 低于无套利下限 max(纯债底 ${r2(minFloorRec.bondFloor)}, 转股平价 ${r2(minFloorRec.parity)}) = ${r2(minFloorRec.floor)}！`,
                  `核对 finance({kind:"convertible"}) 实算公允价值${minFloorRec.fairValue != null ? `（${r2(minFloorRec.fairValue)}）` : ""}并用 write_file(mode:"patch") 修正，严禁违背可转债无套利下限。`,
                  { line: i + 1, ruleSub: "G3", stated: statedFv, arbFloor: r2(minFloorRec.floor), expected: minFloorRec.fairValue != null ? r2(minFloorRec.fairValue) : r2(minFloorRec.floor) }
                );
              }
            }
          }
        }
      }

      // (G4) Debt Capacity Binding Covenant Ceiling (stated max total debt <= maxTotalDebtCapacity * 1.02)
      const debtRuns = (ledger?.computations || []).filter(c => c.kind === "debtSizing" && c.data && finite(c.data.maxTotalDebtCapacity) && c.data.maxTotalDebtCapacity > 0);
      if (debtRuns.length > 0) {
        const bestDebt = debtRuns.reduce((a, b) => (a.data.maxTotalDebtCapacity >= b.data.maxTotalDebtCapacity ? a : b)).data;
        const maxCap = bestDebt.maxTotalDebtCapacity;
        const bindingCov = bestDebt.bindingCovenant || "bindingCovenant";
        let inFenceG4 = false, curSecG4 = "债务容量测算";
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          if (/^\s*```/.test(ln)) { inFenceG4 = !inFenceG4; continue; }
          if (inFenceG4) continue;
          const hm = /^#{1,2}\s+(.+?)\s*#*$/.exec(ln.trim());
          if (hm) curSecG4 = hm[1].trim();
          const cln = normSign(cleanCell(ln));
          if (/单看|若仅按|忽略[^\n。]{0,8}契约|未考虑[^\n。]{0,8}契约|byTotalLeverage|byInterestCoverage/i.test(cln)) continue;
          const dRx = /(?:最大(?:可承受|允许|总)?债务(?:容量|规模|上限)|建议(?:最高|总)?举债(?:规模|上限)?|最大举债(?:容量|规模)|max(?:imum)?\s*(?:total\s*)?debt\s*capacity)\s*[=为：:可达约]*\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*(?!%)/gi;
          let dm;
          while ((dm = dRx.exec(cln)) !== null) {
            const statedDebt = Number(dm[1].replace(/,/g, ""));
            if (finite(statedDebt) && statedDebt > maxCap * 1.02) {
              addErr(
                "fixed_income_portfolio_gmm_invariants",
                curSecG4,
                `[G4] 第 ${i + 1} 行所述最大总债务容量 = ${statedDebt} 突破了 FactLedger 约束契约（${bindingCov}）上限 ${r2(maxCap)}（超限 >2%）！`,
                `将推荐/最大债务容量严格回调至 ≤ ${r2(maxCap)}（由 ${bindingCov} 约束），并用 write_file(mode:"patch") 修正。`,
                { line: i + 1, ruleSub: "G4", stated: statedDebt, maxCap: r2(maxCap), expected: r2(maxCap), bindingCovenant: bindingCov }
              );
            }
          }
        }
      }
    }

    const passed = errors.length === 0;
    const ranSet = new Set(checksRun);
    const engineReport = ENGINE_ORDER.map(rule => {
      const errorCount = errors.filter(e => e.rule === rule).length;
      const warningCount = warnings.filter(w => w.rule === rule).length;
      return {
        rule,
        label: ENGINE_LABELS[rule] || rule,
        status: ranSet.has(rule) ? (errorCount > 0 ? "fail" : (warningCount > 0 ? "warn" : "pass")) : "pass",
        errorCount,
        warningCount
      };
    });
    const summary = passed
      ? `程序化财务审计通过（${checksRun.length} 项全检，0 错误${warnings.length ? `，${warnings.length} 提示` : ""}）`
      : `程序化财务审计发现 ${errors.length} 处硬伤${warnings.length ? `、${warnings.length} 处提示` : ""}，须修补后交付`;
    return { passed, errors, warnings, checksRun, engineReport, summary };
  }

  // =========================================================================
  // Pillar 3A: Pre-Execution Domain Blueprint (Harness v4.0)
  // =========================================================================
  function buildExecutionBlueprint(userQuery, matchedSkills = [], attachments = {}) {
    const q = String(userQuery || "");
    const active = Array.isArray(matchedSkills)
      ? matchedSkills
      : (Array.isArray(matchedSkills?.active) ? matchedSkills.active : []);
    const domains = [...new Set(active.map(s => s?.domain).filter(Boolean))];
    let domain = domains.length === 1 ? domains[0] : (domains.length > 1 ? "multi_domain" : "general");
    if (domain === "general") {
      if (/DID|GMM|VAR|RDD|合成控制|2SLS|工具变量|Cox|分位数|面板|实证|三线表|复现|\.do\b|\.tex\b/i.test(q)) domain = "empirical_academic";
      else if (/DCF|WACC|LBO|M&A|并购|可比|Comps|足球场|债务容量|可转债|三表|研报|财报/i.test(q)) domain = "corporate_finance";
      else if (/合规|适当性|退休|养老|反洗钱|AML|C[1-5]/i.test(q)) domain = "wealth_compliance";
      else if (/期权|雪球|久期|DV01|Black-?Litterman|有效前沿|收益率曲线|Yield\s*Curve/i.test(q)) domain = "fixed_income_derivatives";
    }
    const personaObj = selectCriticPersona({ activeDomains: domain === "multi_domain" ? domains : [domain], skillIds: active.map(s => s.id) }, q, null);
    const persona = personaObj?.id || "composite";

    const tablesMap = attachments?.tables || (attachments instanceof Map ? attachments : null);
    const hasTables = tablesMap ? (typeof tablesMap.size === "number" ? tablesMap.size > 0 : Array.isArray(tablesMap) && tablesMap.length > 0) : false;
    const reqFile = attachments?.requestedFile || null;

    const dataTools = domain === "empirical_academic"
      ? (hasTables ? ["inspect", "panel", "describe"] : ["papers", "web_search"])
      : (domain === "corporate_finance" ? ["quote", "financials", "market_intel"] : ["inspect", "calculate"]);
    const modelTools = [...new Set(active.flatMap(s => s.mandatoryTools || []))];
    if (!modelTools.length) {
      modelTools.push(domain === "empirical_academic" ? "estimate" : "finance");
    }
    const deliverTools = reqFile ? ["write_file"] : (domain === "empirical_academic" ? ["reg_table", "write_file"] : ["write_file"]);
    const expectedDeliverables = [];
    if (reqFile?.suggestedName) expectedDeliverables.push(reqFile.suggestedName);
    else if (reqFile?.format) expectedDeliverables.push(`.${reqFile.format}`);
    if (/\.xlsx\b|公式\s*Excel|工作簿|modelWorkbook/i.test(q) && !expectedDeliverables.some(x => x.includes("xlsx"))) expectedDeliverables.push(".xlsx");
    if (/\.tex\b|Overleaf|LaTeX\s*手稿/i.test(q) && !expectedDeliverables.some(x => x.includes("tex"))) expectedDeliverables.push(".tex");
    if (/\.do\b|Stata.*复现|复现代码|复现包/i.test(q) && !expectedDeliverables.some(x => x.includes("do"))) expectedDeliverables.push(".do");
    if (!expectedDeliverables.length) expectedDeliverables.push("structured_report");

    const phases = [
      { id: "data", label: "数据核查与权威取数", shortLabel: "1. 数据核验", status: "pending", requiredTools: dataTools, doneCriteria: "关键字段/口径/实时权威来源入账 FactLedger" },
      { id: "model", label: "确定性建模与计量核算", shortLabel: "2. 确定性建模", status: "pending", requiredTools: modelTools, doneCriteria: "零心算完成核心模型估计、敏感性或稳健性检验" },
      { id: "deliver", label: "结构化文稿与文件交付", shortLabel: "3. 成果交付", status: "pending", requiredTools: deliverTools, doneCriteria: `按需交付 ${expectedDeliverables.join("/")} 且表文口径统一` },
      { id: "verify", label: "14引擎审计与零漂移终检", shortLabel: "4. 14项审计", status: "pending", requiredTools: ["audit_document"], doneCriteria: "14/14 引擎 0 硬伤、零幻觉链接/DOI 且数字忠于 FactLedger" }
    ];

    const header = [
      `[Pre-Execution Blueprint v4.1] Domain=${domain} | Critic=${persona} | Engines=${ENGINE_ORDER.length}`,
      `1. Data: ${dataTools.join("/")} → 2. Model: ${modelTools.join("/")}`,
      `3. Deliver: ${expectedDeliverables.join(", ")} (${deliverTools.join("/")})`,
      `4. Verify: 14-engine deterministic audit + FactLedger zero-drift certificate`
    ].join("\n");

    return {
      domain,
      persona,
      personaLabel: personaObj?.label || "买方风控官",
      phases,
      expectedDeliverables,
      auditEngines: ENGINE_ORDER.length,
      header
    };
  }

  // =========================================================================
  // Pillar 3B: Surgical Self-Healing Drift Patch Prompt (Harness v4.0)
  // =========================================================================
  function extractGroundTruthHint(e) {
    if (!e || typeof e !== "object") return "";
    if (e.expected != null) return Array.isArray(e.expected) ? e.expected.slice(0, 3).map(v => finite(v) ? r4(v) : v).join(" / ") : String(e.expected);
    if (e.computedSum != null) return `精确合计 = ${e.computedSum}`;
    if (Array.isArray(e.computedRange)) return `精确加权区间 = ${e.computedRange[0]}%–${e.computedRange[1]}%`;
    if (e.expectedHr != null) return `HR = exp(${e.beta}) = ${e.expectedHr}`;
    if (e.exactPct != null) return `100*(exp(β)-1) = ${e.exactPct}%`;
    if (e.arbFloor != null) return `无套利下限 >= ${e.arbFloor}`;
    if (e.maxCap != null) return `约束契约上限 <= ${e.maxCap}`;
    if (Array.isArray(e.ledgerNs) && e.ledgerNs.length) return `账本样本量 N = ${e.ledgerNs.slice(0, 4).join(" / ")}`;
    if (e.maxEigenModulus != null) return `maxEigenModulus = ${r4(e.maxEigenModulus)} (>=1 非平稳)`;
    return "";
  }

  function buildRepairPrompt(audit, criticIssues = [], targetFile = "", personaInfo = null, factLedger = null, docText = "") {
    const out = [];
    const total = (audit?.errors?.length || 0) + (criticIssues?.length || 0);
    const docLines = docText ? String(docText).split(/\r?\n/) : [];
    out.push(`【Harness 自动化财务审计与独立质检拦截：共发现 ${total} 处须修补的实质性瑕疵】`);
    if (audit?.errors?.length) {
      out.push("一、程序化硬核审计（确定性代码校验 · 行级精准修补清单）：");
      audit.errors.forEach((e, idx) => {
        const lineTag = e.line ? `L${e.line} | ` : "";
        const origSnippet = (e.line && docLines[e.line - 1])
          ? clip(docLines[e.line - 1].trim(), 110)
          : (e.quote ? clip(e.quote, 90) : "");
        const truth = extractGroundTruthHint(e);
        const parts = [`${idx + 1}. [${lineTag}${e.rule} | ${e.section}] ${e.message}`];
        if (origSnippet) parts.push(`原文行片段：「${origSnippet}」`);
        if (truth) parts.push(`FactLedger 精确基准：${truth}`);
        parts.push(`修补指令：${e.suggestedFix}`);
        out.push(parts.join(" | "));
      });
    }
    if (criticIssues?.length) {
      const roleSuffix = personaInfo?.label ? ` · ${personaInfo.label}` : "";
      out.push(`二、独立买方风控审校员（Fresh-Context Critic${roleSuffix}）发现：`);
      criticIssues.forEach((c, idx) => {
        out.push(`${idx + 1}. [${c.section || "正文"}] 原文片段「${clip(c.quote || "", 70)}」存在硬伤：${c.problem} → 修补建议：${c.fix}`);
      });
    }
    if (targetFile) {
      out.push(`\n请立即用【单次】write_file(file:"${targetFile}", mode:"patch", edits:[{oldText:"...", newText:"..."}, ...]) 在 1 轮内把上述每一处原地精准替换（优先直接复用上方「原文行片段」构造精确 oldText；如需核对上下文可调 excerpt({file:"${targetFile}", startLine:..., endLine:...})），严禁重写整份文件或 append 重复段落！修补完毕后返回简明导读完成交付。`);
    } else {
      out.push("\n请立即按上述行级基准逐项修正后再返回最终 answer（若需复算请先调用 finance/calculate）。");
    }
    return out.join("\n");
  }

  // Format audit + critic findings into a surgical repair ticket for the Author Agent
  function formatAuditFeedback(audit, criticIssues = [], targetFile = "", personaInfo = null, factLedger = null, docText = "") {
    return buildRepairPrompt(audit, criticIssues, targetFile, personaInfo, factLedger, docText);
  }

  // =========================================================================
  // Pillar 4: Role-Specialized Isolated Fresh-Context Adversarial Critics (v3.0)
  // =========================================================================
  const CRITIC_JSON_FOOTER = [
    "【严谨克制】：只抓确凿无疑的实质性硬伤，绝不挑剔文风或吹毛求疵；若未发现确凿硬伤，直接返回 passed:true 与空数组 criticalIssues:[]。",
    "严格只输出一个合法 JSON 对象：{\"passed\":true|false,\"criticalIssues\":[{\"section\":\"章节名\",\"quote\":\"原文中精确存在的短句(15-60字)\",\"problem\":\"确凿错误原因\",\"fix\":\"具体修改后的正确表述或数值\"}]}（最多 8 条）。"
  ].join("\n");

  const CRITIC_SYSTEM = [
    "你是 Findex 的独立高级买方风控与财务审计复核官（Adversarial Financial Critic）。",
    "你处于完全隔离的新鲜上下文中，职责是用最高机构标准审查作者即将交付的金融分析文稿，只抓【确凿无疑的实质性硬伤】，绝不挑剔文风或吹毛求疵。",
    "重点核查 7 类高频致命错误：",
    "1. 【数值与基期/口径错配】：是否存在与 Verified Fact Ledger 冲突的数字？是否把上一年客户占比错乘到今年营收？是否拿今年 Non-GAAP/调整净利去对比去年 GAAP 净利声称增速？是否凭空捏造题面未给出的合并 EBIT 或写错稀释比例？",
    "2. 【衍生品与金融工程方向】：保护性看跌最大亏损是否锁定在权利金+行权价差？雪球投资者是否为「卖出向下敲入看跌 + 卖出敲出自动赎回权」（绝非买入敲入/敲出期权）？平价套利中若看跌高估而看涨低估，保值建议是否为合成看跌（Long Call + PV(K)）而非卖便宜看涨+买贵看跌的亏钱领口？",
    "3. 【会计恒等式与财务归因】：资产负债表不平时，是否武断断定某一单一科目（如股东权益）必错而未并列其他可能错录假设？是否把境外收入占比等同于海外销量占比？并购摊薄是否注明零协同前提与混合融资税后隐含 P/E？",
    "4. 【封闭题 vs 实时题边界】：标明「封闭数据/封闭情景/无需联网」的题目是否串入了外部实时数据？要求对比「最近完整财年年报 + 最新季报」的实时题是否遗漏完整年报？",
    "5. 【财富管理合规红线】：含 R2 及以上净值型债基/固收+产品的组合，是否误用「保本」「在保本前提下」表述？风险等级是否越级？加权收益区间是否精确？",
    "6. 【目录与正文一致、零草稿残留】：目录摘要与正文数字是否一致？是否残留「修正后」「注意：前面算错」等草稿痕迹？",
    "7. 【严谨克制】：若未发现确凿硬伤，直接返回 passed:true 与空数组 criticalIssues:[]。",
    "严格只输出一个合法 JSON 对象：{\"passed\":true|false,\"criticalIssues\":[{\"section\":\"章节名\",\"quote\":\"原文中精确存在的短句(15-60字)\",\"problem\":\"确凿错误原因\",\"fix\":\"具体修改后的正确表述或数值\"}]}（最多 8 条）。"
  ].join("\n");

  const IB_MD_CHECKLIST = [
    "1. 【三表联动与会计配平】：预测资产负债表是否逐年满足 A = L + E？现金桥 EndCash = BegCash + OCF + ICF + CFF 与权益滚存是否严密？原始报表不平时是否并列三向错报假设而非武断断定权益必错？",
    "2. 【DCF 与估值一致性】：是否把杠杆现金流 FCFE 误配给 WACC？WACC 是否严格满足 Kd(1-T) ≤ WACC ≤ Ke 且 WACC > g？EV→股权价值桥符号（−净债务 −少数股东 −优先股 +非经营资产）是否在基准与敏感性矩阵全格一致？WACC×g 矩阵是否严格单调？",
    "3. 【资本结构/M&A/LBO/资本预算/足球场】：Hamada 是否满足 β_L ≥ β_U（D>0）？APV 是否清晰区分定额债务(@r_D)与 Miles-Ezzell(@r_U)？M&A 增厚/摊薄是否注明零协同前提、分档税后成本与 PPA 商誉（Offer − BookEquity − WriteUps + DTL）？足球场估值带是否全部满足 Low ≤ Mid ≤ High？LBO 三驱动价值桥是否加总配平？回购增厚判定与 MIRR/EAA/实物期权是否与 Verified Fact Ledger 完全一致？",
    "4. 【财报排雷与买方研报口径】：严禁对已扣 SBC 的 GAAP 净利二次扣减 SBC 或将回购混入 FCF；区分归母净利率 parentNetMarginPct 与销售净利率 netMarginPct；严禁将境外收入占比等同于海外销量占比；目录与正文 PE-TTM 统一、完整年报与季报齐备且无未核实深层链接。"
  ].join("\n");

  const ACADEMIC_REFEREE_CHECKLIST = [
    "1. 【识别策略与交错DID陷阱】：多批次交错冲击面板是否仅跑 TWFE 就下无偏因果结论，遗漏 Callaway-Sant'Anna / Sun-Abraham / Goodman-Bacon 异质性检验？纯观测性 OLS/FE 是否做出无条件因果断言？",
    "2. 【坏控制变量与前视偏误】：回归控制项是否混入处理后结果/中介变量？资产定价排序是否误用未来市值或未来信息作为当期权重？",
    "3. 【推断与聚类层级】：标准误聚类层级是否匹配政策/处理分配层级（或采用 Petersen 双向聚类）？两步 Fama-MacBeth 是否遗漏 Shanken EIV 修正或 Newey-West HAC 滞后阶说明？",
    "4. 【弱工具变量、RDD/合成控制与事前趋势诚实】：第一阶段 F<10 或有效 F<16.38 是否仍宣称强工具变量？有效 F<23.11 是否缺失 Anderson-Rubin 95% 置信区间？事件研究事前显著或联合前趋 p<0.05 时是否仍宣称通过平行趋势检验？RDD 是否披露最优带宽敏感性与 McCrary 密度操纵检验？合成控制是否披露 Pre-RMSPE 与 In-Space Placebo p 值？Logit/Probit 是否汇报 AME 而非把原始 β 当概率变化？",
    "5. 【数字、星号、对数换算与高阶模型忠实】：摘要/正文/三线表的系数、SE/t、N、R²、F 值与星号是否与 Verified Fact Ledger 逐位一致？ln(Y) 大系数(|β|≥0.15)是否按 100(e^β−1)% 换算？VAR 非平稳(maxEigenModulus≥1)是否如实警告？Cox 风险比是否严格满足 HR=exp(β)？分位数交叉警示是否如实披露？不显著结果是否用置信区间而非武断断言「零效应」？",
    "6. 【三线表体例与零幻觉DOI】：回归表是否包含 N、R²、FE 与完整表注（声明 SE 还是 t 值、聚类口径、星号阈值）？所有 DOI 与文献是否真实可查，绝无编造 DOI 或嵌合引用？"
  ].join("\n");

  const COMPLIANCE_CHECKLIST = [
    "1. 【适当性硬匹配】：客户风险等级 C1–C5 与每项配置产品风险等级 R1–R5 是否严格满足 R ≤ C？是否存在将权益/红利/指数/黄金类产品人为降级为 R1/R2 的违规操作？是否明确引用招募说明书官方评级？",
    "2. 【资管新规保本红线】：只要方案含任何 R2 及以上净值型债基/固收+/银行理财，全文是否彻底杜绝「在保本前提下」「保本增值」「保证本金安全」等承诺性保本措辞？",
    "3. 【流动性底线与收益算术】：应急资金是否严格 ≥ 客户刚性流动需求？权重和是否严格等于 100%？组合加权预期年化收益区间及对应年收益金额是否与各层精确加权一致？",
    "4. 【两融、反洗钱与边界隔离】：两融强平是否注明维持担保比例以具体券商合同约定为准？AML 是否准确给出 CTR（5万/20万/50万/200万）、5个工作日 STR、严禁通风报信与5年留存？封闭情景题是否严守零外部实时数据污染？"
  ].join("\n");

  const QUANT_RISK_CHECKLIST = [
    "1. 【期权平价与对冲方向】：Put-Call Parity 逐腿现金流证明（t=0 与 t=T）符号是否严密？当看跌高估、看涨低估时，保值建议是否为合成保护性看跌（Long Call + PV(K)）而非卖便宜看涨+买贵看跌的反向领口？",
    "2. 【期权底线与雪球拆解】：保护性看跌/领口最大亏损是否严格锁定在权利金+行权价差（绝不可出现 -100% 现货归零损失）？雪球投资者是否为「卖出向下敲入看跌 + 卖出敲出自动赎回权」卖方，敲入后回升至100%以上收益严格为0？",
    "3. 【固收 DV01/KRD 与对冲手数】：债券组合 DV01 单位换算（亿元→万元/bp，期货元/bp）是否杜绝 10 倍量级错误？非平行利率扭转、久期+凸性二阶损益与期货对冲手数是否与 FactLedger 一致？",
    "4. 【信用、组合优化、蒙特卡洛与实物期权】：Merton 物理违约概率 vs 风险中性违约概率是否严格区分？组合优化权重是否非负且和=100%并忠实于用户资产池？蒙特卡洛模拟是否基于可复现 seed 并与 FactLedger 的均值/分位数/VaR/CVaR/敲入概率一致？Brinson 归因与 DGV 对冲残差是否为0？实物期权静态 NPV 与扩展 NPV 拆解是否正确？"
  ].join("\n");

  const CRITIC_PERSONAS = Object.freeze({
    ib_md: Object.freeze({
      id: "ib_md",
      label: "投行MD",
      title: "独立投行董事总经理（IB Managing Director）",
      system: [
        "你是 Findex 的独立投行董事总经理兼投委会主席（IB Managing Director / IC Chair）。",
        "你处于完全隔离的新鲜上下文中，专门以华尔街顶级投行与买方投委会标准核查公司金融建模、估值与研报中的确凿硬伤：",
        IB_MD_CHECKLIST,
        CRITIC_JSON_FOOTER
      ].join("\n")
    }),
    academic_referee: Object.freeze({
      id: "academic_referee",
      label: "审稿人#2",
      title: "顶刊匿名审稿人 #2（JF / JFE / RFS / AER）",
      system: [
        "你是国际顶级金融与经济学期刊（JF / JFE / RFS / AER / 《经济研究》）的匿名审稿人 #2（Academic Referee #2）。",
        "你处于完全隔离的新鲜上下文中，以顶刊发表标准严格审查实证研究设计、计量推断、三线表与文献引用中的确凿硬伤：",
        ACADEMIC_REFEREE_CHECKLIST,
        CRITIC_JSON_FOOTER
      ].join("\n")
    }),
    chief_compliance: Object.freeze({
      id: "chief_compliance",
      label: "合规官",
      title: "首席合规官与受托风控顾问（Chief Compliance Officer）",
      system: [
        "你是持牌金融机构的首席合规官与受托风控总顾问（Chief Compliance Officer）。",
        "你处于完全隔离的新鲜上下文中，严格按资管新规、投资者适当性管理办法与反洗钱法审查财富规划与合规文稿中的确凿红线违规：",
        COMPLIANCE_CHECKLIST,
        CRITIC_JSON_FOOTER
      ].join("\n")
    }),
    quant_risk: Object.freeze({
      id: "quant_risk",
      label: "量化风控官",
      title: "衍生品与固收量化风控总监（Quant Risk Head）",
      system: [
        "你是顶级量化对冲基金的衍生品、固收与信用量化风控总监（Head of Quantitative Risk）。",
        "你处于完全隔离的新鲜上下文中，专门审查期权平价、结构化产品、固收久期/DV01、组合优化与信用风险模型中的确凿数学与方向错误：",
        QUANT_RISK_CHECKLIST,
        CRITIC_JSON_FOOTER
      ].join("\n")
    }),
    composite: Object.freeze({
      id: "composite",
      label: "买方风控官",
      title: "高级多领域买方风控与财务审计复核官（Composite Critic）",
      system: CRITIC_SYSTEM
    })
  });

  function buildCompositeCriticSystem(activeDomains = []) {
    const doms = new Set(Array.isArray(activeDomains) ? activeDomains : []);
    const blocks = [];
    if (doms.has("corporate_finance") || doms.has("corpfin") || doms.has("equity_research") || doms.has("forensic_audit")) blocks.push("【投行估值与公司金融核查】\n" + IB_MD_CHECKLIST);
    if (doms.has("empirical_academic") || doms.has("research")) blocks.push("【学术研究与计量经济学核查】\n" + ACADEMIC_REFEREE_CHECKLIST);
    if (doms.has("fixed_income_derivatives")) blocks.push("【衍生品与固收量化风控核查】\n" + QUANT_RISK_CHECKLIST);
    if (doms.has("wealth_compliance")) blocks.push("【财富管理合规与适当性核查】\n" + COMPLIANCE_CHECKLIST);
    if (!blocks.length) return CRITIC_SYSTEM;
    return [
      "你是 Findex 的独立高级多领域买方风控、计量审计与合规复核官（Composite Adversarial Critic）。",
      "你处于完全隔离的新鲜上下文中，职责是针对本报告涉及的专业领域核查确凿无疑的实质性硬伤：",
      blocks.join("\n\n"),
      "【全局底线】：封闭题严禁串入实时数据；目录与正文数字严格一致；零草稿修订痕迹与占位符。",
      CRITIC_JSON_FOOTER
    ].join("\n");
  }

  function selectCriticPersona(contractOrOpts, intentText = "", ledger = null) {
    let contract = null;
    const isDirectContract = Boolean(
      contractOrOpts && typeof contractOrOpts === "object" &&
      (contractOrOpts.primaryDomain != null || Array.isArray(contractOrOpts.skillIds) || Array.isArray(contractOrOpts.auditEngines))
    );
    if (isDirectContract) {
      contract = contractOrOpts;
    } else if (contractOrOpts && typeof contractOrOpts === "object" && (contractOrOpts.userQuestion != null || contractOrOpts.factLedger != null || contractOrOpts.activeSkills != null)) {
      contract = contractOrOpts.contract || null;
      intentText = String(contractOrOpts.intentText ?? contractOrOpts.userQuestion ?? intentText ?? "");
      ledger = contractOrOpts.factLedger || ledger;
      if (!contract && Array.isArray(contractOrOpts.activeSkills)) {
        const doms = [...new Set(contractOrOpts.activeSkills.map(s => s?.domain).filter(Boolean))];
        const sIds = contractOrOpts.activeSkills.map(s => s?.id).filter(Boolean);
        contract = { activeDomains: doms, skillIds: sIds, criticPersona: doms.length === 1 && doms[0] === "empirical_academic" ? "academic_referee" : null };
      }
    } else if (contractOrOpts && typeof contractOrOpts === "object") {
      contract = contractOrOpts;
    } else if (typeof contractOrOpts === "string" && Object.hasOwn(CRITIC_PERSONAS, contractOrOpts)) {
      return CRITIC_PERSONAS[contractOrOpts];
    }

    const txt = String(intentText || "");
    const activeDomains = new Set(Array.isArray(contract?.activeDomains) ? contract.activeDomains.filter(d => d && d !== "general") : []);

    // Refine domain signals from actual tools recorded in FactLedger
    if (ledger?.empiricalModels?.length) {
      for (const em of ledger.empiricalModels) {
        if (em.kind === "portfolio_opt" || em.kind === "black_litterman" || em.kind === "yield_curve" || em.kind === "factor_attribution") {
          activeDomains.add("fixed_income_derivatives");
        } else {
          activeDomains.add("empirical_academic");
        }
      }
    } else if (ledger?.hasEmpiricalData?.()) {
      activeDomains.add("empirical_academic");
    }
    if (ledger?.computations?.length) {
      const hasOtherCorpFin = ledger.computations.some(c => ["threeStatement", "dcf", "wacc", "ma", "lbo", "capitalStructure", "capitalBudgeting", "realOptions", "forensic", "dupont", "multiples", "accounting", "peWaterfall", "footballField", "comps", "debtSizing", "sotp", "workingCapital", "eva"].includes(c.kind));
      for (const c of ledger.computations) {
        if (c.kind === "suitability") activeDomains.add("wealth_compliance");
        else if (c.kind === "monteCarlo") {
          const mcMode = String(c.data?.mode || c.args?.mode || "").toLowerCase();
          if (mcMode === "dcf") {
            activeDomains.add("corporate_finance");
          } else {
            // Non-DCF Monte Carlo (option / snowball / portfolio / gbm) belongs to Quant Risk
            if (!hasOtherCorpFin && Array.isArray(contract?.skillIds) && contract.skillIds.every(id => id === "quant-montecarlo-excel")) {
              activeDomains.delete("corporate_finance");
            }
            activeDomains.add("fixed_income_derivatives");
          }
        } else if (["bondPortfolio", "yieldCurve", "yield_curve", "option", "strategy", "snowball", "greeksHedge", "hedge", "portfolio", "portfolio_opt", "black_litterman", "brinson", "factor_attribution", "abs", "fx", "convertible"].includes(c.kind)) activeDomains.add("fixed_income_derivatives");
        else if (["threeStatement", "dcf", "wacc", "ma", "lbo", "capitalStructure", "capitalBudgeting", "realOptions", "forensic", "dupont", "multiples", "accounting", "peWaterfall", "footballField", "comps", "debtSizing", "sotp", "workingCapital", "eva"].includes(c.kind)) activeDomains.add("corporate_finance");
      }
    }
    if (ledger?.hasLiveData?.() && !activeDomains.size) activeDomains.add("equity_research");

    // Infer domain from intentText if still empty
    if (!activeDomains.size && txt) {
      if (/DID|双重差分|平行趋势|2SLS|工具变量|RDD|断点回归|合成控制|Synthetic\s*Control|\bSCM\b|Logit|Probit|PPML|Tobit|truncreg|mlogit|Hausman|BP-?LM|Bartik|ssaggregate|xtsum|PCA|KMO|ARIMA|ARMA|EGARCH|GJR-?GARCH|DCC-?GARCH|McCrary|\bVAR\b|脉冲响应|\bIRF\b|\bFEVD\b|方差分解|分位数回归|Quantile|\bCox\b|生存分析|风险比|Hazard|\bGMM\b|Arellano-?Bond|Blundell-?Bond|xtabond2|Hansen\s*J|Randomization\s*Inference|\britest\b|置换检验|统计功效|\bMDE\b|复现代码|复现包|\.do\b|\.tex\b|Overleaf|Fama-?MacBeth|GRS|GARCH|协整|三线表|审稿|实证回归|CSMAR|DOI/i.test(txt)) activeDomains.add("empirical_academic");
      if (/三表|DCF|WACC|并购|LBO|APV|Hamada|回购|资本预算|MIRR|实物期权|财报排雷|Beneish|Tearsheet|研报|投委会|足球场|Football\s*Field|\bPPA\b|商誉分摊|贡献度分析|可比公司|\bComps\b|债务容量|Debt\s*Sizing|\bTSM\b|库存股法|\bSOTP\b|分部加总|集团折价|\bEVA\b|经济增加值|五因素杜邦|营运资本|借贷基数|\bABL\b|公式\s*Excel|联动\s*Excel|modelWorkbook/i.test(txt)) activeDomains.add("corporate_finance");
      if (/合适|适当性|退休|养老|保本|财富顾问|C[1-5].*R[1-5]|反洗钱|AML|CTR|STR/i.test(txt)) activeDomains.add("wealth_compliance");
      if (/期权|平价|雪球|领口|保护性看跌|DV01|久期|国债期货|Greeks|组合优化|风险平价|Black-?Litterman|有效前沿|收益率曲线|Yield\s*Curve|Z-?Spread|Brinson|Factor\s*Attribution|业绩归因|信息比率|Sortino|Merton|蒙特卡洛|Monte\s*Carlo/i.test(txt) && !/DCF|三表|Excel|工作簿|足球场|可比公司|\bSOTP\b/i.test(txt)) activeDomains.add("fixed_income_derivatives");
    }

    // Map domains to specialized persona
    const mappedPersonas = new Set();
    for (const d of activeDomains) {
      if (d === "empirical_academic" || d === "research") mappedPersonas.add("academic_referee");
      else if (d === "wealth_compliance") mappedPersonas.add("chief_compliance");
      else if (d === "fixed_income_derivatives") mappedPersonas.add("quant_risk");
      else if (d === "corporate_finance" || d === "corpfin" || d === "equity_research" || d === "forensic_audit") mappedPersonas.add("ib_md");
    }

    if (mappedPersonas.size === 1) {
      const pid = [...mappedPersonas][0];
      return CRITIC_PERSONAS[pid];
    }
    if (mappedPersonas.size > 1) {
      return {
        id: "composite",
        label: "综合买方审校",
        title: "高级多领域买方风控与财务审计复核官（Composite Critic）",
        system: buildCompositeCriticSystem([...activeDomains])
      };
    }
    if (contract?.criticPersona && Object.hasOwn(CRITIC_PERSONAS, contract.criticPersona)) {
      return CRITIC_PERSONAS[contract.criticPersona];
    }
    return CRITIC_PERSONAS.composite;
  }

  function getCriticSystem(personaId, activeDomains = []) {
    if (personaId === "composite" && Array.isArray(activeDomains) && activeDomains.length) {
      return buildCompositeCriticSystem(activeDomains);
    }
    return (CRITIC_PERSONAS[personaId] || CRITIC_PERSONAS.composite).system;
  }

  function buildCriticMessages({ userQuestion, deliverable, factLedger, audit, promptOutline }) {
    const ledgerJson = factLedger?.toPromptContext?.(5400) || "（无工具账本记录）";
    const auditWarnTxt = audit?.warnings?.length
      ? audit.warnings.map(w => `- [${w.rule}] ${w.message}`).join("\n")
      : "无";
    const docBody = String(deliverable || "");
    // Keep up to 48,000 chars cleanly; if larger, preserve head + tail evenly
    const maxDocChars = 48000;
    const clippedDoc = docBody.length <= maxDocChars
      ? docBody
      : docBody.slice(0, 32000) + "\n\n...（中段略）...\n\n" + docBody.slice(-15000);
    const outlineTxt = promptOutline ? `\n【原题纲要/约束】\n${clip(promptOutline, 6000)}` : "";
    const content = [
      `【用户任务】\n${clip(userQuestion, 3000)}`,
      outlineTxt,
      `\n【Verified Fact Ledger（工具实算与联网权威事实）】\n${ledgerJson}`,
      `\n【程序化审计提示】\n${auditWarnTxt}`,
      `\n【待交付文稿全文（共 ${docBody.length.toLocaleString()} 字）】\n${clippedDoc}`
    ].filter(Boolean).join("\n");
    return [{ role: "user", content }];
  }

  function parseCriticResponse(rawText, parseLooseJSON) {
    if (!rawText || typeof rawText !== "string") return { passed: true, criticalIssues: [] };
    let obj = null;
    try { obj = parseLooseJSON ? parseLooseJSON(rawText) : JSON.parse(rawText); }
    catch {
      const m = /\{[\s\S]*\}/.exec(rawText);
      if (m) { try { obj = JSON.parse(m[0]); } catch {} }
    }
    if (!obj || typeof obj !== "object") return { passed: true, criticalIssues: [] };
    const issues = Array.isArray(obj.criticalIssues)
      ? obj.criticalIssues
          .filter(x => x && typeof x === "object" && (x.problem || x.fix))
          .slice(0, 8)
          .map(x => ({
            section: clip(x.section || "正文", 60),
            quote: clip(x.quote || "", 120),
            problem: clip(x.problem || "", 260),
            fix: clip(x.fix || "", 260)
          }))
      : [];
    const passed = obj.passed === true || issues.length === 0;
    return { passed, criticalIssues: passed ? [] : issues };
  }

  globalThis.FinHarness = Object.freeze({
    CRITIC_SYSTEM,
    CRITIC_PERSONAS,
    ENGINE_LABELS,
    selectCriticPersona,
    getCriticSystem,
    createFactLedger,
    buildExecutionBlueprint,
    buildRepairPrompt,
    extractMarkdownTables,
    splitSections,
    detectClosedSections,
    auditDocument,
    formatAuditFeedback,
    buildCriticMessages,
    parseCriticResponse
  });
})();
