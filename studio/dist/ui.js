/* Findex UI Primitives & Institutional Financial Visualizations */
(() => {
  "use strict";
  const icon = FinIcon;
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );

  const MARKET_CATS = [
    { id: "core", label: "核心" },
    { id: "cn", label: "A股/港股" },
    { id: "global", label: "全球" },
    { id: "comm", label: "大宗/汇率" },
    { id: "crypto", label: "加密" },
  ];

  const { assets: MARKET_ASSETS } = FinMarket;

  const modules = {
    chat: {
      label: "金融问答",
      short: "问答",
      icon: "chat",
      color: "#2563EB",
      tint: "var(--accent-soft)",
      desc: "概念、公式与算例",
    },
    quant: {
      label: "量化策略",
      short: "量化",
      icon: "quant",
      color: "#0F766E",
      tint: "var(--pos-soft)",
      desc: "指标、回测与样本外验证",
    },
    research: {
      label: "科研助手",
      short: "科研",
      icon: "research",
      color: "#B45309",
      tint: "var(--warn-soft)",
      desc: "研究设计、回归与论文写作",
    },
  };

  const tones = (t) => `--tone:${modules[t].color};--tint:${modules[t].tint}`;
  const toolIcon = (t, s = 16) =>
    `<span class="tool-icon" style="${tones(t)}">${icon(modules[t].icon, s)}</span>`;

  const read = (key, alt) => {
    try {
      return JSON.parse(localStorage.getItem("findex." + key)) ?? alt;
    } catch {
      return alt;
    }
  };
  function write(key, v) {
    try {
      localStorage.setItem("findex." + key, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  }

  const pct = (n, d = 2) => (Number.isFinite(n) ? `${(n * 100).toFixed(d)}%` : "—");
  const num = (n, d = 2) =>
    Number.isFinite(Number(n))
      ? Number(n).toLocaleString("en-US", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        })
      : "—";
  const fmtDate = (ts, opts) =>
    new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", ...opts }).format(new Date(ts));

  /* ---------- Institutional Formatting & Color Helpers ---------- */
  const CHART_COLORS = [
    "var(--chart-1, #1B4332)",
    "var(--chart-2, #B68232)",
    "var(--chart-3, #4F7B66)",
    "var(--chart-4, #C85A32)",
    "var(--chart-5, #5B6D82)",
    "var(--chart-6, #8A6B52)",
  ];
  const POS_COL = "var(--chart-pos, #1B6044)";
  const NEG_COL = "var(--chart-neg, #C85A32)";
  const SAFE_COLOR_RX =
    /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]{3,20}|(?:rgb|rgba|hsl|hsla)\(\s*[\d.%\s,/+-]+\)|var\(--[a-z0-9-]+(?:\s*,\s*(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|[a-z]{3,20}))?\))$/i;
  const safeColor = (c, fallback = CHART_COLORS[0]) => {
    const s = String(c ?? "").trim();
    return s && SAFE_COLOR_RX.test(s) ? s : fallback;
  };

  const labelPx = (s, scale = 1) =>
    [...String(s ?? "")].reduce((acc, ch) => acc + (/[\u3000-\uffff]/.test(ch) ? 10.4 : 6.1), 0) * scale;

  const clipLabel = (s, maxPx, scale = 1) => {
    const str = String(s ?? "").trim();
    if (!str || labelPx(str, scale) <= maxPx) return str;
    let out = "";
    for (const ch of str) {
      if (labelPx(out + ch + "…", scale) > maxPx) break;
      out += ch;
    }
    return (out || str.slice(0, 2)) + "…";
  };

  const smartDigits = (lo, hi, explicit = null) => {
    if (Number.isInteger(explicit) && explicit >= 0) return explicit;
    const span = Math.abs(hi - lo);
    if (!Number.isFinite(span) || span === 0) return 2;
    if (span >= 100) return 0;
    if (span >= 10) return 1;
    if (span >= 1) return 2;
    return 3;
  };

  const fmtTick = (v, digits, unit = "") => {
    if (!Number.isFinite(v)) return "—";
    const clean = Math.abs(v) < 1e-9 ? 0 : v;
    let s = num(clean, clean === 0 ? 0 : digits);
    if (digits > 0 && /\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    return s + unit;
  };

  const stanceTone = (stance) => {
    const s = String(stance || "").trim();
    if (!s) return "is-default";
    if (/看多|超配|增持|买入|强烈推荐|积极|偏多|显著正向|通过|合规|Outperform|Buy|Overweight|Bullish|Long/i.test(s)) return "is-bull";
    if (/看空|低配|减持|卖出|回避|警惕|偏空|显著负向|不通过|违规|拒绝|Underperform|Sell|Underweight|Bearish|Short|Avoid/i.test(s)) return "is-bear";
    if (/中性|标配|持有|观望|均衡|谨慎|边际|待验证|Hold|Neutral|Equal|Watch/i.test(s)) return "is-neutral";
    return "is-default";
  };

  /* ---------- Interactive Line / Area / Grouped Bar Chart ---------- */
  function plot(
    series,
    labels,
    {
      w = 640,
      h = 216,
      unit = "",
      digits = null,
      bar = false,
      area = true,
      steps = 4,
      splitIndex = null,
      splitLabel = "OOS",
      signals = null,
      zeroLine = false,
      referenceLine = null,
      colors = CHART_COLORS,
    } = {}
  ) {
    const vals = series.flatMap((s) => s.values).filter(Number.isFinite);
    if (!vals.length) return "";
    const right = 18,
      top = bar ? 22 : 16,
      bottom = 28;
    let lo = Math.min(...vals),
      hi = Math.max(...vals);
    if (referenceLine != null && Number.isFinite(Number(referenceLine.value ?? referenceLine))) {
      const rv = Number(referenceLine.value ?? referenceLine);
      lo = Math.min(lo, rv);
      hi = Math.max(hi, rv);
    }
    if (zeroLine || bar) {
      lo = Math.min(0, lo);
      hi = Math.max(0, hi);
    }
    const pad = (hi - lo) * 0.12 || Math.max(Math.abs(hi) * 0.04, 0.1);
    lo = bar && lo === 0 ? 0 : lo - pad;
    hi = hi + pad;
    const d = smartDigits(lo, hi, digits);
    const tickLabels = Array.from({ length: steps + 1 }, (_, i) =>
      fmtTick(lo + ((hi - lo) * i) / steps, d, unit)
    );
    const left = Math.max(54, Math.min(120, Math.ceil(Math.max(...tickLabels.map((t) => labelPx(t))) + 14)));
    const plotW = w - left - right;
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const x = (i) =>
      left +
      plotW *
        (bar ? (i + 0.5) / Math.max(labels.length, 1) : i / Math.max(labels.length - 1, 1));
    const y = (v) => top + ((hi - v) / (hi - lo)) * (h - top - bottom);

    let grid = "";
    for (let i = 0; i <= steps; i++) {
      const v = lo + ((hi - lo) * i) / steps;
      const yy = y(v);
      grid += `<line x1="${left}" x2="${w - right}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="svg-grid"/>`;
      grid += `<text x="${left - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="svg-axis">${esc(tickLabels[i])}</text>`;
    }
    if ((zeroLine || bar) && lo < 0 && hi > 0) {
      const y0 = y(0).toFixed(1);
      grid += `<line x1="${left}" x2="${w - right}" y1="${y0}" y2="${y0}" class="svg-zero"/>`;
    }

    let overlay = "";
    if (referenceLine != null && Number.isFinite(Number(referenceLine.value ?? referenceLine))) {
      const rv = Number(referenceLine.value ?? referenceLine);
      const ry = y(rv);
      const rLab = typeof referenceLine === "object" && referenceLine.label ? referenceLine.label : fmtTick(rv, d, unit);
      overlay += `<line x1="${left}" x2="${w - right}" y1="${ry.toFixed(1)}" y2="${ry.toFixed(1)}" stroke="var(--desk-gold, #B68232)" stroke-dasharray="4 3" stroke-width="1.2" opacity=".8"/>`;
      overlay += `<text x="${(w - right - 2).toFixed(1)}" y="${Math.max(top + 10, ry - 4).toFixed(1)}" text-anchor="end" class="svg-tag" fill="var(--desk-gold, #B68232)">${esc(rLab)}</text>`;
    }

    // Optional In-Sample / Out-of-Sample vertical split shading
    if (splitIndex != null && splitIndex > 0 && splitIndex < labels.length) {
      const sx = x(splitIndex);
      overlay += `<rect x="${sx.toFixed(1)}" y="${top}" width="${Math.max(0, w - right - sx).toFixed(1)}" height="${h - top - bottom}" fill="var(--accent)" opacity=".05"/>`;
      overlay += `<line x1="${sx.toFixed(1)}" x2="${sx.toFixed(1)}" y1="${top}" y2="${h - bottom}" stroke="var(--accent)" stroke-dasharray="4 3" stroke-width="1.2" opacity=".7"/>`;
      overlay += `<text x="${Math.min(w - right - 4, sx + 5).toFixed(1)}" y="${top + 11}" class="svg-tag" fill="var(--accent)">${esc(splitLabel)}</text>`;
    }

    let data = "";
    const nSeries = series.length;
    const totalBars = bar ? nSeries * labels.length : 0;
    const showBarVals = bar && totalBars > 0 && totalBars <= 12;

    series.forEach((s, index) => {
      const defCol = safeColor(colors[index % colors.length], CHART_COLORS[index % CHART_COLORS.length]);
      const color = safeColor(s.color, defCol);
      if (bar) {
        const stepW = plotW / Math.max(labels.length, 1);
        const groupW = stepW * (nSeries > 1 ? 0.72 : 0.56);
        const gap = nSeries > 1 ? Math.min(3, groupW * 0.08) : 0;
        const bw = Math.max(4, Math.min(44, (groupW - gap * (nSeries - 1)) / nSeries));
        const totalGroupW = bw * nSeries + gap * (nSeries - 1);
        s.values.forEach((v, i) => {
          if (!Number.isFinite(v)) return;
          const bx = x(i) - totalGroupW / 2 + index * (bw + gap);
          const by = Math.min(y(0), y(v));
          const bh = Math.max(2, Math.abs(y(v) - y(0)));
          const barColor =
            nSeries === 1 && s.signColor
              ? v >= 0
                ? POS_COL
                : NEG_COL
              : color;
          const valTxt = fmtTick(v, d, unit);
          data += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${barColor}" opacity=".9"><title>${esc(labels[i])} · ${esc(s.name)}: ${esc(valTxt)}</title></rect>`;
          if (showBarVals && bw >= 16) {
            const ly = v >= 0 ? Math.max(12, by - 5) : Math.min(h - bottom - 3, by + bh + 10);
            data += `<text x="${(bx + bw / 2).toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" class="svg-val" fill="${barColor}">${esc(valTxt)}</text>`;
          }
        });
      } else {
        let pts = "";
        let firstIdx = -1,
          lastIdx = -1;
        s.values.forEach((v, i) => {
          if (!Number.isFinite(v)) return;
          if (firstIdx < 0) firstIdx = i;
          lastIdx = i;
          pts += (pts ? " L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1);
        });
        if (!pts) return;
        if (area && index === 0 && nSeries === 1 && firstIdx !== lastIdx) {
          data += `<path d="${pts} L${x(lastIdx).toFixed(1)} ${h - bottom} L${x(firstIdx).toFixed(1)} ${h - bottom} Z" fill="url(#${id})"/>`;
        }
        const dash = s.dashed ? ' stroke-dasharray="5 3"' : "";
        data += `<path d="${pts}" fill="none" stroke="${color}" stroke-width="${index === 0 ? 2.1 : 1.7}"${dash} vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`;
        if (labels.length <= 16) {
          s.values.forEach((v, i) => {
            if (!Number.isFinite(v)) return;
            data += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.8" fill="${color}" stroke="var(--desk-field, #fffefa)" stroke-width="1.2"><title>${esc(labels[i])} · ${esc(s.name)}: ${esc(fmtTick(v, d, unit))}</title></circle>`;
          });
        } else if (lastIdx >= 0) {
          const lx = x(lastIdx),
            ly = y(s.values[lastIdx]);
          data += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.4" fill="${color}" stroke="var(--desk-field, #fffefa)" stroke-width="1.4"><title>${esc(labels[lastIdx])} · ${esc(s.name)}: ${esc(fmtTick(s.values[lastIdx], d, unit))}</title></circle>`;
        }
      }
    });

    // Optional Buy / Sell / Stop trade markers
    if (Array.isArray(signals) && signals.length && series[0]) {
      const vals0 = series[0].values;
      const stepSkip = Math.max(1, Math.ceil(signals.length / 40));
      signals.forEach((sig, k) => {
        if (k % stepSkip !== 0) return;
        const idx = sig.plotIdx ?? sig.idx;
        if (idx < 0 || idx >= vals0.length) return;
        const cx = x(idx).toFixed(1);
        const cy = y(vals0[idx]).toFixed(1);
        const col =
          sig.type === "buy" ? POS_COL : sig.type === "stop" ? "var(--desk-gold, #b57424)" : NEG_COL;
        data += `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${col}" stroke="var(--desk-field, #fffefa)" stroke-width="1.2"><title>${esc(sig.date)} · ${sig.type === "buy" ? "买入" : sig.type === "stop" ? "止损平仓" : sig.type === "short" ? "做空" : "平仓"}</title></circle>`;
      });
    }

    if (bar && labels.length <= 10) {
      const maxSlotPx = Math.max(36, plotW / Math.max(labels.length, 1) - 6);
      labels.forEach((lb, i) => {
        const shown = clipLabel(lb, maxSlotPx);
        grid += `<text x="${x(i).toFixed(1)}" y="${h - 7}" text-anchor="middle" class="svg-axis"><title>${esc(lb)}</title>${esc(shown)}</text>`;
      });
    } else {
      const maxLab = Math.max(34, ...labels.slice(0, 20).map((l) => labelPx(l)));
      const tickCount = Math.min(labels.length, Math.max(2, Math.min(6, Math.floor(plotW / (maxLab + 14)))));
      const ticks = [
        ...new Set(
          Array.from({ length: tickCount }, (_, i) =>
            Math.round(((labels.length - 1) * i) / Math.max(tickCount - 1, 1))
          )
        ),
      ];
      ticks.forEach((i, j) => {
        const anchor = !bar && j === 0 ? "start" : !bar && j === ticks.length - 1 ? "end" : "middle";
        const shown = clipLabel(labels[i], Math.max(54, plotW / Math.max(ticks.length, 1) - 6));
        grid += `<text x="${x(i).toFixed(1)}" y="${h - 7}" text-anchor="${anchor}" class="svg-axis"><title>${esc(labels[i])}</title>${esc(shown)}</text>`;
      });
    }

    const c0 = safeColor(series[0]?.color, safeColor(colors[0], CHART_COLORS[0]));
    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(series.map((s) => s.name).join("、"))}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c0}" stop-opacity=".18"/><stop offset="1" stop-color="${c0}" stop-opacity="0"/></linearGradient></defs>${overlay}${grid}${data}</svg>`;
  }

  /* ---------- Waterfall Attribution Chart ---------- */
  function plotWaterfall(items, { w = 640, h = 216, unit = "%", digits = null } = {}) {
    if (!items?.length) return "";
    const right = 18,
      top = 24,
      bottom = 32;
    let running = 0;
    const bars = items.map((it) => {
      if (it.total) {
        return { ...it, start: 0, end: it.value };
      }
      const start = running;
      running += it.value;
      return { ...it, start, end: running };
    });
    const pts = bars.flatMap((b) => [b.start, b.end, 0]);
    let lo = Math.min(...pts),
      hi = Math.max(...pts);
    const pad = (hi - lo) * 0.18 || 1;
    lo = lo >= 0 ? 0 : lo - pad;
    hi += pad;
    const d = smartDigits(lo, hi, digits);
    const tickLabels = Array.from({ length: 4 }, (_, i) => fmtTick(lo + ((hi - lo) * i) / 3, d, unit));
    const left = Math.max(54, Math.min(120, Math.ceil(Math.max(...tickLabels.map((t) => labelPx(t))) + 14)));
    const y = (v) => top + ((hi - v) / (hi - lo)) * (h - top - bottom);
    const stepW = (w - left - right) / bars.length;
    const bw = Math.min(46, Math.max(12, stepW * 0.54));

    let svg = "";
    for (let i = 0; i <= 3; i++) {
      const v = lo + ((hi - lo) * i) / 3;
      const yy = y(v);
      svg += `<line x1="${left}" x2="${w - right}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="svg-grid"/>`;
      svg += `<text x="${left - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="svg-axis">${esc(tickLabels[i])}</text>`;
    }
    svg += `<line x1="${left}" x2="${w - right}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" class="svg-zero"/>`;

    bars.forEach((b, i) => {
      const cx = left + stepW * (i + 0.5);
      const yTop = Math.min(y(b.start), y(b.end));
      const bh = Math.max(2.5, Math.abs(y(b.end) - y(b.start)));
      const fill = b.total ? "var(--chart-5, #5B6D82)" : b.value >= 0 ? POS_COL : NEG_COL;
      const valTxt = `${b.value >= 0 && !b.total ? "+" : ""}${fmtTick(b.value, d, unit)}`;
      svg += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${fill}" opacity=".9"><title>${esc(b.label)}: ${esc(valTxt)}</title></rect>`;
      const rawLy = b.value >= 0 || b.total ? yTop - 6 : yTop + bh + 11;
      const labelY = Math.max(12, Math.min(h - bottom - 3, rawLy));
      svg += `<text x="${cx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" class="svg-val" fill="${fill}">${esc(valTxt)}</text>`;
      const shownLab = clipLabel(b.label, Math.max(32, stepW - 6));
      svg += `<text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" class="svg-axis"><title>${esc(b.label)}</title>${esc(shownLab)}</text>`;
      if (i < bars.length - 1 && !bars[i + 1].total) {
        const yConn = y(b.end).toFixed(1);
        svg += `<line x1="${(cx + bw / 2).toFixed(1)}" x2="${(cx + stepW - bw / 2).toFixed(1)}" y1="${yConn}" y2="${yConn}" stroke="var(--desk-line, #cbd0c5)" stroke-dasharray="2 2"/>`;
      }
    });
    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="收益归因瀑布图">${svg}</svg>`;
  }

  /* ---------- Markowitz Efficient Frontier / XY Curve ---------- */
  function plotFrontier(points, currentIdx = -1, { w = 640, h = 210, xLabel = "风险 σ (%)", yLabel = "预期收益 (%)" } = {}) {
    if (!points?.length) return "";
    const left = 56,
      right = 20,
      top = 18,
      bottom = 30;
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    let minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const px = (maxX - minX) * 0.12 || 1,
      py = (maxY - minY) * 0.14 || 1;
    minX = Math.max(0, minX - px);
    maxX += px;
    minY -= py;
    maxY += py;
    const fx = (v) => left + ((v - minX) / (maxX - minX)) * (w - left - right);
    const fy = (v) => top + ((maxY - v) / (maxY - minY)) * (h - top - bottom);

    let svg = "";
    for (let i = 0; i <= 3; i++) {
      const v = minY + ((maxY - minY) * i) / 3;
      const yy = fy(v);
      svg += `<line x1="${left}" x2="${w - right}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="svg-grid"/>`;
      svg += `<text x="${left - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="svg-axis">${num(v, 1)}%</text>`;
    }
    for (let i = 0; i <= 3; i++) {
      const v = minX + ((maxX - minX) * i) / 3;
      svg += `<text x="${fx(v).toFixed(1)}" y="${h - 8}" text-anchor="middle" class="svg-axis">${num(v, 1)}%</text>`;
    }
    const d = points
      .map((p, i) => (i ? "L" : "M") + fx(p.x).toFixed(1) + " " + fy(p.y).toFixed(1))
      .join(" ");
    svg += `<path d="${d}" fill="none" stroke="${CHART_COLORS[0]}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    const p0 = points[0],
      pN = points[points.length - 1];
    svg += `<circle cx="${fx(p0.x).toFixed(1)}" cy="${fy(p0.y).toFixed(1)}" r="3.5" fill="var(--desk-dim, #666e62)"/>`;
    svg += `<circle cx="${fx(pN.x).toFixed(1)}" cy="${fy(pN.y).toFixed(1)}" r="3.5" fill="var(--desk-dim, #666e62)"/>`;
    if (currentIdx >= 0 && points[currentIdx]) {
      const cur = points[currentIdx];
      const cx = fx(cur.x),
        cy = fy(cur.y);
      svg += `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" y2="${h - bottom}" stroke="${CHART_COLORS[1]}" stroke-dasharray="3 3" opacity=".7"/>`;
      svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.5" fill="${CHART_COLORS[1]}" opacity=".2"/>`;
      svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.8" fill="${CHART_COLORS[1]}" stroke="var(--desk-field, #fffefa)" stroke-width="1.5"><title>${esc(cur.label || "")}</title></circle>`;
    }
    svg += `<text x="${w - right}" y="${top + 8}" text-anchor="end" class="svg-axis">${esc(xLabel)} → / ↑ ${esc(yLabel)}</text>`;
    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="组合有效前沿图">${svg}</svg>`;
  }

  /* ---------- Institutional Scatter / Peer Comps / Risk-Return Plot ---------- */
  function plotScatter(
    pointsOrSeries,
    {
      w = 640,
      h = 236,
      xLabel = "X",
      yLabel = "Y",
      xUnit = "",
      yUnit = "",
      fittedLine = null,
      quadrants = null,
      colors = CHART_COLORS,
    } = {}
  ) {
    const flat = [];
    const groupColor = new Map();
    let nextG = 0;
    const colorFor = (group, explicit) => {
      const key = String(group || "");
      if (!groupColor.has(key)) {
        const idx = nextG++;
        groupColor.set(key, safeColor(colors[idx % colors.length], CHART_COLORS[idx % CHART_COLORS.length]));
      }
      const base = groupColor.get(key);
      return explicit ? safeColor(explicit, base) : base;
    };

    if (Array.isArray(pointsOrSeries) && pointsOrSeries.length && Array.isArray(pointsOrSeries[0]?.points)) {
      pointsOrSeries.forEach((s, si) => {
        const col = safeColor(s.color, safeColor(colors[si % colors.length], CHART_COLORS[si % CHART_COLORS.length]));
        (s.points || []).forEach((p) => {
          const x = Number(p.x),
            y = Number(p.y);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          flat.push({
            x,
            y,
            label: p.label ? String(p.label) : "",
            group: s.name || "",
            color: safeColor(p.color, col),
            highlight: Boolean(p.highlight),
            r: Number(p.r) || 0,
          });
        });
      });
    } else if (Array.isArray(pointsOrSeries)) {
      const hiCol = safeColor(colors[1], CHART_COLORS[1]);
      pointsOrSeries.forEach((p) => {
        const x = Number(p?.x),
          y = Number(p?.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        flat.push({
          x,
          y,
          label: p.label ? String(p.label) : "",
          group: p.group ? String(p.group) : "",
          color: p.highlight ? safeColor(p.color, hiCol) : colorFor(p.group || "default", p.color),
          highlight: Boolean(p.highlight),
          r: Number(p.r) || 0,
        });
      });
    }
    if (!flat.length) return "";

    const xs = flat.map((p) => p.x),
      ys = flat.map((p) => p.y);
    let minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const hasLabels = flat.some((p) => p.label);
    const spanX = maxX - minX || Math.abs(maxX) * 0.2 || 1;
    const spanY = maxY - minY || Math.abs(maxY) * 0.2 || 1;
    minX -= spanX * 0.12;
    maxX += spanX * (hasLabels ? 0.18 : 0.12);
    minY -= spanY * 0.14;
    maxY += spanY * 0.16;

    const dx = smartDigits(minX, maxX);
    const dy = smartDigits(minY, maxY);
    const yTicks = Array.from({ length: 4 }, (_, i) => minY + ((maxY - minY) * i) / 3);
    const yTickLabs = yTicks.map((v) => fmtTick(v, dy, yUnit));
    const left = Math.max(54, Math.min(116, Math.ceil(Math.max(...yTickLabs.map((t) => labelPx(t))) + 14)));
    const right = 22,
      top = 24,
      bottom = 38;
    const fx = (v) => left + ((v - minX) / (maxX - minX)) * (w - left - right);
    const fy = (v) => top + ((maxY - v) / (maxY - minY)) * (h - top - bottom);

    let svg = "";
    yTicks.forEach((vy, i) => {
      const yy = fy(vy);
      svg += `<line x1="${left}" x2="${w - right}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="svg-grid"/>`;
      svg += `<text x="${left - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="svg-axis">${esc(yTickLabs[i])}</text>`;
    });
    for (let i = 0; i <= 3; i++) {
      const vx = minX + ((maxX - minX) * i) / 3;
      const xx = fx(vx);
      svg += `<line x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${top}" y2="${h - bottom}" class="svg-grid" opacity=".55"/>`;
      svg += `<text x="${xx.toFixed(1)}" y="${h - 21}" text-anchor="middle" class="svg-axis">${esc(fmtTick(vx, dx, xUnit))}</text>`;
    }
    svg += `<text x="${left}" y="13" text-anchor="start" class="svg-axis" font-weight="600">↑ ${esc(yLabel)}</text>`;
    svg += `<text x="${((left + w - right) / 2).toFixed(1)}" y="${h - 5}" text-anchor="middle" class="svg-axis" font-weight="600">${esc(xLabel)} →</text>`;

    // Quadrant medians for labeled peer comps / portfolio maps
    const useQuadrants = quadrants === true || (quadrants !== false && hasLabels && flat.length >= 4 && flat.length <= 28);
    if (useQuadrants) {
      const sortedX = [...xs].sort((a, b) => a - b);
      const sortedY = [...ys].sort((a, b) => a - b);
      const medX = sortedX[Math.floor(sortedX.length / 2)];
      const medY = sortedY[Math.floor(sortedY.length / 2)];
      svg += `<line x1="${fx(medX).toFixed(1)}" x2="${fx(medX).toFixed(1)}" y1="${top}" y2="${h - bottom}" stroke="var(--desk-dim, #666e62)" stroke-dasharray="3 3" stroke-width="1" opacity=".55"/>`;
      svg += `<line x1="${left}" x2="${w - right}" y1="${fy(medY).toFixed(1)}" y2="${fy(medY).toFixed(1)}" stroke="var(--desk-dim, #666e62)" stroke-dasharray="3 3" stroke-width="1" opacity=".55"/>`;
    }

    const useFitted = fittedLine === true || (fittedLine !== false && !hasLabels && flat.length >= 4);
    if (useFitted && flat.length >= 3) {
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let sxy = 0,
        sxx = 0;
      for (let i = 0; i < flat.length; i++) {
        sxy += (xs[i] - mx) * (ys[i] - my);
        sxx += (xs[i] - mx) ** 2;
      }
      if (sxx > 0) {
        const slope = sxy / sxx,
          intercept = my - slope * mx;
        const x1 = Math.min(...xs),
          x2 = Math.max(...xs);
        const y1 = intercept + slope * x1,
          y2 = intercept + slope * x2;
        svg += `<line x1="${fx(x1).toFixed(1)}" y1="${fy(y1).toFixed(1)}" x2="${fx(x2).toFixed(1)}" y2="${fy(y2).toFixed(1)}" stroke="${CHART_COLORS[1]}" stroke-width="1.8" stroke-dasharray="5 3" stroke-linecap="round" opacity=".85"/>`;
      }
    }

    const thin = flat.length > 260 ? flat.filter((_, i) => i % Math.ceil(flat.length / 260) === 0) : flat;
    const placedBoxes = [];
    const overlaps = (b) =>
      placedBoxes.some((o) => !(b.x2 < o.x1 || b.x1 > o.x2 || b.y2 < o.y1 || b.y1 > o.y2));

    // Render regular points first, highlighted points on top; reserve dot boxes so labels never touch neighboring dots
    const ordered = [...thin].sort((a, b) => Number(a.highlight) - Number(b.highlight));
    ordered.forEach((p) => {
      const cx = fx(p.x),
        cy = fy(p.y);
      const r = p.r > 0 ? Math.max(3, Math.min(11, p.r)) : p.highlight ? 5.2 : hasLabels ? 4.2 : 3;
      placedBoxes.push({ x1: cx - r - 2.5, x2: cx + r + 2.5, y1: cy - r - 2.5, y2: cy + r + 2.5 });
      const tip = `${p.label ? p.label + " · " : ""}${xLabel}: ${fmtTick(p.x, dx, xUnit)}, ${yLabel}: ${fmtTick(p.y, dy, yUnit)}`;
      if (p.highlight) {
        svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r + 4).toFixed(1)}" fill="${p.color}" fill-opacity=".18"/>`;
      }
      svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.color}" fill-opacity="${hasLabels || p.highlight ? ".9" : ".52"}" stroke="var(--desk-field, #fffefa)" stroke-width="1.3"><title>${esc(tip)}</title></circle>`;
    });

    if (hasLabels && thin.length <= 30) {
      // Place highlighted labels first so target stocks / optimal portfolios always win label slots
      const labelPts = [...thin].filter((p) => p.label).sort((a, b) => Number(b.highlight) - Number(a.highlight));
      labelPts.forEach((p) => {
        const cx = fx(p.x),
          cy = fy(p.y);
        const text = clipLabel(p.label, 96);
        const tw = labelPx(text) + 4;
        const th = 12;
        const r = p.highlight ? 7 : 5.5;
        const candidates = [
          { x: cx + r + 2, y: cy + 3.5, anchor: "start", x1: cx + r + 2, x2: cx + r + 2 + tw, y1: cy - 8, y2: cy + 5 },
          { x: cx - r - 2, y: cy + 3.5, anchor: "end", x1: cx - r - 2 - tw, x2: cx - r - 2, y1: cy - 8, y2: cy + 5 },
          { x: cx, y: cy - r - 4, anchor: "middle", x1: cx - tw / 2, x2: cx + tw / 2, y1: cy - r - 4 - th, y2: cy - r - 2 },
          { x: cx, y: cy + r + 11, anchor: "middle", x1: cx - tw / 2, x2: cx + tw / 2, y1: cy + r + 1, y2: cy + r + 13 },
        ];
        const fit = candidates.find(
          (c) => c.x1 >= left + 1 && c.x2 <= w - right - 1 && c.y1 >= top + 1 && c.y2 <= h - bottom - 1 && !overlaps(c)
        );
        if (fit || p.highlight) {
          const chosen = fit || candidates[0];
          const clampedX = Math.max(left + 4, Math.min(w - right - 4, chosen.x));
          const clampedY = Math.max(top + 11, Math.min(h - bottom - 4, chosen.y));
          placedBoxes.push(chosen);
          svg += `<text x="${clampedX.toFixed(1)}" y="${clampedY.toFixed(1)}" text-anchor="${chosen.anchor}" class="svg-val${p.highlight ? " is-strong" : ""}" fill="${p.highlight ? p.color : "var(--desk-ink, #191D1A)"}">${esc(text)}</text>`;
        }
      });
    }

    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="散点分布图">${svg}</svg>`;
  }

  /* ---------- Institutional Multi-Factor Radar Scorecard ---------- */
  function plotRadar(
    axes,
    series,
    { w = 560, h = 290, max = null, levels = 5, unit = "", colors = CHART_COLORS } = {}
  ) {
    if (!Array.isArray(axes) || axes.length < 3 || !Array.isArray(series) || !series.length) return "";
    const n = axes.length;
    const allVals = series.flatMap((s) => s.values).filter(Number.isFinite);
    if (!allVals.length) return "";
    const rawMax = Math.max(...allVals, 0);
    const scaleMax =
      Number.isFinite(Number(max)) && Number(max) > 0
        ? Number(max)
        : rawMax <= 1
          ? 1
          : rawMax <= 5
            ? 5
            : rawMax <= 10
              ? 10
              : rawMax <= 100
                ? 100
                : Math.ceil(rawMax * 1.15);

    const cx = w / 2,
      cy = h / 2 + 4;
    const R = Math.min(w * 0.25, h * 0.35);
    const angle = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
    const pt = (i, frac) => [cx + Math.cos(angle(i)) * R * frac, cy + Math.sin(angle(i)) * R * frac];

    let svg = "";
    // Concentric rings
    for (let lv = 1; lv <= levels; lv++) {
      const frac = lv / levels;
      const ringPts = Array.from({ length: n }, (_, i) => pt(i, frac).map((c) => c.toFixed(1)).join(",")).join(" ");
      svg += `<polygon points="${ringPts}" fill="none" class="svg-grid"/>`;
      const ringVal = fmtTick(scaleMax * frac, scaleMax <= 5 ? 1 : 0, unit);
      svg += `<text x="${(cx + 4).toFixed(1)}" y="${(cy - R * frac + 3).toFixed(1)}" class="svg-axis" opacity=".75">${esc(ringVal)}</text>`;
    }

    // Radial spokes + axis labels
    const singleSeries = series.length === 1;
    axes.forEach((ax, i) => {
      const a = angle(i);
      const [ex, ey] = pt(i, 1);
      svg += `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" class="svg-grid"/>`;
      const cosA = Math.cos(a),
        sinA = Math.sin(a);
      const lx = cx + cosA * (R + 18);
      const ly = cy + sinA * (R + 16);
      const anchor = cosA > 0.2 ? "start" : cosA < -0.2 ? "end" : "middle";
      const dy = sinA > 0.55 ? 10 : sinA < -0.55 ? -4 : 3.5;
      const maxLabPx = anchor === "middle" ? 140 : Math.max(70, (anchor === "start" ? w - lx : lx) - 10);
      const cleanAx = clipLabel(ax, maxLabPx);
      const scoreSuffix = singleSeries && Number.isFinite(series[0].values[i]) ? ` ${fmtTick(series[0].values[i], scaleMax <= 5 ? 1 : 0, unit)}` : "";
      svg += `<text x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" class="svg-axis is-radar-label"><title>${esc(ax)}</title>${esc(cleanAx)}${scoreSuffix ? `<tspan class="svg-radar-score">${esc(scoreSuffix)}</tspan>` : ""}</text>`;
    });

    // Data polygons
    series.forEach((s, si) => {
      const col = safeColor(s.color, safeColor(colors[si % colors.length], CHART_COLORS[si % CHART_COLORS.length]));
      const coords = axes.map((_, i) => {
        const v = Number.isFinite(s.values[i]) ? Math.max(0, Math.min(scaleMax, s.values[i])) : 0;
        return pt(i, v / scaleMax);
      });
      const poly = coords.map((c) => c.map((k) => k.toFixed(1)).join(",")).join(" ");
      svg += `<polygon points="${poly}" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`;
      coords.forEach(([vx, vy], i) => {
        const rawV = s.values[i];
        svg += `<circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="3.3" fill="${col}" stroke="var(--desk-field, #fffefa)" stroke-width="1.4"><title>${esc(axes[i])} · ${esc(s.name)}: ${esc(fmtTick(rawV, scaleMax <= 5 ? 1 : 0, unit))}</title></circle>`;
      });
    });

    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="多维投研雷达图">${svg}</svg>`;
  }

  /* ---------- Placebo / Tail Distribution Histogram ---------- */
  function plotHistogram(values, refVal = null, { w = 640, h = 180, bins = 22, refLabel = "真实估计 β", tailShade = false } = {}) {
    if (!values?.length) return "";
    const left = 44,
      right = 18,
      top = 18,
      bottom = 26;
    let lo = Math.min(...values, refVal ?? Infinity);
    let hi = Math.max(...values, refVal ?? -Infinity);
    const span = hi - lo || 1;
    lo -= span * 0.08;
    hi += span * 0.08;
    const step = (hi - lo) / bins;
    const counts = Array(bins).fill(0);
    values.forEach((v) => {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / step)));
      counts[idx]++;
    });
    const maxC = Math.max(...counts, 1);
    const fx = (v) => left + ((v - lo) / (hi - lo)) * (w - left - right);
    const fy = (c) => top + (1 - c / maxC) * (h - top - bottom);

    let svg = "";
    const bw = (w - left - right) / bins;
    counts.forEach((c, i) => {
      const mid = lo + (i + 0.5) * step;
      const isTail = tailShade && refVal != null && mid <= refVal;
      const bx = left + i * bw + 1;
      const by = fy(c);
      const bh = Math.max(0, h - bottom - by);
      svg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${isTail ? NEG_COL : CHART_COLORS[0]}" opacity="${isTail ? ".75" : ".32"}"/>`;
    });

    [0, 0.5, 1].forEach((k) => {
      const v = lo + (hi - lo) * k;
      svg += `<text x="${fx(v).toFixed(1)}" y="${h - 6}" text-anchor="middle" class="svg-axis">${num(v, 3)}</text>`;
    });

    if (refVal != null && Number.isFinite(refVal)) {
      const rx = fx(refVal);
      svg += `<line x1="${rx.toFixed(1)}" x2="${rx.toFixed(1)}" y1="${top}" y2="${h - bottom}" stroke="${NEG_COL}" stroke-width="2" stroke-dasharray="4 3"/>`;
      const anchor = rx > w * 0.72 ? "end" : "start";
      const tx = anchor === "end" ? rx - 6 : rx + 6;
      svg += `<text x="${tx.toFixed(1)}" y="${top + 10}" text-anchor="${anchor}" class="svg-val" fill="${NEG_COL}">${esc(refLabel)} (${num(refVal, 3)})</text>`;
    }
    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="分布检验直方图">${svg}</svg>`;
  }

  /* ---------- Regression Coefficient Forest Plot ---------- */
  function plotForest(items, { w = 640, rowH = 34, unit = "" } = {}) {
    if (!items?.length) return "";
    const top = 14,
      bottom = 28;
    const h = top + bottom + items.length * rowH;
    const vals = items.flatMap((it) => [it.lo, it.hi, 0]);
    let lo = Math.min(...vals),
      hi = Math.max(...vals);
    const pad = (hi - lo) * 0.14 || 0.5;
    lo -= pad;
    hi += pad;
    const d = smartDigits(lo, hi);
    const maxLabPx = Math.max(...items.map((it) => labelPx(it.label)));
    const left = Math.max(92, Math.min(200, Math.ceil(maxLabPx + 18)));
    const valTexts = items.map((it) => `${num(it.coef, Math.min(3, Math.max(2, d)))}${unit}${it.stars || ""}`);
    const maxValPx = Math.max(...valTexts.map((t) => labelPx(t)));
    const right = Math.max(68, Math.min(114, Math.ceil(maxValPx + 18)));
    const fx = (v) => left + ((v - lo) / (hi - lo)) * (w - left - right);

    let svg = "";
    const x0 = fx(0).toFixed(1);
    svg += `<line x1="${x0}" x2="${x0}" y1="${top}" y2="${h - bottom}" class="svg-zero" stroke-dasharray="3 3"/>`;

    items.forEach((it, i) => {
      const cy = top + rowH * (i + 0.5);
      const sig = it.lo > 0 || it.hi < 0;
      const col = sig ? CHART_COLORS[0] : "var(--desk-dim, #525953)";
      const shownLab = clipLabel(it.label, left - 16);
      svg += `<line x1="${left}" x2="${w - right}" y1="${(top + rowH * (i + 1)).toFixed(1)}" y2="${(top + rowH * (i + 1)).toFixed(1)}" class="svg-grid" opacity=".4"/>`;
      svg += `<text x="${left - 10}" y="${(cy + 3.8).toFixed(1)}" text-anchor="end" class="svg-axis"><title>${esc(it.label)}</title>${esc(shownLab)}</text>`;
      svg += `<line x1="${fx(it.lo).toFixed(1)}" x2="${fx(it.hi).toFixed(1)}" y1="${cy.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="2"/>`;
      svg += `<line x1="${fx(it.lo).toFixed(1)}" x2="${fx(it.lo).toFixed(1)}" y1="${(cy - 4.5).toFixed(1)}" y2="${(cy + 4.5).toFixed(1)}" stroke="${col}" stroke-width="1.5"/>`;
      svg += `<line x1="${fx(it.hi).toFixed(1)}" x2="${fx(it.hi).toFixed(1)}" y1="${(cy - 4.5).toFixed(1)}" y2="${(cy + 4.5).toFixed(1)}" stroke="${col}" stroke-width="1.5"/>`;
      svg += `<circle cx="${fx(it.coef).toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="${sig ? col : "var(--desk-field, #fffefa)"}" stroke="${col}" stroke-width="1.8"><title>${esc(it.label)}: ${num(it.coef, 4)} [${num(it.lo, 4)}, ${num(it.hi, 4)}]</title></circle>`;
      svg += `<text x="${(w - right + 8).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" class="svg-val" fill="${col}">${esc(valTexts[i])}</text>`;
    });

    const tickVals = [lo, 0, hi];
    tickVals.forEach((v, idx) => {
      const xv = fx(v);
      if (idx === 1 && (Math.abs(xv - fx(lo)) < 36 || Math.abs(fx(hi) - xv) < 36)) return;
      svg += `<text x="${xv.toFixed(1)}" y="${h - 7}" text-anchor="middle" class="svg-axis">${esc(fmtTick(v, d, unit))}</text>`;
    });
    return `<svg class="plot-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="回归系数置信区间森林图">${svg}</svg>`;
  }

  /* ---------- Interactive 2D Heatmap (HTML Grid for crisp click & hover) ---------- */
  function renderHeatmap(grid, { valueKey = "sharpe", format = (v) => num(v, 2), activeX = null, activeY = null, clickable = false, dataAttr = "data-heat" } = {}) {
    if (!grid?.xs?.length || !grid?.ys?.length) return "";
    const cellMap = new Map();
    const vals = [];
    grid.cells.forEach((c, idx) => {
      cellMap.set(c.x + "|" + c.y, { ...c, idx });
      if (Number.isFinite(c[valueKey])) vals.push(c[valueKey]);
    });
    const min = Math.min(...vals),
      max = Math.max(...vals);
    const colorOf = (v) => {
      if (!Number.isFinite(v)) return "var(--bg-subtle)";
      const t = max === min ? 0.5 : (v - min) / (max - min);
      if (t >= 0.5) {
        const a = 0.1 + ((t - 0.5) / 0.5) * 0.42;
        return `rgba(15, 118, 110, ${a.toFixed(2)})`;
      }
      const a = 0.08 + ((0.5 - t) / 0.5) * 0.34;
      return `rgba(200, 62, 77, ${a.toFixed(2)})`;
    };

    let html = `<div class="hm-wrap"><table class="hm-table"><thead><tr><th class="hm-corner">${esc(grid.yLabel)} \\ ${esc(grid.xLabel)}</th>`;
    grid.xs.forEach((x) => {
      html += `<th>${esc(x)}</th>`;
    });
    html += `</tr></thead><tbody>`;
    grid.ys.forEach((y) => {
      html += `<tr><th scope="row">${esc(y)}</th>`;
      grid.xs.forEach((x) => {
        const c = cellMap.get(x + "|" + y);
        if (!c) {
          html += `<td class="hm-empty">—</td>`;
          return;
        }
        const val = c[valueKey];
        const isActive = activeX === x && activeY === y;
        const tip = `${grid.xLabel} ${x} / ${grid.yLabel} ${y} → ${format(val)}`;
        if (clickable) {
          html += `<td style="background:${colorOf(val)}" class="${isActive ? "hm-active" : ""}"><button type="button" class="hm-btn" ${dataAttr}="${c.idx}" title="${esc(tip)}">${esc(format(val))}</button></td>`;
        } else {
          html += `<td style="background:${colorOf(val)}" class="${isActive ? "hm-active" : ""}" title="${esc(tip)}">${esc(format(val))}</td>`;
        }
      });
      html += `</tr>`;
    });
    html += `</tbody></table></div>`;
    return html;
  }

  /* ---------- Ultra-Compact Sparkline ---------- */
  function plotSparkline(values, optsOrW = {}, hArg, colorArg) {
    if (!values?.length) return "";
    const opts = typeof optsOrW === "number"
      ? { w: optsOrW, h: hArg || 28, color: colorArg }
      : (optsOrW || {});
    const w = opts.w || 110;
    const h = opts.h || 28;
    const col = safeColor(opts.color, opts.positive === false ? NEG_COL : POS_COL);
    const lo = Math.min(...values),
      hi = Math.max(...values);
    const span = hi - lo || 1;
    const pts = values
      .map((v, i) => {
        const x = ((i / Math.max(values.length - 1, 1)) * (w - 4) + 2).toFixed(1);
        const y = (h - 3 - ((v - lo) / span) * (h - 6)).toFixed(1);
        return `${x},${y}`;
      })
      .join(" ");
    return `<svg class="spark-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  /* ---------- Pure-SVG Zero-Dependency China (34 Provinces) & World Choropleth/Geo Map Renderer ---------- */
  const CHINA_PROVINCES = [
    { id: "HLJ", name: "黑龙江", aliases: ["黑龙江省", "heilongjiang", "hlj"], gx: 9.2, gy: 0.6 },
    { id: "JL", name: "吉林", aliases: ["吉林省", "jilin", "jl"], gx: 9.1, gy: 1.6 },
    { id: "LN", name: "辽宁", aliases: ["辽宁省", "liaoning", "ln"], gx: 8.4, gy: 2.5 },
    { id: "NM", name: "内蒙古", aliases: ["内蒙古自治区", "内蒙", "innermongolia", "neimenggu"], gx: 6.3, gy: 1.8 },
    { id: "BJ", name: "北京", aliases: ["北京市", "beijing", "bj"], gx: 7.4, gy: 2.6 },
    { id: "TJ", name: "天津", aliases: ["天津市", "tianjin", "tj"], gx: 8.1, gy: 3.1 },
    { id: "HE", name: "河北", aliases: ["河北省", "hebei"], gx: 7.2, gy: 3.3 },
    { id: "SX", name: "山西", aliases: ["山西省", "shanxi"], gx: 6.3, gy: 3.5 },
    { id: "SD", name: "山东", aliases: ["山东省", "shandong", "sd"], gx: 8.0, gy: 3.9 },
    { id: "HA", name: "河南", aliases: ["河南省", "henan"], gx: 7.0, gy: 4.4 },
    { id: "SN", name: "陕西", aliases: ["陕西省", "shaanxi"], gx: 5.8, gy: 4.4 },
    { id: "NX", name: "宁夏", aliases: ["宁夏回族自治区", "ningxia"], gx: 5.1, gy: 3.6 },
    { id: "GS", name: "甘肃", aliases: ["甘肃省", "gansu"], gx: 4.1, gy: 3.5 },
    { id: "QH", name: "青海", aliases: ["青海省", "qinghai"], gx: 3.2, gy: 4.3 },
    { id: "XJ", name: "新疆", aliases: ["新疆维吾尔自治区", "xinjiang", "xj"], gx: 1.6, gy: 2.6 },
    { id: "XZ", name: "西藏", aliases: ["西藏自治区", "tibet", "xizang"], gx: 1.9, gy: 5.1 },
    { id: "JS", name: "江苏", aliases: ["江苏省", "jiangsu", "js"], gx: 8.4, gy: 4.7 },
    { id: "SH", name: "上海", aliases: ["上海市", "shanghai", "sh"], gx: 9.2, gy: 5.0 },
    { id: "AH", name: "安徽", aliases: ["安徽省", "anhui", "ah"], gx: 7.7, gy: 5.0 },
    { id: "HB", name: "湖北", aliases: ["湖北省", "hubei", "hb"], gx: 6.8, gy: 5.2 },
    { id: "SC", name: "四川", aliases: ["四川省", "sichuan", "sc"], gx: 4.5, gy: 5.3 },
    { id: "CQ", name: "重庆", aliases: ["重庆市", "chongqing", "cq"], gx: 5.6, gy: 5.4 },
    { id: "ZJ", name: "浙江", aliases: ["浙江省", "zhejiang", "zj"], gx: 8.6, gy: 5.7 },
    { id: "JX", name: "江西", aliases: ["江西省", "jiangxi", "jx"], gx: 7.7, gy: 6.0 },
    { id: "HN", name: "湖南", aliases: ["湖南省", "hunan", "hn"], gx: 6.7, gy: 6.1 },
    { id: "GZ", name: "贵州", aliases: ["贵州省", "guizhou", "gz"], gx: 5.6, gy: 6.3 },
    { id: "YN", name: "云南", aliases: ["云南省", "yunnan", "yn"], gx: 4.4, gy: 6.7 },
    { id: "FJ", name: "福建", aliases: ["福建省", "fujian", "fj"], gx: 8.4, gy: 6.6 },
    { id: "GD", name: "广东", aliases: ["广东省", "guangdong", "gd"], gx: 7.3, gy: 7.1 },
    { id: "GX", name: "广西", aliases: ["广西壮族自治区", "guangxi", "gx"], gx: 6.2, gy: 7.1 },
    { id: "HI", name: "海南", aliases: ["海南省", "hainan"], gx: 6.6, gy: 8.1 },
    { id: "HK", name: "香港", aliases: ["香港特别行政区", "hongkong", "hk"], gx: 7.9, gy: 7.7 },
    { id: "MO", name: "澳门", aliases: ["澳门特别行政区", "macau", "macao", "mo"], gx: 7.1, gy: 7.8 },
    { id: "TW", name: "台湾", aliases: ["台湾省", "taiwan", "tw"], gx: 9.2, gy: 6.9 },
  ];

  const WORLD_ECONOMIES = [
    { id: "USA", name: "美国", aliases: ["us", "usa", "unitedstates", "america"], lon: -98, lat: 39 },
    { id: "CAN", name: "加拿大", aliases: ["ca", "can", "canada"], lon: -106, lat: 56 },
    { id: "MEX", name: "墨西哥", aliases: ["mx", "mex", "mexico"], lon: -102, lat: 23 },
    { id: "BRA", name: "巴西", aliases: ["br", "bra", "brazil"], lon: -52, lat: -10 },
    { id: "ARG", name: "阿根廷", aliases: ["ar", "arg", "argentina"], lon: -64, lat: -34 },
    { id: "CHL", name: "智利", aliases: ["cl", "chl", "chile"], lon: -71, lat: -33 },
    { id: "GBR", name: "英国", aliases: ["uk", "gb", "gbr", "unitedkingdom", "britain"], lon: -2, lat: 54 },
    { id: "FRA", name: "法国", aliases: ["fr", "fra", "france"], lon: 2, lat: 46 },
    { id: "DEU", name: "德国", aliases: ["de", "deu", "germany"], lon: 10, lat: 51 },
    { id: "CHE", name: "瑞士", aliases: ["ch", "che", "switzerland"], lon: 8, lat: 47 },
    { id: "ITA", name: "意大利", aliases: ["it", "ita", "italy"], lon: 12, lat: 42 },
    { id: "ESP", name: "西班牙", aliases: ["es", "esp", "spain"], lon: -4, lat: 40 },
    { id: "NLD", name: "荷兰", aliases: ["nl", "nld", "netherlands"], lon: 5, lat: 52 },
    { id: "SWE", name: "瑞典", aliases: ["se", "swe", "sweden"], lon: 15, lat: 62 },
    { id: "NOR", name: "挪威", aliases: ["no", "nor", "norway"], lon: 9, lat: 61 },
    { id: "POL", name: "波兰", aliases: ["pl", "pol", "poland"], lon: 19, lat: 52 },
    { id: "RUS", name: "俄罗斯", aliases: ["ru", "rus", "russia"], lon: 95, lat: 61 },
    { id: "TUR", name: "土耳其", aliases: ["tr", "tur", "turkey", "turkiye"], lon: 35, lat: 39 },
    { id: "SAU", name: "沙特", aliases: ["sa", "sau", "saudiarabia", "沙特阿拉伯"], lon: 45, lat: 24 },
    { id: "ARE", name: "阿联酋", aliases: ["ae", "are", "uae"], lon: 54, lat: 24 },
    { id: "ZAF", name: "南非", aliases: ["za", "zaf", "southafrica"], lon: 24, lat: -29 },
    { id: "NGA", name: "尼日利亚", aliases: ["ng", "nga", "nigeria"], lon: 8, lat: 9 },
    { id: "EGY", name: "埃及", aliases: ["eg", "egy", "egypt"], lon: 30, lat: 27 },
    { id: "IND", name: "印度", aliases: ["in", "ind", "india"], lon: 78, lat: 21 },
    { id: "CHN", name: "中国", aliases: ["cn", "chn", "china", "prc", "中国大陆"], lon: 104, lat: 35 },
    { id: "JPN", name: "日本", aliases: ["jp", "jpn", "japan"], lon: 138, lat: 36 },
    { id: "KOR", name: "韩国", aliases: ["kr", "kor", "korea", "southkorea"], lon: 128, lat: 36 },
    { id: "SGP", name: "新加坡", aliases: ["sg", "sgp", "singapore"], lon: 104, lat: 1.3 },
    { id: "VNM", name: "越南", aliases: ["vn", "vnm", "vietnam"], lon: 108, lat: 16 },
    { id: "THA", name: "泰国", aliases: ["th", "tha", "thailand"], lon: 101, lat: 15 },
    { id: "MYS", name: "马来西亚", aliases: ["my", "mys", "malaysia"], lon: 102, lat: 4 },
    { id: "IDN", name: "印尼", aliases: ["id", "idn", "indonesia", "印度尼西亚"], lon: 118, lat: -2 },
    { id: "AUS", name: "澳大利亚", aliases: ["au", "aus", "australia", "澳洲"], lon: 134, lat: -25 },
    { id: "NZL", name: "新西兰", aliases: ["nz", "nzl", "newzealand"], lon: 174, lat: -41 },
  ];

  function plotGeoMap(entries, { scope = "auto", unit = "", digits = null } = {}) {
    const cleanKey = (s) => String(s || "").trim().toLowerCase().replace(/[\s._-]+/g, "").replace(/(省|市|自治区|特别行政区|壮族|回族|维吾尔)$/g, "");
    const normEntries = entries
      .map((e) => ({ rawName: String(e.label ?? e.name ?? e.region ?? "").trim(), key: cleanKey(e.label ?? e.name ?? e.region), value: Number(e.value) }))
      .filter((e) => e.rawName && Number.isFinite(e.value));
    if (!normEntries.length) return "";

    const matchProvince = (k, raw) => CHINA_PROVINCES.find((p) => cleanKey(p.name) === k || p.id.toLowerCase() === k || p.aliases.some((a) => cleanKey(a) === k) || raw.includes(p.name));
    const matchCountry = (k, raw) => WORLD_ECONOMIES.find((c) => cleanKey(c.name) === k || c.id.toLowerCase() === k || c.aliases.some((a) => cleanKey(a) === k) || raw.includes(c.name));

    let mode = scope;
    if (mode !== "china" && mode !== "world") {
      const cnHits = normEntries.filter((e) => Boolean(matchProvince(e.key, e.rawName))).length;
      const wdHits = normEntries.filter((e) => Boolean(matchCountry(e.key, e.rawName))).length;
      mode = cnHits >= wdHits && cnHits > 0 ? "china" : "world";
    }

    const vals = normEntries.map((e) => e.value);
    const vMin = Math.min(...vals), vMax = Math.max(...vals);
    const vSpan = vMax - vMin || 1;
    const dUse = digits != null ? digits : (Math.abs(vMax) >= 100 ? 1 : Math.abs(vMax) >= 1 ? 2 : 4);
    const fmtV = (v) => `${Number(v).toFixed(dUse)}${unit}`;
    const rampColor = (t) => {
      // 5-stop scholarly pine-emerald ramp (#E6EFEA -> #9FC5B2 -> #559478 -> #26644B -> #143829)
      const stops = [[230, 239, 234], [159, 197, 178], [85, 148, 120], [38, 100, 75], [20, 56, 41]];
      const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(x));
      const f = x - i;
      const c0 = stops[i], c1 = stops[i + 1];
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
      return `rgb(${r},${g},${b})`;
    };

    const W = 720, H = 372;
    const gradId = "fin-geo-grad-" + Math.random().toString(36).slice(2, 8);
    let bodySvg = "";
    const matchedSummary = [];

    if (mode === "china") {
      const valByProv = new Map();
      for (const e of normEntries) {
        const p = matchProvince(e.key, e.rawName);
        if (p) valByProv.set(p.id, e.value);
      }
      // Subtle China territorial boundary silhouette backdrop
      bodySvg += `<path d="M74,98 L165,70 L282,92 L396,52 L462,36 L496,76 L458,136 L472,212 L442,278 L372,316 L282,312 L214,292 L116,244 L76,182 Z" fill="var(--desk-tint)" stroke="var(--desk-line)" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.65"/>`;
      const cellW = 41, cellH = 32;
      for (const p of CHINA_PROVINCES) {
        const cx = 36 + p.gx * 45;
        const cy = 22 + p.gy * 36;
        const hasV = valByProv.has(p.id);
        const val = hasV ? valByProv.get(p.id) : null;
        const t = hasV ? (val - vMin) / vSpan : 0;
        const fill = hasV ? rampColor(t) : "var(--desk-sidebar)";
        const stroke = hasV ? "rgba(20,56,41,0.45)" : "var(--desk-line)";
        const textCol = hasV && t > 0.52 ? "#FAF8F2" : "var(--desk-ink)";
        if (hasV) matchedSummary.push({ name: p.name, value: val });
        bodySvg += `<g class="fin-geo-cell">
          <title>${esc(p.name)}：${hasV ? esc(fmtV(val)) : "无样本"}</title>
          <rect x="${(cx - cellW / 2).toFixed(1)}" y="${(cy - cellH / 2).toFixed(1)}" width="${cellW}" height="${cellH}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${hasV ? "1.2" : "0.9"}"/>
          <text x="${cx.toFixed(1)}" y="${(cy - (hasV ? 2.5 : -3.5)).toFixed(1)}" text-anchor="middle" font-size="10.2" font-weight="600" fill="${textCol}">${esc(p.name.slice(0, 3))}</text>
          ${hasV ? `<text x="${cx.toFixed(1)}" y="${(cy + 10.5).toFixed(1)}" text-anchor="middle" font-size="8.6" font-family="var(--font-mono)" fill="${textCol}">${esc(Number(val).toFixed(Math.min(2, dUse)))}</text>` : ""}
        </g>`;
      }
      // South China Sea Nine-Dash Inset Box
      bodySvg += `<g transform="translate(458,278)">
        <rect x="0" y="0" width="54" height="66" rx="4" fill="var(--desk-paper)" stroke="var(--desk-line)" stroke-width="1"/>
        <path d="M12,16 C20,24 28,20 38,14 M16,38 C24,44 34,40 40,32 M22,54 L32,50" fill="none" stroke="var(--desk-dim)" stroke-width="1" stroke-dasharray="2 2"/>
        <text x="27" y="61" text-anchor="middle" font-size="7.5" fill="var(--desk-dim)">南海诸岛</text>
      </g>`;
    } else {
      // World Robinson-style equirectangular map frame + 6 continent silhouettes
      const mapX = 22, mapY = 24, mapW = 496, mapH = 286;
      const proj = (lon, lat) => [
        mapX + ((lon + 180) / 360) * mapW,
        mapY + ((82 - lat) / 146) * mapH,
      ];
      bodySvg += `<rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="10" fill="var(--desk-tint)" stroke="var(--desk-line)" stroke-width="1"/>`;
      // Graticule lines (equator & tropics & prime meridian)
      const [, eqY] = proj(0, 0);
      const [pmX] = proj(0, 0);
      bodySvg += `<line x1="${mapX}" y1="${eqY.toFixed(1)}" x2="${mapX + mapW}" y2="${eqY.toFixed(1)}" stroke="var(--desk-line)" stroke-dasharray="3 3" stroke-width="0.8"/>`;
      bodySvg += `<line x1="${pmX.toFixed(1)}" y1="${mapY}" x2="${pmX.toFixed(1)}" y2="${mapY + mapH}" stroke="var(--desk-line)" stroke-dasharray="3 3" stroke-width="0.8"/>`;
      // Simplified continent landmass polygons
      const continents = [
        "M55,65 L148,56 L176,112 L138,162 L106,158 L76,118 Z", // North America
        "M146,178 L192,192 L182,276 L154,294 L140,232 Z",       // South America
        "M244,64 L312,58 L322,110 L252,118 Z",                  // Europe
        "M246,126 L318,128 L332,202 L298,262 L266,244 L242,172 Z", // Africa
        "M316,56 L472,60 L486,144 L416,184 L356,166 L322,114 Z", // Eurasia
        "M426,218 L484,216 L488,268 L432,270 Z",                // Oceania
      ];
      for (const d of continents) {
        bodySvg += `<path d="${d}" fill="var(--desk-sidebar)" stroke="var(--desk-line)" stroke-width="1"/>`;
      }
      for (const e of normEntries) {
        const c = matchCountry(e.key, e.rawName);
        const lon = c ? c.lon : (Number.isFinite(Number(e.lon)) ? Number(e.lon) : null);
        const lat = c ? c.lat : (Number.isFinite(Number(e.lat)) ? Number(e.lat) : null);
        const dispName = c ? c.name : e.rawName;
        matchedSummary.push({ name: dispName, value: e.value });
        if (lon == null || lat == null) continue;
        const [px, py] = proj(lon, lat);
        const t = (e.value - vMin) / vSpan;
        const rad = 7.5 + 8.5 * t;
        const fill = rampColor(t);
        bodySvg += `<g class="fin-geo-node">
          <title>${esc(dispName)}：${esc(fmtV(e.value))}</title>
          <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${rad.toFixed(1)}" fill="${fill}" fill-opacity="0.88" stroke="#FAF8F2" stroke-width="1.3"/>
          <text x="${px.toFixed(1)}" y="${(py - rad - 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--desk-ink)">${esc(dispName)}</text>
        </g>`;
      }
    }

    // Continuous Colorbar Legend + Top-8 Ranking Sidebar on the right (x = 534..706)
    const ranked = matchedSummary.slice().sort((a, b) => b.value - a.value).slice(0, 9);
    const rankSvg = ranked.map((it, idx) => {
      const ry = 56 + idx * 27;
      const t = (it.value - vMin) / vSpan;
      const barW = Math.max(6, Math.round(t * 72));
      return `<g transform="translate(540,${ry})">
        <text x="0" y="11" font-size="10.2" font-weight="600" fill="var(--desk-ink)">${idx + 1}. ${esc(it.name.slice(0, 5))}</text>
        <rect x="64" y="2" width="${barW}" height="10" rx="3" fill="${rampColor(t)}"/>
        <text x="168" y="11" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="var(--desk-dim)">${esc(fmtV(it.value))}</text>
      </g>`;
    }).join("");

    return `<svg class="fin-chart-svg fin-geomap-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${mode === "china" ? "中国区域分布统计地图" : "全球分布统计地图"}">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="rgb(230,239,234)"/>
          <stop offset="50%" stop-color="rgb(85,148,120)"/>
          <stop offset="100%" stop-color="rgb(20,56,41)"/>
        </linearGradient>
      </defs>
      ${bodySvg}
      <line x1="528" y1="22" x2="528" y2="${H - 22}" stroke="var(--desk-line)" stroke-width="1"/>
      <text x="540" y="38" font-size="11" font-weight="700" fill="var(--desk-pine)">${mode === "china" ? "省级分布 Top 排行" : "国家/地区分布排行"} (${matchedSummary.length})</text>
      ${rankSvg}
      <g transform="translate(36,${H - 30})">
        <text x="0" y="10" font-size="9.8" font-family="var(--font-mono)" fill="var(--desk-dim)">Min ${esc(fmtV(vMin))}</text>
        <rect x="88" y="1" width="160" height="10" rx="5" fill="url(#${gradId})" stroke="var(--desk-line)" stroke-width="0.8"/>
        <text x="256" y="10" font-size="9.8" font-family="var(--font-mono)" fill="var(--desk-dim)">Max ${esc(fmtV(vMax))}</text>
      </g>
    </svg>`;
  }

  /* ---------- Unified 8-Type Institutional Chart & Spatial Map Renderer ---------- */
  const renderChart = (spec) => {
    if (!spec || typeof spec !== "object") return "";
    const renderTexLocal = (tex, disp) =>
      globalThis.FinMath ? FinMath.render(tex, disp) : `<code>${esc(tex)}</code>`;
    const rawType = String(spec.type || "line").toLowerCase().trim();
    const type =
      rawType === "column" || rawType === "grouped_bar" || rawType === "grouped-bar"
        ? "bar"
        : rawType === "multi_line" || rawType === "multi-line" || rawType === "area"
          ? "line"
          : rawType === "bridge"
            ? "waterfall"
            : rawType === "coef" || rawType === "event_study" || rawType === "event-study"
              ? "forest"
              : rawType === "bubble" || rawType === "xy" || rawType === "frontier"
                ? "scatter"
                : rawType === "spider" || rawType === "polygon"
                  ? "radar"
                  : ["china_map", "chinamap", "cn_map", "china-map"].includes(rawType)
                    ? "china_map"
                    : ["world_map", "worldmap", "global_map", "world-map"].includes(rawType)
                      ? "world_map"
                      : ["map", "choropleth", "geo", "geomap"].includes(rawType)
                        ? "map"
                        : rawType;
    const unit = typeof spec.unit === "string" ? spec.unit : "";
    let svg = "";
    let legend = "";

    if (type === "waterfall") {
      const items = Array.isArray(spec.items)
        ? spec.items.map((it) => ({
            label: String(it.label || ""),
            value: Number(it.value) || 0,
            total: Boolean(it.total),
          }))
        : Array.isArray(spec.labels) && Array.isArray(spec.series?.[0]?.values)
          ? spec.labels.map((lb, idx) => ({
              label: String(lb),
              value: Number(spec.series[0].values[idx]) || 0,
              total: idx === spec.labels.length - 1 && /合计|总计|净值|终值|Total|Net/i.test(String(lb)),
            }))
          : [];
      if (items.length) svg = plotWaterfall(items, { unit, digits: spec.digits ?? null });
    } else if (type === "forest") {
      const items = (Array.isArray(spec.items) ? spec.items : [])
        .map((it) => {
          const coef = Number(it.coef ?? it.est ?? it.value);
          const lo = Number(it.lo ?? it.ciLow ?? coef - 1.96 * (Number(it.se) || 0));
          const hi = Number(it.hi ?? it.ciHigh ?? coef + 1.96 * (Number(it.se) || 0));
          return { label: String(it.label || ""), coef, lo, hi, stars: String(it.stars || "") };
        })
        .filter((it) => Number.isFinite(it.coef) && Number.isFinite(it.lo) && Number.isFinite(it.hi));
      if (items.length) svg = plotForest(items, { unit });
    } else if (type === "scatter") {
      const xLabel = String(spec.xLabel || "X");
      const yLabel = String(spec.yLabel || "Y");
      const xUnit = typeof spec.xUnit === "string" ? spec.xUnit : "";
      const yUnit = typeof spec.yUnit === "string" ? spec.yUnit : unit;
      if (Array.isArray(spec.series) && spec.series.some((s) => Array.isArray(s?.points) && s.points.length)) {
        const series = spec.series
          .filter((s) => Array.isArray(s?.points) && s.points.length)
          .map((s, idx) => ({
            name: String(s.name || `分组${idx + 1}`),
            color: safeColor(s.color, CHART_COLORS[idx % CHART_COLORS.length]),
            points: s.points,
          }));
        svg = plotScatter(series, {
          xLabel,
          yLabel,
          xUnit,
          yUnit,
          fittedLine: spec.fittedLine ?? null,
          quadrants: spec.quadrants ?? null,
        });
        if (series.length > 1) {
          legend = `<div class="fin-chart-legend">${series
            .map((s) => `<span><i class="is-dot" style="background:${esc(s.color)}"></i>${esc(s.name)}</span>`)
            .join("")}</div>`;
        }
      } else if (Array.isArray(spec.points) && spec.points.length) {
        svg = plotScatter(spec.points, {
          xLabel,
          yLabel,
          xUnit,
          yUnit,
          fittedLine: spec.fittedLine ?? null,
          quadrants: spec.quadrants ?? null,
        });
        const groups = [...new Set(spec.points.map((p) => p?.group).filter(Boolean))];
        if (groups.length > 1) {
          legend = `<div class="fin-chart-legend">${groups
            .map((g, idx) => `<span><i class="is-dot" style="background:${esc(CHART_COLORS[idx % CHART_COLORS.length])}"></i>${esc(g)}</span>`)
            .join("")}</div>`;
        }
      }
    } else if (type === "radar") {
      const axes = (Array.isArray(spec.axes) ? spec.axes : Array.isArray(spec.labels) ? spec.labels : []).map(String);
      const rawSeries =
        Array.isArray(spec.series) && spec.series.length
          ? spec.series
          : Array.isArray(spec.values) && spec.values.length
            ? [{ name: spec.title || "评分", values: spec.values }]
            : [];
      const series = rawSeries
        .filter((s) => s && Array.isArray(s.values))
        .map((s, idx) => ({
          name: String(s.name || `维度${idx + 1}`),
          values: s.values.map((v) => (v == null || v === "" ? NaN : Number(v))),
          color: safeColor(s.color, CHART_COLORS[idx % CHART_COLORS.length]),
        }));
      if (axes.length >= 3 && series.length) {
        svg = plotRadar(axes, series, { max: spec.max ?? null, unit });
        if (series.length > 1) {
          legend = `<div class="fin-chart-legend">${series
            .map((s) => `<span><i style="background:${esc(s.color)}"></i>${esc(s.name)}</span>`)
            .join("")}</div>`;
        }
      }
    } else if (type === "china_map" || type === "world_map" || type === "map") {
      const geoItems = Array.isArray(spec.items) && spec.items.length
        ? spec.items
        : Array.isArray(spec.regions) && spec.regions.length
          ? spec.regions
          : Array.isArray(spec.labels) && Array.isArray(spec.series?.[0]?.values)
            ? spec.labels.map((lb, idx) => ({ label: String(lb), value: Number(spec.series[0].values[idx]) }))
            : Array.isArray(spec.labels) && Array.isArray(spec.values)
              ? spec.labels.map((lb, idx) => ({ label: String(lb), value: Number(spec.values[idx]) }))
              : [];
      const scope = type === "china_map" ? "china" : type === "world_map" ? "world" : String(spec.scope || "auto").toLowerCase();
      if (geoItems.length) {
        svg = plotGeoMap(geoItems, { scope, unit, digits: spec.digits ?? null });
      }
    } else if (Array.isArray(spec.labels) && Array.isArray(spec.series) && spec.series.length) {
      const series = spec.series
        .filter((s) => s && Array.isArray(s.values))
        .map((s, idx) => ({
          name: String(s.name || `系列${idx + 1}`),
          values: s.values.map((v) => (v == null || v === "" ? NaN : Number(v))),
          color: safeColor(s.color, CHART_COLORS[idx % CHART_COLORS.length]),
          dashed: Boolean(s.dashed),
          signColor: Boolean(s.signColor),
        }));
      if (series.length) {
        svg = plot(series, spec.labels.map(String), {
          bar: type === "bar",
          area: rawType === "area" || (type === "line" && series.length === 1),
          unit,
          digits: spec.digits ?? null,
          zeroLine: spec.zeroLine !== false,
          referenceLine: spec.referenceLine ?? null,
          splitIndex: spec.splitIndex ?? null,
          splitLabel: spec.splitLabel || "OOS",
          colors: CHART_COLORS,
        });
        if (series.length > 1) {
          legend = `<div class="fin-chart-legend">${series
            .map(
              (s) =>
                `<span><i${s.dashed ? ' class="is-dash"' : ""} style="${s.dashed ? `border-top:2px dashed ${esc(s.color)};background:none;height:0` : `background:${esc(s.color)}`}"></i>${esc(s.name)}</span>`
            )
            .join("")}</div>`;
        }
      }
    }

    if (!svg) return "";
    const kpisHtml =
      Array.isArray(spec.kpis) && spec.kpis.length
        ? `<div class="fin-chart-kpis">${spec.kpis
            .slice(0, 5)
            .map((k) => `<div class="fin-chart-kpi"><small>${esc(k.label || "")}</small><strong>${esc(k.value ?? "")}</strong></div>`)
            .join("")}</div>`
        : "";
    const formulaHtml =
      typeof spec.formula === "string" && spec.formula.trim()
        ? `<div class="fin-chart-formula">${renderTexLocal(spec.formula.trim(), false)}</div>`
        : "";
    const footHtml =
      spec.subtitle || spec.source
        ? `<div class="fin-chart-foot">${[spec.subtitle, spec.source ? `来源：${spec.source}` : ""].filter(Boolean).map(esc).join(" · ")}</div>`
        : "";
    return `<figure class="fin-chart-card">
      <div class="fin-chart-head"><span>${esc(spec.title || "数据图表")}</span>${legend}</div>
      ${kpisHtml}
      <div class="fin-chart-svg">${svg}</div>
      ${formulaHtml}${footHtml}
    </figure>`;
  };

  /* ---------- Institutional Executive Brief Card ---------- */
  function extractPercentile(k) {
    if (k && Number.isFinite(Number(k.percentile))) {
      return Math.max(0, Math.min(100, Number(k.percentile)));
    }
    const note = String(k?.note || "");
    const m =
      /(\d+(?:\.\d+)?)\s*%\s*(?:分位|百分位|pct)/i.exec(note) ||
      /(?:分位|百分位)\s*[:：约]?\s*(\d+(?:\.\d+)?)\s*%/i.exec(note);
    return m ? Math.max(0, Math.min(100, Number(m[1]))) : null;
  }

  function formatTriggerChip(tr) {
    if (typeof tr === "string") {
      const t = tr.trim();
      if (!t) return "";
      const isRev = /证伪|反转|止损|下破|跌破|失效|风控|减仓|清仓|触发/.test(t);
      return `<span class="trigger-chip ${isRev ? "is-warn" : ""}">${icon("target", 12)}<span>${esc(t)}</span></span>`;
    }
    if (!tr || typeof tr !== "object") return "";
    const label = tr.label || tr.type || "";
    const cond = tr.condition || tr.trigger || tr.threshold || "";
    const act = tr.action || tr.response || "";
    const text = [label ? `${label}：` : "", cond, act ? ` → ${act}` : ""].join("").trim();
    if (!text) return "";
    const dir = String(tr.direction || tr.kind || "").toLowerCase();
    const cls = /reversal|down|stop|defens|bear|risk/.test(dir) ? "is-warn" : /upside|bull|add/.test(dir) ? "is-pos" : "";
    return `<span class="trigger-chip ${cls}">${icon("target", 12)}<span>${esc(text)}</span></span>`;
  }

  function renderBrief(brief, fallbackMsg = null) {
    const b = brief && typeof brief === "object" ? brief : null;
    let headline = b?.headline || "";
    let stance = b?.stance || "";
    let kpis = Array.isArray(b?.kpis) && b.kpis.length ? b.kpis : null;
    let risks = Array.isArray(b?.risks) && b.risks.length ? b.risks : null;
    let triggers = Array.isArray(b?.triggers) && b.triggers.length ? b.triggers : null;
    const asOf = b?.asOf ? String(b.asOf).trim() : "";
    const source = b?.source ? String(b.source).trim() : "";

    if (!kpis && !headline && fallbackMsg?.recipes?.length) {
      const rec = fallbackMsg.recipes.at(-1);
      const main = rec?.models?.at(-1) || rec?.main;
      if (main && Number.isFinite(main.coefficient)) {
        const stars = main.p < 0.01 ? "***" : main.p < 0.05 ? "**" : main.p < 0.1 ? "*" : "";
        stance = main.p < 0.05 ? "统计显著" : "边际/不显著";
        headline = `主规格 ${rec.y || "Y"} 对 ${rec.x || "X"} 估计结果速览（同一样本可复核）`;
        kpis = [
          {
            label: `主系数 (${rec.x || "X"})`,
            value: Number(main.coefficient).toFixed(4) + stars,
            tone: main.p < 0.05 ? (main.coefficient >= 0 ? "pos" : "neg") : "neutral",
            note: `p = ${Number(main.p).toFixed(4)}`,
          },
          {
            label: "标准误 SE",
            value: Number(main.se).toFixed(4),
            tone: "neutral",
            note: rec.cluster ? `聚类：${rec.cluster}` : "稳健标准误",
          },
          {
            label: "有效样本 N",
            value: Number(main.n).toLocaleString(),
            tone: "neutral",
            note: main.clusters ? `${Number(main.clusters).toLocaleString()} 个聚类` : "",
          },
          ...(Number.isFinite(main.r2)
            ? [{ label: "拟合优度 R²", value: Number(main.r2).toFixed(4), tone: "neutral" }]
            : []),
        ];
      }
    }

    if (!headline && !kpis?.length && !risks?.length && !triggers?.length) return "";
    const metaHtml =
      asOf || source
        ? `<div class="brief-meta">${asOf ? `<span>${icon("clock", 12)} ${esc(asOf)}</span>` : ""}${source ? `<span>${icon("paper", 12)} ${esc(source)}</span>` : ""}</div>`
        : "";
    const kpiHtml = kpis?.length
      ? `<div class="brief-kpis">${kpis
          .map((k) => {
            const pctl = extractPercentile(k);
            const deltaStr = k.delta ? String(k.delta) : "";
            const tone = k.tone || "neutral";
            const deltaCls = tone === "neutral" ? (/^\+/.test(deltaStr.trim()) ? "is-pos" : /^[-−]/.test(deltaStr.trim()) ? "is-neg" : "") : "";
            return `<div class="brief-kpi tone-${esc(tone)}">
              <small>${esc(k.label)}</small>
              <strong>${esc(k.value)}${deltaStr ? `<em class="${deltaCls}">${esc(deltaStr)}</em>` : ""}</strong>
              ${k.note ? `<span>${esc(k.note)}</span>` : ""}
              ${pctl != null ? `<div class="kpi-pct-bar" title="历史分位 ${pctl.toFixed(1)}%"><i style="left:${pctl.toFixed(1)}%"></i></div>` : ""}
            </div>`;
          })
          .join("")}</div>`
      : "";
    const trigHtml = triggers?.length
      ? `<div class="brief-triggers"><span class="brief-triggers-label">风控触发</span><div class="trigger-chips">${triggers.map(formatTriggerChip).filter(Boolean).join("")}</div></div>`
      : "";
    const riskHtml = risks?.length
      ? `<div class="brief-risks">${icon("shield", 13)}<div>${risks.map((r) => `<span>${esc(r)}</span>`).join(" · ")}</div></div>`
      : "";

    return `<section class="answer-brief" aria-label="核心结论速览">
      ${headline || stance || metaHtml ? `<div class="brief-top"><div class="brief-head">${stance ? `<span class="brief-stance ${stanceTone(stance)}">${esc(stance)}</span>` : ""}${headline ? `<p class="brief-headline">${esc(headline)}</p>` : ""}</div>${metaHtml}</div>` : ""}
      ${kpiHtml}${trigHtml}${riskHtml}
    </section>`;
  }

  /* ---------- Investment Committee Bull vs Bear Structured Debate Panel ---------- */
  function renderDebateItem(item) {
    if (typeof item === "string") {
      const s = item.trim();
      return s ? `<li><span class="debate-pt">${esc(s)}</span></li>` : "";
    }
    if (!item || typeof item !== "object") return "";
    const title = item.title ? String(item.title).trim() : "";
    const point = String(item.point || item.text || item.argument || item.summary || "").trim();
    const evidence = String(item.evidence || item.source || item.metric || "").trim();
    if (!title && !point) return "";
    return `<li>${title ? `<strong class="debate-item-title">${esc(title)}</strong>` : ""}${point ? `<span class="debate-pt">${esc(point)}</span>` : ""}${evidence ? `<small class="debate-ev">${esc(evidence)}</small>` : ""}</li>`;
  }

  function renderDebate(debate) {
    if (!debate || typeof debate !== "object") return "";
    const bull = Array.isArray(debate.bull) ? debate.bull.map(renderDebateItem).filter(Boolean) : [];
    const bear = Array.isArray(debate.bear) ? debate.bear.map(renderDebateItem).filter(Boolean) : [];
    const triggers = Array.isArray(debate.triggers) ? debate.triggers.map(formatTriggerChip).filter(Boolean) : [];
    const compliance = typeof debate.compliance === "string" ? debate.compliance.trim() : "";
    let verdictText = "",
      verdictStance = "",
      verdictConv = "";
    if (typeof debate.verdict === "string") {
      verdictText = debate.verdict.trim();
    } else if (debate.verdict && typeof debate.verdict === "object") {
      verdictStance = String(debate.verdict.stance || "").trim();
      verdictConv = String(debate.verdict.conviction || "").trim();
      verdictText = String(debate.verdict.summary || debate.verdict.text || debate.verdict.action || "").trim();
    }
    if (!bull.length && !bear.length && !verdictText && !triggers.length && !compliance) return "";

    return `<section class="debate-panel" aria-label="多空辩论与投委会裁定">
      ${debate.title ? `<div class="debate-panel-head">${icon("scale", 14)}<span>${esc(debate.title)}</span></div>` : ""}
      ${bull.length || bear.length ? `<div class="debate-grid">
        <div class="debate-col is-bull"><div class="debate-col-head">${icon("trendUp", 14)}<span>多头催化 · Bull Case</span></div>${bull.length ? `<ul>${bull.join("")}</ul>` : '<p class="debate-empty">暂无多头要点</p>'}</div>
        <div class="debate-col is-bear"><div class="debate-col-head">${icon("trendDown", 14)}<span>空头质疑 · Bear Case</span></div>${bear.length ? `<ul>${bear.join("")}</ul>` : '<p class="debate-empty">暂无空头质疑</p>'}</div>
      </div>` : ""}
      ${verdictText || verdictStance ? `<div class="debate-verdict">${icon("scale", 14)}<div class="debate-verdict-body"><div class="debate-verdict-top"><strong>投委会裁定</strong>${verdictStance ? `<span class="brief-stance ${stanceTone(verdictStance)}">${esc(verdictStance)}</span>` : ""}${verdictConv ? `<small class="debate-conv">置信度：${esc(verdictConv)}</small>` : ""}</div>${verdictText ? `<p>${esc(verdictText)}</p>` : ""}</div></div>` : ""}
      ${triggers.length ? `<div class="debate-triggers"><span class="brief-triggers-label">量化触发</span><div class="trigger-chips">${triggers.join("")}</div></div>` : ""}
      ${compliance ? `<div class="debate-compliance">${icon("shield", 14)}<div><strong>合规与适当性底线</strong><span>${esc(compliance)}</span></div></div>` : ""}
    </section>`;
  }

  /* ---------- Safe Lightweight Markdown + LaTeX + Semantic Callout + Chart Renderer ---------- */
  function renderProse(md) {
    const raw = String(md || "").trim();
    if (!raw) return "";
    const renderTex = (tex, disp) =>
      globalThis.FinMath ? FinMath.render(tex, disp) : `<code>${esc(tex)}</code>`;

    const CALLOUT_RX = /^\[!(SUMMARY|NOTE|RISK|WARNING|CAUTION|TIP|IMPORTANT|BULL|BEAR|VERDICT|COMPLIANCE)\]\s*(.*)$/i;
    const CALLOUT_META = {
      SUMMARY: { kind: "is-summary", title: "核心要点", ic: "sparkle" },
      NOTE: { kind: "is-summary", title: "核心要点", ic: "sparkle" },
      IMPORTANT: { kind: "is-summary", title: "核心要点", ic: "sparkle" },
      RISK: { kind: "is-risk", title: "风险与口径提示", ic: "alert" },
      WARNING: { kind: "is-risk", title: "风险与口径提示", ic: "alert" },
      CAUTION: { kind: "is-risk", title: "风险与口径提示", ic: "alert" },
      TIP: { kind: "is-tip", title: "分析建议", ic: "star" },
      BULL: { kind: "is-bull", title: "多头催化 · Bull Case", ic: "trendUp" },
      BEAR: { kind: "is-bear", title: "空头质疑 · Bear Case", ic: "trendDown" },
      VERDICT: { kind: "is-verdict", title: "投委会裁定 · IC Verdict", ic: "scale" },
      COMPLIANCE: { kind: "is-compliance", title: "合规与适当性底线", ic: "shield" },
    };

    const lines = raw.split(/\r?\n/);
    const blocks = [];
    const pushHtml = (h, type = "raw", kind = "") => {
      if (h) blocks.push({ type, kind, html: h });
    };

    let listTag = "",
      listItems = [],
      inCode = false,
      codeLang = "",
      inMathBlock = false,
      mathBlockEnd = "$$",
      mathBuf = [],
      codeBuf = [],
      quoteBuf = [],
      tableBuf = [];

    const renderChartBlock = (src) => {
      try {
        const chartHtml = renderChart(JSON.parse(src.trim()));
        return chartHtml || `<pre class="code-block"><code>${esc(src)}</code></pre>`;
      } catch {
        return `<pre class="code-block"><code>${esc(src)}</code></pre>`;
      }
    };

    const inline = (s) => {
      const slots = [];
      const put = (h) => {
        const idx = slots.length;
        slots.push(h);
        return `\uE000${idx}\uE001`;
      };
      let work = String(s || "");
      work = work.replace(/`([^`]+)`/g, (_, c) => put(`<code>${esc(c)}</code>`));
      work = work.replace(/\\\((.+?)\\\)/g, (_, tex) =>
        put(`<span class="math-inline">${renderTex(tex, false)}</span>`)
      );
      work = work.replace(/\$\$([^$\n]+?)\$\$/g, (_, tex) =>
        put(`<span class="math-display" style="display:block">${renderTex(tex, true)}</span>`)
      );
      work = work.replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (full, tex) => {
        if (
          /[\u4e00-\u9fff]/.test(tex) &&
          !/\\(?:text|mathrm|frac|sqrt|sum|int|alpha|beta|sigma|Delta|rho|cdot|times|approx)/.test(tex)
        ) {
          return full;
        }
        return put(`<span class="math-inline">${renderTex(tex, false)}</span>`);
      });

      work = work.replace(
        /\[([^\]\n]+)\]\((https?:\/\/[^\s()]+)\)/g,
        (_, label, url) => put('<a href="' + esc(url) + '" target="_blank" rel="noreferrer">' + esc(label) + "</a>")
      );
      work = work.replace(
        /(?<![\w*])(\*{1,3})(\s*[pP]\s*(?:<=|[<≤])\s*0?\.\d+(?!\d)%?)(?!\*\*)/g,
        (_, st, tail) => put(esc(st + tail))
      );
      work = esc(work)
        .replace(/\*、\*\*、\*\*\*/g, "<sup>&#42;</sup>、<sup>&#42;&#42;</sup>、<sup>&#42;&#42;&#42;</sup>")
        .replace(/\*\*\*、\*\*、\*/g, "<sup>&#42;&#42;&#42;</sup>、<sup>&#42;&#42;</sup>、<sup>&#42;</sup>")
        .replace(/(?<![\d*])\*\*(?![\s*])([^\n]+?(?<!\s))\*\*(?!\*)/g, "<strong>$1</strong>")
        .replace(/(\d\.\d+)(\*{1,3})(?![\w*])/g, (_, d, st) => d + "<sup>" + "&#42;".repeat(st.length) + "</sup>")
        .replace(/(?<![*\d])\*([^*\s][^*\n]*?[^*\s])\*(?![*\d])/g, "<em>$1</em>");

      return work.replace(/\uE000(\d+)\uE001/g, (_, i) => slots[Number(i)]);
    };

    const renderCalloutBody = (bodyLines) => {
      let out = "";
      let inUl = false;
      const closeUl = () => {
        if (inUl) {
          out += "</ul>";
          inUl = false;
        }
      };
      for (const rawLine of bodyLines) {
        const l = rawLine.trim();
        if (!l) {
          closeUl();
          continue;
        }
        if (/^[-*•]\s+/.test(l)) {
          if (!inUl) {
            out += '<ul class="callout-list">';
            inUl = true;
          }
          out += `<li>${inline(l.replace(/^[-*•]\s+/, ""))}</li>`;
        } else {
          closeUl();
          out += `<p>${inline(l)}</p>`;
        }
      }
      closeUl();
      return out;
    };

    const flushList = () => {
      if (listTag && listItems.length) {
        const cls = listTag === "ol" ? "prose-list prose-ol" : "prose-list";
        pushHtml(`<${listTag} class="${cls}">${listItems.join("")}</${listTag}>`, "list");
      }
      listTag = "";
      listItems = [];
    };

    const flushQuote = () => {
      if (!quoteBuf.length) return;
      const first = quoteBuf[0].trim();
      let kind = "";
      let title = "";
      let icName = "";
      let bodyLines = quoteBuf.slice();
      const tagMatch = CALLOUT_RX.exec(first);
      if (tagMatch) {
        const meta = CALLOUT_META[tagMatch[1].toUpperCase()] || CALLOUT_META.SUMMARY;
        kind = meta.kind;
        icName = meta.ic;
        title = tagMatch[2].trim() || meta.title;
        bodyLines = quoteBuf.slice(1);
        if (!bodyLines.length && tagMatch[2].trim()) {
          bodyLines = [tagMatch[2].trim()];
          title = meta.title;
        }
      } else if (/^(?:\*\*)?(?:多头|正面催化|看多逻辑|Bull)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-bull";
        icName = "trendUp";
      } else if (/^(?:\*\*)?(?:空头|核心质疑|看空逻辑|Bear)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-bear";
        icName = "trendDown";
      } else if (/^(?:\*\*)?(?:投委会|综合裁定|投资裁定|Verdict)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-verdict";
        icName = "scale";
      } else if (/^(?:\*\*)?(?:合规|适当性|底线|Compliance)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-compliance";
        icName = "shield";
      } else if (/^(?:\*\*)?(?:风险提示|关键提示|局限|注意|警示|警告)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-risk";
        icName = "alert";
      } else if (/^(?:\*\*)?(?:核心结论|结论要点|要点|摘要|总结)(?:\*\*)?[：:]/.test(first)) {
        kind = "is-summary";
        icName = "sparkle";
      }

      const bodyHtml = renderCalloutBody(bodyLines);
      if (kind) {
        const curHtml = `<div class="prose-callout ${kind}">${title ? `<div class="callout-title">${icName ? icon(icName, 14) : ""}<span>${esc(title)}</span></div>` : ""}${bodyHtml}</div>`;
        const prev = blocks.at(-1);
        if (
          prev &&
          prev.type === "callout" &&
          ((prev.kind === "is-bull" && kind === "is-bear") || (prev.kind === "is-bear" && kind === "is-bull"))
        ) {
          blocks.pop();
          const left = prev.kind === "is-bull" ? prev.html : curHtml;
          const right = prev.kind === "is-bull" ? curHtml : prev.html;
          pushHtml(`<div class="callout-debate-grid">${left}${right}</div>`, "debate-pair");
        } else {
          pushHtml(curHtml, "callout", kind);
        }
      } else {
        pushHtml(`<blockquote class="prose-quote">${bodyHtml}</blockquote>`, "quote");
      }
      quoteBuf = [];
    };

    const isNumericCell = (s) => {
      const clean = String(s || "").replace(/\*\*/g, "").trim();
      if (!clean || clean === "—" || clean === "-" || clean === "N/A") return false;
      return /^[+\-−≈<>~¥$€£(]?\s*\d[\d,.\s]*(?:%|bp|bps|万|亿|M|B|K|ms|s|x|倍)?\*{0,3}\)?(?:\s*\(p[=<>]\s*[\d.]+\))?$/i.test(clean);
    };

    const flushTable = () => {
      if (!tableBuf.length) return;
      const rows = tableBuf
        .filter((l) => !/^\|\s*[:\-| ]+\|$/.test(l.trim()))
        .map((l) =>
          l
            .trim()
            .replace(/^\||\|$/g, "")
            .split("|")
            .map((c) => c.trim())
        );
      if (rows.length) {
        const colCount = rows[0].length;
        const bodyRows = rows.slice(1);
        const numericCol = Array.from({ length: colCount }, (_, ci) => {
          if (ci === 0 || !bodyRows.length) return false;
          const hits = bodyRows.filter((r) => isNumericCell(r[ci])).length;
          return hits >= Math.ceil(bodyRows.length * 0.6);
        });
        pushHtml(
          '<div class="table-scroll"><table class="results dense"><thead><tr>' +
            rows[0].map((c, ci) => `<th${numericCol[ci] ? ' class="num"' : ""}>${inline(c)}</th>`).join("") +
            "</tr></thead><tbody>" +
            bodyRows
              .map(
                (r) =>
                  "<tr>" +
                  r
                    .map((c, ci) => {
                      const plain = String(c || "").replace(/\*\*/g, "").trim();
                      let cls = ci > 0 && (numericCol[ci] || isNumericCell(c)) ? "num" : "";
                      if (ci > 0 && /^\+\d[\d,.]*%/.test(plain)) cls += " rise";
                      else if (ci > 0 && /^[-−]\d[\d,.]*%/.test(plain)) cls += " fall";
                      return `<td${cls ? ` class="${cls.trim()}"` : ""}>${inline(c)}</td>`;
                    })
                    .join("") +
                  "</tr>"
              )
              .join("") +
            "</tbody></table></div>",
          "table"
        );
      }
      tableBuf = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (inMathBlock) {
        if (trimmed === mathBlockEnd || trimmed.endsWith(mathBlockEnd)) {
          const tail = trimmed.slice(0, trimmed.length - mathBlockEnd.length).trim();
          if (tail) mathBuf.push(tail);
          pushHtml(`<div class="math-display">${renderTex(mathBuf.join("\n"), true)}</div>`, "math");
          mathBuf = [];
          inMathBlock = false;
        } else {
          mathBuf.push(line);
        }
        continue;
      }
      if (trimmed.startsWith("```")) {
        flushList();
        flushQuote();
        flushTable();
        if (inCode) {
          const src = codeBuf.join("\n");
          pushHtml(
            codeLang === "findex-chart" ? renderChartBlock(src) : `<pre class="code-block"><code>${esc(src)}</code></pre>`,
            codeLang === "findex-chart" ? "chart" : "code"
          );
          codeBuf = [];
          codeLang = "";
          inCode = false;
        } else {
          inCode = true;
          codeLang = trimmed.slice(3).trim().toLowerCase();
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(line);
        continue;
      }
      if (
        (trimmed.startsWith("$$") && trimmed.endsWith("$$") && trimmed.length > 4) ||
        (trimmed.startsWith("\\[") && trimmed.endsWith("\\]") && trimmed.length > 4)
      ) {
        flushList();
        flushQuote();
        flushTable();
        const inner = trimmed.slice(2, -2).trim();
        pushHtml(`<div class="math-display">${renderTex(inner, true)}</div>`, "math");
        continue;
      }
      if (trimmed === "$$" || trimmed === "\\[" || trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
        const startTag = trimmed.startsWith("\\[") ? "\\[" : "$$";
        const endTag = startTag === "\\[" ? "\\]" : "$$";
        if (trimmed === startTag || !trimmed.slice(2).includes(endTag)) {
          flushList();
          flushQuote();
          flushTable();
          inMathBlock = true;
          mathBlockEnd = endTag;
          const rest = trimmed.slice(2).trim();
          mathBuf = rest ? [rest] : [];
          continue;
        }
      }
      if (/^\s*\|.+\|\s*$/.test(line)) {
        flushList();
        flushQuote();
        tableBuf.push(line);
        continue;
      }
      flushTable();
      if (/^>\s?/.test(trimmed)) {
        flushList();
        const qLine = trimmed.replace(/^>\s?/, "");
        if (quoteBuf.length && CALLOUT_RX.test(qLine.trim())) {
          flushQuote();
        }
        quoteBuf.push(qLine);
        continue;
      }
      flushQuote();
      if (!trimmed) {
        flushList();
        continue;
      }
      if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
        flushList();
        pushHtml('<hr class="prose-hr">', "hr");
      } else if (/^#\s+/.test(trimmed)) {
        flushList();
        pushHtml(`<h1>${inline(trimmed.replace(/^#\s+/, ""))}</h1>`, "h1");
      } else if (/^##\s+/.test(trimmed)) {
        flushList();
        pushHtml(`<h2>${inline(trimmed.replace(/^##\s+/, ""))}</h2>`, "h2");
      } else if (/^#{3,4}\s+/.test(trimmed)) {
        flushList();
        pushHtml(`<h4 class="prose-h">${inline(trimmed.replace(/^#{3,4}\s+/, ""))}</h4>`, "h4");
      } else if (/^[-*•]\s+/.test(trimmed)) {
        if (listTag !== "ul") {
          flushList();
          listTag = "ul";
        }
        listItems.push(`<li>${inline(trimmed.replace(/^[-*•]\s+/, ""))}</li>`);
      } else if (/^\d+\.\s+/.test(trimmed)) {
        if (listTag !== "ol") {
          flushList();
          listTag = "ol";
        }
        listItems.push(`<li>${inline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`);
      } else {
        flushList();
        pushHtml(`<p>${inline(trimmed)}</p>`, "p");
      }
    }
    flushList();
    flushQuote();
    flushTable();
    if (inMathBlock && mathBuf.length) {
      pushHtml(`<div class="math-display">${renderTex(mathBuf.join("\n"), true)}</div>`, "math");
    }
    if (inCode && codeBuf.length) {
      const src = codeBuf.join("\n");
      pushHtml(
        codeLang === "findex-chart" ? renderChartBlock(src) : `<pre class="code-block"><code>${esc(src)}</code></pre>`,
        codeLang === "findex-chart" ? "chart" : "code"
      );
    }
    return blocks.map((b) => b.html).join("");
  }

  /* ---------- Interactive Hover Readout for Plot SVGs ---------- */
  function bindChartHover(box, labels, series, { digits = 2, unit = "" } = {}) {
    if (!box || !labels?.length || !series?.length) return;
    let tip = box.querySelector(".chart-hover");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-hover";
      box.append(tip);
    }
    const leftRatio = 54 / 640;
    const rightRatio = 14 / 640;
    box.onpointermove = (e) => {
      const rect = box.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / rect.width;
      const t = Math.min(1, Math.max(0, (rel - leftRatio) / (1 - leftRatio - rightRatio)));
      const idx = Math.round(t * (labels.length - 1));
      const parts = series
        .map((s) => `${s.name} ${num(s.values[idx], digits)}${unit}`)
        .join(" · ");
      tip.textContent = `${labels[idx]}  |  ${parts}`;
      const xPos = Math.max(8, Math.min(e.clientX - rect.left + 10, rect.width - 240));
      tip.style.left = xPos + "px";
      tip.style.top = "6px";
      tip.classList.add("show");
    };
    box.onpointerleave = () => tip.classList.remove("show");
  }

  function download(name, body, mime = "text/plain;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  globalThis.FinUI = Object.freeze({
    icon,
    esc,
    modules,
    toolIcon,
    read,
    write,
    pct,
    num,
    fmtDate,
    stanceTone,
    plot,
    plotWaterfall,
    plotFrontier,
    plotScatter,
    plotHistogram,
    plotForest,
    plotRadar,
    renderHeatmap,
    plotSparkline,
    renderChart,
    renderBrief,
    renderDebate,
    renderProse,
    bindChartHover,
    MARKET_ASSETS,
    MARKET_CATS,
    download,
    copyText,
  });
})();
