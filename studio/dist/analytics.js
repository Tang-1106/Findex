/* Findex Analytics Engine: Reproducible browser-side Quantitative & Econometric computations */
(() => {
  "use strict";

  const fail = (message) => {
    throw new Error(message);
  };
  const missing = (value) =>
    value == null || /^(?:|NA|N\/A|NULL|NAN|—|-|\.[a-z]?)$/i.test(String(value).trim());
  const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

  function asNumber(value) {
    if (missing(value)) return NaN;
    const s = String(value).trim();
    return numberPattern.test(s) && Number.isFinite(Number(s)) ? Number(s) : NaN;
  }

  const isoDateLikeRx = /^\d{4}[-/]\d{1,2}(?:[-/]\d{1,2})?(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/;
  function compareTimeKey(a, b) {
    const sa = String(a ?? "").trim();
    const sb = String(b ?? "").trim();
    if (sa === sb) return 0;
    const na = sa !== "" && numberPattern.test(sa) ? Number(sa) : NaN;
    const nb = sb !== "" && numberPattern.test(sb) ? Number(sb) : NaN;
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    if (isoDateLikeRx.test(sa) && isoDateLikeRx.test(sb)) {
      const da = Date.parse(sa.replace(/\//g, "-"));
      const db = Date.parse(sb.replace(/\//g, "-"));
      if (Number.isFinite(da) && Number.isFinite(db) && da !== db) return da - db;
    }
    return sa.localeCompare(sb);
  }

  function parseCSV(text) {
    if (typeof text !== "string" || !text.trim()) fail("CSV 文件为空。");
    if (text.length > 12 * 1024 * 1024) fail("请上传小于 12 MB 的 CSV 文件。");
    text = text.replace(/^\uFEFF/, "");
    const records = [];
    let fields = [],
      field = "",
      quoted = false,
      closed = false;

    function finishField() {
      fields.push(field.trim());
      field = "";
      closed = false;
    }
    function finishRow() {
      finishField();
      if (fields.length > 1 || fields[0] !== "") records.push(fields);
      fields = [];
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') field += c;
        else if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (c === ",") finishField();
      else if (c === "\r" || c === "\n") {
        finishRow();
        if (c === "\r" && text[i + 1] === "\n") i++;
      } else if (closed) {
        if (c !== " " && c !== "\t") fail("CSV 引号结束后含多余字符，请检查分隔符。");
      } else if (c === '"') {
        if (field.trim()) fail("CSV 引号位置有误，请检查字段。");
        field = "";
        quoted = true;
      } else field += c;
    }
    if (quoted) fail("CSV 有未闭合的双引号。");
    finishRow();
    if (records.length < 2) fail("CSV 需要一行字段名和至少一行数据。");
    const columns = records.shift();
    if (columns.some((c) => !c) || new Set(columns).size !== columns.length) {
      fail("字段名须非空且互不重复。");
    }
    if (columns.length > 250 || records.length > 100000) {
      fail("请将数据限制在 250 列、10 万行以内。");
    }
    const seen = new Set(),
      invalid = new Set();
    const rows = records.map((record, i) => {
      if (record.length !== columns.length) {
        fail("第 " + (i + 2) + " 条记录的字段数与表头不一致。");
      }
      const row = Object.create(null);
      columns.forEach((name, j) => {
        const value = record[j];
        row[name] = value;
        if (!missing(value)) {
          seen.add(name);
          if (!Number.isFinite(asNumber(value))) invalid.add(name);
        }
      });
      return row;
    });
    return {
      columns,
      rows,
      numericColumns: columns.filter((c) => seen.has(c) && !invalid.has(c)),
    };
  }

  function randomSource(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return (state + 0.5) / 4294967296;
    };
  }
  const gaussian = (random) =>
    Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());

  /* ==================== SAMPLE DATASETS ==================== */

  const MARKET_PRESETS = [
    { id: "trend", name: "权益趋势指数（合成 3Y）", tag: "趋势特征" },
    { id: "meanrev", name: "震荡轮动标的（合成 3Y）", tag: "均值回归" },
    { id: "macro", name: "宏观高波周期（合成 3Y）", tag: "多周期冲击" },
  ];

  function samplePrices(preset = "trend") {
    const cfg =
      preset === "meanrev"
        ? { seed: 51923, drift: 0.00015, amp: 0.0021, freq: 18, ar: -0.18, vol: 0.0115 }
        : preset === "macro"
          ? { seed: 94017, drift: 0.00028, amp: 0.0024, freq: 62, ar: 0.14, vol: 0.0135 }
          : { seed: 37081, drift: 0.00032, amp: 0.00148, freq: 44, ar: 0.16, vol: 0.0092 };

    const random = randomSource(cfg.seed),
      data = [];
    const date = new Date("2023-01-02T00:00:00Z");
    let close = 100,
      prevRet = 0,
      anchorLog = Math.log(100);

    while (data.length < 756) {
      if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) {
        const i = data.length;
        if (i) {
          let r =
            cfg.drift +
            cfg.amp * Math.sin(i / cfg.freq) +
            cfg.ar * prevRet +
            cfg.vol * gaussian(random);
          if (preset === "meanrev") {
            r += -0.045 * (Math.log(close) - anchorLog);
            anchorLog += 0.00018;
          } else if (preset === "macro" && i > 360 && i < 420) {
            r -= 0.0032; // Macro drawdown regime
          }
          prevRet = r;
          close *= Math.exp(r);
        }
        data.push({
          date: date.toISOString().slice(0, 10),
          close: Number(close.toFixed(4)),
        });
      }
      date.setUTCDate(date.getUTCDate() + 1);
    }
    return data;
  }

  function sampleResearch() {
    const random = randomSource(202604);
    const columns = [
      "firm_id",
      "year",
      "industry",
      "soe",
      "treated",
      "post",
      "rd_intensity",
      "patent_iv",
      "tfp_mediator",
      "size",
      "lev",
      "cashflow",
      "age",
      "roa",
      "tobin_q",
    ];
    const industries = ["高端制造", "信息技术", "生物医药", "现代消费"];
    const years = [2018, 2019, 2020, 2021, 2022, 2023];
    const yearEffects = { 2018: -0.35, 2019: 0.1, 2020: -0.95, 2021: 0.55, 2022: 0.25, 2023: 0.45 };
    const nFirms = 60;
    const rows = [];

    const firms = Array.from({ length: nFirms }, (_, f) => {
      const indIdx = f % industries.length;
      return {
        id: "F" + String(f + 1).padStart(3, "0"),
        industry: industries[indIdx],
        indShift: [0.4, 1.35, 1.85, -0.55][indIdx],
        soe: random() < 0.42 ? 1 : 0,
        treated: f % 2 === 0 ? 1 : 0,
        firmFe: gaussian(random) * 1.45,
        baseSize: 21.2 + gaussian(random) * 1.15,
        baseAge: 6 + Math.floor(random() * 14),
      };
    });

    for (const firm of firms) {
      let prevRd = 2.6 + firm.indShift * 0.4;
      for (const year of years) {
        const t = year - 2018;
        const post = year >= 2021 ? 1 : 0;
        const did = firm.treated * post;
        const peerIv =
          3.2 + firm.indShift + 0.28 * t + 0.55 * did + gaussian(random) * 0.65;
        const rd = Math.max(
          0.35,
          0.9 + 0.65 * peerIv + 0.28 * prevRd + 0.35 * did - 0.55 * firm.soe + 0.18 * firm.firmFe + gaussian(random) * 0.9
        );
        const size = firm.baseSize + 0.09 * t + 0.06 * rd + gaussian(random) * 0.22;
        const lev = Math.max(
          10,
          Math.min(88, 38 + 6.5 * firm.soe + 1.8 * (size - 21) - 0.8 * rd + gaussian(random) * 7.5)
        );
        const cashflow = 6.2 + 0.24 * rd - 0.06 * lev + gaussian(random) * 2.1;
        const age = Math.log(firm.baseAge + t + 1);
        // Mediation channel: RD boosts TFP, TFP boosts ROA
        const tfp =
          4.5 + 0.38 * rd + 0.22 * (size - 21) + 0.25 * firm.firmFe + gaussian(random) * 0.72;
        // Heterogeneity: stronger effect for non-SOE firms; also partial 1-year delayed payoff from prevRd
        const rdEffect = firm.soe ? 0.24 : 0.54;
        let roa =
          3.8 +
          rdEffect * rd +
          0.22 * prevRd +
          0.62 * tfp +
          0.42 * (size - 21) -
          0.092 * lev +
          0.16 * cashflow +
          firm.firmFe +
          yearEffects[year] +
          gaussian(random) * (0.85 + 0.12 * rd);
        prevRd = rd;
        let tobinQ =
          1.15 +
          0.13 * rd +
          0.12 * tfp -
          0.08 * (size - 21) -
          0.011 * lev +
          0.18 * firm.firmFe +
          0.07 * yearEffects[year] +
          gaussian(random) * 0.38;

        // Inject 3 realistic extreme outliers & ~1.5% missing so audit checkpoint has actionable findings
        const idx = rows.length;
        if (idx === 17) roa += 16.4;
        if (idx === 142) roa -= 14.8;
        if (idx === 289) tobinQ += 5.4;

        const row = Object.create(null);
        row.firm_id = firm.id;
        row.year = String(year);
        row.industry = firm.industry;
        row.soe = String(firm.soe);
        row.treated = String(firm.treated);
        row.post = String(post);
        row.rd_intensity = idx === 83 || idx === 211 ? "" : rd.toFixed(3);
        row.patent_iv = peerIv.toFixed(3);
        row.tfp_mediator = tfp.toFixed(3);
        row.size = size.toFixed(3);
        row.lev = lev.toFixed(2);
        row.cashflow = idx === 125 ? "" : cashflow.toFixed(3);
        row.age = age.toFixed(3);
        row.roa = idx === 199 ? "" : roa.toFixed(3);
        row.tobin_q = Math.max(0.45, tobinQ).toFixed(3);
        rows.push(row);
      }
    }
    const numericColumns = columns.filter((c) => !["firm_id", "industry"].includes(c));
    return { columns, rows, numericColumns };
  }

  /* ==================== QUANTITATIVE ENGINE ==================== */

  function isoDate(value) {
    const s = String(value ?? "").trim();
    const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
    if (!m) return null;
    const date = m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
    const time = Date.parse(date + "T00:00:00Z");
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date
      ? date
      : null;
  }

  function pricesFromCSV(dataset, dateCol, priceCol) {
    if (
      !dataset?.columns?.includes(dateCol) ||
      !dataset.columns.includes(priceCol) ||
      dateCol === priceCol
    ) {
      fail("请选择不同的日期列和收盘价列。");
    }
    const names = {open:/^(open|开盘价?)$/i,high:/^(high|最高价?)$/i,low:/^(low|最低价?)$/i,volume:/^(volume|vol|成交量)$/i};
    const extra = Object.entries(names).map(([k,rx])=>[k,dataset.columns.find(c=>rx.test(c))]).filter(([,c])=>c);
    const data = dataset.rows
      .map((row, i) => {
        const date = isoDate(row[dateCol]),
          close = asNumber(row[priceCol]);
        if (!date) fail("第 " + (i + 2) + " 条记录的日期无效，请使用 YYYY-MM-DD。");
        if (!(close > 0)) fail("第 " + (i + 2) + " 条记录的收盘价须为正数。");
        const bar={date,close};
        for (const [k,c] of extra) { const v=asNumber(row[c]); if (Number.isFinite(v) && (k==="volume" ? v>=0 : v>0)) bar[k]=v; }
        return bar;
      })
      .sort((a, b) => compareTimeKey(a.date, b.date));
    validatePrices(data);
    return data;
  }

  function validatePrices(data) {
    if (!Array.isArray(data) || data.length < 15) fail("回测至少需要 15 个交易日数据。");
    for (let i = 0; i < data.length; i++) {
      const p = data[i];
      if (!p || !Number.isFinite(p.close) || p.close <= 0 || !isoDate(p.date)) {
        fail("日期或收盘价格无效。");
      }
      if (i > 0 && data[i - 1].date >= p.date) {
        fail("价格记录须按日期升序，且每个交易日仅有一条记录。");
      }
    }
  }

  function intIn(val, fb, min, max, label) {
    const n = val == null || val === "" ? fb : asNumber(val);
    if (!Number.isInteger(n) || n < min || n > max) {
      fail(label + "须为 " + min + " 至 " + max + " 的整数。");
    }
    return n;
  }
  function numIn(val, fb, min, max, label) {
    const n = val == null || val === "" ? fb : asNumber(val);
    if (!Number.isFinite(n) || n < min || n > max) {
      fail(label + "须在 " + min + " 至 " + max + " 之间。");
    }
    return n;
  }

  function normalizeParams(input = {}) {
    const kind = input.kind ?? "ma";
    if (!["ma", "momentum", "bollinger", "rsi", "donchian", "rules"].includes(kind)) {
      fail("不支持的策略类型。");
    }
    const rules = kind === "rules" ? FinStrategyAgent.validate(input.rules) : null;
    if (rules && input.allowShort && !rules.shortEntry) fail("允许做空时需同时定义做空和平空条件。");
    const maType = input.maType === "ema" ? "ema" : "sma";
    const fast = intIn(input.fast, 10, 2, 250, "快均线窗口");
    const slow = intIn(input.slow, 40, 3, 500, "慢均线窗口");
    if (kind === "ma" && fast >= slow) fail("慢均线窗口须大于快均线窗口。");
    const lookback = intIn(input.lookback, 20, 2, 300, "动量回看期");
    const threshold = numIn(input.threshold, 0, -20, 30, "动量阈值(%)");
    const bbWindow = intIn(input.bbWindow, 20, 5, 250, "布林带窗口");
    const bbStd = numIn(input.bbStd, 2, 0.5, 4.5, "布林带标准差倍数");
    const rsiPeriod = intIn(input.rsiPeriod, 14, 2, 100, "RSI 周期");
    const rsiLow = numIn(input.rsiLow, 30, 5, 49, "RSI 超卖线");
    const rsiHigh = numIn(input.rsiHigh, 70, 51, 95, "RSI 超买线");
    const entryWindow = intIn(input.entryWindow, 20, 3, 250, "突破入场周期");
    const exitWindow = intIn(input.exitWindow, 10, 2, 250, "突破离场周期");
    const stopLoss = numIn(input.stopLoss, 0, 0, 50, "单笔止损(%)");
    const trailingStop = numIn(input.trailingStop, 0, 0, 50, "移动止盈(%)");
    const volTarget = numIn(input.volTarget, 0, 0, 60, "目标年化波动率(%)");
    const allowShort = Boolean(input.allowShort);
    const feeBps = numIn(input.feeBps, 5, 0, 500, "单边交易费(bp)");
    const slippageBps = numIn(input.slippageBps, 2, 0, 200, "单边滑点(bp)");

    return {
      kind,
      ...(rules ? {rules} : {}),
      maType,
      fast,
      slow,
      lookback,
      threshold,
      bbWindow,
      bbStd,
      rsiPeriod,
      rsiLow,
      rsiHigh,
      entryWindow,
      exitWindow,
      stopLoss,
      trailingStop,
      volTarget,
      allowShort,
      feeBps,
      slippageBps,
    };
  }

  function warmup(p) {
    if (p.kind === "rules") return FinStrategyAgent.requiredBars(p.rules);
    if (p.kind === "ma") return p.slow;
    if (p.kind === "momentum") return p.lookback + 1;
    if (p.kind === "bollinger") return p.bbWindow;
    if (p.kind === "rsi") return p.rsiPeriod + 2;
    return Math.max(p.entryWindow, p.exitWindow) + 1;
  }

  function buildIndicators(prices) {
    const n = prices.length;
    const closes = prices.map((p) => p.close);
    const prefix = new Float64Array(n + 1);
    const prefixSq = new Float64Array(n + 1);
    const dailyRet = new Float64Array(n);
    const vol20 = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      prefix[i + 1] = prefix[i] + closes[i];
      prefixSq[i + 1] = prefixSq[i] + closes[i] * closes[i];
      if (i > 0) dailyRet[i] = closes[i] / closes[i - 1] - 1;
    }
    for (let i = 20; i < n; i++) {
      let sum = 0,
        sq = 0;
      for (let j = i - 19; j <= i; j++) {
        sum += dailyRet[j];
        sq += dailyRet[j] * dailyRet[j];
      }
      const mean = sum / 20;
      const variance = Math.max(0, sq / 20 - mean * mean);
      vol20[i] = Math.sqrt(variance * 252);
    }
    return { closes, prefix, prefixSq, dailyRet, vol20 };
  }

  function computeEMA(closes, span) {
    const out = new Float64Array(closes.length);
    const alpha = 2 / (span + 1);
    out[0] = closes[0];
    for (let i = 1; i < closes.length; i++) {
      out[i] = alpha * closes[i] + (1 - alpha) * out[i - 1];
    }
    return out;
  }

  function computeRSI(closes, period) {
    const out = new Float64Array(closes.length);
    out.fill(50);
    if (closes.length <= period) return out;
    let avgGain = 0,
      avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff > 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    for (let i = period + 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }

  function simulate(prices, ind, p, anchor, end, collectDetail = true) {
    const { closes, prefix, prefixSq, vol20 } = ind;
    const w = warmup(p);
    const ruleDirection = p.kind === "rules" ? FinStrategyAgent.compile(p.rules,prices) : null;
    const emaFast = p.kind === "ma" && p.maType === "ema" ? computeEMA(closes, p.fast) : null;
    const emaSlow = p.kind === "ma" && p.maType === "ema" ? computeEMA(closes, p.slow) : null;
    const rsiArr = p.kind === "rsi" ? computeRSI(closes, p.rsiPeriod) : null;

    let equity = 1,
      peak = 1,
      maxDrawdown = 0,
      curDdDays = 0,
      maxDdDays = 0;
    let benchPeak = 1,
      benchMDD = 0;
    let prevPos = 0,
      rawDir = 0,
      trades = 0,
      activeDays = 0;
    let entryPrice = 0,
      entryDate = "",
      entryIdx = 0,
      tradePeak = 0;
    let mean = 0,
      m2 = 0,
      downSq = 0;

    const costRate = (p.feeBps + p.slippageBps) / 10000;
    const curve = collectDetail
      ? [{ date: prices[anchor].date, equity: 1, benchmark: 1, position: 0, ret: 0 }]
      : null;
    const signals = collectDetail ? [] : null;
    const tradeList = collectDetail ? [] : null;
    const monthlyMap = collectDetail ? new Map() : null;

    function closeTrade(exitIdx, exitReason) {
      if (!collectDetail || !entryDate || prevPos === 0) return;
      const side = prevPos > 0 ? 1 : -1;
      const exitPrice = closes[exitIdx];
      const gross = side * (exitPrice / entryPrice - 1);
      const net = gross - 2 * costRate;
      tradeList.push({
        side: side > 0 ? "多" : "空",
        entryDate,
        exitDate: prices[exitIdx].date,
        entryPrice,
        exitPrice,
        ret: net,
        days: exitIdx - entryIdx,
        reason: exitReason,
      });
      entryDate = "";
    }

    for (let t = anchor + 1; t <= end; t++) {
      const iPrev = t - 1; // Strictly causal: decide using closes through t-1
      const signalIdx = iPrev;
      let exitReason = "signal";

      // Check stop-loss / trailing stop on open direction using close[t-1]
      let stopTriggered = false;
      if (rawDir !== 0 && entryPrice > 0) {
        const px = closes[signalIdx];
        if (rawDir > 0) {
          tradePeak = Math.max(tradePeak, px);
          if (p.stopLoss > 0 && px / entryPrice - 1 <= -p.stopLoss / 100) {
            stopTriggered = true;
            exitReason = "stopLoss";
          } else if (p.trailingStop > 0 && px / tradePeak - 1 <= -p.trailingStop / 100) {
            stopTriggered = true;
            exitReason = "trailingStop";
          }
        } else {
          tradePeak = Math.min(tradePeak, px);
          if (p.stopLoss > 0 && 1 - px / entryPrice <= -p.stopLoss / 100) {
            stopTriggered = true;
            exitReason = "stopLoss";
          } else if (p.trailingStop > 0 && px / tradePeak - 1 >= p.trailingStop / 100) {
            stopTriggered = true;
            exitReason = "trailingStop";
          }
        }
      }

      let nextDir = rawDir;
      if (t >= w) {
        if (ruleDirection) {
          nextDir = signalIdx >= anchor ? ruleDirection(signalIdx, rawDir, p.allowShort) : 0;
        } else if (p.kind === "ma") {
          const fVal =
            p.maType === "ema"
              ? emaFast[iPrev]
              : (prefix[t] - prefix[t - p.fast]) / p.fast;
          const sVal =
            p.maType === "ema"
              ? emaSlow[iPrev]
              : (prefix[t] - prefix[t - p.slow]) / p.slow;
          nextDir = fVal > sVal ? 1 : p.allowShort ? -1 : 0;
        } else if (p.kind === "momentum") {
          const mom = (closes[iPrev] / closes[iPrev - p.lookback] - 1) * 100;
          if (mom > p.threshold) nextDir = 1;
          else if (p.allowShort && mom < -p.threshold) nextDir = -1;
          else nextDir = 0;
        } else if (p.kind === "bollinger") {
          const m = (prefix[t] - prefix[t - p.bbWindow]) / p.bbWindow;
          const sq = (prefixSq[t] - prefixSq[t - p.bbWindow]) / p.bbWindow;
          const sd = Math.sqrt(Math.max(0, sq - m * m));
          const px = closes[iPrev];
          if (px < m - p.bbStd * sd) nextDir = 1;
          else if (px > m + p.bbStd * sd) nextDir = p.allowShort ? -1 : 0;
          else if (rawDir === 1 && px >= m) nextDir = 0;
          else if (rawDir === -1 && px <= m) nextDir = 0;
        } else if (p.kind === "rsi") {
          const rVal = rsiArr[iPrev];
          if (rVal <= p.rsiLow) nextDir = 1;
          else if (rVal >= p.rsiHigh) nextDir = p.allowShort ? -1 : 0;
        } else if (p.kind === "donchian") {
          let hi = -Infinity,
            lo = Infinity;
          for (let j = t - p.entryWindow; j < iPrev; j++) {
            if (j >= 0 && closes[j] > hi) hi = closes[j];
          }
          for (let j = t - p.exitWindow; j < iPrev; j++) {
            if (j >= 0 && closes[j] < lo) lo = closes[j];
          }
          const px = closes[iPrev];
          if (px > hi) nextDir = 1;
          else if (px < lo) nextDir = p.allowShort ? -1 : 0;
        }
      } else {
        nextDir = 0;
      }

      if (stopTriggered && nextDir === rawDir) {
        nextDir = 0;
      }

      // Position sizing with optional Volatility Targeting
      let scale = 1;
      if (p.volTarget > 0 && vol20[signalIdx] > 0.01) {
        scale = Math.min(1.5, Math.max(0.1, (p.volTarget / 100) / vol20[signalIdx]));
      }
      const pos = nextDir * scale;

      // Compound rules observe yesterday's close and fill at today's close.
      // The legacy template simulators enter at the previous close.
      const entryIdxToday = ruleDirection ? t : iPrev;
      const prevDir = Math.sign(prevPos);
      const curDir = Math.sign(pos);
      if (curDir !== prevDir) {
        if (prevDir !== 0) closeTrade(entryIdxToday, exitReason);
        if (curDir !== 0) {
          entryPrice = closes[entryIdxToday];
          entryDate = prices[entryIdxToday].date;
          entryIdx = entryIdxToday;
          tradePeak = closes[iPrev];
          if (collectDetail) {
            signals.push({
              idx: t - anchor,
              date: prices[t].date,
              type: curDir > 0 ? "buy" : "short",
            });
          }
        } else if (collectDetail) {
          signals.push({
            idx: t - anchor,
            date: prices[t].date,
            type: stopTriggered ? "stop" : "sell",
          });
        }
      }

      const turnover = Math.abs(pos - prevPos);
      if (curDir !== prevDir) trades++;
      const heldDuringPeriod = ruleDirection ? prevPos : pos;
      if (Math.abs(heldDuringPeriod) > 0.001) activeDays++;

      const marketRet = closes[t] / closes[t - 1] - 1;
      const netRet = (1 - costRate * turnover) * (1 + heldDuringPeriod * marketRet) - 1;
      prevPos = pos;
      rawDir = nextDir;

      equity *= 1 + netRet;
      if (!Number.isFinite(equity) || equity <= 0) {
        fail("价格变化超出可计算范围，请核对行情数据或关闭杠杆。");
      }

      if (equity >= peak) {
        peak = equity;
        curDdDays = 0;
      } else {
        curDdDays++;
        if (curDdDays > maxDdDays) maxDdDays = curDdDays;
      }
      maxDrawdown = Math.max(maxDrawdown, 1 - equity / peak);

      const bench = closes[t] / closes[anchor];
      benchPeak = Math.max(benchPeak, bench);
      benchMDD = Math.max(benchMDD, 1 - bench / benchPeak);

      const k = t - anchor;
      const delta = netRet - mean;
      mean += delta / k;
      m2 += delta * (netRet - mean);
      if (netRet < 0) downSq += netRet * netRet;

      if (collectDetail) {
        curve.push({ date: prices[t].date, equity, benchmark: bench, position: pos, ret: netRet });
        const ym = prices[t].date.slice(0, 7);
        monthlyMap.set(ym, (monthlyMap.get(ym) ?? 1) * (1 + netRet));
      }
    }

    if (!ruleDirection && collectDetail && prevPos !== 0 && entryDate) {
      closeTrade(end, "end");
    }

    const periods = end - anchor;
    const vol = periods > 1 ? Math.sqrt(Math.max(0, m2 / (periods - 1))) : 0;
    const downDev = periods > 1 ? Math.sqrt(downSq / periods) : 0;
    const annualVol = vol * Math.sqrt(252);
    const annualReturn = Math.expm1((252 / periods) * Math.log(equity));
    const benchFinal = closes[end] / closes[anchor];
    const benchmarkAnnualReturn = Math.expm1((252 / periods) * Math.log(benchFinal));
    const sharpe = vol > 0 ? (mean / vol) * Math.sqrt(252) : 0;
    const sortino = downDev > 0 ? (mean / downDev) * Math.sqrt(252) : 0;
    const calmar = maxDrawdown > 0.0001 ? annualReturn / maxDrawdown : 0;

    let winRate = 0,
      profitFactor = 0,
      avgWin = 0,
      avgLoss = 0,
      avgHoldDays = 0;
    if (collectDetail && tradeList.length) {
      const wins = tradeList.filter((tr) => tr.ret > 0);
      const losses = tradeList.filter((tr) => tr.ret <= 0);
      winRate = wins.length / tradeList.length;
      const sumWin = wins.reduce((s, tr) => s + tr.ret, 0);
      const sumLoss = Math.abs(losses.reduce((s, tr) => s + tr.ret, 0));
      profitFactor = sumLoss > 1e-9 ? sumWin / sumLoss : sumWin > 0 ? 9.99 : 0;
      avgWin = wins.length ? sumWin / wins.length : 0;
      avgLoss = losses.length ? -sumLoss / losses.length : 0;
      avgHoldDays = tradeList.reduce((s, tr) => s + tr.days, 0) / tradeList.length;
    }

    let monthly = null;
    if (collectDetail) {
      const yearsSet = new Set();
      monthlyMap.forEach((_, ym) => yearsSet.add(ym.slice(0, 4)));
      const years = Array.from(yearsSet).sort();
      const grid = {};
      for (const yr of years) {
        const months = Array(12).fill(null);
        let ytd = 1;
        for (let m = 0; m < 12; m++) {
          const key = yr + "-" + String(m + 1).padStart(2, "0");
          if (monthlyMap.has(key)) {
            const val = monthlyMap.get(key) - 1;
            months[m] = val;
            ytd *= 1 + val;
          }
        }
        grid[yr] = { months, ytd: ytd - 1 };
      }
      monthly = { years, grid };
    }

    const metrics = {
      totalReturn: equity - 1,
      benchmarkReturn: benchFinal - 1,
      excessReturn: equity - benchFinal,
      annualReturn,
      benchmarkAnnualReturn,
      annualVol,
      sharpe,
      sortino,
      calmar,
      maxDrawdown,
      benchmarkMDD: benchMDD,
      maxDrawdownDays: maxDdDays,
      trades,
      winRate,
      profitFactor,
      avgWin,
      avgLoss,
      avgHoldDays,
      exposure: activeDays / periods,
    };

    return { curve, signals, tradeList, monthly, metrics, params: { ...p } };
  }

  function backtest(prices, input = {}) {
    validatePrices(prices);
    const p = normalizeParams(input);
    if (prices.length <= warmup(p) + 2) {
      fail("行情样本不足，需多于 " + (warmup(p) + 2) + " 个交易日。");
    }
    const ind = buildIndicators(prices);
    return simulate(prices, ind, p, 0, prices.length - 1, true);
  }

  function verifySplit(prices, input, splitRatio = 0.7) {
    validatePrices(prices);
    const p = normalizeParams(input);
    const split = Math.floor(prices.length * splitRatio);
    if (!Number.isFinite(split) || split < warmup(p) + 3 || prices.length - split < 10) {
      fail("时间切分后的样本不足，请延长回测区间或缩短窗口。");
    }
    const ind = buildIndicators(prices);
    return {splitDate:prices[split].date, train:simulate(prices,ind,p,0,split-1,false).metrics,
      test:simulate(prices,ind,p,split-1,prices.length-1,false).metrics};
  }

  function optimize(prices, input = {}, splitRatio = 0.7) {
    validatePrices(prices);
    const p = normalizeParams(input);
    if (p.kind === "rules") fail("组合规则使用固定参数样本外验证。");
    const ratio = Math.max(0.5, Math.min(0.85, Number(splitRatio) || 0.7));
    const ind = buildIndicators(prices);
    const split = Math.floor(prices.length * ratio);
    if (split < warmup(p) + 12 || prices.length - split < 10) {
      fail("训练样本或留出样本不足，请缩短策略窗口或调整切分比例。");
    }
    const unique = (arr) => Array.from(new Set(arr)).sort((a, b) => a - b);
    const candidates = [];
    let gridMeta = null;

    if (p.kind === "ma") {
      const xs = unique([3, 5, 8, 10, 15, 20, p.fast]).filter((v) => v < 60);
      const ys = unique([15, 25, 40, 60, 90, 120, p.slow]).filter((v) => v + 10 <= split);
      gridMeta = { xLabel: "快线", yLabel: "慢线", xs, ys, cells: [] };
      for (const f of xs) {
        for (const s of ys) {
          if (f < s) candidates.push({ cand: { ...p, fast: f, slow: s }, x: f, y: s });
        }
      }
    } else if (p.kind === "bollinger") {
      const xs = unique([10, 15, 20, 30, 40, p.bbWindow]).filter((v) => v + 10 <= split);
      const ys = unique([1.2, 1.5, 2.0, 2.5, 3.0, p.bbStd]);
      gridMeta = { xLabel: "窗口", yLabel: "倍σ", xs, ys, cells: [] };
      for (const w of xs) {
        for (const s of ys) {
          candidates.push({ cand: { ...p, bbWindow: w, bbStd: s }, x: w, y: s });
        }
      }
    } else if (p.kind === "rsi") {
      const xs = unique([20, 25, 30, 35, 40, p.rsiLow]);
      const ys = unique([60, 65, 70, 75, 80, p.rsiHigh]);
      gridMeta = { xLabel: "超卖", yLabel: "超买", xs, ys, cells: [] };
      for (const lo of xs) {
        for (const hi of ys) {
          if (lo < hi - 10) candidates.push({ cand: { ...p, rsiLow: lo, rsiHigh: hi }, x: lo, y: hi });
        }
      }
    } else if (p.kind === "donchian") {
      const xs = unique([10, 15, 20, 30, 45, p.entryWindow]).filter((v) => v + 10 <= split);
      const ys = unique([5, 10, 15, 20, 30, p.exitWindow]).filter((v) => v + 10 <= split);
      gridMeta = { xLabel: "入场", yLabel: "离场", xs, ys, cells: [] };
      for (const en of xs) {
        for (const ex of ys) {
          candidates.push({ cand: { ...p, entryWindow: en, exitWindow: ex }, x: en, y: ex });
        }
      }
    } else {
      const xs = unique([5, 10, 15, 20, 30, 45, 60, 90, p.lookback]).filter((v) => v + 11 <= split);
      const ys = unique([-1, 0, 1, 2, 3, p.threshold]);
      gridMeta = { xLabel: "回看", yLabel: "阈值%", xs, ys, cells: [] };
      for (const lb of xs) {
        for (const th of ys) {
          candidates.push({ cand: { ...p, lookback: lb, threshold: th }, x: lb, y: th });
        }
      }
    }

    let best = null;
    for (const item of candidates) {
      const run = simulate(prices, ind, item.cand, 0, split - 1, false);
      gridMeta.cells.push({
        x: item.x,
        y: item.y,
        params: item.cand,
        sharpe: run.metrics.sharpe,
        totalReturn: run.metrics.totalReturn,
        maxDrawdown: run.metrics.maxDrawdown,
        calmar: run.metrics.calmar,
      });
      if (
        !best ||
        run.metrics.sharpe > best.metrics.sharpe ||
        (run.metrics.sharpe === best.metrics.sharpe &&
          run.metrics.totalReturn > best.metrics.totalReturn)
      ) {
        best = run;
      }
    }

    const test = simulate(prices, ind, best.params, split - 1, prices.length - 1, true);
    const baselineTest = simulate(prices, ind, p, split - 1, prices.length - 1, false);
    const oosDecay =
      best.metrics.sharpe > 0.05
        ? 1 - test.metrics.sharpe / best.metrics.sharpe
        : 0;

    return {
      params: best.params,
      train: best,
      test,
      baselineTest,
      splitIndex: split,
      splitRatio: ratio,
      splitDate: prices[split].date,
      candidates: candidates.length,
      oosDecay,
      grid: gridMeta,
    };
  }

  function generateQuantCode(p, sourceName = "market.csv") {
    const lines = [
      "# Findex 自动生成量化策略复现代码 (Python / pandas)",
      "# 数据源: " + sourceName,
      "import numpy as np",
      "import pandas as pd",
      "",
      'df = pd.read_csv("prices.csv", parse_dates=["date"]).sort_values("date").reset_index(drop=True)',
      'close = df["close"]',
      "ret = close.pct_change().fillna(0.0)",
      "",
    ];
    if (p.kind === "ma") {
      if (p.maType === "ema") {
        lines.push(`fast = close.ewm(span=${p.fast}, adjust=False).mean()`);
        lines.push(`slow = close.ewm(span=${p.slow}, adjust=False).mean()`);
      } else {
        lines.push(`fast = close.rolling(${p.fast}).mean()`);
        lines.push(`slow = close.rolling(${p.slow}).mean()`);
      }
      lines.push(
        p.allowShort
          ? "signal = np.where(fast > slow, 1.0, -1.0)"
          : "signal = (fast > slow).astype(float)"
      );
    } else if (p.kind === "momentum") {
      lines.push(`mom = close.pct_change(${p.lookback}) * 100.0`);
      lines.push(
        p.allowShort
          ? `signal = np.where(mom > ${p.threshold}, 1.0, np.where(mom < -${p.threshold}, -1.0, 0.0))`
          : `signal = (mom > ${p.threshold}).astype(float)`
      );
    } else if (p.kind === "bollinger") {
      lines.push(`mid = close.rolling(${p.bbWindow}).mean()`);
      lines.push(`std = close.rolling(${p.bbWindow}).std(ddof=0)`);
      lines.push(`upper, lower = mid + ${p.bbStd} * std, mid - ${p.bbStd} * std`);
      lines.push("signal = pd.Series(np.nan, index=df.index)");
      lines.push("signal[close < lower] = 1.0");
      lines.push(p.allowShort ? "signal[close > upper] = -1.0" : "signal[close > upper] = 0.0");
      lines.push("signal = signal.ffill().fillna(0.0)");
    } else if (p.kind === "rsi") {
      lines.push("delta = close.diff()");
      lines.push(`gain = delta.clip(lower=0).ewm(alpha=1/${p.rsiPeriod}, adjust=False).mean()`);
      lines.push(`loss = (-delta.clip(upper=0)).ewm(alpha=1/${p.rsiPeriod}, adjust=False).mean()`);
      lines.push("rsi = 100 - 100 / (1 + gain / loss.replace(0, np.nan))");
      lines.push("signal = pd.Series(np.nan, index=df.index)");
      lines.push(`signal[rsi <= ${p.rsiLow}] = 1.0`);
      lines.push(p.allowShort ? `signal[rsi >= ${p.rsiHigh}] = -1.0` : `signal[rsi >= ${p.rsiHigh}] = 0.0`);
      lines.push("signal = signal.ffill().fillna(0.0)");
    } else {
      lines.push(`high_n = close.shift(1).rolling(${p.entryWindow}).max()`);
      lines.push(`low_m = close.shift(1).rolling(${p.exitWindow}).min()`);
      lines.push("signal = pd.Series(np.nan, index=df.index)");
      lines.push("signal[close > high_n] = 1.0");
      lines.push(p.allowShort ? "signal[close < low_m] = -1.0" : "signal[close < low_m] = 0.0");
      lines.push("signal = signal.ffill().fillna(0.0)");
    }
    lines.push("pos = pd.Series(signal, index=df.index).shift(1).fillna(0.0)  # 严格 T-1 因果信号");
    if (p.volTarget > 0) {
      lines.push("vol20 = ret.rolling(20).std() * np.sqrt(252)");
      lines.push(`pos = pos * (${(p.volTarget / 100).toFixed(3)} / vol20).clip(0.1, 1.5).shift(1).fillna(1.0)`);
    }
    const cost = ((p.feeBps + p.slippageBps) / 10000).toFixed(6);
    lines.push("turnover = pos.diff().abs().fillna(0.0)");
    lines.push(`net_ret = (1 - ${cost} * turnover) * (1 + pos * ret) - 1`);
    lines.push("equity = (1 + net_ret).cumprod()");
    lines.push('sharpe = net_ret.mean() / net_ret.std() * np.sqrt(252)');
    lines.push('mdd = (1 - equity / equity.cummax()).max()');
    lines.push('print(f"累计收益: {equity.iloc[-1]-1:.2%} | 夏普: {sharpe:.2f} | 最大回撤: {mdd:.2%}")');
    return lines.join("\n");
  }

  /* ==================== ECONOMETRIC / RESEARCH ENGINE ==================== */

  function logGamma(z) {
    const c = [
      676.5203681218851, -1259.1392167224028, 771.3234287776531,
      -176.6150291621406, 12.507343278686905, -0.13857109526572012,
      9.984369578019572e-6, 1.5056327351493116e-7,
    ];
    z--;
    let acc = 0.99999999999980993;
    for (let i = 0; i < c.length; i++) acc += c[i] / (z + i + 1);
    return (
      0.5 * Math.log(2 * Math.PI) +
      (z + 0.5) * Math.log(z + 7.5) -
      z -
      7.5 +
      Math.log(acc)
    );
  }

  function betaFraction(a, b, x) {
    const safe = (v) => (Math.abs(v) < 1e-300 ? 1e-300 : v);
    let c = 1,
      d = 1 / safe(1 - ((a + b) * x) / (a + 1)),
      h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
      d = 1 / safe(1 + aa * d);
      c = safe(1 + aa / c);
      h *= d * c;
      aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
      d = 1 / safe(1 + aa * d);
      c = safe(1 + aa / c);
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 3e-14) break;
    }
    return h;
  }

  function studentTail(t, df) {
    if (!Number.isFinite(t)) return 0;
    if (t === 0) return 1;
    const x = df / (df + t * t),
      a = df / 2,
      b = 0.5;
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const weight = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x)
    );
    const prob =
      x < (a + 1) / (a + b + 2)
        ? (weight * betaFraction(a, b, x)) / a
        : 1 - (weight * betaFraction(b, a, 1 - x)) / b;
    return Math.min(1, Math.max(0, prob));
  }

  function normalTail(z) {
    const x = Math.abs(z) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const poly =
      t *
      (0.254829592 +
        t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
    return Math.min(1, Math.max(0, poly * Math.exp(-x * x)));
  }

  function normPdf(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }

  function normCdf(z) {
    if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
    const tail = 0.5 * normalTail(z);
    return z >= 0 ? 1 - tail : tail;
  }

  function chiSquareTail(x, df) {
    if (x <= 0 || df < 1) return 1;
    // Wilson-Hilferty cube-root approximation (very accurate for df >= 1)
    if (df === 1) return normalTail(Math.sqrt(x));
    const z = (Math.pow(x / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
    return z <= 0 ? 1 - normalTail(z) / 2 : normalTail(z) / 2;
  }

  function fTail(f, df1, df2) {
    if (df1 < 1 || df2 < 1 || !Number.isFinite(df1) || !Number.isFinite(df2)) return NaN;
    if (!Number.isFinite(f)) return f > 0 ? 0 : 1;
    if (f <= 0) return 1;
    const x = df2 / (df2 + df1 * f);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const a = df2 / 2, b = df1 / 2;
    const weight = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x)
    );
    const prob =
      x < (a + 1) / (a + b + 2)
        ? (weight * betaFraction(a, b, x)) / a
        : 1 - (weight * betaFraction(b, a, 1 - x)) / b;
    return Math.min(1, Math.max(0, prob));
  }

  function jacobiEigenSymmetric(A, tol = 1e-12, maxIter = 100) {
    const k = A.length;
    const M = A.map((row) => row.slice());
    const V = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0)));
    if (k <= 1) return { values: Float64Array.from(k ? [M[0][0]] : []), vectors: V };
    const limit = Math.max(maxIter, k * k * 8);
    for (let iter = 0; iter < limit; iter++) {
      let p = 0, q = 1, maxOff = 0;
      for (let i = 0; i < k; i++) {
        for (let j = i + 1; j < k; j++) {
          const av = Math.abs(M[i][j]);
          if (av > maxOff) { maxOff = av; p = i; q = j; }
        }
      }
      if (maxOff <= tol) break;
      const app = M[p][p], aqq = M[q][q], apq = M[p][q];
      const tau = (aqq - app) / (2 * apq);
      const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
      const c = 1 / Math.sqrt(1 + t * t);
      const s = t * c;
      M[p][p] = app - t * apq;
      M[q][q] = aqq + t * apq;
      M[p][q] = 0;
      M[q][p] = 0;
      for (let r = 0; r < k; r++) {
        if (r !== p && r !== q) {
          const mrp = M[r][p], mrq = M[r][q];
          M[r][p] = c * mrp - s * mrq;
          M[p][r] = M[r][p];
          M[r][q] = s * mrp + c * mrq;
          M[q][r] = M[r][q];
        }
        const vrp = V[r][p], vrq = V[r][q];
        V[r][p] = c * vrp - s * vrq;
        V[r][q] = s * vrp + c * vrq;
      }
    }
    const values = new Float64Array(k);
    for (let i = 0; i < k; i++) values[i] = M[i][i];
    return { values, vectors: V };
  }

  function makePsdSymmetric(mat) {
    const k = mat.length;
    const sym = Array.from({ length: k }, (_, i) =>
      Array.from({ length: k }, (_, j) => 0.5 * (mat[i][j] + mat[j][i]))
    );
    const { values, vectors } = jacobiEigenSymmetric(sym);
    let needsClip = false;
    for (let i = 0; i < k; i++) {
      if (values[i] < -1e-14 || sym[i][i] < 0) { needsClip = true; break; }
    }
    if (!needsClip) return { matrix: sym, adjusted: false };
    const out = Array.from({ length: k }, () => Array(k).fill(0));
    for (let e = 0; e < k; e++) {
      const lam = values[e] > 0 ? values[e] : 0;
      if (!lam) continue;
      for (let i = 0; i < k; i++) {
        const vi = vectors[i][e] * lam;
        for (let j = i; j < k; j++) out[i][j] += vi * vectors[j][e];
      }
    }
    for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) out[i][j] = out[j][i];
    return { matrix: out, adjusted: true };
  }

  function critical95(df) {
    let low = 0,
      high = 13;
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2;
      if (studentTail(mid, df) > 0.05) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  const dot = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  };

  function invert(matrix) {
    const k = matrix.length;
    const work = matrix.map((row, i) =>
      row.concat(Array.from({ length: k }, (_, j) => Number(i === j)))
    );
    const scaleRef = Math.max(1, ...matrix.map((r, i) => Math.abs(r[i])));
    for (let j = 0; j < k; j++) {
      let pivot = j;
      for (let i = j + 1; i < k; i++) {
        if (Math.abs(work[i][j]) > Math.abs(work[pivot][j])) pivot = i;
      }
      if (Math.abs(work[pivot][j]) <= 1e-10 * scaleRef) {
        fail("解释变量或固定效应存在完全/高度共线，请调整控制变量或固定效应设定。");
      }
      [work[j], work[pivot]] = [work[pivot], work[j]];
      const v = work[j][j];
      for (let m = 0; m < 2 * k; m++) work[j][m] /= v;
      for (let i = 0; i < k; i++) {
        if (i === j) continue;
        const f = work[i][j];
        for (let m = 0; m < 2 * k; m++) work[i][m] -= f * work[j][m];
      }
    }
    return work.map((row) => row.slice(k));
  }

  function quantile(sorted, p) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * p;
    const left = Math.floor(pos);
    return sorted[left] + (sorted[Math.ceil(pos)] - sorted[left]) * (pos - left);
  }

  function winsorizeMatrix(data, pct = 0.01) {
    if (!data.length || pct <= 0) return data;
    const cols = data[0].length;
    const bounds = Array.from({ length: cols }, (_, j) => {
      const sorted = data.map((r) => r[j]).sort((a, b) => a - b);
      if (sorted.every(v=>v===0 || v===1)) return [0,1];
      return [quantile(sorted, pct), quantile(sorted, 1 - pct)];
    });
    return data.map((row) =>
      row.map((v, j) => Math.max(bounds[j][0], Math.min(bounds[j][1], v)))
    );
  }

  // Alternating projections (Frisch-Waugh-Lovell) for 1-way, 2-way, or multi-way Fixed Effects absorption (supports analytic weights)
  function demeanVector(values, groupsList, weights = null) {
    const n = values.length;
    const out = Float64Array.from(values);
    if (!groupsList.length) return out;
    const hasW = Boolean(weights && weights.length === n);
    const encoded = groupsList.map(groups => {
      const map = new Map();
      const ids = new Int32Array(n);
      let nextId = 0;
      for (let i = 0; i < n; i++) {
        let id = map.get(groups[i]);
        if (id === undefined) { id = nextId++; map.set(groups[i], id); }
        ids[i] = id;
      }
      const counts = new Float64Array(nextId);
      if (hasW) {
        for (let i = 0; i < n; i++) counts[ids[i]] += weights[i];
      } else {
        for (let i = 0; i < n; i++) counts[ids[i]]++;
      }
      return { ids, counts, sums: new Float64Array(nextId), k: nextId };
    });
    const maxIter = encoded.length === 1 ? 1 : 120;
    for (let iter = 0; iter < maxIter; iter++) {
      let maxDiff = 0;
      for (let g = 0; g < encoded.length; g++) {
        const { ids, counts, sums, k } = encoded[g];
        sums.fill(0);
        if (hasW) {
          for (let i = 0; i < n; i++) sums[ids[i]] += weights[i] * out[i];
        } else {
          for (let i = 0; i < n; i++) sums[ids[i]] += out[i];
        }
        for (let j = 0; j < k; j++) sums[j] = counts[j] > 0 ? sums[j] / counts[j] : 0;
        for (let i = 0; i < n; i++) {
          const m = sums[ids[i]];
          out[i] -= m;
          if (Math.abs(m) > maxDiff) maxDiff = Math.abs(m);
        }
      }
      if (maxDiff < 1e-10) break;
    }
    return out;
  }

  function independentCols(Z, kEff, minProtected) {
    // Modified Gram-Schmidt on standardized columns to identify linearly dependent controls
    const n = Z.length;
    const basis = [];
    const kept = [];
    for (let j = 0; j < kEff; j++) {
      const v = new Float64Array(n);
      let norm0 = 0;
      for (let i = 0; i < n; i++) { const val = Z[i][j]; v[i] = val; norm0 += val * val; }
      for (const b of basis) {
        let proj = 0;
        for (let i = 0; i < n; i++) proj += v[i] * b[i];
        for (let i = 0; i < n; i++) v[i] -= proj * b[i];
      }
      let norm2 = 0;
      for (let i = 0; i < n; i++) norm2 += v[i] * v[i];
      if (norm0 > 0 && norm2 / norm0 > 1e-10) {
        const invN = 1 / Math.sqrt(norm2);
        for (let i = 0; i < n; i++) v[i] *= invN;
        basis.push(v);
        kept.push(j);
      } else if (j < minProtected) {
        return null; // Protected regressor (intercept or main X) itself is collinear
      }
    }
    return kept;
  }

  function isFeNestedInCluster(feGrp, clGrp) {
    if (!feGrp || !clGrp || feGrp.length !== clGrp.length) return false;
    const map = new Map();
    for (let i = 0; i < feGrp.length; i++) {
      const fk = feGrp[i], ck = clGrp[i];
      const prev = map.get(fk);
      if (prev === undefined) map.set(fk, ck);
      else if (prev !== ck) return false;
    }
    return true;
  }

  function computeClusterNestedAbsorbedDF(feSub, clGroupsList) {
    if (!feSub.length || !clGroupsList.length) {
      return feSub.reduce((sum, grp, idx) => sum + (idx === 0 ? new Set(grp).size : Math.max(0, new Set(grp).size - 1)), 0);
    }
    let nonNestedIdx = 0;
    let total = 0;
    for (let g = 0; g < feSub.length; g++) {
      const grp = feSub[g];
      const nested = clGroupsList.some((cg) => cg && isFeNestedInCluster(grp, cg));
      if (nested) continue;
      const uniq = new Set(grp).size;
      total += nonNestedIdx === 0 ? uniq : Math.max(0, uniq - 1);
      nonNestedIdx++;
    }
    return total;
  }

  function countSingletonObs(feSub) {
    if (!feSub.length) return 0;
    const n = feSub[0].length;
    const singleSet = new Set();
    for (let g = 0; g < feSub.length; g++) {
      const grp = feSub[g];
      const cnt = new Map();
      for (let i = 0; i < n; i++) cnt.set(grp[i], (cnt.get(grp[i]) || 0) + 1);
      for (let i = 0; i < n; i++) if ((cnt.get(grp[i]) || 0) <= 1) singleSet.add(i);
    }
    return singleSet.size;
  }

  function fitLinearCore(Y, Xcols, names, { feGroups = [], seType = "hc1", clusterGroups = null, clusterGroups2 = null, protectedCount = 1, maxLags = null, returnVcov = false, weights = null, dropSingletons = false, nestedClusterDof = true } = {}) {
    const origN = Y.length;
    let activeIdx = Array.from({ length: origN }, (_, i) => i);
    let zeroWeightDropped = 0;
    let singletonsDropped = 0;

    if (weights) {
      if (weights.length !== origN) fail("权重向量长度与观测样本数不一致。");
      const nextIdx = [];
      for (let i = 0; i < origN; i++) {
        const w = weights[i];
        if (!Number.isFinite(w) || w < 0) fail("回归权重须为非负有限数值。");
        if (w === 0) { zeroWeightDropped++; continue; }
        nextIdx.push(i);
      }
      activeIdx = nextIdx;
    }

    if (dropSingletons && feGroups.length > 0 && activeIdx.length > 0) {
      let changed = true;
      while (changed && activeIdx.length > 0) {
        changed = false;
        const dropSet = new Set();
        for (let g = 0; g < feGroups.length; g++) {
          const grp = feGroups[g];
          const cnt = new Map();
          for (const idx of activeIdx) cnt.set(grp[idx], (cnt.get(grp[idx]) || 0) + 1);
          for (const idx of activeIdx) {
            if (cnt.get(grp[idx]) <= 1) dropSet.add(idx);
          }
        }
        if (dropSet.size > 0) {
          singletonsDropped += dropSet.size;
          activeIdx = activeIdx.filter((idx) => !dropSet.has(idx));
          changed = true;
        }
      }
    }

    const n = activeIdx.length;
    if (n < 3) fail("剔除零权重或单观测固定效应组后有效样本不足（N=" + n + "）。");
    const needSlice = n !== origN;
    const Ysub = needSlice ? activeIdx.map((i) => Y[i]) : Y;
    const Xsub = needSlice ? Xcols.map((col) => activeIdx.map((i) => col[i])) : Xcols;
    const feSub = needSlice ? feGroups.map((grp) => activeIdx.map((i) => grp[i])) : feGroups;

    let c1Sub = null, c2Sub = null;
    if (Array.isArray(clusterGroups) && clusterGroups.length === 2 && Array.isArray(clusterGroups[0]) && Array.isArray(clusterGroups[1]) && clusterGroups[0].length === origN) {
      c1Sub = needSlice ? activeIdx.map((i) => clusterGroups[0][i]) : clusterGroups[0];
      c2Sub = needSlice ? activeIdx.map((i) => clusterGroups[1][i]) : clusterGroups[1];
    } else {
      c1Sub = clusterGroups && clusterGroups.length === origN ? (needSlice ? activeIdx.map((i) => clusterGroups[i]) : clusterGroups) : null;
      c2Sub = clusterGroups2 && clusterGroups2.length === origN ? (needSlice ? activeIdx.map((i) => clusterGroups2[i]) : clusterGroups2) : null;
    }

    let wNorm = null;
    if (weights) {
      const wRaw = activeIdx.map((i) => weights[i]);
      const wSum = wRaw.reduce((s, v) => s + v, 0);
      if (!(wSum > 0)) fail("回归权重之和须大于 0。");
      wNorm = wRaw.map((v) => (v * n) / wSum);
    }

    const p = Xsub.length;
    const useFE = feSub.length > 0;
    const absorbedDF = feSub.reduce((sum, grp, idx) => {
      const uniq = new Set(grp).size;
      return sum + (idx === 0 ? uniq : Math.max(0, uniq - 1));
    }, 0);
    const k = useFE ? p : p + 1;
    const df = n - k - absorbedDF;
    if (df < 2) fail("有效自由度不足（df=" + df + "），请增加样本量或减少控制变量/固定效应。");

    // Demean if FE active, otherwise add intercept
    let yWork, xWork, activeNames = [], omitted = [];
    if (useFE) {
      yWork = Array.from(demeanVector(Ysub, feSub, wNorm));
      const demeaned = Xsub.map((col) => Array.from(demeanVector(col, feSub, wNorm)));
      xWork = [];
      for (let j = 0; j < demeaned.length; j++) {
        let ss = 0;
        for (let i = 0; i < n; i++) ss += (wNorm ? wNorm[i] : 1) * demeaned[j][i] * demeaned[j][i];
        const sc = Math.sqrt(ss / n);
        if (!Number.isFinite(sc) || sc < 1e-10) {
          if (j < protectedCount) {
            fail("核心解释变量「" + names[j] + "」在当前固定效应设定下无组内变异（被吸收），请关闭对应固定效应或更换变量。");
          }
          omitted.push(names[j]);
        } else {
          xWork.push(demeaned[j]);
          activeNames.push(names[j]);
        }
      }
    } else {
      yWork = Ysub.slice();
      xWork = [Array(n).fill(1)];
      for (let j = 0; j < Xsub.length; j++) {
        const col = Xsub[j];
        let mean = 0;
        for (let i = 0; i < n; i++) mean += (wNorm ? wNorm[i] : 1) * col[i];
        mean /= n;
        let ss = 0;
        for (let i = 0; i < n; i++) ss += (wNorm ? wNorm[i] : 1) * (col[i] - mean) ** 2;
        if (!Number.isFinite(ss) || Math.sqrt(ss / n) < 1e-12) {
          if (j < protectedCount) {
            fail("变量「" + names[j] + "」在当前样本下没有变化，请调整变量选择。");
          }
          omitted.push(names[j]);
        } else {
          xWork.push(col.slice());
          activeNames.push(names[j]);
        }
      }
    }

    if (!activeNames.length) fail("全部解释变量在当前样本或固定效应下均无变异。");

    let kEff = xWork.length;
    let dfEff = n - kEff - absorbedDF;
    if (dfEff < 2) fail("有效自由度不足（df=" + dfEff + "），请增加样本量或减少控制变量/固定效应。");

    // Standardize predictors for numerical stability
    let scales = xWork.map((col, j) => {
      if (!useFE && j === 0) return 1;
      let ss = 0;
      for (let i = 0; i < n; i++) ss += (wNorm ? wNorm[i] : 1) * col[i] * col[i];
      const sc = Math.sqrt(ss / n);
      if (!Number.isFinite(sc) || sc < 1e-12) {
        const varName = useFE ? activeNames[j] : activeNames[j - 1];
        fail("变量「" + varName + "」在当前样本下没有变化，请调整变量选择。");
      }
      return sc;
    });

    let Z = Array.from({ length: n }, (_, i) =>
      Array.from({ length: kEff }, (_, j) => xWork[j][i] / scales[j])
    );

    const buildGram = () => {
      const g = Array.from({ length: kEff }, () => Array(kEff).fill(0));
      const r = Array(kEff).fill(0);
      for (let i = 0; i < n; i++) {
        const wi = wNorm ? wNorm[i] : 1;
        for (let j = 0; j < kEff; j++) {
          const wz = wi * Z[i][j];
          r[j] += wz * yWork[i];
          for (let m = j; m < kEff; m++) g[j][m] += wz * Z[i][m];
        }
      }
      for (let j = 0; j < kEff; j++) for (let m = 0; m < j; m++) g[j][m] = g[m][j];
      return { g, r };
    };

    let { g: gram, r: rhs } = buildGram();
    let inv;
    try {
      inv = invert(gram);
    } catch (err) {
      // Automatically omit collinear non-protected controls (like Stata reghdfe), preserving protected regressors
      const minProt = useFE ? protectedCount : protectedCount + 1;
      const Zw = wNorm ? Z.map((row, i) => { const sw = Math.sqrt(wNorm[i]); return row.map((v) => v * sw); }) : Z;
      const kept = independentCols(Zw, kEff, minProt);
      if (!kept || kept.length === kEff || kept.length < (useFE ? 1 : 2)) throw err;
      const keptSet = new Set(kept);
      for (let j = useFE ? 0 : 1; j < kEff; j++) {
        if (!keptSet.has(j)) omitted.push(useFE ? activeNames[j] : activeNames[j - 1]);
      }
      xWork = kept.map(j => xWork[j]);
      scales = kept.map(j => scales[j]);
      activeNames = kept.filter(j => useFE || j > 0).map(j => (useFE ? activeNames[j] : activeNames[j - 1]));
      kEff = xWork.length;
      dfEff = n - kEff - absorbedDF;
      if (dfEff < 2) fail("有效自由度不足（df=" + dfEff + "），请增加样本量或减少控制变量/固定效应。");
      Z = Array.from({ length: n }, (_, i) => Array.from({ length: kEff }, (_, j) => xWork[j][i] / scales[j]));
      ({ g: gram, r: rhs } = buildGram());
      inv = invert(gram);
    }
    const betaZ = inv.map((row) => dot(row, rhs));
    const coef = betaZ.map((b, j) => b / scales[j]);

    const fittedWork = Z.map((row) => dot(row, betaZ));
    const residuals = yWork.map((yv, i) => yv - fittedWork[i]);
    let sse = 0, yMean = 0, yWorkMean = 0;
    for (let i = 0; i < n; i++) {
      const wi = wNorm ? wNorm[i] : 1;
      sse += wi * residuals[i] * residuals[i];
      yMean += wi * Ysub[i];
      yWorkMean += wi * yWork[i];
    }
    yMean /= n;
    yWorkMean /= n;
    let tssTotal = 0, tssWork = 0;
    for (let i = 0; i < n; i++) {
      const wi = wNorm ? wNorm[i] : 1;
      tssTotal += wi * (Ysub[i] - yMean) ** 2;
      tssWork += wi * (yWork[i] - yWorkMean) ** 2;
    }
    const r2 = tssTotal > 0 ? Math.max(0, 1 - sse / tssTotal) : 0;
    const withinR2 = tssWork > 0 ? Math.max(0, 1 - sse / tssWork) : 0;
    const adjustedR2 = 1 - (1 - r2) * ((n - 1) / dfEff);

    // Compute Variance-Covariance matrix/diagonal (Classical / HC1 / Cluster / Two-Way CGM / Newey-West HAC)
    const vcovDiag = Array(kEff).fill(0);
    let vcovFull = returnVcov ? Array.from({ length: kEff }, () => Array(kEff).fill(0)) : null;
    let effDf = dfEff;
    let nClusters = 0;
    let clusterCounts = null;
    let psdAdjusted = false;
    let seFallbackWarning = "";
    let hacLags = 0;
    const normSe = String(seType || "hc1").toLowerCase();
    if (normSe === "neweywest" || normSe === "newey-west" || normSe === "nw") seType = "hac";
    if (normSe === "two-way" || normSe === "two_way" || normSe === "cgm" || normSe === "petersen") seType = "twoway";
    if (c1Sub && c2Sub && seType === "cluster") seType = "twoway";

    const computeSandwichMatrix = (meat, scaleAdj) => {
      const tmpMat = Array.from({ length: kEff }, (_, a) =>
        Array.from({ length: kEff }, (_, j) => {
          let s = 0;
          for (let b = 0; b < kEff; b++) s += meat[a][b] * inv[b][j];
          return s;
        })
      );
      const outMat = Array.from({ length: kEff }, () => Array(kEff).fill(0));
      for (let j = 0; j < kEff; j++) {
        for (let m = j; m < kEff; m++) {
          let s = 0;
          for (let a = 0; a < kEff; a++) s += inv[j][a] * tmpMat[a][m];
          const v = (s * scaleAdj) / (scales[j] * scales[m]);
          outMat[j][m] = v;
          outMat[m][j] = v;
        }
      }
      return outMat;
    };

    const fillSandwich = (meat, scaleAdj) => {
      const mat = computeSandwichMatrix(meat, scaleAdj);
      for (let j = 0; j < kEff; j++) vcovDiag[j] = mat[j][j];
      if (vcovFull) vcovFull = mat;
    };

    const buildClusterMeat = (grpArr) => {
      const clusterMap = new Map();
      for (let i = 0; i < n; i++) {
        const g = grpArr[i];
        let vec = clusterMap.get(g);
        if (!vec) { vec = Array(kEff).fill(0); clusterMap.set(g, vec); }
        const we = (wNorm ? wNorm[i] : 1) * residuals[i];
        for (let j = 0; j < kEff; j++) vec[j] += Z[i][j] * we;
      }
      const meat = Array.from({ length: kEff }, () => Array(kEff).fill(0));
      clusterMap.forEach((vec) => {
        for (let j = 0; j < kEff; j++) {
          for (let m = j; m < kEff; m++) meat[j][m] += vec[j] * vec[m];
        }
      });
      for (let j = 0; j < kEff; j++) for (let m = 0; m < j; m++) meat[j][m] = meat[m][j];
      return { meat, count: clusterMap.size };
    };

    if (seType === "twoway") {
      if (c1Sub && c2Sub) {
        const m1 = buildClusterMeat(c1Sub);
        const m2 = buildClusterMeat(c2Sub);
        if (m1.count >= 2 && m2.count >= 2) {
          const interGroups = Array.from({ length: n }, (_, i) => String(c1Sub[i]) + "\x1f" + String(c2Sub[i]));
          const m12 = buildClusterMeat(interGroups);
          const dfCl1 = nestedClusterDof && useFE ? Math.max(2, n - kEff - computeClusterNestedAbsorbedDF(feSub, [c1Sub, c2Sub])) : dfEff;
          const dfCl2 = dfCl1;
          const dfCl12 = nestedClusterDof && useFE ? Math.max(2, n - kEff - computeClusterNestedAbsorbedDF(feSub, [interGroups])) : dfEff;
          const c1Adj = (m1.count / (m1.count - 1)) * ((n - 1) / dfCl1);
          const c2Adj = (m2.count / (m2.count - 1)) * ((n - 1) / dfCl2);
          const c12Adj = m12.count === n ? n / dfEff : (m12.count / Math.max(1, m12.count - 1)) * ((n - 1) / dfCl12);
          const V1 = computeSandwichMatrix(m1.meat, c1Adj);
          const V2 = computeSandwichMatrix(m2.meat, c2Adj);
          const V12 = computeSandwichMatrix(m12.meat, c12Adj);
          const rawV = Array.from({ length: kEff }, (_, i) =>
            Array.from({ length: kEff }, (_, j) => V1[i][j] + V2[i][j] - V12[i][j])
          );
          const psd = makePsdSymmetric(rawV);
          psdAdjusted = psd.adjusted;
          for (let j = 0; j < kEff; j++) vcovDiag[j] = psd.matrix[j][j];
          if (vcovFull) vcovFull = psd.matrix;
          effDf = Math.min(m1.count, m2.count) - 1;
          nClusters = Math.min(m1.count, m2.count);
          clusterCounts = { dim1: m1.count, dim2: m2.count, intersection: m12.count };
        } else if (m1.count >= 2) {
          seType = "cluster";
          seFallbackWarning = `第二聚类维度仅有 ${m2.count} 个聚类，已自动退回第一维度单向聚类。`;
        } else if (m2.count >= 2) {
          c1Sub = c2Sub;
          seType = "cluster";
          seFallbackWarning = `第一聚类维度仅有 ${m1.count} 个聚类，已自动退回第二维度单向聚类。`;
        } else {
          seType = "hc1";
          seFallbackWarning = "双向聚类维度聚类数均小于 2，已自动退回 HC1 稳健标准误。";
        }
      } else if (c1Sub) {
        seType = "cluster";
        seFallbackWarning = "未提供第二聚类维度，已自动退回单向聚类标准误。";
      } else {
        seType = "hc1";
        seFallbackWarning = "未提供有效聚类维度，已自动退回 HC1 稳健标准误。";
      }
    }

    if (seType === "cluster" && c1Sub && c1Sub.length === n) {
      const m1 = buildClusterMeat(c1Sub);
      nClusters = m1.count;
      if (nClusters >= 2) {
        const dfCluster = nestedClusterDof && useFE ? Math.max(2, n - kEff - computeClusterNestedAbsorbedDF(feSub, [c1Sub])) : dfEff;
        const scaleAdj = (nClusters / (nClusters - 1)) * ((n - 1) / dfCluster);
        effDf = nClusters - 1;
        fillSandwich(m1.meat, scaleAdj);
      } else {
        seType = "hc1";
        seFallbackWarning = "聚类数小于 2，已自动退回 HC1 稳健标准误。";
      }
    }

    if (seType === "hac") {
      // Newey-West (1987) HAC with Bartlett kernel w_j = 1 - j / (L + 1)
      hacLags =
        maxLags != null && Number.isInteger(Number(maxLags)) && Number(maxLags) >= 0
          ? Math.min(Math.max(0, n - 2), Number(maxLags))
          : Math.max(1, Math.floor(4 * Math.pow(n / 100, 2 / 9)));
      const meat = Array.from({ length: kEff }, () => Array(kEff).fill(0));
      // Score vectors u_t = w_t * Z_t * e_t
      const U = Array.from({ length: n }, (_, i) => {
        const we = (wNorm ? wNorm[i] : 1) * residuals[i];
        return Array.from({ length: kEff }, (_, j) => Z[i][j] * we);
      });
      for (let t = 0; t < n; t++) {
        const ut = U[t];
        for (let a = 0; a < kEff; a++) {
          for (let b = a; b < kEff; b++) meat[a][b] += ut[a] * ut[b];
        }
      }
      for (let lag = 1; lag <= hacLags; lag++) {
        const w = 1 - lag / (hacLags + 1);
        for (let t = lag; t < n; t++) {
          const ut = U[t], ul = U[t - lag];
          for (let a = 0; a < kEff; a++) {
            for (let b = a; b < kEff; b++) {
              meat[a][b] += w * (ut[a] * ul[b] + ul[a] * ut[b]);
            }
          }
        }
      }
      for (let a = 0; a < kEff; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      const scaleAdj = n / dfEff;
      fillSandwich(meat, scaleAdj);
    } else if (seType === "hc1") {
      const meat = Array.from({ length: kEff }, () => Array(kEff).fill(0));
      for (let i = 0; i < n; i++) {
        const we = (wNorm ? wNorm[i] : 1) * residuals[i];
        const e2 = we * we;
        const zi = Z[i];
        for (let a = 0; a < kEff; a++) {
          for (let b = a; b < kEff; b++) meat[a][b] += e2 * zi[a] * zi[b];
        }
      }
      for (let a = 0; a < kEff; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      fillSandwich(meat, n / dfEff);
    } else if (seType === "classical") {
      const s2 = sse / dfEff;
      for (let j = 0; j < kEff; j++) {
        vcovDiag[j] = (inv[j][j] * s2) / (scales[j] * scales[j]);
        if (vcovFull) {
          for (let m = j; m < kEff; m++) {
            const v = (inv[j][m] * s2) / (scales[j] * scales[m]);
            vcovFull[j][m] = v;
            vcovFull[m][j] = v;
          }
        }
      }
    }

    const crit = critical95(effDf);
    const terms = coef.map((b, j) => {
      const se = Math.sqrt(Math.max(0, vcovDiag[j]));
      const t = se > 0 ? b / se : b === 0 ? 0 : Math.sign(b) * Infinity;
      const pVal = studentTail(t, effDf);
      return {
        name: useFE ? activeNames[j] : j === 0 ? "截距项 (_cons)" : activeNames[j - 1],
        coef: b,
        se,
        t,
        p: pVal,
        stars: pVal < 0.01 ? "***" : pVal < 0.05 ? "**" : pVal < 0.1 ? "*" : "",
        lo: b - crit * se,
        hi: b + crit * se,
      };
    });

    // Ensure main X is always accessible cleanly
    const xTerm = useFE ? terms[0] : terms[1];
    // Reconstruct raw fitted values for residual plots
    const rawFitted = Ysub.map((yv, i) => yv - residuals[i]);

    // Panel Between R2 and Overall R2 (Stata xtreg, fe exact definitions: squared Corr of xb with y)
    let betweenR2 = null, overallR2 = null;
    if (useFE && feSub.length >= 1 && activeNames.length >= 1) {
      const nameIdx = new Map(names.map((nm, j) => [nm, j]));
      const activeOrigIdxs = activeNames.map((nm) => nameIdx.get(nm)).filter((idx) => idx != null);
      if (activeOrigIdxs.length === coef.length) {
        const xb = new Float64Array(n);
        for (let i = 0; i < n; i++) {
          let s = 0;
          for (let j = 0; j < coef.length; j++) s += coef[j] * Xsub[activeOrigIdxs[j]][i];
          xb[i] = s;
        }
        const sqCorr = (a, b) => {
          const m = a.length;
          if (m < 2) return null;
          let ma = 0, mb = 0;
          for (let i = 0; i < m; i++) { ma += a[i]; mb += b[i]; }
          ma /= m; mb /= m;
          let num = 0, da = 0, db = 0;
          for (let i = 0; i < m; i++) {
            const xa = a[i] - ma, xb2 = b[i] - mb;
            num += xa * xb2; da += xa * xa; db += xb2 * xb2;
          }
          return da > 1e-18 && db > 1e-18 ? Math.min(1, Math.max(0, (num * num) / (da * db))) : 0;
        };
        overallR2 = sqCorr(Ysub, xb);
        const byEnt = new Map();
        const g0 = feSub[0];
        for (let i = 0; i < n; i++) {
          const k0 = g0[i];
          let rec = byEnt.get(k0);
          if (!rec) { rec = [0, 0, 0]; byEnt.set(k0, rec); }
          rec[0] += Ysub[i]; rec[1] += xb[i]; rec[2]++;
        }
        const yMeansB = [], xbMeansB = [];
        for (const [sy, sxb, cnt] of byEnt.values()) { yMeansB.push(sy / cnt); xbMeansB.push(sxb / cnt); }
        betweenR2 = sqCorr(yMeansB, xbMeansB);
      }
    }

    return {
      n,
      df: effDf,
      residualDf: df,
      absorbedDF,
      omitted,
      r2,
      withinR2,
      ...(betweenR2 != null ? { betweenR2 } : {}),
      ...(overallR2 != null ? { overallR2 } : {}),
      adjustedR2,
      sse,
      seType,
      ...(seType === "hac" ? { hacLags } : {}),
      nClusters,
      ...(clusterCounts ? { clusterCounts } : {}),
      ...(psdAdjusted ? { psdAdjusted } : {}),
      ...(seFallbackWarning ? { seFallbackWarning } : {}),
      ...(singletonsDropped ? { singletonsDropped } : {}),
      ...(useFE && !dropSingletons ? (() => { const sc = countSingletonObs(feSub); return sc > 0 ? { singletonWarningCount: sc, singletonNote: `检测到 ${sc} 条单观测固定效应样本（singleton groups），传入 dropSingletons: true 可严格对齐 Stata reghdfe 样本剔除规则。` } : {}; })() : {}),
      ...(zeroWeightDropped ? { zeroWeightDropped } : {}),
      ...(weights ? { weighted: true } : {}),
      useFE,
      terms,
      xTerm,
      residuals,
      fitted: rawFitted,
      ...(vcovFull ? { vcov: vcovFull } : {}),
    };
  }

  function extractCompleteRows(dataset, numericCols, extraCols = [], winsorPct = 0) {
    const complete = [];
    const extras = [];
    for (let i = 0; i < dataset.rows.length; i++) {
      const row = dataset.rows[i];
      const vals = numericCols.map((c) => asNumber(row[c]));
      const ext = extraCols.map((c) => (c ? String(row[c] ?? "").trim() : ""));
      if (vals.every(Number.isFinite) && ext.every((v) => !missing(v))) {
        complete.push(vals);
        extras.push(ext);
      }
    }
    const mat = winsorPct > 0 ? winsorizeMatrix(complete, winsorPct) : complete;
    return { mat, extras, dropped: dataset.rows.length - complete.length };
  }

  function detectPanelStructure(dataset, chosen={}) {
    const cols = dataset.columns;
    const idCol = chosen.idCol ??
      (
      cols.find((c) => /^(stkcd|code|stock_?code|股票代码|证券代码)$/i.test(c)) ||
      cols.find((c) => /^(firm_?id|company|entity|stock|id|代码|企业代码|公司)$/i.test(c)) ||
      cols.find((c) => /^(?:公司名称|企业名称|firm|entity|省份|城市)$/i.test(c)) ||
      "");
    const timeCol = chosen.timeCol ?? (
      cols.find((c) => /^(year|yr|period|quarter|time|date|年份|年度|期次)$/i.test(c)) ||
      cols.find((c) => /year|time|date|年|期/i.test(c)) ||
      "");
    const groupCol =
      cols.find((c) => /^(soe|state_owned|产权)$/i.test(c)) ||
      cols.find((c) => /^(industry|region|group|size_group|行业|地区)$/i.test(c)) ||
      "";
    const ivCol =
      cols.find((c) => /iv|instrument|peer|工具变量|同群/i.test(c)) || "";
    const mediatorCol =
      cols.find((c) => /mediator|tfp|mech|中介|机制/i.test(c)) || "";
    const altYCol =
      cols.find((c) => /^(tobin_?q|roe|nim|margin|ret|托宾)/i.test(c)) || "";
    const treatCol = cols.find((c) => /^treat/i.test(c)) || "";
    const postCol = cols.find((c) => /^post/i.test(c)) || "";

    let isPanel = false,
      nEntities = 0,
      nPeriods = 0, duplicateKeys=0;
    if (idCol && timeCol) {
      const ids=new Map(),ts=new Set();
      for(const r of dataset.rows) {
        if(missing(r[idCol]) || missing(r[timeCol]))continue;
        const id=String(r[idCol]).trim(),t=String(r[timeCol]).trim();ts.add(t);
        if(!ids.has(id)) ids.set(id,new Set());
        const periods=ids.get(id);
        if(periods.has(t))duplicateKeys++;else periods.add(t);
      }
      nEntities = ids.size;
      nPeriods = ts.size;
      isPanel = nEntities >= 3 && nPeriods >= 2 && dataset.rows.length > nEntities;
    }
    return {
      idCol,
      timeCol,
      groupCol,
      ivCol,
      mediatorCol,
      altYCol,
      treatCol,
      postCol,
      isPanel,
      nEntities,
      nPeriods,
      duplicateKeys,
    };
  }

  function feColumnsOf(extraFE = []) {
    return [...new Set((extraFE || []).flatMap(spec => String(spec || "").split("#").map(s => s.trim()).filter(Boolean)))];
  }

  function modelCoverage(dataset,d) {
    const numbers=new Set([d.y,d.x,...(d.controls || [])].filter(Boolean));
    const keys=[d.entityFE && d.idCol,d.timeFE && d.timeCol,d.seType==="cluster" && d.clusterCol,...feColumnsOf(d.extraFE)].filter(Boolean);
    const fields=[...new Set([...numbers,...keys])].map(name=>({name,numeric:numbers.has(name),valid:0,remaining:0,nonNumeric:0}));
    for(const row of dataset.rows){
      let included=true;
      for(const f of fields) {
        const v=row[f.name],ok=f.numeric ? Number.isFinite(asNumber(v)) : !missing(v);
        if(ok) f.valid++; else if(!missing(v)) f.nonNumeric++;
        included=included && ok;
        if(included) f.remaining++;
      }
    }
    return {total:dataset.rows.length,complete:fields.at(-1)?.remaining || 0,fields};
  }
  function auditDataset(dataset, { y, x, controls = [], idCol = "", timeCol = "",entityFE=false,timeFE=false,seType="",clusterCol="" }) {
    const vars = [y, x, ...controls].filter(Boolean);
    const keys=[...new Set([entityFE && idCol,timeFE && timeCol,seType==="cluster" && clusterCol].filter(Boolean))];
    const total = dataset.rows.length;
    let complete = 0;
    const stats = [];
    const colValues = Object.fromEntries(vars.map((v) => [v, []]));
    const missingMap = Object.fromEntries(vars.map((v) => [v, 0]));

    for (const row of dataset.rows) {
      let ok = keys.every(k=>!missing(row[k]));
      for (const v of vars) {
        const val = asNumber(row[v]);
        if (!Number.isFinite(val)) {
          missingMap[v]++;
          ok = false;
        } else {
          colValues[v].push(val);
        }
      }
      if (ok) complete++;
    }

    for (const v of vars) {
      const arr = colValues[v];
      const sorted = arr.slice().sort((a, b) => a - b);
      const n = arr.length;
      const mean = n ? arr.reduce((a, b) => a + b, 0) / n : NaN;
      const sd =
        n > 1 ? Math.sqrt(arr.reduce((s, val) => s + (val - mean) ** 2, 0) / (n - 1)) : 0;
      const outliers = sd > 0 ? arr.filter((val) => Math.abs(val - mean) > 3 * sd).length : 0;
      stats.push({
        name: v,
        n,
        missing: missingMap[v],
        mean,
        sd,
        min: sorted[0],
        p25: quantile(sorted, 0.25),
        median: quantile(sorted, 0.5),
        p75: quantile(sorted, 0.75),
        max: sorted[sorted.length - 1],
        binary: n>0 && sorted.every(v=>v===0 || v===1),
        outliers,
      });
    }

    // Correlation Matrix on complete rows
    const { mat } = extractCompleteRows(dataset, vars,keys);
    const corr = vars.map(() => vars.map(() => ({ r: 1, p: 0 })));
    if (mat.length >= 4) {
      const n = mat.length;
      const means = vars.map((_, j) => mat.reduce((s, r) => s + r[j], 0) / n);
      for (let i = 0; i < vars.length; i++) {
        for (let j = i + 1; j < vars.length; j++) {
          let num = 0,
            dx = 0,
            dy = 0;
          for (let r = 0; r < n; r++) {
            const a = mat[r][i] - means[i];
            const b = mat[r][j] - means[j];
            num += a * b;
            dx += a * a;
            dy += b * b;
          }
          const rVal = dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
          const tVal =
            Math.abs(rVal) >= 0.999999
              ? Infinity
              : rVal * Math.sqrt((n - 2) / Math.max(1e-12, 1 - rVal * rVal));
          const pVal = studentTail(tVal, n - 2);
          corr[i][j] = { r: rVal, p: pVal };
          corr[j][i] = { r: rVal, p: pVal };
        }
      }
    }

    // VIF for predictors [x, ...controls]
    const preds = [x, ...controls].filter(Boolean);
    const vif = [];
    if (preds.length >= 2 && mat.length > preds.length + 2) {
      for (let j = 0; j < preds.length; j++) {
        const targetCol = mat.map((r) => r[j + 1]);
        const otherCols = preds
          .map((_, idx) => idx)
          .filter((idx) => idx !== j)
          .map((idx) => mat.map((r) => r[idx + 1]));
        const otherNames = preds.filter((_, idx) => idx !== j);
        try {
          const fit = fitLinearCore(targetCol, otherCols, otherNames, { seType: "classical" });
          const v = 1 / Math.max(1e-6, 1 - fit.r2);
          vif.push({ name: preds[j], vif: v });
        } catch {
          vif.push({ name: preds[j], vif: Infinity });
        }
      }
    } else if (preds.length === 1) {
      vif.push({ name: preds[0], vif: 1.0 });
    }

    const totalOutliers = stats.reduce((s, item) => s + item.outliers, 0);
    const maxVif = vif.length ? Math.max(...vif.map((v) => v.vif)) : 1;
    const panel = detectPanelStructure(dataset,{idCol:idCol || undefined,timeCol:timeCol || undefined});
    if (idCol) panel.idCol = idCol;
    if (timeCol) panel.timeCol = timeCol;

    return {
      total,
      complete,
      dropped: total - complete,
      missing: missingMap,
      stats,
      vars,
      corr,
      vif,
      maxVif,
      totalOutliers,
      panel,
    };
  }

  function regress(
    dataset,
    {
      y,
      x,
      controls = [],
      seType = "hc1",
      robust = true,
      winsor = false,
      winsorPct = null,
      idCol = "",
      timeCol = "",
      entityFE = false,
      timeFE = false,
      extraFE = [],
      clusterCol = "",
      hacLags = null,
      weightCol = "",
      dropSingletons = false,
    } = {}
  ) {
    if (!Array.isArray(controls) || controls.length > 15) fail("最多可加入 15 个控制变量。");
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map(s => String(s || "").trim()).filter(Boolean) : [];
    const extraFeParts = feColumnsOf(extraFeSpecs);
    const clusterList = Array.isArray(clusterCol)
      ? clusterCol.map(s => String(s || "").trim()).filter(Boolean)
      : (typeof clusterCol === "string" && clusterCol.trim() ? [clusterCol.trim()] : []);
    const wCol = typeof weightCol === "string" ? weightCol.trim() : "";
    const names = [y, x, ...controls];
    const reqCols = [...names, ...extraFeParts, ...clusterList, ...(wCol ? [wCol] : [])];
    if (!Array.isArray(dataset?.rows) || reqCols.some((c) => !dataset.columns.includes(c))) {
      fail("所选变量不存在，请重新选择。");
    }
    if (new Set(names).size !== names.length) fail("因变量、解释变量和控制变量须各不相同。");

    let effectiveSe = seType || (clusterList.length >= 2 ? "twoway" : clusterList.length === 1 ? "cluster" : robust ? "hc1" : "classical");
    if (clusterList.length >= 2 && (effectiveSe === "cluster" || !seType)) effectiveSe = "twoway";
    if ((effectiveSe === "cluster" || effectiveSe === "twoway") && !clusterList.length) fail("请为聚类标准误选择聚类字段。");
    const extraCols = [];
    const addExtra = (col) => {
      const existing = extraCols.indexOf(col);
      if (existing >= 0) return existing;
      extraCols.push(col);
      return extraCols.length - 1;
    };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map(spec => spec.split("#").map(s => addExtra(s.trim())));
    if ((effectiveSe === "cluster" || effectiveSe === "twoway") && clusterList.length) {
      idxMap.cluster1 = addExtra(clusterList[0]);
      if (clusterList.length >= 2) idxMap.cluster2 = addExtra(clusterList[1]);
    }
    const numCols = wCol ? [...names, wCol] : names;

    const wPct = winsorPct != null ? winsorPct : winsor ? 0.01 : 0;
    const { mat, extras, dropped } = extractCompleteRows(dataset, numCols, extraCols, wPct);
    const Y = mat.map((r) => r[0]);
    const Xcols = names.slice(1).map((_, j) => mat.map((r) => r[j + 1]));
    const weights = wCol ? mat.map((r) => r[names.length]) : null;
    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const partIdxs of extraFeIdx) {
      feGroups.push(partIdxs.length === 1 ? extras.map(e => e[partIdxs[0]]) : extras.map(e => partIdxs.map(p => e[p]).join("\x1f")));
    }
    const clusterGroups = idxMap.cluster1 !== undefined ? extras.map((e) => e[idxMap.cluster1]) : null;
    const clusterGroups2 = idxMap.cluster2 !== undefined ? extras.map((e) => e[idxMap.cluster2]) : null;

    const core = fitLinearCore(Y, Xcols, names.slice(1), {
      feGroups,
      seType: effectiveSe,
      clusterGroups,
      clusterGroups2,
      maxLags: hacLags,
      weights,
      dropSingletons: Boolean(dropSingletons),
    });

    // Breusch-Pagan heteroskedasticity check
    let bp = null;
    try {
      const meanE2 = core.sse / core.n;
      if (meanE2 > 0 && core.residuals.length === Y.length) {
        const auxY = core.residuals.map((e) => (e * e) / meanE2);
        const auxFit = fitLinearCore(auxY, Xcols, names.slice(1), { seType: "classical" });
        const lm = core.n * auxFit.r2;
        bp = { stat: lm, df: Xcols.length, p: chiSquareTail(lm, Xcols.length) };
      }
    } catch {}

    const points = core.fitted.length === mat.length
      ? mat.map((r, i) => ({ x: r[1], y: r[0], fitted: core.fitted[i], resid: core.residuals[i] }))
      : [];

    return {
      ...core,
      dropped,
      entityFE: Boolean(entityFE && idCol),
      timeFE: Boolean(timeFE && timeCol),
      extraFE: extraFeSpecs,
      entityCol: idCol || "",
      timeCol: timeCol || "",
      clusterCol: clusterList.length >= 2 ? clusterList : (clusterList[0] || ""),
      winsorPct: wPct,
      bp,
      points,
    };
  }

  function runBaselineSuite(dataset, config) {
    const cols = [];
    const hasFE=Boolean((config.entityFE && config.idCol) || (config.timeFE && config.timeCol));
    const pooled=config.seType==="classical" ? "classical" : "hc1";
    // Col 1: Univariate OLS
    const m1 = regress(dataset, {
      ...config,
      controls: [],
      entityFE: false,
      timeFE: false,
      seType: !hasFE && !config.controls?.length ? config.seType : pooled,
    });
    cols.push({ label: "(1) 基准 OLS", model: m1, hasControls: false, entityFE: false, timeFE: false });

    // Col 2: OLS + Controls (if controls exist)
    if (config.controls?.length) {
      const m2 = regress(dataset, {
        ...config,
        entityFE: false,
        timeFE: false,
        seType: hasFE ? pooled : config.seType,
      });
      cols.push({ label: "(2) +控制变量", model: m2, hasControls: true, entityFE: false, timeFE: false });
    }

    // Col 3: Panel Fixed Effects (if entityFE or timeFE enabled)
    if ((config.entityFE && config.idCol) || (config.timeFE && config.timeCol)) {
      const m3 = regress(dataset, config);
      const feTag =
        config.entityFE && config.timeFE
          ? "双向 FE"
          : config.entityFE
            ? "个体 FE"
            : "时间 FE";
      cols.push({
        label: `(${cols.length + 1}) ${feTag}`,
        model: m3,
        hasControls: Boolean(config.controls?.length),
        entityFE: Boolean(config.entityFE && config.idCol),
        timeFE: Boolean(config.timeFE && config.timeCol),
      });
    }
    return { columns: cols, primary: cols[cols.length - 1].model };
  }

  function regressIV(dataset, config, ivColOrArr) {
    const ivCols = (Array.isArray(ivColOrArr) ? ivColOrArr : [ivColOrArr]).map(s => String(s || "").trim()).filter(Boolean);
    if (!ivCols.length || ivCols.some(c => !dataset.columns.includes(c))) fail("请选择有效的工具变量字段。");
    const ivCol = ivCols[0];
    const { y, x, controls = [], idCol = "", timeCol = "", entityFE = false, timeFE = false, extraFE = [], seType = "hc1", clusterCol = "", winsorPct = 0 } = config;
    const names = [y, x, ...ivCols, ...controls];
    if (new Set(names).size !== names.length) fail("工具变量须与因变量、解释变量及控制变量不同。");

    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map(s => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol)
      ? clusterCol.map(s => String(s || "").trim()).filter(Boolean)
      : (typeof clusterCol === "string" && clusterCol.trim() ? [clusterCol.trim()] : []);
    const effSeType = (seType === "twoway" || (seType === "cluster" && clusterList.length >= 2)) && clusterList.length >= 2
      ? "twoway"
      : (seType === "cluster" && clusterList.length >= 1 ? "cluster" : (seType === "classical" ? "classical" : "hc1"));
    const extraCols = [];
    const addExtra = (col) => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map(spec => spec.split("#").map(s => addExtra(s.trim())));
    if ((effSeType === "cluster" || effSeType === "twoway") && clusterList.length >= 1) {
      idxMap.cluster = addExtra(clusterList[0]);
      if (effSeType === "twoway" && clusterList.length >= 2) idxMap.cluster2 = addExtra(clusterList[1]);
    }

    const { mat, extras } = extractCompleteRows(dataset, names, extraCols, winsorPct);
    const Y = mat.map((r) => r[0]);
    const X = mat.map((r) => r[1]);
    const Zs = ivCols.map((_, j) => mat.map((r) => r[2 + j]));
    const C = controls.map((_, j) => mat.map((r) => r[2 + ivCols.length + j]));

    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const partIdxs of extraFeIdx) {
      feGroups.push(partIdxs.length === 1 ? extras.map(e => e[partIdxs[0]]) : extras.map(e => partIdxs.map(p => e[p]).join("\x1f")));
    }
    const clusterGroups = idxMap.cluster !== undefined ? extras.map((e) => e[idxMap.cluster]) : null;
    const clusterGroups2 = idxMap.cluster2 !== undefined ? extras.map((e) => e[idxMap.cluster2]) : null;

    // 0. Exact same-sample OLS benchmark
    const olsFit = fitLinearCore(Y, [X, ...C], [x, ...controls], { feGroups, seType: effSeType, clusterGroups, clusterGroups2 });

    // 1. Stage 1: X ~ Z1..Zm + Controls (+ FE)
    const stage1 = fitLinearCore(X, [...Zs, ...C], [...ivCols, ...controls], {
      feGroups,
      seType: effSeType,
      clusterGroups,
      clusterGroups2,
      protectedCount: ivCols.length,
      returnVcov: ivCols.length > 1,
    });
    let fStat = stage1.xTerm.t * stage1.xTerm.t;
    if (ivCols.length > 1 && stage1.vcov) {
      const offset = stage1.useFE ? 0 : 1;
      const m = ivCols.length;
      const bZ = Array.from({ length: m }, (_, i) => stage1.terms[offset + i].coef);
      const vZZ = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => stage1.vcov[offset + i][offset + j]));
      try {
        const invV = invert(vZZ);
        let wald = 0;
        for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) wald += bZ[i] * invV[i][j] * bZ[j];
        fStat = wald / m;
      } catch {}
    }
    const xHat = stage1.fitted;

    // 1b. Reduced Form: Y ~ Z1..Zm + Controls (+ FE)
    const rfFit = fitLinearCore(Y, [...Zs, ...C], [...ivCols, ...controls], {
      feGroups,
      seType: effSeType,
      clusterGroups,
      clusterGroups2,
      protectedCount: ivCols.length,
    });

    // 2. Stage 2: Y ~ X_hat + Controls (+ FE), then adjust SE using true X residuals!
    const stage2Raw = fitLinearCore(Y, [xHat, ...C], [x, ...controls], {
      feGroups,
      seType: "classical",
    });

    // Recompute exact 2SLS residuals e = y_demeaned - X_demeaned * beta_2sls
    const useFE = feGroups.length > 0;
    const yD = useFE ? Array.from(demeanVector(Y, feGroups)) : Y;
    const keptControls = C.filter((_, i) => !stage2Raw.omitted.includes(controls[i]));
    const xColsTrue = [X, ...keptControls];
    const xColsHat = [xHat, ...keptControls];
    const xTrueD = useFE ? xColsTrue.map((c) => Array.from(demeanVector(c, feGroups))) : [Array(Y.length).fill(1), ...xColsTrue];
    const xHatD = useFE ? xColsHat.map((c) => Array.from(demeanVector(c, feGroups))) : [Array(Y.length).fill(1), ...xColsHat];

    const beta = stage2Raw.terms.map((t) => t.coef);
    const n = Y.length;
    const k = beta.length;
    const trueRes = Array.from({ length: n }, (_, i) => {
      let pred = 0;
      for (let j = 0; j < k; j++) pred += xTrueD[j][i] * beta[j];
      return yD[i] - pred;
    });

    const gram = Array.from({ length: k }, () => Array(k).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < k; j++) {
        for (let m = j; m < k; m++) gram[j][m] += xHatD[j][i] * xHatD[m][i];
      }
    }
    for (let j = 0; j < k; j++) for (let m = 0; m < j; m++) gram[j][m] = gram[m][j];
    const inv = invert(gram);
    const residualDf = Math.max(1, stage2Raw.residualDf ?? stage2Raw.df);
    const stage1ResDf = Math.max(1, stage1.residualDf ?? residualDf);
    const clusterCount = clusterGroups ? new Set(clusterGroups).size : 0;
    const clusterCount2 = clusterGroups2 ? new Set(clusterGroups2).size : 0;
    const twoWayClustered = effSeType === "twoway" && clusterCount > 1 && clusterCount2 > 1;
    const clustered = !twoWayClustered && (effSeType === "cluster" || effSeType === "twoway") && clusterCount > 1;
    const clusterPairGroups = twoWayClustered ? Array.from({ length: n }, (_, i) => `${clusterGroups[i]}\x1f${clusterGroups2[i]}`) : null;
    const clusterPairCount = clusterPairGroups ? new Set(clusterPairGroups).size : 0;
    const df = twoWayClustered ? Math.max(1, Math.min(clusterCount, clusterCount2) - 1) : (clustered ? Math.max(1, clusterCount - 1) : residualDf);
    const crit = critical95(df);

    // Reusable 1-way / 2-way CGM sandwich meat helper on an (n x d) observation score matrix
    const clusterMeat = (scoreMat, gArr, gCount, dofDen) => {
      const d = scoreMat[0].length;
      const cMap = new Map();
      for (let i = 0; i < n; i++) {
        const g = gArr[i];
        let vec = cMap.get(g);
        if (!vec) { vec = Array(d).fill(0); cMap.set(g, vec); }
        const si = scoreMat[i];
        for (let a = 0; a < d; a++) vec[a] += si[a];
      }
      const M = Array.from({ length: d }, () => Array(d).fill(0));
      const sc = (gCount / Math.max(1, gCount - 1)) * ((n - 1) / Math.max(1, dofDen));
      cMap.forEach((vec) => {
        for (let a = 0; a < d; a++) for (let b = a; b < d; b++) M[a][b] += vec[a] * vec[b] * sc;
      });
      for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) M[a][b] = M[b][a];
      return M;
    };
    const cgmMeat = (scoreMat, dofDen) => {
      const V1 = clusterMeat(scoreMat, clusterGroups, clusterCount, dofDen);
      const V2 = clusterMeat(scoreMat, clusterGroups2, clusterCount2, dofDen);
      const V12 = clusterMeat(scoreMat, clusterPairGroups, clusterPairCount, dofDen);
      const d = V1.length;
      const raw = Array.from({ length: d }, (_, a) => Array.from({ length: d }, (_, b) => V1[a][b] + V2[a][b] - V12[a][b]));
      return makePsdSymmetric(raw).matrix;
    };

    // Stage 2 2SLS full covariance (supports classical, HC1, 1-way cluster, and CGM 2-way cluster!)
    const score2Mat = Array.from({ length: n }, (_, i) => {
      const row = Array(k).fill(0);
      for (let j = 0; j < k; j++) {
        let w = 0;
        for (let m = 0; m < k; m++) w += inv[j][m] * xHatD[m][i];
        row[j] = w * trueRes[i];
      }
      return row;
    });
    let stage2VcovDiag;
    if (twoWayClustered) {
      const V2 = cgmMeat(score2Mat, residualDf);
      stage2VcovDiag = Array.from({ length: k }, (_, j) => Math.max(0, V2[j][j]));
    } else if (clustered) {
      const V1 = clusterMeat(score2Mat, clusterGroups, clusterCount, residualDf);
      stage2VcovDiag = Array.from({ length: k }, (_, j) => Math.max(0, V1[j][j]));
    } else if (effSeType === "classical") {
      const s2 = dot(trueRes, trueRes) / residualDf;
      stage2VcovDiag = Array.from({ length: k }, (_, j) => Math.max(0, inv[j][j] * s2));
    } else {
      const scHc = n / residualDf;
      stage2VcovDiag = Array.from({ length: k }, (_, j) => {
        let sum = 0;
        for (let i = 0; i < n; i++) sum += score2Mat[i][j] * score2Mat[i][j];
        return Math.max(0, sum * scHc);
      });
    }

    const terms = stage2Raw.terms.map((term, j) => {
      const se = Math.sqrt(stage2VcovDiag[j]);
      const t = se > 0 ? term.coef / se : 0;
      const pVal = studentTail(t, df);
      return {
        ...term,
        se,
        t,
        p: pVal,
        stars: pVal < 0.01 ? "***" : pVal < 0.05 ? "**" : pVal < 0.1 ? "*" : "",
        lo: term.coef - crit * se,
        hi: term.coef + crit * se,
      };
    });

    // 3. Durbin-Wu-Hausman (DWH) Control-Function Endogeneity Test: Y ~ X + v_hat + Controls (+ FE)
    let dwhTest = null;
    try {
      const cfFit = fitLinearCore(Y, [X, stage1.residuals, ...C], [x, "__dwh_vhat", ...controls], {
        feGroups,
        seType: effSeType,
        clusterGroups,
        clusterGroups2,
        protectedCount: 2,
      });
      const vTerm = cfFit.terms.find((t) => t.name === "__dwh_vhat");
      if (vTerm) {
        const dwhF = vTerm.t * vTerm.t;
        dwhTest = {
          stat: dwhF,
          t: vTerm.t,
          p: vTerm.p,
          endogenousAt5Pct: vTerm.p < 0.05,
          interpretation: vTerm.p < 0.05
            ? `DWH 检验显著拒绝外生性原假设（F=${dwhF.toFixed(2)}, p=${vTerm.p.toFixed(4)}），存在显著内生性，应采用 2SLS 估计。`
            : `DWH 检验未能拒绝外生性原假设（F=${dwhF.toFixed(2)}, p=${vTerm.p.toFixed(4)}）。`,
        };
      }
    } catch {}

    // 4. Overidentification: Classical Sargan nR^2 + Cluster/HC1-Robust 2-Step Hansen J (when Kz > 1)
    let overidTest = null;
    let hansenJ = null;
    if (ivCols.length > 1) {
      try {
        const jFit = fitLinearCore(trueRes, [...Zs, ...C], [...ivCols, ...controls], { feGroups, seType: "classical", protectedCount: 0 });
        const jStat = n * jFit.withinR2;
        const jDf = ivCols.length - 1;
        const jP = chiSquareTail(jStat, jDf);
        overidTest = { stat: jStat, df: jDf, p: jP, passAt5Pct: jP >= 0.05, sargan: { stat: jStat, df: jDf, p: jP, passAt5Pct: jP >= 0.05 } };
      } catch {}
    }

    // 5. Olea-Pflueger (2013) Effective F, Robust Hansen J & Anderson-Rubin (1949) Exact Weak-IV-Robust 95% Confidence Set
    let effectiveF = fStat;
    let andersonRubin = null;
    try {
      // Partial out FE & controls (+ intercept if no FE) from Y, X, Zs via FWL
      const partialOut = (vec) => {
        const vD = useFE ? Array.from(demeanVector(vec, feGroups)) : vec.slice();
        if (C.length > 0) {
          const pFit = fitLinearCore(vec, C, controls, { feGroups, seType: "classical", protectedCount: 0 });
          return pFit.residuals;
        }
        if (!useFE) {
          const m = vD.reduce((s, v) => s + v, 0) / n;
          return vD.map((v) => v - m);
        }
        return vD;
      };
      const tY = partialOut(Y);
      const tX = partialOut(X);
      const tZs = Zs.map(partialOut);
      // Orthonormalize tZs via Modified Gram-Schmidt: Q'Q = I_K
      const Q = [];
      for (const zc of tZs) {
        const v = zc.slice();
        for (const q of Q) {
          const pr = dot(v, q);
          for (let i = 0; i < n; i++) v[i] -= pr * q[i];
        }
        const nrm = Math.sqrt(dot(v, v));
        if (nrm > 1e-10) Q.push(v.map((x) => x / nrm));
      }
      if (Q.length > 1) {
        try {
          const Kq = Q.length;
          const qy = Q.map((q) => dot(q, tY));
          const qx = Q.map((q) => dot(q, tX));
          const rawScore = Array.from({ length: n }, (_, i) => Array.from({ length: Kq }, (_, j) => Q[j][i] * trueRes[i]));
          const rawClusterS = (matSc, grp) => {
            const byG = new Map();
            for (let i = 0; i < n; i++) {
              const g = grp[i];
              let acc = byG.get(g);
              if (!acc) { acc = new Float64Array(Kq); byG.set(g, acc); }
              for (let j = 0; j < Kq; j++) acc[j] += matSc[i][j];
            }
            const S = Array.from({ length: Kq }, () => Array(Kq).fill(0));
            for (const acc of byG.values()) {
              for (let a = 0; a < Kq; a++) for (let b = a; b < Kq; b++) S[a][b] += acc[a] * acc[b];
            }
            for (let a = 0; a < Kq; a++) for (let b = 0; b < a; b++) S[a][b] = S[b][a];
            return S;
          };
          let Shat;
          if (twoWayClustered) {
            const interGrp = clusterGroups.map((g, i) => `${g}\x1f${clusterGroups2[i]}`);
            const S1 = rawClusterS(rawScore, clusterGroups);
            const S2 = rawClusterS(rawScore, clusterGroups2);
            const S12 = rawClusterS(rawScore, interGrp);
            Shat = Array.from({ length: Kq }, (_, a) => Array.from({ length: Kq }, (_, b) => S1[a][b] + S2[a][b] - S12[a][b]));
            const eig = jacobiEigenSymmetric(Shat);
            if (eig.values.some((v) => v <= 1e-12)) {
              const V = eig.vectors;
              Shat = Array.from({ length: Kq }, (_, a) => Array.from({ length: Kq }, (_, b) => {
                let s = 0;
                for (let k = 0; k < Kq; k++) s += V[a][k] * Math.max(1e-12, eig.values[k]) * V[b][k];
                return s;
              }));
            }
          } else if (clustered) {
            Shat = rawClusterS(rawScore, clusterGroups);
          } else if (effSeType === "classical") {
            const s2 = dot(trueRes, trueRes) / n;
            Shat = Array.from({ length: Kq }, (_, a) => Array.from({ length: Kq }, (_, b) => (a === b ? Math.max(1e-18, s2) : 0)));
          } else {
            Shat = Array.from({ length: Kq }, () => Array(Kq).fill(0));
            for (let i = 0; i < n; i++) {
              const sc = rawScore[i];
              for (let a = 0; a < Kq; a++) for (let b = a; b < Kq; b++) Shat[a][b] += sc[a] * sc[b];
            }
            for (let a = 0; a < Kq; a++) for (let b = 0; b < a; b++) Shat[a][b] = Shat[b][a];
          }
          const Wopt = invert(Shat);
          let numG = 0, denG = 0;
          for (let a = 0; a < Kq; a++) for (let b = 0; b < Kq; b++) {
            numG += qx[a] * Wopt[a][b] * qy[b];
            denG += qx[a] * Wopt[a][b] * qx[b];
          }
          if (Math.abs(denG) > 1e-18) {
            const bGmm = numG / denG;
            const gVec = qy.map((v, a) => v - bGmm * qx[a]);
            let jVal = 0;
            for (let a = 0; a < Kq; a++) for (let b = 0; b < Kq; b++) jVal += gVec[a] * Wopt[a][b] * gVec[b];
            jVal = Math.max(0, jVal);
            const jDf = Kq - 1;
            const jP = chiSquareTail(jVal, jDf);
            hansenJ = { stat: jVal, df: jDf, p: jP, passAt5Pct: jP >= 0.05, seType: twoWayClustered ? "twoway" : (clustered ? "cluster" : effSeType), betaGmm2Step: bGmm };
            if (overidTest) overidTest.hansenJ = hansenJ;
            else overidTest = { ...hansenJ, hansenJ };
          }
        } catch {}
      }
      const Kz = Q.length;
      if (Kz >= 1) {
        // P0-1A fix: use stage1ResDf (residual DoF n - k - absorbedDF), NEVER effDf = G - 1!
        const scaleC = clustered
          ? (clusterCount / Math.max(1, clusterCount - 1)) * ((n - 1) / stage1ResDf)
          : n / stage1ResDf;
        const arDf = twoWayClustered
          ? Math.max(1, Math.min(clusterCount, clusterCount2) - 1)
          : (clustered ? Math.max(1, clusterCount - 1) : stage1ResDf);
        // First-stage piHat = Q' tX and robust / 1-way / 2-way clustered V_pi
        const piHat = Q.map((q) => dot(q, tX));
        const fsRes = tX.map((xv, i) => {
          let pr = 0;
          for (let j = 0; j < Kz; j++) pr += Q[j][i] * piHat[j];
          return xv - pr;
        });
        const vPiTrace = (() => {
          if (twoWayClustered) {
            const scMat = Array.from({ length: n }, (_, i) => Array.from({ length: Kz }, (_, j) => Q[j][i] * fsRes[i]));
            const Vpi = cgmMeat(scMat, stage1ResDf);
            let tr = 0;
            for (let j = 0; j < Kz; j++) tr += Vpi[j][j];
            return tr;
          }
          if (clustered) {
            const scMat = Array.from({ length: n }, (_, i) => Array.from({ length: Kz }, (_, j) => Q[j][i] * fsRes[i]));
            const Vpi = clusterMeat(scMat, clusterGroups, clusterCount, stage1ResDf);
            let tr = 0;
            for (let j = 0; j < Kz; j++) tr += Vpi[j][j];
            return tr;
          }
          if (effSeType === "classical") {
            return Kz * (dot(fsRes, fsRes) / stage1ResDf);
          }
          let tr = 0;
          for (let i = 0; i < n; i++) {
            const e2 = fsRes[i] * fsRes[i];
            for (let j = 0; j < Kz; j++) tr += e2 * Q[j][i] * Q[j][i];
          }
          return tr * scaleC;
        })();
        const piNorm2 = dot(piHat, piHat);
        if (vPiTrace > 1e-18) effectiveF = piNorm2 / vPiTrace;

        // Anderson-Rubin test & confidence set
        if (Kz === 1) {
          const z = Q[0];
          const qCrit = critical95(arDf) ** 2;
          // P0-1B fix: residualize reduced-form scores rY = tY - A*z, rX = tX - B*z before squaring/clustering!
          const A = dot(z, tY);
          const B = dot(z, tX);
          let cEff = 1;
          let M_aa = 0, M_ab = 0, M_bb = 0;
          if (effSeType === "classical") {
            const yy = dot(tY, tY) - A * A;
            const yx = dot(tY, tX) - A * B;
            const xx = dot(tX, tX) - B * B;
            cEff = 1 / stage1ResDf;
            M_aa = Math.max(1e-18, yy); M_ab = yx; M_bb = Math.max(1e-18, xx);
          } else if (twoWayClustered) {
            const arScoreMat = Array.from({ length: n }, (_, i) => [z[i] * (tY[i] - A * z[i]), z[i] * (tX[i] - B * z[i])]);
            const VarMat = cgmMeat(arScoreMat, stage1ResDf);
            cEff = 1;
            M_aa = Math.max(1e-18, VarMat[0][0]); M_ab = VarMat[0][1]; M_bb = Math.max(1e-18, VarMat[1][1]);
          } else if (clustered) {
            const arScoreMat = Array.from({ length: n }, (_, i) => [z[i] * (tY[i] - A * z[i]), z[i] * (tX[i] - B * z[i])]);
            const VarMat = clusterMeat(arScoreMat, clusterGroups, clusterCount, stage1ResDf);
            cEff = 1;
            M_aa = Math.max(1e-18, VarMat[0][0]); M_ab = VarMat[0][1]; M_bb = Math.max(1e-18, VarMat[1][1]);
          } else {
            let Saa = 0, Sab = 0, Sbb = 0;
            for (let i = 0; i < n; i++) {
              const ai = z[i] * (tY[i] - A * z[i]);
              const bi = z[i] * (tX[i] - B * z[i]);
              Saa += ai * ai; Sab += ai * bi; Sbb += bi * bi;
            }
            cEff = scaleC;
            M_aa = Math.max(1e-18, Saa); M_ab = Sab; M_bb = Math.max(1e-18, Sbb);
          }
          const fAtZero = M_aa > 1e-18 ? (A * A) / (cEff * M_aa) : 0;
          const pAtZero = fTail(fAtZero, 1, arDf);
          const a2 = B * B - qCrit * cEff * M_bb;
          const a1 = A * B - qCrit * cEff * M_ab;
          const a0 = A * A - qCrit * cEff * M_aa;
          const disc = a1 * a1 - a2 * a0;
          let ci95Type = "empty", ci95 = [];
          if (a2 > 1e-15 && disc >= 0) {
            const sd = Math.sqrt(disc);
            ci95Type = "bounded";
            ci95 = [[(a1 - sd) / a2, (a1 + sd) / a2]];
          } else if (a2 < -1e-15 && disc > 0) {
            const sd = Math.sqrt(disc);
            const r1 = (a1 - sd) / a2, r2 = (a1 + sd) / a2;
            const lo = Math.min(r1, r2), hi = Math.max(r1, r2);
            ci95Type = "disjoint_unbounded";
            ci95 = [[-Infinity, lo], [hi, Infinity]];
          } else if (a2 <= 0 && disc <= 0) {
            ci95Type = "real_line";
            ci95 = [[-Infinity, Infinity]];
          }
          andersonRubin = { fAtZero, pAtZero, df1: 1, df2: arDf, ci95Type, ci95 };
        } else {
          const evalArF = (b0) => {
            const u = tY.map((yv, i) => yv - b0 * tX[i]);
            const gam = Q.map((q) => dot(q, u));
            const res = u.map((uv, i) => {
              let pr = 0;
              for (let j = 0; j < Kz; j++) pr += Q[j][i] * gam[j];
              return uv - pr;
            });
            let V;
            if (twoWayClustered) {
              const scMat = Array.from({ length: n }, (_, i) => Array.from({ length: Kz }, (_, j) => Q[j][i] * res[i]));
              V = cgmMeat(scMat, stage1ResDf);
            } else if (clustered) {
              const scMat = Array.from({ length: n }, (_, i) => Array.from({ length: Kz }, (_, j) => Q[j][i] * res[i]));
              V = clusterMeat(scMat, clusterGroups, clusterCount, stage1ResDf);
            } else if (effSeType === "classical") {
              V = Array.from({ length: Kz }, () => Array(Kz).fill(0));
              const s2 = dot(res, res) / stage1ResDf;
              for (let a = 0; a < Kz; a++) V[a][a] = s2;
            } else {
              V = Array.from({ length: Kz }, () => Array(Kz).fill(0));
              for (let i = 0; i < n; i++) {
                const e2 = res[i] * res[i] * scaleC;
                for (let a = 0; a < Kz; a++) for (let b = a; b < Kz; b++) V[a][b] += e2 * Q[a][i] * Q[b][i];
              }
              for (let a = 0; a < Kz; a++) for (let b = 0; b < a; b++) V[a][b] = V[b][a];
            }
            const invV = invert(V);
            let w = 0;
            for (let a = 0; a < Kz; a++) for (let b = 0; b < Kz; b++) w += gam[a] * invV[a][b] * gam[b];
            return Math.max(0, w / Kz);
          };
          const fAtZero = evalArF(0);
          const pAtZero = fTail(fAtZero, Kz, arDf);
          const bCenter = (useFE ? terms[0] : terms[1]).coef;
          const bSe = Math.max((useFE ? terms[0] : terms[1]).se || 0, 0.05 * Math.abs(bCenter), 0.5);
          const span = 8 * bSe;
          const steps = 200;
          const acc = [];
          for (let s = 0; s <= steps; s++) {
            const b = bCenter - span + (2 * span * s) / steps;
            const pVal = fTail(evalArF(b), Kz, arDf);
            if (pVal >= 0.05) acc.push(b);
          }
          const farLow = fTail(evalArF(bCenter - 1e5 * bSe), Kz, arDf) >= 0.05;
          const farHigh = fTail(evalArF(bCenter + 1e5 * bSe), Kz, arDf) >= 0.05;
          let ci95Type = "empty", ci95 = [];
          if (acc.length === steps + 1 && farLow && farHigh) {
            ci95Type = "real_line"; ci95 = [[-Infinity, Infinity]];
          } else if (acc.length) {
            const segs = [];
            let curLo = acc[0], prev = acc[0];
            const stepW = (2 * span) / steps * 1.5;
            for (let i = 1; i < acc.length; i++) {
              if (acc[i] - prev > stepW) { segs.push([curLo, prev]); curLo = acc[i]; }
              prev = acc[i];
            }
            segs.push([curLo, prev]);
            if (farLow) segs[0][0] = -Infinity;
            if (farHigh) segs[segs.length - 1][1] = Infinity;
            ci95Type = farLow || farHigh ? "disjoint_unbounded" : "bounded";
            ci95 = segs;
          }
          andersonRubin = { fAtZero, pAtZero, df1: Kz, df2: arDf, ci95Type, ci95 };
        }
      }
    } catch {}

    const stage2Term = useFE ? terms[0] : terms[1];
    return {
      ivCol,
      ...(ivCols.length > 1 ? { ivCols } : {}),
      n,
      seType: twoWayClustered ? "twoway" : (clustered ? "cluster" : effSeType),
      clusters: twoWayClustered ? Math.min(clusterCount, clusterCount2) : (clustered ? clusterCount : 0),
      ...(twoWayClustered ? { clusterCounts: [clusterCount, clusterCount2] } : {}),
      entityFE: Boolean(entityFE && idCol),
      timeFE: Boolean(timeFE && timeCol),
      extraFE: extraFeSpecs,
      entityCol: idCol || "",
      timeCol: timeCol || "",
      clusterCol: Array.isArray(clusterCol) ? clusterCol : (clusterCol || ""),
      firstStageCoef: stage1.xTerm.coef,
      firstStageSE: stage1.xTerm.se,
      firstStageT: stage1.xTerm.t,
      firstStageP: stage1.xTerm.p,
      firstStageF: fStat,
      effectiveF,
      oleaPflueger10Pct: 23.11,
      oleaPflueger5Pct: 37.42,
      passesOleaPflueger10: effectiveF >= 23.11,
      strongIV: fStat >= 10,
      stockYogo10Pct: 16.38,
      passesStockYogo10: fStat >= 16.38,
      ...(andersonRubin ? { andersonRubin } : {}),
      reducedForm: { coef: rfFit.xTerm.coef, se: rfFit.xTerm.se, t: rfFit.xTerm.t, p: rfFit.xTerm.p, stars: rfFit.xTerm.stars },
      ...(ivCols.length === 1 && Math.abs(stage1.xTerm.coef) > 1e-12 ? { waldRatioCheck: rfFit.xTerm.coef / stage1.xTerm.coef } : {}),
      olsTerm: olsFit.xTerm,
      olsVsIvDiff: stage2Term.coef - olsFit.xTerm.coef,
      ...(dwhTest ? { dwhTest } : {}),
      ...(overidTest ? { overidTest } : {}),
      ...(hansenJ ? { hansenJ } : {}),
      stage2Term,
      terms,
    };
  }

  function timeSeriesAnalysis(dataset, {
    y,
    x = [],
    controls = [],
    timeCol = "",
    hacLags = null,
    lbLags = 6,
    archLags = 4,
    periodsPerYear = null,
    includeAdf = false,
    adfCol = "",
    grangerX = "",
    grangerLags = 2,
    winsorPct = 0,
  } = {}) {
    const xList = (Array.isArray(x) ? x : x ? [x] : []).map(s => String(s || "").trim()).filter(Boolean);
    const cList = (Array.isArray(controls) ? controls : []).map(s => String(s || "").trim()).filter(Boolean);
    const rhsCols = [...new Set([...xList, ...cList])];
    if (!y || !dataset?.columns?.includes(y)) fail("时间序列分析需要有效的因变量 y。");
    if (!rhsCols.length || rhsCols.some(c => !dataset.columns.includes(c))) fail("时间序列分析需要至少一个有效的解释变量/因子列。");
    if (rhsCols.includes(y)) fail("因变量 y 不能同时出现在解释变量中。");

    let orderedRows = dataset.rows;
    let inferredPpy = 12;
    const tCol = timeCol && dataset.columns.includes(timeCol)
      ? timeCol
      : (dataset.columns.find(c => /^(date|day|month|ym|week|quarter|time|period|year|日期|交易日|月份|时间|年份)$/i.test(c)) || "");
    if (tCol) {
      orderedRows = dataset.rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));
      const sampleT = String(orderedRows[0]?.[tCol] ?? "").trim();
      if (/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(sampleT)) inferredPpy = 252;
      else if (/^\d{4}[-/]\d{2}$/.test(sampleT)) inferredPpy = 12;
      else if (/^\d{4}Q[1-4]$/i.test(sampleT)) inferredPpy = 4;
      else if (/^\d{4}$/.test(sampleT)) inferredPpy = 1;
    }
    const ppy = periodsPerYear != null && Number(periodsPerYear) > 0 ? Number(periodsPerYear) : inferredPpy;
    const names = [y, ...rhsCols];
    const { mat, dropped } = extractCompleteRows({ ...dataset, rows: orderedRows }, names, [], winsorPct);
    const n = mat.length;
    if (n < rhsCols.length + 6) fail("时间序列完整观测样本不足（N=" + n + "）。");

    const Y = mat.map(r => r[0]);
    const Xcols = rhsCols.map((_, j) => mat.map(r => r[j + 1]));
    const fitCls = fitLinearCore(Y, Xcols, rhsCols, { seType: "classical" });
    const fitHc1 = fitLinearCore(Y, Xcols, rhsCols, { seType: "hc1" });
    const fitHac = fitLinearCore(Y, Xcols, rhsCols, { seType: "hac", maxLags: hacLags });

    const terms = fitHac.terms.map((th, i) => ({
      name: th.name,
      coef: th.coef,
      seClassical: fitCls.terms[i].se,
      tClassical: fitCls.terms[i].t,
      pClassical: fitCls.terms[i].p,
      seHc1: fitHc1.terms[i].se,
      tHc1: fitHc1.terms[i].t,
      pHc1: fitHc1.terms[i].p,
      seHac: th.se,
      tHac: th.t,
      pHac: th.p,
      starsHac: th.stars,
      ci95Hac: [th.lo, th.hi],
    }));

    const e = fitHac.residuals;
    const sse = fitHac.sse;
    // 1. Durbin-Watson & lag-1 autocorrelation
    let diffSq = 0, cov1 = 0;
    const eMean = e.reduce((s, v) => s + v, 0) / n;
    let varE = 0;
    for (let t = 0; t < n; t++) varE += (e[t] - eMean) ** 2;
    for (let t = 1; t < n; t++) {
      diffSq += (e[t] - e[t - 1]) ** 2;
      cov1 += (e[t] - eMean) * (e[t - 1] - eMean);
    }
    const dw = sse > 0 ? diffSq / sse : 2;
    const rho1 = varE > 0 ? cov1 / varE : 0;

    // 2. Ljung-Box Q(m) helper
    const ljungBox = (series, maxM) => {
      const m = Math.max(1, Math.min(Math.floor(n / 3), Math.trunc(Number(maxM) || 6)));
      const mu = series.reduce((s, v) => s + v, 0) / series.length;
      const denom = series.reduce((s, v) => s + (v - mu) ** 2, 0);
      const acf = [];
      let qSum = 0;
      for (let k = 1; k <= m; k++) {
        let num = 0;
        for (let t = k; t < series.length; t++) num += (series[t] - mu) * (series[t - k] - mu);
        const rk = denom > 0 ? num / denom : 0;
        acf.push(Number(rk.toFixed(5)));
        qSum += (rk * rk) / (series.length - k);
      }
      const stat = series.length * (series.length + 2) * qSum;
      const p = chiSquareTail(stat, m);
      return { lags: m, stat, p, rejectAt5Pct: p < 0.05, acf };
    };
    const lbResid = ljungBox(e, lbLags);
    const e2 = e.map(v => v * v);
    const lbSqResid = ljungBox(e2, lbLags);

    // 3. Engle ARCH-LM(p)
    const pArch = Math.max(1, Math.min(Math.floor(n / 4), Math.trunc(Number(archLags) || 4)));
    let archLm = null;
    try {
      const tEff = n - pArch;
      const yArch = e2.slice(pArch);
      const xArch = Array.from({ length: pArch }, (_, lag) =>
        Array.from({ length: tEff }, (_, i) => e2[pArch + i - (lag + 1)])
      );
      const aux = fitLinearCore(yArch, xArch, xArch.map((_, i) => "lag" + (i + 1)), { seType: "classical", protectedCount: 0 });
      const lmStat = tEff * aux.r2;
      const lmP = chiSquareTail(lmStat, pArch);
      archLm = { lags: pArch, nEff: tEff, r2: aux.r2, stat: lmStat, p: lmP, volatilityClustering: lmP < 0.05 };
    } catch {}

    // 4. Asset-pricing factor alpha & Information Ratio
    const alphaTerm = terms[0];
    const residSdSample = Math.sqrt(sse / Math.max(1, n - rhsCols.length - 1));
    const annAlphaSimple = alphaTerm.coef * ppy;
    const annAlphaCompound = Math.pow(Math.max(1e-9, 1 + alphaTerm.coef), ppy) - 1;
    const annIdioVol = residSdSample * Math.sqrt(ppy);
    const appraisalIR = annIdioVol > 1e-12 ? annAlphaSimple / annIdioVol : 0;

    // 5. Optional ADF unit-root test
    let adf = null;
    if (includeAdf || adfCol) {
      const targetName = adfCol && dataset.columns.includes(adfCol) ? adfCol : y;
      const ser = orderedRows.map(r => asNumber(r[targetName])).filter(Number.isFinite);
      if (ser.length >= 12) {
        const dy = [];
        for (let t = 1; t < ser.length; t++) dy.push(ser[t] - ser[t - 1]);
        const maxP = Math.min(8, Math.max(0, Math.floor(12 * Math.pow(ser.length / 100, 0.25))));
        // P1-3 fix: select optimal lag via common-sample AIC (scale-invariant!), then refit chosen lag on full available sample
        let maxFeasP = 0;
        for (let p = 0; p <= maxP; p++) if (dy.length - p >= p + 5) maxFeasP = p;
        const tCommon = dy.length - maxFeasP;
        let chosenP = 0, bestCommonAic = Infinity;
        for (let p = 0; p <= maxFeasP; p++) {
          const yAdf = dy.slice(maxFeasP);
          const yLag = Array.from({ length: tCommon }, (_, i) => ser[maxFeasP + i]);
          const dLags = Array.from({ length: p }, (_, k) => Array.from({ length: tCommon }, (_, i) => dy[maxFeasP + i - (k + 1)]));
          try {
            const fitC = fitLinearCore(yAdf, [yLag, ...dLags], ["y_lag1", ...dLags.map((_, k) => "dy_lag" + (k + 1))], { seType: "classical", protectedCount: 1 });
            const aicC = tCommon * Math.log(Math.max(1e-30, fitC.sse / tCommon)) + 2 * (p + 2);
            if (aicC < bestCommonAic) { bestCommonAic = aicC; chosenP = p; }
          } catch {}
        }
        let best = null;
        try {
          const start = chosenP;
          const tEff = dy.length - start;
          const yAdf = dy.slice(start);
          const yLag = Array.from({ length: tEff }, (_, i) => ser[start + i]);
          const dLags = Array.from({ length: chosenP }, (_, k) => Array.from({ length: tEff }, (_, i) => dy[start + i - (k + 1)]));
          const fit = fitLinearCore(yAdf, [yLag, ...dLags], ["y_lag1", ...dLags.map((_, k) => "dy_lag" + (k + 1))], { seType: "classical", protectedCount: 1 });
          const aic = tEff * Math.log(Math.max(1e-30, fit.sse / tEff)) + 2 * (chosenP + 2);
          const c1 = -3.43 - 6.0 / tEff, c5 = -2.86 - 2.9 / tEff, c10 = -2.57 - 1.5 / tEff;
          best = {
            column: targetName, lags: chosenP, nEff: tEff, aic,
            gamma: fit.xTerm.coef, tauStat: fit.xTerm.t,
            crit1Pct: Number(c1.toFixed(3)), crit5Pct: Number(c5.toFixed(3)), crit10Pct: Number(c10.toFixed(3)),
            stationaryAt5Pct: fit.xTerm.t < c5,
          };
        } catch {}
        adf = best;
      }
    }

    // 6. Optional Granger causality F-test (does grangerX Granger-cause y?)
    let granger = null;
    if (grangerX && dataset.columns.includes(grangerX) && grangerX !== y) {
      const pG = Math.max(1, Math.min(8, Math.trunc(Number(grangerLags) || 2)));
      const { mat: gMat } = extractCompleteRows({ ...dataset, rows: orderedRows }, [y, grangerX], [], 0);
      if (gMat.length > 2 * pG + 6) {
        const tEff = gMat.length - pG;
        const yG = Array.from({ length: tEff }, (_, i) => gMat[pG + i][0]);
        const yLags = Array.from({ length: pG }, (_, k) => Array.from({ length: tEff }, (_, i) => gMat[pG + i - (k + 1)][0]));
        const xLags = Array.from({ length: pG }, (_, k) => Array.from({ length: tEff }, (_, i) => gMat[pG + i - (k + 1)][1]));
        try {
          const fitR = fitLinearCore(yG, yLags, yLags.map((_, k) => "yL" + (k + 1)), { seType: "classical", protectedCount: 0 });
          const fitU = fitLinearCore(yG, [...yLags, ...xLags], [...yLags.map((_, k) => "yL" + (k + 1)), ...xLags.map((_, k) => "xL" + (k + 1))], { seType: "classical", protectedCount: 0 });
          const fStat = ((fitR.sse - fitU.sse) / pG) / (fitU.sse / fitU.df);
          const pVal = fTail(Math.max(0, fStat), pG, fitU.df);
          granger = { cause: grangerX, effect: y, lags: pG, nEff: tEff, fStat, df1: pG, df2: fitU.df, p: pVal, grangerCausesAt5Pct: pVal < 0.05 };
        } catch {}
      }
    }

    return {
      n,
      dropped,
      periodsPerYear: ppy,
      hacLags: fitHac.hacLags,
      r2: fitHac.r2,
      adjustedR2: fitHac.adjustedR2,
      residualSd: residSdSample,
      alpha: {
        perPeriod: alphaTerm.coef,
        perPeriodPct: alphaTerm.coef * 100,
        annualizedSimple: annAlphaSimple,
        annualizedSimplePct: annAlphaSimple * 100,
        annualizedCompound: annAlphaCompound,
        annualizedCompoundPct: annAlphaCompound * 100,
        seClassical: alphaTerm.seClassical, tClassical: alphaTerm.tClassical, pClassical: alphaTerm.pClassical,
        seHc1: alphaTerm.seHc1, tHc1: alphaTerm.tHc1, pHc1: alphaTerm.pHc1,
        seHac: alphaTerm.seHac, tHac: alphaTerm.tHac, pHac: alphaTerm.pHac,
      },
      annualizedIdiosyncraticVol: annIdioVol,
      annualizedIdiosyncraticVolPct: annIdioVol * 100,
      appraisalIR,
      terms,
      durbinWatson: dw,
      residLag1Autocorr: rho1,
      ljungBox: lbResid,
      ljungBoxSquared: lbSqResid,
      ...(archLm ? { archLm } : {}),
      ...(adf ? { adf } : {}),
      ...(granger ? { granger } : {}),
    };
  }

  function regressHeterogeneity(dataset, config, groupCol) {
    if (!groupCol || !dataset.columns.includes(groupCol)) fail("请选择分组变量。");
    const values = dataset.rows.map((r) => r[groupCol]).filter((v) => !missing(v));
    const uniq = Array.from(new Set(values));
    let labelA, labelB, rowsA, rowsB;

    if (uniq.length === 2) {
      const sorted = uniq.slice().sort();
      labelA = groupCol + " = " + sorted[0];
      labelB = groupCol + " = " + sorted[1];
      if (groupCol === "soe") {
        labelA = "非国有企业 (SOE=0)";
        labelB = "国有企业 (SOE=1)";
      }
      rowsA = dataset.rows.filter((r) => r[groupCol] === sorted[0]);
      rowsB = dataset.rows.filter((r) => r[groupCol] === sorted[1]);
    } else if (dataset.numericColumns.includes(groupCol)) {
      const nums = values.map(asNumber).filter(Number.isFinite).sort((a, b) => a - b);
      const med = quantile(nums, 0.5);
      labelA = groupCol + " ≤ 中位数 (" + med.toFixed(2) + ")";
      labelB = groupCol + " > 中位数 (" + med.toFixed(2) + ")";
      rowsA = dataset.rows.filter((r) => asNumber(r[groupCol]) <= med);
      rowsB = dataset.rows.filter((r) => asNumber(r[groupCol]) > med);
    } else {
      const counts = new Map();
      values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
      const top2 = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map((e) => e[0]);
      labelA = top2[0];
      labelB = top2[1];
      rowsA = dataset.rows.filter((r) => r[groupCol] === top2[0]);
      rowsB = dataset.rows.filter((r) => r[groupCol] === top2[1]);
    }

    const safeControls = (config.controls || []).filter((c) => c !== groupCol);
    const subCfg = { ...config, controls: safeControls };
    const dsA = { ...dataset, rows: rowsA };
    const dsB = { ...dataset, rows: rowsB };
    const resA = regress(dsA, subCfg);
    const resB = regress(dsB, subCfg);
    const diff = resA.xTerm.coef - resB.xTerm.coef;
    const seDiff = Math.sqrt(resA.xTerm.se ** 2 + resB.xTerm.se ** 2);
    const zStat = seDiff > 0 ? diff / seDiff : 0;
    const diffP = normalTail(zStat);

    return {
      groupCol,
      groupA: { label: labelA, n: resA.n, term: resA.xTerm, r2: resA.adjustedR2 },
      groupB: { label: labelB, n: resB.n, term: resB.xTerm, r2: resB.adjustedR2 },
      diff,
      zStat,
      diffP,
    };
  }

  function regressMediation(dataset, config, mediatorCol) {
    if (!mediatorCol || !dataset.columns.includes(mediatorCol)) fail("请选择机制/中介变量。");
    const safeControls = (config.controls || []).filter((c) => c !== mediatorCol);
    const totalRes = regress(dataset, { ...config, controls: safeControls });
    const pathARes = regress(dataset, { ...config, y: mediatorCol, controls: safeControls });
    const pathBCRes = regress(dataset, {
      ...config,
      controls: [mediatorCol, ...safeControls],
    });

    const a = pathARes.xTerm.coef,
      seA = pathARes.xTerm.se;
    const mTerm = pathBCRes.terms.find((t) => t.name === mediatorCol);
    const b = mTerm.coef,
      seB = mTerm.se;
    const cTotal = totalRes.xTerm.coef;
    const cDirect = pathBCRes.xTerm.coef;
    const indirect = a * b;
    const sobelSE = Math.sqrt(b * b * seA * seA + a * a * seB * seB);
    const sobelZ = sobelSE > 0 ? indirect / sobelSE : 0;
    const sobelP = normalTail(sobelZ);
    const share = Math.abs(cTotal) > 1e-8 ? indirect / cTotal : 0;

    return {
      mediatorCol,
      pathA: pathARes.xTerm,
      pathB: mTerm,
      total: totalRes.xTerm,
      direct: pathBCRes.xTerm,
      indirect,
      sobelZ,
      sobelP,
      share,
      n: pathBCRes.n,
    };
  }

  function regressLagged(dataset, config) {
    const { idCol, timeCol, x } = config;
    if (!idCol || !timeCol) fail("滞后一期检验需要设置个体编号与时间字段。");
    const byId = new Map();
    for (const row of dataset.rows) {
      const id = String(row[idCol] ?? "").trim();
      const t = asNumber(row[timeCol]);
      if (!id || !Number.isFinite(t)) continue;
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push({ t, row });
    }
    const lagCol = "L." + x;
    const lagRows = [];
    byId.forEach((list) => {
      list.sort((a, b) => a.t - b.t);
      for (let i = 1; i < list.length; i++) {
        if (list[i].t === list[i-1].t) fail("同一个体存在重复期间，请先核对面板主键。");
        if (list[i].t !== list[i-1].t + 1) continue;
        const copy = Object.assign(Object.create(null), list[i].row);
        copy[lagCol] = list[i - 1].row[x];
        lagRows.push(copy);
      }
    });
    if (lagRows.length < 10) fail("构造滞后项后有效样本不足。");
    const lagDataset = {
      columns: [...dataset.columns, lagCol],
      numericColumns: [...dataset.numericColumns, lagCol],
      rows: lagRows,
    };
    const res = regress(lagDataset, { ...config, x: lagCol });
    return { ...res, lagCol };
  }

  function runPlacebo(dataset, config, runs = 160) {
    const baseline = regress(dataset, config);
    const trueCoef = baseline.xTerm.coef;
    const { y, x, controls = [], idCol = "", timeCol = "", entityFE = false, timeFE = false, extraFE = [], winsorPct = 0 } = config;
    const names = [y, x, ...controls];
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map(s => String(s || "").trim()).filter(Boolean) : [];
    const extraCols = [];
    const addExtra = (col) => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map(spec => spec.split("#").map(s => addExtra(s.trim())));
    if (config.seType === "cluster" && config.clusterCol) addExtra(config.clusterCol);

    const { mat, extras } = extractCompleteRows(dataset, names, extraCols, winsorPct);
    const n = mat.length;
    const Y = mat.map((r) => r[0]);
    const X = mat.map((r) => r[1]);
    const C = controls.map((_, j) => mat.map((r) => r[2 + j]));
    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const partIdxs of extraFeIdx) {
      feGroups.push(partIdxs.length === 1 ? extras.map(e => e[partIdxs[0]]) : extras.map(e => partIdxs.map(p => e[p]).join("\x1f")));
    }

    // Fast exact Frisch-Waugh-Lovell (FWL) placebo:
    // Pre-encode FE groups to compact integer IDs, demean Y and C ONCE, orthonormalize C ONCE,
    // then each permutation only demeans and projects the single permuted X vector!
    const useFE = feGroups.length > 0;
    const encodedFe = feGroups.map(grp => {
      const map = new Map();
      const ids = new Int32Array(n);
      let nextId = 0;
      for (let i = 0; i < n; i++) {
        let id = map.get(grp[i]);
        if (id === undefined) { id = nextId++; map.set(grp[i], id); }
        ids[i] = id;
      }
      const counts = new Float64Array(nextId);
      for (let i = 0; i < n; i++) counts[ids[i]]++;
      return { ids, counts, k: nextId };
    });
    const fastDemean = (arr, maxIter = 40, tol = 1e-8) => {
      const out = Float64Array.from(arr);
      if (!encodedFe.length) return out;
      const iters = encodedFe.length === 1 ? 1 : maxIter;
      const sums = encodedFe.map(f => new Float64Array(f.k));
      for (let it = 0; it < iters; it++) {
        let maxDiff = 0;
        for (let g = 0; g < encodedFe.length; g++) {
          const { ids, counts, k } = encodedFe[g];
          const s = sums[g];
          s.fill(0);
          for (let i = 0; i < n; i++) s[ids[i]] += out[i];
          for (let j = 0; j < k; j++) s[j] /= counts[j];
          for (let i = 0; i < n; i++) {
            const m = s[ids[i]];
            out[i] -= m;
            if (Math.abs(m) > maxDiff) maxDiff = Math.abs(m);
          }
        }
        if (maxDiff < tol) break;
      }
      return out;
    };

    const yBase = useFE ? fastDemean(Y, 100, 1e-10) : Float64Array.from(Y);
    const ctrlList = useFE ? C.map(c => fastDemean(c, 100, 1e-10)) : [Float64Array.from({ length: n }, () => 1), ...C.map(c => Float64Array.from(c))];
    // Orthonormal basis Q for nuisance regressors (intercept + controls after FE)
    const basis = [];
    for (const col of ctrlList) {
      const v = Float64Array.from(col);
      let norm0 = 0;
      for (let i = 0; i < n; i++) norm0 += v[i] * v[i];
      if (norm0 <= 1e-20) continue;
      for (const q of basis) {
        let proj = 0;
        for (let i = 0; i < n; i++) proj += v[i] * q[i];
        for (let i = 0; i < n; i++) v[i] -= proj * q[i];
      }
      let norm2 = 0;
      for (let i = 0; i < n; i++) norm2 += v[i] * v[i];
      if (norm2 / norm0 > 1e-10) {
        const invN = 1 / Math.sqrt(norm2);
        for (let i = 0; i < n; i++) v[i] *= invN;
        basis.push(v);
      }
    }
    const yRes = Float64Array.from(yBase);
    for (const q of basis) {
      let proj = 0;
      for (let i = 0; i < n; i++) proj += yRes[i] * q[i];
      for (let i = 0; i < n; i++) yRes[i] -= proj * q[i];
    }

    const rnd = randomSource(99173);
    const perm = Float64Array.from(X);
    const coefs = [];
    let extreme = 0;

    for (let r = 0; r < runs; r++) {
      // Fisher-Yates shuffle
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const tmp = perm[i];
        perm[i] = perm[j];
        perm[j] = tmp;
      }
      const xWork = useFE ? fastDemean(perm, 25, 1e-7) : Float64Array.from(perm);
      for (const q of basis) {
        let proj = 0;
        for (let i = 0; i < n; i++) proj += xWork[i] * q[i];
        for (let i = 0; i < n; i++) xWork[i] -= proj * q[i];
      }
      let num = 0, den = 0;
      for (let i = 0; i < n; i++) { num += xWork[i] * yRes[i]; den += xWork[i] * xWork[i]; }
      const b = den > 1e-16 ? num / den : 0;
      coefs.push(b);
      if (Math.abs(b) >= Math.abs(trueCoef)) extreme++;
    }

    const mean = coefs.reduce((a, b) => a + b, 0) / coefs.length;
    const sd = Math.sqrt(coefs.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, coefs.length - 1));
    return {
      runs,
      trueCoef,
      coefs,
      mean,
      sd,
      empiricalP: (extreme + 1) / (runs + 1),
    };
  }

  function eventStudy(dataset, {
    y,
    idCol,
    timeCol,
    treatmentCol = "",
    eventTimeCol = "",
    controls = [],
    extraFE = [],
    seType = "cluster",
    clusterCol = "",
    winsorPct = 0,
    pre = 4,
    post = 4,
    ref = -1,
    binEndpoints = true,
  } = {}) {
    if (!y || !idCol || !timeCol) fail("事件研究需要指定因变量 y、个体 idCol 和期间 timeCol。");
    if (!treatmentCol && !eventTimeCol) fail("事件研究需要提供 0/1 处理变量 treatmentCol 或政策时点列 eventTimeCol。");
    if (eventTimeCol && eventTimeCol === timeCol) fail("eventTime 应为各主体的首次政策冲击年份列（对照组留空），不能与期间列 time 相同；若已有 0/1 处理列（如 did），请只传 treatment 而不传 eventTime。");
    const preN = Math.max(1, Math.min(10, Math.trunc(Number(pre) || 4)));
    const postN = Math.max(1, Math.min(10, Math.trunc(Number(post) || 4)));
    const refK = Math.trunc(Number(ref ?? -1));
    const effectiveCluster = clusterCol || idCol;
    const effectiveSe = seType === "cluster" && effectiveCluster ? "cluster" : (seType || "hc1");
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map(s => String(s || "").trim()).filter(Boolean) : [];
    const extraFeParts = feColumnsOf(extraFeSpecs);
    const reqCols = [...new Set([y, idCol, timeCol, ...controls, ...(treatmentCol ? [treatmentCol] : []), ...(eventTimeCol ? [eventTimeCol] : []), ...(effectiveSe === "cluster" ? [effectiveCluster] : []), ...extraFeParts])];
    if (reqCols.some(c => !dataset.columns.includes(c))) fail("事件研究引用的字段不存在。");

    // 1. Identify first treatment period g_i for each entity across full rows
    const entityFirst = new Map();
    const entityMinTime = new Map();
    for (const row of dataset.rows) {
      const id = String(row[idCol] ?? "").trim();
      const t = asNumber(row[timeCol]);
      if (missing(id) || !Number.isFinite(t)) continue;
      if (!entityMinTime.has(id) || t < entityMinTime.get(id)) entityMinTime.set(id, t);
      if (eventTimeCol) {
        const g = asNumber(row[eventTimeCol]);
        if (Number.isFinite(g) && g > 0) {
          if (!entityFirst.has(id) || g < entityFirst.get(id)) entityFirst.set(id, g);
        }
      } else {
        const d = asNumber(row[treatmentCol]);
        if (d === 1) {
          if (!entityFirst.has(id) || t < entityFirst.get(id)) entityFirst.set(id, t);
        }
      }
    }
    if (!entityFirst.size) fail("未检测到任何进入处理的个体，无法执行事件研究。");

    // 2. Build complete-case rows with relative event time
    const numVars = [y, ...controls];
    const extraCols = [idCol, timeCol];
    const addExtra = col => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const extraFeIdx = extraFeSpecs.map(spec => spec.split("#").map(s => addExtra(s.trim())));
    const clusterIdx = effectiveSe === "cluster" ? addExtra(effectiveCluster) : -1;

    const completeVals = [], completeExtras = [], relTimes = [];
    const treatedSet = new Set(), neverSet = new Set();
    let alwaysTreated = 0;
    const cohortCounts = new Map();

    for (const row of dataset.rows) {
      const vals = numVars.map(c => asNumber(row[c]));
      const ext = extraCols.map(c => String(row[c] ?? "").trim());
      const t = asNumber(row[timeCol]);
      if (!vals.every(Number.isFinite) || ext.some(missing) || !Number.isFinite(t)) continue;
      if (treatmentCol && !eventTimeCol && missing(row[treatmentCol])) continue;
      const id = ext[0];
      const g = entityFirst.get(id);
      let rel = null;
      if (g !== undefined) {
        rel = Math.round(t - g);
        if (!treatedSet.has(id)) {
          treatedSet.add(id);
          cohortCounts.set(g, (cohortCounts.get(g) || 0) + 1);
          if (entityMinTime.get(id) >= g) alwaysTreated++;
        }
      } else {
        neverSet.add(id);
      }
      completeVals.push(vals);
      completeExtras.push(ext);
      relTimes.push(rel);
    }
    if (completeVals.length < 15) fail("事件研究完整观测样本不足（N=" + completeVals.length + "）。");
    if (!eventTimeCol && treatedSet.size > 0 && alwaysTreated === treatedSet.size) {
      fail("所选处理列「" + treatmentCol + "」在所有处理组个体的首期观测即已为 1（没有任何处理前观测），它很可能是静态分组标识（如 treat）而非随时间变化的处理交互项（如 did = treat×post）。请改传时间变动处理列（如 did）或首次冲击年份列 eventTime（对照组留空）。");
    }
    const mat = winsorPct > 0 ? winsorizeMatrix(completeVals, winsorPct) : completeVals;
    const n = mat.length;
    const Y = mat.map(r => r[0]);
    const ctrlCols = controls.map((_, j) => mat.map(r => r[j + 1]));

    // 3. Construct relative-time event dummies excluding refK
    const allKs = [];
    for (let k = -preN; k <= postN; k++) allKs.push(k);
    const activeKs = [], dummyCols = [], dummyNames = [], binCounts = new Map();
    for (const k of allKs) binCounts.set(k, 0);
    for (let i = 0; i < n; i++) {
      const r = relTimes[i];
      if (r === null) continue;
      const b = binEndpoints ? Math.max(-preN, Math.min(postN, r)) : r;
      if (binCounts.has(b)) binCounts.set(b, binCounts.get(b) + 1);
    }
    for (const k of allKs) {
      if (k === refK) continue;
      if (!binCounts.get(k)) continue;
      const col = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        const r = relTimes[i];
        if (r === null) continue;
        const b = binEndpoints ? Math.max(-preN, Math.min(postN, r)) : r;
        if (b === k) col[i] = 1;
      }
      activeKs.push(k);
      dummyCols.push(col);
      const lbl = (k < 0 ? "pre" + Math.abs(k) : k === 0 ? "t0" : "post" + k) + (binEndpoints && (k === -preN || k === postN) ? "+" : "");
      dummyNames.push(lbl);
    }
    if (!dummyCols.length) fail("相对事件窗口 [" + (-preN) + ", " + postN + "] 内没有有效处理期观测。");

    const feGroups = [completeExtras.map(e => e[0]), completeExtras.map(e => e[1])];
    for (const partIdxs of extraFeIdx) {
      feGroups.push(partIdxs.length === 1 ? completeExtras.map(e => e[partIdxs[0]]) : completeExtras.map(e => partIdxs.map(p => e[p]).join("\x1f")));
    }
    const clusterGroups = clusterIdx >= 0 ? completeExtras.map(e => e[clusterIdx]) : null;

    const core = fitLinearCore(Y, [...dummyCols, ...ctrlCols], [...dummyNames, ...controls], {
      feGroups,
      seType: effectiveSe,
      clusterGroups,
      protectedCount: 0,
      returnVcov: true,
    });
    const termByName = new Map(core.terms.map(t => [t.name, t]));
    const termIdxByName = new Map(core.terms.map((t, idx) => [t.name, idx]));
    const periods = allKs.map(k => {
      const lbl = (k < 0 ? "pre" + Math.abs(k) : k === 0 ? "t0" : "post" + k) + (binEndpoints && (k === -preN || k === postN) ? "+" : "");
      if (k === refK) return { relTime: k, label: lbl, reference: true, coef: 0, se: 0, p: null, obsInBin: binCounts.get(k) || 0 };
      const term = termByName.get(lbl);
      if (!term) return { relTime: k, label: lbl, omitted: true, obsInBin: binCounts.get(k) || 0 };
      return { relTime: k, label: lbl, coef: term.coef, se: term.se, t: term.t, p: term.p, stars: term.stars, ci95: [term.lo, term.hi], obsInBin: binCounts.get(k) || 0 };
    });
    const preChecked = periods.filter(p => p.relTime < 0 && !p.reference && !p.omitted);
    const sig5 = preChecked.filter(p => p.p < 0.05).length;
    const sig10 = preChecked.filter(p => p.p < 0.1).length;
    const maxAbsT = preChecked.length ? Math.max(...preChecked.map(p => Math.abs(p.t))) : 0;
    let jointPreTest = null;
    if (preChecked.length >= 1 && core.vcov) {
      try {
        const preIdxs = preChecked.map(p => termIdxByName.get(p.label)).filter(idx => idx !== undefined);
        if (preIdxs.length === preChecked.length) {
          const q = preIdxs.length;
          const bPre = preIdxs.map(idx => core.terms[idx].coef);
          const vPre = preIdxs.map(i => preIdxs.map(j => core.vcov[i][j]));
          const invV = invert(vPre);
          let wald = 0;
          for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) wald += bPre[i] * invV[i][j] * bPre[j];
          const jF = Math.max(0, wald / q);
          const jP = fTail(jF, q, Math.max(1, core.df));
          jointPreTest = {
            jointWald: Number(wald.toFixed(4)),
            jointF: Number(jF.toFixed(4)),
            jointDf: q,
            jointDf2: Math.max(1, core.df),
            jointP: Number(jP.toFixed(5)),
            jointPassAt5Pct: jP >= 0.05,
          };
        }
      } catch {}
    }
    const cohorts = Object.fromEntries([...cohortCounts.entries()].sort((a, b) => a[0] - b[0]));

    // Rambachan & Roth (2023 REStud) HonestDiD Relative-Magnitudes Sensitivity Bounds (Delta^RM(Mbar))
    let honestDidBounds = null;
    const postChecked = periods.filter(p => p.relTime >= 0 && !p.reference && !p.omitted && Number.isFinite(p.coef) && Number.isFinite(p.se));
    if (preChecked.length >= 1 && postChecked.length >= 1) {
      const preSorted = [...preChecked, { relTime: refK, coef: 0 }].sort((a, b) => a.relTime - b.relTime);
      let maxPreDelta = 0;
      for (let i = 1; i < preSorted.length; i++) {
        const stepGap = Math.max(1, preSorted[i].relTime - preSorted[i - 1].relTime);
        maxPreDelta = Math.max(maxPreDelta, Math.abs(preSorted[i].coef - preSorted[i - 1].coef) / stepGap);
      }
      const targetPost = postChecked.find(p => p.relTime === 0) || postChecked[0];
      const horizonSteps = Math.max(1, targetPost.relTime - refK);
      const unitDrift = maxPreDelta * horizonSteps;
      const z95Crit = 1.959963984540054;
      const marginStat = z95Crit * targetPost.se;
      const mGrid = [0, 0.5, 1.0, 1.5, 2.0].map((mBar) => {
        const bias = mBar * unitDrift;
        const lo = targetPost.coef - bias - marginStat;
        const hi = targetPost.coef + bias + marginStat;
        return {
          mBar,
          maxAllowedBias: Number(bias.toFixed(5)),
          ci95: [Number(lo.toFixed(5)), Number(hi.toFixed(5))],
          excludesZero: (lo > 0 && hi > 0) || (lo < 0 && hi < 0),
        };
      });
      const absEff = Math.abs(targetPost.coef);
      const breakdownM = absEff <= marginStat
        ? 0
        : (unitDrift > 1e-12 ? Number(((absEff - marginStat) / unitDrift).toFixed(3)) : null);
      honestDidBounds = {
        method: "Rambachan & Roth (2023) Relative Magnitudes Delta^RM(M_bar)",
        targetPeriod: targetPost.label,
        targetRelTime: targetPost.relTime,
        maxPreSlopeDelta: Number(maxPreDelta.toFixed(5)),
        breakdownM,
        bounds: mGrid,
      };
    }

    const preViolated = sig5 > 0 || (jointPreTest && !jointPreTest.jointPassAt5Pct);
    const identificationAdvisory = {
      status: preViolated ? "warning" : (cohortCounts.size > 1 ? "caution" : "ok"),
      preTrendPass: !preViolated,
      isStaggered: cohortCounts.size > 1,
      recommendations: [
        ...(preViolated ? [
          "事前平行趋势检验出现显著偏离（单期 p<0.05 或联合 Wald F 拒绝），不宜直接采信传统 DID 因果结论。",
          "建议分支 ①：报告 honestDidBounds 敏感性边界与击穿阈值 breakdownM（Rambachan & Roth, 2023）；",
          "建议分支 ②：先执行倾向得分匹配或熵平衡（PSM-DID / Entropy Balancing）重构可比对照组，或在回归中纳入个体特定线性时间趋势 / 基准特征×年份固定效应。",
        ] : ["事前各期与联合平行趋势检验未见显著违背，满足动态事件研究基本前提。"]),
        ...(cohortCounts.size > 1 ? [
          `当前面板包含 ${cohortCounts.size} 个交错政策批次，务必同步调用 robustness(kind:'bacon') 与 robustness(kind:'csdid' | 'sunab') 排查异质性处理效应负权重偏误。`,
        ] : []),
      ],
    };

    return {
      n: core.n,
      entities: treatedSet.size + neverSet.size,
      treatedEntities: treatedSet.size,
      neverTreatedEntities: neverSet.size,
      alwaysTreatedEntities: alwaysTreated,
      cohorts,
      refPeriod: refK,
      binned: binEndpoints,
      seType: core.seType,
      clusters: core.nClusters,
      winsorPct,
      adjustedR2: core.adjustedR2,
      withinR2: core.withinR2,
      omitted: core.omitted,
      periods,
      preTrendSummary: {
        prePeriodsChecked: preChecked.length,
        significantAt5Pct: sig5,
        significantAt10Pct: sig10,
        maxAbsT: Number(maxAbsT.toFixed(4)),
        ...(jointPreTest || {}),
        note: preChecked.length === 0
          ? "样本中缺少处理前对比期，无法检验平行趋势。"
          : sig5 === 0
            ? "处理前各期系数在 5% 水平上均不显著，未见明显违背平行趋势的直接证据（仍需结合联合检验与经济学背景判断）。"
            : `有 ${sig5}/${preChecked.length} 个处理前期系数在 5% 水平上显著，存在事前趋势差异风险，需谨慎解释因果效应。`,
      },
      ...(honestDidBounds ? { honestDidBounds } : {}),
      identificationAdvisory,
      ...(cohortCounts.size > 1 ? { staggeredCaveat: `检测到 ${cohortCounts.size} 个不同政策进入批次（交错 DID）。传统 TWFE 事件研究可能受异质性处理效应权重污染，建议辅以 Sun-Abraham / Callaway-Sant'Anna 等异质性稳健估计器交叉核验。` } : {}),
    };
  }

  // =========================================================================
  // Wave 9: Frontier Financial Econometrics & Empirical Asset Pricing Engines
  // =========================================================================

  function solveLinear(A, b) {
    const invA = invert(A);
    return invA.map((row) => dot(row, b));
  }

  function matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    const C = Array.from({ length: m }, () => Array(n).fill(0));
    for (let i = 0; i < m; i++) {
      for (let t = 0; t < k; t++) {
        const a = A[i][t];
        if (a === 0) continue;
        for (let j = 0; j < n; j++) C[i][j] += a * B[t][j];
      }
    }
    return C;
  }

  function starsOf(p) {
    return !Number.isFinite(p) ? "" : p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
  }

  // Standardized IRLS Logistic Regression with ridge stabilization (shared by CSDID DR/IPW & PSM)
  function fitLogitIRLS(Xraw, D, ridge = 1e-6, maxIter = 45) {
    const n = D.length;
    const pRaw = Xraw.length ? Xraw[0].length : 0;
    const means = Array(pRaw).fill(0), sds = Array(pRaw).fill(1);
    for (let j = 0; j < pRaw; j++) {
      let m = 0;
      for (let i = 0; i < n; i++) m += Xraw[i][j];
      m /= n;
      means[j] = m;
      let ss = 0;
      for (let i = 0; i < n; i++) ss += (Xraw[i][j] - m) ** 2;
      const sd = Math.sqrt(ss / Math.max(1, n));
      sds[j] = sd > 1e-12 ? sd : 1;
    }
    const k = pRaw + 1;
    const X = Array.from({ length: n }, (_, i) => {
      const row = Array(k);
      row[0] = 1;
      for (let j = 0; j < pRaw; j++) row[j + 1] = sds[j] > 1e-12 ? (Xraw[i][j] - means[j]) / sds[j] : 0;
      return row;
    });
    const dBar = Math.min(0.999, Math.max(0.001, D.reduce((s, v) => s + v, 0) / n));
    let gamma = Array(k).fill(0);
    gamma[0] = Math.log(dBar / (1 - dBar));
    const evalLL = (g) => {
      let ll = 0;
      for (let i = 0; i < n; i++) {
        const eta = Math.max(-35, Math.min(35, dot(X[i], g)));
        const p = 1 / (1 + Math.exp(-eta));
        ll += D[i] ? Math.log(Math.max(1e-15, p)) : Math.log(Math.max(1e-15, 1 - p));
      }
      let pen = 0;
      for (let j = 1; j < k; j++) pen += 0.5 * ridge * g[j] * g[j];
      return ll - pen;
    };
    const nullLogLik = n * (dBar * Math.log(dBar) + (1 - dBar) * Math.log(1 - dBar));
    let curLL = evalLL(gamma), converged = false, invH = null;
    for (let iter = 0; iter < maxIter; iter++) {
      const grad = Array(k).fill(0);
      const H = Array.from({ length: k }, () => Array(k).fill(0));
      for (let i = 0; i < n; i++) {
        const eta = Math.max(-35, Math.min(35, dot(X[i], gamma)));
        const p = 1 / (1 + Math.exp(-eta));
        const w = Math.max(1e-8, p * (1 - p));
        const r = D[i] - p;
        const xi = X[i];
        for (let a = 0; a < k; a++) {
          grad[a] += xi[a] * r;
          for (let b = a; b < k; b++) H[a][b] += w * xi[a] * xi[b];
        }
      }
      for (let a = 0; a < k; a++) {
        if (a > 0) { grad[a] -= ridge * gamma[a]; H[a][a] += ridge; }
        else H[a][a] += 1e-10;
        for (let b = 0; b < a; b++) H[a][b] = H[b][a];
      }
      try { invH = invert(H); } catch { break; }
      const step = invH.map((row) => dot(row, grad));
      let alpha = 1, nextG = gamma, nextLL = curLL;
      for (let ls = 0; ls < 12; ls++) {
        const cand = gamma.map((v, j) => v + alpha * step[j]);
        const cLL = evalLL(cand);
        if (cLL >= curLL - 1e-10) { nextG = cand; nextLL = cLL; break; }
        alpha *= 0.5;
      }
      const maxDelta = Math.max(...nextG.map((v, j) => Math.abs(v - gamma[j])));
      gamma = nextG;
      curLL = nextLL;
      if (maxDelta < 1e-9) { converged = true; break; }
    }
    const logits = new Float64Array(n);
    const probs = new Float64Array(n);
    let rawLL = 0;
    for (let i = 0; i < n; i++) {
      const eta = Math.max(-35, Math.min(35, dot(X[i], gamma)));
      const p = 1 / (1 + Math.exp(-eta));
      logits[i] = eta;
      probs[i] = p;
      rawLL += D[i] ? Math.log(Math.max(1e-15, p)) : Math.log(Math.max(1e-15, 1 - p));
    }
    if (!invH) {
      const H = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => (a === b ? 1 : 0)));
      invH = H;
    }
    return {
      probs, logits, coef: gamma, invHessian: invH, Xstd: X,
      logLik: rawLL, nullLogLik,
      pseudoR2: nullLogLik < 0 ? Math.max(0, 1 - rawLL / nullLogLik) : 0,
      converged,
    };
  }

  // 3.1 Staggered DID Suite: Callaway-Sant'Anna (2021), Sun-Abraham (2021), Goodman-Bacon (2021)
  function staggeredDid(dataset, {
    estimator = "csdid",
    y,
    idCol,
    timeCol,
    eventTimeCol = "",
    treatmentCol = "",
    controls = [],
    extraFE = [],
    clusterCol = "",
    seType = "cluster",
    controlGroup = "nevertreated",
    method = "dr",
    basePeriod = "varying",
    bootReps = 500,
    pre = 5,
    post = 5,
    ref = -1,
    binEndpoints = true,
    seed = 202604,
  } = {}) {
    const est = String(estimator || "csdid").toLowerCase();
    if (!y || !idCol || !timeCol) fail("交错 DID 估计需要指定因变量 y、个体 idCol 与期间 timeCol。");
    if (!eventTimeCol && !treatmentCol) fail("交错 DID 需要提供首次冲击年份列 eventTimeCol 或 0/1 处理列 treatmentCol。");
    const ctrlList = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol)
      ? clusterCol.map((s) => String(s || "").trim()).filter(Boolean)
      : (typeof clusterCol === "string" && clusterCol.trim() ? [clusterCol.trim()] : []);
    const reqCols = [...new Set([y, idCol, timeCol, ...(eventTimeCol ? [eventTimeCol] : []), ...(treatmentCol ? [treatmentCol] : []), ...ctrlList, ...feColumnsOf(extraFeSpecs), ...clusterList])];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("交错 DID 引用的字段不存在。");

    // Parse panel units & cohorts
    const unitMap = new Map();
    const allPeriodsSet = new Set();
    let duplicateCount = 0;
    for (const row of dataset.rows) {
      const id = String(row[idCol] ?? "").trim();
      const t = asNumber(row[timeCol]);
      const yv = asNumber(row[y]);
      if (missing(id) || !Number.isFinite(t) || !Number.isFinite(yv)) continue;
      if (ctrlList.some((c) => !Number.isFinite(asNumber(row[c])))) continue;
      let u = unitMap.get(id);
      if (!u) { u = { id, obs: new Map(), minT: Infinity, firstG: Infinity, cluster: clusterList.length ? String(row[clusterList[0]] ?? "").trim() : id }; unitMap.set(id, u); }
      if (u.obs.has(t)) { duplicateCount++; continue; }
      const dVal = treatmentCol ? asNumber(row[treatmentCol]) : NaN;
      const gVal = eventTimeCol ? asNumber(row[eventTimeCol]) : NaN;
      u.obs.set(t, { t, y: yv, d: dVal, gRaw: gVal, ctrls: ctrlList.map((c) => asNumber(row[c])), row });
      if (t < u.minT) u.minT = t;
      if (Number.isFinite(gVal) && gVal > 0 && gVal < u.firstG) u.firstG = gVal;
      allPeriodsSet.add(t);
    }
    if (duplicateCount > 0) fail(`面板存在 ${duplicateCount} 条重复 (个体, 期间) 记录，请先去重后再执行交错 DID。`);
    const allPeriods = [...allPeriodsSet].sort((a, b) => a - b);
    if (allPeriods.length < 3 || unitMap.size < 6) fail("交错 DID 样本期数或个体数不足。");

    // Finalize cohorts & check treatment reversals
    let reversals = 0;
    let alwaysTreatedCount = 0;
    for (const u of unitMap.values()) {
      const sorted = [...u.obs.values()].sort((a, b) => a.t - b.t);
      if (!eventTimeCol) {
        let seen1 = false;
        for (const r of sorted) {
          if (r.d === 1) {
            if (!seen1) { u.firstG = r.t; seen1 = true; }
          } else if (r.d === 0 && seen1) {
            reversals++;
            break;
          }
        }
      } else if (treatmentCol) {
        let seen1 = false;
        for (const r of sorted) {
          if (r.d === 1) seen1 = true;
          else if (r.d === 0 && seen1) { reversals++; break; }
        }
      }
      u.isAlwaysTreated = Number.isFinite(u.firstG) && u.firstG <= u.minT;
      if (u.isAlwaysTreated) alwaysTreatedCount++;
    }
    if (reversals > 0) {
      fail(`检测到 ${reversals} 个个体存在处理状态逆转（1→0），违背交错 DID 不可逆吸收假定（Staggered Adoption），请核查处理编码或改用动态双向固定效应模型。`);
    }

    // ---------- A. Callaway & Sant'Anna (2021) ----------
    if (est === "csdid" || est === "cs" || est === "callaway_santanna") {
      const preN = Math.max(1, Math.min(12, Math.trunc(Number(pre) || 5)));
      const postN = Math.max(1, Math.min(12, Math.trunc(Number(post) || 5)));
      const useMethod = ["dr", "reg", "ipw"].includes(String(method || "dr").toLowerCase()) ? String(method || "dr").toLowerCase() : "dr";
      const baseMode = String(basePeriod || "varying").toLowerCase() === "universal" ? "universal" : "varying";
      const eligibleUnits = [...unitMap.values()].filter((u) => !u.isAlwaysTreated);
      const unitIndex = new Map(eligibleUnits.map((u, idx) => [u.id, idx]));
      const Nall = eligibleUnits.length;
      const neverUnits = eligibleUnits.filter((u) => !Number.isFinite(u.firstG));
      const treatedUnits = eligibleUnits.filter((u) => Number.isFinite(u.firstG));
      const cohortSet = [...new Set(treatedUnits.map((u) => u.firstG))].sort((a, b) => a - b);
      if (!cohortSet.length) fail("未检测到有效处理批次（存在处理前观测的处理组），无法估计 CS-DID。");
      let ctrlGrp = String(controlGroup || "nevertreated").toLowerCase() === "notyettreated" ? "notyettreated" : "nevertreated";
      const warnings = [];
      if (ctrlGrp === "nevertreated" && neverUnits.length < 2) {
        ctrlGrp = "notyettreated";
        warnings.push("样本中无足够从未处理个体，已自动切换为 notyettreated（尚未处理组）对照，并排除 t >= max(g) 时期。");
      }
      const maxG = cohortSet[cohortSet.length - 1];
      const periodIndex = new Map(allPeriods.map((t, i) => [t, i]));

      const groupTime = [];
      const gtIFs = []; // parallel Float64Array(Nall) per valid (g,t)
      const cohortCounts = {};
      for (const g of cohortSet) cohortCounts[g] = treatedUnits.filter((u) => u.firstG === g).length;

      for (const g of cohortSet) {
        const gIdx = periodIndex.get(g);
        if (gIdx === undefined || gIdx === 0) continue;
        const tPreG = allPeriods[gIdx - 1];
        for (let ti = 0; ti < allPeriods.length; ti++) {
          const t = allPeriods[ti];
          if (ctrlGrp === "notyettreated" && neverUnits.length < 2 && t >= maxG) continue;
          const tRef = (t >= g || baseMode === "universal") ? tPreG : (ti > 0 ? allPeriods[ti - 1] : null);
          if (tRef == null || t === tRef) continue;
          const relTime = ti - gIdx;
          if (relTime < -preN || relTime > postN) continue;

          // Build balanced 2-period comparison sample
          const sub = [];
          for (const u of eligibleUnits) {
            const isT = u.firstG === g;
            const isC = ctrlGrp === "nevertreated" ? !Number.isFinite(u.firstG) : (!Number.isFinite(u.firstG) || u.firstG > Math.max(t, g));
            if (!isT && !isC) continue;
            const oNow = u.obs.get(t), oRef = u.obs.get(tRef);
            if (!oNow || !oRef) continue;
            sub.push({ uIdx: unitIndex.get(u.id), d: isT ? 1 : 0, dy: oNow.y - oRef.y, x: oRef.ctrls });
          }
          const nT = sub.reduce((s, r) => s + r.d, 0);
          const nC = sub.length - nT;
          if (nT < 2 || nC < 2) continue;
          if (nT < 5 || nC < 5) warnings.push(`批次 g=${g}, t=${t} 样本偏少（处理=${nT}, 对照=${nC}）。`);

          const psi = new Float64Array(Nall);
          let att = 0;

          if (!ctrlList.length) {
            let s1 = 0, s0 = 0;
            for (const r of sub) { if (r.d) s1 += r.dy; else s0 += r.dy; }
            const m1 = s1 / nT, m0 = s0 / nC;
            att = m1 - m0;
            for (const r of sub) {
              psi[r.uIdx] = Nall * (r.d ? (r.dy - m1) / nT : -(r.dy - m0) / nC);
            }
          } else {
            const subN = sub.length;
            const K = ctrlList.length;
            const Xfull = sub.map((r) => [1, ...r.x]);
            // Outcome regression on controls
            const ctrlRows = sub.filter((r) => r.d === 0);
            let beta0 = Array(K + 1).fill(0);
            let invX0X0 = null;
            if (useMethod === "dr" || useMethod === "reg") {
              const G0 = Array.from({ length: K + 1 }, () => Array(K + 1).fill(0));
              const rhs0 = Array(K + 1).fill(0);
              for (const r of ctrlRows) {
                const xv = [1, ...r.x];
                for (let a = 0; a <= K; a++) {
                  rhs0[a] += xv[a] * r.dy;
                  for (let b = a; b <= K; b++) G0[a][b] += xv[a] * xv[b];
                }
              }
              for (let a = 0; a <= K; a++) { G0[a][a] += 1e-10; for (let b = 0; b < a; b++) G0[a][b] = G0[b][a]; }
              invX0X0 = invert(G0);
              beta0 = invX0X0.map((row) => dot(row, rhs0));
            }
            const m0hat = Xfull.map((xv) => dot(xv, beta0));

            // Propensity score (for ipw / dr)
            let pHat = null, logitRes = null;
            if (useMethod === "dr" || useMethod === "ipw") {
              logitRes = fitLogitIRLS(sub.map((r) => r.x), sub.map((r) => r.d), 1e-5);
              pHat = Array.from(logitRes.probs, (v) => Math.min(0.99, Math.max(0.01, v)));
            }

            if (useMethod === "reg") {
              let e1Sum = 0;
              const x1Mean = Array(K + 1).fill(0);
              for (let i = 0; i < subN; i++) {
                if (sub[i].d === 1) {
                  e1Sum += sub[i].dy - m0hat[i];
                  for (let a = 0; a <= K; a++) x1Mean[a] += Xfull[i][a] / nT;
                }
              }
              att = e1Sum / nT;
              const M0 = invX0X0.map((row) => dot(row, x1Mean));
              for (let i = 0; i < subN; i++) {
                const r = sub[i];
                if (r.d === 1) psi[r.uIdx] = Nall * ((r.dy - m0hat[i] - att) / nT);
                else psi[r.uIdx] = -Nall * dot(M0, Xfull[i]) * (r.dy - m0hat[i]);
              }
            } else {
              const eVec = sub.map((r, i) => (useMethod === "dr" ? r.dy - m0hat[i] : r.dy));
              let w0Sum = 0;
              const rawW0 = sub.map((r, i) => (r.d === 0 ? pHat[i] / (1 - pHat[i]) : 0));
              for (const w of rawW0) w0Sum += w;
              const w0 = rawW0.map((w) => (w0Sum > 0 ? w / w0Sum : 0));
              const w1 = sub.map((r) => (r.d === 1 ? 1 / nT : 0));
              let e1Bar = 0, e0Bar = 0;
              for (let i = 0; i < subN; i++) { e1Bar += w1[i] * eVec[i]; e0Bar += w0[i] * eVec[i]; }
              att = e1Bar - e0Bar;

              let M0inv = null;
              if (useMethod === "dr") {
                const M0vec = Array(K + 1).fill(0);
                for (let i = 0; i < subN; i++) {
                  const diffW = w1[i] - w0[i];
                  for (let a = 0; a <= K; a++) M0vec[a] += diffW * Xfull[i][a];
                }
                M0inv = invX0X0.map((row) => dot(row, M0vec));
              }
              const MpVec = Array(K + 1).fill(0);
              for (let i = 0; i < subN; i++) {
                if (w0[i] > 0) {
                  const sc = w0[i] * (eVec[i] - e0Bar);
                  for (let a = 0; a <= K; a++) MpVec[a] += sc * logitRes.Xstd[i][a];
                }
              }
              const MpInv = logitRes.invHessian.map((row) => dot(row, MpVec));
              for (let i = 0; i < subN; i++) {
                const r = sub[i];
                let val = w1[i] * (eVec[i] - e1Bar) - w0[i] * (eVec[i] - e0Bar);
                if (M0inv && r.d === 0) val -= dot(M0inv, Xfull[i]) * eVec[i];
                val -= dot(MpInv, logitRes.Xstd[i]) * (r.d - pHat[i]);
                psi[r.uIdx] = Nall * val;
              }
            }
          }

          // Cluster-aggregate IF if clusterCol differs from idCol
          const seCell = (() => {
            if (clusterList.length && clusterList[0] !== idCol) {
              const cm = new Map();
              for (let i = 0; i < Nall; i++) {
                const c = eligibleUnits[i].cluster;
                cm.set(c, (cm.get(c) || 0) + psi[i]);
              }
              let ss = 0;
              cm.forEach((v) => { ss += v * v; });
              return Math.sqrt(ss) / Nall;
            }
            let ss = 0;
            for (let i = 0; i < Nall; i++) ss += psi[i] * psi[i];
            return Math.sqrt(ss) / Nall;
          })();
          const tCell = seCell > 1e-12 ? att / seCell : 0;
          const pCell = normalTail(tCell);
          groupTime.push({ g, t, tRef, relTime, att, se: seCell, tStat: tCell, p: pCell, stars: starsOf(pCell), nTreated: nT, nControl: nC, weightBase: cohortCounts[g] });
          gtIFs.push(psi);
        }
      }

      if (!groupTime.length) fail("没有满足条件的 (g, t) 组-期单元格可供 CS-DID 估计。");

      // Cluster grouping for inference & multiplier bootstrap
      const clusterKeys = eligibleUnits.map((u) => (clusterList.length ? u.cluster : u.id));
      const uniqueClusters = [...new Set(clusterKeys)];
      const clusterIdxMap = new Map(uniqueClusters.map((c, i) => [c, i]));
      const Gcl = uniqueClusters.length;
      const toClusterIF = (unitPsi) => {
        const out = new Float64Array(Gcl);
        for (let i = 0; i < Nall; i++) out[clusterIdxMap.get(clusterKeys[i])] += unitPsi[i] / Nall;
        return out;
      };
      const aggregateIF = (indices, weightsArr) => {
        const wSum = weightsArr.reduce((s, v) => s + v, 0);
        const wNorm = weightsArr.map((v) => v / wSum);
        let estVal = 0;
        const aggUnit = new Float64Array(Nall);
        for (let k = 0; k < indices.length; k++) {
          const idx = indices[k], w = wNorm[k];
          estVal += w * groupTime[idx].att;
          const pArr = gtIFs[idx];
          for (let i = 0; i < Nall; i++) aggUnit[i] += w * pArr[i];
        }
        const clIF = toClusterIF(aggUnit);
        let ss = 0;
        for (let c = 0; c < Gcl; c++) ss += clIF[c] * clIF[c];
        const se = Math.sqrt(ss);
        const tStat = se > 1e-12 ? estVal / se : 0;
        const pVal = normalTail(tStat);
        return { coef: estVal, se, t: tStat, p: pVal, stars: starsOf(pVal), ci95: [estVal - 1.959964 * se, estVal + 1.959964 * se], clIF };
      };

      // Overall simple post ATT (t >= g)
      const postIdxs = [];
      const postW = [];
      groupTime.forEach((gt, idx) => { if (gt.relTime >= 0) { postIdxs.push(idx); postW.push(gt.weightBase); } });
      if (!postIdxs.length) fail("CS-DID 缺少处理后 (t >= g) 有效观测。");
      const ov = aggregateIF(postIdxs, postW);
      const overallAtt = { coef: ov.coef, se: ov.se, t: ov.t, p: ov.p, stars: ov.stars, ci95: ov.ci95 };

      // Dynamic Event-Study Aggregation + Rademacher Multiplier Bootstrap simultaneous band
      const byRel = new Map();
      groupTime.forEach((gt, idx) => {
        if (!byRel.has(gt.relTime)) byRel.set(gt.relTime, []);
        byRel.get(gt.relTime).push(idx);
      });
      const relKeys = [...byRel.keys()].sort((a, b) => a - b);
      const dynRaw = relKeys.map((e) => {
        const idxs = byRel.get(e);
        const agg = aggregateIF(idxs, idxs.map((i) => groupTime[i].weightBase));
        return { relTime: e, cohortsUsed: idxs.length, ...agg };
      });
      // Multiplier bootstrap (Rademacher +1/-1 at cluster level)
      const reps = Math.max(100, Math.min(2000, Math.trunc(Number(bootReps) || 500)));
      const rng = randomSource(seed);
      const maxTs = new Float64Array(reps);
      const validDyn = dynRaw.filter((d) => d.se > 1e-12);
      if (validDyn.length) {
        const xi = new Float64Array(Gcl);
        for (let b = 0; b < reps; b++) {
          for (let c = 0; c < Gcl; c++) xi[c] = rng() < 0.5 ? -1 : 1;
          let mT = 0;
          for (const d of validDyn) {
            let s = 0;
            for (let c = 0; c < Gcl; c++) s += xi[c] * d.clIF[c];
            const bt = Math.abs(s) / d.se;
            if (bt > mT) mT = bt;
          }
          maxTs[b] = mT;
        }
      }
      const sortedMaxT = Array.from(maxTs).sort((a, b) => a - b);
      const cUnif = validDyn.length ? Math.max(1.959964, quantile(sortedMaxT, 0.95)) : 1.959964;
      const dynamic = dynRaw.map(({ clIF, ...rest }) => ({
        ...rest,
        uniformCi95: [rest.coef - cUnif * rest.se, rest.coef + cUnif * rest.se],
      }));

      // Joint pre-trend Wald/F test over relTime < 0
      const preDyn = dynRaw.filter((d) => d.relTime < 0 && d.se > 1e-12);
      let preTrendJoint = null;
      if (preDyn.length) {
        try {
          const q = preDyn.length;
          const V = Array.from({ length: q }, () => Array(q).fill(0));
          for (let a = 0; a < q; a++) {
            for (let b = a; b < q; b++) {
              let s = 0;
              for (let c = 0; c < Gcl; c++) s += preDyn[a].clIF[c] * preDyn[b].clIF[c];
              V[a][b] = s; V[b][a] = s;
            }
          }
          const invV = invert(V);
          let wald = 0;
          for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) wald += preDyn[a].coef * invV[a][b] * preDyn[b].coef;
          const jF = Math.max(0, wald / q);
          const jP = fTail(jF, q, Math.max(1, Gcl - 1));
          preTrendJoint = { wald: Number(wald.toFixed(4)), f: Number(jF.toFixed(4)), df: q, df2: Math.max(1, Gcl - 1), p: Number(jP.toFixed(5)), passAt5Pct: jP >= 0.05 };
        } catch {}
      }

      // Cohort & Calendar aggregations
      const byCohort = cohortSet.map((g) => {
        const idxs = [];
        groupTime.forEach((gt, i) => { if (gt.g === g && gt.relTime >= 0) idxs.push(i); });
        if (!idxs.length) return null;
        const { clIF, ...agg } = aggregateIF(idxs, idxs.map(() => 1));
        return { g, nUnits: cohortCounts[g], periodsUsed: idxs.length, ...agg };
      }).filter(Boolean);

      const calPeriods = [...new Set(groupTime.filter((gt) => gt.relTime >= 0).map((gt) => gt.t))].sort((a, b) => a - b);
      const byCalendar = calPeriods.map((t) => {
        const idxs = [];
        groupTime.forEach((gt, i) => { if (gt.t === t && gt.relTime >= 0) idxs.push(i); });
        const { clIF, ...agg } = aggregateIF(idxs, idxs.map((i) => groupTime[i].weightBase));
        return { t, cohortsUsed: idxs.length, ...agg };
      });

      return {
        estimator: "csdid",
        method: ctrlList.length ? useMethod : "unconditional",
        controlGroup: ctrlGrp,
        basePeriod: baseMode,
        units: Nall,
        treatedUnits: treatedUnits.length,
        controlUnits: neverUnits.length,
        alwaysTreatedDropped: alwaysTreatedCount,
        clusters: Gcl,
        cohorts: cohortCounts,
        uniformCriticalValue95: Number(cUnif.toFixed(4)),
        bootReps: reps,
        overallAtt,
        dynamic,
        byCohort,
        byCalendar,
        groupTime: groupTime.map(({ weightBase, ...rest }) => rest),
        ...(preTrendJoint ? { preTrendJoint } : {}),
        ...(warnings.length ? { warnings: [...new Set(warnings)].slice(0, 8) } : {}),
      };
    }

    // ---------- B. Sun & Abraham (2021) Interaction-Weighted Estimator ----------
    if (est === "sunab" || est === "sun_abraham" || est === "iw") {
      const preN = Math.max(1, Math.min(10, Math.trunc(Number(pre) || 5)));
      const postN = Math.max(1, Math.min(10, Math.trunc(Number(post) || 5)));
      const refK = Math.trunc(Number(ref ?? -1));
      const eligibleUnits = [...unitMap.values()].filter((u) => !u.isAlwaysTreated);
      const neverUnits = eligibleUnits.filter((u) => !Number.isFinite(u.firstG));
      const treatedCohortsAll = [...new Set(eligibleUnits.filter((u) => Number.isFinite(u.firstG)).map((u) => u.firstG))].sort((a, b) => a - b);
      if (!treatedCohortsAll.length) fail("未检测到有效处理批次，无法执行 Sun-Abraham (2021) 估计。");
      let controlCohort = "never_treated";
      let dropAfterT = Infinity;
      let activeCohorts = treatedCohortsAll;
      if (neverUnits.length < 2) {
        if (treatedCohortsAll.length < 2) fail("既无从未处理组，也无多个处理批次，无法执行 Sun-Abraham 估计。");
        const lastG = treatedCohortsAll[treatedCohortsAll.length - 1];
        controlCohort = `last_treated_${lastG}`;
        dropAfterT = lastG;
        activeCohorts = treatedCohortsAll.slice(0, -1);
      }

      // Build panel rows
      const obsRows = [];
      for (const u of eligibleUnits) {
        const isCtrl = !Number.isFinite(u.firstG) || (controlCohort !== "never_treated" && u.firstG === dropAfterT);
        for (const r of u.obs.values()) {
          if (r.t >= dropAfterT) continue;
          const rel = isCtrl ? null : Math.round(r.t - u.firstG);
          obsRows.push({ u, r, g: isCtrl ? null : u.firstG, rel });
        }
      }
      const n = obsRows.length;
      if (n < 15) fail("Sun-Abraham 有效样本不足（N=" + n + "）。");

      // Saturated cohort x relative-time dummies
      const allLs = [];
      for (let l = -preN; l <= postN; l++) if (l !== refK) allLs.push(l);
      const dummyCols = [], dummyNames = [], dummyMeta = [];
      const cellCounts = new Map(); // l -> Map(g -> count)
      for (const l of allLs) cellCounts.set(l, new Map());
      for (const item of obsRows) {
        if (item.rel === null) continue;
        const b = binEndpoints ? Math.max(-preN, Math.min(postN, item.rel)) : item.rel;
        if (b === refK || !cellCounts.has(b)) continue;
        const m = cellCounts.get(b);
        m.set(item.g, (m.get(item.g) || 0) + 1);
      }
      for (const l of allLs) {
        const m = cellCounts.get(l);
        for (const g of activeCohorts) {
          const cnt = m.get(g) || 0;
          if (!cnt) continue;
          const col = new Array(n).fill(0);
          for (let i = 0; i < n; i++) {
            const item = obsRows[i];
            if (item.g !== g) continue;
            const b = binEndpoints ? Math.max(-preN, Math.min(postN, item.rel)) : item.rel;
            if (b === l) col[i] = 1;
          }
          dummyCols.push(col);
          const nm = `__sa_g${g}_l${l}`;
          dummyNames.push(nm);
          dummyMeta.push({ g, l, cnt, name: nm });
        }
      }
      if (!dummyCols.length) fail("Sun-Abraham 事件窗口内没有有效交互虚拟变量。");

      const Y = obsRows.map((o) => o.r.y);
      const Ccols = ctrlList.map((_, j) => obsRows.map((o) => o.r.ctrls[j]));
      const feGroups = [obsRows.map((o) => o.u.id), obsRows.map((o) => String(o.r.t))];
      for (const spec of extraFeSpecs) {
        const parts = spec.split("#").map((s) => s.trim());
        feGroups.push(obsRows.map((o) => parts.map((p) => String(o.r.row[p] ?? "").trim()).join("\x1f")));
      }
      const c1 = clusterList.length ? obsRows.map((o) => String(o.r.row[clusterList[0]] ?? "").trim()) : obsRows.map((o) => o.u.id);
      const c2 = clusterList.length >= 2 ? obsRows.map((o) => String(o.r.row[clusterList[1]] ?? "").trim()) : null;
      const effSe = c2 ? "twoway" : (seType || "cluster");

      const core = fitLinearCore(Y, [...dummyCols, ...Ccols], [...dummyNames, ...ctrlList], {
        feGroups, seType: effSe, clusterGroups: c1, clusterGroups2: c2, protectedCount: 0, returnVcov: true,
      });
      const idxByName = new Map(core.terms.map((t, idx) => [t.name, idx]));
      const crit = critical95(core.df);

      const periods = [];
      const preWMat = [];
      const postWeightMap = new Map();
      let postTotalCnt = 0;

      for (let l = -preN; l <= postN; l++) {
        if (l === refK) {
          periods.push({ relTime: l, reference: true, coef: 0, se: 0, p: null });
          continue;
        }
        const entries = dummyMeta.filter((m) => m.l === l && idxByName.has(m.name));
        if (!entries.length) {
          periods.push({ relTime: l, omitted: true });
          continue;
        }
        const totL = entries.reduce((s, e) => s + e.cnt, 0);
        const wVec = entries.map((e) => e.cnt / totL);
        const tIdxs = entries.map((e) => idxByName.get(e.name));
        let estL = 0, varL = 0;
        for (let a = 0; a < entries.length; a++) {
          estL += wVec[a] * core.terms[tIdxs[a]].coef;
          for (let b = 0; b < entries.length; b++) varL += wVec[a] * wVec[b] * core.vcov[tIdxs[a]][tIdxs[b]];
        }
        const seL = Math.sqrt(Math.max(0, varL));
        const tL = seL > 1e-12 ? estL / seL : 0;
        const pL = studentTail(tL, core.df);
        const cohortBreakdown = entries.map((e, a) => {
          const tm = core.terms[tIdxs[a]];
          return { g: e.g, weight: Number(wVec[a].toFixed(4)), catt: tm.coef, se: tm.se, obs: e.cnt };
        });
        periods.push({ relTime: l, coef: estL, se: seL, t: tL, p: pL, stars: starsOf(pL), ci95: [estL - crit * seL, estL + crit * seL], obs: totL, cohortBreakdown });
        if (l < 0) preWMat.push({ tIdxs, wVec, estL });
        if (l >= 0) {
          postTotalCnt += totL;
          entries.forEach((e, a) => {
            const idx = tIdxs[a];
            postWeightMap.set(idx, (postWeightMap.get(idx) || 0) + e.cnt);
          });
        }
      }

      // Overall Post ATT with exact analytical SE via core.vcov
      let overallAtt = null;
      if (postTotalCnt > 0) {
        const pEntries = [...postWeightMap.entries()];
        let estP = 0, varP = 0;
        for (let a = 0; a < pEntries.length; a++) {
          const [ia, ca] = pEntries[a], wa = ca / postTotalCnt;
          estP += wa * core.terms[ia].coef;
          for (let b = 0; b < pEntries.length; b++) {
            const [ib, cb] = pEntries[b], wb = cb / postTotalCnt;
            varP += wa * wb * core.vcov[ia][ib];
          }
        }
        const seP = Math.sqrt(Math.max(0, varP));
        const tP = seP > 1e-12 ? estP / seP : 0;
        const pP = studentTail(tP, core.df);
        overallAtt = { coef: estP, se: seP, t: tP, p: pP, stars: starsOf(pP), ci95: [estP - crit * seP, estP + crit * seP] };
      }

      // Joint pre-trend F-test via W_pre * V * W_pre'
      const preChecked = periods.filter((p) => p.relTime < 0 && !p.reference && !p.omitted);
      let jointPre = {};
      if (preWMat.length) {
        try {
          const q = preWMat.length;
          const Vpre = Array.from({ length: q }, () => Array(q).fill(0));
          for (let r1 = 0; r1 < q; r1++) {
            for (let r2 = r1; r2 < q; r2++) {
              let v = 0;
              for (let a = 0; a < preWMat[r1].tIdxs.length; a++) {
                for (let b = 0; b < preWMat[r2].tIdxs.length; b++) {
                  v += preWMat[r1].wVec[a] * preWMat[r2].wVec[b] * core.vcov[preWMat[r1].tIdxs[a]][preWMat[r2].tIdxs[b]];
                }
              }
              Vpre[r1][r2] = v; Vpre[r2][r1] = v;
            }
          }
          const invV = invert(Vpre);
          let wald = 0;
          for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) wald += preWMat[a].estL * invV[a][b] * preWMat[b].estL;
          const jF = Math.max(0, wald / q);
          const jP = fTail(jF, q, Math.max(1, core.df));
          jointPre = { jointWald: Number(wald.toFixed(4)), jointF: Number(jF.toFixed(4)), jointDf: q, jointDf2: Math.max(1, core.df), jointP: Number(jP.toFixed(5)), jointPassAt5Pct: jP >= 0.05 };
        } catch {}
      }

      const cohortsObj = {};
      for (const g of activeCohorts) cohortsObj[g] = eligibleUnits.filter((u) => u.firstG === g).length;
      return {
        estimator: "sunab",
        controlCohort,
        n: core.n,
        entities: new Set(obsRows.map((o) => o.u.id)).size,
        cohorts: cohortsObj,
        seType: core.seType,
        clusters: core.nClusters,
        ...(core.clusterCounts ? { clusterCounts: core.clusterCounts } : {}),
        overallAtt,
        periods,
        preTrendSummary: {
          prePeriodsChecked: preChecked.length,
          significantAt5Pct: preChecked.filter((p) => p.p < 0.05).length,
          ...jointPre,
        },
      };
    }

    // ---------- C. Goodman-Bacon (2021) 2x2 Weight Decomposition ----------
    if (est === "bacon" || est === "goodman_bacon" || est === "bacon_decomp") {
      const allUnits = [...unitMap.values()];
      const P = allPeriods.length;

      // Effective treatment cohort inside a balanced sub-window subPeriods:
      //   Infinity  = untreated during [t_start, t_end] ("U")
      //  -Infinity  = always-treated during [t_start, t_end] ("A")
      //   tEff      = first period in subPeriods with tEff >= firstG (strictly inside (t_start, t_end])
      const effGOf = (u, subPeriods) => {
        if (!Number.isFinite(u.firstG)) return Infinity;
        if (u.firstG <= subPeriods[0]) return -Infinity;
        if (u.firstG > subPeriods[subPeriods.length - 1]) return Infinity;
        for (let k = 0; k < subPeriods.length; k++) {
          if (subPeriods[k] >= u.firstG) return subPeriods[k];
        }
        return Infinity;
      };

      // Precompute O(1) missing-period prefix sum per unit across allPeriods
      const unitMissPrefix = allUnits.map((u) => {
        const pref = new Int32Array(P + 1);
        for (let ti = 0; ti < P; ti++) pref[ti + 1] = pref[ti] + (u.obs.has(allPeriods[ti]) ? 0 : 1);
        return pref;
      });

      const evalWindow = (iStart, iEnd) => {
        const subPeriods = allPeriods.slice(iStart, iEnd + 1);
        const units = [];
        const timingSet = new Set();
        let hasNever = false, hasAlways = false;
        for (let ui = 0; ui < allUnits.length; ui++) {
          const pref = unitMissPrefix[ui];
          if (pref[iEnd + 1] - pref[iStart] !== 0) continue;
          const u = allUnits[ui];
          units.push(u);
          const gEff = effGOf(u, subPeriods);
          if (gEff === Infinity) hasNever = true;
          else if (gEff === -Infinity) hasAlways = true;
          else timingSet.add(gEff);
        }
        const nTiming = timingSet.size;
        const nCohorts = nTiming + (hasNever ? 1 : 0) + (hasAlways ? 1 : 0);
        const valid = units.length >= 4 && nTiming >= 1 && nCohorts >= 2;
        return { iStart, iEnd, subPeriods, units, nTiming, nCohorts, obs: units.length * subPeriods.length, valid };
      };

      const fullEval = evalWindow(0, P - 1);
      let chosen = fullEval;
      let usedSubWindow = false;

      if (!fullEval.valid) {
        const candidateBounds = [];
        if (P <= 60) {
          for (let i = 0; i < P; i++) candidateBounds.push(i);
        } else {
          // Sample up to 40 evenly-spaced + cohort-aligned boundary indices for very long horizons
          const idxSet = new Set([0, P - 1]);
          for (let k = 0; k < 36; k++) idxSet.add(Math.round((k * (P - 1)) / 35));
          for (const u of allUnits) {
            if (Number.isFinite(u.firstG)) {
              const pIdx = allPeriods.indexOf(u.firstG);
              if (pIdx >= 0) {
                idxSet.add(pIdx);
                if (pIdx > 0) idxSet.add(pIdx - 1);
              }
            }
          }
          candidateBounds.push(...[...idxSet].sort((a, b) => a - b));
        }

        const better = (cand, best) => {
          if (!cand.valid) return false;
          if (!best) return true;
          if (cand.obs !== best.obs) return cand.obs > best.obs;
          if (cand.nTiming !== best.nTiming) return cand.nTiming > best.nTiming;
          return cand.subPeriods.length > best.subPeriods.length;
        };

        let bestTier1 = null; // L >= 4 & >=2 timing cohorts (true staggered decomposition)
        let bestTier2 = null; // L >= 4 & >=1 timing cohort + control/always
        let bestTier3 = null; // L >= 3 & >=1 timing cohort + control/always

        for (let a = 0; a < candidateBounds.length; a++) {
          const i = candidateBounds[a];
          for (let b = a; b < candidateBounds.length; b++) {
            const j = candidateBounds[b];
            const L = j - i + 1;
            if (L < 3) continue;
            if (i === 0 && j === P - 1) continue;
            const ev = evalWindow(i, j);
            if (!ev.valid) continue;
            if (L >= 4 && ev.nTiming >= 2) {
              if (better(ev, bestTier1)) bestTier1 = ev;
            } else if (L >= 4) {
              if (better(ev, bestTier2)) bestTier2 = ev;
            } else {
              if (better(ev, bestTier3)) bestTier3 = ev;
            }
          }
        }
        chosen = bestTier1 || bestTier2 || bestTier3;
        if (!chosen) {
          fail(`Goodman-Bacon 分解需要至少 4 个平衡个体及 ≥2 个不同处理批次（全期 [${allPeriods[0]}, ${allPeriods[P - 1]}] 完整观测个体 ${fullEval.units.length} 个，且所有连续子窗口均无足够平衡样本与处理变异）。`);
        }
        usedSubWindow = true;
      }

      const subPeriods = chosen.subPeriods;
      const balancedUnits = chosen.units;
      const droppedForBalance = unitMap.size - balancedUnits.length;
      const Nbal = balancedUnits.length, Tbal = subPeriods.length, NT = Nbal * Tbal;

      // Exact TWFE on balanced core
      const unitEffG = balancedUnits.map((u) => effGOf(u, subPeriods));
      const Dmat = balancedUnits.map((u, ui) => {
        const gEff = unitEffG[ui];
        return subPeriods.map((t) => (gEff === -Infinity ? 1 : gEff === Infinity ? 0 : (t >= gEff ? 1 : 0)));
      });
      const Ymat = balancedUnits.map((u) => subPeriods.map((t) => u.obs.get(t).y));
      const dBarI = Dmat.map((row) => row.reduce((s, v) => s + v, 0) / Tbal);
      const yBarI = Ymat.map((row) => row.reduce((s, v) => s + v, 0) / Tbal);
      const dBarT = subPeriods.map((_, ti) => Dmat.reduce((s, row) => s + row[ti], 0) / Nbal);
      const yBarT = subPeriods.map((_, ti) => Ymat.reduce((s, row) => s + row[ti], 0) / Nbal);
      const dBarAll = dBarI.reduce((s, v) => s + v, 0) / Nbal;
      const yBarAll = yBarI.reduce((s, v) => s + v, 0) / Nbal;
      let vD = 0, covDY = 0;
      for (let i = 0; i < Nbal; i++) {
        for (let ti = 0; ti < Tbal; ti++) {
          const dt = Dmat[i][ti] - dBarI[i] - dBarT[ti] + dBarAll;
          const yt = Ymat[i][ti] - yBarI[i] - yBarT[ti] + yBarAll;
          vD += dt * dt;
          covDY += dt * yt;
        }
      }
      vD /= NT;
      covDY /= NT;
      if (vD < 1e-14) fail("平衡面板核心中处理状态无组内变异，无法执行 Goodman-Bacon 分解。");
      const twfeBeta = covDY / vD;

      // Partition units by effective timing group inside subPeriods (never = Infinity, always = -Infinity, timing = gEff)
      const groups = new Map();
      balancedUnits.forEach((u, ui) => {
        const gEff = unitEffG[ui];
        const key = gEff === Infinity ? "U" : gEff === -Infinity ? "A" : String(gEff);
        if (!groups.has(key)) groups.set(key, { key, g: gEff, idxs: [] });
        groups.get(key).idxs.push(ui);
      });
      const meanYOver = (idxs, tFilter) => {
        let s = 0, c = 0;
        for (const ui of idxs) {
          for (let ti = 0; ti < Tbal; ti++) {
            if (tFilter(subPeriods[ti])) { s += Ymat[ui][ti]; c++; }
          }
        }
        return c > 0 ? s / c : 0;
      };
      const shareOf = (grp) => grp.idxs.length / Nbal;
      const dBarOf = (grp) => grp.idxs.length ? grp.idxs.reduce((s, ui) => s + dBarI[ui], 0) / grp.idxs.length : 0;

      const timingGroups = [...groups.values()].filter((g) => Number.isFinite(g.g)).sort((a, b) => a.g - b.g);
      const neverGrp = groups.get("U") || null;
      const alwaysGrp = groups.get("A") || null;
      const pairs = [];

      // 1. Treated vs Never-Treated
      if (neverGrp) {
        const nU = shareOf(neverGrp);
        for (const gk of timingGroups) {
          const nk = shareOf(gk), Dk = dBarOf(gk);
          const w = (nk * nU * Dk * (1 - Dk)) / vD;
          const beta = (meanYOver(gk.idxs, (t) => t >= gk.g) - meanYOver(gk.idxs, (t) => t < gk.g))
            - (meanYOver(neverGrp.idxs, (t) => t >= gk.g) - meanYOver(neverGrp.idxs, (t) => t < gk.g));
          pairs.push({ type: "treatedVsNever", treatedCohort: gk.g, controlCohort: "never", weight: w, beta });
        }
      }
      // 2. Treated vs Always-Treated (Forbidden!)
      if (alwaysGrp) {
        const nA = shareOf(alwaysGrp);
        for (const gk of timingGroups) {
          const nk = shareOf(gk), Dk = dBarOf(gk);
          const w = (nk * nA * Dk * (1 - Dk)) / vD;
          const beta = (meanYOver(gk.idxs, (t) => t >= gk.g) - meanYOver(gk.idxs, (t) => t < gk.g))
            - (meanYOver(alwaysGrp.idxs, (t) => t >= gk.g) - meanYOver(alwaysGrp.idxs, (t) => t < gk.g));
          pairs.push({ type: "laterVsEarlierForbidden", treatedCohort: gk.g, controlCohort: "always", weight: w, beta });
        }
      }
      // 3. Timing pairs k < l (Earlier vs Later Clean + Later vs Already-Treated Forbidden)
      for (let i = 0; i < timingGroups.length; i++) {
        for (let j = i + 1; j < timingGroups.length; j++) {
          const gk = timingGroups[i], gl = timingGroups[j];
          const nk = shareOf(gk), nl = shareOf(gl);
          const Dk = dBarOf(gk), Dl = dBarOf(gl);
          if (Dk - Dl <= 1e-12) continue;
          // Earlier k vs Later l (clean: pre k vs mid [k, l))
          const wClean = (nk * nl * (Dk - Dl) * (1 - Dk)) / vD;
          const betaClean = (meanYOver(gk.idxs, (t) => t >= gk.g && t < gl.g) - meanYOver(gk.idxs, (t) => t < gk.g))
            - (meanYOver(gl.idxs, (t) => t >= gk.g && t < gl.g) - meanYOver(gl.idxs, (t) => t < gk.g));
          pairs.push({ type: "earlierVsLater", treatedCohort: gk.g, controlCohort: gl.g, weight: wClean, beta: betaClean });
          // Later l vs Already-Treated Earlier k (FORBIDDEN: mid [k, l) vs post l)
          const wForb = (nk * nl * (Dk - Dl) * Dl) / vD;
          const betaForb = (meanYOver(gl.idxs, (t) => t >= gl.g) - meanYOver(gl.idxs, (t) => t >= gk.g && t < gl.g))
            - (meanYOver(gk.idxs, (t) => t >= gl.g) - meanYOver(gk.idxs, (t) => t >= gk.g && t < gl.g));
          pairs.push({ type: "laterVsEarlierForbidden", treatedCohort: gl.g, controlCohort: gk.g, weight: wForb, beta: betaForb });
        }
      }

      const summarizeCat = (type) => {
        const sub = pairs.filter((p) => p.type === type);
        const w = sub.reduce((s, p) => s + p.weight, 0);
        const avgBeta = w > 1e-12 ? sub.reduce((s, p) => s + p.weight * p.beta, 0) / w : null;
        return { weight: Number(w.toFixed(6)), weightPct: Number((w * 100).toFixed(2)), avgBeta: avgBeta != null ? Number(avgBeta.toFixed(6)) : null, pairCount: sub.length };
      };
      const catNever = summarizeCat("treatedVsNever");
      const catEarly = summarizeCat("earlierVsLater");
      const catForb = summarizeCat("laterVsEarlierForbidden");
      const weightedSumCheck = pairs.reduce((s, p) => s + p.weight * p.beta, 0);
      const totalWeight = pairs.reduce((s, p) => s + p.weight, 0);
      const forbiddenWeightPct = catForb.weightPct;
      const balancedWindow = [subPeriods[0], subPeriods[Tbal - 1]];
      const fullHorizonWindow = [allPeriods[0], allPeriods[P - 1]];
      const windowSelectionNote = usedSubWindow
        ? `原始非平衡面板全期 [${fullHorizonWindow[0]}, ${fullHorizonWindow[1]}] 完整观测个体仅 ${fullEval.units.length} 个（不足平衡分解门槛），已自动选取极大连续平衡子窗口 [${balancedWindow[0]}, ${balancedWindow[1]}]（N=${Nbal} 个体 × T=${Tbal} 期 = ${NT} 观测，含 ${timingGroups.length} 个处理批次）执行 Goodman-Bacon 精确分解。`
        : `基于全期平衡核心 [${balancedWindow[0]}, ${balancedWindow[1]}]（N=${Nbal} 个体 × T=${Tbal} 期 = ${NT} 观测）执行 Goodman-Bacon 精确分解。`;
      return {
        estimator: "bacon",
        balancedWindow,
        balancedSubsetN: NT,
        balancedObs: NT,
        balancedUnits: Nbal,
        balancedPeriods: Tbal,
        periods: Tbal,
        usedSubWindow,
        fullHorizonWindow,
        fullHorizonBalancedUnits: fullEval.units.length,
        windowSelectionNote,
        droppedForBalance,
        twfeBeta,
        weightedSumCheck,
        totalWeightCheck: Number(totalWeight.toFixed(6)),
        categories: {
          treatedVsNever: catNever,
          earlierVsLater: catEarly,
          laterVsEarlierForbidden: catForb,
        },
        forbiddenWeightPct,
        pairs: pairs.map((p) => ({ ...p, weight: Number(p.weight.toFixed(6)), weightPct: Number((p.weight * 100).toFixed(2)) })),
        warning: forbiddenWeightPct > 5
          ? `TWFE 中「晚处理 vs 已处理（禁用对照）」权重高达 ${forbiddenWeightPct}%！若存在动态/异质性处理效应，TWFE 估计值可能严重偏误甚至变号，强烈建议采用 CS-DID (csdid) 或 Sun-Abraham (sunab) 作为主估计。`
          : `禁用对照权重较低（${forbiddenWeightPct}%），但仍建议与 CS-DID / Sun-Abraham 交叉验证动态处理效应异质性。`,
      };
    }

    fail("未知交错 DID 估计器：" + estimator + "（支持 csdid / sunab / bacon）。");
  }

  // 3.3 Oster (2019) OVB Bounds & Cinelli-Hazlett (2020) Robustness Value
  function osterBounds(dataset, {
    y,
    x,
    controls = [],
    idCol = "",
    timeCol = "",
    entityFE = false,
    timeFE = false,
    extraFE = [],
    seType = "hc1",
    clusterCol = "",
    winsorPct = 0,
    rMax = null,
    rMaxMultiplier = 1.3,
    delta = 1.0,
    betaNull = 0,
    feInBaseline = true,
  } = {}) {
    const ctrlList = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    if (!y || !x || !ctrlList.length) fail("Oster (2019) 遗漏变量界限检验需要 y、x 以及至少 1 个控制变量 controls。");
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol)
      ? clusterCol.map((s) => String(s || "").trim()).filter(Boolean)
      : (typeof clusterCol === "string" && clusterCol.trim() ? [clusterCol.trim()] : []);
    const numNames = [y, x, ...ctrlList];
    const extraCols = [];
    const addExtra = (col) => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map((spec) => spec.split("#").map((s) => addExtra(s.trim())));
    if ((seType === "cluster" || seType === "twoway" || clusterList.length) && clusterList.length) {
      idxMap.c1 = addExtra(clusterList[0]);
      if (clusterList.length >= 2) idxMap.c2 = addExtra(clusterList[1]);
    }
    const reqCols = [...numNames, ...extraCols];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("Oster 检验引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(dataset, numNames, extraCols, winsorPct);
    const n = mat.length;
    if (n < ctrlList.length + 5) fail("Oster 检验完整观测不足。");
    const Y = mat.map((r) => r[0]);
    const X = mat.map((r) => r[1]);
    const W = ctrlList.map((_, j) => mat.map((r) => r[2 + j]));
    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const pIdx of extraFeIdx) feGroups.push(pIdx.length === 1 ? extras.map((e) => e[pIdx[0]]) : extras.map((e) => pIdx.map((p) => e[p]).join("\x1f")));
    const c1 = idxMap.c1 !== undefined ? extras.map((e) => e[idxMap.c1]) : null;
    const c2 = idxMap.c2 !== undefined ? extras.map((e) => e[idxMap.c2]) : null;
    const effSe = c2 ? "twoway" : (seType || (c1 ? "cluster" : "hc1"));

    const shortFe = feInBaseline ? feGroups : [];
    const shortFit = fitLinearCore(Y, [X], [x], { feGroups: shortFe, seType: effSe, clusterGroups: c1, clusterGroups2: c2 });
    const fullFit = fitLinearCore(Y, [X, ...W], [x, ...ctrlList], { feGroups, seType: effSe, clusterGroups: c1, clusterGroups2: c2 });

    const bDot = shortFit.xTerm.coef;
    const rDot = feInBaseline && feGroups.length ? shortFit.withinR2 : shortFit.r2;
    const bTilde = fullFit.xTerm.coef;
    const rTilde = feInBaseline && feGroups.length ? fullFit.withinR2 : fullFit.r2;

    // Variance terms after baseline FE demeaning (or global mean)
    const demeanBase = (vec) => {
      if (feInBaseline && feGroups.length) return Array.from(demeanVector(vec, feGroups));
      const m = vec.reduce((s, v) => s + v, 0) / n;
      return vec.map((v) => v - m);
    };
    const yBase = demeanBase(Y), xBase = demeanBase(X);
    const sigY2 = dot(yBase, yBase) / n;
    const sigX2 = dot(xBase, xBase) / n;
    // Residual variance tauX of X after projecting out controls W (+ FE)
    const auxX = fitLinearCore(X, W, ctrlList, { feGroups, seType: "classical", protectedCount: 0 });
    const tauX = auxX.sse / n;

    // Cinelli & Hazlett (2020) Partial R2 & Robustness Value (always defined!)
    const tVal = fullFit.xTerm.t;
    const df = fullFit.df;
    const partialR2 = (tVal * tVal) / (tVal * tVal + df);
    const fD = Math.sqrt(partialR2 / Math.max(1e-15, 1 - partialR2));
    const rvQ1 = 0.5 * (Math.sqrt(fD ** 4 + 4 * fD ** 2) - fD ** 2);
    const tCrit = critical95(df);
    const fDa = Math.max(0, fD - tCrit / Math.sqrt(df));
    const rvQ1Alpha05 = 0.5 * (Math.sqrt(fDa ** 4 + 4 * fDa ** 2) - fDa ** 2);

    const solveOsterForRmax = (rm, delTarget = 1.0, b0 = 0) => {
      const dR = rTilde - rDot;
      const dMax = Math.max(0, rm - rTilde);
      const dB = bDot - bTilde;
      if (dR <= 1e-8) return { rMax: rm, undefinedReason: "controls_no_r2_gain" };
      if (dMax <= 1e-12) {
        return { rMax: rm, deltaExact: Infinity, deltaApprox: Infinity, betaStarExact: bTilde, betaStarApprox: bTilde, excludesZero: bTilde !== 0 };
      }
      const nu0 = bTilde - b0;
      const numD = nu0 * dR * sigY2 * tauX + nu0 * sigX2 * tauX * dB * dB + 2 * nu0 * nu0 * tauX * dB * sigX2 + nu0 ** 3 * (tauX * sigX2 - tauX * tauX);
      const denD = dMax * sigY2 * dB * sigX2 + nu0 * dMax * sigY2 * (sigX2 - tauX) + nu0 * nu0 * tauX * dB * sigX2 + nu0 ** 3 * (tauX * sigX2 - tauX * tauX);
      const deltaExact = Math.abs(denD) > 1e-18 ? numD / denD : (numD >= 0 ? Infinity : -Infinity);
      const deltaApprox = Math.abs(dB * dMax) > 1e-18 ? (nu0 * dR) / (dB * dMax) : (nu0 >= 0 ? Infinity : -Infinity);
      const nuApprox = delTarget * dB * (dMax / dR);
      const betaStarApprox = bTilde - nuApprox;

      // Exact cubic for nu = bTilde - betaStar: c3*nu^3 + c2*nu^2 + c1*nu + c0 = 0
      const c3 = (1 - delTarget) * (tauX * sigX2 - tauX * tauX);
      const c2 = (2 - delTarget) * tauX * dB * sigX2;
      const c1 = dR * sigY2 * tauX + sigX2 * tauX * dB * dB - delTarget * dMax * sigY2 * (sigX2 - tauX);
      const c0 = -delTarget * dMax * sigY2 * dB * sigX2;
      const roots = [];
      if (Math.abs(c3) < 1e-15) {
        if (Math.abs(c2) < 1e-15) {
          if (Math.abs(c1) > 1e-18) roots.push(-c0 / c1);
        } else {
          const disc = c1 * c1 - 4 * c2 * c0;
          if (disc >= 0) {
            const sd = Math.sqrt(disc);
            roots.push((-c1 + sd) / (2 * c2), (-c1 - sd) / (2 * c2));
          }
        }
      } else {
        // Depressed cubic t^3 + p*t + q = 0 where nu = t - c2/(3*c3)
        const a2 = c2 / c3, a1 = c1 / c3, a0 = c0 / c3;
        const pC = a1 - (a2 * a2) / 3;
        const qC = (2 * a2 ** 3) / 27 - (a2 * a1) / 3 + a0;
        const disc = (qC * qC) / 4 + (pC ** 3) / 27;
        const shift = -a2 / 3;
        if (disc > 1e-15) {
          const sd = Math.sqrt(disc);
          roots.push(Math.cbrt(-qC / 2 + sd) + Math.cbrt(-qC / 2 - sd) + shift);
        } else {
          const rMag = Math.sqrt(Math.max(0, -(pC ** 3) / 27));
          const phi = Math.acos(Math.max(-1, Math.min(1, rMag > 0 ? -qC / (2 * rMag) : 0)));
          const m2 = 2 * Math.cbrt(rMag);
          for (let k = 0; k < 3; k++) roots.push(m2 * Math.cos((phi + 2 * Math.PI * k) / 3) + shift);
        }
      }
      // Pick root closest to nuApprox (matching Stata psacalc) & polish with Newton
      let bestNu = nuApprox;
      if (roots.length) {
        bestNu = roots.reduce((best, r) => (Math.abs(r - nuApprox) < Math.abs(best - nuApprox) ? r : best), roots[0]);
        for (let it = 0; it < 15; it++) {
          const fv = ((c3 * bestNu + c2) * bestNu + c1) * bestNu + c0;
          const dfv = (3 * c3 * bestNu + 2 * c2) * bestNu + c1;
          if (Math.abs(dfv) < 1e-18) break;
          const step = fv / dfv;
          bestNu -= step;
          if (Math.abs(step) < 1e-12) break;
        }
      }
      const betaStarExact = bTilde - bestNu;
      const lo = Math.min(bTilde, betaStarExact), hi = Math.max(bTilde, betaStarExact);
      const excludesZero = lo > 0 || hi < 0;
      return { rMax: rm, deltaExact, deltaApprox, betaStarExact, betaStarApprox, identifiedSet: [lo, hi], excludesZero };
    };

    const rmMain = rMax != null && Number.isFinite(Number(rMax))
      ? Math.min(1, Math.max(rTilde, Number(rMax)))
      : Math.min(1, rMaxMultiplier * rTilde);
    const mainRes = solveOsterForRmax(rmMain, Number(delta) || 1.0, Number(betaNull) || 0);
    const gridRmax = [...new Set([Math.min(1, 1.3 * rTilde), Math.min(1, 1.5 * rTilde), 1.0].map((v) => Number(v.toFixed(4))))].sort((a, b) => a - b);
    const sensitivityGrid = gridRmax.map((rm) => solveOsterForRmax(rm, Number(delta) || 1.0, Number(betaNull) || 0));

    return {
      n,
      short: { beta: bDot, r2: rDot },
      controlled: { beta: bTilde, se: fullFit.xTerm.se, t: tVal, p: fullFit.xTerm.p, stars: fullFit.xTerm.stars, r2: rTilde },
      rMax: rmMain,
      ...(mainRes.undefinedReason ? { osterUndefinedReason: mainRes.undefinedReason } : {
        delta: {
          exact: mainRes.deltaExact,
          approx: mainRes.deltaApprox,
          passesThreshold1: Math.abs(mainRes.deltaExact) >= 1 || mainRes.deltaExact < 0,
          interpretation: mainRes.deltaExact < 0
            ? "加入控制变量使估计系数远离零（δ < 0），不可观测选择须反向作用才可能消除效应。"
            : Math.abs(mainRes.deltaExact) >= 1
              ? `|δ| = ${Math.abs(mainRes.deltaExact).toFixed(3)} ≥ 1，不可观测选择须强于可观测选择方能将效应推向零，稳健性较强。`
              : `|δ| = ${Math.abs(mainRes.deltaExact).toFixed(3)} < 1，对遗漏变量偏误较敏感，需谨慎解释。`,
        },
        betaStar: {
          exact: mainRes.betaStarExact,
          approx: mainRes.betaStarApprox,
          identifiedSet: mainRes.identifiedSet,
          excludesZero: mainRes.excludesZero,
        },
      }),
      sensitivityGrid,
      cinelliHazlett: { partialR2, rvQ1, rvQ1Alpha05 },
    };
  }

  // 3.4A Propensity Score Matching (IRLS Logit + Austin Caliper + Balance Table + Weighted ATT)
  function psmMatch(dataset, {
    y,
    treatment,
    covariates = [],
    controls = [],
    idCol = "",
    timeCol = "",
    entityFE = false,
    timeFE = false,
    extraFE = [],
    clusterCol = "",
    seType = "hc1",
    k = 1,
    caliper = null,
    withReplacement = true,
    commonSupport = true,
    exactBy = "",
    method = "ps",
  } = {}) {
    const covs = Array.isArray(covariates) && covariates.length ? covariates.map((s) => String(s || "").trim()).filter(Boolean) : (Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : []);
    const outCtrls = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    if (!y || !treatment || !covs.length) fail("PSM 倾向得分匹配需要 y、0/1 处理列 treatment 和至少 1 个协变量 covariates。");
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol) ? clusterCol.map((s) => String(s || "").trim()).filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const numCols = [...new Set([y, treatment, ...covs, ...outCtrls])];
    const extraCols = [];
    const addExtra = (col) => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map((spec) => spec.split("#").map((s) => addExtra(s.trim())));
    if (clusterList.length) { idxMap.c1 = addExtra(clusterList[0]); if (clusterList.length >= 2) idxMap.c2 = addExtra(clusterList[1]); }
    const exactParts = exactBy ? String(exactBy).split("#").map((s) => addExtra(s.trim())) : [];
    if ([...numCols, ...extraCols].some((c) => !dataset?.columns?.includes(c))) fail("PSM 引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(dataset, numCols, extraCols, 0);
    const n = mat.length;
    const colPos = new Map(numCols.map((c, i) => [c, i]));
    const Y = mat.map((r) => r[colPos.get(y)]);
    const D = mat.map((r) => r[colPos.get(treatment)]);
    if (D.some((v) => v !== 0 && v !== 1)) fail("PSM 的 treatment 字段须为 0/1 二元变量。");
    const treatedIdxs = [], ctrlIdxs = [];
    D.forEach((v, i) => (v === 1 ? treatedIdxs.push(i) : ctrlIdxs.push(i)));
    if (treatedIdxs.length < 3 || ctrlIdxs.length < 3) fail("PSM 处理组或对照组样本量不足。");

    const Xcov = mat.map((r) => covs.map((c) => r[colPos.get(c)]));
    const logit = fitLogitIRLS(Xcov, D, 1e-6);
    const pScores = Array.from(logit.probs);
    const lScores = Array.from(logit.logits);

    // First-stage Propensity Score ROC-AUC (Mann-Whitney) & Common-Support Overlap bounds
    let psRocAuc = null;
    {
      const pairs = pScores.map((s, i) => ({ s, y: D[i] })).sort((a, b) => a.s - b.s);
      let nPos = 0, nNeg = 0, rankSumPos = 0;
      for (let i = 0; i < n; ) {
        let j = i;
        while (j + 1 < n && Math.abs(pairs[j + 1].s - pairs[i].s) <= 1e-15) j++;
        const avgRank = (i + j) / 2 + 1;
        for (let r = i; r <= j; r++) {
          if (pairs[r].y === 1) { nPos++; rankSumPos += avgRank; } else nNeg++;
        }
        i = j + 1;
      }
      if (nPos > 0 && nNeg > 0) psRocAuc = Number(((rankSumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg)).toFixed(4));
    }
    let minT = Infinity, maxT = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const i of treatedIdxs) { if (pScores[i] < minT) minT = pScores[i]; if (pScores[i] > maxT) maxT = pScores[i]; }
    for (const i of ctrlIdxs) { if (pScores[i] < minC) minC = pScores[i]; if (pScores[i] > maxC) maxC = pScores[i]; }
    const commonMin = Math.max(minT, minC), commonMax = Math.min(maxT, maxC);
    const offSupportTreated = treatedIdxs.filter((i) => pScores[i] < minC || pScores[i] > maxC).length;
    const offSupportControl = ctrlIdxs.filter((i) => pScores[i] < minT || pScores[i] > maxT).length;
    const psOverlap = {
      treatedMin: Number(minT.toFixed(5)), treatedMax: Number(maxT.toFixed(5)),
      controlMin: Number(minC.toFixed(5)), controlMax: Number(maxC.toFixed(5)),
      commonMin: Number(commonMin.toFixed(5)), commonMax: Number(commonMax.toFixed(5)),
      offSupportTreated, offSupportControl,
      positivityWarning: psRocAuc != null && psRocAuc > 0.95
        ? `警告：倾向得分 AUC=${psRocAuc} > 0.95，存在严重 Positivity / 共同支撑域重叠不足风险（处理组与对照组近乎完全可分），匹配权重方差可能极度膨胀！`
        : null,
    };

    const useMahal = /^mahal/i.test(String(method || "ps"));
    let invCovX = null;
    if (useMahal) {
      const pCov = covs.length;
      const mX = Array(pCov).fill(0);
      for (let i = 0; i < n; i++) for (let j = 0; j < pCov; j++) mX[j] += Xcov[i][j] / n;
      const covMat = Array.from({ length: pCov }, () => Array(pCov).fill(0));
      for (let i = 0; i < n; i++) {
        for (let a = 0; a < pCov; a++) for (let b = a; b < pCov; b++) covMat[a][b] += (Xcov[i][a] - mX[a]) * (Xcov[i][b] - mX[b]);
      }
      for (let a = 0; a < pCov; a++) {
        for (let b = a; b < pCov; b++) { covMat[a][b] /= Math.max(1, n - 1); covMat[b][a] = covMat[a][b]; }
        covMat[a][a] += 1e-8;
      }
      try { invCovX = invert(covMat); } catch { invCovX = null; }
    }
    const mahalDist = (i, j) => {
      if (!invCovX) return Math.abs(lScores[i] - lScores[j]);
      const pCov = covs.length;
      let d2 = 0;
      for (let a = 0; a < pCov; a++) {
        const da = Xcov[i][a] - Xcov[j][a];
        for (let b = 0; b < pCov; b++) d2 += da * invCovX[a][b] * (Xcov[i][b] - Xcov[j][b]);
      }
      return Math.sqrt(Math.max(0, d2));
    };

    // Austin (2011) caliper: 0.2 * SD(logit(e)) unless user provides probability caliper
    const meanL = lScores.reduce((s, v) => s + v, 0) / n;
    const sdL = Math.sqrt(lScores.reduce((s, v) => s + (v - meanL) ** 2, 0) / Math.max(1, n - 1));
    const useProbCaliper = caliper != null && Number.isFinite(Number(caliper)) && Number(caliper) > 0;
    const effCaliper = useProbCaliper ? Number(caliper) : (useMahal ? Infinity : 0.2 * sdL);
    const kNN = Math.max(1, Math.min(10, Math.trunc(Number(k) || 1)));

    const exactKey = (i) => (exactParts.length ? exactParts.map((p) => extras[i][p]).join("\x1f") : "");
    const ctrlByKey = new Map();
    const treatByKey = new Map();
    for (const j of ctrlIdxs) {
      const ek = exactKey(j);
      if (!ctrlByKey.has(ek)) ctrlByKey.set(ek, []);
      ctrlByKey.get(ek).push(j);
    }
    for (const i of treatedIdxs) {
      const ek = exactKey(i);
      if (!treatByKey.has(ek)) treatByKey.set(ek, []);
      treatByKey.get(ek).push(i);
    }

    const usedCtrl = new Set();
    const matchWeights = new Float64Array(n);
    let nMatchedTreated = 0, unmatchedTreated = 0;

    for (const i of treatedIdxs) {
      if (!useMahal && commonSupport && (pScores[i] < minC || pScores[i] > maxC)) { unmatchedTreated++; continue; }
      const pool = (ctrlByKey.get(exactKey(i)) || []).filter((j) => withReplacement || !usedCtrl.has(j));
      const cands = [];
      for (const j of pool) {
        const dist = useMahal ? mahalDist(i, j) : (useProbCaliper ? Math.abs(pScores[i] - pScores[j]) : Math.abs(lScores[i] - lScores[j]));
        if (dist <= effCaliper) cands.push({ j, dist });
      }
      if (!cands.length) { unmatchedTreated++; continue; }
      cands.sort((a, b) => a.dist - b.dist);
      const picked = cands.slice(0, kNN);
      matchWeights[i] = 1;
      nMatchedTreated++;
      const wEach = 1 / picked.length;
      for (const { j } of picked) {
        matchWeights[j] += wEach;
        if (!withReplacement) usedCtrl.add(j);
      }
    }
    if (nMatchedTreated < 3) fail("在当前卡尺与共同支撑域下成功匹配的处理组个体不足 3 个，请适当放宽 caliper。");

    // Pre vs Post Balance Diagnostics (SMD & Variance Ratio & Rubin B/R)
    const wStats = (idxs, getVal, getW) => {
      let sw = 0, sw2 = 0, mean = 0;
      for (const i of idxs) { const w = getW(i); if (w <= 0) continue; sw += w; sw2 += w * w; mean += w * getVal(i); }
      mean = sw > 0 ? mean / sw : 0;
      let vSum = 0;
      for (const i of idxs) { const w = getW(i); if (w <= 0) continue; vSum += w * (getVal(i) - mean) ** 2; }
      const denom = sw - sw2 / Math.max(1e-12, sw);
      const vr = denom > 1e-12 ? vSum / denom : 0;
      return { mean, variance: vr };
    };
    const matchedTIdxs = treatedIdxs.filter((i) => matchWeights[i] > 0);
    const matchedCIdxs = ctrlIdxs.filter((i) => matchWeights[i] > 0);

    const balance = covs.map((c, j) => {
      const preT = wStats(treatedIdxs, (i) => Xcov[i][j], () => 1);
      const preC = wStats(ctrlIdxs, (i) => Xcov[i][j], () => 1);
      const postT = wStats(matchedTIdxs, (i) => Xcov[i][j], (i) => matchWeights[i]);
      const postC = wStats(matchedCIdxs, (i) => Xcov[i][j], (i) => matchWeights[i]);
      const preSd = Math.sqrt(Math.max(1e-18, (preT.variance + preC.variance) / 2));
      const postSd = Math.sqrt(Math.max(1e-18, (postT.variance + postC.variance) / 2));
      const preSmdPct = ((preT.mean - preC.mean) / preSd) * 100;
      const postSmdPct = ((postT.mean - postC.mean) / postSd) * 100;
      const biasReductionPct = Math.abs(preSmdPct) > 1e-9 ? (1 - Math.abs(postSmdPct) / Math.abs(preSmdPct)) * 100 : 0;
      return {
        field: c,
        preSmdPct: Number(preSmdPct.toFixed(2)),
        postSmdPct: Number(postSmdPct.toFixed(2)),
        biasReductionPct: Number(biasReductionPct.toFixed(2)),
        preVr: preC.variance > 1e-12 ? Number((preT.variance / preC.variance).toFixed(3)) : null,
        postVr: postC.variance > 1e-12 ? Number((postT.variance / postC.variance).toFixed(3)) : null,
        balanced10Pct: Math.abs(postSmdPct) < 10,
      };
    });

    const postLT = wStats(matchedTIdxs, (i) => lScores[i], (i) => matchWeights[i]);
    const postLC = wStats(matchedCIdxs, (i) => lScores[i], (i) => matchWeights[i]);
    const rubinB = Number(((Math.abs(postLT.mean - postLC.mean) / Math.sqrt(Math.max(1e-18, (postLT.variance + postLC.variance) / 2))) * 100).toFixed(2));
    const rubinR = postLC.variance > 1e-12 ? Number((postLT.variance / postLC.variance).toFixed(3)) : null;

    // Post-match weighted regression
    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const pIdx of extraFeIdx) feGroups.push(pIdx.length === 1 ? extras.map((e) => e[pIdx[0]]) : extras.map((e) => pIdx.map((p) => e[p]).join("\x1f")));
    const c1 = idxMap.c1 !== undefined ? extras.map((e) => e[idxMap.c1]) : null;
    const c2 = idxMap.c2 !== undefined ? extras.map((e) => e[idxMap.c2]) : null;
    const effSe = c2 ? "twoway" : (seType || (c1 ? "cluster" : "hc1"));
    const xColsOut = [D, ...outCtrls.map((c) => mat.map((r) => r[colPos.get(c)]))];
    const fitOut = fitLinearCore(Y, xColsOut, [treatment, ...outCtrls], {
      feGroups, seType: effSe, clusterGroups: c1, clusterGroups2: c2, weights: Array.from(matchWeights),
    });

    // Compute ATE (matching both treated->control and control->treated)
    let ate = null;
    try {
      const ateWeights = Float64Array.from(matchWeights);
      let nMatchedCtrlForAte = 0;
      for (const j of ctrlIdxs) {
        if (!useMahal && commonSupport && (pScores[j] < minT || pScores[j] > maxT)) continue;
        const pool = treatByKey.get(exactKey(j)) || [];
        const cands = [];
        for (const i of pool) {
          const dist = useMahal ? mahalDist(j, i) : (useProbCaliper ? Math.abs(pScores[j] - pScores[i]) : Math.abs(lScores[j] - lScores[i]));
          if (dist <= effCaliper) cands.push({ i, dist });
        }
        if (!cands.length) continue;
        cands.sort((a, b) => a.dist - b.dist);
        const picked = cands.slice(0, kNN);
        ateWeights[j] += 1;
        nMatchedCtrlForAte++;
        const wEach = 1 / picked.length;
        for (const { i } of picked) ateWeights[i] += wEach;
      }
      if (nMatchedCtrlForAte >= 3) {
        const fitAte = fitLinearCore(Y, xColsOut, [treatment, ...outCtrls], {
          feGroups, seType: effSe, clusterGroups: c1, clusterGroups2: c2, weights: Array.from(ateWeights),
        });
        ate = { coef: fitAte.xTerm.coef, se: fitAte.xTerm.se, t: fitAte.xTerm.t, p: fitAte.xTerm.p, stars: fitAte.xTerm.stars, ci95: [fitAte.xTerm.lo, fitAte.xTerm.hi], n: fitAte.n };
      }
    } catch {}

    return {
      method: useMahal ? "mahalanobis" : "ps",
      nTotal: n,
      nTreated: treatedIdxs.length,
      nMatchedTreated,
      nMatchedControl: matchedCIdxs.length,
      unmatchedTreated,
      matchRatePct: Number(((nMatchedTreated / treatedIdxs.length) * 100).toFixed(2)),
      logitPseudoR2: Number(logit.pseudoR2.toFixed(4)),
      psRocAuc,
      psOverlap,
      caliperUsed: Number.isFinite(effCaliper) ? Number(effCaliper.toFixed(5)) : null,
      caliperScale: useMahal ? "mahalanobis" : (useProbCaliper ? "probability" : "logit_0.2sd"),
      k: kNN,
      withReplacement,
      balance,
      allBalanced10Pct: balance.every((b) => b.balanced10Pct),
      rubinB,
      rubinR,
      att: { coef: fitOut.xTerm.coef, se: fitOut.xTerm.se, t: fitOut.xTerm.t, p: fitOut.xTerm.p, stars: fitOut.xTerm.stars, ci95: [fitOut.xTerm.lo, fitOut.xTerm.hi], n: fitOut.n, r2: fitOut.r2 },
      ...(ate ? { ate } : {}),
    };
  }

  // 3.4B Hainmueller (2012) Entropy Balancing (Dual Convex Damped Newton-Raphson)
  function entropyBalance(dataset, {
    y,
    treatment,
    covariates = [],
    moments = 1,
    controls = [],
    idCol = "",
    timeCol = "",
    entityFE = false,
    timeFE = false,
    extraFE = [],
    clusterCol = "",
    seType = "hc1",
    tol = 1e-7,
    maxIter = 200,
  } = {}) {
    const covs = Array.isArray(covariates) && covariates.length ? covariates.map((s) => String(s || "").trim()).filter(Boolean) : (Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : []);
    const outCtrls = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    if (!y || !treatment || !covs.length) fail("熵平衡 (Entropy Balancing) 需要 y、0/1 处理列 treatment 和协变量 covariates。");
    const mom = Number(moments) >= 2 ? 2 : 1;
    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol) ? clusterCol.map((s) => String(s || "").trim()).filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const numCols = [...new Set([y, treatment, ...covs, ...outCtrls])];
    const extraCols = [];
    const addExtra = (col) => { const i = extraCols.indexOf(col); if (i >= 0) return i; extraCols.push(col); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExtra(idCol);
    if (timeFE && timeCol) idxMap.time = addExtra(timeCol);
    const extraFeIdx = extraFeSpecs.map((spec) => spec.split("#").map((s) => addExtra(s.trim())));
    if (clusterList.length) { idxMap.c1 = addExtra(clusterList[0]); if (clusterList.length >= 2) idxMap.c2 = addExtra(clusterList[1]); }
    if ([...numCols, ...extraCols].some((c) => !dataset?.columns?.includes(c))) fail("熵平衡引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(dataset, numCols, extraCols, 0);
    const n = mat.length;
    const colPos = new Map(numCols.map((c, i) => [c, i]));
    const Y = mat.map((r) => r[colPos.get(y)]);
    const D = mat.map((r) => r[colPos.get(treatment)]);
    if (D.some((v) => v !== 0 && v !== 1)) fail("熵平衡的 treatment 字段须为 0/1 二元变量。");
    const tIdxs = [], cIdxs = [];
    D.forEach((v, i) => (v === 1 ? tIdxs.push(i) : cIdxs.push(i)));
    const N1 = tIdxs.length, N0 = cIdxs.length;
    if (N1 < 3 || N0 < 5) fail("熵平衡处理组或对照组观测数不足。");

    // Standardize covariates & build moment matrix C (N0 x M) and target mT (M)
    const momMeta = [];
    const Ccols = [];
    const mT = [];
    const nonOverlap = [];

    for (const field of covs) {
      const pIdx = colPos.get(field);
      const allV = mat.map((r) => r[pIdx]);
      const muAll = allV.reduce((s, v) => s + v, 0) / n;
      const sdAll = Math.sqrt(allV.reduce((s, v) => s + (v - muAll) ** 2, 0) / Math.max(1, n));
      if (sdAll < 1e-12) continue;
      const stdV = allV.map((v) => (v - muAll) / sdAll);
      const tMean = tIdxs.reduce((s, i) => s + stdV[i], 0) / N1;
      const cVals = cIdxs.map((i) => stdV[i]);
      const cMin = Math.min(...cVals), cMax = Math.max(...cVals);
      if (tMean < cMin - 1e-9 || tMean > cMax + 1e-9) nonOverlap.push(field);
      Ccols.push(cVals);
      mT.push(tMean);
      momMeta.push({ field, moment: 1, muAll, sdAll, rawT: tIdxs.reduce((s, i) => s + allV[i], 0) / N1, rawCPre: cIdxs.reduce((s, i) => s + allV[i], 0) / N0 });
      const isBinary = allV.every((v) => v === 0 || v === 1);
      if (mom >= 2 && !isBinary) {
        const tVar = tIdxs.reduce((s, i) => s + (stdV[i] - tMean) ** 2, 0) / N1;
        const cSq = cIdxs.map((i) => (stdV[i] - tMean) ** 2);
        Ccols.push(cSq);
        mT.push(tVar);
        momMeta.push({ field, moment: 2, muAll, sdAll, tMeanStd: tMean, rawT: tVar * sdAll * sdAll, rawCPre: cIdxs.reduce((s, i) => s + (allV[i] - tIdxs.reduce((a, k) => a + allV[k], 0) / N1) ** 2, 0) / N0 });
      }
    }
    const M = mT.length;
    if (!M) fail("熵平衡协变量均无变异。");
    if (nonOverlap.length) {
      return {
        converged: false, iterations: 0, moments: mom, nTreated: N1, nControl: N0,
        nonOverlapCovariates: nonOverlap,
        warning: `处理组均值落在对照组支撑域之外（${nonOverlap.join("、")}），凸包无精确解，请检查极端值或剔除不重叠样本。`,
      };
    }

    // Dual optimization: min_Z L(Z) = ln( (1/N0) * sum exp(-Z'c_i) ) + Z' mT
    let Z = Array(M).fill(0);
    const evalDual = (zVec) => {
      const a = new Float64Array(N0);
      let maxA = -Infinity;
      for (let i = 0; i < N0; i++) {
        let s = 0;
        for (let m = 0; m < M; m++) s -= zVec[m] * Ccols[m][i];
        a[i] = s;
        if (s > maxA) maxA = s;
      }
      const w = new Float64Array(N0);
      let sumEx = 0;
      for (let i = 0; i < N0; i++) { const ex = Math.exp(a[i] - maxA); w[i] = ex; sumEx += ex; }
      for (let i = 0; i < N0; i++) w[i] /= sumEx;
      const loss = maxA + Math.log(sumEx / N0) + dot(zVec, mT);
      const meanC = Array(M).fill(0);
      for (let m = 0; m < M; m++) {
        let s = 0;
        for (let i = 0; i < N0; i++) s += w[i] * Ccols[m][i];
        meanC[m] = s;
      }
      const grad = mT.map((t, m) => t - meanC[m]);
      return { loss, w, meanC, grad, maxErr: Math.max(...grad.map(Math.abs)) };
    };

    let state = evalDual(Z), converged = false, iter = 0;
    for (; iter < maxIter; iter++) {
      if (state.maxErr < tol) { converged = true; break; }
      const H = Array.from({ length: M }, () => Array(M).fill(0));
      for (let i = 0; i < N0; i++) {
        const wi = state.w[i];
        for (let a = 0; a < M; a++) {
          const da = Ccols[a][i] - state.meanC[a];
          for (let b = a; b < M; b++) H[a][b] += wi * da * (Ccols[b][i] - state.meanC[b]);
        }
      }
      for (let a = 0; a < M; a++) { H[a][a] += 1e-8; for (let b = 0; b < a; b++) H[a][b] = H[b][a]; }
      let step;
      try {
        const invH = invert(H);
        step = invH.map((row) => -dot(row, state.grad));
      } catch { break; }
      const gDotS = dot(state.grad, step);
      let alpha = 1, accepted = false;
      for (let ls = 0; ls < 25; ls++) {
        const zCand = Z.map((v, m) => v + alpha * step[m]);
        const nextSt = evalDual(zCand);
        if (Number.isFinite(nextSt.loss) && nextSt.loss <= state.loss + 1e-4 * alpha * gDotS) {
          Z = zCand; state = nextSt; accepted = true; break;
        }
        alpha *= 0.5;
      }
      if (!accepted) break;
    }
    if (state.maxErr < tol) converged = true;

    // Scale weights: treated = 1, controls sum to N1
    const fullW = new Float64Array(n);
    for (const i of tIdxs) fullW[i] = 1;
    let sumW0 = 0, sumW0Sq = 0, maxW0 = 0;
    for (let k = 0; k < N0; k++) {
      const wk = state.w[k] * N1;
      fullW[cIdxs[k]] = wk;
      sumW0 += wk;
      sumW0Sq += wk * wk;
      if (wk > maxW0) maxW0 = wk;
    }
    const controlEffN = sumW0Sq > 0 ? (sumW0 * sumW0) / sumW0Sq : 0;
    const maxControlWeightRatio = N0 > 0 ? maxW0 / (N1 / N0) : 0;

    const balance = momMeta.map((mm, idx) => {
      const pIdx = colPos.get(mm.field);
      let postC = 0;
      if (mm.moment === 1) {
        for (let k = 0; k < N0; k++) postC += state.w[k] * mat[cIdxs[k]][pIdx];
      } else {
        const tRawMean = tIdxs.reduce((s, i) => s + mat[i][pIdx], 0) / N1;
        for (let k = 0; k < N0; k++) postC += state.w[k] * (mat[cIdxs[k]][pIdx] - tRawMean) ** 2;
      }
      const scaleDen = mm.moment === 1 ? mm.sdAll : mm.sdAll * mm.sdAll;
      const smdPrePct = scaleDen > 1e-12 ? ((mm.rawT - mm.rawCPre) / scaleDen) * 100 : 0;
      const smdPostPct = scaleDen > 1e-12 ? ((mm.rawT - postC) / scaleDen) * 100 : 0;
      return {
        field: mm.field, moment: mm.moment,
        treatedTarget: Number(mm.rawT.toFixed(5)),
        controlPre: Number(mm.rawCPre.toFixed(5)),
        controlPost: Number(postC.toFixed(5)),
        smdPrePct: Number(smdPrePct.toFixed(2)),
        smdPostPct: Number(smdPostPct.toFixed(4)),
      };
    });

    const feGroups = [];
    if (idxMap.id !== undefined) feGroups.push(extras.map((e) => e[idxMap.id]));
    if (idxMap.time !== undefined) feGroups.push(extras.map((e) => e[idxMap.time]));
    for (const pIdx of extraFeIdx) feGroups.push(pIdx.length === 1 ? extras.map((e) => e[pIdx[0]]) : extras.map((e) => pIdx.map((p) => e[p]).join("\x1f")));
    const c1 = idxMap.c1 !== undefined ? extras.map((e) => e[idxMap.c1]) : null;
    const c2 = idxMap.c2 !== undefined ? extras.map((e) => e[idxMap.c2]) : null;
    const effSe = c2 ? "twoway" : (seType || (c1 ? "cluster" : "hc1"));
    const xColsOut = [D, ...outCtrls.map((c) => mat.map((r) => r[colPos.get(c)]))];
    const fitOut = fitLinearCore(Y, xColsOut, [treatment, ...outCtrls], {
      feGroups, seType: effSe, clusterGroups: c1, clusterGroups2: c2, weights: Array.from(fullW),
    });

    return {
      converged,
      iterations: iter,
      maxMomentError: state.maxErr,
      moments: mom,
      nTreated: N1,
      nControl: N0,
      controlEffN: Number(controlEffN.toFixed(2)),
      maxControlWeightRatio: Number(maxControlWeightRatio.toFixed(3)),
      balance,
      weightedEstimate: { coef: fitOut.xTerm.coef, se: fitOut.xTerm.se, t: fitOut.xTerm.t, p: fitOut.xTerm.p, stars: fitOut.xTerm.stars, ci95: [fitOut.xTerm.lo, fitOut.xTerm.hi], n: fitOut.n, r2: fitOut.r2 },
    };
  }

  // 3.5 Fama-MacBeth (1973) Cross-Sectional Regression + Newey-West HAC + Shanken (1992) EIV
  function famaMacBeth(dataset, {
    y,
    idCol = "",
    timeCol,
    x = [],
    mode = "characteristics",
    hacLags = null,
    shanken = true,
    minObsPerPeriod = 10,
    minPeriodsPerAsset = 24,
    rollingWindow = null,
    winsorPct = 0,
  } = {}) {
    const xCols = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
    if (!y || !timeCol || !xCols.length) fail("Fama-MacBeth 回归需要 y、期间列 timeCol 与解释变量/因子列表 x。");
    const isTwoPass = /^(?:twopass|two_pass|2pass|factor|factors)$/i.test(String(mode || "characteristics"));
    if (isTwoPass && !idCol) fail("二阶段 Fama-MacBeth (twoPass) 需要指定资产/组合个体列 idCol。");
    const reqCols = [...new Set([y, timeCol, ...(idCol ? [idCol] : []), ...xCols])];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("Fama-MacBeth 引用的字段不存在。");

    const K = xCols.length;
    const minN = Math.max(K + 3, Math.trunc(Number(minObsPerPeriod) || 10));
    const minT = Math.max(K + 5, Math.trunc(Number(minPeriodsPerAsset) || 24));
    const numCols = [y, ...xCols];
    const extCols = idCol ? [timeCol, idCol] : [timeCol];
    const { mat, extras } = extractCompleteRows(dataset, numCols, extCols, winsorPct);
    const nRows = mat.length;
    if (nRows < minN * 2) fail("Fama-MacBeth 完整观测样本不足。");

    const sortKeys = (arr) => arr.slice().sort(compareTimeKey);

    const lambdas = [];
    const r2List = [];
    const adjR2List = [];
    const obsCounts = [];
    let sigmaF = null, betaMatB = null, residEByTime = null;

    if (!isTwoPass) {
      // Mode 1: Characteristics FM (1-stage cross-sectional OLS each period)
      const byTime = new Map();
      for (let i = 0; i < nRows; i++) {
        const tKey = extras[i][0];
        if (!byTime.has(tKey)) byTime.set(tKey, []);
        byTime.get(tKey).push(mat[i]);
      }
      const periods = sortKeys([...byTime.keys()]);
      for (const tk of periods) {
        const rowsT = byTime.get(tk);
        if (rowsT.length < minN) continue;
        const Yt = rowsT.map((r) => r[0]);
        const Xt = xCols.map((_, j) => rowsT.map((r) => r[j + 1]));
        try {
          const f = fitLinearCore(Yt, Xt, xCols, { seType: "classical", protectedCount: K });
          lambdas.push(f.terms.map((tm) => tm.coef));
          r2List.push(f.r2);
          adjR2List.push(f.adjustedR2);
          obsCounts.push(f.n);
        } catch {}
      }
    } else {
      // Mode 2: Two-Pass FM (Pass 1 time-series betas per asset -> Pass 2 cross-sectional OLS per period)
      const byAsset = new Map();
      const factorsByTime = new Map();
      for (let i = 0; i < nRows; i++) {
        const tk = extras[i][0], id = extras[i][1];
        if (!byAsset.has(id)) byAsset.set(id, []);
        byAsset.get(id).push({ tk, y: mat[i][0], f: mat[i].slice(1) });
        if (!factorsByTime.has(tk)) factorsByTime.set(tk, mat[i].slice(1));
      }
      const rollWin = rollingWindow != null && Number(rollingWindow) >= K + 6 ? Math.trunc(Number(rollingWindow)) : 0;
      const assetBetas = new Map();
      const assetResids = new Map();
      const rollingBetaMap = rollWin ? new Map() : null; // key: `${id}\x1f${tk}` -> betas
      for (const [id, rawObs] of byAsset.entries()) {
        const obs = rawObs.slice().sort((a, b) => compareTimeKey(a.tk, b.tk));
        if (rollWin) {
          for (let idx = rollWin; idx < obs.length; idx++) {
            const win = obs.slice(idx - rollWin, idx);
            const Ya = win.map((o) => o.y);
            const Fa = xCols.map((_, j) => win.map((o) => o.f[j]));
            try {
              const fit1 = fitLinearCore(Ya, Fa, xCols, { seType: "classical", protectedCount: K });
              rollingBetaMap.set(`${id}\x1f${obs[idx].tk}`, fit1.terms.slice(1).map((tm) => tm.coef));
              assetBetas.set(id, fit1.terms.slice(1).map((tm) => tm.coef));
            } catch {}
          }
          continue;
        }
        if (obs.length < minT) continue;
        const Ya = obs.map((o) => o.y);
        const Fa = xCols.map((_, j) => obs.map((o) => o.f[j]));
        try {
          const fit1 = fitLinearCore(Ya, Fa, xCols, { seType: "classical", protectedCount: K });
          assetBetas.set(id, fit1.terms.slice(1).map((tm) => tm.coef));
          const rm = new Map();
          obs.forEach((o, idx) => rm.set(o.tk, fit1.residuals[idx]));
          assetResids.set(id, rm);
        } catch {}
      }
      if (assetBetas.size < K + 2) fail(`二阶段 Fama-MacBeth 第一阶段有效资产不足（仅 ${assetBetas.size} 只满足至少 ${rollWin || minT} 期）。`);

      // Build period-by-period cross-section
      const byTime = new Map();
      for (let i = 0; i < nRows; i++) {
        const tk = extras[i][0], id = extras[i][1];
        const bVec = rollWin ? rollingBetaMap.get(`${id}\x1f${tk}`) : assetBetas.get(id);
        if (!bVec) continue;
        if (!byTime.has(tk)) byTime.set(tk, []);
        byTime.get(tk).push({ id, y: mat[i][0], betas: bVec });
      }
      const periods = sortKeys([...byTime.keys()]);
      const usedPeriods = [];
      for (const tk of periods) {
        const rowsT = byTime.get(tk);
        if (rowsT.length < Math.min(minN, assetBetas.size)) continue;
        const Yt = rowsT.map((r) => r.y);
        const Bt = xCols.map((_, j) => rowsT.map((r) => r.betas[j]));
        try {
          const f2 = fitLinearCore(Yt, Bt, xCols, { seType: "classical", protectedCount: K });
          lambdas.push(f2.terms.map((tm) => tm.coef));
          r2List.push(f2.r2);
          adjR2List.push(f2.adjustedR2);
          obsCounts.push(f2.n);
          usedPeriods.push(tk);
        } catch {}
      }
      // Compute factor covariance Sigma_F over usedPeriods
      const Tf = usedPeriods.length;
      if (Tf >= K + 2) {
        const Fmat = usedPeriods.map((tk) => factorsByTime.get(tk));
        const fMean = Array(K).fill(0);
        for (const fv of Fmat) for (let j = 0; j < K; j++) fMean[j] += fv[j] / Tf;
        sigmaF = Array.from({ length: K }, () => Array(K).fill(0));
        for (const fv of Fmat) {
          for (let a = 0; a < K; a++) for (let b = a; b < K; b++) sigmaF[a][b] += (fv[a] - fMean[a]) * (fv[b] - fMean[b]);
        }
        for (let a = 0; a < K; a++) {
          for (let b = a; b < K; b++) { sigmaF[a][b] /= Math.max(1, Tf - 1); sigmaF[b][a] = sigmaF[a][b]; }
        }
        // Check if balanced across all assetBetas & usedPeriods for exact Shanken residual covariance
        const assetIds = [...assetBetas.keys()];
        const isBal = assetIds.every((id) => usedPeriods.every((tk) => assetResids.get(id).has(tk)));
        if (isBal && assetIds.length <= Tf - 2) {
          betaMatB = assetIds.map((id) => [1, ...assetBetas.get(id)]);
          residEByTime = usedPeriods.map((tk) => assetIds.map((id) => assetResids.get(id).get(tk)));
        }
      }
    }

    const T = lambdas.length;
    if (T < 3) fail("Fama-MacBeth 有效截面期数不足（T=" + T + "）。");
    const P = K + 1;
    const lamBar = Array(P).fill(0);
    for (let t = 0; t < T; t++) for (let j = 0; j < P; j++) lamBar[j] += lambdas[t][j] / T;
    const U = lambdas.map((row) => row.map((v, j) => v - lamBar[j]));

    // 1. Standard FM Variance: (1 / (T*(T-1))) sum u_t u_t'
    const Vfm = Array.from({ length: P }, () => Array(P).fill(0));
    for (let t = 0; t < T; t++) {
      for (let a = 0; a < P; a++) for (let b = a; b < P; b++) Vfm[a][b] += U[t][a] * U[t][b];
    }
    for (let a = 0; a < P; a++) for (let b = 0; b < P; b++) {
      if (b < a) Vfm[a][b] = Vfm[b][a];
      else Vfm[a][b] /= T * (T - 1);
    }

    // 2. Newey-West HAC FM Variance
    const L = hacLags != null && Number.isInteger(Number(hacLags)) && Number(hacLags) >= 0
      ? Math.min(Math.max(0, T - 2), Number(hacLags))
      : Math.max(1, Math.floor(4 * Math.pow(T / 100, 2 / 9)));
    const Vnw = Array.from({ length: P }, () => Array(P).fill(0));
    for (let t = 0; t < T; t++) {
      for (let a = 0; a < P; a++) for (let b = a; b < P; b++) Vnw[a][b] += U[t][a] * U[t][b];
    }
    for (let lag = 1; lag <= L; lag++) {
      const w = 1 - lag / (L + 1);
      for (let t = lag; t < T; t++) {
        for (let a = 0; a < P; a++) for (let b = a; b < P; b++) {
          Vnw[a][b] += w * (U[t][a] * U[t - lag][b] + U[t - lag][a] * U[t][b]);
        }
      }
    }
    const nwScale = 1 / (T * (T - 1));
    for (let a = 0; a < P; a++) for (let b = 0; b < P; b++) {
      if (b < a) Vnw[a][b] = Vnw[b][a];
      else Vnw[a][b] *= nwScale;
    }

    // 3. Shanken (1992) EIV-Corrected Variance (twoPass mode)
    let shankenFactor = 1;
    let Vshanken = null;
    if (isTwoPass && shanken && sigmaF) {
      try {
        const invSf = invert(sigmaF);
        const lamF = lamBar.slice(1);
        let cHat = 0;
        for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) cHat += lamF[a] * invSf[a][b] * lamF[b];
        cHat = Math.max(0, cHat);
        shankenFactor = 1 + cHat;
        const tildeSf = Array.from({ length: P }, (_, a) =>
          Array.from({ length: P }, (_, b) => (a > 0 && b > 0 ? sigmaF[a - 1][b - 1] : 0))
        );
        if (betaMatB && residEByTime) {
          const N = betaMatB.length;
          const sigmaE = Array.from({ length: N }, () => Array(N).fill(0));
          for (let t = 0; t < T; t++) {
            const et = residEByTime[t];
            for (let a = 0; a < N; a++) for (let b = a; b < N; b++) sigmaE[a][b] += et[a] * et[b];
          }
          const dofE = Math.max(1, T - K - 1);
          for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { if (b < a) sigmaE[a][b] = sigmaE[b][a]; else sigmaE[a][b] /= dofE; }
          const Bt = Array.from({ length: P }, (_, i) => betaMatB.map((r) => r[i]));
          const BtBinv = invert(matMul(Bt, betaMatB));
          const A = matMul(BtBinv, Bt); // P x N
          const At = Array.from({ length: N }, (_, i) => A.map((r) => r[i]));
          const mid = matMul(matMul(A, sigmaE), At); // P x P
          Vshanken = Array.from({ length: P }, (_, a) =>
            Array.from({ length: P }, (_, b) => (shankenFactor * mid[a][b] + tildeSf[a][b]) / T)
          );
        } else {
          Vshanken = Array.from({ length: P }, (_, a) =>
            Array.from({ length: P }, (_, b) => {
              const vDiff = shankenFactor * (Vfm[a][b] - tildeSf[a][b] / T) + tildeSf[a][b] / T;
              return a === b ? Math.max(Vfm[a][b], vDiff) : vDiff;
            })
          );
        }
      } catch {}
    }

    const df = T - 1;
    const crit = critical95(df);
    const names = ["截距项 (_cons)", ...xCols];
    const terms = names.map((nm, j) => {
      const b = lamBar[j];
      const seFM = Math.sqrt(Math.max(0, Vfm[j][j]));
      const tFM = seFM > 1e-12 ? b / seFM : 0;
      const pFM = studentTail(tFM, df);
      const seNW = Math.sqrt(Math.max(0, Vnw[j][j]));
      const tNW = seNW > 1e-12 ? b / seNW : 0;
      const pNW = studentTail(tNW, df);
      const base = {
        name: nm, coef: b,
        seFM, tFM, pFM, starsFM: starsOf(pFM),
        seNW, tNW, pNW, starsNW: starsOf(pNW),
        ci95NW: [b - crit * seNW, b + crit * seNW],
      };
      if (Vshanken) {
        const seSh = Math.sqrt(Math.max(0, Vshanken[j][j]));
        const tSh = seSh > 1e-12 ? b / seSh : 0;
        const pSh = studentTail(tSh, df);
        return { ...base, seShanken: seSh, tShanken: tSh, pShanken: pSh, starsShanken: starsOf(pSh) };
      }
      return base;
    });

    // Petersen (2009 RFS Eq. 8-12) Firm-Effect Bias Diagnostic on FM SE vs Two-Way Clustered Pooled OLS
    let petersenDiagnostic = null;
    if (idCol && !isTwoPass && nRows >= 20) {
      try {
        const yAll = mat.map((r) => r[0]);
        const xAllCols = xCols.map((_, j) => mat.map((r) => r[j + 1]));
        const tIds = extras.map((e) => e[0]);
        const fIds = extras.map((e) => e[1]);
        const twFit = fitLinearCore(yAll, xAllCols, xCols, { seType: "twoway", clusterGroups: fIds, clusterGroups2: tIds, protectedCount: K });
        const pooledRes = twFit.residuals;
        // Estimate firm-level equicorrelation (ICC) rho_X for primary X and rho_E for residuals
        const iccOf = (vec) => {
          const byF = new Map();
          let grand = 0;
          for (let i = 0; i < nRows; i++) {
            grand += vec[i];
            const k0 = fIds[i];
            if (!byF.has(k0)) byF.set(k0, []);
            byF.get(k0).push(vec[i]);
          }
          grand /= nRows;
          let totVar = 0, pairSum = 0, pairCnt = 0;
          for (let i = 0; i < nRows; i++) totVar += (vec[i] - grand) ** 2;
          totVar /= Math.max(1, nRows - 1);
          if (!(totVar > 1e-18)) return 0;
          for (const arr of byF.values()) {
            const m = arr.length;
            if (m < 2) continue;
            let s = 0, s2 = 0;
            for (let j = 0; j < m; j++) { const d = arr[j] - grand; s += d; s2 += d * d; }
            pairSum += s * s - s2;
            pairCnt += m * (m - 1);
          }
          return pairCnt > 0 ? Math.max(-0.99, Math.min(0.99, (pairSum / pairCnt) / totVar)) : 0;
        };
        const rhoX = iccOf(xAllCols[0]);
        const rhoE = iccOf(pooledRes);
        const nFirms = new Set(fIds).size;
        const avgT = nRows / Math.max(1, nFirms);
        const theoreticalSeInflation = Math.sqrt(Math.max(1, 1 + Math.max(0, avgT - 1) * rhoX * rhoE));
        const fmSe1 = terms[1]?.seFM || 0;
        const twSe1 = twFit.terms[1]?.se || 0;
        const twToFmSeRatio = fmSe1 > 1e-12 ? twSe1 / fmSe1 : null;
        const firmEffectBiasWarning = theoreticalSeInflation > 1.25 || (twToFmSeRatio != null && twToFmSeRatio > 1.25)
          ? `Petersen (2009) 警示：存在显著公司固定残差相关性（rho_X=${rhoX.toFixed(3)}, rho_e=${rhoE.toFixed(3)}），Fama-MacBeth 标准误相对理论值低估约 ${theoreticalSeInflation.toFixed(2)}×（双向聚类 SE 为 FM SE 的 ${twToFmSeRatio ? twToFmSeRatio.toFixed(2) : "N/A"}×），建议同时报告公司+时间双向聚类标准误！`
          : null;
        petersenDiagnostic = {
          primaryVar: xCols[0],
          rhoX: Number(rhoX.toFixed(4)),
          rhoE: Number(rhoE.toFixed(4)),
          avgPeriodsPerFirm: Number(avgT.toFixed(2)),
          theoreticalSeInflation: Number(theoreticalSeInflation.toFixed(3)),
          twowayClusterCoef: twFit.terms[1]?.coef ?? null,
          twowayClusterSe: twSe1,
          twowayClusterT: twFit.terms[1]?.t ?? null,
          twowayClusterP: twFit.terms[1]?.p ?? null,
          fmToTwowaySeRatio: twSe1 > 1e-12 ? Number((fmSe1 / twSe1).toFixed(3)) : null,
          twowayToFmSeRatio: twToFmSeRatio != null ? Number(twToFmSeRatio.toFixed(3)) : null,
          firmEffectBiasWarning,
        };
      } catch {}
    }

    return {
      mode: isTwoPass ? "twoPass" : "characteristics",
      periodsUsed: T,
      avgObsPerPeriod: Number((obsCounts.reduce((s, v) => s + v, 0) / T).toFixed(2)),
      avgR2: Number((r2List.reduce((s, v) => s + v, 0) / T).toFixed(5)),
      avgAdjR2: Number((adjR2List.reduce((s, v) => s + v, 0) / T).toFixed(5)),
      hacLags: L,
      ...(isTwoPass ? { shankenFactor: Number(shankenFactor.toFixed(5)) } : {}),
      ...(petersenDiagnostic ? { petersenDiagnostic } : {}),
      terms,
    };
  }

  // 3.6B Gibbons-Ross-Shanken (1989) Exact Multivariate Alpha Test
  function grsTest(dataset, {
    portfolios = [],
    factors = [],
    retCol = "",
    portfolioCol = "",
    timeCol = "",
    rfCol = "",
  } = {}) {
    const fCols = (Array.isArray(factors) ? factors : factors ? [factors] : []).map((s) => String(s || "").trim()).filter(Boolean);
    if (!fCols.length) fail("GRS 检验需要至少 1 个基准因子列 factors。");
    let pNames = [], Rmat = [], Fmat = [];

    if (Array.isArray(portfolios) && portfolios.length >= 2) {
      // Wide table mode
      pNames = portfolios.map((s) => String(s || "").trim()).filter(Boolean);
      const req = [...pNames, ...fCols, ...(rfCol ? [rfCol] : [])];
      if (req.some((c) => !dataset?.columns?.includes(c))) fail("GRS 检验引用的组合或因子列不存在。");
      const { mat } = extractCompleteRows(dataset, req, [], 0);
      const rfIdx = rfCol ? pNames.length + fCols.length : -1;
      for (const row of mat) {
        const rf = rfIdx >= 0 ? row[rfIdx] : 0;
        Rmat.push(pNames.map((_, j) => row[j] - rf));
        Fmat.push(fCols.map((_, j) => row[pNames.length + j]));
      }
    } else if (retCol && portfolioCol && timeCol) {
      // Long panel mode
      const req = [retCol, portfolioCol, timeCol, ...fCols, ...(rfCol ? [rfCol] : [])];
      if (req.some((c) => !dataset?.columns?.includes(c))) fail("GRS 长面板检验引用的字段不存在。");
      const byTime = new Map();
      const pSet = new Set();
      for (const row of dataset.rows) {
        const t = String(row[timeCol] ?? "").trim();
        const p = String(row[portfolioCol] ?? "").trim();
        const r = asNumber(row[retCol]);
        const fs = fCols.map((c) => asNumber(row[c]));
        const rf = rfCol ? asNumber(row[rfCol]) : 0;
        if (missing(t) || missing(p) || !Number.isFinite(r) || fs.some((v) => !Number.isFinite(v)) || !Number.isFinite(rf)) continue;
        pSet.add(p);
        if (!byTime.has(t)) byTime.set(t, { f: fs, rMap: new Map() });
        byTime.get(t).rMap.set(p, r - rf);
      }
      pNames = [...pSet].sort();
      const tKeys = [...byTime.keys()].sort(compareTimeKey);
      for (const t of tKeys) {
        const rec = byTime.get(t);
        if (pNames.every((p) => rec.rMap.has(p))) {
          Rmat.push(pNames.map((p) => rec.rMap.get(p)));
          Fmat.push(rec.f);
        }
      }
    } else {
      fail("GRS 检验请提供宽表 portfolios 数组（≥2 个组合列），或长面板 retCol + portfolioCol + timeCol。");
    }

    const T = Rmat.length, N = pNames.length, K = fCols.length;
    if (T - N - K < 2) fail(`GRS 检验自由度不足（需 T - N - K >= 2，当前 T=${T}, N=${N}, K=${K}）。`);

    // OLS of each portfolio on [1, F]
    const FcolsT = fCols.map((_, j) => Fmat.map((r) => r[j]));
    const alphas = [], Ecols = [], portfolioAlphas = [];
    let sumR2 = 0;
    for (let i = 0; i < N; i++) {
      const Ri = Rmat.map((r) => r[i]);
      const fit = fitLinearCore(Ri, FcolsT, fCols, { seType: "classical", protectedCount: 0 });
      const a0 = fit.terms[0];
      alphas.push(a0.coef);
      Ecols.push(fit.residuals);
      sumR2 += fit.r2;
      portfolioAlphas.push({ name: pNames[i], alpha: a0.coef, se: a0.se, t: a0.t, p: a0.p, stars: a0.stars, r2: fit.r2 });
    }

    // P1-2 fix: Exact GRS (1989) MLE covariance denominators Sigma = E'E / T and Omega = (F-fBar)'(F-fBar) / T
    const Sigma = Array.from({ length: N }, () => Array(N).fill(0));
    for (let a = 0; a < N; a++) {
      for (let b = a; b < N; b++) {
        let s = 0;
        for (let t = 0; t < T; t++) s += Ecols[a][t] * Ecols[b][t];
        Sigma[a][b] = s / T;
        Sigma[b][a] = Sigma[a][b];
      }
    }
    let invSigma;
    try { invSigma = invert(Sigma); }
    catch { fail("组合残差协方差矩阵奇异或近奇异（请勿将 HML 多空组合与原分组组合同时传入 GRS，或减少组合数 N）。"); }

    // Factor mean fBar & MLE covariance Omega = (F - fBar)'(F - fBar) / T
    const fBar = Array(K).fill(0);
    for (let t = 0; t < T; t++) for (let j = 0; j < K; j++) fBar[j] += Fmat[t][j] / T;
    const Omega = Array.from({ length: K }, () => Array(K).fill(0));
    for (let t = 0; t < T; t++) {
      for (let a = 0; a < K; a++) for (let b = a; b < K; b++) Omega[a][b] += (Fmat[t][a] - fBar[a]) * (Fmat[t][b] - fBar[b]);
    }
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { if (b < a) Omega[a][b] = Omega[b][a]; else Omega[a][b] /= Math.max(1, T); }
    const invOmega = invert(Omega);

    let thetaA2 = 0, thetaF2 = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) thetaA2 += alphas[a] * invSigma[a][b] * alphas[b];
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) thetaF2 += fBar[a] * invOmega[a][b] * fBar[b];
    thetaA2 = Math.max(0, thetaA2);
    thetaF2 = Math.max(0, thetaF2);
    const df1 = N, df2 = T - N - K;
    const grsF = (df2 / df1) * (thetaA2 / (1 + thetaF2));
    const pVal = fTail(grsF, df1, df2);
    const meanAbsAlpha = alphas.reduce((s, v) => s + Math.abs(v), 0) / N;

    return {
      T, N, K,
      grsF, df1, df2, p: pVal, stars: starsOf(pVal),
      rejectAt5Pct: pVal < 0.05,
      meanAbsAlpha,
      avgR2: sumR2 / N,
      maxFactorSharpeSq: thetaF2,
      alphaSharpeImprovement: Math.sqrt(thetaA2),
      portfolioAlphas,
    };
  }

  // 3.6A Univariate & Bivariate Portfolio Sorting (EW/VW + HML + Factor Alphas + GRS + Monotonicity)
  function portfolioSort(dataset, {
    retCol,
    timeCol,
    sortCol,
    sortCol2 = "",
    weightCol = "",
    nGroups = 5,
    nGroups2 = 3,
    sortType = "dependent",
    factors = [],
    rfCol = "",
    periodsPerYear = 12,
    hacLags = null,
  } = {}) {
    if (!retCol || !timeCol || !sortCol) fail("投资组合排序需要收益率列 retCol、期间列 timeCol 和排序变量 sortCol。");
    const fCols = (Array.isArray(factors) ? factors : factors ? [factors] : []).map((s) => String(s || "").trim()).filter(Boolean);
    const Q1 = Math.max(2, Math.min(10, Math.trunc(Number(nGroups) || 5)));
    const Q2 = sortCol2 ? Math.max(2, Math.min(5, Math.trunc(Number(nGroups2) || 3))) : 1;
    const req = [...new Set([retCol, timeCol, sortCol, ...(sortCol2 ? [sortCol2] : []), ...(weightCol ? [weightCol] : []), ...fCols, ...(rfCol ? [rfCol] : [])])];
    if (req.some((c) => !dataset?.columns?.includes(c))) fail("投资组合排序引用的字段不存在。");

    const byTime = new Map();
    for (const row of dataset.rows) {
      const tk = String(row[timeCol] ?? "").trim();
      const ret = asNumber(row[retCol]);
      const s1 = asNumber(row[sortCol]);
      const s2 = sortCol2 ? asNumber(row[sortCol2]) : 0;
      const w = weightCol ? asNumber(row[weightCol]) : 1;
      const rf = rfCol ? asNumber(row[rfCol]) : 0;
      const fs = fCols.map((c) => asNumber(row[c]));
      if (missing(tk) || !Number.isFinite(ret) || !Number.isFinite(s1) || (sortCol2 && !Number.isFinite(s2)) || (weightCol && (!Number.isFinite(w) || w <= 0)) || !Number.isFinite(rf) || fs.some((v) => !Number.isFinite(v))) continue;
      if (!byTime.has(tk)) byTime.set(tk, { obs: [], rf, fs });
      byTime.get(tk).obs.push({ ret, s1, s2, w });
    }
    const tKeys = [...byTime.keys()].sort(compareTimeKey);
    const assignBucket = (vals, nG) => {
      const sorted = vals.slice().sort((a, b) => a - b);
      const cuts = Array.from({ length: nG - 1 }, (_, k) => quantile(sorted, (k + 1) / nG));
      return (v) => {
        let g = 0;
        while (g < cuts.length && v > cuts[g]) g++;
        return g;
      };
    };

    const mainQ = sortCol2 ? Q2 : Q1;
    const ewSeries = Array.from({ length: mainQ }, () => []);
    const vwSeries = weightCol ? Array.from({ length: mainQ }, () => []) : null;
    const nSeries = Array.from({ length: mainQ }, () => []);
    const usedT = [], usedF = [], usedRf = [];
    const indep = String(sortType || "dependent").toLowerCase() === "independent";

    for (const tk of tKeys) {
      const rec = byTime.get(tk);
      if (rec.obs.length < Q1 * Q2) continue;
      const b1Fn = assignBucket(rec.obs.map((o) => o.s1), Q1);
      const periodEw = Array(mainQ).fill(NaN);
      const periodVw = weightCol ? Array(mainQ).fill(NaN) : null;
      const periodN = Array(mainQ).fill(0);

      if (!sortCol2) {
        const buckets = Array.from({ length: Q1 }, () => []);
        for (const o of rec.obs) buckets[b1Fn(o.s1)].push(o);
        if (buckets.some((b) => !b.length)) continue;
        for (let g = 0; g < Q1; g++) {
          const b = buckets[g];
          periodN[g] = b.length;
          periodEw[g] = b.reduce((s, o) => s + o.ret, 0) / b.length;
          if (periodVw) {
            const wSum = b.reduce((s, o) => s + o.w, 0);
            periodVw[g] = b.reduce((s, o) => s + o.w * o.ret, 0) / wSum;
          }
        }
      } else {
        const b2Global = indep ? assignBucket(rec.obs.map((o) => o.s2), Q2) : null;
        const grid = Array.from({ length: Q1 }, () => Array.from({ length: Q2 }, () => []));
        if (indep) {
          for (const o of rec.obs) grid[b1Fn(o.s1)][b2Global(o.s2)].push(o);
        } else {
          const g1Buckets = Array.from({ length: Q1 }, () => []);
          for (const o of rec.obs) g1Buckets[b1Fn(o.s1)].push(o);
          for (let i1 = 0; i1 < Q1; i1++) {
            if (g1Buckets[i1].length < Q2) continue;
            const b2Loc = assignBucket(g1Buckets[i1].map((o) => o.s2), Q2);
            for (const o of g1Buckets[i1]) grid[i1][b2Loc(o.s2)].push(o);
          }
        }
        // Average across control buckets (sortCol = Q1) for each target sortCol2 group g2 = 0..Q2-1
        let ok = true;
        for (let g2 = 0; g2 < Q2; g2++) {
          let ewSum = 0, vwSum = 0, validG1 = 0, cnt = 0;
          for (let g1 = 0; g1 < Q1; g1++) {
            const cell = grid[g1][g2];
            if (!cell.length) continue;
            validG1++;
            cnt += cell.length;
            ewSum += cell.reduce((s, o) => s + o.ret, 0) / cell.length;
            if (periodVw) {
              const ws = cell.reduce((s, o) => s + o.w, 0);
              vwSum += cell.reduce((s, o) => s + o.w * o.ret, 0) / ws;
            }
          }
          if (!validG1) { ok = false; break; }
          periodEw[g2] = ewSum / validG1;
          if (periodVw) periodVw[g2] = vwSum / validG1;
          periodN[g2] = cnt;
        }
        if (!ok) continue;
      }

      for (let g = 0; g < mainQ; g++) {
        ewSeries[g].push(periodEw[g]);
        if (vwSeries) vwSeries[g].push(periodVw[g]);
        nSeries[g].push(periodN[g]);
      }
      usedT.push(tk);
      usedF.push(rec.fs);
      usedRf.push(rec.rf);
    }

    const T = usedT.length;
    if (T < 4) fail("投资组合排序有效时间期数不足（T=" + T + "）。");
    const ppy = Math.max(1, Number(periodsPerYear) || 12);
    const L = hacLags != null && Number.isInteger(Number(hacLags)) && Number(hacLags) >= 0
      ? Math.min(Math.max(0, T - 2), Number(hacLags))
      : Math.max(1, Math.floor(4 * Math.pow(T / 100, 2 / 9)));

    const nwMeanStats = (arr) => {
      const m = arr.reduce((s, v) => s + v, 0) / T;
      const u = arr.map((v) => v - m);
      let gam0 = 0;
      for (let t = 0; t < T; t++) gam0 += u[t] * u[t];
      let nw = gam0;
      for (let lag = 1; lag <= L; lag++) {
        const w = 1 - lag / (L + 1);
        let c = 0;
        for (let t = lag; t < T; t++) c += u[t] * u[t - lag];
        nw += 2 * w * c;
      }
      const se = Math.sqrt(Math.max(0, nw / (T * (T - 1))));
      const sd = Math.sqrt(gam0 / Math.max(1, T - 1));
      const tStat = se > 1e-12 ? m / se : 0;
      const pVal = studentTail(tStat, T - 1);
      const sharpe = sd > 1e-12 ? (m / sd) * Math.sqrt(ppy) : 0;
      return { meanRet: m, annRetPct: m * ppy * 100, seNW: se, tNW: tStat, pNW: pVal, stars: starsOf(pVal), sharpe };
    };

    const evalSeries = (serList, labelPrefix) => {
      const fColsT = fCols.map((_, j) => usedF.map((r) => r[j]));
      const portfolios = serList.map((ser, g) => {
        const base = nwMeanStats(ser);
        const avgN = Number((nSeries[g].reduce((s, v) => s + v, 0) / T).toFixed(1));
        let factorRes = {};
        if (fCols.length) {
          const ex = ser.map((v, t) => v - usedRf[t]);
          const fit = fitLinearCore(ex, fColsT, fCols, { seType: "hac", maxLags: L, protectedCount: 0 });
          const a0 = fit.terms[0];
          factorRes = {
            alpha: a0.coef, annAlphaPct: a0.coef * ppy * 100, alphaSeNW: a0.se, alphaTNW: a0.t, alphaP: a0.p, alphaStars: a0.stars,
            betas: Object.fromEntries(fit.terms.slice(1).map((tm) => [tm.name, tm.coef])),
          };
        }
        return { group: `${labelPrefix}${g + 1}`, rank: g + 1, avgN, ...base, ...factorRes };
      });
      const lsSer = serList[mainQ - 1].map((v, t) => v - serList[0][t]);
      const lsBase = nwMeanStats(lsSer);
      let lsAlpha = {};
      if (fCols.length) {
        const fit = fitLinearCore(lsSer, fColsT, fCols, { seType: "hac", maxLags: L, protectedCount: 0 });
        const a0 = fit.terms[0];
        lsAlpha = { alpha: a0.coef, annAlphaPct: a0.coef * ppy * 100, alphaSeNW: a0.se, alphaTNW: a0.t, alphaP: a0.p, alphaStars: a0.stars };
      }
      // Monotonicity (Spearman rank correlation between group index 1..Q and meanRet)
      const means = portfolios.map((p) => p.meanRet);
      const rankOrder = means.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
      const retRanks = Array(mainQ);
      rankOrder.forEach((o, r) => { retRanks[o.i] = r + 1; });
      let d2 = 0;
      for (let g = 0; g < mainQ; g++) d2 += (g + 1 - retRanks[g]) ** 2;
      const spearmanRho = 1 - (6 * d2) / (mainQ * (mainQ * mainQ - 1));
      let incSteps = 0, decSteps = 0;
      for (let g = 1; g < mainQ; g++) {
        if (means[g] > means[g - 1]) incSteps++;
        else if (means[g] < means[g - 1]) decSteps++;
      }
      const strictlyMonotonic = incSteps === mainQ - 1 || decSteps === mainQ - 1;

      // Auto-run GRS if factors provided and T > mainQ + K + 1
      let grs = null;
      if (fCols.length && T > mainQ + fCols.length + 1) {
        try {
          const pCols = portfolios.map((p) => p.group);
          const rowsG = usedT.map((_, t) => {
            const obj = {};
            pCols.forEach((pn, g) => { obj[pn] = serList[g][t] - usedRf[t]; });
            fCols.forEach((fc, j) => { obj[fc] = usedF[t][j]; });
            return obj;
          });
          grs = grsTest({ columns: [...pCols, ...fCols], rows: rowsG }, { portfolios: pCols, factors: fCols });
        } catch {}
      }
      return {
        portfolios,
        longShort: { label: `High - Low (${labelPrefix}${mainQ} - ${labelPrefix}1)`, ...lsBase, ...lsAlpha },
        monotonicity: { spearmanRho: Number(spearmanRho.toFixed(4)), strictlyMonotonic, positiveSteps: incSteps, totalSteps: mainQ - 1 },
        ...(grs ? { grs } : {}),
      };
    };

    const primarySer = vwSeries || ewSeries;
    const primary = evalSeries(primarySer, "P");
    const ewComp = vwSeries ? evalSeries(ewSeries, "P") : null;
    return {
      nGroups: mainQ,
      ...(sortCol2 ? { sortType: indep ? "independent" : "dependent", controlSortCol: sortCol, controlGroups: Q1, targetSortCol: sortCol2 } : { sortCol }),
      weighting: vwSeries ? "vw" : "ew",
      periods: T,
      periodsPerYear: ppy,
      hacLags: L,
      ...primary,
      ...(ewComp ? { equalWeightedComparison: { portfolios: ewComp.portfolios, longShort: ewComp.longShort, monotonicity: ewComp.monotonicity } } : {}),
    };
  }

  // 3.7 Market-Model Financial Event Study (CAR / BHAR / Patell Z / BMP t / Kolari-Pynnonen / Corrado Rank Z)
  function marketEventStudy(dataset, {
    idCol,
    dateCol = "",
    retCol,
    marketRetCol = "",
    eventDateCol = "",
    relDayCol = "",
    factors = [],
    model = "market",
    estWindow = [-250, -30],
    eventWindow = [-5, 5],
    minEstObs = 30,
    kolariPynnonen = true,
  } = {}) {
    if (!idCol || !retCol) fail("金融市场事件研究需要个体列 idCol 与收益率列 retCol。");
    const rawMdl = String(model || "market").toLowerCase().replace(/[\s_-]/g, "");
    const isConstMean = rawMdl === "constantmean" || rawMdl === "meanadjusted" || rawMdl === "constant";
    const mdl = isConstMean ? "constantMean" : (rawMdl === "marketadjusted" ? "marketadjusted" : rawMdl);
    const fCols = isConstMean
      ? []
      : (mdl === "ff3" || (Array.isArray(factors) && factors.length)
        ? (Array.isArray(factors) && factors.length ? factors : [marketRetCol]).map((s) => String(s || "").trim()).filter(Boolean)
        : (marketRetCol ? [marketRetCol] : []));
    if (!isConstMean && !fCols.length) fail("金融市场事件研究需要市场收益率列 marketRetCol、因子列 factors，或指定 model:\"constantMean\"。");
    if (!relDayCol && (!dateCol || !eventDateCol)) fail("金融市场事件研究需要相对交易日列 relDayCol，或同时提供 dateCol 与 eventDateCol。");
    const reqCols = [...new Set([idCol, retCol, ...fCols, ...(dateCol ? [dateCol] : []), ...(eventDateCol ? [eventDateCol] : []), ...(relDayCol ? [relDayCol] : [])])];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("金融市场事件研究引用的字段不存在。");

    const estLo = Math.trunc(Number(estWindow?.[0] ?? -250)), estHi = Math.trunc(Number(estWindow?.[1] ?? -30));
    const evLo = Math.trunc(Number(eventWindow?.[0] ?? -5)), evHi = Math.trunc(Number(eventWindow?.[1] ?? 5));
    const minEst = Math.max(fCols.length + 5, Math.trunc(Number(minEstObs) || 30));

    // Group observations by firm-event
    const byEvent = new Map();
    for (const row of dataset.rows) {
      const id = String(row[idCol] ?? "").trim();
      const ret = asNumber(row[retCol]);
      const fs = fCols.map((c) => asNumber(row[c]));
      if (missing(id) || !Number.isFinite(ret) || fs.some((v) => !Number.isFinite(v))) continue;
      const dt = dateCol ? String(row[dateCol] ?? "").trim() : "";
      const evDt = eventDateCol ? String(row[eventDateCol] ?? "").trim() : "";
      const rel = relDayCol ? asNumber(row[relDayCol]) : NaN;
      if (relDayCol && !Number.isFinite(rel)) continue;
      if (!relDayCol && (missing(dt) || missing(evDt))) continue;
      const key = eventDateCol ? `${id}\x1f${evDt}` : id;
      if (!byEvent.has(key)) byEvent.set(key, { id, evDt, obs: [] });
      byEvent.get(key).obs.push({ dt, ret, fs, rel: Number.isFinite(rel) ? Math.round(rel) : null });
    }

    const eventResults = [];
    let droppedShortEst = 0;

    for (const ev of byEvent.values()) {
      const obs = ev.obs;
      if (!relDayCol) {
        obs.sort((a, b) => compareTimeKey(a.dt, b.dt));
        let idx0 = obs.findIndex((o) => compareTimeKey(o.dt, ev.evDt) >= 0);
        if (idx0 < 0) { droppedShortEst++; continue; }
        for (let i = 0; i < obs.length; i++) obs[i].rel = i - idx0;
      } else {
        obs.sort((a, b) => a.rel - b.rel);
      }
      const estObs = obs.filter((o) => o.rel >= estLo && o.rel <= estHi);
      const evObs = obs.filter((o) => o.rel >= evLo && o.rel <= evHi);
      if (estObs.length < minEst || !evObs.length) { droppedShortEst++; continue; }

      const Mi = estObs.length;
      const K = fCols.length;
      let alpha = 0, betas = Array(K).fill(mdl === "marketadjusted" ? 1 : 0);
      let s2 = 0, invXtX = null;
      const estResByDate = new Map();

      if (isConstMean) {
        alpha = estObs.reduce((s, o) => s + o.ret, 0) / Mi;
        const res = estObs.map((o) => o.ret - alpha);
        s2 = dot(res, res) / Math.max(1, Mi - 1);
        estObs.forEach((o, i) => { if (o.dt) estResByDate.set(o.dt, res[i]); });
      } else if (mdl === "marketadjusted") {
        const res = estObs.map((o) => o.ret - o.fs[0]);
        s2 = dot(res, res) / Math.max(1, Mi - 1);
        estObs.forEach((o, i) => { if (o.dt) estResByDate.set(o.dt, res[i]); });
      } else {
        const Ye = estObs.map((o) => o.ret);
        const Fe = fCols.map((_, j) => estObs.map((o) => o.fs[j]));
        let fit;
        try { fit = fitLinearCore(Ye, Fe, fCols, { seType: "classical", protectedCount: 0 }); }
        catch { droppedShortEst++; continue; }
        alpha = fit.terms[0].coef;
        betas = fit.terms.slice(1).map((tm) => tm.coef);
        s2 = fit.sse / Math.max(1, Mi - (K + 1));
        estObs.forEach((o, i) => { if (o.dt) estResByDate.set(o.dt, fit.residuals[i]); });
        // Build (X_est' X_est)^{-1} for generalized out-of-sample forecast variance
        const Xest = estObs.map((o) => [1, ...o.fs]);
        const XtX = Array.from({ length: K + 1 }, () => Array(K + 1).fill(0));
        for (const row of Xest) {
          for (let a = 0; a <= K; a++) for (let b = a; b <= K; b++) XtX[a][b] += row[a] * row[b];
        }
        for (let a = 0; a <= K; a++) for (let b = 0; b < a; b++) XtX[a][b] = XtX[b][a];
        try { invXtX = invert(XtX); } catch { invXtX = null; }
      }
      if (!(s2 > 1e-18)) { droppedShortEst++; continue; }

      const predict = (fs) => {
        if (isConstMean) return alpha;
        if (mdl === "marketadjusted") return fs[0];
        let p = alpha;
        for (let j = 0; j < K; j++) p += betas[j] * fs[j];
        return p;
      };

      // Compute ARs across estimation + event for Corrado (1989) time-series rank test & Cowan (1992) sign test
      const combined = [...estObs, ...evObs].map((o) => ({ rel: o.rel, ret: o.ret, exp: predict(o.fs), ar: o.ret - predict(o.fs), fs: o.fs }));
      const totalL = combined.length;
      let estPosCnt = 0;
      for (let i = 0; i < estObs.length; i++) if (combined[i].ar > 0) estPosCnt++;
      const estPosFrac = estPosCnt / Math.max(1, estObs.length);
      const sortedIdx = combined.map((c, idx) => ({ ar: c.ar, idx })).sort((a, b) => a.ar - b.ar);
      const ranks = new Float64Array(totalL);
      for (let i = 0; i < totalL; ) {
        let j = i;
        while (j + 1 < totalL && sortedIdx[j + 1].ar === sortedIdx[i].ar) j++;
        const avgRank = (i + j) / 2 + 1;
        for (let r = i; r <= j; r++) ranks[sortedIdx[r].idx] = avgRank / (totalL + 1) - 0.5;
        i = j + 1;
      }
      const allRanksByRel = new Map();
      const evDetails = new Map();
      combined.forEach((c, idx) => {
        allRanksByRel.set(c.rel, ranks[idx]);
        if (c.rel >= evLo && c.rel <= evHi) {
          let cFactor = 1 + 1 / Mi;
          if (invXtX) {
            const x = [1, ...c.fs];
            let qf = 0;
            for (let a = 0; a <= K; a++) for (let b = 0; b <= K; b++) qf += x[a] * invXtX[a][b] * x[b];
            cFactor = 1 + qf;
          }
          evDetails.set(c.rel, { ar: c.ar, ret: c.ret, exp: c.exp, fs: c.fs, sar: c.ar / Math.sqrt(s2 * cFactor), uRank: ranks[idx] });
        }
      });

      const windowMetrics = (lo, hi) => {
        const sub = [];
        for (let d = lo; d <= hi; d++) if (evDetails.has(d)) sub.push(evDetails.get(d));
        if (!sub.length) return null;
        const L2 = sub.length;
        let car = 0, prodR = 1, prodE = 1, uSum = 0;
        const sumX = Array(K + 1).fill(0);
        for (const s of sub) {
          car += s.ar;
          prodR *= (1 + s.ret);
          prodE *= (1 + s.exp);
          uSum += s.uRank;
          sumX[0] += 1;
          for (let j = 0; j < K; j++) sumX[j + 1] += s.fs[j];
        }
        let varCar = s2 * (L2 + (L2 * L2) / Mi);
        if (invXtX) {
          let qf = 0;
          for (let a = 0; a <= K; a++) for (let b = 0; b <= K; b++) qf += sumX[a] * invXtX[a][b] * sumX[b];
          varCar = s2 * (L2 + qf);
        }
        const scar = car / Math.sqrt(Math.max(1e-18, varCar));
        return { car, bhar: prodR - prodE, scar, uMean: uSum / L2, Mi, kParam: (isConstMean || mdl === "marketadjusted") ? 1 : K + 1, estPosFrac };
      };

      const mainW = windowMetrics(evLo, evHi);
      if (!mainW) { droppedShortEst++; continue; }
      eventResults.push({ id: ev.id, evDt: ev.evDt, mainW, evDetails, allRanksByRel, estResByDate, windowMetrics, Mi, s2, estPosFrac });
    }

    const N = eventResults.length;
    if (N < 2) fail("有效金融市场事件样本不足（至少需 2 个满足估计窗口长度的事件）。");

    // Optional Kolari-Pynnonen (2010) mean pairwise residual correlation across overlapping dates
    let avgResidualCorr = null;
    if (kolariPynnonen && dateCol && N >= 2 && N <= 250) {
      let sumR = 0, pairCnt = 0;
      for (let i = 0; i < N; i++) {
        const mi = eventResults[i].estResByDate;
        if (mi.size < 10) continue;
        for (let j = i + 1; j < N; j++) {
          const mj = eventResults[j].estResByDate;
          const xs = [], ys = [];
          mi.forEach((v, dt) => { if (mj.has(dt)) { xs.push(v); ys.push(mj.get(dt)); } });
          if (xs.length < 15) continue;
          const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
          const my = ys.reduce((a, b) => a + b, 0) / ys.length;
          let num = 0, dx = 0, dy = 0;
          for (let k = 0; k < xs.length; k++) { num += (xs[k] - mx) * (ys[k] - my); dx += (xs[k] - mx) ** 2; dy += (ys[k] - my) ** 2; }
          if (dx > 1e-18 && dy > 1e-18) { sumR += num / Math.sqrt(dx * dy); pairCnt++; }
        }
      }
      if (pairCnt > 0) avgResidualCorr = sumR / pairCnt;
    }

    // Exact Corrado (1989) Time-Series Rank SD across estimation + event windows (robust to cross-sectional correlation!)
    const dayRankAgg = new Map();
    for (const ev of eventResults) {
      ev.allRanksByRel.forEach((rk, rel) => {
        let acc = dayRankAgg.get(rel);
        if (!acc) { acc = [0, 0]; dayRankAgg.set(rel, acc); }
        acc[0] += rk;
        acc[1] += 1;
      });
    }
    const dayMeanRank = new Map();
    let corradoSqSum = 0, corradoDayCnt = 0;
    dayRankAgg.forEach(([sumR, cnt], rel) => {
      if (cnt >= 1) {
        const meanR = sumR / cnt;
        dayMeanRank.set(rel, meanR);
        corradoSqSum += meanR * meanR;
        corradoDayCnt++;
      }
    });
    const corradoTsSd = corradoDayCnt > 1 ? Math.sqrt(corradoSqSum / corradoDayCnt) : 0;

    // Cowan (1992) Generalized Sign Test baseline positive AR proportion from estimation window
    const cowanPhat = Math.min(0.99, Math.max(0.01, eventResults.reduce((s, e) => s + e.estPosFrac, 0) / N));

    const summarizeWindow = (items, winBounds = null) => {
      const m = items.length;
      const cars = items.map((x) => x.car);
      const bhars = items.map((x) => x.bhar);
      const scars = items.map((x) => x.scar);
      const us = items.map((x) => x.uMean);
      const meanCar = cars.reduce((s, v) => s + v, 0) / m;
      const sortedCars = cars.slice().sort((a, b) => a - b);
      const sdCar = Math.sqrt(cars.reduce((s, v) => s + (v - meanCar) ** 2, 0) / Math.max(1, m - 1));
      const seCS = sdCar / Math.sqrt(m);
      const tCS = seCS > 1e-12 ? meanCar / seCS : 0;
      const pCS = studentTail(tCS, Math.max(1, m - 1));

      // Patell (1976) Z
      const patellDen = Math.sqrt(items.reduce((s, x) => s + (x.Mi - x.kParam) / Math.max(1, x.Mi - x.kParam - 2), 0));
      const zPatell = patellDen > 1e-12 ? scars.reduce((s, v) => s + v, 0) / patellDen : 0;
      const pPatell = normalTail(zPatell);

      // BMP (1991) standardized cross-sectional t (robust to event-induced variance!)
      const meanScar = scars.reduce((s, v) => s + v, 0) / m;
      const sdScar = Math.sqrt(scars.reduce((s, v) => s + (v - meanScar) ** 2, 0) / Math.max(1, m - 1));
      const tBMP = sdScar > 1e-12 ? meanScar / (sdScar / Math.sqrt(m)) : 0;
      const pBMP = studentTail(tBMP, Math.max(1, m - 1));

      // Kolari-Pynnonen (2010) Adj-BMP
      let kp = {};
      if (avgResidualCorr != null && 1 + (m - 1) * avgResidualCorr > 1e-9) {
        const adj = Math.sqrt(Math.max(0, (1 - avgResidualCorr) / (1 + (m - 1) * avgResidualCorr)));
        const tKpBmp = tBMP * adj;
        const pKpBmp = studentTail(tKpBmp, Math.max(1, m - 1));
        kp = { avgResidualCorr: Number(avgResidualCorr.toFixed(4)), tKpBmp, pKpBmp, starsKpBmp: starsOf(pKpBmp) };
      }

      // Corrado (1989) Non-Parametric Rank Z using exact time-series rank SD S(K)
      let zCorrado = 0;
      if (corradoTsSd > 1e-12 && winBounds) {
        let sumDayK = 0, nWinDays = 0;
        for (let d = winBounds[0]; d <= winBounds[1]; d++) {
          if (dayMeanRank.has(d)) { sumDayK += dayMeanRank.get(d); nWinDays++; }
        }
        zCorrado = nWinDays > 0 ? sumDayK / (Math.sqrt(nWinDays) * corradoTsSd) : 0;
      } else {
        const meanU = us.reduce((s, v) => s + v, 0) / m;
        const sdU = Math.sqrt(us.reduce((s, v) => s + (v - meanU) ** 2, 0) / Math.max(1, m - 1));
        zCorrado = sdU > 1e-12 ? meanU / (sdU / Math.sqrt(m)) : 0;
      }
      const pCorrado = normalTail(zCorrado);

      // Cowan (1992) Generalized Sign Test
      const nPosCar = cars.filter((v) => v > 0).length;
      const zCowan = (nPosCar - m * cowanPhat) / Math.sqrt(Math.max(1e-12, m * cowanPhat * (1 - cowanPhat)));
      const pCowan = normalTail(zCowan);

      // BHAR summary
      const meanBhar = bhars.reduce((s, v) => s + v, 0) / m;
      const sortedBhars = bhars.slice().sort((a, b) => a - b);
      const sdBhar = Math.sqrt(bhars.reduce((s, v) => s + (v - meanBhar) ** 2, 0) / Math.max(1, m - 1));
      const tBhar = sdBhar > 1e-12 ? meanBhar / (sdBhar / Math.sqrt(m)) : 0;
      const pBhar = studentTail(tBhar, Math.max(1, m - 1));

      return {
        caar: {
          mean: meanCar, median: quantile(sortedCars, 0.5),
          pctPositive: Number(((nPosCar / m) * 100).toFixed(2)),
          seCS, tCS, pCS, starsCS: starsOf(pCS),
          zPatell, pPatell, starsPatell: starsOf(pPatell),
          tBMP, pBMP, starsBMP: starsOf(pBMP),
          ...kp,
          zCorrado, pCorrado, starsCorrado: starsOf(pCorrado),
          zCowan, pCowan, starsCowan: starsOf(pCowan),
          cowanZ: zCowan, cowanP: pCowan,
          cowanExpectedPct: Number((cowanPhat * 100).toFixed(2)),
        },
        bhar: {
          mean: meanBhar, median: quantile(sortedBhars, 0.5),
          pctPositive: Number(((bhars.filter((v) => v > 0).length / m) * 100).toFixed(2)),
          tCS: tBhar, pCS: pBhar, starsCS: starsOf(pBhar),
        },
      };
    };

    const mainSummary = summarizeWindow(eventResults.map((e) => e.mainW), [evLo, evHi]);

    // Daily AAR / CAAR path with exact Corrado (1989) time-series rank Z
    const dailyPath = [];
    let cumAar = 0;
    for (let d = evLo; d <= evHi; d++) {
      const dayItems = eventResults.filter((e) => e.evDetails.has(d)).map((e) => e.evDetails.get(d));
      if (!dayItems.length) continue;
      const m = dayItems.length;
      const aar = dayItems.reduce((s, x) => s + x.ar, 0) / m;
      cumAar += aar;
      const mSar = dayItems.reduce((s, x) => s + x.sar, 0) / m;
      const sdSar = Math.sqrt(dayItems.reduce((s, x) => s + (x.sar - mSar) ** 2, 0) / Math.max(1, m - 1));
      const tBMP = sdSar > 1e-12 ? mSar / (sdSar / Math.sqrt(m)) : 0;
      const pBMP = studentTail(tBMP, Math.max(1, m - 1));
      const meanKd = dayMeanRank.get(d) ?? (dayItems.reduce((s, x) => s + x.uRank, 0) / m);
      const zCor = corradoTsSd > 1e-12 ? meanKd / corradoTsSd : 0;
      dailyPath.push({ relDay: d, n: m, aar, caar: cumAar, tBMP, pBMP, starsBMP: starsOf(pBMP), zCorrado: zCor, pCorrado: normalTail(zCor) });
    }

    // Daily AAR Leak / Lag / Reversal Diagnostics (Chap 7 P12)
    const eventDayRec = dailyPath.find((d) => d.relDay === 0) || dailyPath.find((d) => d.relDay === 1) || null;
    const shockSign = eventDayRec ? Math.sign(eventDayRec.aar) : Math.sign(mainSummary.caar.mean);
    const preSigDays = dailyPath.filter((d) => d.relDay < 0 && d.pBMP < 0.05).map((d) => ({ relDay: d.relDay, aar: d.aar, pBMP: d.pBMP }));
    const postDriftDays = dailyPath.filter((d) => d.relDay > 1 && d.pBMP < 0.05 && Math.sign(d.aar) === shockSign).map((d) => ({ relDay: d.relDay, aar: d.aar, pBMP: d.pBMP }));
    const postRevDays = dailyPath.filter((d) => d.relDay > 1 && d.pBMP < 0.05 && Math.sign(d.aar) === -shockSign).map((d) => ({ relDay: d.relDay, aar: d.aar, pBMP: d.pBMP }));
    const pathDiagnostics = {
      preEventLeak: preSigDays.length > 0,
      preEventLeakDays: preSigDays,
      postEventDrift: postDriftDays.length > 0,
      postEventDriftDays: postDriftDays,
      reversalDetected: postRevDays.length > 0,
      reversalDays: postRevDays,
      summary: [
        preSigDays.length ? `事前信息泄露/事件日偏误信号（显著事前日: ${preSigDays.map((x) => x.relDay).join(",")}）` : "无显著事前信息泄露",
        postDriftDays.length ? `事后滞后反应/漂移（显著同向日: ${postDriftDays.map((x) => `+${x.relDay}`).join(",")}）` : null,
        postRevDays.length ? `事后情绪反转（显著反向日: ${postRevDays.map((x) => `+${x.relDay}`).join(",")}）` : null,
      ].filter(Boolean).join("；"),
    };

    // Standard sub-windows inside eventWindow
    const subWindows = {};
    for (const [lo, hi] of [[-1, 1], [0, 1], [-2, 2], [-3, 3]]) {
      if (lo >= evLo && hi <= evHi && (lo !== evLo || hi !== evHi)) {
        const subItems = eventResults.map((e) => e.windowMetrics(lo, hi)).filter(Boolean);
        if (subItems.length >= 2) subWindows[`[${lo},${hi}]`] = summarizeWindow(subItems, [lo, hi]).caar;
      }
    }

    const exportedEvents = eventResults.map((e, idx) => ({
      eventId: e.evDt ? `${e.id}_${e.evDt}` : `${e.id}_${idx + 1}`,
      id: e.id,
      ...(e.evDt ? { eventDate: e.evDt } : {}),
      car: e.mainW.car,
      bhar: e.mainW.bhar,
      scar: e.mainW.scar,
      estimationSd: Math.sqrt(e.s2),
      nEst: e.Mi,
    }));

    return {
      model: mdl,
      factors: fCols,
      nEvents: N,
      droppedShortEst,
      estWindow: [estLo, estHi],
      eventWindow: [evLo, evHi],
      ...mainSummary,
      dailyPath,
      pathDiagnostics,
      subWindows,
      eventResults: exportedEvents,
    };
  }

  // 3.8 GARCH(1,1) QML Volatility Model (Unconstrained Reparam + Multi-Start Nelder-Mead + Bollerslev-Wooldridge Sandwich SE)
  function garch11(dataset, {
    y,
    timeCol = "",
    meanModel = "constant",
    periodsPerYear = 252,
    forecastHorizon = 5,
  } = {}) {
    if (!y || !dataset?.columns?.includes(y)) fail("GARCH(1,1) 需要有效的收益率序列列 y。");
    let rows = dataset.rows;
    const tCol = timeCol && dataset.columns.includes(timeCol) ? timeCol : "";
    if (tCol) rows = rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));
    const series = rows.map((r) => asNumber(r[y])).filter(Number.isFinite);
    const Traw = series.length;
    if (Traw < 40) fail("GARCH(1,1) QML 估计需要至少 40 期观测（当前 T=" + Traw + "）。");

    // Step 1: Mean equation residuals
    const mMode = String(meanModel || "constant").toLowerCase() === "ar1" ? "ar1" : "constant";
    let mu = 0, phi = 0, eps = [];
    if (mMode === "ar1") {
      const Y1 = series.slice(1), X1 = series.slice(0, -1);
      const mFit = fitLinearCore(Y1, [X1], ["lag1"], { seType: "classical", protectedCount: 0 });
      mu = mFit.terms[0].coef;
      phi = mFit.terms[1].coef;
      eps = mFit.residuals;
    } else {
      mu = series.reduce((s, v) => s + v, 0) / Traw;
      eps = series.map((v) => v - mu);
    }
    const T = eps.length;
    const varRaw = eps.reduce((s, v) => s + v * v, 0) / T;
    if (!(varRaw > 1e-18)) fail("序列方差接近零，无法估计 GARCH(1,1)。");
    const scaleS = Math.sqrt(varRaw);
    const eScaled = eps.map((v) => v / scaleS); // unit variance scaling for numerical conditioning

    const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
    const logitFn = (p) => Math.log(Math.min(0.999999, Math.max(1e-6, p)) / (1 - Math.min(0.999999, Math.max(1e-6, p))));
    const unpack = ([e1, e2, e3]) => {
      const omega = Math.exp(Math.max(-18, Math.min(6, e1)));
      const pers = 0.9995 * sigmoid(e2);
      const share = sigmoid(e3);
      return { omega, alpha: pers * share, beta: pers * (1 - share) };
    };
    const pack = (omega, alpha, beta) => {
      const pers = Math.min(0.998, Math.max(0.01, alpha + beta));
      const share = Math.min(0.99, Math.max(0.01, alpha / pers));
      return [Math.log(Math.max(1e-7, omega)), logitFn(pers / 0.9995), logitFn(share)];
    };

    const negQllParams = (omega, alpha, beta) => {
      if (!(omega > 1e-10 && alpha >= 0 && beta >= 0 && alpha + beta < 0.9999)) return 1e18;
      let h = 1.0, nll = 0;
      const c2pi = Math.log(2 * Math.PI);
      for (let t = 0; t < T; t++) {
        if (t > 0) h = omega + alpha * eScaled[t - 1] * eScaled[t - 1] + beta * h;
        if (!(h > 1e-12) || !Number.isFinite(h)) return 1e18;
        nll += 0.5 * (c2pi + Math.log(h) + (eScaled[t] * eScaled[t]) / h);
      }
      return nll;
    };
    const objEta = (eta) => {
      const { omega, alpha, beta } = unpack(eta);
      return negQllParams(omega, alpha, beta);
    };

    // Nelder-Mead Simplex (3D)
    const nelderMead = (start, maxIt = 600, tol = 1e-10) => {
      const d = start.length;
      const simplex = [start.slice()];
      for (let i = 0; i < d; i++) {
        const v = start.slice();
        v[i] += Math.abs(v[i]) > 0.2 ? 0.25 * v[i] : 0.25;
        simplex.push(v);
      }
      let fvals = simplex.map(objEta);
      let conv = false;
      for (let iter = 0; iter < maxIt; iter++) {
        const ord = simplex.map((_, i) => i).sort((a, b) => fvals[a] - fvals[b]);
        const sOrd = ord.map((i) => simplex[i]);
        const fOrd = ord.map((i) => fvals[i]);
        for (let i = 0; i <= d; i++) { simplex[i] = sOrd[i]; fvals[i] = fOrd[i]; }
        if (Math.abs(fvals[d] - fvals[0]) < tol) { conv = true; break; }
        const cent = Array(d).fill(0);
        for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) cent[j] += simplex[i][j] / d;
        const xr = cent.map((c, j) => c + (c - simplex[d][j]));
        const fr = objEta(xr);
        if (fr < fvals[0]) {
          const xe = cent.map((c, j) => c + 2 * (xr[j] - c));
          const fe = objEta(xe);
          simplex[d] = fe < fr ? xe : xr; fvals[d] = Math.min(fe, fr);
        } else if (fr < fvals[d - 1]) {
          simplex[d] = xr; fvals[d] = fr;
        } else {
          const xc = fr < fvals[d]
            ? cent.map((c, j) => c + 0.5 * (xr[j] - c))
            : cent.map((c, j) => c + 0.5 * (simplex[d][j] - c));
          const fc = objEta(xc);
          if (fc < Math.min(fr, fvals[d])) { simplex[d] = xc; fvals[d] = fc; }
          else {
            for (let i = 1; i <= d; i++) {
              simplex[i] = simplex[0].map((v0, j) => v0 + 0.5 * (simplex[i][j] - v0));
              fvals[i] = objEta(simplex[i]);
            }
          }
        }
      }
      return { eta: simplex[0], fval: fvals[0], converged: conv };
    };

    const starts = [[0.05, 0.90], [0.10, 0.85], [0.15, 0.80], [0.05, 0.70], [0.20, 0.70], [0.02, 0.95]];
    let bestStart = pack(0.05, 0.10, 0.85), bestF = Infinity;
    for (const [a0, b0] of starts) {
      const w0 = Math.max(0.005, 1 - a0 - b0);
      const eta0 = pack(w0, a0, b0);
      const fv = objEta(eta0);
      if (fv < bestF) { bestF = fv; bestStart = eta0; }
    }
    let opt = nelderMead(bestStart, 600, 1e-10);
    const opt2 = nelderMead(opt.eta, 400, 1e-11);
    if (opt2.fval <= opt.fval) opt = opt2;
    const pScaled = unpack(opt.eta);

    // Bollerslev-Wooldridge (1992) QML Sandwich SEs in scaled (omega, alpha, beta) space
    const logLikPerObs = ([om, al, be]) => {
      const ll = new Float64Array(T);
      let h = 1.0;
      const c2pi = Math.log(2 * Math.PI);
      for (let t = 0; t < T; t++) {
        if (t > 0) h = om + al * eScaled[t - 1] * eScaled[t - 1] + be * h;
        h = Math.max(1e-12, h);
        ll[t] = -0.5 * (c2pi + Math.log(h) + (eScaled[t] * eScaled[t]) / h);
      }
      return ll;
    };
    const theta0 = [pScaled.omega, pScaled.alpha, pScaled.beta];
    const epsH = theta0.map((v) => Math.max(1e-6, 1e-4 * Math.abs(v)));
    // Per-obs score g_t (T x 3)
    const scores = Array.from({ length: T }, () => [0, 0, 0]);
    for (let j = 0; j < 3; j++) {
      const tp = theta0.slice(), tm = theta0.slice();
      tp[j] += epsH[j]; tm[j] = Math.max(1e-9, tm[j] - epsH[j]);
      const step = tp[j] - tm[j];
      const lp = logLikPerObs(tp), lm = logLikPerObs(tm);
      for (let t = 0; t < T; t++) scores[t][j] = (lp[t] - lm[t]) / step;
    }
    const Bmat = Array.from({ length: 3 }, () => [0, 0, 0]);
    for (let t = 0; t < T; t++) {
      for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) Bmat[a][b] += (scores[t][a] * scores[t][b]) / T;
    }
    for (let a = 0; a < 3; a++) for (let b = 0; b < a; b++) Bmat[a][b] = Bmat[b][a];

    // Numerical Hessian A = -(1/T) d^2 l / d theta d theta' = (1/T) d^2 (-l) / d theta d theta'
    const f0 = negQllParams(theta0[0], theta0[1], theta0[2]);
    const Amat = Array.from({ length: 3 }, () => [0, 0, 0]);
    for (let a = 0; a < 3; a++) {
      const ha = epsH[a];
      const tp = theta0.slice(), tm = theta0.slice();
      tp[a] += ha; tm[a] = Math.max(1e-9, tm[a] - ha);
      const fp = negQllParams(tp[0], tp[1], tp[2]), fm = negQllParams(tm[0], tm[1], tm[2]);
      Amat[a][a] = (fp - 2 * f0 + fm) / (ha * ha * T);
      for (let b = a + 1; b < 3; b++) {
        const hb = epsH[b];
        const tpp = theta0.slice(), tpm = theta0.slice(), tmp = theta0.slice(), tmm = theta0.slice();
        tpp[a] += ha; tpp[b] += hb;
        tpm[a] += ha; tpm[b] = Math.max(1e-9, tpm[b] - hb);
        tmp[a] = Math.max(1e-9, tmp[a] - ha); tmp[b] += hb;
        tmm[a] = Math.max(1e-9, tmm[a] - ha); tmm[b] = Math.max(1e-9, tmm[b] - hb);
        const val = (negQllParams(...tpp) - negQllParams(...tpm) - negQllParams(...tmp) + negQllParams(...tmm)) / (4 * ha * hb * T);
        Amat[a][b] = val; Amat[b][a] = val;
      }
    }
    let seScaled = [NaN, NaN, NaN];
    try {
      const invA = invert(Amat);
      const Vqml = matMul(matMul(invA, Bmat), invA);
      seScaled = [0, 1, 2].map((j) => Math.sqrt(Math.max(0, Vqml[j][j] / T)));
    } catch {
      try {
        const invB = invert(Bmat);
        seScaled = [0, 1, 2].map((j) => Math.sqrt(Math.max(0, invB[j][j] / T)));
      } catch {}
    }

    // Rescale back to original return variance units
    const omega = pScaled.omega * varRaw;
    const alpha = pScaled.alpha;
    const beta = pScaled.beta;
    const seOmega = seScaled[0] * varRaw, seAlpha = seScaled[1], seBeta = seScaled[2];
    const persistence = alpha + beta;
    const halfLifePeriods = persistence > 0 && persistence < 1 ? Math.log(0.5) / Math.log(persistence) : Infinity;

    // Conditional variance path & standardized residuals z_t
    const hPath = new Float64Array(T);
    hPath[0] = varRaw;
    for (let t = 1; t < T; t++) hPath[t] = omega + alpha * eps[t - 1] * eps[t - 1] + beta * hPath[t - 1];
    const zStd = eps.map((e, t) => e / Math.sqrt(Math.max(1e-18, hPath[t])));
    const zSq = zStd.map((z) => z * z);

    // Post-estimation LB-Q(6) on z^2 & ARCH-LM(4) on z
    const mLb = Math.min(6, Math.max(1, Math.floor(T / 5)));
    const muZ2 = zSq.reduce((s, v) => s + v, 0) / T;
    const denZ2 = zSq.reduce((s, v) => s + (v - muZ2) ** 2, 0);
    let qSum = 0;
    for (let k = 1; k <= mLb; k++) {
      let num = 0;
      for (let t = k; t < T; t++) num += (zSq[t] - muZ2) * (zSq[t - k] - muZ2);
      const rk = denZ2 > 1e-18 ? num / denZ2 : 0;
      qSum += (rk * rk) / (T - k);
    }
    const lbStat = T * (T + 2) * qSum;
    const lbP = chiSquareTail(lbStat, mLb);
    let archP = 1, archStat = 0;
    try {
      const pA = 4, tEff = T - pA;
      const yA = zSq.slice(pA);
      const xA = Array.from({ length: pA }, (_, lag) => Array.from({ length: tEff }, (_, i) => zSq[pA + i - (lag + 1)]));
      const aux = fitLinearCore(yA, xA, ["l1", "l2", "l3", "l4"], { seType: "classical", protectedCount: 0 });
      archStat = tEff * aux.r2;
      archP = chiSquareTail(archStat, pA);
    } catch {}

    const logLik = -(opt.fval + T * Math.log(scaleS));
    const nParams = mMode === "ar1" ? 5 : 4;
    const aic = -2 * logLik + 2 * nParams;
    const bic = -2 * logLik + nParams * Math.log(T);
    const ppy = Math.max(1, Number(periodsPerYear) || 252);
    const uncondVar = persistence < 0.9999 ? omega / (1 - persistence) : varRaw;
    const hNext1 = omega + alpha * eps[T - 1] * eps[T - 1] + beta * hPath[T - 1];
    const H = Math.max(1, Math.min(30, Math.trunc(Number(forecastHorizon) || 5)));
    const forecastVolAnnPct = Array.from({ length: H }, (_, k) => {
      const hk = uncondVar + Math.pow(persistence, k) * (hNext1 - uncondVar);
      return Number((Math.sqrt(Math.max(0, hk) * ppy) * 100).toFixed(3));
    });
    const sig1d = Math.sqrt(Math.max(0, hNext1));
    const condMean1 = mMode === "ar1" ? mu + phi * series[Traw - 1] : mu;
    const toStat = (v, se) => {
      const t = Number.isFinite(se) && se > 1e-15 ? v / se : NaN;
      const p = Number.isFinite(t) ? normalTail(t) : NaN;
      return { t, p, stars: starsOf(p) };
    };
    const stOm = toStat(omega, seOmega), stAl = toStat(alpha, seAlpha), stBe = toStat(beta, seBeta);

    return {
      n: T,
      converged: opt.converged,
      meanModel: mMode,
      params: {
        mu, ...(mMode === "ar1" ? { phi } : {}),
        omega, alpha, beta,
        se: { omega: seOmega, alpha: seAlpha, beta: seBeta },
        t: { omega: stOm.t, alpha: stAl.t, beta: stBe.t },
        p: { omega: stOm.p, alpha: stAl.p, beta: stBe.p },
      },
      persistence: Number(persistence.toFixed(6)),
      stationary: persistence < 1,
      halfLifePeriods: Number.isFinite(halfLifePeriods) ? Number(halfLifePeriods.toFixed(2)) : null,
      unconditionalVolAnnPct: Number((Math.sqrt(Math.max(0, uncondVar) * ppy) * 100).toFixed(3)),
      latestCondVolAnnPct: Number((Math.sqrt(Math.max(0, hPath[T - 1]) * ppy) * 100).toFixed(3)),
      logLik: Number(logLik.toFixed(4)),
      aic: Number(aic.toFixed(4)),
      bic: Number(bic.toFixed(4)),
      stdResidDiagnostics: {
        ljungBoxSq: { lags: mLb, stat: Number(lbStat.toFixed(4)), p: Number(lbP.toFixed(5)) },
        archLm: { lags: 4, stat: Number(archStat.toFixed(4)), p: Number(archP.toFixed(5)) },
        clusteringAbsorbed: lbP >= 0.05 && archP >= 0.05,
      },
      forecastVolAnnPct,
      condMean1d: Number(condMean1.toFixed(8)),
      var1d95Pct: Number(((condMean1 - 1.644854 * sig1d) * 100).toFixed(4)),
      var1d99Pct: Number(((condMean1 - 2.326348 * sig1d) * 100).toFixed(4)),
    };
  }

  // 3.9 Engle-Granger (1987) Cointegration (Exact MacKinnon 2010 Response Surface) + Error Correction Model (ECM)
  const MACKINNON_2010_C = {
    1: { p1: [-3.43035, -6.5393, -16.786, -79.433], p5: [-2.86154, -2.8903, -4.234, -40.04], p10: [-2.56677, -1.5384, -2.809, 0] },
    2: { p1: [-3.89644, -10.9519, -33.527, 0], p5: [-3.33613, -6.1101, -6.823, 0], p10: [-3.04445, -4.2412, -2.720, 0] },
    3: { p1: [-4.29374, -14.4354, -33.195, 47.433], p5: [-3.74066, -8.5632, -10.852, 27.982], p10: [-3.45218, -6.2143, -3.718, 0] },
    4: { p1: [-4.64332, -18.1031, -37.972, 0], p5: [-4.09600, -11.2349, -11.175, 0], p10: [-3.81020, -8.3931, -4.137, 0] },
    5: { p1: [-4.95756, -21.8883, -45.142, 0], p5: [-4.41519, -14.0405, -12.575, 0], p10: [-4.13157, -10.7417, -3.784, 0] },
    6: { p1: [-5.24568, -25.6688, -57.737, 88.639], p5: [-4.70693, -16.9178, -17.492, 60.007], p10: [-4.42501, -13.1875, -5.104, 27.877] },
  };
  const MACKINNON_2010_CT = {
    1: { p1: [-3.95877, -9.0531, -28.428, -134.155], p5: [-3.41049, -4.3904, -9.036, -45.374], p10: [-3.12705, -2.5856, -3.925, -22.380] },
    2: { p1: [-4.32762, -15.4387, -35.679, 0], p5: [-3.78057, -9.5106, -12.074, 0], p10: [-3.49631, -7.0815, -7.538, 21.892] },
    3: { p1: [-4.66305, -18.7688, -49.793, 104.244], p5: [-4.11890, -11.8922, -19.031, 77.332], p10: [-3.83511, -9.0723, -8.504, 35.403] },
    4: { p1: [-4.96940, -22.4694, -52.599, 51.314], p5: [-4.42871, -14.5876, -18.228, 39.647], p10: [-4.14633, -11.2500, -9.873, 54.109] },
    5: { p1: [-5.25276, -26.2183, -59.631, 50.646], p5: [-4.71537, -17.3569, -22.660, 91.359], p10: [-4.43422, -13.6078, -10.238, 76.781] },
    6: { p1: [-5.51727, -29.9760, -75.222, 202.253], p5: [-4.98228, -20.3050, -25.224, 132.030], p10: [-4.70233, -16.1253, -9.836, 94.272] },
  };
  function macKinnonCrit(nVars, T, trend = "c") {
    const k = Math.max(1, Math.min(6, Math.trunc(nVars)));
    const tbl = trend === "ct" ? MACKINNON_2010_CT[k] : MACKINNON_2010_C[k];
    const ev = ([b0, b1, b2, b3]) => b0 + b1 / T + b2 / (T * T) + b3 / (T * T * T);
    return { crit1Pct: Number(ev(tbl.p1).toFixed(4)), crit5Pct: Number(ev(tbl.p5).toFixed(4)), crit10Pct: Number(ev(tbl.p10).toFixed(4)) };
  }

  function cointegration(dataset, {
    y,
    x = [],
    timeCol = "",
    trend = "c",
    maxLag = null,
    ecmLags = 2,
  } = {}) {
    const xCols = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
    if (!y || !xCols.length) fail("Engle-Granger 协整检验需要 y 与至少 1 个解释序列 x。");
    const nVars = 1 + xCols.length;
    if (nVars > 6) fail("Engle-Granger MacKinnon (2010) 响应面临界值最多支持 6 个序列（y + 5 个 x）。");
    const tr = String(trend || "c").toLowerCase() === "ct" ? "ct" : "c";
    const req = [y, ...xCols];
    if (req.some((c) => !dataset?.columns?.includes(c))) fail("协整检验引用的字段不存在。");

    let rows = dataset.rows;
    const tCol = timeCol && dataset.columns.includes(timeCol) ? timeCol : "";
    if (tCol) rows = rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));
    const { mat } = extractCompleteRows({ ...dataset, rows }, req, [], 0);
    const T = mat.length;
    if (T < 25) fail("Engle-Granger 协整检验需要至少 25 期完整观测（当前 T=" + T + "）。");

    const Y = mat.map((r) => r[0]);
    const Xs = xCols.map((_, j) => mat.map((r) => r[j + 1]));

    // Helper: ADF test with constant on a 1D series (P1-3 fix: common-sample AIC for exact scale invariance)
    const runAdf1D = (ser, withTrend = false) => {
      const nS = ser.length;
      const dSer = [];
      for (let t = 1; t < nS; t++) dSer.push(ser[t] - ser[t - 1]);
      const lim = Math.min(8, Math.max(0, Math.floor(12 * Math.pow(nS / 100, 0.25))));
      let maxFeasP = 0;
      for (let p = 0; p <= lim; p++) if (dSer.length - p >= p + 6) maxFeasP = p;
      const tCommon = dSer.length - maxFeasP;
      let chosenP = 0, bestCommonAic = Infinity;
      for (let p = 0; p <= maxFeasP; p++) {
        const yA = dSer.slice(maxFeasP);
        const lag1 = Array.from({ length: tCommon }, (_, i) => ser[maxFeasP + i]);
        const dLags = Array.from({ length: p }, (_, k) => Array.from({ length: tCommon }, (_, i) => dSer[maxFeasP + i - (k + 1)]));
        const extra = withTrend ? [Array.from({ length: tCommon }, (_, i) => i + 1)] : [];
        try {
          const fC = fitLinearCore(yA, [lag1, ...dLags, ...extra], ["y_lag1", ...dLags.map((_, k) => "dy" + (k + 1)), ...(withTrend ? ["trend"] : [])], { seType: "classical", protectedCount: 1 });
          const aicC = tCommon * Math.log(Math.max(1e-30, fC.sse / tCommon)) + 2 * (p + (withTrend ? 3 : 2));
          if (aicC < bestCommonAic) { bestCommonAic = aicC; chosenP = p; }
        } catch {}
      }
      try {
        const tEff = dSer.length - chosenP;
        const yA = dSer.slice(chosenP);
        const lag1 = Array.from({ length: tEff }, (_, i) => ser[chosenP + i]);
        const dLags = Array.from({ length: chosenP }, (_, k) => Array.from({ length: tEff }, (_, i) => dSer[chosenP + i - (k + 1)]));
        const extra = withTrend ? [Array.from({ length: tEff }, (_, i) => i + 1)] : [];
        const f = fitLinearCore(yA, [lag1, ...dLags, ...extra], ["y_lag1", ...dLags.map((_, k) => "dy" + (k + 1)), ...(withTrend ? ["trend"] : [])], { seType: "classical", protectedCount: 1 });
        const aic = tEff * Math.log(Math.max(1e-30, f.sse / tEff)) + 2 * (chosenP + (withTrend ? 3 : 2));
        const cv = macKinnonCrit(1, tEff, withTrend ? "ct" : "c");
        return { lags: chosenP, nEff: tEff, tauStat: Number(f.xTerm.t.toFixed(4)), ...cv, stationaryAt5Pct: f.xTerm.t < cv.crit5Pct, aic };
      } catch {
        return null;
      }
    };

    // Step 0: Unit-root I(1) pre-check on levels and first differences
    const unitRootPreCheck = req.map((col, idx) => {
      const ser = idx === 0 ? Y : Xs[idx - 1];
      const diff = [];
      for (let t = 1; t < ser.length; t++) diff.push(ser[t] - ser[t - 1]);
      const lvl = runAdf1D(ser, tr === "ct");
      const dif = runAdf1D(diff, false);
      return {
        field: col,
        levelTau: lvl?.tauStat ?? null, levelCrit5Pct: lvl?.crit5Pct ?? null, levelStationary5Pct: Boolean(lvl?.stationaryAt5Pct),
        diffTau: dif?.tauStat ?? null, diffCrit5Pct: dif?.crit5Pct ?? null, diffStationary5Pct: Boolean(dif?.stationaryAt5Pct),
        isI1: Boolean(lvl && !lvl.stationaryAt5Pct && dif && dif.stationaryAt5Pct),
      };
    });

    // Step 1: Long-run cointegrating OLS
    const step1X = tr === "ct" ? [...Xs, Array.from({ length: T }, (_, i) => i + 1)] : Xs;
    const step1Names = tr === "ct" ? [...xCols, "trend"] : xCols;
    const cointFit = fitLinearCore(Y, step1X, step1Names, { seType: "hac", protectedCount: xCols.length });
    const uHat = cointFit.residuals;

    // Step 2: Zero-intercept residual ADF test (P1-3 fix: common-sample AIC for scale invariance, then refit on full sample)
    const du = [];
    for (let t = 1; t < T; t++) du.push(uHat[t] - uHat[t - 1]);
    const autoMaxP = Math.min(8, Math.max(0, Math.floor(12 * Math.pow(T / 100, 0.25))));
    const pCap = maxLag != null && Number.isInteger(Number(maxLag)) && Number(maxLag) >= 0 ? Math.min(8, Number(maxLag)) : autoMaxP;
    const fitEgAt = (p, startIdx) => {
      const tEff = du.length - startIdx;
      if (tEff < p + 5) return null;
      const yR = du.slice(startIdx);
      const colsR = [
        Array.from({ length: tEff }, (_, i) => uHat[startIdx + i]),
        ...Array.from({ length: p }, (_, k) => Array.from({ length: tEff }, (_, i) => du[startIdx + i - (k + 1)])),
      ];
      const kR = colsR.length;
      const G = Array.from({ length: kR }, () => Array(kR).fill(0));
      const rhs = Array(kR).fill(0);
      for (let i = 0; i < tEff; i++) {
        for (let a = 0; a < kR; a++) {
          rhs[a] += colsR[a][i] * yR[i];
          for (let b = a; b < kR; b++) G[a][b] += colsR[a][i] * colsR[b][i];
        }
      }
      for (let a = 0; a < kR; a++) for (let b = 0; b < a; b++) G[a][b] = G[b][a];
      const invG = invert(G);
      const bR = invG.map((row) => dot(row, rhs));
      let sseR = 0;
      for (let i = 0; i < tEff; i++) {
        let pr = 0;
        for (let a = 0; a < kR; a++) pr += colsR[a][i] * bR[a];
        sseR += (yR[i] - pr) ** 2;
      }
      const s2 = sseR / Math.max(1, tEff - kR);
      const seGam = Math.sqrt(Math.max(1e-18, invG[0][0] * s2));
      const tauStat = bR[0] / seGam;
      const aic = tEff * Math.log(Math.max(1e-30, sseR / tEff)) + 2 * kR;
      return { lags: p, nEff: tEff, gamma: bR[0], se: seGam, tauStat, aic };
    };
    let maxFeasEg = 0;
    for (let p = 0; p <= pCap; p++) if (du.length - p >= p + 5) maxFeasEg = p;
    let chosenEgP = 0, bestEgAic = Infinity;
    for (let p = 0; p <= maxFeasEg; p++) {
      try {
        const resC = fitEgAt(p, maxFeasEg);
        if (resC && resC.aic < bestEgAic) { bestEgAic = resC.aic; chosenEgP = p; }
      } catch {}
    }
    let bestEg = null;
    try {
      const fullRes = fitEgAt(chosenEgP, chosenEgP);
      if (fullRes) {
        const cv = macKinnonCrit(nVars, fullRes.nEff, tr);
        bestEg = {
          ...fullRes,
          ...cv,
          cointegratedAt1Pct: fullRes.tauStat < cv.crit1Pct,
          cointegratedAt5Pct: fullRes.tauStat < cv.crit5Pct,
          cointegratedAt10Pct: fullRes.tauStat < cv.crit10Pct,
        };
      }
    } catch {}
    if (!bestEg) fail("残差 ADF 协整检验无法收敛。");

    // Step 3: Error Correction Model (ECM)
    let ecm = null;
    try {
      const q = Math.max(1, Math.min(6, Math.trunc(Number(ecmLags) || 2)));
      const dY = [], dXs = xCols.map(() => []);
      for (let t = 1; t < T; t++) {
        dY.push(Y[t] - Y[t - 1]);
        for (let j = 0; j < xCols.length; j++) dXs[j].push(Xs[j][t] - Xs[j][t - 1]);
      }
      const start = q;
      const tEcm = dY.length - start;
      if (tEcm >= (1 + q + (q + 1) * xCols.length) + 4) {
        const yEcm = dY.slice(start);
        const ecmCols = [Array.from({ length: tEcm }, (_, i) => uHat[start + i])]; // u_{t-1}
        const ecmNames = ["ECT_lag1"];
        for (let l = 1; l <= q; l++) {
          ecmCols.push(Array.from({ length: tEcm }, (_, i) => dY[start + i - l]));
          ecmNames.push(`d_${y}_L${l}`);
        }
        for (let j = 0; j < xCols.length; j++) {
          for (let l = 0; l <= q; l++) {
            ecmCols.push(Array.from({ length: tEcm }, (_, i) => dXs[j][start + i - l]));
            ecmNames.push(l === 0 ? `d_${xCols[j]}` : `d_${xCols[j]}_L${l}`);
          }
        }
        const ecmFit = fitLinearCore(yEcm, ecmCols, ecmNames, { seType: "hac", protectedCount: 1 });
        const ect = ecmFit.terms.find((tm) => tm.name === "ECT_lag1");
        const aEc = ect.coef;
        const stable = aEc < 0 && aEc > -1;
        const halfLifePeriods = stable ? Number((Math.log(0.5) / Math.log(1 + aEc)).toFixed(2)) : null;
        ecm = {
          n: ecmFit.n,
          r2: ecmFit.r2,
          adjustedR2: ecmFit.adjustedR2,
          ectTerm: ect,
          errorCorrecting: stable,
          halfLifePeriods,
          terms: ecmFit.terms,
        };
      }
    } catch {}

    return {
      n: T,
      nVariables: nVars,
      trend: tr,
      allI1Verified: unitRootPreCheck.every((u) => u.isI1),
      unitRootPreCheck,
      cointegratingReg: { r2: cointFit.r2, adjustedR2: cointFit.adjustedR2, terms: cointFit.terms },
      egTest: {
        lags: bestEg.lags, nEff: bestEg.nEff, gamma: bestEg.gamma, tauStat: bestEg.tauStat,
        crit1Pct: bestEg.crit1Pct, crit5Pct: bestEg.crit5Pct, crit10Pct: bestEg.crit10Pct,
        cointegratedAt1Pct: bestEg.cointegratedAt1Pct,
        cointegratedAt5Pct: bestEg.cointegratedAt5Pct,
        cointegratedAt10Pct: bestEg.cointegratedAt10Pct,
      },
      ...(ecm ? { ecm } : {}),
    };
  }

  // Multivariate Johansen (1988, 1991 Econometrica) ML Cointegration Rank Test (Trace & Max-Eigenvalue) + VECM Cointegrating Vector
  function johansenCointegration(dataset, {
    vars = [],
    y = "",
    x = [],
    timeCol = "",
    lags = 2,
    detTrend = "constant",
  } = {}) {
    const rawVars = Array.isArray(vars) && vars.length >= 2
      ? vars
      : [y, ...(Array.isArray(x) ? x : x ? [x] : [])];
    const vCols = [...new Set(rawVars.map((s) => String(s || "").trim()).filter(Boolean))];
    const K = vCols.length;
    if (K < 2 || K > 6) fail("Johansen 多变量协整检验需要 2 至 6 个内生时间序列字段（vars）。");
    if (vCols.some((c) => !dataset?.columns?.includes(c))) fail("Johansen 协整检验引用的字段不存在。");

    let rows = dataset.rows;
    const tCol = timeCol && dataset.columns.includes(timeCol) ? timeCol : "";
    if (tCol) rows = rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));
    const { mat } = extractCompleteRows({ ...dataset, rows }, vCols, [], 0);
    const T = mat.length;
    const pVec = Math.max(1, Math.min(6, Math.trunc(Number(lags) || 2)));
    const tEff = T - pVec;
    if (tEff < K * pVec + 12) fail(`Johansen 协整检验有效样本不足（当前 T_eff=${tEff}，建议至少 ${K * pVec + 12} 期）。`);

    const detMode = String(detTrend || "constant").toLowerCase();
    const withTrend = detMode === "trend" || detMode === "ct";
    const withConst = detMode !== "none";

    // Build dY_t (t = pVec .. T-1), Y_{t-1}, and short-run regressors Z_t = [1, (t), dY_{t-1}, ..., dY_{t-(pVec-1)}]
    const dYall = Array.from({ length: T - 1 }, (_, t) =>
      Array.from({ length: K }, (_, k) => mat[t + 1][k] - mat[t][k])
    );
    const Y0 = Array.from({ length: tEff }, (_, i) => dYall[pVec - 1 + i]); // tEff x K
    const Y1 = Array.from({ length: tEff }, (_, i) => mat[pVec - 1 + i].slice()); // Y_{t-1}, tEff x K

    const zCols = [];
    if (withConst) zCols.push(Array(tEff).fill(1));
    if (withTrend) zCols.push(Array.from({ length: tEff }, (_, i) => i + 1));
    for (let l = 1; l < pVec; l++) {
      for (let k = 0; k < K; k++) {
        zCols.push(Array.from({ length: tEff }, (_, i) => dYall[pVec - 1 + i - l][k]));
      }
    }

    // FWL concentrate out short-run dynamics Z_t from Y0 and Y1 -> R0, R1 (tEff x K)
    const residualizeMat = (M) => {
      if (!zCols.length) return M.map((r) => r.slice());
      const qZ = zCols.length;
      const ZtZ = Array.from({ length: qZ }, () => Array(qZ).fill(0));
      for (let i = 0; i < tEff; i++) {
        for (let a = 0; a < qZ; a++) {
          const za = zCols[a][i];
          for (let b = a; b < qZ; b++) ZtZ[a][b] += za * zCols[b][i];
        }
      }
      for (let a = 0; a < qZ; a++) for (let b = 0; b < a; b++) ZtZ[a][b] = ZtZ[b][a];
      const invZtZ = invert(ZtZ);
      const R = Array.from({ length: tEff }, () => Array(K).fill(0));
      for (let k = 0; k < K; k++) {
        const Zty = Array(qZ).fill(0);
        for (let i = 0; i < tEff; i++) {
          const yik = M[i][k];
          for (let a = 0; a < qZ; a++) Zty[a] += zCols[a][i] * yik;
        }
        const gamma = invZtZ.map((row) => dot(row, Zty));
        for (let i = 0; i < tEff; i++) {
          let fit = 0;
          for (let a = 0; a < qZ; a++) fit += zCols[a][i] * gamma[a];
          R[i][k] = M[i][k] - fit;
        }
      }
      return R;
    };

    const R0 = residualizeMat(Y0);
    const R1 = residualizeMat(Y1);
    const crossCov = (A, B) => {
      const S = Array.from({ length: K }, () => Array(K).fill(0));
      for (let i = 0; i < tEff; i++) {
        for (let a = 0; a < K; a++) {
          const av = A[i][a];
          for (let b = 0; b < K; b++) S[a][b] += av * B[i][b];
        }
      }
      for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) S[a][b] /= tEff;
      return S;
    };

    const S00 = crossCov(R0, R0);
    const S11 = crossCov(R1, R1);
    const S01 = crossCov(R0, R1);
    const S10 = crossCov(R1, R0);

    // Solve generalized eigenproblem |lambda * S11 - S10 * S00^{-1} * S01| = 0 via symmetric Cholesky transform
    const invS00 = invert(S00);
    const Mmid = matMul(matMul(S10, invS00), S01);
    const L11 = choleskyLower(S11);
    const invL11 = invert(L11);
    const invL11T = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => invL11[j][i]));
    const AsymRaw = matMul(matMul(invL11, Mmid), invL11T);
    const Asym = Array.from({ length: K }, (_, i) =>
      Array.from({ length: K }, (_, j) => 0.5 * (AsymRaw[i][j] + AsymRaw[j][i]))
    );
    const eig = jacobiEigenSymmetric(Asym, 1e-13, 200);
    const order = Array.from({ length: K }, (_, i) => i).sort((a, b) => eig.values[b] - eig.values[a]);
    const lambdas = order.map((idx) => Math.max(0, Math.min(0.999999, eig.values[idx])));

    // Recover raw cointegrating eigenvectors V = (L11')^{-1} * U
    const rawVecs = order.map((colIdx) => {
      const u = Array.from({ length: K }, (_, r) => eig.vectors[r][colIdx]);
      const v = invL11T.map((row) => dot(row, u));
      const scale0 = Math.abs(v[0]) > 1e-12 ? v[0] : 1;
      return v.map((val) => val / scale0);
    });

    // Osterwald-Lenum (1992) / MacKinnon-Haug-Michelis (1999) Case 3 (unrestricted constant) & Case 4 (trend) 5% / 1% critical values indexed by m = K - r (1..6)
    const TRACE_CV5_C = { 1: 3.84, 2: 15.49, 3: 29.80, 4: 47.86, 5: 69.82, 6: 95.75 };
    const TRACE_CV1_C = { 1: 6.63, 2: 19.94, 3: 35.46, 4: 54.68, 5: 77.82, 6: 104.96 };
    const MAX_CV5_C   = { 1: 3.84, 2: 14.26, 3: 21.13, 4: 27.58, 5: 33.88, 6: 40.08 };
    const MAX_CV1_C   = { 1: 6.63, 2: 18.52, 3: 25.86, 4: 32.72, 5: 39.37, 6: 45.87 };
    const TRACE_CV5_T = { 1: 3.84, 2: 18.40, 3: 35.01, 4: 55.25, 5: 79.34, 6: 107.35 };
    const TRACE_CV1_T = { 1: 6.63, 2: 23.15, 3: 41.08, 4: 62.52, 5: 87.77, 6: 116.98 };
    const MAX_CV5_T   = { 1: 3.84, 2: 17.15, 3: 24.25, 4: 30.82, 5: 37.16, 6: 43.42 };
    const MAX_CV1_T   = { 1: 6.63, 2: 21.75, 3: 29.26, 4: 36.19, 5: 42.86, 6: 49.41 };

    const traceStats = [];
    const maxEigenStats = [];
    let rankTrace5Pct = 0;
    let sequentialBroken = false;
    for (let r = 0; r < K; r++) {
      const mDim = K - r;
      let trSum = 0;
      for (let j = r; j < K; j++) trSum += -tEff * Math.log(Math.max(1e-12, 1 - lambdas[j]));
      const mxVal = -tEff * Math.log(Math.max(1e-12, 1 - lambdas[r]));
      const trCv5 = withTrend ? TRACE_CV5_T[mDim] : TRACE_CV5_C[mDim];
      const trCv1 = withTrend ? TRACE_CV1_T[mDim] : TRACE_CV1_C[mDim];
      const mxCv5 = withTrend ? MAX_CV5_T[mDim] : MAX_CV5_C[mDim];
      const mxCv1 = withTrend ? MAX_CV1_T[mDim] : MAX_CV1_C[mDim];
      const rejTr5 = trSum > trCv5;
      if (!sequentialBroken && rejTr5) rankTrace5Pct = r + 1;
      else sequentialBroken = true;
      traceStats.push({
        nullRankAtMost: r,
        eigenvalue: Number(lambdas[r].toFixed(6)),
        traceStat: Number(trSum.toFixed(4)),
        crit5Pct: trCv5,
        crit1Pct: trCv1,
        rejectAt5Pct: rejTr5,
        rejectAt1Pct: trSum > trCv1,
      });
      maxEigenStats.push({
        nullRank: r,
        altRank: r + 1,
        eigenvalue: Number(lambdas[r].toFixed(6)),
        maxEigenStat: Number(mxVal.toFixed(4)),
        crit5Pct: mxCv5,
        crit1Pct: mxCv1,
        rejectAt5Pct: mxVal > mxCv5,
        rejectAt1Pct: mxVal > mxCv1,
      });
    }

    // Loading / adjustment speed vector alpha_1 = S01 * beta_1 / (beta_1' * S11 * beta_1)
    const beta1 = rawVecs[0];
    const s11b = S11.map((row) => dot(row, beta1));
    const denomB = Math.max(1e-15, dot(beta1, s11b));
    const alpha1 = S01.map((row) => Number((dot(row, beta1) / denomB).toFixed(6)));
    const cointegratingVector = Object.fromEntries(vCols.map((c, idx) => [c, Number(beta1[idx].toFixed(6))]));
    const adjustmentLoading = Object.fromEntries(vCols.map((c, idx) => [c, alpha1[idx]]));

    return {
      method: "Johansen (1988, 1991) ML Multivariate Cointegration Test",
      vars: vCols,
      n: T,
      nEffective: tEff,
      lags: pVec,
      detTrend: withTrend ? "trend" : (withConst ? "constant" : "none"),
      eigenvalues: lambdas.map((v) => Number(v.toFixed(6))),
      cointegrationRank: rankTrace5Pct,
      cointegratedAt5Pct: rankTrace5Pct >= 1 && rankTrace5Pct < K,
      fullRankStationary: rankTrace5Pct === K,
      traceStats,
      maxEigenStats,
      cointegratingVector,
      adjustmentLoading,
    };
  }

  // 3.11 Regression Discontinuity Design (Sharp & Fuzzy RDD, IK/CCT Plug-in Bandwidth, Multi-BW Sensitivity, McCrary Density Test)
  function rddEstimate(dataset, {
    y,
    x,
    xCol = "",
    cutoff = 0,
    treatCol = "",
    bandwidth = null,
    poly = 1,
    kernel = "triangular",
    controls = [],
    clusterCol = "",
    seType = "hc1",
    bwMultipliers = [0.5, 0.75, 1.0, 1.25, 1.5],
  } = {}) {
    const runCol = String(x || xCol || "").trim();
    const yCol = String(y || "").trim();
    const dCol = String(treatCol || "").trim();
    const cList = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clCol = Array.isArray(clusterCol) ? String(clusterCol[0] || "").trim() : String(clusterCol || "").trim();
    const c0 = Number(cutoff) || 0;
    const pOrder = Math.trunc(Number(poly)) === 2 ? 2 : 1;
    const kern = String(kernel || "triangular").toLowerCase().startsWith("u") ? "uniform" : "triangular";

    if (!yCol || !runCol) fail("断点回归 (RDD) 需要指定因变量 y 与驱动变量 x（running variable）。");
    const reqNum = [yCol, runCol, ...(dCol ? [dCol] : []), ...cList];
    if (reqNum.some((c) => !dataset?.columns?.includes(c))) fail("断点回归引用的字段不存在。");
    if (clCol && !dataset?.columns?.includes(clCol)) fail("断点回归聚类字段不存在：" + clCol);

    const effSe = (() => {
      const st = String(seType || (clCol ? "cluster" : "hc1")).trim().toLowerCase();
      if (st === "cluster" && clCol) return "cluster";
      if (st === "classical" || st === "ols") return "classical";
      return "hc1";
    })();

    const { mat, extras } = extractCompleteRows(dataset, reqNum, clCol ? [clCol] : [], 0);
    const N = mat.length;
    if (N < 20) fail("断点回归完整观测不足（当前 N=" + N + "，至少需 20 条）。");

    const Yall = mat.map((r) => r[0]);
    const Rall = mat.map((r) => r[1] - c0);
    const Dall = dCol ? mat.map((r) => r[2]) : null;
    const cStart = dCol ? 3 : 2;
    const Call = cList.map((_, j) => mat.map((r) => r[cStart + j]));
    const Gcall = clCol ? extras.map((e) => e[0]) : null;

    const leftIdx = [], rightIdx = [];
    for (let i = 0; i < N; i++) {
      if (Rall[i] < 0) leftIdx.push(i);
      else rightIdx.push(i);
    }
    if (leftIdx.length < pOrder + 4 || rightIdx.length < pOrder + 4) {
      fail(`断点 c=${c0} 两侧观测不足（左侧 ${leftIdx.length}，右侧 ${rightIdx.length}）。`);
    }

    // Check whether treatCol actually implies Fuzzy RDD (imperfect compliance around cutoff)
    let isFuzzy = false;
    if (Dall) {
      let mismatch = 0;
      for (let i = 0; i < N; i++) {
        const z = Rall[i] >= 0 ? 1 : 0;
        if (Math.abs(Dall[i] - z) > 1e-9) mismatch++;
      }
      isFuzzy = mismatch > 0;
    }

    // Running variable spread & side extents
    const rMean = Rall.reduce((s, v) => s + v, 0) / N;
    const rSd = Math.sqrt(Rall.reduce((s, v) => s + (v - rMean) ** 2, 0) / Math.max(1, N - 1)) || 1;
    const absLeftSorted = leftIdx.map((i) => -Rall[i]).sort((a, b) => a - b);
    const absRightSorted = rightIdx.map((i) => Rall[i]).sort((a, b) => a - b);
    const minNeededPerSide = Math.max(pOrder + 5, 8);
    const minValidH = Math.max(
      absLeftSorted[Math.min(absLeftSorted.length - 1, minNeededPerSide - 1)] * 1.05,
      absRightSorted[Math.min(absRightSorted.length - 1, minNeededPerSide - 1)] * 1.05,
      1e-6
    );
    const maxSideH = Math.max(absLeftSorted[absLeftSorted.length - 1], absRightSorted[absRightSorted.length - 1]);

    // IK (2012) / CCT-style MSE-optimal plug-in bandwidth selector
    const selectOptimalBandwidth = () => {
      const h1 = Math.max(minValidH, 1.84 * rSd * Math.pow(N, -0.2));
      const inL1 = leftIdx.filter((i) => -Rall[i] <= h1);
      const inR1 = rightIdx.filter((i) => Rall[i] <= h1);
      let fHat = (inL1.length + inR1.length) / (2 * N * h1);
      if (!(fHat > 1e-10)) {
        // Silverman Gaussian KDE fallback at r = 0
        const hKde = Math.max(1e-6, 1.06 * rSd * Math.pow(N, -0.2));
        let ks = 0;
        for (let i = 0; i < N; i++) ks += normPdf(Rall[i] / hKde);
        fHat = Math.max(1e-8, ks / (N * hKde));
      }
      const sideVar = (idxs) => {
        const use = idxs.length >= 6 ? idxs : (idxs === inL1 ? leftIdx : rightIdx);
        const m = use.reduce((s, i) => s + Yall[i], 0) / use.length;
        return use.reduce((s, i) => s + (Yall[i] - m) ** 2, 0) / Math.max(1, use.length - 1);
      };
      const s2L = Math.max(1e-10, sideVar(inL1));
      const s2R = Math.max(1e-10, sideVar(inR1));

      // Estimate 2nd derivative m'' on each side via cubic polynomial within pilot window h2
      const h2 = Math.min(maxSideH, Math.max(minValidH * 1.5, 2.5 * h1));
      const fitCurvature = (sideAll) => {
        let sub = sideAll.filter((i) => Math.abs(Rall[i]) <= h2);
        if (sub.length < 12) sub = sideAll;
        const rSub = sub.map((i) => Rall[i]);
        const ySub = sub.map((i) => Yall[i]);
        const scaleR = Math.max(...rSub.map(Math.abs), 1e-6);
        const u1 = rSub.map((v) => v / scaleR);
        const u2 = u1.map((v) => v * v);
        const u3 = u1.map((v) => v * v * v);
        try {
          const fit = fitLinearCore(ySub, [u1, u2, u3], ["u1", "u2", "u3"], { seType: "classical", protectedCount: 0 });
          const b2 = fit.terms.find((t) => t.name === "u2")?.coef || 0;
          return (2 * b2) / (scaleR * scaleR);
        } catch {
          return 0;
        }
      };
      const m2L = fitCurvature(leftIdx);
      const m2R = fitCurvature(rightIdx);
      const nL2 = Math.max(1, leftIdx.filter((i) => -Rall[i] <= h2).length);
      const nR2 = Math.max(1, rightIdx.filter((i) => Rall[i] <= h2).length);
      const regTerm = (3 * s2L / nL2 + 3 * s2R / nR2) / Math.pow(Math.max(h2, 1e-4), 4);
      const denom = Math.max(1e-12, (m2R - m2L) ** 2 + regTerm);
      const cK = kern === "triangular" ? (pOrder === 1 ? 3.4375 : 5.14) : (pOrder === 1 ? 2.7019 : 4.20);
      const hRaw = cK * Math.pow((s2L + s2R) / (fHat * denom), 1 / (2 * pOrder + 3)) * Math.pow(N, -1 / (2 * pOrder + 3));
      return Math.max(minValidH, Math.min(maxSideH * 0.95, Number.isFinite(hRaw) ? hRaw : h1));
    };

    const autoBandwidth = selectOptimalBandwidth();
    const hMain = bandwidth != null && Number(bandwidth) > 0 ? Number(bandwidth) : autoBandwidth;

    // Local polynomial WLS estimator at given bandwidth h and polynomial order pUse (supports p=1 conventional & q=p+1 rdrobust bias-corrected robust!)
    const runAtBandwidth = (h, pUse = pOrder) => {
      const subIdx = [];
      const wVec = [];
      let nL = 0, nR = 0;
      for (let i = 0; i < N; i++) {
        const u = Math.abs(Rall[i]) / h;
        if (u > 1) continue;
        const w = kern === "triangular" ? (1 - u) : 1;
        if (w <= 1e-10) continue;
        subIdx.push(i);
        wVec.push(w);
        if (Rall[i] < 0) nL++;
        else nR++;
      }
      if (nL < pUse + 2 || nR < pUse + 2) return null;

      const ySub = subIdx.map((i) => Yall[i]);
      const zSub = subIdx.map((i) => (Rall[i] >= 0 ? 1 : 0));
      const rSub = subIdx.map((i) => Rall[i]);
      const gSub = Gcall ? subIdx.map((i) => Gcall[i]) : null;
      const xCols = [zSub];
      const xNames = ["treat_jump"];
      for (let k = 1; k <= pUse; k++) {
        xCols.push(subIdx.map((_, j) => (zSub[j] === 0 ? Math.pow(rSub[j], k) : 0)));
        xNames.push(`r_left_${k}`);
        xCols.push(subIdx.map((_, j) => (zSub[j] === 1 ? Math.pow(rSub[j], k) : 0)));
        xNames.push(`r_right_${k}`);
      }
      for (let c = 0; c < cList.length; c++) {
        xCols.push(subIdx.map((i) => Call[c][i]));
        xNames.push(cList[c]);
      }

      const rfFit = fitLinearCore(ySub, xCols, xNames, {
        seType: effSe,
        clusterGroups: effSe === "cluster" ? gSub : null,
        weights: wVec,
        protectedCount: 1,
      });
      const rfTerm = rfFit.terms.find((t) => t.name === "treat_jump");
      if (!rfTerm) return null;

      if (!isFuzzy) {
        return {
          bandwidth: h,
          tau: rfTerm.coef,
          se: rfTerm.se,
          t: rfTerm.t,
          p: rfTerm.p,
          stars: rfTerm.stars,
          ci95: [rfTerm.lo, rfTerm.hi],
          n: rfFit.n,
          nLeft: nL,
          nRight: nR,
          clusters: rfFit.nClusters || 0,
          leftLimit: rfFit.terms[0].coef,
          rightLimit: rfFit.terms[0].coef + rfTerm.coef,
          terms: rfFit.terms,
        };
      }

      // Fuzzy RDD: Wald / local 2SLS ratio with exact influence-function sandwich SE
      const dSub = subIdx.map((i) => Dall[i]);
      const fsFit = fitLinearCore(dSub, xCols, xNames, {
        seType: effSe,
        clusterGroups: effSe === "cluster" ? gSub : null,
        weights: wVec,
        protectedCount: 1,
      });
      const fsTerm = fsFit.terms.find((t) => t.name === "treat_jump");
      if (!fsTerm || Math.abs(fsTerm.coef) < 1e-10) return null;

      const tauFrd = rfTerm.coef / fsTerm.coef;
      // Partial Z out on the polynomial + control covariates under weights wVec (FWL)
      const zAuxFit = fitLinearCore(zSub, xCols.slice(1), xNames.slice(1), {
        seType: "classical",
        weights: wVec,
        protectedCount: 0,
      });
      const zTilde = zAuxFit.residuals;
      const nSub = subIdx.length;
      const kPar = xCols.length + 1;
      let sZZ = 0;
      for (let j = 0; j < nSub; j++) sZZ += wVec[j] * zTilde[j] * zTilde[j];
      const psi = new Float64Array(nSub);
      const denomScale = fsTerm.coef * Math.max(sZZ, 1e-18);
      for (let j = 0; j < nSub; j++) {
        const resCombo = rfFit.residuals[j] - tauFrd * fsFit.residuals[j];
        psi[j] = (wVec[j] * zTilde[j] * resCombo) / denomScale;
      }
      let varFrd = 0, dfFrd = Math.max(1, nSub - kPar), nClust = 0;
      if (effSe === "cluster" && gSub) {
        const gMap = new Map();
        for (let j = 0; j < nSub; j++) gMap.set(gSub[j], (gMap.get(gSub[j]) || 0) + psi[j]);
        nClust = gMap.size;
        dfFrd = Math.max(1, nClust - 1);
        const scale = (nClust / Math.max(1, nClust - 1)) * ((nSub - 1) / Math.max(1, nSub - kPar));
        gMap.forEach((v) => { varFrd += v * v; });
        varFrd *= scale;
      } else {
        const scale = effSe === "classical" ? 1 : (nSub / Math.max(1, nSub - kPar));
        for (let j = 0; j < nSub; j++) varFrd += psi[j] * psi[j];
        varFrd *= scale;
      }
      const seFrd = Math.sqrt(Math.max(0, varFrd));
      const tFrd = seFrd > 0 ? tauFrd / seFrd : 0;
      const pFrd = studentTail(tFrd, dfFrd);
      const crit = critical95(dfFrd);
      return {
        bandwidth: h,
        tau: tauFrd,
        se: seFrd,
        t: tFrd,
        p: pFrd,
        stars: starsOf(pFrd),
        ci95: [tauFrd - crit * seFrd, tauFrd + crit * seFrd],
        n: nSub,
        nLeft: nL,
        nRight: nR,
        clusters: nClust,
        firstStageJump: fsTerm.coef,
        firstStageSE: fsTerm.se,
        firstStageT: fsTerm.t,
        firstStageF: fsTerm.t * fsTerm.t,
        reducedFormJump: rfTerm.coef,
        reducedFormSE: rfTerm.se,
      };
    };

    const mainRes = runAtBandwidth(hMain);
    if (!mainRes) fail(`带宽 h=${hMain.toFixed(4)} 内断点两侧有效观测不足，请增大 bandwidth 或检查 cutoff=${c0}。`);

    // Multi-bandwidth sensitivity (0.5h, 0.75h, 1.0h, 1.25h, 1.5h)
    const mults = Array.isArray(bwMultipliers) && bwMultipliers.length ? bwMultipliers : [0.5, 0.75, 1.0, 1.25, 1.5];
    const bandwidthSensitivity = mults.map((m) => {
      const hm = hMain * Number(m);
      const r = runAtBandwidth(hm);
      return r
        ? { mult: Number(m), bandwidth: hm, tau: r.tau, se: r.se, t: r.t, p: r.p, stars: r.stars, n: r.n, nLeft: r.nLeft, nRight: r.nRight }
        : { mult: Number(m), bandwidth: hm, tau: null, se: null, p: null, n: 0, note: "样本不足" };
    });

    // McCrary (2008) / CJM-style Density Discontinuity Manipulation Test at cutoff
    const runManipulationTest = () => {
      const hDens = Math.max(minValidH, Math.min(maxSideH * 0.9, 1.5 * hMain));
      const nBinsSide = Math.max(6, Math.min(25, Math.round(Math.sqrt(N) / 2)));
      const binW = hDens / nBinsSide;
      const fitBoundaryDensity = (sideSign) => {
        const counts = new Float64Array(nBinsSide);
        let sideTotal = 0;
        for (let i = 0; i < N; i++) {
          const dist = sideSign < 0 ? -Rall[i] : Rall[i];
          if ((sideSign < 0 ? Rall[i] < 0 : Rall[i] >= 0) && dist <= hDens) {
            const b = Math.min(nBinsSide - 1, Math.floor(dist / binW));
            counts[b]++;
            sideTotal++;
          }
        }
        // Local linear regression of bin density y_b = count_b / (N * binW) on bin midpoint x_b = (b + 0.5)*binW with triangular kernel
        let s0 = 0, s1 = 0, s2 = 0, sy0 = 0, sy1 = 0;
        for (let b = 0; b < nBinsSide; b++) {
          const xb = (b + 0.5) * binW;
          const wb = Math.max(1e-6, 1 - xb / hDens);
          const yb = counts[b] / (N * binW);
          s0 += wb; s1 += wb * xb; s2 += wb * xb * xb;
          sy0 += wb * yb; sy1 += wb * xb * yb;
        }
        const det = s0 * s2 - s1 * s1;
        const f0 = det > 1e-18 ? (s2 * sy0 - s1 * sy1) / det : (sideTotal / (N * hDens));
        return { f0: Math.max(1e-10, f0), count: sideTotal };
      };
      const leftD = fitBoundaryDensity(-1);
      const rightD = fitBoundaryDensity(1);
      const logDensityJump = Math.log(rightD.f0) - Math.log(leftD.f0);
      // Exact McCrary (2008) Theorem 1 asymptotic SE for triangular-kernel boundary local linear density estimator
      const seLogJump = Math.sqrt((24 / (5 * N * hDens)) * (1 / rightD.f0 + 1 / leftD.f0));
      const zStat = seLogJump > 0 ? logDensityJump / seLogJump : 0;
      const pValue = normalTail(zStat);
      return {
        method: "McCrary (2008) Local Linear Density Discontinuity",
        bandwidth: hDens,
        nLeft: leftD.count,
        nRight: rightD.count,
        fLeft: leftD.f0,
        fRight: rightD.f0,
        logDensityJump,
        seLogJump,
        zStat,
        pValue,
        passesNoManipulation: pValue >= 0.05,
      };
    };
    const manipulationTest = runManipulationTest();

    // Cattaneo, Calonico & Titiunik (2014 Econometrica / 2020 rdrobust) Bias-Corrected Robust Inference:
    // At rho = h/b = 1, the order-p estimator minus order-(p+1) asymptotic curvature bias and its
    // bias-estimation-adjusted robust SE equal the order-(p+1) local polynomial jump & robust SE at h!
    const rbcFit = runAtBandwidth(hMain, pOrder + 1) || runAtBandwidth(Math.min(maxSideH * 0.98, hMain * 1.35), pOrder + 1);
    const rdrobust = rbcFit ? {
      method: `CCT (2014) / Cattaneo-Idrobo-Titiunik (2020) rdrobust Bias-Corrected Robust (p=${pOrder}, q=${pOrder + 1})`,
      biasCorrectedTau: rbcFit.tau,
      estimatedBias: mainRes.tau - rbcFit.tau,
      robustSe: rbcFit.se,
      robustT: rbcFit.t,
      robustP: rbcFit.p,
      robustStars: rbcFit.stars,
      robustCi95: rbcFit.ci95,
    } : null;

    const manipFail = !manipulationTest.passesNoManipulation;
    const weakFuzzy = isFuzzy && (mainRes.firstStageF || 0) < 10;
    const identificationAdvisory = {
      status: manipFail || weakFuzzy ? "warning" : "ok",
      passesNoManipulation: !manipFail,
      ...(isFuzzy ? { firstStageStrong: !weakFuzzy } : {}),
      recommendations: [
        ...(manipFail ? [
          `McCrary (2008) 断点密度连续性检验 p=${manipulationTest.pValue.toFixed(4)} < 0.05，提示断点附近存在精准操纵（bunching）风险，建议补做 Donut-Hole RDD（剔除断点极窄邻域样本）与协变量在断点处的平滑性安慰剂检验。`,
        ] : ["McCrary 断点密度检验通过（p >= 0.05），未见驱动变量在阈值处人为聚拢的操纵迹象。"]),
        ...(weakFuzzy ? ["Fuzzy RDD 第一阶段跳跃 F < 10，存在局部弱工具变量偏误，请参考 Anderson-Rubin 弱识别稳健推断。"] : []),
        ...(rdrobust ? [`顶刊规范建议同时汇报常规局部线性点估计（tau=${mainRes.tau.toFixed(4)}）与 rdrobust 偏差修正稳健置信区间 [${rdrobust.robustCi95[0].toFixed(4)}, ${rdrobust.robustCi95[1].toFixed(4)}]（robust p=${rdrobust.robustP.toFixed(4)}）。`] : []),
      ],
    };

    return {
      design: isFuzzy ? "fuzzy" : "sharp",
      y: yCol,
      x: runCol,
      ...(dCol ? { treatCol: dCol } : {}),
      cutoff: c0,
      poly: pOrder,
      kernel: kern,
      seType: effSe,
      ...(clCol ? { clusterCol: clCol } : {}),
      bandwidth: hMain,
      autoBandwidth,
      totalN: N,
      effectiveN: mainRes.n,
      nLeft: mainRes.nLeft,
      nRight: mainRes.nRight,
      clusters: mainRes.clusters,
      tau: mainRes.tau,
      coef: mainRes.tau,
      se: mainRes.se,
      t: mainRes.t,
      p: mainRes.p,
      stars: mainRes.stars,
      ci95: mainRes.ci95,
      ...(rdrobust ? {
        biasCorrectedTau: rdrobust.biasCorrectedTau,
        robustSe: rdrobust.robustSe,
        robustT: rdrobust.robustT,
        robustP: rdrobust.robustP,
        robustStars: rdrobust.robustStars,
        robustCi95: rdrobust.robustCi95,
        rdrobust,
      } : {}),
      ...(isFuzzy
        ? {
            firstStageJump: mainRes.firstStageJump,
            firstStageSE: mainRes.firstStageSE,
            firstStageT: mainRes.firstStageT,
            firstStageF: mainRes.firstStageF,
            reducedFormJump: mainRes.reducedFormJump,
            reducedFormSE: mainRes.reducedFormSE,
          }
        : { leftLimit: mainRes.leftLimit, rightLimit: mainRes.rightLimit }),
      bandwidthSensitivity,
      manipulationTest,
      manipulationP: manipulationTest.pValue,
      identificationAdvisory,
    };
  }

  // 3.12 Synthetic Control Method (Abadie, Diamond & Hainmueller 2010/2015 + Duchi Simplex QP + In-Space Placebos)
  function synthControl(dataset, {
    y,
    idCol,
    timeCol,
    treatedUnit,
    treatmentTime,
    covariates = [],
    maxPlacebos = 30,
    standardizePredictors = true,
    preRmspeFilterRatio = 5,
  } = {}) {
    const yCol = String(y || "").trim();
    const uCol = String(idCol || "").trim();
    const tCol = String(timeCol || "").trim();
    const covCols = Array.isArray(covariates) ? covariates.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const targetId = String(treatedUnit ?? "").trim();
    const t0Raw = String(treatmentTime ?? "").trim();

    if (!yCol || !uCol || !tCol || !targetId || !t0Raw) {
      fail("合成控制法 (Synthetic Control) 需要指定 y、idCol、timeCol、treatedUnit 与 treatmentTime。");
    }
    const reqCols = [yCol, uCol, tCol, ...covCols];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("合成控制法引用的字段不存在。");

    const byUnit = new Map();
    const periodSet = new Set();
    for (const row of dataset.rows) {
      const uid = String(row[uCol] ?? "").trim();
      const tk = String(row[tCol] ?? "").trim();
      const yv = asNumber(row[yCol]);
      if (missing(uid) || missing(tk) || !Number.isFinite(yv)) continue;
      periodSet.add(tk);
      if (!byUnit.has(uid)) byUnit.set(uid, new Map());
      const covVals = covCols.map((c) => asNumber(row[c]));
      byUnit.get(uid).set(tk, { y: yv, covs: covVals });
    }
    if (!byUnit.has(targetId)) fail(`合成控制法未找到处理个体「${targetId}」。`);

    const allPeriods = [...periodSet].sort(compareTimeKey);
    const prePeriods = allPeriods.filter((tk) => compareTimeKey(tk, t0Raw) < 0);
    const postPeriods = allPeriods.filter((tk) => compareTimeKey(tk, t0Raw) >= 0);
    if (prePeriods.length < 2 || postPeriods.length < 1) {
      fail(`合成控制法在处理时点 ${t0Raw} 之前至少需 2 期且之后至少需 1 期（当前事前 ${prePeriods.length} 期，事后 ${postPeriods.length} 期）。`);
    }

    const targetMap = byUnit.get(targetId);
    const activePre = prePeriods.filter((tk) => targetMap.has(tk));
    const activePost = postPeriods.filter((tk) => targetMap.has(tk));
    if (activePre.length < 2 || activePost.length < 1) {
      fail(`处理个体「${targetId}」在事前或事后缺少完整观测。`);
    }
    const activePeriods = [...activePre, ...activePost];

    const donorIds = [...byUnit.keys()].filter((uid) => {
      if (uid === targetId) return false;
      const mp = byUnit.get(uid);
      return activePeriods.every((tk) => mp.has(tk));
    });
    if (donorIds.length < 2) {
      fail(`合成控制法需要至少 2 个全期完整对照个体（当前满足条件的对照池个体仅 ${donorIds.length} 个）。`);
    }

    // Exact Euclidean projection onto the probability simplex { w >= 0, sum(w) = 1 } (Duchi et al. 2008)
    const projectSimplex = (v) => {
      const m = v.length;
      const u = v.slice().sort((a, b) => b - a);
      let cssv = 0, rho = 0;
      for (let i = 0; i < m; i++) {
        cssv += u[i];
        if (u[i] - (cssv - 1) / (i + 1) > 0) rho = i;
      }
      let sum = 0;
      for (let i = 0; i <= rho; i++) sum += u[i];
      const theta = (sum - 1) / (rho + 1);
      return v.map((val) => Math.max(val - theta, 0));
    };

    // Solve min_{w in Delta^J} 0.5 || A w - b ||_2^2 via FISTA (Nesterov Accelerated Projected Gradient)
    const solveSimplexQP = (A, b) => {
      const K = A.length;
      const J = A[0].length;
      // Precompute G = A'A and c = A'b
      const G = Array.from({ length: J }, () => new Float64Array(J));
      const c = new Float64Array(J);
      for (let k = 0; k < K; k++) {
        const row = A[k], bk = b[k];
        for (let i = 0; i < J; i++) {
          const ri = row[i];
          c[i] += ri * bk;
          for (let j = i; j < J; j++) G[i][j] += ri * row[j];
        }
      }
      for (let i = 0; i < J; i++) for (let j = 0; j < i; j++) G[i][j] = G[j][i];

      // Power iteration for largest eigenvalue L = lambda_max(G)
      let v = Array(J).fill(1 / Math.sqrt(J));
      let L = 1;
      for (let it = 0; it < 20; it++) {
        const gv = Array(J).fill(0);
        let norm2 = 0;
        for (let i = 0; i < J; i++) {
          let s = 0;
          for (let j = 0; j < J; j++) s += G[i][j] * v[j];
          gv[i] = s;
          norm2 += s * s;
        }
        const nrm = Math.sqrt(norm2);
        if (!(nrm > 1e-18)) break;
        L = nrm;
        v = gv.map((x) => x / nrm);
      }
      const step = 1 / Math.max(L, 1e-12);

      let w = Array(J).fill(1 / J);
      let yv = w.slice();
      let tk = 1;
      for (let iter = 0; iter < 500; iter++) {
        const grad = Array(J).fill(0);
        for (let i = 0; i < J; i++) {
          let s = -c[i];
          for (let j = 0; j < J; j++) s += G[i][j] * yv[j];
          grad[i] = s;
        }
        const cand = yv.map((val, i) => val - step * grad[i]);
        const wNext = projectSimplex(cand);
        let maxDiff = 0;
        for (let i = 0; i < J; i++) maxDiff = Math.max(maxDiff, Math.abs(wNext[i] - w[i]));
        const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * tk * tk));
        const beta = (tk - 1) / tNext;
        // Adaptive restart if momentum opposes negative gradient
        let restart = 0;
        for (let i = 0; i < J; i++) restart += (yv[i] - wNext[i]) * (wNext[i] - w[i]);
        if (restart > 0) {
          yv = wNext.slice();
          tk = 1;
        } else {
          yv = wNext.map((val, i) => val + beta * (val - w[i]));
          tk = tNext;
        }
        w = wNext;
        if (maxDiff < 1e-11 && iter > 15) break;
      }
      const sW = w.reduce((s, val) => s + val, 0);
      return sW > 0 ? w.map((val) => val / sW) : Array(J).fill(1 / J);
    };

    // Extract standardized predictor vector for any unit given a pool
    const preCovMean = (uid, cIdx) => {
      const mp = byUnit.get(uid);
      let s = 0, cnt = 0;
      for (const tk of activePre) {
        const v = mp.get(tk)?.covs?.[cIdx];
        if (Number.isFinite(v)) { s += v; cnt++; }
      }
      return cnt > 0 ? s / cnt : NaN;
    };

    const fitUnit = (focusId, poolIds) => {
      const J = poolIds.length;
      const focusMap = byUnit.get(focusId);
      const poolMaps = poolIds.map((id) => byUnit.get(id));

      // Build predictor matrix: pre-treatment outcomes + valid pre-treatment covariate means
      const rowsA = [];
      const vecB = [];
      const preScale = (() => {
        const vals = [];
        for (const tk of activePre) {
          vals.push(focusMap.get(tk).y);
          for (const pm of poolMaps) vals.push(pm.get(tk).y);
        }
        const m = vals.reduce((s, v) => s + v, 0) / vals.length;
        return Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, vals.length - 1)) || 1;
      })();

      for (const tk of activePre) {
        vecB.push(focusMap.get(tk).y / preScale);
        rowsA.push(poolMaps.map((pm) => pm.get(tk).y / preScale));
      }
      for (let c = 0; c < covCols.length; c++) {
        const fVal = preCovMean(focusId, c);
        const pVals = poolIds.map((id) => preCovMean(id, c));
        if (!Number.isFinite(fVal) || pVals.some((v) => !Number.isFinite(v))) continue;
        const allC = [fVal, ...pVals];
        const m = allC.reduce((s, v) => s + v, 0) / allC.length;
        const sd = Math.sqrt(allC.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, allC.length - 1));
        if (!(sd > 1e-12)) continue;
        // Weight covariate block cleanly (0.5 relative weight so pre-outcome RMSPE remains primary objective)
        const cw = standardizePredictors !== false ? 0.5 / sd : 0.5;
        vecB.push(standardizePredictors !== false ? (fVal - m) * cw : fVal * cw);
        rowsA.push(pVals.map((v) => (standardizePredictors !== false ? (v - m) * cw : v * cw)));
      }

      const w = solveSimplexQP(rowsA, vecB);
      const path = activePeriods.map((tk) => {
        const actual = focusMap.get(tk).y;
        let synth = 0;
        for (let j = 0; j < J; j++) synth += w[j] * poolMaps[j].get(tk).y;
        const isPost = compareTimeKey(tk, t0Raw) >= 0;
        return { period: tk, actual, synthetic: synth, gap: actual - synth, isPost };
      });
      const preGaps = path.filter((p) => !p.isPost).map((p) => p.gap);
      const postGaps = path.filter((p) => p.isPost).map((p) => p.gap);
      const preRmspe = Math.sqrt(preGaps.reduce((s, g) => s + g * g, 0) / preGaps.length);
      const postRmspe = Math.sqrt(postGaps.reduce((s, g) => s + g * g, 0) / postGaps.length);
      const mspeRatio = preRmspe > 1e-12 ? postRmspe / preRmspe : (postRmspe > 1e-12 ? 1e12 : 1);
      const att = postGaps.reduce((s, g) => s + g, 0) / postGaps.length;
      return { w, path, preRmspe, postRmspe, mspeRatio, att };
    };

    const mainFit = fitUnit(targetId, donorIds);
    const weights = donorIds
      .map((unit, j) => ({ unit, weight: mainFit.w[j] }))
      .sort((a, b) => b.weight - a.weight);
    const weightSumCheck = mainFit.w.reduce((s, v) => s + v, 0);
    const topDonors = weights.filter((x) => x.weight >= 0.005);

    // Predictor balance summary
    const preMeanY = (uid) => activePre.reduce((s, tk) => s + byUnit.get(uid).get(tk).y, 0) / activePre.length;
    const predictorBalance = [
      {
        variable: `${yCol} (pre-mean)`,
        treated: preMeanY(targetId),
        synthetic: donorIds.reduce((s, id, j) => s + mainFit.w[j] * preMeanY(id), 0),
        donorMean: donorIds.reduce((s, id) => s + preMeanY(id), 0) / donorIds.length,
      },
      ...covCols.map((c, ci) => {
        const tv = preCovMean(targetId, ci);
        const pvs = donorIds.map((id) => preCovMean(id, ci));
        if (!Number.isFinite(tv) || pvs.some((v) => !Number.isFinite(v))) return null;
        return {
          variable: c,
          treated: tv,
          synthetic: pvs.reduce((s, v, j) => s + mainFit.w[j] * v, 0),
          donorMean: pvs.reduce((s, v) => s + v, 0) / pvs.length,
        };
      }).filter(Boolean),
    ];

    // In-Space Placebo Permutation Test across donor units (ADH 2010/2015)
    const capPlacebos = Math.max(2, Math.min(50, Math.trunc(Number(maxPlacebos) || 30)));
    const placeboIds = donorIds.slice(0, capPlacebos);
    const donorRatios = [];
    if (donorIds.length >= 3) {
      for (const pid of placeboIds) {
        const otherDonors = donorIds.filter((id) => id !== pid);
        const pf = fitUnit(pid, otherDonors);
        donorRatios.push({
          unit: pid,
          att: pf.att,
          preRmspe: pf.preRmspe,
          postRmspe: pf.postRmspe,
          mspeRatio: pf.mspeRatio,
        });
      }
    }
    const geCount = donorRatios.filter((d) => d.mspeRatio >= mainFit.mspeRatio - 1e-12).length;
    const totalUnits = 1 + donorRatios.length;
    const rank = 1 + geCount;
    const placeboP = rank / totalUnits;

    // Pre-RMSPE filtering (Abadie et al. 2010: drop poorly fitted placebos exceeding ratio * treated pre-RMSPE) & one-sided gap p-value
    const filterRatio = Number(preRmspeFilterRatio) > 0 ? Number(preRmspeFilterRatio) : Infinity;
    const rmspeCutoff = Number.isFinite(filterRatio) ? mainFit.preRmspe * filterRatio : Infinity;
    const filteredDonors = donorRatios.filter((d) => d.preRmspe <= rmspeCutoff + 1e-12);
    const filtGeCount = filteredDonors.filter((d) => d.mspeRatio >= mainFit.mspeRatio - 1e-12).length;
    const filteredPlaceboP = (1 + filtGeCount) / (1 + filteredDonors.length);
    const attSign = mainFit.att < 0 ? -1 : 1;
    const oneSidedExtreme = filteredDonors.filter((d) => (attSign < 0 ? d.att <= mainFit.att + 1e-12 : d.att >= mainFit.att - 1e-12)).length;
    const oneSidedGapPValue = (1 + oneSidedExtreme) / (1 + filteredDonors.length);

    return {
      method: "Synthetic Control (Abadie-Diamond-Hainmueller)",
      y: yCol,
      idCol: uCol,
      timeCol: tCol,
      treatedUnit: targetId,
      treatmentTime: t0Raw,
      prePeriods: activePre.length,
      postPeriods: activePost.length,
      donorCount: donorIds.length,
      standardizedPredictors: standardizePredictors !== false,
      att: mainFit.att,
      preRmspe: mainFit.preRmspe,
      postRmspe: mainFit.postRmspe,
      mspeRatio: mainFit.mspeRatio,
      weightSumCheck,
      weights,
      topDonors,
      predictorBalance,
      path: mainFit.path,
      placeboTest: {
        pValue: placeboP,
        filteredPValue: filteredPlaceboP,
        oneSidedGapPValue,
        preRmspeFilterRatio: Number.isFinite(filterRatio) ? filterRatio : null,
        filteredPlaceboCount: filteredDonors.length,
        droppedPlaceboCount: donorRatios.length - filteredDonors.length,
        rank,
        totalUnits,
        treatedRatio: mainFit.mspeRatio,
        placeboPathsCount: donorRatios.length,
        donorRatios: donorRatios.sort((a, b) => b.mspeRatio - a.mspeRatio),
      },
      placeboP,
      filteredPlaceboP,
      oneSidedGapPValue,
    };
  }

  // 3.13 Generalized Linear Models: Logit, Probit & Poisson PML (Santos Silva & Tenreyro 2006)
  function fitGLM(dataset, {
    y,
    x,
    controls = [],
    model = "logit",
    idCol = "",
    timeCol = "",
    entityFE = false,
    timeFE = false,
    extraFE = [],
    seType = "hc1",
    clusterCol = "",
    winsorPct = 0,
    maxIter = 60,
  } = {}) {
    const rawM = String(model || "logit").trim().toLowerCase();
    const mdl = rawM === "logistic" ? "logit" : (rawM === "poisson" || rawM === "poisson_pml" ? "ppml" : rawM);
    if (!["logit", "probit", "ppml"].includes(mdl)) {
      fail("fitGLM 仅支持 model = logit / probit / ppml。");
    }
    const xList = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
    const cList = (Array.isArray(controls) ? controls : []).map((s) => String(s || "").trim()).filter(Boolean);
    const rhsNames = [...new Set([...xList, ...cList])];
    const yCol = String(y || "").trim();
    if (!yCol || !rhsNames.length) fail("GLM 估计需要指定因变量 y 与至少一个解释变量 x。");
    if (rhsNames.includes(yCol)) fail("因变量 y 不能同时出现在解释变量中。");

    const extraFeSpecs = Array.isArray(extraFE) ? extraFE.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const clusterList = Array.isArray(clusterCol)
      ? clusterCol.map((s) => String(s || "").trim()).filter(Boolean)
      : (typeof clusterCol === "string" && clusterCol.trim() ? [clusterCol.trim()] : []);

    let effSe = String(seType || (clusterList.length >= 2 ? "twoway" : clusterList.length === 1 ? "cluster" : "hc1")).trim().toLowerCase();
    if (clusterList.length >= 2 && (effSe === "cluster" || effSe === "twoway" || effSe === "two-way")) effSe = "twoway";
    else if (effSe === "cluster" && !clusterList.length) effSe = "hc1";
    else if (!["classical", "hc1", "cluster", "twoway"].includes(effSe)) effSe = "hc1";

    const extraCols = [];
    const addExt = (c) => { const i = extraCols.indexOf(c); if (i >= 0) return i; extraCols.push(c); return extraCols.length - 1; };
    const idxMap = {};
    if (entityFE && idCol) idxMap.id = addExt(idCol);
    if (timeFE && timeCol) idxMap.time = addExt(timeCol);
    const extraFeIdx = extraFeSpecs.map((spec) => spec.split("#").map((s) => addExt(s.trim())));
    if ((effSe === "cluster" || effSe === "twoway") && clusterList.length) {
      idxMap.c1 = addExt(clusterList[0]);
      if (effSe === "twoway" && clusterList.length >= 2) idxMap.c2 = addExt(clusterList[1]);
    }

    const reqAll = [yCol, ...rhsNames, ...extraCols];
    if (reqAll.some((c) => !dataset?.columns?.includes(c))) fail("GLM 估计引用的字段不存在。");

    const wPct = Math.max(0, Math.min(0.1, Number(winsorPct) || 0));
    // Never winsorize binary y in Logit/Probit
    const { mat, extras } = extractCompleteRows(dataset, [yCol, ...rhsNames], extraCols, mdl === "ppml" ? wPct : 0);
    const N = mat.length;
    if (N < rhsNames.length + 8) fail("GLM 完整观测样本不足（N=" + N + "）。");

    const Y = mat.map((r) => r[0]);
    if (mdl === "logit" || mdl === "probit") {
      let n0 = 0, n1 = 0;
      for (let i = 0; i < N; i++) {
        if (Y[i] === 0) n0++;
        else if (Y[i] === 1) n1++;
        else fail(`${mdl.toUpperCase()} 要求因变量 y 为严格 0/1 二元变量（检测到取值 ${Y[i]}）。`);
      }
      if (!n0 || !n1) fail(`${mdl.toUpperCase()} 因变量缺乏变异性（y=0 有 ${n0} 条，y=1 有 ${n1} 条）。`);
    } else {
      let hasPos = false;
      for (let i = 0; i < N; i++) {
        if (Y[i] < 0) fail(`PPML 泊松伪极大似然要求因变量 y >= 0（检测到负值 ${Y[i]}）。`);
        if (Y[i] > 0) hasPos = true;
      }
      if (!hasPos) fail("PPML 因变量全为 0，无法估计。");
    }

    // Build optional FE dummy columns (moderate dimensionality <= 80 dummies)
    const feColsData = [];
    const feColNames = [];
    const appendFeGroup = (vals, prefix) => {
      const counts = new Map();
      for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
      const levels = [...counts.keys()].sort();
      if (levels.length <= 1) return;
      if (feColsData.length + (levels.length - 1) > 80) {
        fail(`GLM 固定效应虚拟变量维度过高（新增 ${levels.length - 1} 维，累计超过 80 维上限）；超高维 FE 请优先使用线性 HDFE (regress) 或控制较低维行业/年份 FE。`);
      }
      for (let l = 1; l < levels.length; l++) {
        const lv = levels[l];
        feColsData.push(vals.map((v) => (v === lv ? 1 : 0)));
        feColNames.push(`${prefix}:${lv}`);
      }
    };
    if (idxMap.id !== undefined) appendFeGroup(extras.map((e) => e[idxMap.id]), idCol);
    if (idxMap.time !== undefined) appendFeGroup(extras.map((e) => e[idxMap.time]), timeCol);
    extraFeIdx.forEach((pIdxs, fi) => {
      const vals = pIdxs.length === 1 ? extras.map((e) => e[pIdxs[0]]) : extras.map((e) => pIdxs.map((p) => e[p]).join("\x1f"));
      appendFeGroup(vals, extraFeSpecs[fi]);
    });

    const Kmain = rhsNames.length;
    const Kfe = feColsData.length;
    const K = Kmain + Kfe;
    const P = K + 1; // including intercept

    // Assemble original design matrix Xorig (N x P) and standardized Z (N x P)
    const rawCols = [
      ...rhsNames.map((_, j) => mat.map((r) => r[1 + j])),
      ...feColsData,
    ];
    const means = Array(K).fill(0);
    const sds = Array(K).fill(1);
    const isBinaryReg = Array(Kmain).fill(false);
    for (let j = 0; j < K; j++) {
      const col = rawCols[j];
      if (j < Kmain) isBinaryReg[j] = col.every((v) => v === 0 || v === 1);
      let m = 0;
      for (let i = 0; i < N; i++) m += col[i];
      m /= N;
      let ss = 0;
      for (let i = 0; i < N; i++) ss += (col[i] - m) ** 2;
      const sd = Math.sqrt(ss / Math.max(1, N));
      means[j] = m;
      sds[j] = sd > 1e-12 ? sd : 1;
    }

    const Z = Array.from({ length: N }, (_, i) => {
      const row = new Float64Array(P);
      row[0] = 1;
      for (let j = 0; j < K; j++) row[j + 1] = (rawCols[j][i] - means[j]) / sds[j];
      return row;
    });

    // Link / log-likelihood / IRLS evaluation
    const yBar = Y.reduce((s, v) => s + v, 0) / N;
    const evalLink = (beta) => {
      let ll = 0;
      const eta = new Float64Array(N);
      const mu = new Float64Array(N);
      const W = new Float64Array(N);
      const scoreMult = new Float64Array(N);
      const dMuDEta = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        let e = 0;
        const zi = Z[i];
        for (let j = 0; j < P; j++) e += zi[j] * beta[j];
        if (mdl === "logit") {
          const ec = Math.max(-25, Math.min(25, e));
          const p = 1 / (1 + Math.exp(-ec));
          const pc = Math.max(1e-12, Math.min(1 - 1e-12, p));
          eta[i] = ec;
          mu[i] = pc;
          const v = pc * (1 - pc);
          W[i] = Math.max(1e-10, v);
          scoreMult[i] = Y[i] - pc;
          dMuDEta[i] = v;
          ll += Y[i] * Math.log(pc) + (1 - Y[i]) * Math.log(1 - pc);
        } else if (mdl === "probit") {
          const ec = Math.max(-7.5, Math.min(7.5, e));
          const p = Math.max(1e-12, Math.min(1 - 1e-12, normCdf(ec)));
          const phi = Math.max(1e-15, normPdf(ec));
          const v = p * (1 - p);
          eta[i] = ec;
          mu[i] = p;
          W[i] = Math.max(1e-10, (phi * phi) / v);
          scoreMult[i] = ((Y[i] - p) * phi) / v;
          dMuDEta[i] = phi;
          ll += Y[i] * Math.log(p) + (1 - Y[i]) * Math.log(1 - p);
        } else {
          // PPML
          const ec = Math.max(-20, Math.min(20, e));
          const m = Math.exp(ec);
          eta[i] = ec;
          mu[i] = m;
          W[i] = Math.max(1e-10, m);
          scoreMult[i] = Y[i] - m;
          dMuDEta[i] = m;
          ll += Y[i] * ec - m - logGamma(Y[i] + 1);
        }
      }
      return { ll, eta, mu, W, scoreMult, dMuDEta };
    };

    // Initialize beta at null intercept
    let betaZ = Array(P).fill(0);
    if (mdl === "logit") betaZ[0] = Math.log(Math.max(1e-6, yBar) / Math.max(1e-6, 1 - yBar));
    else if (mdl === "probit") {
      // Quick bisection for Phi^{-1}(yBar)
      let lo = -5, hi = 5;
      for (let it = 0; it < 40; it++) { const mid = 0.5 * (lo + hi); if (normCdf(mid) < yBar) lo = mid; else hi = mid; }
      betaZ[0] = 0.5 * (lo + hi);
    } else {
      betaZ[0] = Math.log(Math.max(1e-8, yBar));
    }

    const nullEval = evalLink(betaZ);
    const nullLogLik = nullEval.ll;

    let cur = nullEval;
    let converged = false;
    let iterations = 0;
    const ridge = 1e-8;

    for (let iter = 1; iter <= maxIter; iter++) {
      iterations = iter;
      const H = Array.from({ length: P }, () => Array(P).fill(0));
      const g = Array(P).fill(0);
      for (let i = 0; i < N; i++) {
        const zi = Z[i], wi = cur.W[i], si = cur.scoreMult[i];
        for (let a = 0; a < P; a++) {
          g[a] += zi[a] * si;
          const ziaW = zi[a] * wi;
          for (let b = a; b < P; b++) H[a][b] += ziaW * zi[b];
        }
      }
      for (let a = 0; a < P; a++) {
        H[a][a] += ridge;
        for (let b = 0; b < a; b++) H[a][b] = H[b][a];
      }
      let invH;
      try { invH = invert(H); } catch { break; }
      const stepVec = Array(P).fill(0);
      for (let a = 0; a < P; a++) {
        let s = 0;
        for (let b = 0; b < P; b++) s += invH[a][b] * g[b];
        stepVec[a] = s;
      }
      // Step-halving line search guaranteeing monotonic log-likelihood increase
      let alphaStep = 1.0;
      let accepted = false;
      for (let ls = 0; ls < 12; ls++) {
        const cand = betaZ.map((v, j) => v + alphaStep * stepVec[j]);
        const ev = evalLink(cand);
        if (Number.isFinite(ev.ll) && ev.ll >= cur.ll - 1e-9) {
          betaZ = cand;
          cur = ev;
          accepted = true;
          break;
        }
        alphaStep *= 0.5;
      }
      const maxStep = Math.max(...stepVec.map((v) => Math.abs(v * alphaStep)));
      if (!accepted || maxStep < 1e-8) {
        if (maxStep < 1e-6) converged = true;
        break;
      }
    }

    // Recompute Hessian & exact sandwich covariance in standardized space, then map to original scale
    const Hfinal = Array.from({ length: P }, () => Array(P).fill(0));
    for (let i = 0; i < N; i++) {
      const zi = Z[i], wi = cur.W[i];
      for (let a = 0; a < P; a++) {
        const ziaW = zi[a] * wi;
        for (let b = a; b < P; b++) Hfinal[a][b] += ziaW * zi[b];
      }
    }
    for (let a = 0; a < P; a++) {
      Hfinal[a][a] += 1e-10;
      for (let b = 0; b < a; b++) Hfinal[a][b] = Hfinal[b][a];
    }
    const breadZ = invert(Hfinal);

    const buildMeatCluster = (grpArr) => {
      const gMap = new Map();
      for (let i = 0; i < N; i++) {
        const key = grpArr[i];
        let vec = gMap.get(key);
        if (!vec) { vec = new Float64Array(P); gMap.set(key, vec); }
        const zi = Z[i], si = cur.scoreMult[i];
        for (let a = 0; a < P; a++) vec[a] += zi[a] * si;
      }
      const G = gMap.size;
      const scale = (G / Math.max(1, G - 1)) * ((N - 1) / Math.max(1, N - P));
      const M = Array.from({ length: P }, () => Array(P).fill(0));
      gMap.forEach((vec) => {
        for (let a = 0; a < P; a++) for (let b = a; b < P; b++) M[a][b] += vec[a] * vec[b] * scale;
      });
      for (let a = 0; a < P; a++) for (let b = 0; b < a; b++) M[a][b] = M[b][a];
      return { M, G };
    };

    const sandwich = (B, M) => {
      const BM = Array.from({ length: P }, () => Array(P).fill(0));
      for (let i = 0; i < P; i++) {
        for (let k = 0; k < P; k++) {
          const bik = B[i][k];
          for (let j = 0; j < P; j++) BM[i][j] += bik * M[k][j];
        }
      }
      const V = Array.from({ length: P }, () => Array(P).fill(0));
      for (let i = 0; i < P; i++) {
        for (let k = 0; k < P; k++) {
          const bmik = BM[i][k];
          for (let j = 0; j < P; j++) V[i][j] += bmik * B[k][j];
        }
      }
      return V;
    };

    let vcovZ;
    let nClusters = 0;
    let clusterCounts = null;
    if (effSe === "classical") {
      vcovZ = breadZ;
    } else if (effSe === "cluster" && idxMap.c1 !== undefined) {
      const { M, G } = buildMeatCluster(extras.map((e) => e[idxMap.c1]));
      nClusters = G;
      vcovZ = sandwich(breadZ, M);
    } else if (effSe === "twoway" && idxMap.c1 !== undefined && idxMap.c2 !== undefined) {
      const g1 = extras.map((e) => e[idxMap.c1]);
      const g2 = extras.map((e) => e[idxMap.c2]);
      const g12 = g1.map((v, i) => `${v}\x1f${g2[i]}`);
      const r1 = buildMeatCluster(g1), r2 = buildMeatCluster(g2), r12 = buildMeatCluster(g12);
      const V1 = sandwich(breadZ, r1.M), V2 = sandwich(breadZ, r2.M), V12 = sandwich(breadZ, r12.M);
      const rawV = Array.from({ length: P }, (_, i) => Array.from({ length: P }, (_, j) => V1[i][j] + V2[i][j] - V12[i][j]));
      vcovZ = makePsdSymmetric(rawV).matrix;
      nClusters = Math.min(r1.G, r2.G);
      clusterCounts = { dim1: r1.G, dim2: r2.G, intersection: r12.G };
    } else {
      // HC1 sandwich
      const scale = N / Math.max(1, N - P);
      const M = Array.from({ length: P }, () => Array(P).fill(0));
      for (let i = 0; i < N; i++) {
        const zi = Z[i], s2 = cur.scoreMult[i] * cur.scoreMult[i] * scale;
        for (let a = 0; a < P; a++) {
          const ziaS2 = zi[a] * s2;
          for (let b = a; b < P; b++) M[a][b] += ziaS2 * zi[b];
        }
      }
      for (let a = 0; a < P; a++) for (let b = 0; b < a; b++) M[a][b] = M[b][a];
      vcovZ = sandwich(breadZ, M);
    }

    // Transform betaZ and vcovZ from standardized Z back to original X scale via linear map T
    // betaOrig[j] = betaZ[j] / sds[j-1] for j >= 1; betaOrig[0] = betaZ[0] - sum_{j>=1} betaZ[j] * means[j-1] / sds[j-1]
    const Tmat = Array.from({ length: P }, () => Array(P).fill(0));
    Tmat[0][0] = 1;
    for (let j = 1; j < P; j++) {
      Tmat[0][j] = -means[j - 1] / sds[j - 1];
      Tmat[j][j] = 1 / sds[j - 1];
    }
    const betaOrig = Array(P).fill(0);
    for (let i = 0; i < P; i++) {
      let s = 0;
      for (let j = 0; j < P; j++) s += Tmat[i][j] * betaZ[j];
      betaOrig[i] = s;
    }
    // Vorig = T * vcovZ * T'
    const TV = Array.from({ length: P }, () => Array(P).fill(0));
    for (let i = 0; i < P; i++) {
      for (let k = 0; k < P; k++) {
        if (!Tmat[i][k]) continue;
        for (let j = 0; j < P; j++) TV[i][j] += Tmat[i][k] * vcovZ[k][j];
      }
    }
    const vcovOrig = Array.from({ length: P }, () => Array(P).fill(0));
    for (let i = 0; i < P; i++) {
      for (let j = 0; j < P; j++) {
        let s = 0;
        for (let k = 0; k < P; k++) if (Tmat[j][k]) s += TV[i][k] * Tmat[j][k];
        vcovOrig[i][j] = s;
      }
    }

    // Marginal effects (AME & MEM) for main regressors (with discrete difference for binary 0/1 regressors)
    const muOfEta = (e) => {
      if (mdl === "logit") return 1 / (1 + Math.exp(-Math.max(-25, Math.min(25, e))));
      if (mdl === "probit") return normCdf(Math.max(-7.5, Math.min(7.5, e)));
      return Math.exp(Math.max(-20, Math.min(20, e)));
    };
    const dMuOfEta = (e) => {
      if (mdl === "logit") { const p = muOfEta(e); return p * (1 - p); }
      if (mdl === "probit") return normPdf(Math.max(-7.5, Math.min(7.5, e)));
      return Math.exp(Math.max(-20, Math.min(20, e)));
    };
    const meanDmu = cur.dMuDEta.reduce((s, v) => s + v, 0) / N;
    const etaAtMean = betaZ[0]; // Because Z has zero-mean columns for j >= 1, xBar' betaOrig == betaZ[0]!
    const dMuAtMean = dMuOfEta(etaAtMean);

    const marginalEffects = rhsNames.map((name, j) => {
      const b = betaOrig[j + 1];
      let ame, mem;
      if (isBinaryReg[j]) {
        let sAme = 0;
        for (let i = 0; i < N; i++) {
          const baseEta = cur.eta[i] - b * rawCols[j][i];
          sAme += muOfEta(baseEta + b) - muOfEta(baseEta);
        }
        ame = sAme / N;
        const baseMeanEta = etaAtMean - b * means[j];
        mem = muOfEta(baseMeanEta + b) - muOfEta(baseMeanEta);
      } else {
        ame = meanDmu * b;
        mem = dMuAtMean * b;
      }
      return { name, ame, mem, binary: isBinaryReg[j] };
    });

    const terms = [];
    // Intercept + main RHS terms (omit internal FE dummies from concise table terms, matching linear HDFE convention)
    const pushTerm = (name, idx, meObj = null) => {
      const coef = betaOrig[idx];
      const se = Math.sqrt(Math.max(0, vcovOrig[idx][idx]));
      const z = se > 0 ? coef / se : 0;
      const p = normalTail(z);
      const lo = coef - 1.959964 * se;
      const hi = coef + 1.959964 * se;
      terms.push({
        name,
        coef,
        se,
        z,
        t: z,
        p,
        stars: starsOf(p),
        lo,
        hi,
        ...(meObj ? { ame: meObj.ame, mem: meObj.mem } : {}),
        ...(idx > 0 && mdl === "logit" ? { oddsRatio: Math.exp(Math.max(-20, Math.min(20, coef))) } : {}),
        ...(idx > 0 && mdl === "ppml" ? { irr: Math.exp(Math.max(-20, Math.min(20, coef))) } : {}),
      });
    };
    pushTerm("截距项 (_cons)", 0, null);
    for (let j = 0; j < Kmain; j++) pushTerm(rhsNames[j], j + 1, marginalEffects[j]);

    // Joint Wald chi2 on all non-intercept main regressors
    let waldChi2 = null, waldP = null;
    try {
      const subB = betaOrig.slice(1, 1 + Kmain);
      const subV = Array.from({ length: Kmain }, (_, i) => Array.from({ length: Kmain }, (_, j) => vcovOrig[i + 1][j + 1]));
      const invSubV = invert(subV);
      let w2 = 0;
      for (let i = 0; i < Kmain; i++) for (let j = 0; j < Kmain; j++) w2 += subB[i] * invSubV[i][j] * subB[j];
      if (Number.isFinite(w2) && w2 >= 0) {
        waldChi2 = w2;
        waldP = chiSquareTail(w2, Kmain);
      }
    } catch {}

    // McFadden Pseudo-R2 & PPML squared correlation R2
    const logLik = cur.ll;
    const pseudoR2 = Math.abs(nullLogLik) > 1e-12 ? Math.max(0, 1 - logLik / nullLogLik) : 0;
    const aic = 2 * P - 2 * logLik;
    const bic = P * Math.log(N) - 2 * logLik;
    let r2Corr = null;
    if (mdl === "ppml") {
      const mMu = cur.mu.reduce((s, v) => s + v, 0) / N;
      let cov = 0, vY = 0, vM = 0;
      for (let i = 0; i < N; i++) {
        const dy = Y[i] - yBar, dm = cur.mu[i] - mMu;
        cov += dy * dm; vY += dy * dy; vM += dm * dm;
      }
      r2Corr = vY > 1e-18 && vM > 1e-18 ? (cov * cov) / (vY * vM) : 0;
    }

    // Exact Mann-Whitney ROC-AUC & Classification Table (estat classification, cutoff=0.5) for binary Logit / Probit
    let rocAuc = null;
    let classification = null;
    if (mdl === "logit" || mdl === "probit") {
      const pairs = Array.from({ length: N }, (_, i) => ({ s: cur.mu[i], y: Y[i] })).sort((a, b) => a.s - b.s);
      let nPos = 0, nNeg = 0, rankSumPos = 0;
      for (let i = 0; i < N; ) {
        let j = i;
        while (j + 1 < N && Math.abs(pairs[j + 1].s - pairs[i].s) <= 1e-15) j++;
        const avgRank = (i + j) / 2 + 1;
        for (let r = i; r <= j; r++) {
          if (pairs[r].y === 1) { nPos++; rankSumPos += avgRank; }
          else nNeg++;
        }
        i = j + 1;
      }
      if (nPos > 0 && nNeg > 0) {
        rocAuc = (rankSumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
      }
      let tp = 0, fp = 0, tn = 0, fn = 0;
      for (let i = 0; i < N; i++) {
        const pred = cur.mu[i] >= 0.5 ? 1 : 0;
        if (pred === 1 && Y[i] === 1) tp++;
        else if (pred === 1 && Y[i] === 0) fp++;
        else if (pred === 0 && Y[i] === 0) tn++;
        else fn++;
      }
      classification = {
        cutoff: 0.5,
        tp, fp, tn, fn,
        accuracy: N > 0 ? Number(((tp + tn) / N).toFixed(4)) : 0,
        sensitivity: (tp + fn) > 0 ? Number((tp / (tp + fn)).toFixed(4)) : 0,
        specificity: (tn + fp) > 0 ? Number((tn / (tn + fp)).toFixed(4)) : 0,
        ppv: (tp + fp) > 0 ? Number((tp / (tp + fp)).toFixed(4)) : null,
        npv: (tn + fn) > 0 ? Number((tn / (tn + fn)).toFixed(4)) : null,
      };
    }
    const lrChi2 = Math.max(0, 2 * (logLik - nullLogLik));
    const lrDf = Math.max(1, P - 1);
    const lrP = chiSquareTail(lrChi2, lrDf);

    const xTerm = terms[1];
    return {
      model: mdl,
      n: N,
      y: yCol,
      x: rhsNames[0],
      seType: effSe,
      nClusters,
      clusters: nClusters,
      ...(clusterCounts ? { clusterCounts } : {}),
      entityFE: Boolean(entityFE && idCol),
      timeFE: Boolean(timeFE && timeCol),
      extraFE: extraFeSpecs,
      entityCol: idCol || "",
      timeCol: timeCol || "",
      clusterCol: clusterList.length >= 2 ? clusterList : (clusterList[0] || ""),
      feDummiesCount: Kfe,
      converged,
      iterations,
      logLik,
      nullLogLik,
      lrChi2,
      lrDf,
      lrP,
      pseudoR2,
      ...(r2Corr != null ? { r2: r2Corr } : {}),
      aic,
      bic,
      ...(waldChi2 != null ? { waldChi2, waldP, waldDf: Kmain } : {}),
      ...(rocAuc != null ? { rocAuc } : {}),
      ...(classification ? { classification } : {}),
      xTerm,
      ame: xTerm.ame,
      mem: xTerm.mem,
      marginalEffects,
      terms,
    };
  }

  // Seeded deterministic PRNG (Mulberry32) shared by VAR & Quantile bootstraps
  function mulberry32(seedVal) {
    let s = (Math.trunc(Number(seedVal)) || 202611) | 0;
    return () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Exact spectral radius (max |lambda|, handling BOTH real & complex conjugate eigenvalues) via Hessenberg + Francis QR
  function maxEigenModulusReal(mat) {
    const m = mat.length;
    if (m === 0) return 0;
    if (m === 1) return Math.abs(mat[0][0]);
    const H = mat.map((r) => r.slice());

    // Step 1: Householder reduction to upper Hessenberg form
    for (let k = 0; k < m - 2; k++) {
      let scale = 0;
      for (let i = k + 1; i < m; i++) scale += Math.abs(H[i][k]);
      if (!(scale > 1e-15)) continue;
      let norm2 = 0;
      const v = new Float64Array(m - k - 1);
      for (let i = k + 1; i < m; i++) {
        v[i - k - 1] = H[i][k] / scale;
        norm2 += v[i - k - 1] * v[i - k - 1];
      }
      const norm = Math.sqrt(norm2);
      v[0] += v[0] >= 0 ? norm : -norm;
      let v2 = 0;
      for (let i = 0; i < v.length; i++) v2 += v[i] * v[i];
      if (!(v2 > 1e-18)) continue;
      const beta = 2 / v2;
      // Left multiply: H[k+1..m-1, k..m-1] -= beta * v * (v' H)
      for (let j = k; j < m; j++) {
        let dotV = 0;
        for (let i = 0; i < v.length; i++) dotV += v[i] * H[k + 1 + i][j];
        for (let i = 0; i < v.length; i++) H[k + 1 + i][j] -= beta * dotV * v[i];
      }
      // Right multiply: H[0..m-1, k+1..m-1] -= beta * (H v) * v'
      for (let i = 0; i < m; i++) {
        let dotV = 0;
        for (let j = 0; j < v.length; j++) dotV += H[i][k + 1 + j] * v[j];
        for (let j = 0; j < v.length; j++) H[i][k + 1 + j] -= beta * dotV * v[j];
      }
      for (let i = k + 2; i < m; i++) H[i][k] = 0;
    }

    // Step 2: Francis double-shift QR iteration with deflation
    const moduli = [];
    const blockModuli = (a, b, c, d) => {
      const tr = a + d;
      const det = a * d - b * c;
      const disc = tr * tr - 4 * det;
      if (disc < 0) {
        const mod = Math.sqrt(Math.max(0, det));
        return [mod, mod];
      }
      const sd = Math.sqrt(disc);
      return [Math.abs(0.5 * (tr + sd)), Math.abs(0.5 * (tr - sd))];
    };

    let n = m;
    let totalIter = 0;
    const maxTotalIter = 60 * m;
    while (n > 0 && totalIter < maxTotalIter) {
      if (n === 1) {
        moduli.push(Math.abs(H[0][0]));
        n = 0;
        break;
      }
      if (n === 2) {
        moduli.push(...blockModuli(H[0][0], H[0][1], H[1][0], H[1][1]));
        n = 0;
        break;
      }
      // Find lowest active submatrix index l where subdiagonal is negligible
      let l = n - 1;
      while (l > 0) {
        const thresh = 1e-12 * (Math.abs(H[l - 1][l - 1]) + Math.abs(H[l][l]) + 1e-12);
        if (Math.abs(H[l][l - 1]) <= thresh) {
          H[l][l - 1] = 0;
          break;
        }
        l--;
      }
      if (l === n - 1) {
        moduli.push(Math.abs(H[n - 1][n - 1]));
        n--;
        continue;
      }
      if (l === n - 2) {
        moduli.push(...blockModuli(H[n - 2][n - 2], H[n - 2][n - 1], H[n - 1][n - 2], H[n - 1][n - 1]));
        n -= 2;
        continue;
      }

      totalIter++;
      // Francis double shift from bottom 2x2 block (or exceptional shift every 12 iters)
      let s, t;
      if (totalIter % 12 === 0) {
        const w = Math.abs(H[n - 1][n - 2]) + Math.abs(H[n - 2][n - 3]);
        s = 1.5 * w;
        t = 0.5625 * w * w;
      } else {
        s = H[n - 2][n - 2] + H[n - 1][n - 1];
        t = H[n - 2][n - 2] * H[n - 1][n - 1] - H[n - 2][n - 1] * H[n - 1][n - 2];
      }

      // First column of (H - sI)*H + tI on active block [l..n-1]
      let x = H[l][l] * H[l][l] + H[l][l + 1] * H[l + 1][l] - s * H[l][l] + t;
      let y = H[l + 1][l] * (H[l][l] + H[l + 1][l + 1] - s);
      let z = l + 2 < n ? H[l + 1][l] * H[l + 2][l + 1] : 0;

      // Bulge chase from k = l to n - 2
      for (let k = l; k <= n - 2; k++) {
        const len = Math.min(3, n - k);
        const vec = len === 3 ? [x, y, z] : [x, y];
        const sc = vec.reduce((acc, val) => acc + Math.abs(val), 0);
        if (sc > 1e-18) {
          const u = vec.map((val) => val / sc);
          const nrm = Math.sqrt(u.reduce((acc, val) => acc + val * val, 0));
          u[0] += u[0] >= 0 ? nrm : -nrm;
          const u2 = u.reduce((acc, val) => acc + val * val, 0);
          if (u2 > 1e-18) {
            const beta = 2 / u2;
            const cStart = Math.max(l, k - 1);
            for (let j = cStart; j < n; j++) {
              let d = 0;
              for (let r = 0; r < len; r++) d += u[r] * H[k + r][j];
              for (let r = 0; r < len; r++) H[k + r][j] -= beta * d * u[r];
            }
            const rEnd = Math.min(n - 1, k + len);
            for (let i = l; i <= rEnd; i++) {
              let d = 0;
              for (let c = 0; c < len; c++) d += H[i][k + c] * u[c];
              for (let c = 0; c < len; c++) H[i][k + c] -= beta * d * u[c];
            }
          }
        }
        if (k + 1 <= n - 2) {
          x = H[k + 1][k];
          y = k + 2 < n ? H[k + 2][k] : 0;
          z = k + 3 < n ? H[k + 3][k] : 0;
        }
      }
    }
    // Collect any remaining diagonal entries if iteration cap reached
    for (let i = 0; i < n; i++) moduli.push(Math.abs(H[i][i]));
    return moduli.length ? Math.max(...moduli) : 0;
  }

  // Lower-triangular Cholesky decomposition P * P' = S
  function choleskyLower(S) {
    const k = S.length;
    const L = Array.from({ length: k }, () => Array(k).fill(0));
    const trace = S.reduce((acc, row, i) => acc + Math.max(0, row[i]), 0);
    const jitter = Math.max(1e-14, (trace / Math.max(1, k)) * 1e-12);
    for (let i = 0; i < k; i++) {
      for (let j = 0; j <= i; j++) {
        let sum = S[i][j];
        for (let r = 0; r < j; r++) sum -= L[i][r] * L[j][r];
        if (i === j) {
          L[i][j] = Math.sqrt(Math.max(jitter, sum));
        } else {
          L[i][j] = L[j][j] > 1e-15 ? sum / L[j][j] : 0;
        }
      }
    }
    return L;
  }

  // 3.14 Structural / Recursive VAR(p) + Orthogonalized IRF + FEVD + Pairwise Granger Causality
  function varAnalysis(dataset, {
    vars = [],
    timeCol = "",
    lags = "auto",
    maxLags = 4,
    horizon = 10,
    bootstrapRuns = 120,
    seed = 202611,
  } = {}) {
    const vList = (Array.isArray(vars) ? vars : []).map((s) => String(s || "").trim()).filter(Boolean);
    const uniqVars = [...new Set(vList)];
    if (uniqVars.length < 2 || uniqVars.length > 6) {
      fail("VAR(p) 分析需要 2 至 6 个内生变量（vars 数组，按 Cholesky 递归顺序排列）。");
    }
    if (uniqVars.some((c) => !dataset?.columns?.includes(c))) fail("VAR(p) 引用的变量不存在。");
    const K = uniqVars.length;

    let rows = dataset.rows;
    const tCol = timeCol && dataset.columns.includes(timeCol)
      ? timeCol
      : (dataset.columns.find((c) => /^(date|day|month|ym|week|quarter|time|period|year|日期|交易日|月份|时间|年份)$/i.test(c)) || "");
    if (tCol) rows = rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));

    const { mat } = extractCompleteRows({ ...dataset, rows }, uniqVars, [], 0);
    const T = mat.length;
    if (T < K * 3 + 12) fail(`VAR(p) 完整时间序列观测不足（当前 T=${T}）。`);

    const H = Math.max(1, Math.min(30, Math.trunc(Number(horizon) || 10)));
    const B = Math.max(0, Math.min(400, Math.trunc(Number(bootstrapRuns) ?? 120)));

    // Core OLS VAR(p) fitter on matrix data (T x K)
    const fitVarCore = (Ymat, p) => {
      const Tcur = Ymat.length;
      const Teff = Tcur - p;
      const M = 1 + K * p; // regressors per equation: intercept + p lags of K vars
      if (Teff <= M + 2) return null;

      // Build Z (Teff x M) and Ydep (Teff x K)
      const Z = Array.from({ length: Teff }, (_, r) => {
        const t = p + r;
        const row = new Float64Array(M);
        row[0] = 1;
        let col = 1;
        for (let l = 1; l <= p; l++) {
          const yLag = Ymat[t - l];
          for (let j = 0; j < K; j++) row[col++] = yLag[j];
        }
        return row;
      });

      // Z'Z (M x M)
      const ZtZ = Array.from({ length: M }, () => Array(M).fill(0));
      for (let r = 0; r < Teff; r++) {
        const zr = Z[r];
        for (let a = 0; a < M; a++) {
          const za = zr[a];
          for (let b = a; b < M; b++) ZtZ[a][b] += za * zr[b];
        }
      }
      for (let a = 0; a < M; a++) {
        ZtZ[a][a] += 1e-12;
        for (let b = 0; b < a; b++) ZtZ[a][b] = ZtZ[b][a];
      }
      let invZtZ;
      try { invZtZ = invert(ZtZ); } catch { return null; }

      // Z'Y (M x K) -> Bmat = invZtZ * (Z'Y) (M x K)
      const ZtY = Array.from({ length: M }, () => Array(K).fill(0));
      for (let r = 0; r < Teff; r++) {
        const zr = Z[r], yt = Ymat[p + r];
        for (let a = 0; a < M; a++) {
          const za = zr[a];
          for (let j = 0; j < K; j++) ZtY[a][j] += za * yt[j];
        }
      }
      const Bmat = Array.from({ length: M }, () => Array(K).fill(0));
      for (let a = 0; a < M; a++) {
        for (let b = 0; b < M; b++) {
          const invAB = invZtZ[a][b];
          for (let j = 0; j < K; j++) Bmat[a][j] += invAB * ZtY[b][j];
        }
      }

      // Residuals U (Teff x K) and covariance Sigma_u (K x K)
      const U = Array.from({ length: Teff }, () => Array(K).fill(0));
      const SigmaML = Array.from({ length: K }, () => Array(K).fill(0));
      const rss = Array(K).fill(0);
      const yMeans = Array(K).fill(0);
      for (let r = 0; r < Teff; r++) for (let j = 0; j < K; j++) yMeans[j] += Ymat[p + r][j] / Teff;
      const tss = Array(K).fill(0);
      for (let r = 0; r < Teff; r++) {
        const zr = Z[r], yt = Ymat[p + r];
        for (let j = 0; j < K; j++) {
          let pred = 0;
          for (let a = 0; a < M; a++) pred += zr[a] * Bmat[a][j];
          const e = yt[j] - pred;
          U[r][j] = e;
          rss[j] += e * e;
          tss[j] += (yt[j] - yMeans[j]) ** 2;
        }
        for (let i = 0; i < K; i++) {
          for (let j = i; j < K; j++) SigmaML[i][j] += U[r][i] * U[r][j];
        }
      }
      const df = Math.max(1, Teff - M);
      const SigmaU = Array.from({ length: K }, () => Array(K).fill(0));
      for (let i = 0; i < K; i++) {
        for (let j = i; j < K; j++) {
          SigmaU[i][j] = SigmaML[i][j] / df;
          SigmaU[j][i] = SigmaU[i][j];
          SigmaML[i][j] /= Teff;
          SigmaML[j][i] = SigmaML[i][j];
        }
      }

      // Log determinant of SigmaML for AIC / BIC via Cholesky (det = prod L_ii^2)
      const cholML = choleskyLower(SigmaML);
      let logDet = 0;
      for (let i = 0; i < K; i++) logDet += 2 * Math.log(Math.max(1e-18, cholML[i][i]));
      const nParams = K * M;
      const aic = logDet + (2 * nParams) / Teff;
      const bic = logDet + (Math.log(Teff) * nParams) / Teff;
      const hqic = logDet + (2 * Math.log(Math.max(1.01, Math.log(Math.max(3, Teff)))) * nParams) / Teff;

      // Extract lag matrices A_1..A_p (each K x K) and intercept c (K)
      const intercept = Array.from({ length: K }, (_, i) => Bmat[0][i]);
      const A = [];
      for (let l = 1; l <= p; l++) {
        const Al = Array.from({ length: K }, () => Array(K).fill(0));
        for (let i = 0; i < K; i++) {
          for (let j = 0; j < K; j++) Al[i][j] = Bmat[1 + (l - 1) * K + j][i];
        }
        A.push(Al);
      }

      // Build Companion Matrix F ((K*p) x (K*p))
      const Kp = K * p;
      const F = Array.from({ length: Kp }, () => Array(Kp).fill(0));
      for (let l = 0; l < p; l++) {
        for (let i = 0; i < K; i++) {
          for (let j = 0; j < K; j++) F[i][l * K + j] = A[l][i][j];
        }
      }
      for (let r = K; r < Kp; r++) F[r][r - K] = 1;

      const Pchol = choleskyLower(SigmaU);
      // MA(infinity) Phi_h and Orthogonalized IRF Theta_h = Phi_h * Pchol for h = 0..H
      const Phi = [Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? 1 : 0)))];
      for (let h = 1; h <= H; h++) {
        const Ph = Array.from({ length: K }, () => Array(K).fill(0));
        const maxL = Math.min(h, p);
        for (let l = 1; l <= maxL; l++) {
          const Al = A[l - 1], Prev = Phi[h - l];
          for (let i = 0; i < K; i++) {
            for (let m2 = 0; m2 < K; m2++) {
              const alm = Al[i][m2];
              for (let j = 0; j < K; j++) Ph[i][j] += alm * Prev[m2][j];
            }
          }
        }
        Phi.push(Ph);
      }
      const Theta = Phi.map((Ph) => {
        const Th = Array.from({ length: K }, () => Array(K).fill(0));
        for (let i = 0; i < K; i++) {
          for (let m2 = 0; m2 < K; m2++) {
            const ph = Ph[i][m2];
            for (let j = 0; j <= m2; j++) Th[i][j] += ph * Pchol[m2][j];
          }
        }
        return Th;
      });

      return { p, Teff, M, df, Bmat, invZtZ, intercept, A, F, U, SigmaU, Pchol, Phi, Theta, rss, tss, aic, bic, hqic };
    };

    // Lag order selection (auto BIC up to maxLags, or explicit integer 1..6)
    const maxCap = Math.max(1, Math.min(6, Math.trunc(Number(maxLags) || 4), Math.floor((T - 10) / (K + 2))));
    let chosenP;
    const lagSelection = [];
    if (String(lags).toLowerCase() === "auto" || lags == null) {
      let bestBic = Infinity;
      chosenP = 1;
      for (let pCand = 1; pCand <= maxCap; pCand++) {
        // Common sample T - maxCap for fair IC comparison
        const commonMat = mat.slice(maxCap - pCand);
        const fCand = fitVarCore(commonMat, pCand);
        if (!fCand) continue;
        lagSelection.push({ lags: pCand, aic: fCand.aic, bic: fCand.bic, hqic: fCand.hqic });
        if (fCand.bic < bestBic) { bestBic = fCand.bic; chosenP = pCand; }
      }
    } else {
      chosenP = Math.max(1, Math.min(6, Math.trunc(Number(lags) || 1)));
    }

    const fit = fitVarCore(mat, chosenP);
    if (!fit) fail(`VAR(${chosenP}) 自由度不足，请减少滞后阶数 lags 或增加样本期数。`);

    const maxEigenModulus = maxEigenModulusReal(fit.F);
    const isStable = maxEigenModulus < 1 - 1e-10;

    // Seeded Residual Bootstrap for IRF 90% & 95% confidence bands
    const bootThetas = [];
    if (B > 0) {
      const rng = mulberry32(seed);
      // Center residuals so mean(u*) = 0
      const uMean = Array(K).fill(0);
      for (let r = 0; r < fit.Teff; r++) for (let j = 0; j < K; j++) uMean[j] += fit.U[r][j] / fit.Teff;
      const Ucent = fit.U.map((row) => row.map((v, j) => v - uMean[j]));

      for (let b = 0; b < B; b++) {
        const ySim = Array.from({ length: T }, () => Array(K).fill(0));
        for (let t = 0; t < chosenP; t++) ySim[t] = mat[t].slice();
        let exploded = false;
        for (let t = chosenP; t < T; t++) {
          const draw = Ucent[Math.floor(rng() * fit.Teff)];
          for (let i = 0; i < K; i++) {
            let val = fit.intercept[i] + draw[i];
            for (let l = 1; l <= chosenP; l++) {
              const prev = ySim[t - l];
              for (let j = 0; j < K; j++) val += fit.A[l - 1][i][j] * prev[j];
            }
            if (!Number.isFinite(val) || Math.abs(val) > 1e12) { exploded = true; break; }
            ySim[t][i] = val;
          }
          if (exploded) break;
        }
        if (exploded) continue;
        const bFit = fitVarCore(ySim, chosenP);
        if (bFit) bootThetas.push(bFit.Theta);
      }
    }

    // Assemble structured IRF with 90% & 95% bootstrap bands: irf[responseVar][shockVar] = [{ horizon, irf, lo90, hi90, lo95, hi95 }]
    const irf = {};
    for (let i = 0; i < K; i++) {
      irf[uniqVars[i]] = {};
      for (let j = 0; j < K; j++) {
        irf[uniqVars[i]][uniqVars[j]] = Array.from({ length: H + 1 }, (_, h) => {
          const pt = fit.Theta[h][i][j];
          let lo90 = null, hi90 = null, lo95 = null, hi95 = null;
          if (bootThetas.length >= 20) {
            const draws = bootThetas.map((th) => th[h][i][j]).sort((a, b) => a - b);
            lo90 = quantile(draws, 0.05);
            hi90 = quantile(draws, 0.95);
            lo95 = quantile(draws, 0.025);
            hi95 = quantile(draws, 0.975);
          }
          return { horizon: h, irf: pt, ...(lo95 != null ? { lo90, hi90, lo95, hi95 } : {}) };
        });
      }
    }

    // Exact Forecast Error Variance Decomposition (FEVD) summing to 100% per variable at every horizon
    const fevd = [];
    const cumSq = Array.from({ length: K }, () => Array(K).fill(0));
    for (let h = 0; h <= H; h++) {
      const th = fit.Theta[h];
      const byVar = {};
      for (let i = 0; i < K; i++) {
        let rowSum = 0;
        for (let j = 0; j < K; j++) {
          cumSq[i][j] += th[i][j] * th[i][j];
          rowSum += cumSq[i][j];
        }
        const shares = {};
        for (let j = 0; j < K; j++) {
          shares[uniqVars[j]] = rowSum > 1e-18 ? (100 * cumSq[i][j]) / rowSum : (i === j ? 100 : 0);
        }
        byVar[uniqVars[i]] = shares;
      }
      fevd.push({ horizon: h, sharesPct: byVar });
    }

    // Pairwise Granger Causality F-test matrix (exact Wald F test on p lags of variable j in equation i)
    const grangerCausality = [];
    for (let i = 0; i < K; i++) {
      const s2i = fit.rss[i] / fit.df;
      for (let j = 0; j < K; j++) {
        if (i === j) continue;
        const lagIdxs = Array.from({ length: chosenP }, (_, l) => 1 + l * K + j);
        const bSub = lagIdxs.map((idx) => fit.Bmat[idx][i]);
        const vSub = Array.from({ length: chosenP }, (_, a) =>
          Array.from({ length: chosenP }, (_, b) => s2i * fit.invZtZ[lagIdxs[a]][lagIdxs[b]])
        );
        let fStat = 0, pValue = 1;
        try {
          const invV = invert(vSub);
          let wald = 0;
          for (let a = 0; a < chosenP; a++) for (let b = 0; b < chosenP; b++) wald += bSub[a] * invV[a][b] * bSub[b];
          fStat = Math.max(0, wald / chosenP);
          pValue = fTail(fStat, chosenP, fit.df);
        } catch {}
        grangerCausality.push({
          cause: uniqVars[j],
          effect: uniqVars[i],
          fStat,
          df1: chosenP,
          df2: fit.df,
          pValue,
          stars: starsOf(pValue),
          grangerCauses5Pct: pValue < 0.05,
        });
      }
    }

    // Per-equation summary
    const equations = uniqVars.map((dep, i) => {
      const s2i = fit.rss[i] / fit.df;
      const r2 = fit.tss[i] > 1e-18 ? Math.max(0, 1 - fit.rss[i] / fit.tss[i]) : 0;
      const terms = [];
      const regNames = ["截距项 (_cons)"];
      for (let l = 1; l <= chosenP; l++) for (const vn of uniqVars) regNames.push(`${vn}_L${l}`);
      for (let a = 0; a < fit.M; a++) {
        const coef = fit.Bmat[a][i];
        const se = Math.sqrt(Math.max(0, s2i * fit.invZtZ[a][a]));
        const t = se > 0 ? coef / se : 0;
        const p = studentTail(t, fit.df);
        terms.push({ name: regNames[a], coef, se, t, p, stars: starsOf(p) });
      }
      return { depVar: dep, n: fit.Teff, r2, residSd: Math.sqrt(Math.max(0, s2i)), terms };
    });

    // Cumulative Orthogonalized IRF over horizons 0..H
    const cumulativeIrf = {};
    for (let i = 0; i < K; i++) {
      cumulativeIrf[uniqVars[i]] = {};
      for (let j = 0; j < K; j++) {
        let cum = 0;
        cumulativeIrf[uniqVars[i]][uniqVars[j]] = Array.from({ length: H + 1 }, (_, h) => {
          cum += fit.Theta[h][i][j];
          return { horizon: h, cumulativeIrf: cum };
        });
      }
    }

    // Multi-step VAR point forecast (h = 1..H)
    const forecast = [];
    const fHist = mat.slice(-chosenP).map((r) => r.slice());
    for (let h = 1; h <= H; h++) {
      const nextVec = Array(K).fill(0);
      for (let i = 0; i < K; i++) {
        let val = fit.intercept[i];
        for (let l = 1; l <= chosenP; l++) {
          const prev = fHist[fHist.length - l];
          for (let j = 0; j < K; j++) val += fit.A[l - 1][i][j] * prev[j];
        }
        nextVec[i] = val;
      }
      fHist.push(nextVec);
      forecast.push({ horizon: h, values: Object.fromEntries(uniqVars.map((v, i) => [v, nextVec[i]])) });
    }

    // Cholesky Ordering Sensitivity Check: compare FEVD at horizon H under reversed variable ordering
    let orderingSensitivity = null;
    try {
      const revIdx = Array.from({ length: K }, (_, i) => K - 1 - i);
      const revSigma = revIdx.map((ri) => revIdx.map((ci) => fit.SigmaU[ri][ci]));
      const revPchol = choleskyLower(revSigma);
      const revCumSq = Array.from({ length: K }, () => Array(K).fill(0));
      for (let h = 0; h <= H; h++) {
        const Ph = fit.Phi[h];
        // Permute Phi_h to reversed ordering: Ph_rev[a][b] = Ph[revIdx[a]][revIdx[b]]
        const ThRev = Array.from({ length: K }, () => Array(K).fill(0));
        for (let a = 0; a < K; a++) {
          for (let m2 = 0; m2 < K; m2++) {
            const ph = Ph[revIdx[a]][revIdx[m2]];
            for (let b = 0; b <= m2; b++) ThRev[a][b] += ph * revPchol[m2][b];
          }
        }
        for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) revCumSq[a][b] += ThRev[a][b] * ThRev[a][b];
      }
      const reversedFevdAtH = {};
      let maxFevdSwingPp = 0;
      const origAtH = fevd[fevd.length - 1].sharesPct;
      for (let a = 0; a < K; a++) {
        const vName = uniqVars[revIdx[a]];
        const rowSum = revCumSq[a].reduce((s, v) => s + v, 0);
        const shares = {};
        for (let b = 0; b < K; b++) {
          const sName = uniqVars[revIdx[b]];
          const pct = rowSum > 1e-18 ? (100 * revCumSq[a][b]) / rowSum : (a === b ? 100 : 0);
          shares[sName] = pct;
          maxFevdSwingPp = Math.max(maxFevdSwingPp, Math.abs(pct - (origAtH[vName]?.[sName] ?? 0)));
        }
        reversedFevdAtH[vName] = shares;
      }
      orderingSensitivity = {
        originalOrder: uniqVars,
        reversedOrder: revIdx.map((i) => uniqVars[i]),
        horizon: H,
        maxFevdSwingPp: Number(maxFevdSwingPp.toFixed(2)),
        orderSensitive: maxFevdSwingPp >= 10,
        reversedFevdAtH,
        note: maxFevdSwingPp >= 10
          ? `Cholesky 排序高度敏感：反转变量顺序后第 ${H} 期 FEVD 最大变动达 ${maxFevdSwingPp.toFixed(1)} 个百分点，请务必结合经济理论或同期因果先验论证变量排序！`
          : `Cholesky 排序相对稳健（反转排序后 FEVD 最大变动仅 ${maxFevdSwingPp.toFixed(1)} 个百分点）。`,
      };
    } catch {}

    return {
      model: "var",
      vars: uniqVars,
      lags: chosenP,
      ...(lagSelection.length ? { lagSelection } : {}),
      nObs: fit.Teff,
      totalObs: T,
      horizon: H,
      bootstrapRuns: bootThetas.length,
      maxEigenModulus,
      isStable,
      stabilityWarning: isStable
        ? null
        : `警告：VAR(${chosenP}) 伴随矩阵最大特征值模为 ${maxEigenModulus.toFixed(4)} >= 1，系统非平稳/存在单位根或发散，长期脉冲响应 (IRF) 不会衰减，请先差分或改用协整/VECM！`,
      aic: fit.aic,
      bic: fit.bic,
      hqic: fit.hqic,
      residualCov: fit.SigmaU,
      choleskyFactor: fit.Pchol,
      equations,
      irf,
      cumulativeIrf,
      fevd,
      forecast,
      ...(orderingSensitivity ? { orderingSensitivity } : {}),
      grangerCausality,
    };
  }

  // 3.15 Quantile Regression (Exact MM/IRLS Check-Loss Minimizer + Seeded Pairs Bootstrap + Crossing Check)
  function quantileRegression(dataset, {
    y,
    x,
    controls = [],
    tau = 0.5,
    taus = null,
    bootRuns = 120,
    seed = 202611,
  } = {}) {
    const xList = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
    const cList = (Array.isArray(controls) ? controls : []).map((s) => String(s || "").trim()).filter(Boolean);
    const rhsNames = [...new Set([...xList, ...cList])];
    const yCol = String(y || "").trim();
    if (!yCol || !rhsNames.length) fail("分位数回归需要指定因变量 y 与至少一个解释变量 x。");
    if (rhsNames.includes(yCol)) fail("因变量 y 不能同时出现在解释变量中。");

    const reqCols = [yCol, ...rhsNames];
    if (reqCols.some((c) => !dataset?.columns?.includes(c))) fail("分位数回归引用的字段不存在。");

    const rawTaus = Array.isArray(taus) && taus.length
      ? taus
      : (Array.isArray(tau) && tau.length ? tau : [tau ?? 0.5]);
    const tauList = [...new Set(rawTaus.map(Number).filter((v) => Number.isFinite(v) && v > 0.005 && v < 0.995))].sort((a, b) => a - b);
    if (!tauList.length) fail("分位数 tau 须位于 (0.005, 0.995) 区间内（例如 0.5 或 [0.1, 0.25, 0.5, 0.75, 0.9]）。");

    const { mat } = extractCompleteRows(dataset, reqCols, [], 0);
    const N = mat.length;
    const K = rhsNames.length;
    const P = K + 1;
    if (N < P + 8) fail(`分位数回归完整观测不足（N=${N}）。`);

    const Y = mat.map((r) => r[0]);
    const yMean = Y.reduce((s, v) => s + v, 0) / N;
    const ySd = Math.sqrt(Y.reduce((s, v) => s + (v - yMean) ** 2, 0) / Math.max(1, N - 1)) || 1;
    const sortedY = Y.slice().sort((a, b) => a - b);

    // Standardize X for rock-solid IRLS conditioning
    const xMeans = Array(K).fill(0), xSds = Array(K).fill(1);
    for (let j = 0; j < K; j++) {
      let m = 0;
      for (let i = 0; i < N; i++) m += mat[i][1 + j];
      m /= N;
      let ss = 0;
      for (let i = 0; i < N; i++) ss += (mat[i][1 + j] - m) ** 2;
      xMeans[j] = m;
      xSds[j] = Math.sqrt(ss / Math.max(1, N)) || 1;
    }
    const Z = Array.from({ length: N }, (_, i) => {
      const row = new Float64Array(P);
      row[0] = 1;
      for (let j = 0; j < K; j++) row[j + 1] = (mat[i][1 + j] - xMeans[j]) / xSds[j];
      return row;
    });

    const unscaleBeta = (bZ) => {
      const bO = Array(P).fill(0);
      let shift = 0;
      for (let j = 0; j < K; j++) {
        bO[j + 1] = bZ[j + 1] / xSds[j];
        shift += bO[j + 1] * xMeans[j];
      }
      bO[0] = bZ[0] - shift;
      return bO;
    };

    const checkLoss = (u, q) => u * (q - (u < 0 ? 1 : 0));

    // Exact MM/IRLS solver for min_b sum rho_q(y_i - z_i' b) on index set idxs
    // Majorizer FOC: (Z' W Z) b_new = Z' (W y + (q - 0.5)*1), where w_i = 1 / (2 * sqrt(u_i^2 + eps^2))
    const solveQuantileIRLS = (q, idxs = null, initBeta = null, maxIter = 45) => {
      const nUse = idxs ? idxs.length : N;
      let beta = initBeta ? initBeta.slice() : Array(P).fill(0);
      if (!initBeta) beta[0] = quantile(sortedY, q);
      const qAdj = q - 0.5;
      const epsFinal = 1e-6 * ySd;
      const epsStart = 1e-3 * ySd;

      for (let iter = 0; iter < maxIter; iter++) {
        const frac = Math.min(1, iter / 12);
        const eps = epsStart * Math.pow(epsFinal / epsStart, frac);
        const eps2 = eps * eps;
        const XtWX = Array.from({ length: P }, () => Array(P).fill(0));
        const rhs = Array(P).fill(0);
        for (let t = 0; t < nUse; t++) {
          const i = idxs ? idxs[t] : t;
          const zi = Z[i], yi = Y[i];
          let pred = 0;
          for (let j = 0; j < P; j++) pred += zi[j] * beta[j];
          const u = yi - pred;
          const w = 0.5 / Math.sqrt(u * u + eps2);
          const wy = w * yi + qAdj;
          for (let a = 0; a < P; a++) {
            const za = zi[a];
            rhs[a] += za * wy;
            const zaw = za * w;
            for (let b = a; b < P; b++) XtWX[a][b] += zaw * zi[b];
          }
        }
        for (let a = 0; a < P; a++) {
          XtWX[a][a] += 1e-10;
          for (let b = 0; b < a; b++) XtWX[a][b] = XtWX[b][a];
        }
        let invM;
        try { invM = invert(XtWX); } catch { break; }
        const bNext = Array(P).fill(0);
        let maxDiff = 0;
        for (let a = 0; a < P; a++) {
          let s = 0;
          for (let b = 0; b < P; b++) s += invM[a][b] * rhs[b];
          bNext[a] = s;
          maxDiff = Math.max(maxDiff, Math.abs(s - beta[a]));
        }
        beta = bNext;
        if (iter >= 12 && maxDiff < 1e-7 * Math.max(1, ySd)) break;
      }
      return beta;
    };

    const B = Math.max(30, Math.min(300, Math.trunc(Number(bootRuns) || 120)));
    const rng = mulberry32(seed);
    // Pre-generate shared bootstrap index draws across quantiles (paired bootstrap preserves cross-quantile dependence!)
    const bootDraws = Array.from({ length: B }, () => {
      const arr = new Int32Array(N);
      for (let i = 0; i < N; i++) arr[i] = Math.floor(rng() * N);
      return arr;
    });

    const termNames = ["截距项 (_cons)", ...rhsNames];
    const perTauPreds = [];
    const perTauModels = tauList.map((q) => {
      const bZ = solveQuantileIRLS(q, null, null, 45);
      const bOrig = unscaleBeta(bZ);

      // Koenker-Machado Pseudo-R1(tau)
      const qNull = quantile(sortedY, q);
      let lossModel = 0, lossNull = 0;
      const preds = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        let pVal = 0;
        const zi = Z[i];
        for (let j = 0; j < P; j++) pVal += zi[j] * bZ[j];
        preds[i] = pVal;
        lossModel += checkLoss(Y[i] - pVal, q);
        lossNull += checkLoss(Y[i] - qNull, q);
      }
      perTauPreds.push(preds);
      const pseudoR1 = lossNull > 1e-14 ? Math.max(0, 1 - lossModel / lossNull) : 0;

      // Seeded pairs bootstrap SE (warm-started from bZ for rapid convergence)
      const bootCoefs = Array.from({ length: P }, () => []);
      for (let b = 0; b < B; b++) {
        const bBootZ = solveQuantileIRLS(q, bootDraws[b], bZ, 16);
        const bBootOrig = unscaleBeta(bBootZ);
        for (let j = 0; j < P; j++) if (Number.isFinite(bBootOrig[j])) bootCoefs[j].push(bBootOrig[j]);
      }

      const terms = termNames.map((name, j) => {
        const coef = bOrig[j];
        const arr = bootCoefs[j];
        const mB = arr.reduce((s, v) => s + v, 0) / Math.max(1, arr.length);
        const se = arr.length > 1 ? Math.sqrt(arr.reduce((s, v) => s + (v - mB) ** 2, 0) / (arr.length - 1)) : 0;
        const z = se > 0 ? coef / se : 0;
        const p = normalTail(z);
        return {
          name,
          coef,
          se,
          z,
          t: z,
          p,
          stars: starsOf(p),
          lo: coef - 1.959964 * se,
          hi: coef + 1.959964 * se,
        };
      });

      const xTerm = terms[1];
      return {
        label: `Q(${q.toFixed(2)})`,
        model: "quantile",
        tau: q,
        n: N,
        coefficient: xTerm.coef,
        se: xTerm.se,
        t: xTerm.z,
        z: xTerm.z,
        p: xTerm.p,
        stars: xTerm.stars,
        ci95: [xTerm.lo, xTerm.hi],
        seType: "bootstrap",
        bootRuns: B,
        pseudoR1,
        pseudoR2: pseudoR1,
        checkLoss: lossModel,
        nullCheckLoss: lossNull,
        xTerm,
        terms,
      };
    });

    // Quantile crossing check across adjacent taus
    let crossingCount = 0;
    if (tauList.length >= 2) {
      for (let i = 0; i < N; i++) {
        let crossed = false;
        for (let k = 0; k < tauList.length - 1; k++) {
          if (perTauPreds[k + 1][i] < perTauPreds[k][i] - 1e-8) { crossed = true; break; }
        }
        if (crossed) crossingCount++;
      }
    }
    const crossingPct = N > 0 ? (100 * crossingCount) / N : 0;
    const crossingWarning = crossingCount > 0;

    // Pick median (or closest to 0.5) as headline summary term when multi-tau
    let primaryIdx = 0, bestDist = Infinity;
    tauList.forEach((q, idx) => { const d = Math.abs(q - 0.5); if (d < bestDist) { bestDist = d; primaryIdx = idx; } });
    const primary = perTauModels[primaryIdx];

    return {
      model: "quantile",
      tau: tauList.length === 1 ? tauList[0] : primary.tau,
      taus: tauList,
      n: N,
      y: yCol,
      x: rhsNames[0],
      seType: "bootstrap",
      bootRuns: B,
      pseudoR1: primary.pseudoR1,
      pseudoR2: primary.pseudoR1,
      crossingCount,
      crossingPct: Number(crossingPct.toFixed(2)),
      crossingWarning,
      ...(crossingWarning ? { crossingNote: `检测到 ${crossingCount}/${N} (${crossingPct.toFixed(2)}%) 个样本点存在分位数交叉（高分位预测值低于低分位预测值），解读极端协变量区间时须提示模型非线性或重排修正。` } : {}),
      xTerm: primary.xTerm,
      terms: primary.terms,
      models: perTauModels,
    };
  }

  // 3.16 Cox Proportional Hazards Survival Analysis (Breslow Partial-Likelihood MLE + Lin-Wei Robust/Clustered SE + Harrell C-Index)
  function coxPH(dataset, {
    duration,
    timeCol = "",
    y = "",
    event,
    statusCol = "",
    x,
    controls = [],
    seType = "hc1",
    clusterCol = "",
    maxIter = 50,
  } = {}) {
    const durCol = String(duration || timeCol || y || "").trim();
    const evCol = String(event || statusCol || "").trim();
    const xList = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
    const cList = (Array.isArray(controls) ? controls : []).map((s) => String(s || "").trim()).filter(Boolean);
    const rhsNames = [...new Set([...xList, ...cList])];
    if (!durCol || !evCol || !rhsNames.length) {
      fail("Cox 比例风险模型需要指定生存时长 duration（或 time）、事件指示 event（0/1）以及至少一个协变量 x。");
    }
    if (rhsNames.includes(durCol) || rhsNames.includes(evCol)) fail("协变量不能与生存时长或事件字段重复。");

    const clCol = Array.isArray(clusterCol) ? String(clusterCol[0] || "").trim() : String(clusterCol || "").trim();
    const effSe = (() => {
      const st = String(seType || (clCol ? "cluster" : "hc1")).trim().toLowerCase();
      if (st === "cluster" && clCol) return "cluster";
      if (st === "classical" || st === "mle") return "classical";
      return "hc1";
    })();

    const reqNum = [durCol, evCol, ...rhsNames];
    if (reqNum.some((c) => !dataset?.columns?.includes(c))) fail("Cox 模型引用的字段不存在。");
    if (clCol && !dataset?.columns?.includes(clCol)) fail("Cox 模型聚类字段不存在：" + clCol);

    const { mat, extras } = extractCompleteRows(dataset, reqNum, clCol ? [clCol] : [], 0);
    const N = mat.length;
    const K = rhsNames.length;
    if (N < K + 6) fail(`Cox 模型完整观测不足（N=${N}）。`);

    const obs = [];
    let nEvents = 0;
    for (let i = 0; i < N; i++) {
      const dur = mat[i][0];
      const ev = mat[i][1];
      if (dur < 0) fail(`Cox 生存时长不能为负值（检测到 ${dur}）。`);
      if (ev !== 0 && ev !== 1) fail(`Cox 事件指示字段须为 0/1 二元值（检测到 ${ev}）。`);
      if (ev === 1) nEvents++;
      obs.push({ dur, ev, x: mat[i].slice(2), cluster: clCol ? extras[i][0] : "" });
    }
    if (nEvents < 2) fail(`Cox 模型至少需要 2 起观测事件（当前事件数=${nEvents}）。`);

    // Sort descending by duration for single-pass Breslow risk-set evaluation
    obs.sort((a, b) => b.dur - a.dur);

    // Standardize covariates for numerical stability
    const means = Array(K).fill(0), sds = Array(K).fill(1);
    for (let j = 0; j < K; j++) {
      let m = 0;
      for (let i = 0; i < N; i++) m += obs[i].x[j];
      m /= N;
      let ss = 0;
      for (let i = 0; i < N; i++) ss += (obs[i].x[j] - m) ** 2;
      means[j] = m;
      sds[j] = Math.sqrt(ss / Math.max(1, N)) || 1;
    }
    const Z = obs.map((o) => Float64Array.from({ length: K }, (_, j) => (o.x[j] - means[j]) / sds[j]));

    // Breslow partial log-likelihood, score U, Fisher info I
    const evalBreslow = (beta) => {
      let ll = 0;
      const grad = Array(K).fill(0);
      const info = Array.from({ length: K }, () => Array(K).fill(0));
      let S0 = 0;
      const S1 = Array(K).fill(0);
      const S2 = Array.from({ length: K }, () => Array(K).fill(0));
      const eta = new Float64Array(N);
      const expEta = new Float64Array(N);
      const eventGroups = [];

      for (let i = 0; i < N; ) {
        const curT = obs[i].dur;
        let j = i;
        while (j < N && obs[j].dur === curT) j++;
        // First add all units at curT into risk set R(curT)
        let dM = 0;
        let evEtaSum = 0;
        const evZSum = Array(K).fill(0);
        for (let r = i; r < j; r++) {
          const zr = Z[r];
          let e = 0;
          for (let k = 0; k < K; k++) e += zr[k] * beta[k];
          const ec = Math.max(-25, Math.min(25, e));
          const w = Math.exp(ec);
          eta[r] = ec;
          expEta[r] = w;
          S0 += w;
          for (let a = 0; a < K; a++) {
            const za = zr[a];
            S1[a] += w * za;
            const wza = w * za;
            for (let b = a; b < K; b++) S2[a][b] += wza * zr[b];
          }
          if (obs[r].ev === 1) {
            dM++;
            evEtaSum += ec;
            for (let k = 0; k < K; k++) evZSum[k] += zr[k];
          }
        }
        if (dM > 0 && S0 > 1e-18) {
          ll += evEtaSum - dM * Math.log(S0);
          const xBar = S1.map((v) => v / S0);
          eventGroups.push({ dur: curT, dM, S0, xBar });
          for (let a = 0; a < K; a++) {
            grad[a] += evZSum[a] - dM * xBar[a];
            for (let b = a; b < K; b++) {
              info[a][b] += dM * (S2[a][b] / S0 - xBar[a] * xBar[b]);
            }
          }
        }
        i = j;
      }
      for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) info[a][b] = info[b][a];
      return { ll, grad, info, eta, expEta, eventGroups };
    };

    let betaZ = Array(K).fill(0);
    const nullEval = evalBreslow(betaZ);
    const nullLogLik = nullEval.ll;
    let cur = nullEval;
    let converged = false;
    let iterations = 0;

    for (let iter = 1; iter <= maxIter; iter++) {
      iterations = iter;
      const H = cur.info.map((row, a) => row.map((v, b) => (a === b ? v + 1e-10 : v)));
      let invH;
      try { invH = invert(H); } catch { break; }
      const step = Array(K).fill(0);
      for (let a = 0; a < K; a++) {
        let s = 0;
        for (let b = 0; b < K; b++) s += invH[a][b] * cur.grad[b];
        step[a] = s;
      }
      let alpha = 1.0;
      let accepted = false;
      for (let ls = 0; ls < 12; ls++) {
        const cand = betaZ.map((v, k) => v + alpha * step[k]);
        const ev = evalBreslow(cand);
        if (Number.isFinite(ev.ll) && ev.ll >= cur.ll - 1e-9) {
          betaZ = cand;
          cur = ev;
          accepted = true;
          break;
        }
        alpha *= 0.5;
      }
      const maxDelta = Math.max(...step.map((v) => Math.abs(v * alpha)));
      if (!accepted || maxDelta < 1e-8) {
        if (maxDelta < 1e-6) converged = true;
        break;
      }
    }

    // Fisher information inverse (classical MLE covariance in standardized space)
    const Ifinal = cur.info.map((row, a) => row.map((v, b) => (a === b ? v + 1e-10 : v)));
    const breadZ = invert(Ifinal);

    // Lin & Wei (1989) score residuals in O(N*K) via ascending sweep
    let vcovZ = breadZ;
    let nClusters = 0;
    if (effSe === "hc1" || effSe === "cluster") {
      // eventGroups are currently descending in dur -> reverse to ascending
      const evAsc = cur.eventGroups.slice().reverse();
      const evByDur = new Map(evAsc.map((eg) => [eg.dur, eg]));
      // obs & Z are currently descending in dur -> walk reverse index i = N-1 down to 0 (ascending in dur!)
      let egPtr = 0;
      let cumH0 = 0;
      const cumHx = Array(K).fill(0);
      const scoreRes = Array(N);
      for (let i = N - 1; i >= 0; i--) {
        const tCur = obs[i].dur;
        while (egPtr < evAsc.length && evAsc[egPtr].dur <= tCur) {
          const eg = evAsc[egPtr];
          const hInc = eg.dM / eg.S0;
          cumH0 += hInc;
          for (let k = 0; k < K; k++) cumHx[k] += hInc * eg.xBar[k];
          egPtr++;
        }
        const zi = Z[i], w = cur.expEta[i];
        const egSelf = obs[i].ev === 1 ? evByDur.get(tCur) : null;
        const rVec = new Float64Array(K);
        for (let k = 0; k < K; k++) {
          const evPart = egSelf ? (zi[k] - egSelf.xBar[k]) : 0;
          rVec[k] = evPart - w * (zi[k] * cumH0 - cumHx[k]);
        }
        scoreRes[i] = rVec;
      }

      const meat = Array.from({ length: K }, () => Array(K).fill(0));
      if (effSe === "cluster" && clCol) {
        const cMap = new Map();
        for (let i = 0; i < N; i++) {
          const key = obs[i].cluster;
          let sumV = cMap.get(key);
          if (!sumV) { sumV = new Float64Array(K); cMap.set(key, sumV); }
          const rv = scoreRes[i];
          for (let k = 0; k < K; k++) sumV[k] += rv[k];
        }
        nClusters = cMap.size;
        const sc = nClusters / Math.max(1, nClusters - 1);
        cMap.forEach((sv) => {
          for (let a = 0; a < K; a++) for (let b = a; b < K; b++) meat[a][b] += sv[a] * sv[b] * sc;
        });
      } else {
        for (let i = 0; i < N; i++) {
          const rv = scoreRes[i];
          for (let a = 0; a < K; a++) for (let b = a; b < K; b++) meat[a][b] += rv[a] * rv[b];
        }
      }
      for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      // V = breadZ * meat * breadZ
      const BM = Array.from({ length: K }, () => Array(K).fill(0));
      for (let i = 0; i < K; i++) for (let r = 0; r < K; r++) for (let j = 0; j < K; j++) BM[i][j] += breadZ[i][r] * meat[r][j];
      vcovZ = Array.from({ length: K }, () => Array(K).fill(0));
      for (let i = 0; i < K; i++) for (let r = 0; r < K; r++) for (let j = 0; j < K; j++) vcovZ[i][j] += BM[i][r] * breadZ[r][j];
    }

    // Unscale beta & vcov back to original covariate scale
    const betaOrig = betaZ.map((v, j) => v / sds[j]);
    const vcovOrig = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => vcovZ[i][j] / (sds[i] * sds[j])));

    const terms = rhsNames.map((name, j) => {
      const coef = betaOrig[j];
      const se = Math.sqrt(Math.max(0, vcovOrig[j][j]));
      const z = se > 0 ? coef / se : 0;
      const p = normalTail(z);
      const lo = coef - 1.959964 * se;
      const hi = coef + 1.959964 * se;
      const hr = Math.exp(Math.max(-20, Math.min(20, coef)));
      const hrLo = Math.exp(Math.max(-20, Math.min(20, lo)));
      const hrHi = Math.exp(Math.max(-20, Math.min(20, hi)));
      return {
        name,
        coef,
        se,
        z,
        t: z,
        p,
        stars: starsOf(p),
        lo,
        hi,
        hazardRatio: hr,
        hrCi95: [hrLo, hrHi],
      };
    });

    // LR chi2 & Wald chi2
    const logLik = cur.ll;
    const lrChi2 = Math.max(0, 2 * (logLik - nullLogLik));
    const lrP = chiSquareTail(lrChi2, K);
    let waldChi2 = null, waldP = null;
    try {
      const invV = invert(vcovOrig);
      let w2 = 0;
      for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) w2 += betaOrig[i] * invV[i][j] * betaOrig[j];
      if (Number.isFinite(w2) && w2 >= 0) { waldChi2 = w2; waldP = chiSquareTail(w2, K); }
    } catch {}

    // Harrell's Concordance Index (C-index)
    let concordant = 0, comparable = 0;
    const stepStride = N > 2500 ? Math.ceil(N / 2500) : 1;
    for (let i = 0; i < N; i += stepStride) {
      if (obs[i].ev !== 1) continue;
      const ti = obs[i].dur, ri = cur.eta[i];
      // obs is sorted descending, so indices j < i have dur >= ti
      for (let j = 0; j < i; j += stepStride) {
        const tj = obs[j].dur;
        if (tj === ti && obs[j].ev === 1) continue; // tied events not comparable
        comparable++;
        const rj = cur.eta[j];
        if (ri > rj + 1e-12) concordant += 1;
        else if (Math.abs(ri - rj) <= 1e-12) concordant += 0.5;
      }
    }
    const cIndex = comparable > 0 ? concordant / comparable : 0.5;

    const xTerm = terms[0];
    return {
      model: "cox",
      durationCol: durCol,
      eventCol: evCol,
      n: N,
      nEvents,
      nCensored: N - nEvents,
      seType: effSe,
      nClusters,
      clusters: nClusters,
      ...(clCol ? { clusterCol: clCol } : {}),
      converged,
      iterations,
      logLik,
      nullLogLik,
      lrChi2,
      lrP,
      ...(waldChi2 != null ? { waldChi2, waldP, waldDf: K } : {}),
      cIndex,
      xTerm,
      hazardRatio: xTerm.hazardRatio,
      terms,
    };
  }

  // Symmetric Moore-Penrose pseudoinverse helper (for GMM optimal weighting matrices that may be near-singular)
  function pinvSymmetric(A, tolFactor = 1e-10) {
    const k = A.length;
    if (!k) return [];
    const sym = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => 0.5 * (A[i][j] + A[j][i])));
    const { values, vectors } = jacobiEigenSymmetric(sym);
    let maxEv = 0;
    for (let i = 0; i < k; i++) if (Math.abs(values[i]) > maxEv) maxEv = Math.abs(values[i]);
    const cut = Math.max(1e-14, maxEv * tolFactor);
    const out = Array.from({ length: k }, () => Array(k).fill(0));
    for (let e = 0; e < k; e++) {
      if (values[e] <= cut) continue;
      const invLam = 1 / values[e];
      for (let i = 0; i < k; i++) {
        const vi = vectors[i][e] * invLam;
        for (let j = i; j < k; j++) out[i][j] += vi * vectors[j][e];
      }
    }
    for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) out[i][j] = out[j][i];
    return out;
  }

  // 3.17 Dynamic Panel GMM (Arellano-Bond 1991 Difference GMM & Blundell-Bond 1998 System GMM + Windmeijer 2005 SE)
  function panelDynamicGMM(rowsOrDataset, {
    y,
    x = [],
    controls = [],
    entityCol = "",
    idCol = "",
    entity = "",
    timeCol = "",
    time = "",
    variant = "system",
    lags = 1,
    maxInstrumentLag = 4,
    collapse = true,
    twoStep = true,
    timeDummies = false,
  } = {}) {
    const rows = Array.isArray(rowsOrDataset) ? rowsOrDataset : (Array.isArray(rowsOrDataset?.rows) ? rowsOrDataset.rows : []);
    if (!rows.length) fail("动态面板 GMM 需要非空面板数据行。");
    const yCol = String(y || "").trim();
    const uCol = String(entityCol || idCol || entity || "").trim();
    const tCol = String(timeCol || time || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const cRaw = Array.isArray(controls) ? controls : [];
    const xCols = [...new Set([...xRaw, ...cRaw].map((s) => String(s || "").trim()).filter(Boolean))].filter((c) => c !== yCol);
    if (!yCol || !uCol || !tCol) fail("动态面板 GMM 需要指定因变量 y、个体列 entityCol 与时间列 timeCol。");

    const vMode = String(variant || "system").trim().toLowerCase().startsWith("d") ? "difference" : "system";
    const pLags = Math.max(1, Math.min(2, Math.trunc(Number(lags) || 1)));
    const maxInstL = Math.max(pLags + 1, Math.min(8, Math.trunc(Number(maxInstrumentLag) || 4)));

    // Organize panel by entity and sort each entity chronologically via compareTimeKey
    const entityMap = new Map();
    const periodSet = new Set();
    for (const row of rows) {
      const uid = String(row?.[uCol] ?? "").trim();
      const tk = String(row?.[tCol] ?? "").trim();
      const yv = asNumber(row?.[yCol]);
      if (missing(uid) || missing(tk) || !Number.isFinite(yv)) continue;
      const xVals = xCols.map((c) => asNumber(row?.[c]));
      if (xVals.some((v) => !Number.isFinite(v))) continue;
      periodSet.add(tk);
      if (!entityMap.has(uid)) entityMap.set(uid, new Map());
      entityMap.get(uid).set(tk, { tKey: tk, y: yv, x: xVals });
    }
    const allPeriods = [...periodSet].sort(compareTimeKey);
    const P = allPeriods.length;
    if (P < pLags + 3) fail(`动态面板 GMM 至少需要 ${pLags + 3} 期观测（当前仅 ${P} 期）。`);
    const periodIdxMap = new Map(allPeriods.map((tk, i) => [tk, i]));

    // Build entity equation blocks: diff equations + optional level equations
    const activeTimeIndices = [];
    for (let ti = pLags + 1; ti < P; ti++) activeTimeIndices.push(ti);
    const tdList = timeDummies ? activeTimeIndices.slice(1) : [];
    const tdPos = new Map(tdList.map((ti, idx) => [ti, idx]));

    const regNames = [
      ...Array.from({ length: pLags }, (_, l) => `L${l + 1}.${yCol}`),
      ...xCols,
      ...tdList.map((ti) => `t_${allPeriods[ti]}`),
      ...(vMode === "system" ? ["截距项 (_cons)"] : []),
    ];
    const K = regNames.length;
    const Kx = xCols.length;
    const Ktd = tdList.length;

    // Collapsed instrument layout:
    // Diff eq GMM instruments: lags d = (pLags+1) .. maxInstL  (nDiffGmm cols, 0 in level eq)
    // Level eq GMM instrument (system only): Delta y_{t-1}     (1 col, 0 in diff eq)
    // Exogenous stacked IV: [Delta x; x]                       (Kx cols)
    // Time dummies stacked IV: [Delta D; D]                    (Ktd cols)
    // Level intercept IV (system only): [0; 1]                 (1 col)
    const diffGmmDepths = [];
    for (let d = pLags + 1; d <= Math.min(maxInstL, P - 1); d++) diffGmmDepths.push(d);
    const useCollapsed = Boolean(collapse);
    const diffTimeCount = activeTimeIndices.length;
    let nDiffGmmCols = 0;
    const diffGmmSlot = new Map(); // if uncollapsed: `${ti}:${d}` -> colIdx
    if (useCollapsed) {
      nDiffGmmCols = diffGmmDepths.length;
    } else {
      for (const ti of activeTimeIndices) {
        for (const d of diffGmmDepths) {
          if (ti - d >= 0 && nDiffGmmCols < 40) {
            diffGmmSlot.set(`${ti}:${d}`, nDiffGmmCols++);
          }
        }
      }
    }
    const nLevGmmCols = vMode === "system" ? 1 : 0;
    const nConstIv = vMode === "system" ? 1 : 0;
    const M = nDiffGmmCols + nLevGmmCols + Kx + Ktd + nConstIv;

    const groups = [];
    let totalDiffObs = 0, totalLevObs = 0;

    for (const [uid, obsMap] of entityMap.entries()) {
      const byIdx = new Map();
      obsMap.forEach((rec, tk) => byIdx.set(periodIdxMap.get(tk), rec));
      const diffRows = [];
      const levRows = [];

      for (let ti = pLags + 1; ti < P; ti++) {
        // Check consecutive observations for diff equation: ti, ti-1, ..., ti-pLags-1
        let hasDiff = true;
        for (let k = 0; k <= pLags + 1; k++) {
          if (!byIdx.has(ti - k)) { hasDiff = false; break; }
        }
        if (hasDiff) {
          const cur = byIdx.get(ti), prev = byIdx.get(ti - 1);
          const dy = cur.y - prev.y;
          const xRow = Array(K).fill(0);
          for (let l = 1; l <= pLags; l++) {
            xRow[l - 1] = byIdx.get(ti - l).y - byIdx.get(ti - l - 1).y;
          }
          for (let j = 0; j < Kx; j++) xRow[pLags + j] = cur.x[j] - prev.x[j];
          if (Ktd) {
            const cPos = tdPos.get(ti), pPos = tdPos.get(ti - 1);
            if (cPos !== undefined) xRow[pLags + Kx + cPos] += 1;
            if (pPos !== undefined) xRow[pLags + Kx + pPos] -= 1;
          }
          const zRow = Array(M).fill(0);
          if (useCollapsed) {
            diffGmmDepths.forEach((d, di) => {
              const rec = byIdx.get(ti - d);
              if (rec) zRow[di] = rec.y;
            });
          } else {
            for (const d of diffGmmDepths) {
              const slot = diffGmmSlot.get(`${ti}:${d}`);
              if (slot !== undefined) {
                const rec = byIdx.get(ti - d);
                if (rec) zRow[slot] = rec.y;
              }
            }
          }
          const exOff = nDiffGmmCols + nLevGmmCols;
          for (let j = 0; j < Kx; j++) zRow[exOff + j] = cur.x[j] - prev.x[j];
          if (Ktd) {
            const cPos = tdPos.get(ti), pPos = tdPos.get(ti - 1);
            if (cPos !== undefined) zRow[exOff + Kx + cPos] += 1;
            if (pPos !== undefined) zRow[exOff + Kx + pPos] -= 1;
          }
          diffRows.push({ ti, y: dy, x: xRow, z: zRow });
        }

        // Level equation (System GMM): needs ti, ti-1, ..., ti-pLags AND Delta y_{t-1} = y_{t-1} - y_{t-2}
        if (vMode === "system" && byIdx.has(ti) && byIdx.has(ti - 1) && byIdx.has(ti - 2) && (pLags === 1 || byIdx.has(ti - 2))) {
          const cur = byIdx.get(ti);
          const xRow = Array(K).fill(0);
          for (let l = 1; l <= pLags; l++) xRow[l - 1] = byIdx.get(ti - l).y;
          for (let j = 0; j < Kx; j++) xRow[pLags + j] = cur.x[j];
          if (Ktd && tdPos.has(ti)) xRow[pLags + Kx + tdPos.get(ti)] = 1;
          xRow[K - 1] = 1; // intercept

          const zRow = Array(M).fill(0);
          zRow[nDiffGmmCols] = byIdx.get(ti - 1).y - byIdx.get(ti - 2).y; // Blundell-Bond lagged difference instrument
          const exOff = nDiffGmmCols + nLevGmmCols;
          // Use eq(diff) for exogenous regressors x (iv(x, eq(diff))) so Cov(x_it, alpha_i) != 0 never biases System GMM or rejects Hansen J
          if (Ktd && tdPos.has(ti)) zRow[exOff + Kx + tdPos.get(ti)] = 1;
          zRow[M - 1] = 1; // intercept instrument absorbing E[alpha_i]
          levRows.push({ ti, y: cur.y, x: xRow, z: zRow });
        }
      }

      if (diffRows.length || levRows.length) {
        totalDiffObs += diffRows.length;
        totalLevObs += levRows.length;
        groups.push({ uid, diffRows, levRows, allRows: [...diffRows, ...levRows] });
      }
    }

    const G = groups.length;
    const nObs = vMode === "system" ? totalLevObs : totalDiffObs;
    if (G < Math.max(8, K + 2) || totalDiffObs < K + 4) {
      fail(`动态面板 GMM 有效个体或差分观测不足（个体数 G=${G}，差分观测=${totalDiffObs}）。`);
    }

    // Drop any zero-variance instrument columns cleanly
    const activeZCols = [];
    for (let m = 0; m < M; m++) {
      let ss = 0;
      for (const grp of groups) for (const r of grp.allRows) ss += r.z[m] * r.z[m];
      if (ss > 1e-16) activeZCols.push(m);
    }
    const Meff = activeZCols.length;
    if (Meff < K) fail(`动态面板 GMM 有效工具变量数 (${Meff}) 少于待估参数个数 (${K})，模型欠识别。`);

    const projZ = (z) => activeZCols.map((m) => z[m]);
    for (const grp of groups) {
      grp.Z = grp.allRows.map((r) => projZ(r.z));
      grp.X = grp.allRows.map((r) => r.x);
      grp.y = grp.allRows.map((r) => r.y);
      // Precompute Z_i' X_i (Meff x K) and Z_i' y_i (Meff)
      const ztx = Array.from({ length: Meff }, () => Array(K).fill(0));
      const zty = Array(Meff).fill(0);
      for (let t = 0; t < grp.allRows.length; t++) {
        const zt = grp.Z[t], xt = grp.X[t], yt = grp.y[t];
        for (let m = 0; m < Meff; m++) {
          const zm = zt[m];
          if (!zm) continue;
          zty[m] += zm * yt;
          for (let k = 0; k < K; k++) ztx[m][k] += zm * xt[k];
        }
      }
      grp.ZtX = ztx;
      grp.Zty = zty;
    }

    // Aggregate S_ZX = sum Z_i' X_i (Meff x K) and S_Zy = sum Z_i' y_i (Meff)
    const SZX = Array.from({ length: Meff }, () => Array(K).fill(0));
    const SZy = Array(Meff).fill(0);
    for (const grp of groups) {
      for (let m = 0; m < Meff; m++) {
        SZy[m] += grp.Zty[m];
        for (let k = 0; k < K; k++) SZX[m][k] += grp.ZtX[m][k];
      }
    }

    // Matrix helpers (small K x Meff)
    const mulAB = (A, B) => {
      const rA = A.length, cA = A[0].length, cB = B[0].length;
      const out = Array.from({ length: rA }, () => Array(cB).fill(0));
      for (let i = 0; i < rA; i++) {
        for (let k = 0; k < cA; k++) {
          const aik = A[i][k];
          if (!aik) continue;
          for (let j = 0; j < cB; j++) out[i][j] += aik * B[k][j];
        }
      }
      return out;
    };
    const trans = (A) => Array.from({ length: A[0].length }, (_, j) => Array.from({ length: A.length }, (_, i) => A[i][j]));
    const mulAv = (A, v) => A.map((row) => row.reduce((s, a, j) => s + a * v[j], 0));

    // Step 1: Block-diagonal H_i weighting matrix (Arellano-Bond 1-step)
    const ZHZ = Array.from({ length: Meff }, () => Array(Meff).fill(0));
    for (const grp of groups) {
      const nD = grp.diffRows.length;
      const nAll = grp.allRows.length;
      for (let r = 0; r < nD; r++) {
        const zr = grp.Z[r];
        for (let m1 = 0; m1 < Meff; m1++) {
          if (!zr[m1]) continue;
          for (let m2 = m1; m2 < Meff; m2++) ZHZ[m1][m2] += 2 * zr[m1] * zr[m2];
        }
        if (r + 1 < nD && grp.diffRows[r + 1].ti === grp.diffRows[r].ti + 1) {
          const zn = grp.Z[r + 1];
          for (let m1 = 0; m1 < Meff; m1++) {
            for (let m2 = m1; m2 < Meff; m2++) ZHZ[m1][m2] -= zr[m1] * zn[m2] + zn[m1] * zr[m2];
          }
        }
      }
      for (let r = nD; r < nAll; r++) {
        const zr = grp.Z[r];
        for (let m1 = 0; m1 < Meff; m1++) {
          if (!zr[m1]) continue;
          for (let m2 = m1; m2 < Meff; m2++) ZHZ[m1][m2] += zr[m1] * zr[m2];
        }
      }
    }
    for (let i = 0; i < Meff; i++) for (let j = 0; j < i; j++) ZHZ[i][j] = ZHZ[j][i];
    const W1 = pinvSymmetric(ZHZ);

    const solveGMM = (W) => {
      const SZXt = trans(SZX);
      const SZXtW = mulAB(SZXt, W);
      const Bmat = mulAB(SZXtW, SZX);
      const invB = pinvSymmetric(Bmat, 1e-12);
      const Aest = mulAB(invB, SZXtW); // K x Meff
      const theta = mulAv(Aest, SZy);
      return { theta, invB, Aest };
    };

    const step1 = solveGMM(W1);
    const computeResids = (theta) => groups.map((grp) => {
      const e = grp.allRows.map((_, t) => {
        let pr = 0;
        const xt = grp.X[t];
        for (let k = 0; k < K; k++) pr += xt[k] * theta[k];
        return grp.y[t] - pr;
      });
      const zte = Array(Meff).fill(0);
      for (let t = 0; t < e.length; t++) {
        const zt = grp.Z[t], et = e[t];
        for (let m = 0; m < Meff; m++) zte[m] += zt[m] * et;
      }
      return { e, zte };
    });

    const res1 = computeResids(step1.theta);
    const meat1 = Array.from({ length: Meff }, () => Array(Meff).fill(0));
    for (const r of res1) {
      for (let m1 = 0; m1 < Meff; m1++) {
        for (let m2 = m1; m2 < Meff; m2++) meat1[m1][m2] += r.zte[m1] * r.zte[m2];
      }
    }
    for (let i = 0; i < Meff; i++) for (let j = 0; j < i; j++) meat1[i][j] = meat1[j][i];
    const V1 = makePsdSymmetric(mulAB(mulAB(step1.Aest, meat1), trans(step1.Aest))).matrix;

    // Optimal 2-step weighting matrix W2 = (sum (Z_i' e1_i)(Z_i' e1_i)')^+
    const W2 = pinvSymmetric(meat1);
    let finalTheta = step1.theta;
    let finalVcov = V1;
    let finalAest = step1.Aest;
    let finalRes = res1;
    let seLabel = "Cluster Robust (1-Step)";

    if (twoStep) {
      const step2 = solveGMM(W2);
      const res2 = computeResids(step2.theta);
      const V2Naive = step2.invB;
      // Windmeijer (2005, JoE 126, Eq. 2.6) Finite-Sample Corrected Covariance:
      // g2 = sum Z_i' e2_i; dS/dtheta_j = -sum ((Z_i' X_{i,j})(Z_i' e1_i)' + (Z_i' e1_i)(Z_i' X_{i,j})')
      // D_{., j} = -invB * SZX' * W2 * (dS/dtheta_j) * W2 * g2 = -step2.Aest * (dS/dtheta_j) * (W2 * g2)
      const g2 = Array(Meff).fill(0);
      for (const r of res2) for (let m = 0; m < Meff; m++) g2[m] += r.zte[m];
      const W2g2 = mulAv(W2, g2);
      const D = Array.from({ length: K }, () => Array(K).fill(0));
      for (let j = 0; j < K; j++) {
        const dS_W2g2 = Array(Meff).fill(0);
        for (let gi = 0; gi < G; gi++) {
          const ztxj = groups[gi].ZtX.map((row) => row[j]);
          const zte1 = res1[gi].zte;
          let dot1 = 0, dot2 = 0;
          for (let m = 0; m < Meff; m++) {
            dot1 += zte1[m] * W2g2[m];
            dot2 += ztxj[m] * W2g2[m];
          }
          for (let m = 0; m < Meff; m++) {
            dS_W2g2[m] -= ztxj[m] * dot1 + zte1[m] * dot2;
          }
        }
        const colJ = mulAv(step2.Aest, dS_W2g2);
        for (let i = 0; i < K; i++) D[i][j] = -colJ[i];
      }
      const DV2 = mulAB(D, V2Naive);
      const V2Dt = mulAB(V2Naive, trans(D));
      const DV1Dt = mulAB(mulAB(D, V1), trans(D));
      const VwcRaw = Array.from({ length: K }, (_, i) =>
        Array.from({ length: K }, (_, j) => V2Naive[i][j] + DV2[i][j] + V2Dt[i][j] + DV1Dt[i][j])
      );
      finalTheta = step2.theta;
      finalVcov = makePsdSymmetric(VwcRaw).matrix;
      finalAest = step2.Aest;
      finalRes = res2;
      seLabel = "Windmeijer (2-Step)";
    }

    // Small-sample group adjustment G / (G - 1) for finite-sample inference
    const gScale = G / Math.max(1, G - 1);
    const terms = regNames.map((name, k) => {
      const coef = finalTheta[k];
      const se = Math.sqrt(Math.max(0, finalVcov[k][k] * gScale));
      const z = se > 0 ? coef / se : 0;
      const p = normalTail(z);
      return {
        name,
        coef,
        se,
        z,
        t: z,
        p,
        stars: starsOf(p),
        lo: coef - 1.959964 * se,
        hi: coef + 1.959964 * se,
      };
    });

    // Hansen J Overidentification Test (using optimal 2-step residuals & W2)
    const step2ForJ = twoStep ? { res: finalRes } : { res: computeResids(solveGMM(W2).theta) };
    const gJ = Array(Meff).fill(0);
    for (const r of step2ForJ.res) for (let m = 0; m < Meff; m++) gJ[m] += r.zte[m];
    const W2gJ = mulAv(W2, gJ);
    let hansenStat = 0;
    for (let m = 0; m < Meff; m++) hansenStat += gJ[m] * W2gJ[m];
    hansenStat = Math.max(0, hansenStat);
    const hansenDf = Math.max(0, Meff - K);
    const hansenP = hansenDf > 0 ? chiSquareTail(hansenStat, hansenDf) : null;

    // Arellano-Bond (1991) AR(1) & AR(2) Serial Correlation Tests on first-differenced residuals
    const abArTest = (order) => {
      let cNum = 0, d0 = 0;
      const qVec = Array(K).fill(0);
      const rVec = Array(Meff).fill(0);
      let pairsCount = 0;
      for (let gi = 0; gi < G; gi++) {
        const grp = groups[gi];
        const nD = grp.diffRows.length;
        const eDiff = finalRes[gi].e.slice(0, nD);
        const byTi = new Map();
        for (let r = 0; r < nD; r++) byTi.set(grp.diffRows[r].ti, eDiff[r]);
        let wTe = 0;
        for (let r = 0; r < nD; r++) {
          const ti = grp.diffRows[r].ti;
          const lagE = byTi.get(ti - order);
          if (lagE === undefined) continue;
          pairsCount++;
          wTe += lagE * eDiff[r];
          const xr = grp.diffRows[r].x;
          for (let k = 0; k < K; k++) qVec[k] += xr[k] * lagE;
        }
        cNum += wTe;
        d0 += wTe * wTe;
        const zte = finalRes[gi].zte;
        for (let m = 0; m < Meff; m++) rVec[m] += wTe * zte[m];
      }
      if (pairsCount < 5 || !(d0 > 1e-18)) return { z: null, p: null };
      const A_r = mulAv(finalAest, rVec);
      const V_q = mulAv(finalVcov, qVec);
      let qAr = 0, qVq = 0;
      for (let k = 0; k < K; k++) {
        qAr += qVec[k] * A_r[k];
        qVq += qVec[k] * V_q[k];
      }
      const varC = (d0 - 2 * qAr + qVq) > 1e-14 ? (d0 - 2 * qAr + qVq) : d0;
      const z = cNum / Math.sqrt(varC);
      return { z, p: normalTail(z) };
    };
    const ar1 = abArTest(1);
    const ar2 = abArTest(2);

    const gamma = terms[0].coef;
    const adjustmentSpeed = 1 - gamma;
    const warnings = [];
    if (Meff > G) {
      warnings.push(`Roodman (2009) 工具变量泛滥警告：工具变量数 (${Meff}) 超过个体组数 (${G})，可能削弱 Hansen J 检验效力，请保持 collapse=true 或减小 maxInstrumentLag。`);
    }
    if (ar2.p != null && ar2.p < 0.10) {
      warnings.push(`Arellano-Bond AR(2) 检验未通过（z=${ar2.z.toFixed(3)}, p=${ar2.p.toFixed(4)} < 0.10），差分残差存在二阶序列相关，提示水平误差项自相关或滞后工具变量内生！`);
    }
    if (hansenP != null && (hansenP < 0.10 || hansenP > 0.95)) {
      warnings.push(hansenP < 0.10
        ? `Hansen J 过度识别检验拒绝工具变量外生性（J=${hansenStat.toFixed(3)}, df=${hansenDf}, p=${hansenP.toFixed(4)} < 0.10）！`
        : `Hansen J 检验 p=${hansenP.toFixed(4)} > 0.95，高度怀疑工具变量过多导致检验效力丧失（Roodman 2009 警示）！`);
    }

    const xTerm = terms.length > pLags ? terms[pLags] : terms[0];
    return {
      model: "gmm",
      variant: vMode,
      twoStep: Boolean(twoStep),
      collapse: Boolean(collapse),
      y: yCol,
      entityCol: uCol,
      timeCol: tCol,
      lags: pLags,
      maxInstrumentLag: maxInstL,
      n: nObs,
      nObs,
      diffObs: totalDiffObs,
      levelObs: totalLevObs,
      groupCount: G,
      clusters: G,
      instrumentCount: Meff,
      gamma,
      adjustmentSpeed,
      ar1Z: ar1.z,
      ar1P: ar1.p,
      ar2Z: ar2.z,
      ar2P: ar2.p,
      hansenStat,
      hansenDf,
      hansenP,
      seType: seLabel,
      warnings,
      xTerm,
      lagTerm: terms[0],
      coefficients: Object.fromEntries(terms.map((t) => [t.name, t.coef])),
      se: Object.fromEntries(terms.map((t) => [t.name, t.se])),
      t: Object.fromEntries(terms.map((t) => [t.name, t.t])),
      p: Object.fromEntries(terms.map((t) => [t.name, t.p])),
      terms,
    };
  }

  // Exact Euclidean projection onto Boxed Probability Simplex { lo <= w_i <= hi, sum w_i = 1 }
  function projectBoxSimplex(v, lo = 0, hi = 1) {
    const n = v.length;
    const minSum = n * lo, maxSum = n * hi;
    if (maxSum < 1 - 1e-12 || minSum > 1 + 1e-12) return Array(n).fill(1 / n);
    let lamLo = Math.min(...v) - hi - 1;
    let lamHi = Math.max(...v) - lo + 1;
    for (let it = 0; it < 64; it++) {
      const mid = 0.5 * (lamLo + lamHi);
      let s = 0;
      for (let i = 0; i < n; i++) s += Math.max(lo, Math.min(hi, v[i] - mid));
      if (s > 1) lamLo = mid;
      else lamHi = mid;
    }
    const lam = 0.5 * (lamLo + lamHi);
    const w = v.map((val) => Math.max(lo, Math.min(hi, val - lam)));
    const sw = w.reduce((a, b) => a + b, 0);
    return Math.abs(sw) > 1e-15 ? w.map((x) => x / sw) : Array(n).fill(1 / n);
  }

  // 3.18A Institutional Portfolio Optimization (Min-Var, Max-Sharpe, Exact Spinu Risk Parity & Efficient Frontier)
  function portfolioOpt({
    assets = [],
    expectedReturns = [],
    covMatrix = [],
    rf = 0.03,
    longOnly = true,
    maxWeight = 1,
    frontierPoints = 11,
  } = {}) {
    const mu = (Array.isArray(expectedReturns) ? expectedReturns : []).map(Number);
    const n = mu.length;
    if (n < 2 || mu.some((v) => !Number.isFinite(v))) fail("portfolioOpt 需要至少 2 个有效资产预期收益率 expectedReturns。");
    const names = Array.isArray(assets) && assets.length === n ? assets.map(String) : Array.from({ length: n }, (_, i) => `Asset_${i + 1}`);
    if (!Array.isArray(covMatrix) || covMatrix.length !== n || covMatrix.some((r) => !Array.isArray(r) || r.length !== n)) {
      fail("portfolioOpt 需要与资产数量匹配的对称协方差矩阵 covMatrix。");
    }
    const rfVal = Number.isFinite(Number(rf)) ? Number(rf) : 0.03;
    const rawMaxW = Number(maxWeight);
    const capW = Number.isFinite(rawMaxW) && rawMaxW > 0 ? Math.max(1 / n + 1e-9, Math.min(1, rawMaxW)) : 1;
    const loW = longOnly ? 0 : -Math.max(2, capW);
    const hiW = longOnly ? capW : Math.max(2, capW);

    const Sigma = makePsdSymmetric(covMatrix.map((r) => r.map(Number))).matrix;
    for (let i = 0; i < n; i++) if (Sigma[i][i] < 1e-12) Sigma[i][i] = 1e-12;
    const { values: eigVals } = jacobiEigenSymmetric(Sigma);
    const lipSigma = Math.max(1e-10, ...Array.from(eigVals));

    const portStats = (w) => {
      let ret = 0, varP = 0;
      const Sw = Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        ret += w[i] * mu[i];
        let s = 0;
        for (let j = 0; j < n; j++) s += Sigma[i][j] * w[j];
        Sw[i] = s;
        varP += w[i] * s;
      }
      const vol = Math.sqrt(Math.max(1e-16, varP));
      const sharpe = (ret - rfVal) / vol;
      const rc = Sw.map((sw, i) => (varP > 1e-16 ? (w[i] * sw) / varP : 1 / n));
      return {
        ret,
        vol,
        sharpe,
        weights: w,
        weightMap: Object.fromEntries(names.map((nm, i) => [nm, w[i]])),
        riskContributions: rc,
      };
    };

    // FISTA solver for min_{w in BoxSimplex(loW, hiW)} 0.5 w' Q w - c' w
    const solveBoxQP = (Q, c, Lmax, initW = null, maxIter = 500) => {
      const step = 1 / Math.max(Lmax, 1e-10);
      let w = initW ? projectBoxSimplex(initW, loW, hiW) : Array(n).fill(1 / n);
      let y = w.slice(), tk = 1;
      for (let it = 0; it < maxIter; it++) {
        const grad = Array(n).fill(0);
        for (let i = 0; i < n; i++) {
          let s = -c[i];
          for (let j = 0; j < n; j++) s += Q[i][j] * y[j];
          grad[i] = s;
        }
        const cand = y.map((val, i) => val - step * grad[i]);
        const wNext = projectBoxSimplex(cand, loW, hiW);
        let diff = 0;
        for (let i = 0; i < n; i++) diff = Math.max(diff, Math.abs(wNext[i] - w[i]));
        const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * tk * tk));
        let restart = 0;
        for (let i = 0; i < n; i++) restart += (y[i] - wNext[i]) * (wNext[i] - w[i]);
        if (restart > 0) { y = wNext.slice(); tk = 1; }
        else { const b = (tk - 1) / tNext; y = wNext.map((val, i) => val + b * (val - w[i])); tk = tNext; }
        w = wNext;
        if (diff < 1e-12 && it > 20) break;
      }
      return w;
    };

    // 1. Minimum Variance Portfolio
    let wMinVar;
    if (!longOnly && capW >= 1) {
      const invS = pinvSymmetric(Sigma);
      const ones = Array(n).fill(1);
      const invS1 = invS.map((row) => row.reduce((s, v) => s + v, 0));
      const den = invS1.reduce((s, v) => s + v, 0);
      wMinVar = Math.abs(den) > 1e-14 ? invS1.map((v) => v / den) : Array(n).fill(1 / n);
    } else {
      wMinVar = solveBoxQP(Sigma, Array(n).fill(0), lipSigma);
    }
    const minVar = portStats(wMinVar);

    // Compute maximum feasible long-only (or box-constrained) expected return
    const maxFeasibleRet = (() => {
      if (!longOnly) return Math.max(...mu) * 1.25;
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => mu[b] - mu[a]);
      let rem = 1, rMax = 0;
      for (const idx of order) {
        const alloc = Math.min(rem, capW);
        rMax += alloc * mu[idx];
        rem -= alloc;
        if (rem <= 1e-12) break;
      }
      return rMax;
    })();

    // Target-return minimum-variance solver via Augmented Lagrangian over BoxSimplex
    const muNorm2 = mu.reduce((s, v) => s + v * v, 0) || 1;
    const minVarAtReturn = (targetR, warmW = wMinVar) => {
      if (!longOnly && capW >= 1) {
        const invS = pinvSymmetric(Sigma);
        const invS1 = invS.map((row) => row.reduce((s, v) => s + v, 0));
        const invSmu = invS.map((row) => row.reduce((s, v, j) => s + v * mu[j], 0));
        const A = invS1.reduce((s, v) => s + v, 0);
        const B = invS1.reduce((s, v, i) => s + v * mu[i], 0);
        const C = invSmu.reduce((s, v, i) => s + v * mu[i], 0);
        const det = A * C - B * B;
        if (Math.abs(det) > 1e-15) {
          const l1 = (C - B * targetR) / det;
          const l2 = (A * targetR - B) / det;
          return Array.from({ length: n }, (_, i) => l1 * invS1[i] + l2 * invSmu[i]);
        }
      }
      const rho = Math.max(10, (lipSigma * 25) / muNorm2);
      const Qaug = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => Sigma[i][j] + rho * mu[i] * mu[j]));
      const Laug = lipSigma + rho * muNorm2;
      let nu = 0, w = warmW.slice();
      for (let outer = 0; outer < 14; outer++) {
        const cVec = mu.map((m) => (rho * targetR - nu) * m);
        w = solveBoxQP(Qaug, cVec, Laug, w, 200);
        const rCur = w.reduce((s, wi, i) => s + wi * mu[i], 0);
        if (Math.abs(rCur - targetR) < 1e-8) break;
        nu += rho * (rCur - targetR);
      }
      return w;
    };

    // 2. Maximum Sharpe Tangency Portfolio
    let wMaxSharpe;
    const exMu = mu.map((m) => m - rfVal);
    if (!longOnly && capW >= 1) {
      const invS = pinvSymmetric(Sigma);
      const invSe = invS.map((row) => row.reduce((s, v, j) => s + v * exMu[j], 0));
      const den = invSe.reduce((s, v) => s + v, 0);
      wMaxSharpe = den > 1e-12 ? invSe.map((v) => v / den) : wMinVar;
    } else {
      let bestStat = minVar;
      let bestTarget = minVar.ret;
      const rLo = minVar.ret;
      const rHi = Math.max(rLo + 1e-6, maxFeasibleRet);
      const nScan = 25;
      let warm = wMinVar;
      for (let k = 0; k <= nScan; k++) {
        const rT = rLo + ((rHi - rLo) * k) / nScan;
        const wk = minVarAtReturn(rT, warm);
        warm = wk;
        const st = portStats(wk);
        if (st.sharpe > bestStat.sharpe) { bestStat = st; bestTarget = rT; }
      }
      // Golden-section local refinement around bestTarget
      const stepR = (rHi - rLo) / nScan;
      let a = Math.max(rLo, bestTarget - stepR), b = Math.min(rHi, bestTarget + stepR);
      const gr = (Math.sqrt(5) - 1) / 2;
      for (let it = 0; it < 16; it++) {
        const c1 = b - gr * (b - a), c2 = a + gr * (b - a);
        const s1 = portStats(minVarAtReturn(c1, bestStat.weights));
        const s2 = portStats(minVarAtReturn(c2, bestStat.weights));
        if (s1.sharpe > bestStat.sharpe) bestStat = s1;
        if (s2.sharpe > bestStat.sharpe) bestStat = s2;
        if (s1.sharpe >= s2.sharpe) b = c2;
        else a = c1;
      }
      wMaxSharpe = bestStat.weights;
    }
    const maxSharpe = portStats(wMaxSharpe);

    // 3. Equal Risk Contribution / Risk Parity (Spinu 2013 Exact Cyclical Coordinate Descent)
    let xRp = Array.from({ length: n }, (_, i) => 1 / Math.sqrt(Math.max(1e-12, Sigma[i][i])));
    const budget = 1 / n;
    for (let cyc = 0; cyc < 120; cyc++) {
      let maxDiff = 0;
      for (let i = 0; i < n; i++) {
        let bi = 0;
        for (let j = 0; j < n; j++) if (j !== i) bi += Sigma[i][j] * xRp[j];
        const sii = Sigma[i][i];
        const xNew = (-bi + Math.sqrt(Math.max(0, bi * bi + 4 * sii * budget))) / (2 * sii);
        maxDiff = Math.max(maxDiff, Math.abs(xNew - xRp[i]));
        xRp[i] = Math.max(1e-12, xNew);
      }
      if (maxDiff < 1e-12) break;
    }
    const sumX = xRp.reduce((s, v) => s + v, 0);
    const wRp = xRp.map((v) => v / sumX);
    const rpStats = portStats(wRp);
    const maxRcDiff = Math.max(...rpStats.riskContributions) - Math.min(...rpStats.riskContributions);
    const riskParity = { ...rpStats, maxRcDiff };

    // 4. N-point Efficient Frontier
    const nPts = Math.max(3, Math.min(41, Math.trunc(Number(frontierPoints) || 11)));
    const fLo = minVar.ret;
    const fHi = Math.max(fLo + 1e-6, maxFeasibleRet);
    const frontier = [];
    let fWarm = wMinVar;
    for (let k = 0; k < nPts; k++) {
      const targetR = fLo + ((fHi - fLo) * k) / (nPts - 1);
      const wk = k === 0 ? wMinVar : minVarAtReturn(targetR, fWarm);
      fWarm = wk;
      const st = portStats(wk);
      frontier.push({ ret: st.ret, vol: st.vol, sharpe: st.sharpe, weights: st.weights });
    }

    return {
      assets: names,
      rf: rfVal,
      longOnly: Boolean(longOnly),
      maxWeight: capW,
      minVar,
      maxSharpe,
      riskParity,
      frontier,
    };
  }

  // 3.18B Black-Litterman Equilibrium & Posterior Allocation Model
  function blackLitterman({
    assets = [],
    marketWeights = [],
    covMatrix = [],
    riskAversion = 2.5,
    tau = 0.05,
    rf = 0.03,
    views = [],
    longOnly = true,
    maxWeight = 1,
  } = {}) {
    const wRaw = (Array.isArray(marketWeights) ? marketWeights : []).map(Number);
    const n = wRaw.length;
    if (n < 2 || wRaw.some((v) => !Number.isFinite(v))) fail("blackLitterman 需要至少 2 个有效市场权重 marketWeights。");
    const wSum = wRaw.reduce((s, v) => s + v, 0);
    const wMkt = Math.abs(wSum) > 1e-12 ? wRaw.map((v) => v / wSum) : Array(n).fill(1 / n);
    const names = Array.isArray(assets) && assets.length === n ? assets.map(String) : Array.from({ length: n }, (_, i) => `Asset_${i + 1}`);
    if (!Array.isArray(covMatrix) || covMatrix.length !== n || covMatrix.some((r) => !Array.isArray(r) || r.length !== n)) {
      fail("blackLitterman 需要与资产数量匹配的协方差矩阵 covMatrix。");
    }

    const delta = Number(riskAversion) > 0 ? Number(riskAversion) : 2.5;
    const tauVal = Number(tau) > 0 ? Number(tau) : 0.05;
    const rfVal = Number.isFinite(Number(rf)) ? Number(rf) : 0.03;
    const Sigma = makePsdSymmetric(covMatrix.map((r) => r.map(Number))).matrix;
    for (let i = 0; i < n; i++) if (Sigma[i][i] < 1e-12) Sigma[i][i] = 1e-12;

    // 1. Implied equilibrium excess returns: Pi = delta * Sigma * w_mkt
    const Pi = Array.from({ length: n }, (_, i) => delta * Sigma[i].reduce((s, v, j) => s + v * wMkt[j], 0));
    const equilibriumReturns = Pi.map((p) => p + rfVal);

    // 2. Build P (q x n), Q (q), Omega (q x q diagonal) from absolute & relative views
    const nameIdx = new Map(names.map((nm, i) => [nm, i]));
    const findIdx = (a) => {
      if (typeof a === "number" && Number.isInteger(a) && a >= 0 && a < n) return a;
      const key = String(a ?? "").trim();
      if (nameIdx.has(key)) return nameIdx.get(key);
      const lower = key.toLowerCase();
      for (let i = 0; i < n; i++) if (names[i].toLowerCase() === lower) return i;
      return -1;
    };

    const P = [];
    const Q = [];
    const OmegaDiag = [];
    const parsedViews = [];
    for (const vw of (Array.isArray(views) ? views : [])) {
      if (!vw || typeof vw !== "object") continue;
      const rowP = Array(n).fill(0);
      let qVal = NaN;
      let kind = "";
      const longRef = vw.long ?? vw.longAsset;
      const shortRef = vw.short ?? vw.shortAsset;
      const spreadVal = vw.spread ?? vw.outperform;
      const absRet = vw.return ?? vw.expectedReturn;
      if (longRef != null && shortRef != null && spreadVal != null) {
        const iL = findIdx(longRef), iS = findIdx(shortRef);
        if (iL < 0 || iS < 0 || iL === iS) continue;
        rowP[iL] = 1;
        rowP[iS] = -1;
        qVal = Number(spreadVal);
        kind = "relative";
      } else if (vw.asset != null && (absRet != null || vw.excessReturn != null)) {
        const iA = findIdx(vw.asset);
        if (iA < 0) continue;
        rowP[iA] = 1;
        qVal = vw.excessReturn != null ? Number(vw.excessReturn) : (Number(absRet) - rfVal);
        kind = "absolute";
      }
      if (!Number.isFinite(qVal)) continue;
      // Compute P_k (tau * Sigma) P_k'
      let pTauSp = 0;
      for (let i = 0; i < n; i++) {
        if (!rowP[i]) continue;
        for (let j = 0; j < n; j++) if (rowP[j]) pTauSp += rowP[i] * tauVal * Sigma[i][j] * rowP[j];
      }
      let om;
      if (vw.omega != null && Number(vw.omega) > 0) {
        om = Number(vw.omega);
      } else {
        const rawC = vw.confidence != null ? Number(vw.confidence) : 0.5;
        const conf = Math.max(0.01, Math.min(0.99, rawC > 1 ? rawC / 100 : rawC));
        om = Math.max(1e-12, pTauSp * ((1 - conf) / conf));
      }
      P.push(rowP);
      Q.push(qVal);
      OmegaDiag.push(om);
      parsedViews.push({ kind, qExcess: qVal, omega: om });
    }

    // 3. Exact Posterior mu_BL & Sigma_BL
    const tauSigma = Sigma.map((row) => row.map((v) => tauVal * v));
    const invTauSigma = pinvSymmetric(tauSigma);
    let postExcess = Pi.slice();
    let SigmaBL = Sigma.map((row) => row.map((v) => v * (1 + tauVal)));

    if (P.length > 0) {
      const q = P.length;
      // M = (tau*Sigma)^{-1} + P' Omega^{-1} P
      const M = invTauSigma.map((row) => row.slice());
      const rhs = Array.from({ length: n }, (_, i) => invTauSigma[i].reduce((s, v, j) => s + v * Pi[j], 0));
      for (let k = 0; k < q; k++) {
        const invOm = 1 / OmegaDiag[k];
        const pk = P[k], qk = Q[k];
        for (let i = 0; i < n; i++) {
          if (!pk[i]) continue;
          rhs[i] += pk[i] * invOm * qk;
          for (let j = 0; j < n; j++) if (pk[j]) M[i][j] += pk[i] * invOm * pk[j];
        }
      }
      const invM = pinvSymmetric(M);
      postExcess = Array.from({ length: n }, (_, i) => invM[i].reduce((s, v, j) => s + v * rhs[j], 0));
      SigmaBL = makePsdSymmetric(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => Sigma[i][j] + invM[i][j]))).matrix;
    }
    const posteriorReturns = postExcess.map((e) => e + rfVal);

    // 4. Optimal Posterior Weights (Utility-maximizing w* = argmax w'Pi_BL - (delta/2) w'Sigma_BL w over BoxSimplex + Unconstrained + MaxSharpe)
    const invSbl = pinvSymmetric(SigmaBL);
    const wUnRaw = Array.from({ length: n }, (_, i) => invSbl[i].reduce((s, v, j) => s + v * postExcess[j], 0) / delta);
    const wUnSum = wUnRaw.reduce((s, v) => s + v, 0);
    const unconstrainedWeights = Math.abs(wUnSum) > 1e-12 ? wUnRaw.map((v) => v / wUnSum) : wMkt.slice();

    let posteriorWeights;
    const capW = Number(maxWeight) > 0 ? Math.max(1 / n + 1e-9, Math.min(1, Number(maxWeight))) : 1;
    if (!longOnly && capW >= 1) {
      posteriorWeights = unconstrainedWeights.slice();
    } else {
      // Exact FISTA minimizing 0.5 * delta * w' Sigma_BL w - postExcess' w over BoxSimplex(0, capW)
      const { values: evs } = jacobiEigenSymmetric(SigmaBL);
      const lip = Math.max(1e-10, delta * Math.max(...Array.from(evs)));
      const step = 1 / lip;
      let w = projectBoxSimplex(wMkt, 0, capW);
      let y = w.slice(), tk = 1;
      for (let it = 0; it < 500; it++) {
        const grad = Array.from({ length: n }, (_, i) => delta * SigmaBL[i].reduce((s, v, j) => s + v * y[j], 0) - postExcess[i]);
        const wNext = projectBoxSimplex(y.map((val, i) => val - step * grad[i]), 0, capW);
        let diff = 0;
        for (let i = 0; i < n; i++) diff = Math.max(diff, Math.abs(wNext[i] - w[i]));
        const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * tk * tk));
        let restart = 0;
        for (let i = 0; i < n; i++) restart += (y[i] - wNext[i]) * (wNext[i] - w[i]);
        if (restart > 0) { y = wNext.slice(); tk = 1; }
        else { const b = (tk - 1) / tNext; y = wNext.map((val, i) => val + b * (val - w[i])); tk = tNext; }
        w = wNext;
        if (diff < 1e-12 && it > 20) break;
      }
      posteriorWeights = w;
    }

    const optRes = portfolioOpt({ assets: names, expectedReturns: posteriorReturns, covMatrix: SigmaBL, rf: rfVal, longOnly, maxWeight: capW, frontierPoints: 7 });
    const postRet = posteriorWeights.reduce((s, w, i) => s + w * posteriorReturns[i], 0);
    let postVar = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) postVar += posteriorWeights[i] * SigmaBL[i][j] * posteriorWeights[j];
    const postVol = Math.sqrt(Math.max(1e-16, postVar));
    const weightShifts = posteriorWeights.map((w, i) => w - wMkt[i]);

    return {
      assets: names,
      rf: rfVal,
      riskAversion: delta,
      tau: tauVal,
      marketWeights: wMkt,
      equilibriumExcessReturns: Pi,
      equilibriumReturns,
      impliedReturns: equilibriumReturns,
      posteriorExcessReturns: postExcess,
      posteriorReturns,
      posteriorCov: SigmaBL,
      posteriorWeights,
      posteriorWeightMap: Object.fromEntries(names.map((nm, i) => [nm, posteriorWeights[i]])),
      unconstrainedWeights,
      weightShifts,
      weightShiftMap: Object.fromEntries(names.map((nm, i) => [nm, weightShifts[i]])),
      posteriorPortfolio: { ret: postRet, vol: postVol, sharpe: (postRet - rfVal) / postVol, weights: posteriorWeights },
      maxSharpe: optRes.maxSharpe,
      viewsCount: parsedViews.length,
    };
  }

  // 3.19 Zero-Coupon Yield Curve Bootstrapping, Nelson-Siegel Fit, Z-Spread & Key Rate Durations
  function yieldCurve({
    instruments = [],
    freq: defaultFreq = 2,
    targetBond = null,
    shockBp = 100,
  } = {}) {
    if (!Array.isArray(instruments) || instruments.length < 2) {
      fail("yieldCurve 需要至少 2 个期限的债券/利率工具 instruments。");
    }
    const defFreq = Math.max(1, Math.min(12, Math.trunc(Number(defaultFreq) || 2)));
    const inst = instruments
      .map((item) => {
        const maturity = Number(item.maturity ?? item.tenor ?? item.t);
        const freq = Math.max(1, Math.min(12, Math.trunc(Number(item.freq) || defFreq)));
        const face = Number(item.face ?? item.par) > 0 ? Number(item.face ?? item.par) : 100;
        const rawC = item.couponRate ?? item.coupon ?? item.parRate ?? item.parYield ?? 0;
        const couponRate = Number(rawC) > 1 ? Number(rawC) / 100 : Number(rawC || 0);
        const type = String(item.type || (item.parRate != null || item.parYield != null ? "par" : (couponRate === 0 ? "zero" : "par"))).trim().toLowerCase();
        let price = item.price != null ? Number(item.price) : NaN;
        if (!Number.isFinite(price)) {
          if (type === "par") price = face;
          else if (item.yield != null || item.rate != null) {
            const y0 = Number(item.yield ?? item.rate);
            const yr = y0 > 1 ? y0 / 100 : y0;
            price = face / Math.pow(1 + yr / freq, freq * maturity);
          }
        }
        return { maturity, couponRate, price, face, freq, type };
      })
      .filter((x) => Number.isFinite(x.maturity) && x.maturity > 0 && Number.isFinite(x.price) && x.price > 0)
      .sort((a, b) => a.maturity - b.maturity);

    if (inst.length < 2) fail("yieldCurve 有效工具不足 2 个。");

    const baseFreq = inst[0].freq || 2;
    const mats = [];
    const zeros = []; // nominal spot rate compounded at baseFreq

    const interpZero = (t, trialMat = null, trialZ = null) => {
      const mArr = trialMat != null ? [...mats, trialMat] : mats;
      const zArr = trialZ != null ? [...zeros, trialZ] : zeros;
      if (!mArr.length) return trialZ ?? 0.03;
      if (t <= mArr[0]) return zArr[0];
      if (t >= mArr[mArr.length - 1]) return zArr[zArr.length - 1];
      for (let i = 0; i < mArr.length - 1; i++) {
        if (t >= mArr[i] && t <= mArr[i + 1]) {
          const w = (t - mArr[i]) / Math.max(1e-12, mArr[i + 1] - mArr[i]);
          return zArr[i] * (1 - w) + zArr[i + 1] * w;
        }
      }
      return zArr[zArr.length - 1];
    };

    const dfFromZero = (z, t, f = baseFreq) => Math.pow(1 + z / f, -f * t);

    // Exact sequential bootstrapping (1D bisection on piecewise-linear zero curve guarantees < 1e-10 repricing error!)
    const priceInstWithTrial = (b, trialZ) => {
      if (b.type === "zero" || b.couponRate === 0) {
        return b.face * dfFromZero(trialZ, b.maturity, baseFreq);
      }
      const step = 1 / b.freq;
      const nPay = Math.max(1, Math.round(b.maturity * b.freq));
      const cpn = (b.face * b.couponRate) / b.freq;
      let pv = 0;
      for (let k = 1; k <= nPay; k++) {
        const tk = k === nPay ? b.maturity : k * step;
        const cf = k === nPay ? cpn + b.face : cpn;
        const zk = interpZero(tk, b.maturity, trialZ);
        pv += cf * dfFromZero(zk, tk, baseFreq);
      }
      return pv;
    };

    for (const b of inst) {
      let zSolved;
      if (b.type === "zero" || b.couponRate === 0) {
        const df = b.price / b.face;
        zSolved = baseFreq * (Math.pow(df, -1 / (baseFreq * b.maturity)) - 1);
      } else {
        let lo = -0.10, hi = 1.00;
        for (let it = 0; it < 70; it++) {
          const mid = 0.5 * (lo + hi);
          if (priceInstWithTrial(b, mid) > b.price) lo = mid;
          else hi = mid;
        }
        zSolved = 0.5 * (lo + hi);
      }
      mats.push(b.maturity);
      zeros.push(zSolved);
    }

    // Build curve nodes: spot rate, continuous spot rate, discount factor, implied forward rate
    const curve = mats.map((t, i) => {
      const z = zeros[i];
      const df = dfFromZero(z, t, baseFreq);
      const zCont = -Math.log(df) / t;
      let fwdRate = z;
      let fwdCont = zCont;
      if (i > 0) {
        const dt = t - mats[i - 1];
        const dfPrev = dfFromZero(zeros[i - 1], mats[i - 1], baseFreq);
        fwdCont = Math.log(dfPrev / df) / Math.max(1e-12, dt);
        fwdRate = baseFreq * (Math.pow(dfPrev / df, 1 / (baseFreq * Math.max(1e-12, dt))) - 1);
      }
      return {
        maturity: t,
        spotRate: z,
        spotRatePct: z * 100,
        continuousSpot: zCont,
        discountFactor: df,
        forwardRate: fwdRate,
        forwardRatePct: fwdRate * 100,
        continuousForward: fwdCont,
      };
    });

    // Nelson-Siegel (1987) 4-parameter fit: z(t) = b0 + b1*L1(t/lam) + b2*L2(t/lam)
    const fitNSAtLambda = (lam) => {
      const nNodes = mats.length;
      const X = mats.map((t) => {
        const x = Math.max(1e-8, t / lam);
        const l1 = (1 - Math.exp(-x)) / x;
        const l2 = l1 - Math.exp(-x);
        return [1, l1, l2];
      });
      // Normal equations (3x3) with tiny ridge for 2-node edge case
      const XtX = Array.from({ length: 3 }, () => Array(3).fill(0));
      const Xty = Array(3).fill(0);
      for (let i = 0; i < nNodes; i++) {
        for (let a = 0; a < 3; a++) {
          Xty[a] += X[i][a] * zeros[i];
          for (let b = 0; b < 3; b++) XtX[a][b] += X[i][a] * X[i][b];
        }
      }
      for (let a = 0; a < 3; a++) XtX[a][a] += 1e-12;
      const invM = pinvSymmetric(XtX);
      const beta = Array.from({ length: 3 }, (_, a) => invM[a].reduce((s, v, b) => s + v * Xty[b], 0));
      let sse = 0;
      const fitted = X.map((row, i) => {
        const yh = row[0] * beta[0] + row[1] * beta[1] + row[2] * beta[2];
        sse += (zeros[i] - yh) ** 2;
        return yh;
      });
      return { beta0: beta[0], beta1: beta[1], beta2: beta[2], lambda: lam, rmse: Math.sqrt(sse / nNodes), fitted };
    };

    let bestNS = null;
    for (let g = 0; g < 60; g++) {
      const lam = 0.1 * Math.pow(100, g / 59); // 0.1 to 10.0 log-spaced
      const cand = fitNSAtLambda(lam);
      if (!bestNS || cand.rmse < bestNS.rmse) bestNS = cand;
    }
    // Local golden-section polish around best lambda
    let lA = Math.max(0.05, bestNS.lambda * 0.7), lB = Math.min(20, bestNS.lambda * 1.4);
    const phiG = (Math.sqrt(5) - 1) / 2;
    for (let it = 0; it < 20; it++) {
      const m1 = lB - phiG * (lB - lA), m2 = lA + phiG * (lB - lA);
      const f1 = fitNSAtLambda(m1), f2 = fitNSAtLambda(m2);
      if (f1.rmse < bestNS.rmse) bestNS = f1;
      if (f2.rmse < bestNS.rmse) bestNS = f2;
      if (f1.rmse <= f2.rmse) lB = m2;
      else lA = m1;
    }
    const nelsonSiegel = {
      beta0: bestNS.beta0,
      beta1: bestNS.beta1,
      beta2: bestNS.beta2,
      lambda: bestNS.lambda,
      rmse: bestNS.rmse,
      rmseBp: bestNS.rmse * 10000,
    };

    // Optional targetBond analytics: model price, Z-Spread, Key Rate Durations & parallel shock
    let targetAnalytics = null;
    if (targetBond && typeof targetBond === "object") {
      const bMat = Number(targetBond.maturity);
      const bFreq = Math.max(1, Math.min(12, Math.trunc(Number(targetBond.freq) || baseFreq)));
      const bFace = Number(targetBond.face ?? targetBond.par) > 0 ? Number(targetBond.face ?? targetBond.par) : 100;
      const rawC = Number(targetBond.couponRate ?? targetBond.coupon ?? 0);
      const bCpnRate = rawC > 1 ? rawC / 100 : rawC;
      const mktP = Number(targetBond.marketPrice ?? targetBond.price);
      if (Number.isFinite(bMat) && bMat > 0) {
        const nPay = Math.max(1, Math.round(bMat * bFreq));
        const step = 1 / bFreq;
        const cpn = (bFace * bCpnRate) / bFreq;
        const cfs = Array.from({ length: nPay }, (_, k) => ({
          t: k + 1 === nPay ? bMat : (k + 1) * step,
          cf: k + 1 === nPay ? cpn + bFace : cpn,
        }));

        // P1-4 fix: convert baseFreq zero rate to equivalent bFreq compounding rate before adding Z-spread
        const toTargetFreq = (zBase) => (bFreq === baseFreq ? zBase : bFreq * (Math.pow(1 + zBase / baseFreq, baseFreq / bFreq) - 1));
        const priceUnderShift = (spread, shiftFn = null) =>
          cfs.reduce((acc, item) => {
            const zBase = interpZero(item.t) + (shiftFn ? shiftFn(item.t) : 0);
            const z = toTargetFreq(zBase) + spread;
            return acc + item.cf * Math.pow(1 + z / bFreq, -bFreq * item.t);
          }, 0);

        const modelPrice = priceUnderShift(0);
        const refPrice = Number.isFinite(mktP) && mktP > 0 ? mktP : modelPrice;

        // Solve exact Z-spread matching refPrice
        let zSpread = 0;
        if (Number.isFinite(mktP) && mktP > 0) {
          let lo = -0.25, hi = 1.00;
          for (let it = 0; it < 70; it++) {
            const mid = 0.5 * (lo + hi);
            if (priceUnderShift(mid) > mktP) lo = mid;
            else hi = mid;
          }
          zSpread = 0.5 * (lo + hi);
        }

        // Exact analytical Modified Duration along the Z-spread zero curve: - (1/P) dP/ds
        let negDpDs = 0;
        for (const item of cfs) {
          const z = toTargetFreq(interpZero(item.t)) + zSpread;
          const pv = item.cf * Math.pow(1 + z / bFreq, -bFreq * item.t);
          negDpDs += pv * (item.t / (1 + z / bFreq));
        }
        const modifiedDuration = negDpDs / Math.max(1e-12, refPrice);

        // Key Rate Durations via partition-of-unity tent shocks across curve nodes (sum(KRD) == Effective/Modified Duration!)
        const bump = 0.0005; // 5bp central difference for exact linear sensitivity
        const tentWeight = (t, k) => {
          const tk = mats[k];
          if (k === 0 && t <= tk) return 1;
          if (k === mats.length - 1 && t >= tk) return 1;
          if (k > 0 && t > mats[k - 1] && t <= tk) return (t - mats[k - 1]) / (tk - mats[k - 1]);
          if (k < mats.length - 1 && t > tk && t < mats[k + 1]) return (mats[k + 1] - t) / (mats[k + 1] - tk);
          return 0;
        };
        const keyRateDurations = mats.map((tm, k) => {
          const pUp = priceUnderShift(zSpread, (t) => bump * tentWeight(t, k));
          const pDn = priceUnderShift(zSpread, (t) => -bump * tentWeight(t, k));
          const krd = (pDn - pUp) / (2 * bump * refPrice);
          return { tenor: tm, krd };
        });
        const sumKrd = keyRateDurations.reduce((s, x) => s + x.krd, 0);

        const parShock = (Number(shockBp) || 100) * 1e-4;
        const pUpPar = priceUnderShift(zSpread + parShock);
        const pDnPar = priceUnderShift(zSpread - parShock);
        const effectiveDuration = (pDnPar - pUpPar) / (2 * parShock * refPrice);
        const effectiveConvexity = (pUpPar + pDnPar - 2 * refPrice) / (parShock * parShock * refPrice);

        targetAnalytics = {
          maturity: bMat,
          couponRate: bCpnRate,
          marketPrice: refPrice,
          modelPrice,
          zSpread,
          zSpreadBp: zSpread * 10000,
          modifiedDuration,
          effectiveDuration,
          effectiveConvexity,
          sumKrd,
          keyRateDurations,
          shockBp: Number(shockBp) || 100,
          priceAtShockUp: pUpPar,
          priceAtShockDown: pDnPar,
        };
      }
    }

    return {
      compoundingFreq: baseFreq,
      curve,
      nelsonSiegel,
      ...(targetAnalytics ? { targetBond: targetAnalytics, zSpreadBp: targetAnalytics.zSpreadBp, keyRateDurations: targetAnalytics.keyRateDurations } : {}),
    };
  }

  // Acklam's rational approximation for inverse standard normal CDF (|err| < 1.15e-9)
  function invNormCdf(p) {
    if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
    const pLow = 0.02425, pHigh = 1 - pLow;
    let q, r;
    if (p < pLow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= pHigh) {
      q = p - 0.5;
      r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // 3.20 Fisher Permutation / Randomization Inference (Young 2019 QJE `ritest`)
  function randomizationInference(rowsOrDataset, {
    y,
    treat,
    treatment = "",
    x = [],
    controls = [],
    fe = [],
    entity = "",
    time = "",
    extraFE = [],
    clusterCol = null,
    cluster = null,
    seType = "",
    nPerms = 300,
    seed = 42,
    twoSided = true,
  } = {}) {
    const rawRows = Array.isArray(rowsOrDataset)
      ? rowsOrDataset
      : (Array.isArray(rowsOrDataset?.rows) ? rowsOrDataset.rows : []);
    if (!rawRows.length) fail("randomizationInference 需要非空观测行 rows 或数据集。");

    const yCol = String(y || "").trim();
    const dCol = String(treat || treatment || "").trim();
    if (!yCol || !dCol) fail("randomizationInference 需要因变量 y 与处理变量 treat。");
    const xArr = Array.isArray(x) ? x.map((s) => String(s || "").trim()).filter(Boolean) : (typeof x === "string" && x.trim() ? [x.trim()] : []);
    const cArr = Array.isArray(controls) ? controls.map((s) => String(s || "").trim()).filter(Boolean) : [];
    const ctrlCols = [...new Set([...xArr, ...cArr])].filter((c) => c !== yCol && c !== dCol);
    const feSpecs = [...new Set([
      ...(Array.isArray(fe) ? fe : (fe ? [fe] : [])),
      ...(entity ? [entity] : []),
      ...(time ? [time] : []),
      ...(Array.isArray(extraFE) ? extraFE : []),
    ].map((s) => String(s || "").trim()).filter(Boolean))];
    const cCol = String(clusterCol || cluster || "").trim();

    const feRawCols = [...new Set(feSpecs.flatMap((sp) => sp.split("#").map((s) => s.trim()).filter(Boolean)))];
    const reqNum = [yCol, dCol, ...ctrlCols];
    const reqCat = [...new Set([...feRawCols, ...(cCol ? [cCol] : [])])];

    const Y = [];
    const D = [];
    const W = ctrlCols.map(() => []);
    const feGroups = feSpecs.map(() => []);
    const clusterVals = cCol ? [] : null;

    for (const row of rawRows) {
      if (!row || typeof row !== "object") continue;
      const yv = asNumber(row[yCol]);
      const dv = asNumber(row[dCol]);
      if (!Number.isFinite(yv) || !Number.isFinite(dv)) continue;
      let ok = true;
      const wv = [];
      for (let j = 0; j < ctrlCols.length; j++) {
        const v = asNumber(row[ctrlCols[j]]);
        if (!Number.isFinite(v)) { ok = false; break; }
        wv.push(v);
      }
      if (!ok) continue;
      for (const kc of reqCat) {
        if (missing(row[kc])) { ok = false; break; }
      }
      if (!ok) continue;

      Y.push(yv);
      D.push(dv);
      for (let j = 0; j < ctrlCols.length; j++) W[j].push(wv[j]);
      for (let f = 0; f < feSpecs.length; f++) {
        const parts = feSpecs[f].split("#").map((s) => s.trim()).filter(Boolean);
        feGroups[f].push(parts.length === 1 ? String(row[parts[0]]).trim() : parts.map((p) => String(row[p]).trim()).join("\x1f"));
      }
      if (clusterVals) clusterVals.push(String(row[cCol]).trim());
    }

    const n = Y.length;
    if (n < ctrlCols.length + 6) fail(`randomizationInference 有效完整观测不足 (n=${n})。`);

    // 1. Baseline observed estimate (conventional SE default = HC1 for naive vs RI divergence audit; also compute cluster SE if clusterCol given)
    const baseSeType = String(seType || "hc1").trim().toLowerCase();
    const baseFit = fitLinearCore(Y, [D, ...W], [dCol, ...ctrlCols], {
      feGroups,
      seType: baseSeType === "cluster" && cCol ? "cluster" : (baseSeType === "classical" ? "classical" : "hc1"),
      clusterGroups: baseSeType === "cluster" && cCol ? clusterVals : null,
      protectedCount: 1,
    });
    const observedCoef = baseFit.xTerm.coef;
    const convSe = baseFit.xTerm.se;
    const convP = baseFit.xTerm.p;

    let clusterSe = null, clusterP = null;
    if (cCol) {
      try {
        const clFit = fitLinearCore(Y, [D, ...W], [dCol, ...ctrlCols], {
          feGroups,
          seType: "cluster",
          clusterGroups: clusterVals,
          protectedCount: 1,
        });
        clusterSe = clFit.xTerm.se;
        clusterP = clFit.xTerm.p;
      } catch { /* ignore tiny cluster fallback */ }
    }

    // 2. Pre-compile integer FE codes & fast typed-array demeaning for < 60ms permutation loop
    const nFe = feGroups.length;
    const feCompiled = feGroups.map((gArr) => {
      const idMap = new Map();
      const codes = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        let id = idMap.get(gArr[i]);
        if (id === undefined) { id = idMap.size; idMap.set(gArr[i], id); }
        codes[i] = id;
      }
      const k = idMap.size;
      const counts = new Float64Array(k);
      for (let i = 0; i < n; i++) counts[codes[i]]++;
      return { codes, counts, sums: new Float64Array(k), k };
    });

    const fastDemeanInto = (src, dst) => {
      for (let i = 0; i < n; i++) dst[i] = src[i];
      if (!nFe) return dst;
      const maxIt = nFe === 1 ? 1 : 40;
      for (let it = 0; it < maxIt; it++) {
        let maxShift = 0;
        for (let f = 0; f < nFe; f++) {
          const { codes, counts, sums, k } = feCompiled[f];
          sums.fill(0);
          for (let i = 0; i < n; i++) sums[codes[i]] += dst[i];
          for (let g = 0; g < k; g++) {
            const mean = sums[g] / counts[g];
            sums[g] = mean;
            if (Math.abs(mean) > maxShift) maxShift = Math.abs(mean);
          }
          for (let i = 0; i < n; i++) dst[i] -= sums[codes[i]];
        }
        if (maxShift < 1e-9) break;
      }
      return dst;
    };

    // 3. Pre-residualize Y and build orthonormal basis Q of [1 (if no FE), demeaned W] ONCE (Frisch-Waugh-Lovell)
    const yTilde = fastDemeanInto(Y, new Float64Array(n));
    const basisCols = [];
    if (!nFe) {
      const ones = new Float64Array(n);
      ones.fill(1);
      basisCols.push(ones);
    }
    for (let j = 0; j < ctrlCols.length; j++) {
      basisCols.push(fastDemeanInto(W[j], new Float64Array(n)));
    }
    const Q = [];
    for (const col of basisCols) {
      const v = Float64Array.from(col);
      // Double Modified Gram-Schmidt for machine-precision orthogonality
      for (let pass = 0; pass < 2; pass++) {
        for (let b = 0; b < Q.length; b++) {
          const qb = Q[b];
          let proj = 0;
          for (let i = 0; i < n; i++) proj += qb[i] * v[i];
          for (let i = 0; i < n; i++) v[i] -= proj * qb[i];
        }
      }
      let norm2 = 0;
      for (let i = 0; i < n; i++) norm2 += v[i] * v[i];
      if (norm2 > 1e-14) {
        const invN = 1 / Math.sqrt(norm2);
        for (let i = 0; i < n; i++) v[i] *= invN;
        Q.push(v);
      }
    }
    const nQ = Q.length;
    for (let b = 0; b < nQ; b++) {
      const qb = Q[b];
      let proj = 0;
      for (let i = 0; i < n; i++) proj += qb[i] * yTilde[i];
      for (let i = 0; i < n; i++) yTilde[i] -= proj * qb[i];
    }

    // 4. Prepare cluster assignment structure & seeded Mulberry32 PRNG
    const reps = Math.max(20, Math.min(5000, Math.trunc(Number(nPerms) || 300)));
    let state = (Math.trunc(Number(seed)) || 42) >>> 0;
    const randU = () => {
      state = (state + 0x6D2B79F5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    let clusterMembers = null;
    let clusterTreats = null;
    let clusterConstant = true;
    let clusterTraj = null;
    let nClusters = 0;

    if (clusterVals) {
      const cMap = new Map();
      for (let i = 0; i < n; i++) {
        let arr = cMap.get(clusterVals[i]);
        if (!arr) { arr = []; cMap.set(clusterVals[i], arr); }
        arr.push(i);
      }
      clusterMembers = [...cMap.values()];
      nClusters = clusterMembers.length;
      if (nClusters < 3) fail(`randomizationInference 聚类数不足（${nClusters} < 3），无法执行聚类级置换。`);
      clusterTreats = new Float64Array(nClusters);
      clusterTraj = clusterMembers.map((idxs, g) => {
        const first = D[idxs[0]];
        clusterTreats[g] = first;
        const traj = new Float64Array(idxs.length);
        for (let k = 0; k < idxs.length; k++) {
          traj[k] = D[idxs[k]];
          if (Math.abs(traj[k] - first) > 1e-12) clusterConstant = false;
        }
        return traj;
      });
    }

    const dPerm = new Float64Array(n);
    const dWork = new Float64Array(n);
    const permIdx = clusterMembers ? Int32Array.from({ length: nClusters }, (_, i) => i) : Int32Array.from({ length: n }, (_, i) => i);
    const permCoefs = new Float64Array(reps);

    let exceedTwo = 0;
    let exceedOne = 0;
    let leCount = 0;
    let sumP = 0;
    let sumP2 = 0;
    const absObs = Math.abs(observedCoef);

    for (let b = 0; b < reps; b++) {
      // Fisher-Yates shuffle
      for (let i = permIdx.length - 1; i > 0; i--) {
        const j = Math.floor(randU() * (i + 1));
        const tmp = permIdx[i];
        permIdx[i] = permIdx[j];
        permIdx[j] = tmp;
      }

      if (clusterMembers) {
        if (clusterConstant) {
          for (let g = 0; g < nClusters; g++) {
            const val = clusterTreats[permIdx[g]];
            const mem = clusterMembers[g];
            for (let k = 0; k < mem.length; k++) dPerm[mem[k]] = val;
          }
        } else {
          for (let g = 0; g < nClusters; g++) {
            const srcTraj = clusterTraj[permIdx[g]];
            const sLen = srcTraj.length;
            const mem = clusterMembers[g];
            for (let k = 0; k < mem.length; k++) dPerm[mem[k]] = srcTraj[k % sLen];
          }
        }
      } else {
        for (let i = 0; i < n; i++) dPerm[i] = D[permIdx[i]];
      }

      // Fast FWL residualization of dPerm
      fastDemeanInto(dPerm, dWork);
      for (let q = 0; q < nQ; q++) {
        const qb = Q[q];
        let proj = 0;
        for (let i = 0; i < n; i++) proj += qb[i] * dWork[i];
        for (let i = 0; i < n; i++) dWork[i] -= proj * qb[i];
      }

      let num = 0, den = 0;
      for (let i = 0; i < n; i++) {
        const di = dWork[i];
        num += di * yTilde[i];
        den += di * di;
      }
      const betaB = den > 1e-14 ? num / den : 0;
      permCoefs[b] = betaB;
      sumP += betaB;
      sumP2 += betaB * betaB;
      if (Math.abs(betaB) >= absObs - 1e-12) exceedTwo++;
      if ((observedCoef >= 0 && betaB >= observedCoef - 1e-12) || (observedCoef < 0 && betaB <= observedCoef + 1e-12)) exceedOne++;
      if (betaB <= observedCoef) leCount++;
    }

    const sorted = Array.from(permCoefs).sort((a, b) => a - b);
    const qAt = (p) => {
      const pos = (sorted.length - 1) * p;
      const lo = Math.floor(pos), hi = Math.ceil(pos);
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
    };
    const nullMean = sumP / reps;
    const nullSd = Math.sqrt(Math.max(0, sumP2 / reps - nullMean * nullMean));
    const riPValueTwo = (1 + exceedTwo) / (reps + 1);
    const riPValueOne = (1 + exceedOne) / (reps + 1);
    const riPValue = twoSided ? riPValueTwo : riPValueOne;

    // 10-bin histogram of permutation null distribution
    const hMin = sorted[0], hMax = sorted[sorted.length - 1];
    const nBins = 10;
    const span = Math.max(1e-12, hMax - hMin);
    const bw = span / nBins;
    const histogram = Array.from({ length: nBins }, (_, bi) => ({
      binStart: hMin + bi * bw,
      binEnd: hMin + (bi + 1) * bw,
      count: 0,
    }));
    for (const v of sorted) {
      const bi = Math.min(nBins - 1, Math.max(0, Math.floor((v - hMin) / bw)));
      histogram[bi].count++;
    }

    return {
      y: yCol,
      treat: dCol,
      controls: ctrlCols,
      fe: feSpecs,
      nObs: n,
      nPerms: reps,
      seed: Math.trunc(Number(seed)) || 42,
      clusterLevel: Boolean(cCol),
      clusterCol: cCol || null,
      nClusters: cCol ? nClusters : null,
      observedCoef,
      convSe,
      convP,
      ...(clusterSe != null ? { clusterSe, clusterP } : {}),
      riPValue,
      riPValueTwoSided: riPValueTwo,
      riPValueOneSided: riPValueOne,
      nullMean,
      nullSd,
      ci95: [qAt(0.025), qAt(0.975)],
      nullCi95: [qAt(0.025), qAt(0.975)],
      quantileRank: leCount / reps,
      histogram,
      divergenceFlag: Boolean(convP < 0.05 && riPValue >= 0.10),
    };
  }

  // 3.21 Cluster-Adjusted Statistical Power & Minimum Detectable Effect (MDE)
  function powerMDE({
    n = null,
    clusters = null,
    clusterSize = null,
    icc = 0,
    r2 = 0,
    treatShare = 0.5,
    alpha = 0.05,
    power = 0.80,
    mde = null,
    outcomeSd = 1,
    twoSided = true,
  } = {}) {
    const pTreat = Math.max(0.01, Math.min(0.99, Number.isFinite(Number(treatShare)) ? Number(treatShare) : 0.5));
    const iccVal = Math.max(0, Math.min(0.999, Number.isFinite(Number(icc)) ? Number(icc) : 0));
    const r2Val = Math.max(0, Math.min(0.999, Number.isFinite(Number(r2)) ? Number(r2) : 0));
    const alphaVal = Math.max(1e-6, Math.min(0.5, Number.isFinite(Number(alpha)) ? Number(alpha) : 0.05));
    const targetPower = Math.max(0.05, Math.min(0.9999, Number.isFinite(Number(power)) ? Number(power) : 0.80));
    const sdY = Number(outcomeSd) > 0 ? Number(outcomeSd) : 1;

    const rawN = n != null && Number(n) > 0 ? Number(n) : null;
    const rawCl = clusters != null && Number(clusters) > 0 ? Number(clusters) : null;
    const rawM = clusterSize != null && Number(clusterSize) > 0 ? Number(clusterSize) : null;
    const rawMde = mde != null && Number(mde) > 0 ? Math.abs(Number(mde)) : null;

    let totalN = rawN;
    let effClusterSize = rawM;
    let effClusters = rawCl;
    if (rawCl != null && rawM != null) {
      totalN = rawCl * rawM;
    } else if (rawN != null && rawCl != null && rawM == null) {
      effClusterSize = rawN / rawCl;
    } else if (rawN != null && rawM != null && rawCl == null) {
      effClusters = rawN / rawM;
    }

    if (totalN == null && rawMde == null) {
      fail("powerMDE 需要至少提供样本量 (n 或 clusters+clusterSize) 或目标最小可检测效应 mde。");
    }

    const deff = effClusterSize != null && effClusterSize > 1
      ? 1 + Math.max(0, effClusterSize - 1) * iccVal
      : 1;
    const effectiveN = totalN != null ? totalN / deff : null;
    const zCrit = invNormCdf(twoSided ? 1 - alphaVal / 2 : 1 - alphaVal);
    const zPow = invNormCdf(targetPower);
    const varFactor = (sdY * sdY * (1 - r2Val)) / (pTreat * (1 - pTreat));

    let achievableMde = null;
    let seAtN = null;
    if (effectiveN != null && effectiveN > 0) {
      seAtN = Math.sqrt(varFactor / effectiveN);
      achievableMde = (zCrit + zPow) * seAtN;
    }

    let exPostPower = null;
    if (rawMde != null && seAtN != null && seAtN > 0) {
      const ncp = rawMde / seAtN;
      exPostPower = twoSided
        ? normCdf(ncp - zCrit) + normCdf(-ncp - zCrit)
        : normCdf(ncp - zCrit);
    }

    const activeMde = rawMde != null ? rawMde : achievableMde;
    const rawRequiredN = activeMde > 0
      ? deff * ((zCrit + zPow) ** 2 * varFactor) / (activeMde * activeMde)
      : null;
    const requiredN = rawRequiredN != null ? Math.max(2, Math.ceil(rawRequiredN - 1e-9)) : null;
    const requiredClusters = requiredN != null && effClusterSize != null && effClusterSize > 0
      ? Math.max(2, Math.ceil(requiredN / effClusterSize - 1e-9))
      : null;

    return {
      deff,
      effectiveN,
      totalN,
      clusters: effClusters,
      clusterSize: effClusterSize,
      mde: activeMde,
      mdeSd: activeMde != null ? activeMde / sdY : null,
      achievableMde,
      achievableMdeSd: achievableMde != null ? achievableMde / sdY : null,
      se: seAtN,
      exPostPower,
      requiredN,
      requiredClusters,
      targetPower,
      alpha: alphaVal,
      r2: r2Val,
      icc: iccVal,
      treatShare: pTreat,
      outcomeSd: sdY,
      twoSided: Boolean(twoSided),
      underpoweredFlag: exPostPower !== null && exPostPower < 0.80,
    };
  }

  // 3.22 Brinson-Hood-Beebower Sector Attribution & Multi-Factor Time-Series Alpha Attribution
  function factorAttribution({
    returns = null,
    factors = null,
    benchmarkReturns = null,
    rf = 0,
    rfAnnual = null,
    periodsPerYear = 12,
    hacLags = null,
    sectors = null,
    rows = null,
    returnCol = "",
    factorCols = null,
    benchmarkCol = "",
    rfCol = "",
  } = {}) {
    const ppy = Math.max(1, Number(periodsPerYear) || 12);
    let brinsonRes = null;
    let factorRes = null;

    // Mode A: Brinson-Hood-Beebower Allocation / Selection / Interaction Attribution
    if (Array.isArray(sectors) && sectors.length > 0) {
      const rawSec = sectors
        .filter((s) => s && typeof s === "object")
        .map((s, idx) => ({
          name: String(s.name || s.sector || `Sector_${idx + 1}`),
          wp: Number(s.portWeight ?? s.wp ?? s.wP ?? 0),
          wb: Number(s.benchWeight ?? s.wb ?? s.wB ?? 0),
          rp: Number(s.portReturn ?? s.rp ?? s.rP ?? 0),
          rb: Number(s.benchReturn ?? s.rb ?? s.rB ?? 0),
        }))
        .filter((s) => Number.isFinite(s.wp) && Number.isFinite(s.wb) && Number.isFinite(s.rp) && Number.isFinite(s.rb));
      if (!rawSec.length) fail("factorAttribution.sectors 缺少有效板块权重与收益数据。");

      let sumWp = rawSec.reduce((a, s) => a + s.wp, 0);
      let sumWb = rawSec.reduce((a, s) => a + s.wb, 0);
      const scaleWp = sumWp > 2 ? 100 : 1;
      const scaleWb = sumWb > 2 ? 100 : 1;
      const sec = rawSec.map((s) => ({
        name: s.name,
        portWeight: s.wp / scaleWp,
        benchWeight: s.wb / scaleWb,
        portReturn: s.rp,
        benchReturn: s.rb,
      }));
      sumWp = sec.reduce((a, s) => a + s.portWeight, 0);
      sumWb = sec.reduce((a, s) => a + s.benchWeight, 0);
      // Normalize gently only if slightly off due to rounding (within 1%)
      if (Math.abs(sumWp - 1) > 1e-9 && Math.abs(sumWp - 1) <= 0.01 && sumWp > 0) {
        for (const s of sec) s.portWeight /= sumWp;
      }
      if (Math.abs(sumWb - 1) > 1e-9 && Math.abs(sumWb - 1) <= 0.01 && sumWb > 0) {
        for (const s of sec) s.benchWeight /= sumWb;
      }

      const portReturn = sec.reduce((a, s) => a + s.portWeight * s.portReturn, 0);
      const benchReturn = sec.reduce((a, s) => a + s.benchWeight * s.benchReturn, 0);
      const totalActiveReturn = portReturn - benchReturn;

      let totAlloc = 0, totSel = 0, totInter = 0;
      const sectorBreakdown = sec.map((s) => {
        const dw = s.portWeight - s.benchWeight;
        const dr = s.portReturn - s.benchReturn;
        const allocationEffect = dw * (s.benchReturn - benchReturn);
        const selectionEffect = s.benchWeight * dr;
        const interactionEffect = dw * dr;
        const totalEffect = allocationEffect + selectionEffect + interactionEffect;
        totAlloc += allocationEffect;
        totSel += selectionEffect;
        totInter += interactionEffect;
        return {
          name: s.name,
          portWeight: s.portWeight,
          benchWeight: s.benchWeight,
          activeWeight: dw,
          portReturn: s.portReturn,
          benchReturn: s.benchReturn,
          allocationEffect,
          selectionEffect,
          interactionEffect,
          totalEffect,
        };
      });
      const identityError = Math.abs(totalActiveReturn - (totAlloc + totSel + totInter));
      brinsonRes = {
        portReturn,
        benchReturn,
        totalActiveReturn,
        allocation: totAlloc,
        selection: totSel,
        interaction: totInter,
        identityError,
        sectors: sectorBreakdown,
      };
    }

    // Mode B: Multi-Factor Time-Series Alpha (Newey-West HAC) & Benchmark Risk-Adjusted Ratios
    let retArr = Array.isArray(returns) ? returns.map(Number) : null;
    let fMap = null;
    let benchArr = Array.isArray(benchmarkReturns) ? benchmarkReturns.map(Number) : null;
    let rfArr = Array.isArray(rf) ? rf.map(Number) : null;

    if (!retArr && Array.isArray(rows) && rows.length && returnCol) {
      retArr = rows.map((r) => asNumber(r[returnCol]));
      const fNames = Array.isArray(factorCols) && factorCols.length ? factorCols : [];
      if (fNames.length) {
        fMap = Object.fromEntries(fNames.map((fn) => [fn, rows.map((r) => asNumber(r[fn]))]));
      }
      if (benchmarkCol) benchArr = rows.map((r) => asNumber(r[benchmarkCol]));
      if (rfCol) rfArr = rows.map((r) => asNumber(r[rfCol]));
    } else if (retArr && factors) {
      if (Array.isArray(factors) && factors.length && typeof factors[0] === "object" && !Array.isArray(factors[0])) {
        const keys = Object.keys(factors[0]).filter((k) => !/^(?:date|time|month|period|return|ret|rf)$/i.test(k));
        fMap = Object.fromEntries(keys.map((k) => [k, factors.map((r) => asNumber(r[k]))]));
        if (!rfArr && factors[0].rf != null) rfArr = factors.map((r) => asNumber(r.rf));
      } else if (factors && typeof factors === "object" && !Array.isArray(factors)) {
        fMap = Object.fromEntries(
          Object.entries(factors)
            .filter(([, arr]) => Array.isArray(arr))
            .map(([k, arr]) => [k, arr.map(Number)])
        );
      }
    }

    if (retArr && retArr.length >= 6) {
      const fNames = fMap ? Object.keys(fMap) : [];
      const scalarRf = rfAnnual != null && Number.isFinite(Number(rfAnnual))
        ? Number(rfAnnual) / ppy
        : (Number.isFinite(Number(rf)) ? Number(rf) : 0);

      const cleanIdx = [];
      for (let t = 0; t < retArr.length; t++) {
        if (!Number.isFinite(retArr[t])) continue;
        if (rfArr && !Number.isFinite(rfArr[t])) continue;
        if (benchArr && !Number.isFinite(benchArr[t])) continue;
        if (fNames.some((fn) => !Number.isFinite(fMap[fn][t]))) continue;
        cleanIdx.push(t);
      }
      const T = cleanIdx.length;
      if (T < fNames.length + 4) fail(`factorAttribution 有效时间序列观测不足 (T=${T})。`);

      const rp = cleanIdx.map((t) => retArr[t]);
      const rfVec = cleanIdx.map((t) => (rfArr ? rfArr[t] : scalarRf));
      const exRp = rp.map((r, i) => r - rfVec[i]);
      const fCols = fNames.map((fn) => cleanIdx.map((t) => fMap[fn][t]));

      // Derive benchmark returns from MKT factor if benchmarkReturns not passed
      let rb = benchArr ? cleanIdx.map((t) => benchArr[t]) : null;
      const mktIdx = fNames.findIndex((fn) => /^(?:mkt|mkt_rf|mktrf|market|rm_rf|rmrf)$/i.test(fn));
      if (!rb && mktIdx >= 0) {
        rb = fCols[mktIdx].map((m, i) => m + rfVec[i]);
      }

      // Risk-adjusted performance metrics
      const meanOf = (a) => a.reduce((s, v) => s + v, 0) / a.length;
      const sdOf = (a) => {
        if (a.length < 2) return 0;
        const m = meanOf(a);
        return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
      };
      let wealth = 1, peak = 1, maxDrawdown = 0;
      for (const r of rp) {
        wealth *= 1 + r;
        if (wealth > peak) peak = wealth;
        const dd = peak > 0 ? (peak - wealth) / peak : 0;
        if (dd > maxDrawdown) maxDrawdown = dd;
      }
      const annReturn = wealth > 0 ? Math.pow(wealth, ppy / T) - 1 : meanOf(rp) * ppy;
      const meanEx = meanOf(exRp);
      const sdEx = sdOf(exRp);
      const annVol = sdOf(rp) * Math.sqrt(ppy);
      const sharpe = sdEx > 1e-12 ? (meanEx / sdEx) * Math.sqrt(ppy) : null;
      const downSq = exRp.reduce((s, v) => s + (v < 0 ? v * v : 0), 0) / T;
      const downDev = Math.sqrt(downSq);
      const sortino = downDev > 1e-12 ? (meanEx / downDev) * Math.sqrt(ppy) : null;
      const calmar = maxDrawdown > 1e-12 ? annReturn / maxDrawdown : null;

      let trackingError = null, informationRatio = null, upsideCapture = null, downsideCapture = null, hitRate = null;
      if (rb) {
        const active = rp.map((r, i) => r - rb[i]);
        const te = sdOf(active) * Math.sqrt(ppy);
        trackingError = te;
        informationRatio = te > 1e-12 ? (meanOf(active) * ppy) / te : null;
        const upIdx = rb.map((b, i) => (b > 0 ? i : -1)).filter((i) => i >= 0);
        const dnIdx = rb.map((b, i) => (b < 0 ? i : -1)).filter((i) => i >= 0);
        if (upIdx.length) {
          const mB = meanOf(upIdx.map((i) => rb[i]));
          const mP = meanOf(upIdx.map((i) => rp[i]));
          if (Math.abs(mB) > 1e-12) upsideCapture = mP / mB;
        }
        if (dnIdx.length) {
          const mB = meanOf(dnIdx.map((i) => rb[i]));
          const mP = meanOf(dnIdx.map((i) => rp[i]));
          if (Math.abs(mB) > 1e-12) downsideCapture = mP / mB;
        }
        hitRate = active.filter((v) => v > 0).length / T;
      } else {
        hitRate = rp.filter((v) => v > 0).length / T;
      }

      // Multi-factor Newey-West HAC Regression
      let alphaMonthly = null, alphaAnnual = null, alphaSe = null, alphaT = null, alphaP = null;
      let betas = {}, betaMap = {}, r2 = null, adjR2 = null, treynor = null;
      if (fNames.length > 0) {
        const effLags = hacLags != null && Number.isInteger(Number(hacLags))
          ? Math.max(0, Number(hacLags))
          : Math.max(1, Math.floor(4 * Math.pow(T / 100, 2 / 9)));
        const fit = fitLinearCore(exRp, fCols, fNames, { seType: "hac", maxLags: effLags, protectedCount: 0 });
        const intercept = fit.terms.find((tm) => tm.name === "(Intercept)") || fit.terms[0];
        alphaMonthly = intercept ? intercept.coef : 0;
        alphaAnnual = alphaMonthly * ppy;
        alphaSe = intercept ? intercept.se : null;
        alphaT = intercept ? intercept.t : null;
        alphaP = intercept ? intercept.p : null;
        for (const fn of fNames) {
          const tm = fit.terms.find((x) => x.name === fn);
          if (tm) {
            betas[fn] = { coef: tm.coef, se: tm.se, t: tm.t, p: tm.p, stars: tm.stars };
            betaMap[fn] = tm.coef;
          }
        }
        r2 = fit.r2;
        adjR2 = fit.adjustedR2;
        const mktBeta = mktIdx >= 0 ? betaMap[fNames[mktIdx]] : betaMap[fNames[0]];
        if (Number.isFinite(mktBeta) && Math.abs(mktBeta) > 1e-8) {
          treynor = (meanEx * ppy) / mktBeta;
        }
      }

      factorRes = {
        nObs: T,
        periodsPerYear: ppy,
        annReturn,
        annVol,
        alphaMonthly,
        alphaAnnual,
        alphaSe,
        alphaT,
        alphaP,
        betas,
        betaMap,
        r2,
        adjR2,
        sharpe,
        sortino,
        calmar,
        maxDrawdown,
        trackingError,
        informationRatio,
        treynor,
        upsideCapture,
        downsideCapture,
        hitRate,
      };
    }

    if (!brinsonRes && !factorRes) {
      fail("factorAttribution 需要提供 sectors（Brinson 归因）或 returns + factors（多因子时间序列归因）。");
    }

    const mode = brinsonRes && factorRes ? "combined" : (brinsonRes ? "brinson" : "factor");
    return {
      mode,
      ...(brinsonRes || {}),
      ...(factorRes || {}),
      ...(brinsonRes ? { brinson: brinsonRes } : {}),
      ...(factorRes ? { factorModel: factorRes } : {}),
    };
  }

  // 3.10 Journal Three-Line Table Formatter (Markdown + Booktabs LaTeX)
  function formatRegTable({
    models = [],
    title = "",
    style = "aer",
    seFormat = "",
    digits = 3,
    showControls = true,
    keepVars = null,
    feRows = null,
    extraStats = null,
    notes = "",
    output = "both",
  } = {}) {
    const inputList = Array.isArray(models)
      ? models
      : (Array.isArray(models?.models) ? models.models : []);
    const rawList = [];
    for (const item of inputList) {
      if (!item || typeof item !== "object") continue;
      if (Array.isArray(item.models) && !Array.isArray(item.terms) && item.coefficient == null) {
        for (const sub of item.models) if (sub && typeof sub === "object") rawList.push(sub);
      } else if (item.model && typeof item.model === "object" && !Array.isArray(item.terms) && item.coefficient == null) {
        rawList.push({ ...item.model, ...item, terms: item.model.terms });
      } else {
        rawList.push(item);
      }
    }
    if (!rawList.length) fail("formatRegTable 需要至少 1 个模型结果（models 数组）。");
    const st = String(style || "aer").toLowerCase();
    const isCn = st === "erj_cn" || st === "cn" || st === "cjf";
    const useT = seFormat ? String(seFormat).toLowerCase() === "t" : isCn;
    const d = Math.max(2, Math.min(6, Math.trunc(Number(digits) || 3)));
    const fmtNum = (v) => (Number.isFinite(Number(v)) ? Number(v).toFixed(d) : "");
    const fmtInt = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)).toLocaleString("en-US") : "—");
    const texEsc = (s) => String(s ?? "").replace(/\\/g, "\\textbackslash{}").replace(/([&%$#_{}])/g, "\\$1").replace(/~/g, "\\textasciitilde{}").replace(/\^/g, "\\textasciicircum{}");

    const formatSeCluster = (m, settings) => {
      const rawType = String(m.seType || settings.seType || "").trim();
      const tl = rawType.toLowerCase();
      const rawCluster = m.clusterCol ?? m.cluster ?? settings.clusterCol ?? "";
      const cCols = Array.isArray(rawCluster)
        ? rawCluster.map((s) => String(s || "").trim()).filter(Boolean)
        : (typeof rawCluster === "string" && rawCluster.trim()
            ? rawCluster.split(/[,+]/).map((s) => s.trim()).filter(Boolean)
            : []);
      const hacLags = m.hacLags ?? settings.hacLags ?? null;
      if (tl === "twoway" || tl === "two-way" || tl === "cgm" || tl === "petersen" || (cCols.length >= 2 && (!tl || tl === "cluster"))) {
        const dims = cCols.length >= 2 ? `${cCols[0]}, ${cCols[1]}` : (cCols[0] || "");
        if (isCn) return dims ? `双向聚类 (${dims})` : "双向聚类";
        return dims ? `Two-way (${dims})` : "Two-way";
      }
      if (tl === "cluster" || tl === "clustered") {
        const dim = cCols[0] || "";
        if (isCn) return dim ? `聚类 (${dim})` : "聚类标准误";
        return dim ? `Cluster (${dim})` : "Cluster";
      }
      if (tl === "hac" || tl.startsWith("hac") || tl === "newey-west" || tl === "nw") {
        const lagStr = hacLags != null && Number.isFinite(Number(hacLags)) ? `(L=${hacLags})` : "";
        return rawType.toUpperCase().startsWith("HAC(") ? rawType : `HAC${lagStr}`;
      }
      if (tl === "hc1" || tl === "robust" || tl === "white") return isCn ? "稳健 (HC1)" : "HC1";
      if (tl === "bootstrap" || tl === "boot") return isCn ? "自助法 (Bootstrap)" : "Bootstrap";
      if (tl === "classical" || tl === "ols" || tl === "homoskedastic") return isCn ? "经典 OLS" : "Classical";
      if (m.shanken || m.mode === "twoPass") return isCn ? "FM / Shanken" : "FM / Shanken";
      if (rawType) return rawType;
      if (cCols.length >= 2) return isCn ? `双向聚类 (${cCols[0]}, ${cCols[1]})` : `Two-way (${cCols[0]}, ${cCols[1]})`;
      if (cCols.length === 1) return isCn ? `聚类 (${cCols[0]})` : `Cluster (${cCols[0]})`;
      return "";
    };

    // Normalize heterogenous model objects (compare/estimate/regressIV/famaMacBeth/timeseries/custom)
    const normModels = rawList.map((m, idx) => {
      const label = String(m.label || m.title || m.spec || m.depVar || `(${idx + 1})`);
      const specText = `${m.label || ""} ${m.title || ""} ${m.spec || ""} ${m.specification || ""} ${m.feDesc || ""}`.trim();
      let terms = Array.isArray(m.terms) ? m.terms : [];
      if (!terms.length && m.coefficient != null) {
        terms = [{ name: m.x || m.settings?.x || "X", coef: m.coefficient, se: m.se, t: m.t, p: m.p, stars: m.stars }];
      }
      const termMap = new Map();
      for (const tm of terms) {
        if (!tm?.name) continue;
        const se = tm.se ?? tm.seNW ?? tm.seHac ?? tm.seFM ?? tm.seShanken ?? NaN;
        const t = tm.t ?? tm.tNW ?? tm.tHac ?? tm.tFM ?? tm.tShanken ?? (Number.isFinite(se) && se > 0 ? tm.coef / se : NaN);
        const p = tm.p ?? tm.pNW ?? tm.pHac ?? tm.pFM ?? tm.pShanken ?? NaN;
        const stars = tm.stars ?? tm.starsNW ?? tm.starsHac ?? tm.starsShanken ?? starsOf(p);
        termMap.set(tm.name, { coef: tm.coef, se, t, p, stars });
      }
      const settings = m.settings || {};
      const customFe = m.fe && typeof m.fe === "object" ? { ...m.fe } : {};
      const entityCol = String(m.entityCol || m.entity || settings.idCol || settings.entity || "").trim();
      const timeCol = String(m.timeCol || m.time || settings.timeCol || settings.time || "").trim();
      const extraFE = (Array.isArray(m.extraFE) ? m.extraFE : (Array.isArray(settings.extraFE) ? settings.extraFE : []))
        .map((s) => String(s || "").trim())
        .filter(Boolean);
      const hasExplicitEntity = typeof m.entityFE === "boolean" || typeof settings.entityFE === "boolean";
      const hasExplicitTime = typeof m.timeFE === "boolean" || typeof settings.timeFE === "boolean";
      const inferredTwfe = /双向\s*(?:FE|固定效应)|two[-\s]*way\s*(?:fe|fixed\s*effect)|\bTWFE\b/i.test(specText);
      const inferredEntity = inferredTwfe || /(?:个体|企业|公司|firm|entity|individual|stock|bank|city|province)(?:\s*(?:\+|&|\/|和|与)\s*(?:年份|年度|时间|year|time|period))?\s*(?:FE|固定效应|fixed\s*effect)/i.test(specText);
      const inferredTime = inferredTwfe || /(?:年份|年度|时间|季度|月度|year|time|period|quarter|month)\s*(?:FE|固定效应|fixed\s*effect)/i.test(specText);
      const entityFE = hasExplicitEntity ? Boolean(m.entityFE ?? settings.entityFE) : inferredEntity;
      const timeFE = hasExplicitTime ? Boolean(m.timeFE ?? settings.timeFE) : inferredTime;
      const seClusterLabel = formatSeCluster(m, settings);
      const rawMdl = typeof m.model === "string" ? m.model.trim().toLowerCase() : "";
      const modelType = rawMdl === "logit" ? "Logit"
        : rawMdl === "probit" ? "Probit"
        : rawMdl === "ppml" || rawMdl === "poisson" ? "PPML"
        : rawMdl === "quantile" ? (m.tau != null ? `Quantile (${Number(m.tau).toFixed(2)})` : "Quantile")
        : rawMdl === "cox" ? "Cox PH"
        : rawMdl === "gmm" ? (String(m.variant || "").toLowerCase().startsWith("d") ? "Diff GMM" : "System GMM")
        : rawMdl === "ols" ? "OLS"
        : rawMdl === "2sls" || rawMdl === "iv" || m.kind === "iv" ? "2SLS"
        : (rawMdl ? rawMdl.toUpperCase() : "");
      return {
        colHead: `(${idx + 1}) ${label.replace(/^\(\d+\)\s*/, "")}`,
        termMap,
        modelType,
        n: m.n ?? m.nObs ?? m.periodsUsed ?? null,
        nEvents: m.nEvents ?? null,
        r2: m.r2 ?? m.avgR2 ?? null,
        adjR2: m.adjustedR2 ?? m.adjR2 ?? m.avgAdjR2 ?? null,
        withinR2: m.withinR2 ?? null,
        pseudoR2: m.pseudoR2 ?? m.pseudoR1 ?? null,
        rocAuc: m.rocAuc ?? null,
        cIndex: m.cIndex ?? null,
        logLik: m.logLik ?? null,
        ar1P: m.ar1P ?? null,
        ar2P: m.ar2P ?? null,
        hansenP: m.hansenP ?? null,
        instrumentCount: m.instrumentCount ?? null,
        groupCount: m.groupCount ?? null,
        clusters: m.clusters ?? m.nClusters ?? null,
        clusterCounts: m.clusterCounts || null,
        firstStageF: m.effectiveF ?? m.firstStageF ?? null,
        seType: m.seType || settings.seType || (m.hacLags != null ? `HAC(L=${m.hacLags})` : ""),
        seClusterLabel,
        entityFE,
        timeFE,
        extraFE,
        entityCol,
        timeCol,
        hasEntityMeta: hasExplicitEntity || Boolean(entityCol) || inferredEntity,
        hasTimeMeta: hasExplicitTime || Boolean(timeCol) || inferredTime,
        customFe,
        feMap: { ...customFe },
        hasControls: Boolean((settings.controls?.length) || m.hasControls),
      };
    });

    // Derive canonical auto-FE row labels across models
    const customFeKeys = [...new Set(normModels.flatMap((m) => Object.keys(m.customFe)))];
    const hasCustomEntityKey = customFeKeys.some((k) => /entity|firm|individual|个体|企业|公司/i.test(k));
    const hasCustomTimeKey = customFeKeys.some((k) => /time|year|period|年份|年度|时间/i.test(k));
    const uniqEntityCols = [...new Set(normModels.map((m) => m.entityCol).filter(Boolean))];
    const uniqTimeCols = [...new Set(normModels.map((m) => m.timeCol).filter(Boolean))];
    const entityFeLabel = isCn
      ? (uniqEntityCols.length === 1 ? `个体固定效应 (${uniqEntityCols[0]})` : "个体固定效应")
      : (uniqEntityCols.length === 1 ? `Entity FE (${uniqEntityCols[0]})` : "Entity FE");
    const timeFeLabel = isCn
      ? (uniqTimeCols.length === 1 ? `年份固定效应 (${uniqTimeCols[0]})` : "年份固定效应")
      : (uniqTimeCols.length === 1 ? `Time FE (${uniqTimeCols[0]})` : "Time FE");
    const allExtraFeSpecs = [...new Set(normModels.flatMap((m) => m.extraFE))];
    const extraFeLabels = allExtraFeSpecs.map((ef) => ({
      spec: ef,
      label: isCn ? `${ef} 固定效应` : `${ef} FE`,
    }));

    const anyEntityMeta = normModels.some((m) => m.hasEntityMeta);
    const anyTimeMeta = normModels.some((m) => m.hasTimeMeta);
    for (const m of normModels) {
      if (anyEntityMeta && !hasCustomEntityKey) m.feMap[entityFeLabel] = m.entityFE;
      if (anyTimeMeta && !hasCustomTimeKey) m.feMap[timeFeLabel] = m.timeFE;
      for (const { spec, label: efLbl } of extraFeLabels) {
        if (!Object.hasOwn(m.feMap, efLbl)) m.feMap[efLbl] = m.extraFE.includes(spec);
      }
    }

    // Collect ordered variable rows
    let varOrder = [];
    if (Array.isArray(keepVars) && keepVars.length) {
      varOrder = keepVars.map(String);
    } else {
      const seen = new Set();
      for (const m of normModels) {
        for (const nm of m.termMap.keys()) {
          if (!showControls && nm !== [...m.termMap.keys()][0] && !/截距|_cons/i.test(nm)) continue;
          if (!seen.has(nm)) { seen.add(nm); varOrder.push(nm); }
        }
      }
      // Move intercept to bottom of coefficients
      const cons = varOrder.filter((v) => /截距|_cons|intercept/i.test(v));
      varOrder = [...varOrder.filter((v) => !/截距|_cons|intercept/i.test(v)), ...cons];
    }

    const autoFeRowNames = [
      ...customFeKeys,
      ...(anyEntityMeta && !hasCustomEntityKey ? [entityFeLabel] : []),
      ...(anyTimeMeta && !hasCustomTimeKey ? [timeFeLabel] : []),
      ...extraFeLabels.map((e) => e.label).filter((lbl) => !customFeKeys.includes(lbl)),
    ];
    const feRowNames = Array.isArray(feRows) && feRows.length
      ? feRows.map(String)
      : autoFeRowNames;
    const resolveFeVal = (m, feKey) => {
      if (Object.hasOwn(m.feMap, feKey)) return Boolean(m.feMap[feKey]);
      if (/entity|firm|individual|个体|企业|公司/i.test(feKey)) return Boolean(m.entityFE);
      if (/time|year|period|年份|年度|时间/i.test(feKey)) return Boolean(m.timeFE);
      return m.extraFE.some((ef) => feKey === ef || feKey === `${ef} FE` || feKey === `${ef} 固定效应`);
    };

    const hasSeClusterRow = normModels.some((m) => Boolean(m.seClusterLabel));
    const hasModelTypeRow = normModels.some((m) => Boolean(m.modelType));
    const hasAnyR2 = normModels.some((m) => m.r2 != null);
    const hasAnyPseudoR2 = normModels.some((m) => m.pseudoR2 != null);
    const hasAnyCIndex = normModels.some((m) => m.cIndex != null);
    const hasAnyGmm = normModels.some((m) => m.ar2P != null || m.hansenP != null || m.instrumentCount != null);
    const statKeys = Array.isArray(extraStats) && extraStats.length
      ? extraStats
      : [
          ...(hasModelTypeRow ? ["Model"] : []),
          ...(hasSeClusterRow ? ["SE"] : []),
          "N",
          ...(normModels.some((m) => m.nEvents != null) ? ["Events"] : []),
          ...(normModels.some((m) => m.groupCount != null) ? ["Groups"] : []),
          ...(normModels.some((m) => m.instrumentCount != null) ? ["Instruments"] : []),
          ...(normModels.some((m) => m.ar1P != null) ? ["AR1P"] : []),
          ...(normModels.some((m) => m.ar2P != null) ? ["AR2P"] : []),
          ...(normModels.some((m) => m.hansenP != null) ? ["HansenP"] : []),
          ...(hasAnyR2 || (!hasAnyPseudoR2 && !hasAnyCIndex && !hasAnyGmm) ? ["R2"] : []),
          ...(normModels.some((m) => m.adjR2 != null) ? ["AdjR2"] : []),
          ...(normModels.some((m) => m.withinR2 != null) ? ["WithinR2"] : []),
          ...(hasAnyPseudoR2 ? ["PseudoR2"] : []),
          ...(normModels.some((m) => m.rocAuc != null) ? ["RocAuc"] : []),
          ...(hasAnyCIndex ? ["CIndex"] : []),
          ...(normModels.some((m) => m.clusters && m.groupCount == null) ? ["Clusters"] : []),
          ...(normModels.some((m) => m.firstStageF != null) ? ["FirstStageF"] : []),
        ];

    const colHeaders = normModels.map((m) => m.colHead);
    const mdRows = [];
    const texBody = [];
    const texMeta = [];

    for (const v of varOrder) {
      const coefCells = normModels.map((m) => {
        const tm = m.termMap.get(v);
        return tm ? `${fmtNum(tm.coef)}${tm.stars || ""}` : "";
      });
      const statCells = normModels.map((m) => {
        const tm = m.termMap.get(v);
        if (!tm) return "";
        const val = useT ? tm.t : tm.se;
        return Number.isFinite(Number(val)) ? `(${fmtNum(val)})` : "";
      });
      mdRows.push([v, ...coefCells]);
      mdRows.push(["", ...statCells]);
      texBody.push(`${texEsc(v)} & ${coefCells.map((c) => c.replace(/(\*+)$/, "\\sym{$1}")).join(" & ")} \\\\`);
      texBody.push(` & ${statCells.join(" & ")} \\\\`);
    }

    const yesLbl = isCn ? "控制" : "Yes", noLbl = isCn ? "未控制" : "No";
    if (!showControls && normModels.some((m) => m.hasControls)) {
      const cells = normModels.map((m) => (m.hasControls ? yesLbl : noLbl));
      const lbl = isCn ? "控制变量" : "Controls";
      mdRows.push([lbl, ...cells]);
      texMeta.push(`${texEsc(lbl)} & ${cells.join(" & ")} \\\\`);
    }
    for (const fe of feRowNames) {
      const cells = normModels.map((m) => (resolveFeVal(m, fe) ? yesLbl : noLbl));
      mdRows.push([fe, ...cells]);
      texMeta.push(`${texEsc(fe)} & ${cells.join(" & ")} \\\\`);
    }

    const statLabelMap = {
      Model: isCn ? "估计模型" : "Model",
      SE: isCn ? "标准误 / 聚类" : "SE / Cluster",
      SEType: isCn ? "标准误 / 聚类" : "SE / Cluster",
      N: isCn ? "观测值 (N)" : "Observations",
      Events: isCn ? "事件数 (Events)" : "Events",
      Groups: isCn ? "个体组数 (Groups)" : "Groups",
      Instruments: isCn ? "工具变量数 (Instruments)" : "Instruments",
      AR1P: isCn ? "AR(1) 检验 p 值" : "AR(1) p-value",
      AR2P: isCn ? "AR(2) 检验 p 值" : "AR(2) p-value",
      HansenP: isCn ? "Hansen J 检验 p 值" : "Hansen J p-value",
      R2: "R²",
      AdjR2: isCn ? "调整 R²" : "Adj. R²",
      WithinR2: isCn ? "组内 R²" : "Within R²",
      PseudoR2: isCn ? "伪 R²" : "Pseudo R²",
      RocAuc: "ROC-AUC",
      CIndex: isCn ? "一致性指数 (C-Index)" : "Harrell's C-Index",
      LogLik: isCn ? "对数似然值" : "Log-Likelihood",
      Clusters: isCn ? "聚类数" : "Clusters",
      FirstStageF: isCn ? "第一阶段有效 F" : "First-Stage Effective F",
    };
    for (const sk of statKeys) {
      const lbl = statLabelMap[sk] || sk;
      const cells = normModels.map((m) => {
        if (sk === "Model") return m.modelType || "OLS";
        if (sk === "SE" || sk === "SEType") return m.seClusterLabel || "—";
        if (sk === "N") return fmtInt(m.n);
        if (sk === "Events") return m.nEvents != null ? fmtInt(m.nEvents) : "—";
        if (sk === "Groups") return m.groupCount != null ? fmtInt(m.groupCount) : "—";
        if (sk === "Instruments") return m.instrumentCount != null ? fmtInt(m.instrumentCount) : "—";
        if (sk === "AR1P") return m.ar1P != null ? fmtNum(m.ar1P) : "—";
        if (sk === "AR2P") return m.ar2P != null ? fmtNum(m.ar2P) : "—";
        if (sk === "HansenP") return m.hansenP != null ? fmtNum(m.hansenP) : "—";
        if (sk === "R2") return m.r2 != null ? fmtNum(m.r2) : "—";
        if (sk === "AdjR2") return m.adjR2 != null ? fmtNum(m.adjR2) : "—";
        if (sk === "WithinR2") return m.withinR2 != null ? fmtNum(m.withinR2) : "—";
        if (sk === "PseudoR2") return m.pseudoR2 != null ? fmtNum(m.pseudoR2) : "—";
        if (sk === "RocAuc") return m.rocAuc != null ? fmtNum(m.rocAuc) : "—";
        if (sk === "CIndex") return m.cIndex != null ? fmtNum(m.cIndex) : "—";
        if (sk === "LogLik") return m.logLik != null ? Number(m.logLik).toFixed(2) : "—";
        if (sk === "Clusters") {
          if (m.clusterCounts) return `${m.clusterCounts.dim1} / ${m.clusterCounts.dim2}`;
          return m.clusters ? fmtInt(m.clusters) : "—";
        }
        if (sk === "FirstStageF") return m.firstStageF != null ? Number(m.firstStageF).toFixed(2) : "—";
        return "—";
      });
      mdRows.push([lbl, ...cells]);
      const texLbl = sk === "R2" ? "$R^2$" : sk === "AdjR2" ? "Adj. $R^2$" : sk === "WithinR2" ? "Within $R^2$" : sk === "PseudoR2" ? "Pseudo $R^2$" : texEsc(lbl);
      texMeta.push(`${texLbl} & ${cells.map(texEsc).join(" & ")} \\\\`);
    }

    const seDesc = [...new Set(normModels.map((m) => m.seClusterLabel || m.seType).filter(Boolean))].join("; ");
    const autoNote = notes || (isCn
      ? `注：括号内为${useT ? " t 值" : "标准误"}${seDesc ? `（${seDesc}）` : ""}；*** p<0.01，** p<0.05，* p<0.1。`
      : `Notes: ${useT ? "t-statistics" : "Standard errors"} in parentheses${seDesc ? ` (${seDesc})` : ""}. *** p<0.01, ** p<0.05, * p<0.1.`);

    const mdLines = [
      ...(title ? [`**${title}**`, ""] : []),
      `| ${isCn ? "变量" : "Variables"} | ${colHeaders.join(" | ")} |`,
      `|---|${colHeaders.map(() => "---:").join("|")}|`,
      ...mdRows.map((r) => `| ${r.join(" | ")} |`),
      "",
      autoNote,
    ];
    const markdown = mdLines.join("\n");

    const colSpec = "l" + "c".repeat(normModels.length);
    const latexLines = [
      "\\begin{table}[htbp]",
      "\\centering",
      "\\begin{threeparttable}",
      ...(title ? [`\\caption{${texEsc(title)}}`] : []),
      "\\def\\sym#1{\\ifmmode^{#1}\\else\\(^{#1}\\)\\fi}",
      `\\begin{tabular}{${colSpec}}`,
      "\\toprule",
      ` & ${colHeaders.map(texEsc).join(" & ")} \\\\`,
      "\\midrule",
      ...texBody,
      ...(texMeta.length ? ["\\midrule", ...texMeta] : []),
      "\\bottomrule",
      "\\end{tabular}",
      "\\begin{tablenotes}[flushleft]",
      `\\footnotesize \\item ${texEsc(autoNote)}`,
      "\\end{tablenotes}",
      "\\end{threeparttable}",
      "\\end{table}",
    ];
    const latex = latexLines.join("\n");

    const outMode = String(output || "both").toLowerCase();
    return {
      style: st,
      seFormat: useT ? "t" : "se",
      columns: normModels.length,
      variables: varOrder,
      feRows: feRowNames,
      seCluster: normModels.map((m) => m.seClusterLabel || ""),
      note: autoNote,
      ...(outMode === "latex" ? { latex } : outMode === "markdown" ? { markdown } : { markdown, latex }),
    };
  }

  function runResearchCheck(key, data, d) {
    switch (key) {
      case "iv": return regressIV(data,d,d.ivCol);
      case "lag": return regressLagged(data,d);
      case "altY": {
        const m = regress(data,{...d,y:d.altYCol,controls:d.controls.filter(c => c !== d.altYCol)});
        return {col:d.altYCol,n:m.n,r2:m.adjustedR2,xTerm:m.xTerm};
      }
      case "hetero": return regressHeterogeneity(data,d,d.groupCol);
      case "mediation": return regressMediation(data,d,d.mediatorCol);
      case "placebo": return runPlacebo(data,d,160);
      default: fail("未知检验。");
    }
  }

  function generateResearchCode(d, tests={}, names=new Map()) {
    const field=v=>names.get(v) || v;
    const y=field(d.y), x=field(d.x), controls=d.controls.map(field);
    const lines=[
      "* Findex | Run in the folder containing Findex-dataset.dta. An alternative DTA path may be passed as argument.",
      "version 18.0","clear all","set more off","args datafile",
      'if `"`datafile\'"\' == "" local datafile "Findex-dataset.dta"',
      'use `"`datafile\'"\', clear',"tempvar panelid periodid clusterid paneltime lagged"
    ];
    const id="`panelid'", year="`periodid'", group="`clusterid'", lag="`lagged'";
    if(d.idCol) lines.push("quietly egen long "+id+" = group("+field(d.idCol)+")");
    if(d.timeCol) lines.push("quietly egen long "+year+" = group("+field(d.timeCol)+")");
    if(d.seType==="cluster" && d.clusterCol) lines.push("quietly egen long "+group+" = group("+field(d.clusterCol)+")");
    if(tests?.lag && d.idCol && d.timeCol) {
      const time=field(d.timeCol);
      lines.push("capture confirm numeric variable "+time,"if _rc {","    quietly destring "+time+", gen(`paneltime')","}",
        "else {","    quietly gen double `paneltime' = "+time,"}",
        "bysort "+id+" (`paneltime'): gen double "+lag+" = "+x+"[_n-1] if _n>1 & `paneltime'==`paneltime'[_n-1]+1 & !missing("+id+",`paneltime')");
    }
    const hasFE=(d.entityFE && d.idCol) || (d.timeFE && d.timeCol);
    const pooled=d.seType==="classical"?"classical":"hc1";
    const fit=(label,outcome,exposure,ctrls,fixed,se,instrument="")=>{
      const variables=[...new Set([outcome,exposure,...ctrls,instrument].filter(Boolean))];
      const groups=[...(fixed && d.entityFE?[id]:[]),...(fixed && d.timeFE?[year]:[]),...(se==="cluster"?[group]:[])];
      lines.push("","* "+label,"preserve","quietly drop if missing("+[...variables,...groups].join(",")+")");
      if(d.winsorPct>0) {
        lines.push("tempname lo hi","foreach v of varlist "+variables.join(" ")+" {",
          "    quietly count if !inlist(`v',0,1)","    if r(N)>0 {","        sort `v'");
        for (const [name,p] of [["lo",d.winsorPct],["hi",1-d.winsorPct]]) {
          const pos="(1+(_N-1)*"+p+")";
          lines.push("        scalar `"+name+"' = `v'[floor("+pos+")] + ("+pos+"-floor("+pos+"))*(`v'[ceil("+pos+")]-`v'[floor("+pos+")])");
        }
        lines.push("        quietly recast double `v'","        quietly replace `v' = min(max(`v',`lo'),`hi')","    }","}");
      }
      const args=[outcome,...(instrument?[]:[exposure]),...ctrls];
      const opts=[];
      let command="regress";
      if(instrument) {
        command="ivregress 2sls";
        if(fixed && d.entityFE) args.push("i."+id);
        if(fixed && d.timeFE) args.push("i."+year);
        args.push("("+exposure+" = "+instrument+")");
      } else if(fixed) {
        command="areg";opts.push("absorb("+(d.entityFE?id:year)+")");
        if(d.entityFE && d.timeFE) args.push("i."+year);
      }
      if(se==="cluster") opts.push("vce(cluster "+group+")");
      else if(se==="hc1") opts.push("vce(robust)");
      lines.push(command+" "+args.join(" ")+(opts.length?", "+opts.join(" "):""),"estimates store "+label,
        'display "FINDEX '+label+' N=" e(N) " beta=" %21.15g _b['+exposure+'] " se=" %21.15g _se['+exposure+']',"restore");
    };
    lines.push("","summarize "+[y,x,...controls].join(" ")+", detail","pwcorr "+[y,x,...controls].join(" ")+", obs");
    fit("OLS",y,x,[],false,!controls.length&&!hasFE?d.seType:pooled);
    if(controls.length) fit("Controls",y,x,controls,false,hasFE?pooled:d.seType);
    if(hasFE) fit("FE",y,x,controls,true,d.seType);
    if(tests?.lag) fit("Lag",y,lag,controls,hasFE,d.seType);
    if(tests?.altY) fit("AltY",field(d.altYCol),x,controls.filter(c=>c!==field(d.altYCol)),hasFE,d.seType);
    if(tests?.iv) fit("IV",y,x,controls,hasFE,d.seType,field(d.ivCol));
    lines.push("","* Other optional checks are reproduced by node studio/replicate.mjs Findex-study.json.");
    return lines.join("\n");
  }

  /* ==================== FINDEX v5.1 FINANCIAL ECONOMETRICS SPECIALIST ENGINES (CHAP 1–14) ==================== */

  function asDataset(dsOrRows) {
    if (dsOrRows && Array.isArray(dsOrRows.rows)) {
      const cols = Array.isArray(dsOrRows.columns) && dsOrRows.columns.length
        ? dsOrRows.columns
        : (dsOrRows.rows[0] && !Array.isArray(dsOrRows.rows[0]) ? Object.keys(dsOrRows.rows[0]) : []);
      const rows = dsOrRows.rows.length && Array.isArray(dsOrRows.rows[0]) && cols.length
        ? dsOrRows.rows.map((arr) => Object.fromEntries(cols.map((c, idx) => [c, arr[idx]])))
        : dsOrRows.rows;
      return { columns: cols, rows };
    }
    if (Array.isArray(dsOrRows)) {
      const colSet = new Set();
      for (let i = 0; i < Math.min(dsOrRows.length, 50); i++) {
        if (dsOrRows[i] && typeof dsOrRows[i] === "object") {
          for (const k of Object.keys(dsOrRows[i])) colSet.add(k);
        }
      }
      return { columns: [...colSet], rows: dsOrRows };
    }
    return { columns: [], rows: [] };
  }

  function extractNumericSeries(seriesOrDs, { y = "", timeCol = "" } = {}) {
    if (Array.isArray(seriesOrDs) && seriesOrDs.length && typeof seriesOrDs[0] !== "object") {
      return seriesOrDs.map(asNumber).filter(Number.isFinite);
    }
    const ds = asDataset(seriesOrDs);
    const yCol = String(y || ds.columns.find((c) => c !== timeCol) || "").trim();
    if (!yCol || !ds.columns.includes(yCol)) fail("需要有效的数值序列或字段 y。");
    let rows = ds.rows;
    if (timeCol && ds.columns.includes(timeCol)) {
      rows = rows.slice().sort((a, b) => compareTimeKey(a[timeCol], b[timeCol]));
    }
    return rows.map((r) => asNumber(r[yCol])).filter(Number.isFinite);
  }

  // Exact real & complex eigenvalues of general real matrix via Hessenberg + Francis QR
  function eigenvaluesReal(mat) {
    const m = mat.length;
    if (m === 0) return [];
    if (m === 1) {
      const re = mat[0][0];
      return [{ re, im: 0, mod: Math.abs(re), angle: re < 0 ? Math.PI : 0, period: null }];
    }
    const H = mat.map((r) => r.slice());
    for (let k = 0; k < m - 2; k++) {
      let scale = 0;
      for (let i = k + 1; i < m; i++) scale += Math.abs(H[i][k]);
      if (!(scale > 1e-15)) continue;
      let norm2 = 0;
      const v = new Float64Array(m - k - 1);
      for (let i = k + 1; i < m; i++) {
        v[i - k - 1] = H[i][k] / scale;
        norm2 += v[i - k - 1] * v[i - k - 1];
      }
      const norm = Math.sqrt(norm2);
      v[0] += v[0] >= 0 ? norm : -norm;
      let v2 = 0;
      for (let i = 0; i < v.length; i++) v2 += v[i] * v[i];
      if (!(v2 > 1e-18)) continue;
      const beta = 2 / v2;
      for (let j = k; j < m; j++) {
        let dotV = 0;
        for (let i = 0; i < v.length; i++) dotV += v[i] * H[k + 1 + i][j];
        for (let i = 0; i < v.length; i++) H[k + 1 + i][j] -= beta * dotV * v[i];
      }
      for (let i = 0; i < m; i++) {
        let dotV = 0;
        for (let j = 0; j < v.length; j++) dotV += H[i][k + 1 + j] * v[j];
        for (let j = 0; j < v.length; j++) H[i][k + 1 + j] -= beta * dotV * v[j];
      }
      for (let i = k + 2; i < m; i++) H[i][k] = 0;
    }

    const roots = [];
    const push2x2 = (a, b, c, d) => {
      const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
      if (disc < 0) {
        const re = 0.5 * tr;
        const im = 0.5 * Math.sqrt(-disc);
        const mod = Math.hypot(re, im);
        const ang = Math.atan2(im, re);
        const period = Math.abs(ang) > 1e-9 ? (2 * Math.PI) / Math.abs(ang) : null;
        roots.push({ re, im, mod, angle: ang, period }, { re, im: -im, mod, angle: -ang, period });
      } else {
        const sd = Math.sqrt(disc);
        const r1 = 0.5 * (tr + sd), r2 = 0.5 * (tr - sd);
        roots.push(
          { re: r1, im: 0, mod: Math.abs(r1), angle: r1 < 0 ? Math.PI : 0, period: null },
          { re: r2, im: 0, mod: Math.abs(r2), angle: r2 < 0 ? Math.PI : 0, period: null }
        );
      }
    };

    let n = m;
    let iter = 0;
    const maxTotalIter = 80 * m;
    while (n > 0 && iter < maxTotalIter) {
      if (n === 1) {
        const re = H[0][0];
        roots.push({ re, im: 0, mod: Math.abs(re), angle: re < 0 ? Math.PI : 0, period: null });
        break;
      }
      if (n === 2) { push2x2(H[0][0], H[0][1], H[1][0], H[1][1]); break; }
      let l = n - 1;
      while (l > 0) {
        const s = Math.abs(H[l - 1][l - 1]) + Math.abs(H[l][l]);
        if (Math.abs(H[l][l - 1]) <= 1e-13 * (s > 0 ? s : 1)) { H[l][l - 1] = 0; break; }
        l--;
      }
      if (l === n - 1) {
        const re = H[n - 1][n - 1];
        roots.push({ re, im: 0, mod: Math.abs(re), angle: re < 0 ? Math.PI : 0, period: null });
        n--;
        continue;
      }
      if (l === n - 2) {
        push2x2(H[n - 2][n - 2], H[n - 2][n - 1], H[n - 1][n - 2], H[n - 1][n - 1]);
        n -= 2;
        continue;
      }
      iter++;
      let s, t;
      if (iter % 15 === 0) {
        const ex = Math.abs(H[n - 1][n - 2]) + Math.abs(H[n - 2][n - 3]);
        s = 1.5 * ex; t = ex * ex;
      } else {
        s = H[n - 2][n - 2] + H[n - 1][n - 1];
        t = H[n - 2][n - 2] * H[n - 1][n - 1] - H[n - 2][n - 1] * H[n - 1][n - 2];
      }
      let x = H[l][l] * H[l][l] + H[l][l + 1] * H[l + 1][l] - s * H[l][l] + t;
      let y = H[l + 1][l] * (H[l][l] + H[l + 1][l + 1] - s);
      let z = l + 2 < n ? H[l + 2][l + 1] * H[l + 1][l] : 0;
      for (let k = l; k <= n - 2; k++) {
        const isLast = k === n - 2;
        const vec = isLast ? [x, y] : [x, y, z];
        let sc = 0;
        for (const vv of vec) sc = Math.max(sc, Math.abs(vv));
        if (!(sc > 1e-30)) continue;
        const u = vec.map((vv) => vv / sc);
        let nr2 = 0;
        for (const uu of u) nr2 += uu * uu;
        const nr = Math.sqrt(nr2);
        u[0] += u[0] >= 0 ? nr : -nr;
        let u2 = 0;
        for (const uu of u) u2 += uu * uu;
        if (!(u2 > 1e-30)) continue;
        const beta = 2 / u2;
        const colStart = Math.max(l, k - 1);
        for (let j = colStart; j < n; j++) {
          let dp = 0;
          for (let i = 0; i < u.length; i++) dp += u[i] * H[k + i][j];
          for (let i = 0; i < u.length; i++) H[k + i][j] -= beta * dp * u[i];
        }
        const rowEnd = Math.min(n - 1, k + 3);
        for (let i = l; i <= rowEnd; i++) {
          let dp = 0;
          for (let j = 0; j < u.length; j++) dp += H[i][k + j] * u[j];
          for (let j = 0; j < u.length; j++) H[i][k + j] -= beta * dp * u[j];
        }
        if (k < n - 2) {
          x = H[k + 1][k];
          y = H[k + 2][k];
          z = k + 3 < n ? H[k + 3][k] : 0;
        }
      }
    }
    return roots.sort((a, b) => b.mod - a.mod);
  }

  function nelderMeadMin(obj, start, maxIt = 700, tol = 1e-10) {
    const d = start.length;
    const simplex = [start.slice()];
    for (let i = 0; i < d; i++) {
      const v = start.slice();
      v[i] += Math.abs(v[i]) > 0.15 ? 0.2 * v[i] : 0.2;
      simplex.push(v);
    }
    let fvals = simplex.map(obj);
    let converged = false;
    for (let iter = 0; iter < maxIt; iter++) {
      const ord = simplex.map((_, i) => i).sort((a, b) => fvals[a] - fvals[b]);
      const sOrd = ord.map((i) => simplex[i]);
      const fOrd = ord.map((i) => fvals[i]);
      for (let i = 0; i <= d; i++) { simplex[i] = sOrd[i]; fvals[i] = fOrd[i]; }
      if (Math.abs(fvals[d] - fvals[0]) < tol) { converged = true; break; }
      const cent = Array(d).fill(0);
      for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) cent[j] += simplex[i][j] / d;
      const xr = cent.map((c, j) => c + (c - simplex[d][j]));
      const fr = obj(xr);
      if (fr < fvals[0]) {
        const xe = cent.map((c, j) => c + 2 * (xr[j] - c));
        const fe = obj(xe);
        simplex[d] = fe < fr ? xe : xr; fvals[d] = Math.min(fe, fr);
      } else if (fr < fvals[d - 1]) {
        simplex[d] = xr; fvals[d] = fr;
      } else {
        const xc = fr < fvals[d]
          ? cent.map((c, j) => c + 0.5 * (xr[j] - c))
          : cent.map((c, j) => c + 0.5 * (simplex[d][j] - c));
        const fc = obj(xc);
        if (fc < Math.min(fr, fvals[d])) { simplex[d] = xc; fvals[d] = fc; }
        else {
          for (let i = 1; i <= d; i++) {
            simplex[i] = simplex[0].map((v0, j) => v0 + 0.5 * (simplex[i][j] - v0));
            fvals[i] = obj(simplex[i]);
          }
        }
      }
    }
    return { x: simplex[0], f: fvals[0], converged };
  }

  function numericHessian(fn, x, epsScale = 1e-4) {
    const p = x.length;
    const H = Array.from({ length: p }, () => Array(p).fill(0));
    const h = x.map((v) => Math.max(1e-5, epsScale * Math.max(1, Math.abs(v))));
    const f0 = fn(x);
    for (let i = 0; i < p; i++) {
      const xp = x.slice(), xm = x.slice();
      xp[i] += h[i]; xm[i] -= h[i];
      H[i][i] = (fn(xp) - 2 * f0 + fn(xm)) / (h[i] * h[i]);
      for (let j = i + 1; j < p; j++) {
        const xpp = x.slice(), xpm = x.slice(), xmp = x.slice(), xmm = x.slice();
        xpp[i] += h[i]; xpp[j] += h[j];
        xpm[i] += h[i]; xpm[j] -= h[j];
        xmp[i] -= h[i]; xmp[j] += h[j];
        xmm[i] -= h[i]; xmm[j] -= h[j];
        const val = (fn(xpp) - fn(xpm) - fn(xmp) + fn(xmm)) / (4 * h[i] * h[j]);
        H[i][j] = val; H[j][i] = val;
      }
    }
    return H;
  }

  function momentStats(vals) {
    const n = vals.length;
    if (n < 2) return { n, mean: n === 1 ? vals[0] : NaN, sd: 0, skewness: null, excessKurtosis: null, jarqueBera: null };
    const mean = vals.reduce((s, v) => s + v, 0) / n;
    let m2 = 0, m3 = 0, m4 = 0;
    for (let i = 0; i < n; i++) {
      const d = vals[i] - mean;
      const d2 = d * d;
      m2 += d2; m3 += d2 * d; m4 += d2 * d2;
    }
    const variance = m2 / (n - 1);
    const sd = Math.sqrt(variance);
    const popVar = m2 / n;
    if (!(popVar > 1e-18) || n < 3) {
      return { n, mean, sd, skewness: 0, excessKurtosis: 0, jarqueBera: { stat: 0, df: 2, p: 1, rejectNormal5Pct: false } };
    }
    const popSd = Math.sqrt(popVar);
    const skew = (m3 / n) / (popSd * popSd * popSd);
    const exKurt = (m4 / n) / (popVar * popVar) - 3;
    const jb = (n / 6) * (skew * skew + (exKurt * exKurt) / 4);
    const jbP = chiSquareTail(jb, 2);
    return {
      n, mean, sd,
      skewness: Number(skew.toFixed(4)),
      excessKurtosis: Number(exKurt.toFixed(4)),
      jarqueBera: { stat: Number(jb.toFixed(4)), df: 2, p: jbP, rejectNormal5Pct: jbP < 0.05 },
    };
  }

  // Chap 2: Exact One-Sample & Two-Sample (Equal-Var Student + Unequal-Var Welch) t-Test + Jarque-Bera
  function tTest(input, optsOrX2 = {}, extraOpts = {}) {
    const opts = Array.isArray(optsOrX2) ? { ...extraOpts, sample2: optsOrX2 } : (optsOrX2 || {});
    const {
      y = "",
      groupCol = "",
      mu0 = 0,
      x2 = null,
      sample2 = null,
      equalVar = false,
    } = opts;
    let v0 = [], v1 = [];
    const secondArr = Array.isArray(sample2) ? sample2 : (Array.isArray(x2) ? x2 : null);
    if (Array.isArray(input) && input.length && typeof input[0] !== "object") {
      if (secondArr) {
        // Two-sample array call: tTest(sampleA, { sample2: sampleB }) -> diff = mean(A) - mean(B)
        v1 = input.map(asNumber).filter(Number.isFinite);
        v0 = secondArr.map(asNumber).filter(Number.isFinite);
      } else {
        v0 = input.map(asNumber).filter(Number.isFinite);
      }
    } else {
      const ds = asDataset(input);
      const yCol = String(y || "").trim();
      if (!yCol || !ds.columns.includes(yCol)) fail("tTest 需要有效的数值列 y。");
      if (groupCol && ds.columns.includes(groupCol)) {
        const groups = new Map();
        for (const r of ds.rows) {
          const g = String(r[groupCol] ?? "").trim();
          const v = asNumber(r[yCol]);
          if (missing(g) || !Number.isFinite(v)) continue;
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g).push(v);
        }
        const keys = [...groups.keys()].sort((a, b) => compareTimeKey(a, b));
        if (keys.length < 2) fail("分组 t 检验需要至少 2 个有效分组。");
        const [k0, k1] = keys.includes("0") && keys.includes("1") ? ["0", "1"] : keys.slice(0, 2);
        v0 = groups.get(k0); v1 = groups.get(k1);
      } else {
        v0 = ds.rows.map((r) => asNumber(r[yCol])).filter(Number.isFinite);
      }
    }
    if (!v1.length) {
      if (v0.length < 2) fail("单样本 t 检验需要至少 2 个有效观测。");
      const ms = momentStats(v0);
      const se = ms.sd / Math.sqrt(ms.n);
      const df = ms.n - 1;
      const t = se > 1e-15 ? (ms.mean - Number(mu0 || 0)) / se : 0;
      const p = studentTail(t, df);
      const crit = critical95(df);
      return {
        type: "one_sample",
        n: ms.n, mean: ms.mean, sd: ms.sd, mu0: Number(mu0 || 0),
        se, t, df, p, stars: starsOf(p),
        ci95: [ms.mean - crit * se, ms.mean + crit * se],
        skewness: ms.skewness, excessKurtosis: ms.excessKurtosis, jarqueBera: ms.jarqueBera,
      };
    }
    if (v0.length < 2 || v1.length < 2) fail("双样本 t 检验每组至少需要 2 个有效观测。");
    const m0 = momentStats(v0), m1 = momentStats(v1);
    const n0 = m0.n, n1 = m1.n, var0 = m0.sd * m0.sd, var1 = m1.sd * m1.sd;
    const diff = m1.mean - m0.mean;
    // Unequal-variance Welch t-test (exact Welch-Satterthwaite df)
    const seW = Math.sqrt(var0 / n0 + var1 / n1);
    const welchT = seW > 1e-15 ? diff / seW : 0;
    const vSum = var0 / n0 + var1 / n1;
    const welchDf = vSum > 1e-18
      ? (vSum * vSum) / ((var0 * var0) / (n0 * n0 * (n0 - 1)) + (var1 * var1) / (n1 * n1 * (n1 - 1)))
      : (n0 + n1 - 2);
    const welchP = studentTail(welchT, welchDf);
    // Equal-variance pooled Student t-test
    const pooledDf = n0 + n1 - 2;
    const sp2 = ((n0 - 1) * var0 + (n1 - 1) * var1) / pooledDf;
    const seP = Math.sqrt(sp2 * (1 / n0 + 1 / n1));
    const pooledT = seP > 1e-15 ? diff / seP : 0;
    const pooledP = studentTail(pooledT, pooledDf);
    // Variance equality F-test
    const fVar = var0 > 1e-18 && var1 > 1e-18 ? Math.max(var1 / var0, var0 / var1) : 1;
    const fDf1 = var1 >= var0 ? n1 - 1 : n0 - 1;
    const fDf2 = var1 >= var0 ? n0 - 1 : n1 - 1;
    const varRatioP = Math.min(1, 2 * fTail(fVar, fDf1, fDf2));
    return {
      type: "two_sample",
      n0, mean0: m0.mean, sd0: m0.sd,
      n1, mean1: m1.mean, sd1: m1.sd,
      diff,
      t: equalVar ? pooledT : welchT,
      df: equalVar ? pooledDf : welchDf,
      se: equalVar ? seP : seW,
      p: equalVar ? pooledP : welchP,
      stars: starsOf(equalVar ? pooledP : welchP),
      welch: { t: welchT, df: welchDf, se: seW, p: welchP, stars: starsOf(welchP) },
      pooled: { t: pooledT, df: pooledDf, se: seP, p: pooledP, stars: starsOf(pooledP) },
      varianceTest: { f: fVar, fRatio: fVar, df1: fDf1, df2: fDf2, p: varRatioP, unequalVarianceAt5Pct: varRatioP < 0.05 },
    };
  }

  // Chap 3: OLS Specialist Diagnostics — White (1980), Ramsey RESET, U-Shape Turning Point + Lind-Mehlum + Centered VIF, Gu-Kelly-Xiu OOS R2 & VI_j
  function olsDiagnostics(dsOrRows, {
    y,
    x = [],
    controls = [],
    seType = "hc1",
    clusterCol = "",
    quadVar = "",
    quadSqVar = "",
    testRows = null,
    trainFrac = 0.7,
    resetPowers = [2, 3],
    mode = "all",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    const yCol = String(y || "").trim();
    if (!yCol || !rhs.length) fail("olsDiagnostics 需要因变量 y 和至少 1 个解释变量 x。");
    const cList = Array.isArray(clusterCol) ? clusterCol.filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const needCols = [...new Set([yCol, ...rhs, ...(quadVar ? [quadVar] : []), ...(quadSqVar ? [quadSqVar] : []), ...cList])];
    if (needCols.some((c) => !ds.columns.includes(c))) fail("olsDiagnostics 引用的字段不存在。");

    const numCols = [...new Set([yCol, ...rhs, ...(quadVar ? [quadVar] : []), ...(quadSqVar ? [quadSqVar] : [])])];
    const { mat, extras } = extractCompleteRows(ds, numCols, cList, 0);
    const n = mat.length;
    if (n < rhs.length + 6) fail("olsDiagnostics 有效样本量不足。");
    const colPos = new Map(numCols.map((c, i) => [c, i]));
    const Y = mat.map((r) => r[colPos.get(yCol)]);
    const Xcols = rhs.map((c) => mat.map((r) => r[colPos.get(c)]));
    const c1 = cList.length >= 1 ? extras.map((e) => e[0]) : null;
    const c2 = cList.length >= 2 ? extras.map((e) => e[1]) : null;
    const effSe = c2 ? "twoway" : (c1 ? "cluster" : (seType || "hc1"));

    const baseFit = fitLinearCore(Y, Xcols, rhs, { seType: effSe, clusterGroups: c1, clusterGroups2: c2, protectedCount: 0, returnVcov: true });
    const out = { y: yCol, x: rhs, n, r2: baseFit.r2, adjustedR2: baseFit.adjustedR2 };
    const modeLow = String(mode || "all").toLowerCase();

    // 1. White (1980) General Heteroskedasticity Test (e^2 on X, X^2, X_i*X_j)
    if (modeLow === "all" || modeLow === "white_reset" || modeLow === "white") {
      try {
        const e2 = baseFit.residuals.map((e) => e * e);
        const wCols = [], wNames = [];
        const kW = Math.min(rhs.length, 8);
        for (let i = 0; i < kW; i++) { wCols.push(Xcols[i]); wNames.push(rhs[i]); }
        for (let i = 0; i < kW; i++) {
          for (let j = i; j < kW; j++) {
            const prod = Array.from({ length: n }, (_, r) => Xcols[i][r] * Xcols[j][r]);
            // Skip duplicate binary squares
            if (i === j && prod.every((v, r) => Math.abs(v - Xcols[i][r]) < 1e-12)) continue;
            wCols.push(prod);
            wNames.push(i === j ? `${rhs[i]}_sq` : `${rhs[i]}_x_${rhs[j]}`);
          }
        }
        const wFit = fitLinearCore(e2, wCols, wNames, { seType: "classical", protectedCount: 0 });
        const whiteDf = Math.max(1, wFit.terms.length - 1);
        const whiteStat = n * wFit.r2;
        const whiteP = chiSquareTail(whiteStat, whiteDf);
        out.white = { stat: whiteStat, df: whiteDf, p: whiteP, stars: starsOf(whiteP), reject5Pct: whiteP < 0.05 };
      } catch (e) { out.whiteError = e.message; }
    }

    // 2. Ramsey RESET Functional-Form Test (augment with yHat^2, yHat^3)
    if (modeLow === "all" || modeLow === "white_reset" || modeLow === "reset") {
      try {
        const pows = Array.isArray(resetPowers) && resetPowers.length ? resetPowers : [2, 3];
        const yHat = baseFit.fitted;
        const maxAbs = Math.max(1e-9, ...yHat.map((v) => Math.abs(v)));
        const zHat = yHat.map((v) => v / maxAbs);
        const augCols = [...Xcols];
        const augNames = [...rhs];
        for (const p of pows) {
          augCols.push(zHat.map((v) => Math.pow(v, p)));
          augNames.push(`__yhat_p${p}`);
        }
        const augFit = fitLinearCore(Y, augCols, augNames, { seType: "classical", protectedCount: 0 });
        const qAdd = augFit.terms.length - baseFit.terms.length;
        if (qAdd >= 1 && augFit.sse > 1e-18) {
          const df2 = augFit.residualDf;
          const resetF = Math.max(0, ((baseFit.sse - augFit.sse) / qAdd) / (augFit.sse / df2));
          const resetP = fTail(resetF, qAdd, df2);
          out.reset = { fStat: resetF, df1: qAdd, df2, p: resetP, stars: starsOf(resetP), powers: pows, reject5Pct: resetP < 0.05 };
        }
      } catch (e) { out.resetError = e.message; }
    }

    // 3. U-Shape / Quadratic Turning Point + Lind-Mehlum (2010) U-Test + Raw vs Centered VIF
    let qVar = String(quadVar || "").trim();
    let qSq = String(quadSqVar || "").trim();
    if (!qVar) {
      // Auto-detect (v, v2 / v_sq / vsq) pair inside rhs
      for (const c of rhs) {
        const cand = rhs.find((c2) => c2 !== c && (c2 === `${c}2` || c2 === `${c}_sq` || c2 === `${c}sq` || c2 === `${c}_2`));
        if (cand) { qVar = c; qSq = cand; break; }
      }
      if (!qVar && modeLow === "ushape" && rhs.length) qVar = rhs[0];
    }
    if (qVar && (modeLow === "all" || modeLow === "ushape")) {
      try {
        const xLin = mat.map((r) => r[colPos.get(qVar)]);
        const xSq = qSq && colPos.has(qSq) ? mat.map((r) => r[colPos.get(qSq)]) : xLin.map((v) => v * v);
        const otherNames = rhs.filter((c) => c !== qVar && c !== qSq);
        const otherCols = otherNames.map((c) => mat.map((r) => r[colPos.get(c)]));
        const qFit = fitLinearCore(Y, [xLin, xSq, ...otherCols], [qVar, qSq || `${qVar}_sq`, ...otherNames], {
          seType: effSe, clusterGroups: c1, clusterGroups2: c2, protectedCount: 2, returnVcov: true,
        });
        const b1 = qFit.terms[1].coef; // linear
        const b2 = qFit.terms[2].coef; // quadratic
        const V = qFit.vcov;
        const v11 = V[1][1], v22 = V[2][2], v12 = V[1][2];
        const sortedX = xLin.slice().sort((a, b) => a - b);
        const xMin = sortedX[0], xMax = sortedX[n - 1];
        const p5 = quantile(sortedX, 0.05), p95 = quantile(sortedX, 0.95);
        const turningPoint = Math.abs(b2) > 1e-12 ? -b1 / (2 * b2) : null;
        const insideRange = turningPoint != null && turningPoint > xMin && turningPoint < xMax;
        const pctLeft = turningPoint != null ? Number(((xLin.filter((v) => v < turningPoint).length / n) * 100).toFixed(2)) : null;
        const pctRight = turningPoint != null ? Number(((xLin.filter((v) => v > turningPoint).length / n) * 100).toFixed(2)) : null;
        const slopeAt = (x0) => {
          const sl = b1 + 2 * b2 * x0;
          const seSl = Math.sqrt(Math.max(1e-18, v11 + 4 * x0 * x0 * v22 + 4 * x0 * v12));
          const tSl = sl / seSl;
          return { x: x0, slope: sl, se: seSl, t: tSl, oneSidedP: studentTail(tSl, qFit.df) / 2 };
        };
        const sMin = slopeAt(xMin), sMax = slopeAt(xMax);
        const shape = b2 > 0 ? "U-shape" : b2 < 0 ? "inverted-U" : "linear";
        // Lind-Mehlum (2010) composite U-test: opposite-sign slopes at endpoints, test stat = min(|t_min|, |t_max|)
        const oppSigns = (b2 > 0 && sMin.slope < 0 && sMax.slope > 0) || (b2 < 0 && sMin.slope > 0 && sMax.slope < 0);
        const uTestT = oppSigns ? Math.min(Math.abs(sMin.t), Math.abs(sMax.t)) : 0;
        const uTestP = oppSigns ? studentTail(uTestT, qFit.df) / 2 : 1;
        // Raw VIF vs Centered VIF comparison
        const computeVifOf = (targetCol, restCols) => {
          if (!restCols.length) return 1;
          const f = fitLinearCore(targetCol, restCols, restCols.map((_, i) => `v${i}`), { seType: "classical", protectedCount: 0 });
          return f.r2 < 0.999999 ? 1 / (1 - f.r2) : Infinity;
        };
        const rawVifLinear = computeVifOf(xLin, [xSq, ...otherCols]);
        const rawVifQuad = computeVifOf(xSq, [xLin, ...otherCols]);
        const xBar = xLin.reduce((s, v) => s + v, 0) / n;
        const cLin = xLin.map((v) => v - xBar);
        const cSq = cLin.map((v) => v * v);
        const centeredVifLinear = computeVifOf(cLin, [cSq, ...otherCols]);
        const centeredVifQuad = computeVifOf(cSq, [cLin, ...otherCols]);
        const cFit = fitLinearCore(Y, [cLin, cSq, ...otherCols], [`${qVar}_c`, `${qVar}_c2`, ...otherNames], {
          seType: effSe, clusterGroups: c1, clusterGroups2: c2, protectedCount: 2,
        });
        out.uShape = {
          variable: qVar,
          quadVariable: qSq || `${qVar}_sq`,
          linearCoef: b1, linearSe: qFit.terms[1].se, linearP: qFit.terms[1].p,
          quadCoef: b2, quadSe: qFit.terms[2].se, quadP: qFit.terms[2].p,
          shape,
          turningPoint,
          xMin, xMax, p5, p95,
          insideRange,
          pctLeft, pctRight,
          wellSupported5Pct: turningPoint != null && turningPoint >= p5 && turningPoint <= p95,
          slopeAtMin: sMin,
          slopeAtMax: sMax,
          uTestT,
          uTestP,
          significantU5Pct: oppSigns && uTestP < 0.05 && insideRange,
          rawVif: { linear: Number(rawVifLinear.toFixed(3)), quad: Number(rawVifQuad.toFixed(3)) },
          centeredVif: { linear: Number(centeredVifLinear.toFixed(3)), quad: Number(centeredVifQuad.toFixed(3)) },
          centeredQuadCoefCheck: Math.abs(cFit.terms[2].coef - b2),
        };
      } catch (e) { out.uShapeError = e.message; }
    }

    // 4. Gu-Kelly-Xiu (2020 RFS Eq. 19) Out-of-Sample R2 (zero & mean benchmark) + Variable Importance VI_j
    if (modeLow === "all" || modeLow === "oos_r2" || modeLow === "oos" || Array.isArray(testRows)) {
      try {
        let trainY, trainXs, testY, testXs;
        if (Array.isArray(testRows) && testRows.length >= 2) {
          const testDs = asDataset(testRows);
          const tCols = [yCol, ...rhs];
          const { mat: tMat } = extractCompleteRows(testDs, tCols, [], 0);
          trainY = Y; trainXs = Xcols;
          testY = tMat.map((r) => r[0]);
          testXs = rhs.map((_, j) => tMat.map((r) => r[j + 1]));
        } else {
          const frac = Math.min(0.9, Math.max(0.4, Number(trainFrac) || 0.7));
          const cut = Math.max(rhs.length + 3, Math.min(n - 3, Math.floor(n * frac)));
          trainY = Y.slice(0, cut);
          trainXs = Xcols.map((col) => col.slice(0, cut));
          testY = Y.slice(cut);
          testXs = Xcols.map((col) => col.slice(cut));
        }
        const nTest = testY.length;
        if (nTest >= 2 && trainY.length >= rhs.length + 3) {
          const trFit = fitLinearCore(trainY, trainXs, rhs, { seType: "classical", protectedCount: 0 });
          const b0 = trFit.terms[0].coef;
          const bMap = new Map(trFit.terms.slice(1).map((tm) => [tm.name, tm.coef]));
          const betas = rhs.map((c) => bMap.get(c) ?? 0);
          const predTest = Array.from({ length: nTest }, (_, i) => {
            let p = b0;
            for (let j = 0; j < rhs.length; j++) p += betas[j] * testXs[j][i];
            return p;
          });
          const trMeanY = trainY.reduce((s, v) => s + v, 0) / trainY.length;
          const testMeanY = testY.reduce((s, v) => s + v, 0) / nTest;
          const sseModel = testY.reduce((s, yv, i) => s + (yv - predTest[i]) ** 2, 0);
          const ssZero = testY.reduce((s, yv) => s + yv * yv, 0);
          const ssMean = testY.reduce((s, yv) => s + (yv - testMeanY) ** 2, 0);
          const ssTrainMean = testY.reduce((s, yv) => s + (yv - trMeanY) ** 2, 0);
          const r2OosZero = ssZero > 1e-18 ? 1 - sseModel / ssZero : 0;
          const r2OosMean = ssMean > 1e-18 ? 1 - sseModel / ssMean : 0;
          const r2OosHistMean = ssTrainMean > 1e-18 ? 1 - sseModel / ssTrainMean : 0;

          // Variable Importance VI_j: Kelly et al. (2017) / Gu-Kelly-Xiu fixed-beta zero-out vs refit drop
          const rawVis = rhs.map((varName, j) => {
            const sseZeroOut = testY.reduce((s, yv, i) => {
              const pDrop = predTest[i] - betas[j] * testXs[j][i];
              return s + (yv - pDrop) ** 2;
            }, 0);
            const r2ZeroOut = ssZero > 1e-18 ? 1 - sseZeroOut / ssZero : 0;
            const r2MeanOut = ssMean > 1e-18 ? 1 - sseZeroOut / ssMean : 0;
            const viZero = r2OosZero - r2ZeroOut;
            const viMean = r2OosMean - r2MeanOut;
            let deltaR2Refit = null;
            if (rhs.length >= 2) {
              try {
                const subNames = rhs.filter((_, k) => k !== j);
                const subTrXs = trainXs.filter((_, k) => k !== j);
                const subTeXs = testXs.filter((_, k) => k !== j);
                const subFit = fitLinearCore(trainY, subTrXs, subNames, { seType: "classical", protectedCount: 0 });
                const sb0 = subFit.terms[0].coef;
                const sbMap = new Map(subFit.terms.slice(1).map((tm) => [tm.name, tm.coef]));
                const sBetas = subNames.map((c) => sbMap.get(c) ?? 0);
                const sseRefit = testY.reduce((s, yv, i) => {
                  let pr = sb0;
                  for (let k = 0; k < subNames.length; k++) pr += sBetas[k] * subTeXs[k][i];
                  return s + (yv - pr) ** 2;
                }, 0);
                deltaR2Refit = r2OosZero - (ssZero > 1e-18 ? 1 - sseRefit / ssZero : 0);
              } catch {}
            }
            return { variable: varName, viZero, viMean, deltaR2Refit };
          });
          const viSumAbs = rawVis.reduce((s, v) => s + Math.abs(v.viZero), 0);
          const viSum = rawVis.reduce((s, v) => s + v.viZero, 0);
          const variableImportance = rawVis.map((v) => ({
            ...v,
            viNormalized: Math.abs(viSum) > 1e-12 ? v.viZero / viSum : (viSumAbs > 1e-12 ? v.viZero / viSumAbs : 0),
          }));
          out.oos = {
            nTrain: trainY.length,
            nTest,
            r2OosZero,
            r2OosMean,
            r2OosHistMean,
            mseModel: sseModel / nTest,
            mseZero: ssZero / nTest,
            mseMean: ssMean / nTest,
            variableImportance,
          };
        }
      } catch (e) { out.oosError = e.message; }
    }
    // Flat top-level aliases for FactLedger / tool consumers
    if (out.white) { out.whiteStat = out.white.stat; out.whiteDf = out.white.df; out.whiteP = out.white.p; }
    if (out.reset) { out.resetF = out.reset.fStat; out.resetP = out.reset.p; }
    if (out.uShape) {
      out.xSym = out.uShape.turningPoint;
      out.turningPoint = out.uShape.turningPoint;
      out.inSupport = out.uShape.insideRange;
      out.uTestT = out.uShape.uTestT;
      out.uTestP = out.uShape.uTestP;
      out.rawVif = out.uShape.rawVif?.linear ?? null;
      out.centeredVif = out.uShape.centeredVif?.linear ?? null;
    }
    if (out.oos) {
      out.oosR2Zero = out.oos.r2OosZero;
      out.oosR2Mean = out.oos.r2OosMean;
      out.variableImportance = out.oos.variableImportance;
    }
    return out;
  }

  // Chap 4: Bartik / Shift-Share IV (SSIV) + Exact Borusyak-Hull-Jaravel (2021 ReStud) ssaggregate Shock-Level Equivalence
  function bartikIV(dsOrRows, {
    y,
    x,
    controls = [],
    weightCol = "",
    shareCols = [],
    shocks = null,
    // Long-format alternative
    locationCol = "",
    shockCol = "",
    shareCol = "",
    shockValCol = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const yCol = String(y || "").trim();
    const xCol = String(x || "").trim();
    const ctrlCols = (Array.isArray(controls) ? controls : []).map((s) => String(s || "").trim()).filter(Boolean);
    if (!yCol || !xCol) fail("bartikIV 需要因变量 y 和内生解释变量 x。");

    let L, K, Yl, Xl, El, Wl, Smat, Gn, shockNames;
    if (Array.isArray(shareCols) && shareCols.length >= 2 && shocks) {
      const sCols = shareCols.map((s) => String(s || "").trim()).filter(Boolean);
      const reqCols = [yCol, xCol, ...ctrlCols, ...(weightCol ? [weightCol] : []), ...sCols];
      if (reqCols.some((c) => !ds.columns.includes(c))) fail("bartikIV 引用的字段不存在。");
      const { mat } = extractCompleteRows(ds, reqCols, [], 0);
      L = mat.length;
      K = sCols.length;
      if (L < ctrlCols.length + 4 || K < 3) fail("bartikIV 需要至少 4 个地区与 3 个行业冲击。");
      const pos = new Map(reqCols.map((c, i) => [c, i]));
      Yl = mat.map((r) => r[pos.get(yCol)]);
      Xl = mat.map((r) => r[pos.get(xCol)]);
      El = weightCol ? mat.map((r) => Math.max(0, r[pos.get(weightCol)])) : Array(L).fill(1);
      Wl = ctrlCols.map((c) => mat.map((r) => r[pos.get(c)]));
      Smat = mat.map((r) => sCols.map((c) => r[pos.get(c)]));
      shockNames = sCols;
      Gn = Array.isArray(shocks)
        ? sCols.map((_, n) => asNumber(shocks[n]))
        : sCols.map((c) => asNumber(shocks[c]));
    } else if (locationCol && shockCol && shareCol && shockValCol) {
      const req = [locationCol, shockCol, shareCol, shockValCol, yCol, xCol, ...ctrlCols, ...(weightCol ? [weightCol] : [])];
      if (req.some((c) => !ds.columns.includes(c))) fail("bartikIV 长表模式引用的字段不存在。");
      const locMap = new Map();
      const shockMap = new Map();
      for (const r of ds.rows) {
        const lid = String(r[locationCol] ?? "").trim();
        const sid = String(r[shockCol] ?? "").trim();
        const sv = asNumber(r[shareCol]);
        const gv = asNumber(r[shockValCol]);
        const yv = asNumber(r[yCol]), xv = asNumber(r[xCol]);
        const cv = ctrlCols.map((c) => asNumber(r[c]));
        const ev = weightCol ? asNumber(r[weightCol]) : 1;
        if (missing(lid) || missing(sid) || ![sv, gv, yv, xv, ev, ...cv].every(Number.isFinite)) continue;
        if (!shockMap.has(sid)) shockMap.set(sid, gv);
        if (!locMap.has(lid)) locMap.set(lid, { y: yv, x: xv, e: Math.max(0, ev), w: cv, shares: new Map() });
        locMap.get(lid).shares.set(sid, sv);
      }
      shockNames = [...shockMap.keys()].sort();
      const locIds = [...locMap.keys()].sort();
      L = locIds.length; K = shockNames.length;
      if (L < ctrlCols.length + 4 || K < 3) fail("bartikIV 长表有效地区或行业冲击数量不足。");
      Gn = shockNames.map((s) => shockMap.get(s));
      Yl = locIds.map((l) => locMap.get(l).y);
      Xl = locIds.map((l) => locMap.get(l).x);
      El = locIds.map((l) => locMap.get(l).e);
      Wl = ctrlCols.map((_, j) => locIds.map((l) => locMap.get(l).w[j]));
      Smat = locIds.map((l) => shockNames.map((s) => locMap.get(l).shares.get(s) || 0));
    } else {
      fail("bartikIV 需提供宽表 shareCols + shocks，或长表 locationCol + shockCol + shareCol + shockValCol。");
    }
    if (Gn.some((v) => !Number.isFinite(v))) fail("bartikIV 行业冲击向量 shocks 含缺失或非数值项。");

    // Check incomplete shares sum_n s_{ln}: BHJ (2021) requires controlling for sum-of-shares if non-constant
    const shareSums = Smat.map((row) => row.reduce((s, v) => s + v, 0));
    const sumMin = Math.min(...shareSums), sumMax = Math.max(...shareSums);
    const incompleteShares = (sumMax - sumMin) > 1e-6;
    const wCtrlCols = incompleteShares ? [...Wl, shareSums] : Wl.slice();
    const wCtrlNames = incompleteShares ? [...ctrlCols, "__share_sum"] : ctrlCols.slice();

    // Construct Bartik shift-share IV: Z_l = sum_n s_{ln} * g_n
    const Zl = Smat.map((row) => {
      let s = 0;
      for (let k = 0; k < K; k++) s += row[k] * Gn[k];
      return s;
    });

    // Weighted FWL residualization of any vector v on [1, W_l] with weights E_l
    const wResidualize = (vec) => {
      const f = fitLinearCore(vec, wCtrlCols.length ? wCtrlCols : [Array(L).fill(0)], wCtrlCols.length ? wCtrlNames : ["__zero"], {
        seType: "classical", weights: El, protectedCount: 0,
      });
      return f.residuals;
    };
    const wDemeanOnly = (vec) => {
      const sw = El.reduce((s, w) => s + w, 0);
      const mu = El.reduce((s, w, i) => s + w * vec[i], 0) / Math.max(1e-18, sw);
      return vec.map((v) => v - mu);
    };
    const resid = wCtrlCols.length ? wResidualize : wDemeanOnly;
    const yPerp = resid(Yl);
    const xPerp = resid(Xl);
    const zPerp = resid(Zl);

    // 1. Location-level weighted 2SLS: beta_loc = (sum e_l z_l^perp y_l^perp) / (sum e_l z_l^perp x_l^perp)
    let numLoc = 0, denLoc = 0, zzLoc = 0;
    for (let i = 0; i < L; i++) {
      numLoc += El[i] * zPerp[i] * yPerp[i];
      denLoc += El[i] * zPerp[i] * xPerp[i];
      zzLoc += El[i] * zPerp[i] * zPerp[i];
    }
    if (!(Math.abs(denLoc) > 1e-15)) fail("Bartik 工具变量与内生变量相关性过弱（分母接近零）。");
    const betaLocation = numLoc / denLoc;
    const locRes = Array.from({ length: L }, (_, i) => yPerp[i] - betaLocation * xPerp[i]);
    let meatLoc = 0;
    for (let i = 0; i < L; i++) meatLoc += (El[i] * zPerp[i] * locRes[i]) ** 2;
    const locSeHc1 = Math.sqrt((L / Math.max(1, L - wCtrlCols.length - 2)) * meatLoc) / Math.abs(denLoc);
    // First-stage F at location level
    const fsSlope = denLoc / Math.max(1e-18, zzLoc);
    const fsRes = Array.from({ length: L }, (_, i) => xPerp[i] - fsSlope * zPerp[i]);
    let fsMeat = 0;
    for (let i = 0; i < L; i++) fsMeat += (El[i] * zPerp[i] * fsRes[i]) ** 2;
    const fsSe = Math.sqrt((L / Math.max(1, L - wCtrlCols.length - 2)) * fsMeat) / Math.max(1e-18, zzLoc);
    const firstStageF = fsSe > 1e-15 ? (fsSlope / fsSe) ** 2 : 0;

    // 2. Exact BHJ (2021) ssaggregate shock-level transformation:
    // s_n = sum_l e_l * s_{ln}; vBar_n = (sum_l e_l * s_{ln} * v_l^perp) / s_n
    const Sn = Array(K).fill(0);
    const yBarN = Array(K).fill(0);
    const xBarN = Array(K).fill(0);
    for (let k = 0; k < K; k++) {
      let sk = 0, sy = 0, sx = 0;
      for (let i = 0; i < L; i++) {
        const w = El[i] * Smat[i][k];
        sk += w; sy += w * yPerp[i]; sx += w * xPerp[i];
      }
      Sn[k] = sk;
      yBarN[k] = Math.abs(sk) > 1e-18 ? sy / sk : 0;
      xBarN[k] = Math.abs(sk) > 1e-18 ? sx / sk : 0;
    }
    // Shock-level weighted IV (BHJ Proposition 1):
    // Since yPerp and xPerp are orthogonal to shareSums (when incompleteShares) and constant (when complete shares sum_n s_{ln} = const),
    // sum_n s_n * g_n * vBar_n == sum_l e_l * Z_l * v_l^perp == sum_l e_l * z_l^perp * v_l^perp IDENTICALLY!
    let numShk = 0, denShk = 0;
    for (let k = 0; k < K; k++) {
      numShk += Sn[k] * Gn[k] * yBarN[k];
      denShk += Sn[k] * Gn[k] * xBarN[k];
    }
    const betaShock = numShk / denShk;
    const equivalenceDiff = Math.abs(betaLocation - betaShock);

    // BHJ (2021) Exposure-Robust Shock-Level Standard Error (shock-level weighted HC1 on residualized g_n)
    const sumSn = Sn.reduce((s, v) => s + v, 0);
    const gMeanW = Sn.reduce((s, v, k) => s + v * Gn[k], 0) / Math.max(1e-18, sumSn);
    const gTilde = Gn.map((g) => g - gMeanW);
    let denGtilde = 0, meatShk = 0;
    for (let k = 0; k < K; k++) {
      const eBarK = yBarN[k] - betaShock * xBarN[k];
      denGtilde += Sn[k] * gTilde[k] * xBarN[k];
      meatShk += (Sn[k] * gTilde[k] * eBarK) ** 2;
    }
    const bhjDf = Math.max(1, K - 2);
    const bhjSe = Math.sqrt((K / bhjDf) * meatShk) / Math.max(1e-18, Math.abs(denGtilde));
    const bhjT = bhjSe > 1e-15 ? betaShock / bhjSe : 0;
    const bhjP = studentTail(bhjT, bhjDf);
    const crit = critical95(bhjDf);
    const hhi = Sn.reduce((s, v) => s + (v / Math.max(1e-18, sumSn)) ** 2, 0);
    const effectiveShocks = hhi > 1e-18 ? 1 / hhi : K;

    const xTerm = {
      name: xCol, coef: betaShock, se: bhjSe, t: bhjT, p: bhjP, stars: starsOf(bhjP),
      lo: betaShock - crit * bhjSe, hi: betaShock + crit * bhjSe,
    };
    return {
      model: "bartik",
      y: yCol, x: xCol, controls: ctrlCols,
      n: L, nLocations: L, nShocks: K,
      effectiveShocks: Number(effectiveShocks.toFixed(2)),
      incompleteSharesControlled: incompleteShares,
      betaLocation,
      betaShock,
      equivalenceDiff,
      bhjSe, bhjT, bhjP, bhjStars: starsOf(bhjP),
      seShock: bhjSe, seLocation: locSeHc1, shockCount: K,
      ci95: [xTerm.lo, xTerm.hi],
      locationSeHc1: locSeHc1,
      seInflationRatio: locSeHc1 > 1e-15 ? Number((bhjSe / locSeHc1).toFixed(3)) : null,
      firstStageF,
      coef: betaShock, se: bhjSe, t: bhjT, p: bhjP, stars: starsOf(bhjP),
      xTerm, terms: [xTerm],
      shockSummary: shockNames.slice(0, 15).map((nm, k) => ({ shock: nm, g: Gn[k], weight: Sn[k], yBar: yBarN[k], xBar: xBarN[k] })),
    };
  }

  // Chap 5: Swamy-Arora (1972) Random Effects GLS (Balanced & Unbalanced Panels)
  function panelRE(dsOrRows, {
    y,
    x = [],
    controls = [],
    idCol = "",
    entityCol = "",
    entity = "",
    timeCol = "",
    seType = "classical",
    clusterCol = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const eCol = String(idCol || entityCol || entity || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    const yCol = String(y || "").trim();
    if (!yCol || !eCol || !rhs.length) fail("panelRE 需要 y、个体列 idCol 与至少 1 个解释变量 x。");
    const cList = Array.isArray(clusterCol) ? clusterCol.filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const extraCols = [...new Set([eCol, ...cList])];
    const numCols = [yCol, ...rhs];
    if ([...numCols, ...extraCols].some((c) => !ds.columns.includes(c))) fail("panelRE 引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(ds, numCols, extraCols, 0);
    const N = mat.length;
    const K = rhs.length;
    const Y = mat.map((r) => r[0]);
    const Xcols = rhs.map((_, j) => mat.map((r) => r[j + 1]));
    const entIds = extras.map((e) => e[0]);

    // Group observations by entity
    const byEnt = new Map();
    for (let i = 0; i < N; i++) {
      const id = entIds[i];
      if (!byEnt.has(id)) byEnt.set(id, []);
      byEnt.get(id).push(i);
    }
    const G = byEnt.size;
    if (G < K + 2 || N < G + K + 2) fail("panelRE 个体数或有效面板观测不足。");

    const entList = [...byEnt.entries()];
    const tCounts = entList.map(([, idxs]) => idxs.length);
    const minT = Math.min(...tCounts), maxT = Math.max(...tCounts);
    const balanced = minT === maxT;
    const tHarmonic = G / tCounts.reduce((s, ti) => s + 1 / ti, 0);

    // Step 1: Within FE estimator -> exact sigma_e^2 = SSE_W / (N - G - K_within)
    const feFit = fitLinearCore(Y, Xcols, rhs, { feGroups: [entIds], seType: "classical", protectedCount: 0 });
    const kWithin = feFit.terms.length;
    const dfWithin = Math.max(1, N - G - kWithin);
    const sigmaE2 = Math.max(1e-12, feFit.sse / dfWithin);

    // Step 2: Between OLS on entity means -> exact Swamy-Arora sigma_u^2 = max(0, s2_B - sigma_e^2 / T_harmonic)
    const yBarEnt = [], xBarCols = Array.from({ length: K }, () => []);
    const entMeanY = new Map(), entMeanX = new Map();
    for (const [id, idxs] of entList) {
      const m = idxs.length;
      const my = idxs.reduce((s, i) => s + Y[i], 0) / m;
      yBarEnt.push(my);
      entMeanY.set(id, my);
      const mx = [];
      for (let j = 0; j < K; j++) {
        const mj = idxs.reduce((s, i) => s + Xcols[j][i], 0) / m;
        xBarCols[j].push(mj);
        mx.push(mj);
      }
      entMeanX.set(id, mx);
    }
    const bwFit = fitLinearCore(yBarEnt, xBarCols, rhs, { seType: "classical", protectedCount: 0 });
    const s2Between = bwFit.sse / Math.max(1, G - bwFit.terms.length);
    const sigmaU2 = Math.max(0, s2Between - sigmaE2 / tHarmonic);
    const sigmaU = Math.sqrt(sigmaU2), sigmaE = Math.sqrt(sigmaE2);
    const rho = (sigmaU2 + sigmaE2) > 1e-18 ? sigmaU2 / (sigmaU2 + sigmaE2) : 0;

    // Step 3: Quasi-demeaning GLS: y* = y_it - theta_i * yBar_i, x* = x_it - theta_i * xBar_i, c* = 1 - theta_i
    const thetaByEnt = new Map();
    const thetas = [];
    for (const [id, idxs] of entList) {
      const ti = idxs.length;
      const th = 1 - Math.sqrt(sigmaE2 / Math.max(1e-18, sigmaE2 + ti * sigmaU2));
      thetaByEnt.set(id, th);
      thetas.push(th);
    }
    const yStar = new Array(N);
    const Xstar = Array.from({ length: K + 1 }, () => new Array(N));
    for (let i = 0; i < N; i++) {
      const id = entIds[i];
      const th = thetaByEnt.get(id);
      yStar[i] = Y[i] - th * entMeanY.get(id);
      Xstar[0][i] = 1 - th; // quasi-demeaned intercept
      const mx = entMeanX.get(id);
      for (let j = 0; j < K; j++) Xstar[j + 1][i] = Xcols[j][i] - th * mx[j];
    }

    // Solve (X*' X*) beta = X*' y* directly (no redundant intercept added!)
    const P = K + 1;
    const XtX = Array.from({ length: P }, () => Array(P).fill(0));
    const XtY = Array(P).fill(0);
    for (let i = 0; i < N; i++) {
      for (let a = 0; a < P; a++) {
        const xa = Xstar[a][i];
        XtY[a] += xa * yStar[i];
        for (let b = a; b < P; b++) XtX[a][b] += xa * Xstar[b][i];
      }
    }
    for (let a = 0; a < P; a++) for (let b = 0; b < a; b++) XtX[a][b] = XtX[b][a];
    const invXtX = invert(XtX);
    const beta = invXtX.map((row) => dot(row, XtY));
    const residStar = Array.from({ length: N }, (_, i) => {
      let pred = 0;
      for (let a = 0; a < P; a++) pred += beta[a] * Xstar[a][i];
      return yStar[i] - pred;
    });

    // Variance-covariance matrix (classical GLS = sigma_e^2 (X*'X*)^-1, HC1, or entity-clustered)
    const effSe = cList.length ? "cluster" : (seType || "classical");
    let vcov;
    let effDf = N - P;
    if (effSe === "cluster") {
      const clGrp = cList.length ? extras.map((e) => e[extraCols.indexOf(cList[0])]) : entIds;
      const byC = new Map();
      for (let i = 0; i < N; i++) {
        const g = clGrp[i];
        let acc = byC.get(g);
        if (!acc) { acc = new Float64Array(P); byC.set(g, acc); }
        for (let a = 0; a < P; a++) acc[a] += Xstar[a][i] * residStar[i];
      }
      const nCl = byC.size;
      const meat = Array.from({ length: P }, () => Array(P).fill(0));
      for (const acc of byC.values()) {
        for (let a = 0; a < P; a++) for (let b = a; b < P; b++) meat[a][b] += acc[a] * acc[b];
      }
      for (let a = 0; a < P; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      const sc = (nCl / Math.max(1, nCl - 1)) * ((N - 1) / Math.max(1, N - P));
      const tmp = matMul(invXtX, meat);
      vcov = matMul(tmp, invXtX).map((r) => r.map((v) => v * sc));
      effDf = Math.max(1, nCl - 1);
    } else if (effSe === "hc1") {
      const meat = Array.from({ length: P }, () => Array(P).fill(0));
      for (let i = 0; i < N; i++) {
        const e2 = residStar[i] * residStar[i];
        for (let a = 0; a < P; a++) for (let b = a; b < P; b++) meat[a][b] += e2 * Xstar[a][i] * Xstar[b][i];
      }
      for (let a = 0; a < P; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      const sc = N / Math.max(1, N - P);
      vcov = matMul(matMul(invXtX, meat), invXtX).map((r) => r.map((v) => v * sc));
    } else {
      // Exact Swamy-Arora GLS variance uses sigma_e^2 * (X*'X*)^-1
      vcov = invXtX.map((r) => r.map((v) => v * sigmaE2));
    }

    // Panel Within / Between / Overall R2 (exact Stata xtreg, re definitions)
    const sqCorr = (a, b) => {
      const m = a.length;
      let ma = 0, mb = 0;
      for (let i = 0; i < m; i++) { ma += a[i]; mb += b[i]; }
      ma /= m; mb /= m;
      let num = 0, da = 0, db = 0;
      for (let i = 0; i < m; i++) { const xa = a[i] - ma, xb = b[i] - mb; num += xa * xb; da += xa * xa; db += xb * xb; }
      return da > 1e-18 && db > 1e-18 ? Math.min(1, Math.max(0, (num * num) / (da * db))) : 0;
    };
    const xbAll = Array.from({ length: N }, (_, i) => {
      let s = 0;
      for (let j = 0; j < K; j++) s += beta[j + 1] * Xcols[j][i];
      return s;
    });
    const overallR2 = sqCorr(Y, xbAll);
    const xbEntMeans = entList.map(([, idxs]) => idxs.reduce((s, i) => s + xbAll[i], 0) / idxs.length);
    const betweenR2 = sqCorr(yBarEnt, xbEntMeans);
    const yDem = Array.from({ length: N }, (_, i) => Y[i] - entMeanY.get(entIds[i]));
    const xbEntMap = new Map(entList.map(([id], idx) => [id, xbEntMeans[idx]]));
    const xbDem = Array.from({ length: N }, (_, i) => xbAll[i] - xbEntMap.get(entIds[i]));
    const withinR2 = sqCorr(yDem, xbDem);

    const namesOut = ["截距项 (_cons)", ...rhs];
    const crit = 1.959963984540054;
    const terms = namesOut.map((nm, j) => {
      const b = beta[j];
      const se = Math.sqrt(Math.max(0, vcov[j][j]));
      const z = se > 1e-15 ? b / se : 0;
      const p = effSe === "classical" ? normalTail(z) : studentTail(z, effDf);
      return { name: nm, coef: b, se, z, t: z, p, stars: starsOf(p), lo: b - crit * se, hi: b + crit * se };
    });

    return {
      model: "re",
      y: yCol, x: rhs[0], controls: rhs.slice(1),
      idCol: eCol, entityCol: eCol, timeCol: timeCol || "",
      n: N, nEntities: G, balanced, minT, maxT,
      sigmaU, sigmaE, rho,
      thetaMin: Math.min(...thetas),
      thetaMax: Math.max(...thetas),
      thetaMean: thetas.reduce((s, v) => s + v, 0) / thetas.length,
      withinR2, betweenR2, overallR2, r2: overallR2,
      seType: effSe,
      terms, xTerm: terms[1], vcov,
      coefMap: Object.fromEntries(rhs.map((nm, j) => [nm, beta[j + 1]])),
    };
  }

  // Chap 5: Classical Hausman (1978) FE-vs-RE Test + Cluster-Robust Mundlak (1978) Correlated Random Effects (CRE) Test
  function hausmanTest(dsOrRows, {
    y,
    x = [],
    controls = [],
    idCol = "",
    entityCol = "",
    entity = "",
    clusterCol = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const eCol = String(idCol || entityCol || entity || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    const yCol = String(y || "").trim();
    if (!yCol || !eCol || !rhs.length) fail("hausmanTest 需要 y、个体列 idCol 与至少 1 个解释变量 x。");
    const numCols = [yCol, ...rhs];
    const extraCols = [eCol];
    if ([...numCols, ...extraCols].some((c) => !ds.columns.includes(c))) fail("hausmanTest 引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(ds, numCols, extraCols, 0);
    const N = mat.length;
    const Y = mat.map((r) => r[0]);
    const Xcols = rhs.map((_, j) => mat.map((r) => r[j + 1]));
    const entIds = extras.map((e) => e[0]);

    const feFit = fitLinearCore(Y, Xcols, rhs, { feGroups: [entIds], seType: "classical", protectedCount: 0, returnVcov: true });
    const reFit = panelRE({ columns: [yCol, ...rhs, eCol], rows: mat.map((r, i) => Object.fromEntries([[yCol, r[0]], ...rhs.map((c, j) => [c, r[j + 1]]), [eCol, entIds[i]]])) }, {
      y: yCol, x: rhs, idCol: eCol, seType: "classical",
    });

    // Align common time-varying regressors present in BOTH FE and RE
    const feTermIdx = new Map(feFit.terms.map((tm, i) => [tm.name, i]));
    const reTermIdx = new Map(reFit.terms.map((tm, i) => [tm.name, i]));
    const common = rhs.filter((nm) => feTermIdx.has(nm) && reTermIdx.has(nm));
    if (!common.length) fail("hausmanTest 未找到在 FE 与 RE 中同时识别的时变变量。");

    const K = common.length;
    const diff = common.map((nm) => feFit.terms[feTermIdx.get(nm)].coef - reFit.terms[reTermIdx.get(nm)].coef);
    const Vfe = Array.from({ length: K }, (_, a) => Array.from({ length: K }, (_, b) => feFit.vcov[feTermIdx.get(common[a])][feTermIdx.get(common[b])]));
    const Vre = Array.from({ length: K }, (_, a) => Array.from({ length: K }, (_, b) => reFit.vcov[reTermIdx.get(common[a])][reTermIdx.get(common[b])]));
    const dV = Array.from({ length: K }, (_, a) => Array.from({ length: K }, (_, b) => Vfe[a][b] - Vre[a][b]));
    const eig = jacobiEigenSymmetric(dV);
    const isDeltaVPd = eig.values.every((v) => v > 1e-12);

    let chi2 = null, p = null;
    try {
      let invDV;
      if (isDeltaVPd) {
        invDV = invert(dV);
      } else {
        // Generalized Moore-Penrose inverse over strictly positive eigenvalues if non-PSD
        const V = eig.vectors;
        invDV = Array.from({ length: K }, (_, a) => Array.from({ length: K }, (_, b) => {
          let s = 0;
          for (let m = 0; m < K; m++) if (eig.values[m] > 1e-10) s += V[a][m] * (1 / eig.values[m]) * V[b][m];
          return s;
        }));
      }
      let h = 0;
      for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) h += diff[a] * invDV[a][b] * diff[b];
      chi2 = Math.max(0, h);
      p = chiSquareTail(chi2, K);
    } catch {}

    // Cluster-Robust Mundlak (1978) / Wooldridge Correlated Random Effects (CRE) Auxiliary Wald Test
    let mundlakChi2 = null, mundlakF = null, mundlakDf = K, mundlakP = null;
    try {
      const byEnt = new Map();
      for (let i = 0; i < N; i++) {
        const id = entIds[i];
        if (!byEnt.has(id)) byEnt.set(id, []);
        byEnt.get(id).push(i);
      }
      const meanCols = common.map((nm) => {
        const col = Xcols[rhs.indexOf(nm)];
        const mMap = new Map();
        for (const [id, idxs] of byEnt.entries()) mMap.set(id, idxs.reduce((s, i) => s + col[i], 0) / idxs.length);
        return entIds.map((id) => mMap.get(id));
      });
      const meanNames = common.map((nm) => `__mean_${nm}`);
      const clGrp = clusterCol && ds.columns.includes(clusterCol) ? extractCompleteRows(ds, numCols, [clusterCol], 0).extras.map((e) => e[0]) : entIds;
      const creFit = fitLinearCore(Y, [...Xcols, ...meanCols], [...rhs, ...meanNames], {
        seType: "cluster", clusterGroups: clGrp, protectedCount: 0, returnVcov: true,
      });
      const creIdx = meanNames.map((mn) => creFit.terms.findIndex((tm) => tm.name === mn)).filter((idx) => idx >= 0);
      if (creIdx.length >= 1) {
        const km = creIdx.length;
        const gVec = creIdx.map((idx) => creFit.terms[idx].coef);
        const Vg = Array.from({ length: km }, (_, a) => Array.from({ length: km }, (_, b) => creFit.vcov[creIdx[a]][creIdx[b]]));
        const invVg = invert(Vg);
        let w = 0;
        for (let a = 0; a < km; a++) for (let b = 0; b < km; b++) w += gVec[a] * invVg[a][b] * gVec[b];
        mundlakChi2 = Math.max(0, w);
        mundlakF = mundlakChi2 / km;
        mundlakDf = km;
        mundlakP = fTail(mundlakF, km, Math.max(1, creFit.df));
      }
    } catch {}

    const effP = isDeltaVPd && p != null ? p : (mundlakP ?? p ?? 1);
    const recommendation = effP < 0.05 ? "FE" : "RE";
    return {
      model: "hausman",
      y: yCol, idCol: eCol, n: feFit.n, testedVars: common,
      chi2, df: K, p, stars: p != null ? starsOf(p) : "",
      isDeltaVPd, nonPsd: !isDeltaVPd,
      mundlakChi2, mundlakF, mundlakDf, mundlakP, mundlakStars: mundlakP != null ? starsOf(mundlakP) : "",
      mundlak: { chi2: mundlakChi2, f: mundlakF, df: mundlakDf, p: mundlakP },
      feCoefs: Object.fromEntries(common.map((nm) => [nm, feFit.terms[feTermIdx.get(nm)].coef])),
      reCoefs: Object.fromEntries(common.map((nm) => [nm, reFit.terms[reTermIdx.get(nm)].coef])),
      diffs: Object.fromEntries(common.map((nm, i) => [nm, diff[i]])),
      recommendation,
      note: recommendation === "FE"
        ? `Hausman / Mundlak CRE 检验拒绝随机效应原假设（p=${effP.toFixed(4)} < 0.05），个体效应与解释变量相关，应采用固定效应 (FE) 模型。`
        : `Hausman / Mundlak CRE 检验未能拒绝随机效应原假设（p=${effP.toFixed(4)} >= 0.05），可进一步结合 Breusch-Pagan LM 检验在 RE 与 Pooled OLS 之间选择。`,
    };
  }

  // Chap 5: Breusch-Pagan (1980) / Baltagi-Li (1990) LM Test for Random Effects vs Pooled OLS (Stata xttest0)
  function bpLmTest(dsOrRows, {
    y,
    x = [],
    controls = [],
    idCol = "",
    entityCol = "",
    entity = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const eCol = String(idCol || entityCol || entity || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    const yCol = String(y || "").trim();
    if (!yCol || !eCol || !rhs.length) fail("bpLmTest 需要 y、个体列 idCol 与至少 1 个解释变量 x。");
    const { mat, extras } = extractCompleteRows(ds, [yCol, ...rhs], [eCol], 0);
    const N = mat.length;
    const Y = mat.map((r) => r[0]);
    const Xcols = rhs.map((_, j) => mat.map((r) => r[j + 1]));
    const entIds = extras.map((e) => e[0]);

    const ols = fitLinearCore(Y, Xcols, rhs, { seType: "classical", protectedCount: 0 });
    const e = ols.residuals;
    const byEnt = new Map();
    for (let i = 0; i < N; i++) {
      const id = entIds[i];
      if (!byEnt.has(id)) byEnt.set(id, { sumE: 0, cnt: 0 });
      const rec = byEnt.get(id);
      rec.sumE += e[i];
      rec.cnt++;
    }
    let sumSqEnt = 0, sumTiTi1 = 0, sumE2 = 0;
    for (let i = 0; i < N; i++) sumE2 += e[i] * e[i];
    for (const rec of byEnt.values()) {
      sumSqEnt += rec.sumE * rec.sumE;
      sumTiTi1 += rec.cnt * (rec.cnt - 1);
    }
    if (!(sumTiTi1 > 0) || !(sumE2 > 1e-18)) fail("bpLmTest 需要每个个体至少有 2 期观测。");
    const ratio = sumSqEnt / sumE2 - 1;
    // Exact Stata xttest0 one-sided chibar2(01) convention: 0 if ratio <= 0
    const lmStat = ratio > 0 ? ((N * N) / (2 * sumTiTi1)) * ratio * ratio : 0;
    const chi2P = chiSquareTail(lmStat, 1);
    const p = lmStat > 0 ? 0.5 * chi2P : 1; // 50:50 chibar2(01) exact boundary p-value
    const recommendation = p < 0.05 ? "RE" : "OLS";
    return {
      model: "bplm",
      y: yCol, idCol: eCol, n: N, nEntities: byEnt.size,
      lmStat, p, chi2P, stars: starsOf(p),
      recommendation,
      note: recommendation === "RE"
        ? `Breusch-Pagan LM 检验显著拒绝 Var(u_i)=0（chibar2(01)=${lmStat.toFixed(3)}, p=${p.toFixed(4)}），存在显著个体随机效应，随机效应 (RE) 优于混合 OLS。`
        : `Breusch-Pagan LM 检验未能拒绝 Var(u_i)=0（chibar2(01)=${lmStat.toFixed(3)}, p=${p.toFixed(4)}），可采用混合 OLS（配合稳健/聚类标准误）。`,
    };
  }

  // Chap 5: First-Difference Panel Estimator (FE===FD identity at T=2) + Wooldridge (2002) AR(1) Serial Correlation Test
  function panelFD(dsOrRows, {
    y,
    x = [],
    controls = [],
    idCol = "",
    entityCol = "",
    entity = "",
    timeCol = "",
    time = "",
    timeFE = false,
    includeIntercept = false,
    seType = "cluster",
    clusterCol = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const eCol = String(idCol || entityCol || entity || "").trim();
    const tCol = String(timeCol || time || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    const yCol = String(y || "").trim();
    if (!yCol || !eCol || !tCol || !rhs.length) fail("panelFD 需要 y、idCol、timeCol 与至少 1 个解释变量 x。");
    const cList = Array.isArray(clusterCol) ? clusterCol.filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const extraCols = [...new Set([eCol, tCol, ...cList])];
    const { mat, extras } = extractCompleteRows(ds, [yCol, ...rhs], extraCols, 0);
    const K = rhs.length;

    const byEnt = new Map();
    for (let i = 0; i < mat.length; i++) {
      const id = extras[i][0], tk = extras[i][1];
      if (!byEnt.has(id)) byEnt.set(id, []);
      byEnt.get(id).push({ tk, vals: mat[i], ext: extras[i] });
    }
    const dY = [], dXcols = Array.from({ length: K }, () => []), dEnts = [], dTimes = [], dClust = [];
    for (const [id, arr] of byEnt.entries()) {
      arr.sort((a, b) => compareTimeKey(a.tk, b.tk));
      for (let i = 1; i < arr.length; i++) {
        dY.push(arr[i].vals[0] - arr[i - 1].vals[0]);
        for (let j = 0; j < K; j++) dXcols[j].push(arr[i].vals[j + 1] - arr[i - 1].vals[j + 1]);
        dEnts.push(id);
        dTimes.push(arr[i].tk);
        dClust.push(cList.length ? arr[i].ext[extraCols.indexOf(cList[0])] : id);
      }
    }
    const nDiff = dY.length;
    if (nDiff < K + 3) fail("panelFD 有效一阶差分观测不足。");

    const addConst = Boolean(includeIntercept || timeFE);
    const useTimeFe = Boolean(timeFE && new Set(dTimes).size > 1);
    const effSe = seType || "cluster";
    let terms, vcov, residuals, r2, dfEff;
    if (useTimeFe) {
      const f = fitLinearCore(dY, dXcols, rhs, { feGroups: [dTimes], seType: effSe, clusterGroups: effSe === "cluster" ? dClust : null, protectedCount: 0, returnVcov: true });
      terms = f.terms; vcov = f.vcov; residuals = f.residuals; r2 = f.withinR2; dfEff = f.df;
    } else if (addConst) {
      const f = fitLinearCore(dY, dXcols, rhs, { seType: effSe, clusterGroups: effSe === "cluster" ? dClust : null, protectedCount: 0, returnVcov: true });
      terms = f.terms; vcov = f.vcov; residuals = f.residuals; r2 = f.r2; dfEff = f.df;
    } else {
      // Pure no-intercept OLS on first differences (matches 1-way Entity FE identically at T=2!)
      const XtX = Array.from({ length: K }, () => Array(K).fill(0));
      const XtY = Array(K).fill(0);
      for (let i = 0; i < nDiff; i++) {
        for (let a = 0; a < K; a++) {
          const xa = dXcols[a][i];
          XtY[a] += xa * dY[i];
          for (let b = a; b < K; b++) XtX[a][b] += xa * dXcols[b][i];
        }
      }
      for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) XtX[a][b] = XtX[b][a];
      const invXtX = invert(XtX);
      const beta = invXtX.map((row) => dot(row, XtY));
      residuals = Array.from({ length: nDiff }, (_, i) => {
        let p = 0;
        for (let j = 0; j < K; j++) p += beta[j] * dXcols[j][i];
        return dY[i] - p;
      });
      const sse = dot(residuals, residuals);
      const tss = dot(dY, dY);
      r2 = tss > 1e-18 ? Math.max(0, 1 - sse / tss) : 0;
      const dfRes = Math.max(1, nDiff - K);
      if (effSe === "cluster") {
        const byC = new Map();
        for (let i = 0; i < nDiff; i++) {
          const g = dClust[i];
          let acc = byC.get(g);
          if (!acc) { acc = new Float64Array(K); byC.set(g, acc); }
          for (let a = 0; a < K; a++) acc[a] += dXcols[a][i] * residuals[i];
        }
        const nCl = byC.size;
        const meat = Array.from({ length: K }, () => Array(K).fill(0));
        for (const acc of byC.values()) for (let a = 0; a < K; a++) for (let b = a; b < K; b++) meat[a][b] += acc[a] * acc[b];
        for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
        const sc = (nCl / Math.max(1, nCl - 1)) * ((nDiff - 1) / dfRes);
        vcov = matMul(matMul(invXtX, meat), invXtX).map((r) => r.map((v) => v * sc));
        dfEff = Math.max(1, nCl - 1);
      } else if (effSe === "hc1") {
        const meat = Array.from({ length: K }, () => Array(K).fill(0));
        for (let i = 0; i < nDiff; i++) {
          const e2 = residuals[i] * residuals[i];
          for (let a = 0; a < K; a++) for (let b = a; b < K; b++) meat[a][b] += e2 * dXcols[a][i] * dXcols[b][i];
        }
        for (let a = 0; a < K; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
        vcov = matMul(matMul(invXtX, meat), invXtX).map((r) => r.map((v) => v * (nDiff / dfRes)));
        dfEff = dfRes;
      } else {
        const s2 = sse / dfRes;
        vcov = invXtX.map((r) => r.map((v) => v * s2));
        dfEff = dfRes;
      }
      const crit = critical95(dfEff);
      terms = rhs.map((nm, j) => {
        const b = beta[j], se = Math.sqrt(Math.max(0, vcov[j][j])), t = se > 1e-15 ? b / se : 0, p = studentTail(t, dfEff);
        return { name: nm, coef: b, se, t, p, stars: starsOf(p), lo: b - crit * se, hi: b + crit * se };
      });
    }

    // Wooldridge (2002) Panel Serial Correlation Test: regress Delta e_it on Delta e_{i,t-1}, test H0: rho = -0.5
    let wooldridgeTest = null;
    try {
      const eCur = [], eLag = [], eCl = [];
      for (let i = 1; i < nDiff; i++) {
        if (dEnts[i] === dEnts[i - 1]) {
          eCur.push(residuals[i]);
          eLag.push(residuals[i - 1]);
          eCl.push(dEnts[i]);
        }
      }
      if (eCur.length >= 6 && new Set(eCl).size >= 3) {
        const wFit = fitLinearCore(eCur, [eLag], ["lag_de"], { seType: "cluster", clusterGroups: eCl, protectedCount: 0 });
        const rhoHat = wFit.terms[1].coef;
        const seRho = wFit.terms[1].se;
        const tMinusHalf = seRho > 1e-15 ? (rhoHat + 0.5) / seRho : 0;
        const fStat = tMinusHalf * tMinusHalf;
        const pVal = studentTail(tMinusHalf, wFit.df);
        wooldridgeTest = {
          rhoDeltaE: rhoHat, se: seRho, fStat, p: pVal, stars: starsOf(pVal),
          rejectNoAr1At5Pct: pVal < 0.05,
          efficiencyHint: rhoHat > -0.15
            ? "差分残差自相关接近 0（原误差接近随机游走），T>2 时一阶差分 (FD) 往往比固定效应 (FE) 更有效。"
            : "差分残差自相关接近 -0.5（原误差接近 i.i.d.），T>2 时固定效应 (FE) 比一阶差分 (FD) 更有效。",
        };
      }
    } catch {}

    const xTerm = terms.find((tm) => tm.name === rhs[0]) || terms[0];
    return {
      model: "fd",
      y: yCol, x: rhs[0], controls: rhs.slice(1),
      idCol: eCol, timeCol: tCol, entityCol: eCol,
      n: nDiff, nEntities: byEnt.size,
      includeIntercept: addConst, timeFE: useTimeFe,
      seType: effSe, r2, df: dfEff,
      terms, xTerm, vcov,
      ...(wooldridgeTest ? { wooldridgeTest, wooldridgeF: wooldridgeTest.fStat, wooldridgeP: wooldridgeTest.p, ar1Rho: wooldridgeTest.rho } : {}),
    };
  }

  // Chap 5: xtsum Overall / Between / Within Variance Decomposition + Zhou (2001 JFE) FE Attenuation Warning
  function xtsum(dsOrRows, {
    columns = [],
    vars = [],
    idCol = "",
    entityCol = "",
    entity = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const eCol = String(idCol || entityCol || entity || "").trim();
    if (!eCol || !ds.columns.includes(eCol)) fail("xtsum 需要有效的个体列 idCol。");
    const colList = (Array.isArray(columns) && columns.length ? columns : (Array.isArray(vars) && vars.length ? vars : ds.columns.filter((c) => c !== eCol)))
      .map((s) => String(s || "").trim()).filter((c) => c && c !== eCol && ds.columns.includes(c)).slice(0, 20);
    if (!colList.length) fail("xtsum 需要至少 1 个数值字段。");

    const results = colList.map((col) => {
      const vals = [];
      const byEnt = new Map();
      for (const r of ds.rows) {
        const id = String(r[eCol] ?? "").trim();
        const v = asNumber(r[col]);
        if (missing(id) || !Number.isFinite(v)) continue;
        vals.push(v);
        if (!byEnt.has(id)) byEnt.set(id, []);
        byEnt.get(id).push(v);
      }
      const nObs = vals.length, nEntities = byEnt.size;
      if (nObs < 2 || nEntities < 2) return { field: col, variable: col, nObs, nEntities };
      const grandMean = vals.reduce((s, v) => s + v, 0) / nObs;
      const sdOverall = Math.sqrt(vals.reduce((s, v) => s + (v - grandMean) ** 2, 0) / (nObs - 1));
      const entMeans = [...byEnt.values()].map((arr) => arr.reduce((s, v) => s + v, 0) / arr.length);
      const meanB = entMeans.reduce((s, v) => s + v, 0) / nEntities;
      const sdBetween = Math.sqrt(entMeans.reduce((s, v) => s + (v - meanB) ** 2, 0) / Math.max(1, nEntities - 1));
      const withinVals = [];
      for (const arr of byEnt.values()) {
        const m = arr.reduce((s, v) => s + v, 0) / arr.length;
        for (const v of arr) withinVals.push(v - m + grandMean);
      }
      const sdWithin = Math.sqrt(withinVals.reduce((s, v) => s + (v - grandMean) ** 2, 0) / (nObs - 1));
      const withinShare = sdOverall > 1e-18 ? Number(((sdWithin * sdWithin) / (sdOverall * sdOverall)).toFixed(4)) : 0;
      const zhouWarning = withinShare < 0.15;
      return {
        field: col,
        variable: col,
        nObs, nEntities, tBar: Number((nObs / nEntities).toFixed(2)),
        mean: grandMean,
        overall: { sd: sdOverall, min: Math.min(...vals), max: Math.max(...vals) },
        between: { sd: sdBetween, min: Math.min(...entMeans), max: Math.max(...entMeans) },
        within: { sd: sdWithin, min: Math.min(...withinVals), max: Math.max(...withinVals) },
        sdOverall, sdBetween, sdWithin,
        withinShare,
        zhouWarning,
        ...(zhouWarning ? { zhouNote: `Zhou (2001 JFE) 警示：「${col}」组内方差占比仅 ${(withinShare * 100).toFixed(1)}% (<15%)，加入公司固定效应会大幅吸收有效变异、削弱检验功效并放大测量误差衰减偏误！` } : {}),
      };
    });
    return { idCol: eCol, variables: results, anyZhouWarning: results.some((r) => r.zhouWarning), hasLowWithinWarning: results.some((r) => r.zhouWarning) };
  }

  // Chap 6: Fama-French (1993) 2x3 Independent Factor Construction (SMB, HML, optional UMD & MKT)
  function constructFactors(dsOrRows, {
    timeCol = "",
    time = "",
    retCol = "",
    ret = "",
    y = "",
    sizeCol = "",
    size = "",
    meCol = "",
    bmCol = "",
    bm = "",
    momCol = "",
    mom = "",
    weightCol = "",
    weighting = "value",
    minStocksPerPeriod = 12,
  } = {}) {
    const ds = asDataset(dsOrRows);
    const tCol = String(timeCol || time || "").trim();
    const rCol = String(retCol || ret || y || "").trim();
    const sCol = String(sizeCol || size || meCol || "").trim();
    const bCol = String(bmCol || bm || "").trim();
    const mCol = String(momCol || mom || "").trim();
    const wCol = String(weightCol || sCol || "").trim();
    if (!tCol || !rCol || !sCol || !bCol) fail("constructFactors 需要 timeCol、retCol、sizeCol (市值) 与 bmCol (账面市值比)。");
    const req = [tCol, rCol, sCol, bCol, ...(mCol ? [mCol] : [])];
    if (req.some((c) => !ds.columns.includes(c))) fail("constructFactors 引用的字段不存在。");
    const useVw = String(weighting || "value").toLowerCase() !== "equal";

    const byTime = new Map();
    for (const r of ds.rows) {
      const tk = String(r[tCol] ?? "").trim();
      const ret = asNumber(r[rCol]), sz = asNumber(r[sCol]), bm = asNumber(r[bCol]);
      const mom = mCol ? asNumber(r[mCol]) : NaN;
      const wt = wCol && ds.columns.includes(wCol) ? asNumber(r[wCol]) : sz;
      if (missing(tk) || ![ret, sz, bm].every(Number.isFinite) || sz <= 0) continue;
      if (!byTime.has(tk)) byTime.set(tk, []);
      byTime.get(tk).push({ ret, sz, bm, mom, wt: Number.isFinite(wt) && wt > 0 ? wt : sz });
    }
    const periods = [...byTime.keys()].sort(compareTimeKey);
    const portRet = (arr) => {
      if (!arr.length) return NaN;
      if (!useVw) return arr.reduce((s, o) => s + o.ret, 0) / arr.length;
      const sw = arr.reduce((s, o) => s + o.wt, 0);
      return sw > 1e-18 ? arr.reduce((s, o) => s + o.wt * o.ret, 0) / sw : NaN;
    };
    const factors = [];
    for (const tk of periods) {
      const rows = byTime.get(tk);
      if (rows.length < Math.max(6, Number(minStocksPerPeriod) || 12)) continue;
      const szSorted = rows.map((o) => o.sz).sort((a, b) => a - b);
      const bmSorted = rows.map((o) => o.bm).sort((a, b) => a - b);
      const szMed = quantile(szSorted, 0.5);
      const bm30 = quantile(bmSorted, 0.3), bm70 = quantile(bmSorted, 0.7);
      const sl = [], sm = [], sh = [], bl = [], bmArr = [], bh = [];
      for (const o of rows) {
        const isSmall = o.sz <= szMed;
        if (o.bm <= bm30) (isSmall ? sl : bl).push(o);
        else if (o.bm >= bm70) (isSmall ? sh : bh).push(o);
        else (isSmall ? sm : bmArr).push(o);
      }
      const rSL = portRet(sl), rSM = portRet(sm), rSH = portRet(sh);
      const rBL = portRet(bl), rBM = portRet(bmArr), rBH = portRet(bh);
      if (![rSL, rSM, rSH, rBL, rBM, rBH].every(Number.isFinite)) continue;
      const smb = (rSL + rSM + rSH) / 3 - (rBL + rBM + rBH) / 3;
      const hml = (rSH + rBH) / 2 - (rSL + rBL) / 2;
      const mkt = portRet(rows);
      let umd = null;
      if (mCol) {
        const mRows = rows.filter((o) => Number.isFinite(o.mom));
        if (mRows.length >= 6) {
          const mSorted = mRows.map((o) => o.mom).sort((a, b) => a - b);
          const m30 = quantile(mSorted, 0.3), m70 = quantile(mSorted, 0.7);
          const sd = [], su = [], bd = [], bu = [];
          for (const o of mRows) {
            const isS = o.sz <= szMed;
            if (o.mom <= m30) (isS ? sd : bd).push(o);
            else if (o.mom >= m70) (isS ? su : bu).push(o);
          }
          const rSD = portRet(sd), rSU = portRet(su), rBD = portRet(bd), rBU = portRet(bu);
          if ([rSD, rSU, rBD, rBU].every(Number.isFinite)) umd = (rSU + rBU) / 2 - (rSD + rBD) / 2;
        }
      }
      factors.push({ period: tk, nStocks: rows.length, mkt, smb, hml, ...(umd != null ? { umd } : {}), portfolios: { SL: rSL, SM: rSM, SH: rSH, BL: rBL, BM: rBM, BH: rBH } });
    }
    if (factors.length < 2) fail("constructFactors 有效因子期数不足（至少需 2 期）。");
    const sumFactor = (key) => {
      const vals = factors.map((f) => f[key]).filter(Number.isFinite);
      if (vals.length < 2) return null;
      const ms = momentStats(vals);
      const se = ms.sd / Math.sqrt(ms.n);
      const t = se > 1e-15 ? ms.mean / se : 0;
      const p = studentTail(t, ms.n - 1);
      return { n: ms.n, mean: ms.mean, sd: ms.sd, t, p, stars: starsOf(p), annualizedMean12: ms.mean * 12 };
    };
    return {
      method: "Fama-French 2x3 Independent Sort",
      weighting: useVw ? "value" : "equal",
      periods: factors.length,
      summary: {
        mkt: sumFactor("mkt"),
        smb: sumFactor("smb"),
        hml: sumFactor("hml"),
        ...(mCol ? { umd: sumFactor("umd") } : {}),
      },
      factors,
    };
  }

  // Safe log(Phi(z)) & Inverse Mills Ratio phi(z)/Phi(z) avoiding underflow in deep left tail
  function logNormCdf(z) {
    if (z > -6.5) return Math.log(Math.max(1e-300, normCdf(z)));
    // Asymptotic expansion: Phi(z) = -phi(z)/z * (1 - 1/z^2 + 3/z^4 - ...)
    const invZ2 = 1 / (z * z);
    const series = 1 - invZ2 + 3 * invZ2 * invZ2 - 15 * invZ2 * invZ2 * invZ2;
    return -0.5 * z * z - 0.5 * Math.log(2 * Math.PI) - Math.log(-z) + Math.log(Math.max(0.1, series));
  }
  function invMills(z) {
    if (z > -6.5) {
      const p = normCdf(z);
      return p > 1e-300 ? normPdf(z) / p : -z;
    }
    const invZ2 = 1 / (z * z);
    return -z / Math.max(0.1, 1 - invZ2 + 3 * invZ2 * invZ2);
  }

  // Chap 9: Exact Tobit Type-I MLE (Olsen 1978 Globally Concave Reparameterization) + 3-Way Marginal Effects + McDonald-Moffitt Split
  function tobitReg(dsOrRows, {
    y,
    x = [],
    controls = [],
    lower = 0,
    ll = undefined,
    upper = null,
    ul = undefined,
    seType = "classical",
    clusterCol = "",
  } = {}) {
    if (ll !== undefined) lower = ll;
    if (ul !== undefined) upper = ul;
    const ds = asDataset(dsOrRows);
    const yCol = String(y || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    if (!yCol || !rhs.length) fail("tobitReg 需要因变量 y 与至少 1 个解释变量 x。");
    const cList = Array.isArray(clusterCol) ? clusterCol.filter(Boolean) : (clusterCol ? [String(clusterCol).trim()] : []);
    const numCols = [yCol, ...rhs];
    if ([...numCols, ...cList].some((c) => !ds.columns.includes(c))) fail("tobitReg 引用的字段不存在。");

    const { mat, extras } = extractCompleteRows(ds, numCols, cList, 0);
    const N = mat.length;
    const K = rhs.length;
    const P = K + 1; // intercept + K slopes
    if (N < P + 5) fail("tobitReg 有效观测不足。");

    const Y = mat.map((r) => r[0]);
    const Xorig = mat.map((r) => [1, ...rhs.map((_, j) => r[j + 1])]);
    const lo = lower != null && Number.isFinite(Number(lower)) ? Number(lower) : -Infinity;
    const hi = upper != null && Number.isFinite(Number(upper)) ? Number(upper) : Infinity;
    const tolC = 1e-10;
    const isLeft = Y.map((v) => Number.isFinite(lo) && v <= lo + tolC);
    const isRight = Y.map((v) => Number.isFinite(hi) && v >= hi - tolC);
    const nLeft = isLeft.filter(Boolean).length;
    const nRight = isRight.filter(Boolean).length;
    const nUnc = N - nLeft - nRight;
    if (nUnc < P + 2) fail("tobitReg 未截断有效观测不足。");

    // Standardize X columns 1..K for conditioning
    const xMeans = [0], xSds = [1];
    for (let j = 1; j < P; j++) {
      const m = Xorig.reduce((s, r) => s + r[j], 0) / N;
      const sd = Math.sqrt(Xorig.reduce((s, r) => s + (r[j] - m) ** 2, 0) / Math.max(1, N - 1)) || 1;
      xMeans.push(m); xSds.push(sd);
    }
    const Xstd = Xorig.map((r) => r.map((v, j) => (j === 0 ? 1 : (v - xMeans[j]) / xSds[j])));

    // OLS starting values in Olsen (gamma = beta/sigma, h = 1/sigma) parameterization
    const olsFit = fitLinearCore(Y, rhs.map((_, j) => Xstd.map((r) => r[j + 1])), rhs, { seType: "hc1", protectedCount: 0 });
    const sig0 = Math.max(1e-3, Math.sqrt(olsFit.sse / Math.max(1, N - P)));
    const h0 = 1 / sig0;
    let params = [...olsFit.terms.map((tm) => tm.coef * h0), h0]; // [gamma_0..gamma_K, h]

    const evalOlsen = (par, needHess = false) => {
      const h = par[P];
      if (!(h > 1e-8)) return { ll: -1e30, grad: null, hess: null, scores: null };
      let ll = 0;
      const grad = new Float64Array(P + 1);
      const hess = needHess ? Array.from({ length: P + 1 }, () => new Float64Array(P + 1)) : null;
      const scores = needHess ? [] : null;
      const logH = Math.log(h);
      const halfLog2Pi = 0.5 * Math.log(2 * Math.PI);
      for (let i = 0; i < N; i++) {
        const xi = Xstd[i];
        let xg = 0;
        for (let j = 0; j < P; j++) xg += xi[j] * par[j];
        const sc = needHess ? new Float64Array(P + 1) : null;
        if (isLeft[i]) {
          const u = h * lo - xg;
          ll += logNormCdf(u);
          const lam = invMills(u); // phi(u)/Phi(u) > 0
          const d2 = -lam * (u + lam); // d^2/du^2 log Phi(u) < 0
          for (let j = 0; j < P; j++) {
            const g = -lam * xi[j];
            grad[j] += g;
            if (sc) sc[j] = g;
          }
          const gh = lam * lo;
          grad[P] += gh;
          if (sc) sc[P] = gh;
          if (hess) {
            for (let a = 0; a < P; a++) {
              for (let b = a; b < P; b++) hess[a][b] += d2 * xi[a] * xi[b];
              hess[a][P] += -d2 * xi[a] * lo;
            }
            hess[P][P] += d2 * lo * lo;
          }
        } else if (isRight[i]) {
          const u = xg - h * hi;
          ll += logNormCdf(u);
          const lam = invMills(u);
          const d2 = -lam * (u + lam);
          for (let j = 0; j < P; j++) {
            const g = lam * xi[j];
            grad[j] += g;
            if (sc) sc[j] = g;
          }
          const gh = -lam * hi;
          grad[P] += gh;
          if (sc) sc[P] = gh;
          if (hess) {
            for (let a = 0; a < P; a++) {
              for (let b = a; b < P; b++) hess[a][b] += d2 * xi[a] * xi[b];
              hess[a][P] += -d2 * xi[a] * hi;
            }
            hess[P][P] += d2 * hi * hi;
          }
        } else {
          const r = h * Y[i] - xg;
          ll += logH - halfLog2Pi - 0.5 * r * r;
          for (let j = 0; j < P; j++) {
            const g = r * xi[j];
            grad[j] += g;
            if (sc) sc[j] = g;
          }
          const gh = 1 / h - r * Y[i];
          grad[P] += gh;
          if (sc) sc[P] = gh;
          if (hess) {
            for (let a = 0; a < P; a++) {
              for (let b = a; b < P; b++) hess[a][b] += -xi[a] * xi[b];
              hess[a][P] += xi[a] * Y[i];
            }
            hess[P][P] += -1 / (h * h) - Y[i] * Y[i];
          }
        }
        if (scores) scores.push(sc);
      }
      if (hess) {
        for (let a = 0; a <= P; a++) for (let b = 0; b < a; b++) hess[a][b] = hess[b][a];
      }
      return { ll, grad: Array.from(grad), hess: hess ? hess.map((r) => Array.from(r)) : null, scores };
    };

    // Damped Newton-Raphson (globally concave Olsen objective -> quadratic convergence!)
    let cur = evalOlsen(params, true);
    let converged = false, iterations = 0;
    for (let it = 0; it < 60; it++) {
      iterations = it + 1;
      const negH = cur.hess.map((row) => row.map((v) => -v));
      for (let i = 0; i <= P; i++) negH[i][i] += 1e-10;
      let step;
      try { step = matMul(invert(negH), cur.grad.map((v) => [v])).map((r) => r[0]); }
      catch { break; }
      const maxStep = Math.max(...step.map((v) => Math.abs(v)));
      let alpha = 1;
      let accepted = false;
      for (let bt = 0; bt < 20; bt++) {
        const cand = params.map((v, i) => v + alpha * step[i]);
        if (cand[P] <= 1e-7) { alpha *= 0.5; continue; }
        const ev = evalOlsen(cand, false);
        if (ev.ll >= cur.ll - 1e-10) {
          params = cand;
          cur = evalOlsen(params, true);
          accepted = true;
          break;
        }
        alpha *= 0.5;
      }
      if (!accepted || maxStep < 1e-9) { converged = true; break; }
    }

    // Null (intercept-only) Tobit log-likelihood for McFadden Pseudo-R2 & LR chi2
    let nullLogLik = cur.ll;
    try {
      const yMean = Y.reduce((s, v) => s + v, 0) / N;
      const ySd = Math.sqrt(Y.reduce((s, v) => s + (v - yMean) ** 2, 0) / Math.max(1, N - 1)) || 1;
      let np = [yMean / ySd, 1 / ySd];
      const evalNull = (p2) => {
        const h = p2[1];
        if (!(h > 1e-8)) return 1e30;
        let ll = 0;
        const lh = Math.log(h), c0 = 0.5 * Math.log(2 * Math.PI);
        for (let i = 0; i < N; i++) {
          if (isLeft[i]) ll += logNormCdf(h * lo - p2[0]);
          else if (isRight[i]) ll += logNormCdf(p2[0] - h * hi);
          else { const r = h * Y[i] - p2[0]; ll += lh - c0 - 0.5 * r * r; }
        }
        return -ll;
      };
      const optNull = nelderMeadMin(evalNull, np, 300, 1e-9);
      nullLogLik = -optNull.f;
    } catch {}

    // Transform standardized (gamma, h) -> original (beta, sigma) + exact Delta-Method / Sandwich VCOV
    const hHat = params[P];
    const sigma = 1 / hHat;
    const betaStd = params.slice(0, P).map((g) => g * sigma);
    const betaOrig = new Array(P);
    let b0Shift = 0;
    for (let j = 1; j < P; j++) {
      betaOrig[j] = betaStd[j] / xSds[j];
      b0Shift += betaOrig[j] * xMeans[j];
    }
    betaOrig[0] = betaStd[0] - b0Shift;

    // Jacobian J: d(betaOrig[0..P-1], sigma) / d(gammaStd[0..P-1], h)  ((P+1) x (P+1))
    const J = Array.from({ length: P + 1 }, () => Array(P + 1).fill(0));
    J[0][0] = sigma;
    for (let j = 1; j < P; j++) {
      J[j][j] = sigma / xSds[j];
      J[0][j] = -(sigma * xMeans[j]) / xSds[j];
      J[j][P] = -sigma * betaOrig[j];
    }
    J[0][P] = -sigma * betaOrig[0];
    J[P][P] = -sigma * sigma;

    const infoInv = invert(cur.hess.map((r) => r.map((v) => -v)));
    const effSe = cList.length ? "cluster" : (seType || "classical");
    let vOlsen = infoInv;
    if (effSe === "hc1" || effSe === "cluster") {
      const meat = Array.from({ length: P + 1 }, () => Array(P + 1).fill(0));
      if (effSe === "cluster") {
        const byC = new Map();
        const clGrp = extras.map((e) => e[0]);
        for (let i = 0; i < N; i++) {
          const g = clGrp[i];
          let acc = byC.get(g);
          if (!acc) { acc = new Float64Array(P + 1); byC.set(g, acc); }
          for (let a = 0; a <= P; a++) acc[a] += cur.scores[i][a];
        }
        const G = byC.size;
        const sc = G > 1 ? G / (G - 1) : 1;
        for (const acc of byC.values()) for (let a = 0; a <= P; a++) for (let b = a; b <= P; b++) meat[a][b] += sc * acc[a] * acc[b];
      } else {
        const sc = N / Math.max(1, N - P - 1);
        for (let i = 0; i < N; i++) for (let a = 0; a <= P; a++) for (let b = a; b <= P; b++) meat[a][b] += sc * cur.scores[i][a] * cur.scores[i][b];
      }
      for (let a = 0; a <= P; a++) for (let b = 0; b < a; b++) meat[a][b] = meat[b][a];
      vOlsen = matMul(matMul(infoInv, meat), infoInv);
    }
    const Jt = Array.from({ length: P + 1 }, (_, i) => J.map((r) => r[i]));
    const vcovOrig = matMul(matMul(J, vOlsen), Jt);

    // Exact 3-Way Marginal Effects + McDonald-Moffitt (1980) Decomposition (for left-censoring at lo, or right-censoring at hi)
    let sumPhi = 0, sumCondFactor = 0, sumIntensive = 0, sumExtensive = 0;
    const leftBound = Number.isFinite(lo) ? lo : 0;
    for (let i = 0; i < N; i++) {
      let xb = 0;
      for (let j = 0; j < P; j++) xb += Xorig[i][j] * betaOrig[j];
      const z = Number.isFinite(lo) ? (xb - leftBound) / sigma : (Number.isFinite(hi) ? (hi - xb) / sigma : 0);
      const phiZ = normPdf(z), PhiZ = normCdf(z);
      const lam = invMills(z);
      const cf = Math.max(0, Math.min(1, 1 - lam * (z + lam)));
      sumPhi += PhiZ;
      sumCondFactor += cf;
      sumIntensive += PhiZ * cf;
      sumExtensive += PhiZ * (1 - cf);
    }
    const scaleUnconditional = sumPhi / N;
    const scaleConditional = sumCondFactor / N;
    const intensiveSharePct = sumPhi > 1e-12 ? Number(((sumIntensive / sumPhi) * 100).toFixed(2)) : 0;
    const extensiveSharePct = sumPhi > 1e-12 ? Number(((sumExtensive / sumPhi) * 100).toFixed(2)) : 0;

    // Also evaluate at sample means (MEM)
    let xbBar = betaOrig[0];
    for (let j = 1; j < P; j++) xbBar += betaOrig[j] * xMeans[j];
    const zBar = Number.isFinite(lo) ? (xbBar - leftBound) / sigma : 0;
    const phiBar = normPdf(zBar), PhiBar = normCdf(zBar), lamBar = invMills(zBar);
    const cfBar = Math.max(0, Math.min(1, 1 - lamBar * (zBar + lamBar)));

    const namesOut = ["截距项 (_cons)", ...rhs];
    const crit = 1.959963984540054;
    const terms = namesOut.map((nm, j) => {
      const b = betaOrig[j], se = Math.sqrt(Math.max(0, vcovOrig[j][j])), z = se > 1e-15 ? b / se : 0, p = normalTail(z);
      return {
        name: nm, coef: b, se, z, t: z, p, stars: starsOf(p), lo: b - crit * se, hi: b + crit * se,
        ...(j > 0 ? {
          meLatent: b,
          meUnconditional: b * scaleUnconditional,
          meConditionalPositive: b * scaleConditional,
          memUnconditional: b * PhiBar,
          memConditionalPositive: b * cfBar,
        } : {}),
      };
    });

    const lrChi2 = Math.max(0, 2 * (cur.ll - nullLogLik));
    const lrP = chiSquareTail(lrChi2, K);
    const pseudoR2 = Math.abs(nullLogLik) > 1e-12 ? Math.max(0, 1 - cur.ll / nullLogLik) : 0;
    const olsOrig = fitLinearCore(Y, rhs.map((_, j) => Xorig.map((r) => r[j + 1])), rhs, { seType: "hc1", protectedCount: 0 });
    return {
      model: "tobit",
      y: yCol, x: rhs[0], controls: rhs.slice(1),
      n: N, nLeftCensored: nLeft, nUncensored: nUnc, nRightCensored: nRight,
      leftCensored: nLeft, uncensored: nUnc, rightCensored: nRight,
      lower: Number.isFinite(lo) ? lo : null, upper: Number.isFinite(hi) ? hi : null,
      sigma, sigmaSe: Math.sqrt(Math.max(0, vcovOrig[P][P])),
      converged, iterations, seType: effSe,
      logLik: cur.ll, nullLogLik, lrChi2, lrDf: K, lrP, pseudoR2,
      aic: 2 * (P + 1) - 2 * cur.ll, bic: (P + 1) * Math.log(N) - 2 * cur.ll,
      scaleFactor: scaleUnconditional,
      scaleUnconditional, scaleConditional,
      atMean: { xb: xbBar, z: zBar, PhiZ: PhiBar, phiZ: phiBar, lambdaZ: lamBar, conditionalFactor: cfBar },
      mcdonaldMoffitt: {
        intensiveSharePct,
        extensiveSharePct,
        xIntensiveMargin: betaOrig[1] * (sumIntensive / N),
        xExtensiveMargin: betaOrig[1] * (sumExtensive / N),
        xTotalUnconditionalME: betaOrig[1] * scaleUnconditional,
      },
      marginalEffects: terms.slice(1).map((tm) => ({
        name: tm.name, latent: tm.meLatent, unconditional: tm.meUnconditional, conditionalPositive: tm.meConditionalPositive,
        memUnconditional: tm.memUnconditional, memConditionalPositive: tm.memConditionalPositive,
      })),
      olsComparison: { xCoefOls: olsOrig.terms[1].coef, xCoefTobitLatent: betaOrig[1], attenuationRatio: Math.abs(betaOrig[1]) > 1e-12 ? olsOrig.terms[1].coef / betaOrig[1] : null },
      terms, xTerm: terms[1],
    };
  }

  // Chap 9: Exact Truncated Normal Regression MLE (Stata truncreg, lower and/or upper truncation)
  function truncReg(dsOrRows, {
    y,
    x = [],
    controls = [],
    lower = 0,
    ll = undefined,
    upper = null,
    ul = undefined,
  } = {}) {
    if (ll !== undefined) lower = ll;
    if (ul !== undefined) upper = ul;
    const ds = asDataset(dsOrRows);
    const yCol = String(y || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    if (!yCol || !rhs.length) fail("truncReg 需要因变量 y 与至少 1 个解释变量 x。");
    const numCols = [yCol, ...rhs];
    if (numCols.some((c) => !ds.columns.includes(c))) fail("truncReg 引用的字段不存在。");
    const lo = lower != null && Number.isFinite(Number(lower)) ? Number(lower) : -Infinity;
    const hi = upper != null && Number.isFinite(Number(upper)) ? Number(upper) : Infinity;
    if (!Number.isFinite(lo) && !Number.isFinite(hi)) fail("truncReg 需指定截断下界 lower 或上界 upper。");

    const { mat: rawMat } = extractCompleteRows(ds, numCols, [], 0);
    const mat = rawMat.filter((r) => (!Number.isFinite(lo) || r[0] > lo) && (!Number.isFinite(hi) || r[0] < hi));
    const N = mat.length, K = rhs.length, P = K + 1;
    if (N < P + 5) fail("truncReg 满足截断区间的有效观测不足。");

    const Y = mat.map((r) => r[0]);
    const Xorig = mat.map((r) => [1, ...rhs.map((_, j) => r[j + 1])]);
    const xMeans = [0], xSds = [1];
    for (let j = 1; j < P; j++) {
      const m = Xorig.reduce((s, r) => s + r[j], 0) / N;
      const sd = Math.sqrt(Xorig.reduce((s, r) => s + (r[j] - m) ** 2, 0) / Math.max(1, N - 1)) || 1;
      xMeans.push(m); xSds.push(sd);
    }
    const Xstd = Xorig.map((r) => r.map((v, j) => (j === 0 ? 1 : (v - xMeans[j]) / xSds[j])));
    const olsFit = fitLinearCore(Y, rhs.map((_, j) => Xstd.map((r) => r[j + 1])), rhs, { seType: "hc1", protectedCount: 0 });
    const sig0 = Math.max(1e-3, Math.sqrt(olsFit.sse / Math.max(1, N - P)));

    const negLogLik = (par) => {
      const sig = Math.exp(Math.max(-12, Math.min(12, par[P])));
      let nll = 0;
      const c0 = Math.log(sig) + 0.5 * Math.log(2 * Math.PI);
      for (let i = 0; i < N; i++) {
        let xb = 0;
        for (let j = 0; j < P; j++) xb += Xstd[i][j] * par[j];
        const e = (Y[i] - xb) / sig;
        let logDenom;
        if (Number.isFinite(lo) && Number.isFinite(hi)) {
          const pLo = normCdf((lo - xb) / sig), pHi = normCdf((hi - xb) / sig);
          const diffP = pHi - pLo;
          if (!(diffP > 1e-15)) return 1e18;
          logDenom = Math.log(diffP);
        } else if (Number.isFinite(lo)) {
          logDenom = logNormCdf((xb - lo) / sig);
        } else {
          logDenom = logNormCdf((hi - xb) / sig);
        }
        nll += c0 + 0.5 * e * e + logDenom;
      }
      return Number.isFinite(nll) ? nll : 1e18;
    };

    // Multi-start Nelder-Mead + BFGS/Newton polish via numeric gradient & Hessian
    const start1 = [...olsFit.terms.map((tm) => tm.coef), Math.log(sig0)];
    const start2 = [...olsFit.terms.map((tm, j) => (j === 0 ? tm.coef : tm.coef * 1.4)), Math.log(sig0 * 1.3)];
    let best = nelderMeadMin(negLogLik, start1, 1000, 1e-11);
    const cand2 = nelderMeadMin(negLogLik, start2, 1000, 1e-11);
    if (cand2.f < best.f) best = cand2;
    // Polish with 10 damped Newton steps on numeric gradient/Hessian
    let pCur = best.x.slice(), fCur = best.f;
    for (let it = 0; it < 15; it++) {
      const H = numericHessian(negLogLik, pCur, 1e-4);
      const grad = pCur.map((_, j) => {
        const hj = Math.max(1e-5, 1e-4 * Math.max(1, Math.abs(pCur[j])));
        const xp = pCur.slice(), xm = pCur.slice(); xp[j] += hj; xm[j] -= hj;
        return (negLogLik(xp) - negLogLik(xm)) / (2 * hj);
      });
      for (let i = 0; i <= P; i++) H[i][i] += 1e-8;
      let step;
      try { step = matMul(invert(H), grad.map((v) => [-v])).map((r) => r[0]); } catch { break; }
      if (Math.max(...step.map(Math.abs)) < 1e-8) break;
      let a = 1, moved = false;
      for (let bt = 0; bt < 12; bt++) {
        const pTry = pCur.map((v, i) => v + a * step[i]);
        const fTry = negLogLik(pTry);
        if (fTry < fCur) { pCur = pTry; fCur = fTry; moved = true; break; }
        a *= 0.5;
      }
      if (!moved) break;
    }

    const logLik = -fCur;
    const sigma = Math.exp(pCur[P]);
    const betaStd = pCur.slice(0, P);
    const betaOrig = new Array(P);
    let b0Shift = 0;
    for (let j = 1; j < P; j++) { betaOrig[j] = betaStd[j] / xSds[j]; b0Shift += betaOrig[j] * xMeans[j]; }
    betaOrig[0] = betaStd[0] - b0Shift;

    let vcovOrig = Array.from({ length: P + 1 }, () => Array(P + 1).fill(0));
    try {
      const Hstd = numericHessian(negLogLik, pCur, 1e-4);
      for (let i = 0; i <= P; i++) Hstd[i][i] += 1e-9;
      const Vstd = invert(Hstd);
      const J = Array.from({ length: P + 1 }, () => Array(P + 1).fill(0));
      J[0][0] = 1;
      for (let j = 1; j < P; j++) { J[j][j] = 1 / xSds[j]; J[0][j] = -xMeans[j] / xSds[j]; }
      J[P][P] = sigma;
      const Jt = Array.from({ length: P + 1 }, (_, i) => J.map((r) => r[i]));
      vcovOrig = matMul(matMul(J, Vstd), Jt);
    } catch {}

    // Mean IMR and slope attenuation factor 1 - lambda(a)*(a + lambda(a))
    let sumImr = 0, sumAtten = 0;
    for (let i = 0; i < N; i++) {
      let xb = 0;
      for (let j = 0; j < P; j++) xb += Xorig[i][j] * betaOrig[j];
      if (Number.isFinite(lo) && !Number.isFinite(hi)) {
        const z = (xb - lo) / sigma;
        const lam = invMills(z);
        sumImr += lam;
        sumAtten += Math.max(0, Math.min(1, 1 - lam * (z + lam)));
      } else if (Number.isFinite(hi) && !Number.isFinite(lo)) {
        const z = (hi - xb) / sigma;
        const lam = invMills(z);
        sumImr += lam;
        sumAtten += Math.max(0, Math.min(1, 1 - lam * (z + lam)));
      } else {
        const a = (lo - xb) / sigma, b = (hi - xb) / sigma;
        const denom = Math.max(1e-12, normCdf(b) - normCdf(a));
        const dPhi = (normPdf(a) - normPdf(b)) / denom;
        const d2 = (a * normPdf(a) - b * normPdf(b)) / denom;
        sumImr += Math.abs(dPhi);
        sumAtten += Math.max(0, Math.min(1, 1 + d2 - dPhi * dPhi));
      }
    }
    const meanImr = sumImr / N;
    const attenuationFactor = sumAtten / N;
    const namesOut = ["截距项 (_cons)", ...rhs];
    const crit = 1.959963984540054;
    const terms = namesOut.map((nm, j) => {
      const b = betaOrig[j], se = Math.sqrt(Math.max(0, vcovOrig[j][j])), z = se > 1e-15 ? b / se : 0, p = normalTail(z);
      return {
        name: nm, coef: b, se, z, t: z, p, stars: starsOf(p), lo: b - crit * se, hi: b + crit * se,
        ...(j > 0 ? { conditionalME: b * attenuationFactor } : {}),
      };
    });
    const olsOrig = fitLinearCore(Y, rhs.map((_, j) => Xorig.map((r) => r[j + 1])), rhs, { seType: "hc1", protectedCount: 0 });
    return {
      model: "truncreg",
      y: yCol, x: rhs[0], controls: rhs.slice(1),
      n: N, droppedOutsideBounds: rawMat.length - N,
      lower: Number.isFinite(lo) ? lo : null, upper: Number.isFinite(hi) ? hi : null,
      sigma, sigmaSe: Math.sqrt(Math.max(0, vcovOrig[P][P])),
      logLik, aic: 2 * (P + 1) - 2 * logLik, bic: (P + 1) * Math.log(N) - 2 * logLik,
      meanImr, attenuationFactor,
      olsComparison: { xCoefOlsTruncated: olsOrig.terms[1].coef, xCoefTruncreg: betaOrig[1], biasPct: Math.abs(betaOrig[1]) > 1e-12 ? Number((((olsOrig.terms[1].coef - betaOrig[1]) / betaOrig[1]) * 100).toFixed(2)) : null },
      terms, xTerm: terms[1],
    };
  }

  // Chap 9: Exact Multinomial Logit MLE (Stata mlogit + RRR + AME + Sign-Reversal Flag)
  function multinomialLogit(dsOrRows, {
    y,
    x = [],
    controls = [],
    baseCategory = null,
    baseOutcome = null,
  } = {}) {
    if (baseCategory == null && baseOutcome != null) baseCategory = baseOutcome;
    const ds = asDataset(dsOrRows);
    const yCol = String(y || "").trim();
    const xRaw = Array.isArray(x) ? x : (x ? [x] : []);
    const ctrlRaw = Array.isArray(controls) ? controls : [];
    const rhs = [...new Set([...xRaw, ...ctrlRaw].map((s) => String(s || "").trim()).filter(Boolean))];
    if (!yCol || !rhs.length) fail("multinomialLogit 需要分类因变量 y 与至少 1 个解释变量 x。");
    if ([yCol, ...rhs].some((c) => !ds.columns.includes(c))) fail("multinomialLogit 引用的字段不存在。");

    const rowsClean = [];
    for (const r of ds.rows) {
      const yv = String(r[yCol] ?? "").trim();
      const xv = rhs.map((c) => asNumber(r[c]));
      if (missing(yv) || xv.some((v) => !Number.isFinite(v))) continue;
      rowsClean.push({ y: yv, x: [1, ...xv] });
    }
    const N = rowsClean.length, K = rhs.length, P = K + 1;
    const catSet = [...new Set(rowsClean.map((r) => r.y))].sort(compareTimeKey);
    const J = catSet.length;
    if (J < 2 || J > 12) fail(`multinomialLogit 需要 2 至 12 个有效类别（当前 ${J} 个）。`);
    if (N < J * P + 5) fail("multinomialLogit 有效观测不足。");

    const baseCat = baseCategory != null && catSet.includes(String(baseCategory).trim()) ? String(baseCategory).trim() : catSet[0];
    const nonBase = catSet.filter((c) => c !== baseCat);
    const orderedCats = [baseCat, ...nonBase];
    const catIdx = new Map(orderedCats.map((c, idx) => [c, idx]));
    const Yidx = rowsClean.map((r) => catIdx.get(r.y));
    const Xorig = rowsClean.map((r) => r.x);

    // Standardize X columns 1..K
    const xMeans = [0], xSds = [1];
    for (let j = 1; j < P; j++) {
      const m = Xorig.reduce((s, r) => s + r[j], 0) / N;
      const sd = Math.sqrt(Xorig.reduce((s, r) => s + (r[j] - m) ** 2, 0) / Math.max(1, N - 1)) || 1;
      xMeans.push(m); xSds.push(sd);
    }
    const Xstd = Xorig.map((r) => r.map((v, j) => (j === 0 ? 1 : (v - xMeans[j]) / xSds[j])));

    // Null log-likelihood
    const counts = Array(J).fill(0);
    for (const yi of Yidx) counts[yi]++;
    let nullLogLik = 0;
    for (let c = 0; c < J; c++) if (counts[c] > 0) nullLogLik += counts[c] * Math.log(counts[c] / N);

    const M = (J - 1) * P;
    let theta = new Float64Array(M);
    const evalMlogit = (th, needHess = false) => {
      let ll = 0;
      const grad = new Float64Array(M);
      const hess = needHess ? Array.from({ length: M }, () => new Float64Array(M)) : null;
      const probsAll = Array(N);
      const eta = new Float64Array(J);
      const p = new Float64Array(J);
      for (let i = 0; i < N; i++) {
        const xi = Xstd[i];
        eta[0] = 0;
        let maxE = 0;
        for (let c = 1; c < J; c++) {
          let s = 0;
          const off = (c - 1) * P;
          for (let j = 0; j < P; j++) s += xi[j] * th[off + j];
          eta[c] = s;
          if (s > maxE) maxE = s;
        }
        let sumExp = 0;
        for (let c = 0; c < J; c++) { p[c] = Math.exp(eta[c] - maxE); sumExp += p[c]; }
        for (let c = 0; c < J; c++) p[c] /= sumExp;
        probsAll[i] = Array.from(p);
        ll += Math.log(Math.max(1e-300, p[Yidx[i]]));
        for (let c = 1; c < J; c++) {
          const diff = (Yidx[i] === c ? 1 : 0) - p[c];
          const offC = (c - 1) * P;
          for (let j = 0; j < P; j++) grad[offC + j] += diff * xi[j];
          if (hess) {
            for (let d = c; d < J; d++) {
              const w = p[c] * ((c === d ? 1 : 0) - p[d]);
              const offD = (d - 1) * P;
              for (let a = 0; a < P; a++) {
                const wxa = w * xi[a];
                for (let b = 0; b < P; b++) hess[offC + a][offD + b] += wxa * xi[b];
              }
            }
          }
        }
      }
      if (hess) {
        for (let a = 0; a < M; a++) {
          hess[a][a] += 1e-8;
          for (let b = 0; b < a; b++) hess[a][b] = hess[b][a];
        }
      }
      return { ll, grad: Array.from(grad), info: hess ? hess.map((r) => Array.from(r)) : null, probsAll };
    };

    let cur = evalMlogit(theta, true);
    let converged = false, iterations = 0;
    for (let it = 0; it < 40; it++) {
      iterations = it + 1;
      let step;
      try { step = matMul(invert(cur.info), cur.grad.map((v) => [v])).map((r) => r[0]); }
      catch { break; }
      const maxStep = Math.max(...step.map(Math.abs));
      let a = 1, moved = false;
      for (let bt = 0; bt < 16; bt++) {
        const cand = theta.map((v, i) => v + a * step[i]);
        const ev = evalMlogit(cand, false);
        if (ev.ll >= cur.ll - 1e-10) {
          theta = Float64Array.from(cand);
          cur = evalMlogit(theta, true);
          moved = true;
          break;
        }
        a *= 0.5;
      }
      if (!moved || maxStep < 1e-8) { converged = true; break; }
    }

    const Vstd = invert(cur.info);
    // Transform standardized coefficients & VCOV back to original X scale per category
    const Tmat = Array.from({ length: M }, () => Array(M).fill(0));
    const betaByCat = [Array(P).fill(0)]; // base category = 0
    for (let c = 1; c < J; c++) {
      const off = (c - 1) * P;
      const bOrig = new Array(P);
      let b0Shift = 0;
      Tmat[off][off] = 1;
      for (let j = 1; j < P; j++) {
        bOrig[j] = theta[off + j] / xSds[j];
        b0Shift += bOrig[j] * xMeans[j];
        Tmat[off + j][off + j] = 1 / xSds[j];
        Tmat[off][off + j] = -xMeans[j] / xSds[j];
      }
      bOrig[0] = theta[off] - b0Shift;
      betaByCat.push(bOrig);
    }
    const Tt = Array.from({ length: M }, (_, i) => Tmat.map((r) => r[i]));
    const Vorig = matMul(matMul(Tmat, Vstd), Tt);

    // Exact Average Marginal Effects dP_j/dx_k = mean_i [ P_ij * (beta_{jk} - sum_m P_im * beta_{mk}) ]
    const ameByCat = Array.from({ length: J }, () => Array(P).fill(0));
    let correctPred = 0;
    for (let i = 0; i < N; i++) {
      const pi = cur.probsAll[i];
      let bestC = 0;
      for (let c = 1; c < J; c++) if (pi[c] > pi[bestC]) bestC = c;
      if (bestC === Yidx[i]) correctPred++;
      for (let k = 1; k < P; k++) {
        let betaBar = 0;
        for (let m = 0; m < J; m++) betaBar += pi[m] * betaByCat[m][k];
        for (let c = 0; c < J; c++) ameByCat[c][k] += pi[c] * (betaByCat[c][k] - betaBar) / N;
      }
    }

    const namesOut = ["截距项 (_cons)", ...rhs];
    const crit = 1.959963984540054;
    const equations = {};
    const signReversals = [];
    const flatTerms = [];
    for (let c = 1; c < J; c++) {
      const catName = orderedCats[c];
      const off = (c - 1) * P;
      const eqTerms = namesOut.map((nm, j) => {
        const b = betaByCat[c][j];
        const se = Math.sqrt(Math.max(0, Vorig[off + j][off + j]));
        const z = se > 1e-15 ? b / se : 0;
        const p = normalTail(z);
        const rrr = j > 0 ? Math.exp(Math.max(-50, Math.min(50, b))) : null;
        const ame = j > 0 ? ameByCat[c][j] : null;
        const rev = j > 0 && Math.abs(b) > 1e-8 && Math.abs(ame) > 1e-8 && Math.sign(b) !== Math.sign(ame);
        if (rev) signReversals.push({ category: catName, variable: nm, coef: b, rrr, ame });
        return {
          name: nm, coef: b, se, z, t: z, p, stars: starsOf(p), lo: b - crit * se, hi: b + crit * se,
          ...(j > 0 ? { rrr, rrrLo: Math.exp(b - crit * se), rrrHi: Math.exp(b + crit * se), ame, signReversal: rev } : {}),
        };
      });
      equations[catName] = { category: catName, count: counts[c], terms: eqTerms };
      for (const tm of eqTerms) {
        if (tm.name !== "截距项 (_cons)") flatTerms.push({ ...tm, name: `${catName}:${tm.name}` });
      }
    }
    const baseAme = Object.fromEntries(rhs.map((nm, j) => [nm, ameByCat[0][j + 1]]));
    const lrChi2 = Math.max(0, 2 * (cur.ll - nullLogLik));
    const lrDf = (J - 1) * K;
    const lrP = chiSquareTail(lrChi2, lrDf);
    const pseudoR2 = Math.abs(nullLogLik) > 1e-12 ? Math.max(0, 1 - cur.ll / nullLogLik) : 0;
    return {
      model: "mlogit",
      y: yCol, x: rhs[0], controls: rhs.slice(1),
      n: N, baseCategory: baseCat, categories: orderedCats,
      categoryCounts: Object.fromEntries(orderedCats.map((c, i) => [c, counts[i]])),
      converged, iterations,
      logLik: cur.ll, nullLogLik, lrChi2, lrDf, lrP, pseudoR2,
      aic: 2 * M - 2 * cur.ll, bic: M * Math.log(N) - 2 * cur.ll,
      accuracy: Number((correctPred / N).toFixed(4)),
      baseCategoryAme: baseAme,
      equations,
      signReversals,
      hasSignReversal: signReversals.length > 0,
      terms: flatTerms,
      xTerm: flatTerms[0] || null,
    };
  }

  // Chap 11: Principal Component Analysis (Standardized Correlation R, Bartlett Sphericity, KMO via R^-1, Kaiser >1 & >=80%, Composite Index)
  function pcaAnalysis(dsOrRows, {
    columns = [],
    vars = [],
    standardize = true,
    minEigen = 1,
    cumVarTarget = 0.80,
    nComponents = null,
    includeScores = true,
  } = {}) {
    const ds = asDataset(dsOrRows);
    const colList = (Array.isArray(columns) && columns.length ? columns : (Array.isArray(vars) && vars.length ? vars : ds.columns))
      .map((s) => String(s || "").trim()).filter((c) => c && ds.columns.includes(c));
    const p = colList.length;
    if (p < 2) fail("pcaAnalysis 需要至少 2 个数值变量。");
    const { mat } = extractCompleteRows(ds, colList, [], 0);
    const N = mat.length;
    if (N < p + 3) fail("pcaAnalysis 有效完整观测不足。");

    const means = Array(p).fill(0), sds = Array(p).fill(0);
    for (let j = 0; j < p; j++) {
      means[j] = mat.reduce((s, r) => s + r[j], 0) / N;
      sds[j] = Math.sqrt(mat.reduce((s, r) => s + (r[j] - means[j]) ** 2, 0) / (N - 1));
      if (!(sds[j] > 1e-12)) fail(`pcaAnalysis 变量「${colList[j]}」方差为零，无法标准化。`);
    }
    const Z = mat.map((r) => r.map((v, j) => (standardize !== false ? (v - means[j]) / sds[j] : v - means[j])));
    // Correlation matrix R (always used for Bartlett & KMO) and analysis matrix M (R if standardize, else Cov)
    const R = Array.from({ length: p }, () => Array(p).fill(0));
    const M = Array.from({ length: p }, () => Array(p).fill(0));
    for (let i = 0; i < N; i++) {
      for (let a = 0; a < p; a++) {
        const za = (mat[i][a] - means[a]) / sds[a];
        const ma = Z[i][a];
        for (let b = a; b < p; b++) {
          R[a][b] += za * ((mat[i][b] - means[b]) / sds[b]);
          M[a][b] += ma * Z[i][b];
        }
      }
    }
    for (let a = 0; a < p; a++) {
      for (let b = a; b < p; b++) {
        R[a][b] /= (N - 1); R[b][a] = R[a][b];
        M[a][b] /= (N - 1); M[b][a] = M[a][b];
      }
      R[a][a] = 1;
    }

    // Exact eigendecomposition via Jacobi (convert Float64Array -> Array before mapping to objects!)
    const eigR = jacobiEigenSymmetric(R);
    const eigM = standardize !== false ? eigR : jacobiEigenSymmetric(M);
    const order = Array.from(eigM.values, (v, i) => ({ v: Math.max(0, v), i })).sort((a, b) => b.v - a.v);
    const eigenvalues = order.map((o) => o.v);
    const totalVar = eigenvalues.reduce((s, v) => s + v, 0) || 1;
    let cum = 0;
    const components = eigenvalues.map((lam, k) => {
      const share = lam / totalVar;
      cum += share;
      return { component: `PC${k + 1}`, eigenvalue: lam, varianceSharePct: Number((share * 100).toFixed(3)), cumulativeSharePct: Number((cum * 100).toFixed(3)) };
    });

    // Bartlett's Test of Sphericity: chi2 = -(N - 1 - (2p+5)/6) * ln|R|
    const logDetR = eigR.values.reduce((s, lam) => s + Math.log(Math.max(1e-12, lam)), 0);
    const bartlettDf = (p * (p - 1)) / 2;
    const bartlettChi2 = Math.max(0, -(N - 1 - (2 * p + 5) / 6) * logDetR);
    const bartlettP = chiSquareTail(bartlettChi2, bartlettDf);

    // Exact Kaiser-Meyer-Olkin (KMO) via inverse correlation matrix R^{-1}
    let kmo = null;
    const msaByVar = {};
    try {
      const Rreg = R.map((row, i) => row.map((v, j) => (i === j ? v + 1e-10 : v)));
      const Rinv = invert(Rreg);
      let sumR2 = 0, sumQ2 = 0;
      for (let i = 0; i < p; i++) {
        let r2i = 0, q2i = 0;
        for (let j = 0; j < p; j++) {
          if (i === j) continue;
          const rij2 = R[i][j] * R[i][j];
          const qij = -Rinv[i][j] / Math.sqrt(Math.max(1e-18, Rinv[i][i] * Rinv[j][j]));
          const qij2 = qij * qij;
          r2i += rij2; q2i += qij2;
          sumR2 += rij2; sumQ2 += qij2;
        }
        msaByVar[colList[i]] = (r2i + q2i) > 1e-18 ? Number((r2i / (r2i + q2i)).toFixed(4)) : 0;
      }
      kmo = (sumR2 + sumQ2) > 1e-18 ? Number((sumR2 / (sumR2 + sumQ2)).toFixed(4)) : 0;
    } catch {}
    const kmoGrade = kmo == null ? "无法计算" : kmo >= 0.9 ? "极适合 (Marvelous)" : kmo >= 0.8 ? "适合 (Meritorious)" : kmo >= 0.7 ? "尚可 (Middling)" : kmo >= 0.6 ? "勉强 (Mediocre)" : kmo >= 0.5 ? "偏弱 (Miserable)" : "不适合 (Unacceptable < 0.50)";

    // Retention rules: Kaiser (> minEigen) vs Cumulative >= cumVarTarget
    const kaiserCount = Math.max(1, eigenvalues.filter((v) => v > minEigen).length);
    const targetPct = (Number(cumVarTarget) || 0.8) * 100;
    const idx80 = components.findIndex((c) => c.cumulativeSharePct >= targetPct - 1e-6);
    const target80Count = idx80 >= 0 ? idx80 + 1 : p;
    const retainedCount = nComponents != null && Number(nComponents) >= 1
      ? Math.min(p, Math.trunc(Number(nComponents)))
      : kaiserCount;

    // Eigenvectors (columns) & Factor Loadings (V_jk * sqrt(lambda_k)), deterministic sign flip (largest abs loading > 0)
    const eigenvectors = Array.from({ length: p }, () => Array(p).fill(0));
    const loadings = Array.from({ length: p }, () => Array(p).fill(0));
    for (let k = 0; k < p; k++) {
      const origCol = order[k].i;
      let maxAbs = -1, maxSign = 1;
      for (let j = 0; j < p; j++) {
        const v = eigM.vectors[j][origCol];
        if (Math.abs(v) > maxAbs) { maxAbs = Math.abs(v); maxSign = v >= 0 ? 1 : -1; }
      }
      const sLam = Math.sqrt(Math.max(0, eigenvalues[k]));
      for (let j = 0; j < p; j++) {
        const v = eigM.vectors[j][origCol] * maxSign;
        eigenvectors[j][k] = v;
        loadings[j][k] = v * sLam;
      }
    }

    // Variance-contribution-weighted Composite Index across retainedCount PCs
    const retainedSumLam = eigenvalues.slice(0, retainedCount).reduce((s, v) => s + v, 0) || 1;
    const compositeWeights = eigenvalues.slice(0, retainedCount).map((lam, k) => ({
      component: `PC${k + 1}`,
      eigenvalue: lam,
      weightPct: Number(((lam / retainedSumLam) * 100).toFixed(3)),
    }));
    const rawComposite = new Array(N);
    const scores = includeScores ? new Array(N) : null;
    for (let i = 0; i < N; i++) {
      let compVal = 0;
      const scRow = includeScores ? {} : null;
      for (let k = 0; k < retainedCount; k++) {
        let fk = 0;
        for (let j = 0; j < p; j++) fk += Z[i][j] * eigenvectors[j][k];
        compVal += (eigenvalues[k] / retainedSumLam) * fk;
        if (scRow) scRow[`PC${k + 1}`] = fk;
      }
      rawComposite[i] = compVal;
      if (scRow) { scRow.compositeIndex = compVal; scores[i] = scRow; }
    }
    const compStats = momentStats(rawComposite);
    return {
      model: "pca",
      n: N, p, variables: colList, standardize: standardize !== false,
      kmo, kmoGrade, msaByVar,
      bartlettChi2, bartlettDf, bartlettP, bartlettReject5Pct: bartlettP < 0.05,
      suitableForPca: (kmo == null || kmo >= 0.5) && bartlettP < 0.05,
      components,
      eigenvalues,
      cumulativeVariance: components.map((c) => Number((c.cumulativeSharePct / 100).toFixed(4))),
      kaiserCount, target80Count, count80Pct: target80Count, retainedCount,
      compositeWeights,
      loadings: Object.fromEntries(colList.map((nm, j) => [nm, Object.fromEntries(Array.from({ length: retainedCount }, (_, k) => [`PC${k + 1}`, Number(loadings[j][k].toFixed(4))]))])),
      eigenvectors: Object.fromEntries(colList.map((nm, j) => [nm, Object.fromEntries(Array.from({ length: retainedCount }, (_, k) => [`PC${k + 1}`, Number(eigenvectors[j][k].toFixed(4))]))])),
      compositeIndexSummary: { mean: compStats.mean, sd: compStats.sd, min: Math.min(...rawComposite), max: Math.max(...rawComposite) },
      ...(includeScores ? { scores, scoreRows: scores } : {}),
    };
  }

  // Chap 11: Unified MLE Wald / Likelihood Ratio (LR) / Lagrange Multiplier (LM) Triple Test
  function mleTripleTest(opts = {}) {
    const {
      dataset = null, rows = null, y = "", x = [], controls = [], restrictVars = [], model = "ols",
      // Direct mathematical inputs (no dataset required)
      thetaHat = null, vcov = null, R = null, r = null,
      logLikUnrestricted = null, logLikRestricted = null,
      scoreRestricted = null, infoRestricted = null, df = null,
      // Optional nonlinear reparameterization showcase: test g(theta)=theta - c = 0 vs h(theta)=theta^k - c^k = 0
      reparamDemo = null,
    } = opts || {};

    let wald = null, lr = null, lm = null, q = Number(df) || 0;

    // Mode A: Dataset + Model (exact Linear Normal MLE or Logit/Probit MLE Wald/LR/LM)
    if ((dataset || rows) && y && (Array.isArray(restrictVars) && restrictVars.length)) {
      const ds = asDataset(dataset || rows);
      const yCol = String(y).trim();
      const xList = (Array.isArray(x) ? x : (x ? [x] : [])).map((s) => String(s || "").trim()).filter(Boolean);
      const cList = (Array.isArray(controls) ? controls : []).map((s) => String(s || "").trim()).filter(Boolean);
      const rVars = restrictVars.map((s) => String(s || "").trim()).filter(Boolean);
      const rhsAll = [...new Set([...xList, ...cList, ...rVars])];
      const rhsRestr = rhsAll.filter((c) => !rVars.includes(c));
      const { mat } = extractCompleteRows(ds, [yCol, ...rhsAll], [], 0);
      const N = mat.length;
      const Y = mat.map((row) => row[0]);
      const Xall = rhsAll.map((_, j) => mat.map((row) => row[j + 1]));
      q = rVars.length;
      const mdl = String(model || "ols").toLowerCase();

      if (mdl === "ols") {
        // Exact Gaussian MLE: sigma2_ML = SSE / N, ll = -(N/2)*(1 + ln(2*pi*sigma2_ML))
        const fitU = fitLinearCore(Y, Xall, rhsAll, { seType: "classical", protectedCount: 0, returnVcov: true });
        const sseU = fitU.sse;
        const sseR = rhsRestr.length
          ? fitLinearCore(Y, rhsRestr.map((c) => Xall[rhsAll.indexOf(c)]), rhsRestr, { seType: "classical", protectedCount: 0 }).sse
          : (() => { const ym = Y.reduce((s, v) => s + v, 0) / N; return Y.reduce((s, v) => s + (v - ym) ** 2, 0); })();
        const llU = -0.5 * N * (1 + Math.log(2 * Math.PI * Math.max(1e-18, sseU / N)));
        const llR = -0.5 * N * (1 + Math.log(2 * Math.PI * Math.max(1e-18, sseR / N)));
        // Exact MLE Wald = N * (SSE_R - SSE_U) / SSE_U; LR = N * ln(SSE_R / SSE_U); LM = N * (SSE_R - SSE_U) / SSE_R
        const wStat = Math.max(0, N * (sseR - sseU) / Math.max(1e-18, sseU));
        const lrStat = Math.max(0, 2 * (llU - llR));
        const lmStat = Math.max(0, N * (sseR - sseU) / Math.max(1e-18, sseR));
        wald = { stat: wStat, df: q, p: chiSquareTail(wStat, q), stars: starsOf(chiSquareTail(wStat, q)) };
        lr = { stat: lrStat, df: q, p: chiSquareTail(lrStat, q), stars: starsOf(chiSquareTail(lrStat, q)), logLikU: llU, logLikR: llR };
        lm = { stat: lmStat, df: q, p: chiSquareTail(lmStat, q), stars: starsOf(chiSquareTail(lmStat, q)) };
      } else {
        // Binary Logit/Probit MLE Wald + LR + exact restricted-score LM
        const fitU = fitGLM({ columns: [yCol, ...rhsAll], rows: ds.rows }, { y: yCol, x: rhsAll, model: mdl, seType: "classical" });
        const llU = fitU.logLik;
        let llR = fitU.nullLogLik, betaRFull = Array(rhsAll.length + 1).fill(0);
        if (rhsRestr.length) {
          const fitR = fitGLM({ columns: [yCol, ...rhsRestr], rows: ds.rows }, { y: yCol, x: rhsRestr, model: mdl, seType: "classical" });
          llR = fitR.logLik;
          const bMap = new Map(fitR.terms.map((tm) => [tm.name, tm.coef]));
          betaRFull[0] = fitR.terms[0].coef;
          rhsAll.forEach((c, idx) => { betaRFull[idx + 1] = bMap.get(c) ?? 0; });
        } else {
          const pBar = Math.min(1 - 1e-6, Math.max(1e-6, Y.reduce((s, v) => s + v, 0) / N));
          betaRFull[0] = mdl === "logit" ? Math.log(pBar / (1 - pBar)) : (pBar - 0.5) * 2.5;
        }
        const lrStat = Math.max(0, 2 * (llU - llR));
        lr = { stat: lrStat, df: q, p: chiSquareTail(lrStat, q), stars: starsOf(chiSquareTail(lrStat, q)), logLikU: llU, logLikR: llR };
        // Compute exact score & Fisher info at restricted MLE betaRFull
        const P = rhsAll.length + 1;
        const Svec = Array(P).fill(0);
        const Imat = Array.from({ length: P }, () => Array(P).fill(0));
        for (let i = 0; i < N; i++) {
          const xi = [1, ...rhsAll.map((_, j) => Xall[j][i])];
          let eta = 0;
          for (let j = 0; j < P; j++) eta += xi[j] * betaRFull[j];
          let mu, wInfo, scMult;
          if (mdl === "logit") {
            mu = 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, eta))));
            wInfo = Math.max(1e-12, mu * (1 - mu));
            scMult = Y[i] - mu;
          } else {
            mu = Math.min(1 - 1e-12, Math.max(1e-12, normCdf(eta)));
            const f = normPdf(eta);
            wInfo = (f * f) / (mu * (1 - mu));
            scMult = ((Y[i] - mu) * f) / (mu * (1 - mu));
          }
          for (let a = 0; a < P; a++) {
            Svec[a] += scMult * xi[a];
            for (let b = a; b < P; b++) Imat[a][b] += wInfo * xi[a] * xi[b];
          }
        }
        for (let a = 0; a < P; a++) { Imat[a][a] += 1e-10; for (let b = 0; b < a; b++) Imat[a][b] = Imat[b][a]; }
        try {
          const invI = invert(Imat);
          let lmStat = 0;
          for (let a = 0; a < P; a++) for (let b = 0; b < P; b++) lmStat += Svec[a] * invI[a][b] * Svec[b];
          lmStat = Math.max(0, lmStat);
          lm = { stat: lmStat, df: q, p: chiSquareTail(lmStat, q), stars: starsOf(chiSquareTail(lmStat, q)) };
        } catch {}
        // Wald from unrestricted terms (exact diagonal / sub-block)
        const rIdxs = rVars.map((rv) => fitU.terms.findIndex((tm) => tm.name === rv)).filter((idx) => idx >= 0);
        if (rIdxs.length === 1) {
          const tm = fitU.terms[rIdxs[0]];
          const wStat = tm.z * tm.z;
          wald = { stat: wStat, df: 1, p: chiSquareTail(wStat, 1), stars: starsOf(chiSquareTail(wStat, 1)) };
        } else if (fitU.waldChi2 != null && rIdxs.length === rhsAll.length) {
          wald = { stat: fitU.waldChi2, df: q, p: fitU.waldP, stars: starsOf(fitU.waldP) };
        }
      }
    } else {
      // Mode B: Direct matrix/scalar Wald, LR, LM inputs
      if (Array.isArray(thetaHat) && Array.isArray(vcov)) {
        const pLen = thetaHat.length;
        const Rmat = Array.isArray(R) ? R : Array.from({ length: pLen }, (_, i) => Array.from({ length: pLen }, (_, j) => (i === j ? 1 : 0)));
        const rVec = Array.isArray(r) ? r : Array(Rmat.length).fill(0);
        q = Rmat.length;
        const diff = Rmat.map((row, i) => dot(row, thetaHat) - rVec[i]);
        const Rt = Array.from({ length: pLen }, (_, i) => Rmat.map((row) => row[i]));
        const RV = matMul(matMul(Rmat, vcov), Rt);
        const invRV = invert(RV);
        let wStat = 0;
        for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) wStat += diff[a] * invRV[a][b] * diff[b];
        wStat = Math.max(0, wStat);
        wald = { stat: wStat, df: q, p: chiSquareTail(wStat, q), stars: starsOf(chiSquareTail(wStat, q)) };
      }
      if (logLikUnrestricted != null && logLikRestricted != null) {
        const lrDf = q || 1;
        const lrStat = Math.max(0, 2 * (Number(logLikUnrestricted) - Number(logLikRestricted)));
        lr = { stat: lrStat, df: lrDf, p: chiSquareTail(lrStat, lrDf), stars: starsOf(chiSquareTail(lrStat, lrDf)) };
      }
      if (Array.isArray(scoreRestricted) && Array.isArray(infoRestricted)) {
        const lmDf = q || scoreRestricted.length;
        const invI = invert(infoRestricted);
        let lmStat = 0;
        for (let a = 0; a < scoreRestricted.length; a++) for (let b = 0; b < scoreRestricted.length; b++) lmStat += scoreRestricted[a] * invI[a][b] * scoreRestricted[b];
        lmStat = Math.max(0, lmStat);
        lm = { stat: lmStat, df: lmDf, p: chiSquareTail(lmStat, lmDf), stars: starsOf(chiSquareTail(lmStat, lmDf)) };
      }
    }

    // Optional nonlinear reparameterization showcase (e.g. H0: theta = c vs H0: theta^k = c^k -> Wald changes, LR invariant!)
    let reparameterizationCheck = null;
    if (reparamDemo && Number.isFinite(Number(reparamDemo.theta)) && Number.isFinite(Number(reparamDemo.se))) {
      const th = Number(reparamDemo.theta), se = Number(reparamDemo.se), c = Number(reparamDemo.nullVal ?? 1), pow = Number(reparamDemo.power ?? 2);
      const wLinear = ((th - c) / se) ** 2;
      const gVal = Math.pow(th, pow) - Math.pow(c, pow);
      const gDeriv = pow * Math.pow(th, pow - 1);
      const wNonlinear = Math.abs(gDeriv) > 1e-12 ? (gVal / (Math.abs(gDeriv) * se)) ** 2 : 0;
      reparameterizationCheck = {
        nullHypothesis: `theta = ${c} vs theta^${pow} = ${Math.pow(c, pow)}`,
        waldLinear: wLinear, pLinear: chiSquareTail(wLinear, 1),
        waldNonlinear: wNonlinear, pNonlinear: chiSquareTail(wNonlinear, 1),
        waldRatio: wLinear > 1e-12 ? Number((wNonlinear / wLinear).toFixed(4)) : null,
        note: "Wald 检验对等价非线性重参数化不具备不变性（Delta Method 曲率畸变），而似然比检验 LR 在单调重参数化下严格不变！",
      };
    }

    const orderingHolds = wald && lr && lm ? (wald.stat + 1e-8 >= lr.stat && lr.stat + 1e-8 >= lm.stat) : null;
    return {
      model: "mle_triple",
      df: q || wald?.df || lr?.df || lm?.df || 1,
      ...(wald ? { wald } : {}),
      ...(lr ? { lr } : {}),
      ...(lm ? { lm } : {}),
      ...(orderingHolds != null ? { orderingHolds, finiteSampleOrderingWGeLrGeLm: orderingHolds } : {}),
      ...(reparameterizationCheck ? { reparameterizationCheck } : {}),
    };
  }

  // Kupiec (1995) Proportion-of-Failures (POF) VaR Backtest helper
  function kupiecBacktest(returns, varThresholds, alpha = 0.05) {
    const T = Math.min(returns.length, varThresholds.length);
    let breaches = 0, curStreak = 0, maxStreak = 0;
    for (let t = 0; t < T; t++) {
      // Loss convention: breach when return < -VaR (where varThreshold > 0 is loss magnitude)
      if (returns[t] < -varThresholds[t]) {
        breaches++; curStreak++;
        if (curStreak > maxStreak) maxStreak = curStreak;
      } else {
        curStreak = 0;
      }
    }
    const pHat = breaches / Math.max(1, T);
    let lr = 0;
    if (breaches === 0) {
      lr = -2 * T * Math.log(1 - alpha);
    } else if (breaches === T) {
      lr = -2 * T * Math.log(alpha);
    } else {
      const logL0 = (T - breaches) * Math.log(1 - alpha) + breaches * Math.log(alpha);
      const logL1 = (T - breaches) * Math.log(1 - pHat) + breaches * Math.log(pHat);
      lr = Math.max(0, -2 * (logL0 - logL1));
    }
    const p = chiSquareTail(lr, 1);
    return {
      confidencePct: Number(((1 - alpha) * 100).toFixed(1)),
      expectedRatePct: Number((alpha * 100).toFixed(2)),
      nObs: T, breaches,
      breachRatePct: Number((pHat * 100).toFixed(2)),
      maxConsecutiveBreaches: maxStreak,
      kupiecLr: lr, kupiecP: p, passAt5Pct: p >= 0.05,
    };
  }

  // Chap 11: 2-Step Engle (2002) DCC-GARCH(1,1) (MGARCH) + Dynamic Correlations + Portfolio GARCH-VaR vs Static-VaR Backtest
  function dccGarch(dsOrRows, {
    vars = [],
    timeCol = "",
    weights = null,
    periodsPerYear = 252,
  } = {}) {
    const ds = asDataset(dsOrRows);
    const vCols = (Array.isArray(vars) ? vars : []).map((s) => String(s || "").trim()).filter((c) => c && ds.columns.includes(c));
    const K = vCols.length;
    if (K < 2 || K > 6) fail("dccGarch 需要 2 至 6 个收益率序列字段 vars。");
    let rows = ds.rows;
    const tCol = timeCol && ds.columns.includes(timeCol) ? timeCol : "";
    if (tCol) rows = rows.slice().sort((a, b) => compareTimeKey(a[tCol], b[tCol]));
    const mat = [];
    for (const r of rows) {
      const vals = vCols.map((c) => asNumber(r[c]));
      if (vals.every(Number.isFinite)) mat.push(vals);
    }
    const T = mat.length;
    if (T < 50) fail(`dccGarch 需要至少 50 期完整共同观测（当前 T=${T}）。`);

    // Step 1: Univariate GARCH(1,1) per series -> conditional sigma_t and standardized residuals z_t
    const univariate = [];
    const sigmas = []; // K x T
    const zMat = [];   // K x T
    const means = [];
    for (let j = 0; j < K; j++) {
      const sRows = mat.map((r, idx) => ({ __t: idx, [vCols[j]]: r[j] }));
      const g = garch11({ columns: ["__t", vCols[j]], rows: sRows }, { y: vCols[j], timeCol: "__t", meanModel: "constant", periodsPerYear });
      const mu = Number.isFinite(g.params?.mu) ? g.params.mu : (mat.reduce((s, r) => s + r[j], 0) / T);
      const om = g.params.omega, al = g.params.alpha, be = g.params.beta;
      const eps = mat.map((r) => r[j] - mu);
      const var0 = eps.reduce((s, v) => s + v * v, 0) / T;
      const sig = new Float64Array(T);
      const z = new Float64Array(T);
      let h = var0;
      for (let t = 0; t < T; t++) {
        if (t > 0) h = Math.max(1e-12, om + al * eps[t - 1] * eps[t - 1] + be * h);
        sig[t] = Math.sqrt(h);
        z[t] = eps[t] / sig[t];
      }
      means.push(mu);
      sigmas.push(sig);
      zMat.push(z);
      univariate.push({ variable: vCols[j], mu, omega: om, alpha: al, beta: be, persistence: g.persistence, unconditionalVolPct: g.unconditionalVolPct });
    }

    // Unconditional correlation Qbar = (1/T) sum z_t z_t'
    const Qbar = Array.from({ length: K }, () => Array(K).fill(0));
    for (let t = 0; t < T; t++) {
      for (let a = 0; a < K; a++) for (let b = a; b < K; b++) Qbar[a][b] += zMat[a][t] * zMat[b][t];
    }
    for (let a = 0; a < K; a++) for (let b = a; b < K; b++) { Qbar[a][b] /= T; Qbar[b][a] = Qbar[a][b]; }
    const uncondCorr = Array.from({ length: K }, (_, a) => Array.from({ length: K }, (_, b) => Qbar[a][b] / Math.sqrt(Math.max(1e-18, Qbar[a][a] * Qbar[b][b]))));

    // Step 2: DCC(1,1) QML for (a, b) with a >= 0, b >= 0, a + b < 0.998
    const sigmoid = (x) => (x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x)));
    const unpackDcc = ([u1, u2]) => {
      const pers = 0.995 * sigmoid(u1);
      const share = sigmoid(u2);
      return { a: pers * share, b: pers * (1 - share) };
    };
    const evalDcc = (a, b, collect = false) => {
      if (!(a >= 0 && b >= 0 && a + b < 0.998)) return { nll: 1e18 };
      const c0 = 1 - a - b;
      let Q = Qbar.map((r) => r.slice());
      let nll = 0;
      const Rseries = collect ? [] : null;
      for (let t = 0; t < T; t++) {
        if (t > 0) {
          const Qn = Array.from({ length: K }, () => Array(K).fill(0));
          for (let i = 0; i < K; i++) {
            for (let j = i; j < K; j++) {
              const val = c0 * Qbar[i][j] + a * zMat[i][t - 1] * zMat[j][t - 1] + b * Q[i][j];
              Qn[i][j] = val; Qn[j][i] = val;
            }
          }
          Q = Qn;
        }
        const R = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => {
          const v = Q[i][j] / Math.sqrt(Math.max(1e-18, Q[i][i] * Q[j][j]));
          return i === j ? 1 : Math.max(-0.999, Math.min(0.999, v));
        }));
        let chol;
        try { chol = choleskyLower(R); } catch { return { nll: 1e18 }; }
        let logDet = 0;
        for (let i = 0; i < K; i++) logDet += 2 * Math.log(Math.max(1e-12, chol[i][i]));
        // Solve L * y = z_t -> z' R^-1 z = ||y||^2
        const y = new Float64Array(K);
        let quad = 0;
        for (let i = 0; i < K; i++) {
          let s = zMat[i][t];
          for (let j = 0; j < i; j++) s -= chol[i][j] * y[j];
          y[i] = s / chol[i][i];
          quad += y[i] * y[i];
        }
        nll += 0.5 * (logDet + quad);
        if (Rseries) Rseries.push(R);
      }
      return { nll, Rseries };
    };

    const starts = [[1.2, -2.5], [0.5, -2.0], [2.2, -3.0], [-0.5, -1.5]];
    let bestDcc = { x: starts[0], f: 1e18 };
    for (const st of starts) {
      const res = nelderMeadMin((u) => { const { a, b } = unpackDcc(u); return evalDcc(a, b, false).nll; }, st, 350, 1e-8);
      if (res.f < bestDcc.f) bestDcc = res;
    }
    const { a: dccA, b: dccB } = unpackDcc(bestDcc.x);
    const fullDcc = evalDcc(dccA, dccB, true);
    const Rseries = fullDcc.Rseries;

    // Pairwise dynamic correlation summaries
    const dynamicCorrelations = [];
    for (let i = 0; i < K; i++) {
      for (let j = i + 1; j < K; j++) {
        const path = Rseries.map((Rt) => Rt[i][j]);
        const meanR = path.reduce((s, v) => s + v, 0) / T;
        dynamicCorrelations.push({
          pair: `${vCols[i]}-${vCols[j]}`,
          unconditional: Number(uncondCorr[i][j].toFixed(4)),
          mean: Number(meanR.toFixed(4)),
          min: Number(Math.min(...path).toFixed(4)),
          max: Number(Math.max(...path).toFixed(4)),
          latest: Number(path[T - 1].toFixed(4)),
        });
      }
    }

    // Portfolio conditional vol & GARCH-VaR vs Static-VaR Kupiec POF Backtest
    const wRaw = Array.isArray(weights) && weights.length === K ? weights.map(Number) : Array(K).fill(1 / K);
    const wSum = wRaw.reduce((s, v) => s + v, 0) || 1;
    const w = wRaw.map((v) => v / wSum);
    const portRet = mat.map((r) => w.reduce((s, wi, j) => s + wi * r[j], 0));
    const portMu = w.reduce((s, wi, j) => s + wi * means[j], 0);
    const portStaticSd = Math.sqrt(portRet.reduce((s, v) => s + (v - portMu) ** 2, 0) / (T - 1));
    const portSigmaDyn = new Float64Array(T);
    for (let t = 0; t < T; t++) {
      let pv = 0;
      const Rt = Rseries[t];
      for (let i = 0; i < K; i++) {
        for (let j = 0; j < K; j++) pv += w[i] * w[j] * sigmas[i][t] * sigmas[j][t] * Rt[i][j];
      }
      portSigmaDyn[t] = Math.sqrt(Math.max(1e-16, pv));
    }
    const z95 = 1.6448536269514722, z99 = 2.3263478740408408;
    const dynVar95 = Array.from(portSigmaDyn, (s) => Math.max(0, -(portMu - z95 * s)));
    const dynVar99 = Array.from(portSigmaDyn, (s) => Math.max(0, -(portMu - z99 * s)));
    const statVar95 = Array(T).fill(Math.max(0, -(portMu - z95 * portStaticSd)));
    const statVar99 = Array(T).fill(Math.max(0, -(portMu - z99 * portStaticSd)));

    const varBtDcc95 = kupiecBacktest(portRet, dynVar95, 0.05);
    const allPairMeans = dynamicCorrelations.map((d) => d.mean);
    const allPairMaxes = dynamicCorrelations.map((d) => d.max);
    return {
      model: "dcc_garch",
      vars: vCols, n: T, nObs: T, weights: w,
      univariate,
      dccA, dccB, isStationary: (dccA + dccB) < 1,
      dccParams: { a: dccA, b: dccB, persistence: dccA + dccB, logLik: -fullDcc.nll },
      unconditionalCorr: uncondCorr,
      latestCorr: Rseries[T - 1],
      meanDynamicCorr: allPairMeans.length ? Number((allPairMeans.reduce((s, v) => s + v, 0) / allPairMeans.length).toFixed(4)) : null,
      maxDynamicCorr: allPairMaxes.length ? Number(Math.max(...allPairMaxes).toFixed(4)) : null,
      dynamicCorrelations,
      portfolioVol: {
        staticDailySd: portStaticSd,
        latestDccDailySd: portSigmaDyn[T - 1],
        latestVar95: dynVar95[T - 1],
        latestVar99: dynVar99[T - 1],
      },
      var95BreachRate: Number((varBtDcc95.breachRatePct / 100).toFixed(4)),
      kupiecP: varBtDcc95.kupiecP,
      varBacktest: {
        dcc95: varBtDcc95,
        static95: kupiecBacktest(portRet, statVar95, 0.05),
        dcc99: kupiecBacktest(portRet, dynVar99, 0.01),
        static99: kupiecBacktest(portRet, statVar99, 0.01),
        breachRate: Number((varBtDcc95.breachRatePct / 100).toFixed(4)),
        kupiecP: varBtDcc95.kupiecP,
      },
    };
  }

  // Chap 12–13: Univariate ACF, Exact Durbin-Levinson PACF, 95% Bartlett Bands & Ljung-Box Q (NO x required!)
  function acfPacf(seriesOrDs, {
    y = "",
    timeCol = "",
    maxLag = null,
  } = {}) {
    const series = extractNumericSeries(seriesOrDs, { y, timeCol });
    const T = series.length;
    if (T < 10) fail(`acfPacf 需要至少 10 期观测（当前 T=${T}）。`);
    const K = Math.max(1, Math.min(Math.floor(T / 3), Math.trunc(Number(maxLag) || Math.min(20, Math.floor(T / 4)))));
    const mean = series.reduce((s, v) => s + v, 0) / T;
    const c0 = series.reduce((s, v) => s + (v - mean) ** 2, 0);
    if (!(c0 > 1e-18)) fail("acfPacf 输入序列方差为零。");

    const acf = [1];
    for (let k = 1; k <= K; k++) {
      let ck = 0;
      for (let t = k; t < T; t++) ck += (series[t] - mean) * (series[t - k] - mean);
      acf.push(ck / c0);
    }

    // Exact Durbin-Levinson recursion for PACF
    const pacf = [1];
    let phiPrev = [];
    let vErr = 1;
    for (let k = 1; k <= K; k++) {
      let num = acf[k];
      for (let j = 1; j < k; j++) num -= phiPrev[j - 1] * acf[k - j];
      const phikk = Math.max(-0.999, Math.min(0.999, num / Math.max(1e-12, vErr)));
      const phiCur = new Array(k);
      for (let j = 1; j < k; j++) phiCur[j - 1] = phiPrev[j - 1] - phikk * phiPrev[k - 1 - j];
      phiCur[k - 1] = phikk;
      vErr = Math.max(1e-12, vErr * (1 - phikk * phikk));
      phiPrev = phiCur;
      pacf.push(phikk);
    }

    const ci95Band = 1.959963984540054 / Math.sqrt(T);
    const lags = [];
    let qSum = 0;
    for (let k = 1; k <= K; k++) {
      qSum += (acf[k] * acf[k]) / (T - k);
      const lbQ = T * (T + 2) * qSum;
      const lbP = chiSquareTail(lbQ, k);
      lags.push({
        lag: k,
        acf: Number(acf[k].toFixed(5)),
        pacf: Number(pacf[k].toFixed(5)),
        acfSig5Pct: Math.abs(acf[k]) > ci95Band,
        pacfSig5Pct: Math.abs(pacf[k]) > ci95Band,
        ljungBoxQ: Number(lbQ.toFixed(4)),
        ljungBoxP: lbP,
      });
    }
    const sigAcfLags = lags.filter((l) => l.acfSig5Pct).map((l) => l.lag);
    const sigPacfLags = lags.filter((l) => l.pacfSig5Pct).map((l) => l.lag);
    const patternHint = !sigAcfLags.length && !sigPacfLags.length
      ? "白噪声特征（ACF 与 PACF 在各滞后阶均位于 95% 置信带内）"
      : (sigPacfLags.length <= 2 && sigAcfLags.length > sigPacfLags.length)
        ? `偏自相关 PACF 在第 ${sigPacfLags.at(-1)} 阶截尾、ACF 拖尾，倾向 AR(${sigPacfLags.at(-1)}) 结构`
        : (sigAcfLags.length <= 2 && sigPacfLags.length > sigAcfLags.length)
          ? `自相关 ACF 在第 ${sigAcfLags.at(-1)} 阶截尾、PACF 拖尾，倾向 MA(${sigAcfLags.at(-1)}) 结构`
          : "ACF 与 PACF 均呈拖尾特征，倾向 ARMA(p,q) 或存在非平稳/长记忆趋势";

    return {
      n: T, maxLag: K, mean, sd: Math.sqrt(c0 / (T - 1)),
      ci95Band: Number(ci95Band.toFixed(5)),
      rho1: lags[0]?.acf ?? null,
      acf: lags.map((l) => l.acf),
      pacf: lags.map((l) => l.pacf),
      lags,
      ljungBox: lags[Math.min(11, lags.length - 1)] || lags[lags.length - 1] || null,
      ljungBox6: lags[Math.min(5, lags.length - 1)] || null,
      ljungBox12: lags[Math.min(11, lags.length - 1)] || null,
      patternHint,
    };
  }

  // Chap 12–13: AR(p) / MA(q) / ARMA(p,q) / ARIMA(p,d,q) + Complex-Root Cycle + Invertibility + 2-Step Trend & Over-Diff + 80/20 OOS RMSE + Forecast Fan
  function arimaModel(seriesOrDs, {
    y = "",
    timeCol = "",
    p = "auto",
    d = 0,
    q = 0,
    order = null,
    maxP = 3,
    maxQ = 2,
    forecastHorizon = 8,
    oosFrac = 0.2,
  } = {}) {
    const rawSeries = extractNumericSeries(seriesOrDs, { y, timeCol });
    const Traw = rawSeries.length;
    if (Traw < 20) fail(`arimaModel 需要至少 20 期观测（当前 T=${Traw}）。`);

    // 2-Step Trend Diagnosis (Chap 13 Slide 7: Step 1 log? via corr(blockMean, blockSD); Step 2 detrend vs difference)
    let logRecommended = false, meanSdCorr = null;
    const allPos = rawSeries.every((v) => v > 0);
    if (allPos && Traw >= 24) {
      const nBlk = Math.min(8, Math.max(4, Math.floor(Traw / 6)));
      const bSize = Math.floor(Traw / nBlk);
      const bMeans = [], bSds = [];
      for (let b = 0; b < nBlk; b++) {
        const sub = rawSeries.slice(b * bSize, (b + 1) * bSize);
        const ms = momentStats(sub);
        bMeans.push(ms.mean); bSds.push(ms.sd);
      }
      const mM = bMeans.reduce((s, v) => s + v, 0) / nBlk, mS = bSds.reduce((s, v) => s + v, 0) / nBlk;
      let num = 0, d1 = 0, d2 = 0;
      for (let b = 0; b < nBlk; b++) { const x1 = bMeans[b] - mM, x2 = bSds[b] - mS; num += x1 * x2; d1 += x1 * x1; d2 += x2 * x2; }
      if (d1 > 1e-18 && d2 > 1e-18) {
        meanSdCorr = Number((num / Math.sqrt(d1 * d2)).toFixed(4));
        logRecommended = meanSdCorr > 0.65;
      }
    }

    // Parse order (p, d, q)
    let ordD = Array.isArray(order) ? Math.max(0, Math.min(2, Math.trunc(Number(order[1]) || 0))) : Math.max(0, Math.min(2, Math.trunc(Number(d) || 0)));
    const autoOrder = !Array.isArray(order) && (String(p).toLowerCase() === "auto" || p == null);
    let ordP = Array.isArray(order) ? Math.max(0, Math.min(6, Math.trunc(Number(order[0]) || 0))) : (autoOrder ? 1 : Math.max(0, Math.min(6, Math.trunc(Number(p) || 0))));
    let ordQ = Array.isArray(order) ? Math.max(0, Math.min(4, Math.trunc(Number(order[2]) || 0))) : (autoOrder ? 0 : Math.max(0, Math.min(4, Math.trunc(Number(q) || 0))));

    // Apply d-order differencing & check over-differencing (Chap 13 Module 03: rho_1 ~ -0.5 & variance jump)
    const diffOnce = (arr) => Array.from({ length: arr.length - 1 }, (_, i) => arr[i + 1] - arr[i]);
    let series = rawSeries.slice();
    let preDiffVar = null;
    for (let step = 0; step < ordD; step++) {
      preDiffVar = momentStats(series).sd ** 2;
      series = diffOnce(series);
    }
    const T = series.length;
    if (T < 15) fail("差分后有效观测不足（至少需 15 期）。");
    const acfInfo = acfPacf(series, { maxLag: Math.min(12, Math.floor(T / 3)) });
    const postDiffVar = acfInfo.sd ** 2;
    const rho1 = acfInfo.lags[0]?.acf ?? 0;
    const overDifferencingWarning = ordD >= 1 && rho1 <= -0.35 && rho1 >= -0.68 && preDiffVar > 1e-18 && (postDiffVar / preDiffVar) > 1.35
      ? `过度差分警示：${ordD} 阶差分后一阶自相关 rho_1=${rho1.toFixed(3)}（接近理论值 -0.50）且方差放大 ${(postDiffVar / preDiffVar).toFixed(2)}×，疑似对平稳序列过度差分引入不可逆 MA 单位根！`
      : null;

    // Core ARMA(pp, qq) CSS / Conditional Gaussian MLE estimator on stationary series `arr`
    const fitArmaCore = (arr, pp, qq) => {
      const n = arr.length;
      const mu0 = arr.reduce((s, v) => s + v, 0) / n;
      const startIdx = Math.max(pp, qq);
      const effN = n - startIdx;
      if (effN < pp + qq + 5) return null;

      if (qq === 0) {
        // Exact OLS for AR(pp) (or pure white-noise mean when pp=0)
        if (pp === 0) {
          const res = arr.map((v) => v - mu0);
          const s2 = dot(res, res) / n;
          const ll = -0.5 * n * (1 + Math.log(2 * Math.PI * Math.max(1e-18, s2)));
          return { p: 0, q: 0, mu: mu0, intercept: mu0, ar: [], ma: [], sigma2: s2, residuals: res, logLik: ll, aic: 2 - 2 * ll, bic: Math.log(n) - 2 * ll, params: [mu0], se: [Math.sqrt(s2 / n)] };
        }
        const Yt = arr.slice(pp);
        const Xlags = Array.from({ length: pp }, (_, l) => arr.slice(pp - 1 - l, n - 1 - l));
        const f = fitLinearCore(Yt, Xlags, Array.from({ length: pp }, (_, l) => `ar_L${l + 1}`), { seType: "classical", protectedCount: 0 });
        const c = f.terms[0].coef;
        const ar = f.terms.slice(1).map((tm) => tm.coef);
        const sumAr = ar.reduce((s, v) => s + v, 0);
        const mu = Math.abs(1 - sumAr) > 1e-6 ? c / (1 - sumAr) : mu0;
        const s2 = f.sse / effN;
        const ll = -0.5 * effN * (1 + Math.log(2 * Math.PI * Math.max(1e-18, s2)));
        const kPar = pp + 2;
        return {
          p: pp, q: 0, mu, intercept: c, ar, ma: [], sigma2: s2, residuals: f.residuals,
          logLik: ll, aic: 2 * kPar - 2 * ll, bic: kPar * Math.log(effN) - 2 * ll,
          params: [c, ...ar], se: f.terms.map((tm) => tm.se),
        };
      }

      // ARMA(pp, qq) with qq >= 1 via Conditional Gaussian MLE (multi-start Nelder-Mead)
      const evalCss = (par, collectRes = false) => {
        const mu = par[0];
        const ar = par.slice(1, 1 + pp);
        const ma = par.slice(1 + pp, 1 + pp + qq);
        // Mild stability/invertibility guard inside optimizer
        if (ar.some((v) => Math.abs(v) > 2.5) || ma.some((v) => Math.abs(v) > 1.5)) return { nll: 1e18 };
        const eps = new Float64Array(n);
        let sse = 0;
        for (let t = 0; t < n; t++) {
          let pred = mu;
          for (let j = 1; j <= pp; j++) pred += ar[j - 1] * ((t - j >= 0 ? arr[t - j] : mu) - mu);
          for (let j = 1; j <= qq; j++) pred += ma[j - 1] * (t - j >= 0 ? eps[t - j] : 0);
          const e = arr[t] - pred;
          if (!Number.isFinite(e) || Math.abs(e) > 1e9) return { nll: 1e18 };
          eps[t] = e;
          if (t >= startIdx) sse += e * e;
        }
        const s2 = sse / effN;
        if (!(s2 > 1e-18)) return { nll: 1e18 };
        const nll = 0.5 * effN * (1 + Math.log(2 * Math.PI * s2));
        return { nll, s2, residuals: collectRes ? Array.from(eps.slice(startIdx)) : null };
      };

      const baseStart = [mu0, ...Array(pp).fill(0), ...Array(qq).fill(0)];
      if (pp >= 1) baseStart[1] = Math.max(-0.8, Math.min(0.8, rho1));
      if (qq >= 1) baseStart[1 + pp] = Math.max(-0.7, Math.min(0.7, pp === 0 ? rho1 : 0.2));
      const altStart = [mu0, ...Array(pp).fill(0.15), ...Array(qq).fill(-0.2)];
      let best = nelderMeadMin((par) => evalCss(par, false).nll, baseStart, 800, 1e-10);
      const b2 = nelderMeadMin((par) => evalCss(par, false).nll, altStart, 800, 1e-10);
      if (b2.f < best.f) best = b2;
      const fin = evalCss(best.x, true);
      if (!fin.residuals) return null;
      const mu = best.x[0];
      const ar = best.x.slice(1, 1 + pp);
      const ma = best.x.slice(1 + pp, 1 + pp + qq);
      const c = mu * (1 - ar.reduce((s, v) => s + v, 0));
      let se = Array(1 + pp + qq).fill(NaN);
      try {
        const H = numericHessian((par) => evalCss(par, false).nll, best.x, 1e-4);
        for (let i = 0; i < H.length; i++) H[i][i] += 1e-8;
        const V = invert(H);
        se = V.map((row, i) => Math.sqrt(Math.max(0, row[i])));
      } catch {}
      const ll = -fin.nll;
      const kPar = pp + qq + 2;
      return {
        p: pp, q: qq, mu, intercept: c, ar, ma, sigma2: fin.s2, residuals: fin.residuals,
        logLik: ll, aic: 2 * kPar - 2 * ll, bic: kPar * Math.log(effN) - 2 * ll,
        params: best.x, se,
      };
    };

    const grid = [];
    let bestFit = null;
    if (autoOrder) {
      const capP = Math.max(0, Math.min(4, Math.trunc(Number(maxP) || 3)));
      const capQ = Math.max(0, Math.min(3, Math.trunc(Number(maxQ) || 2)));
      for (let pc = 0; pc <= capP; pc++) {
        for (let qc = 0; qc <= capQ; qc++) {
          if (pc === 0 && qc === 0) continue;
          const cand = fitArmaCore(series, pc, qc);
          if (!cand) continue;
          grid.push({ p: pc, d: ordD, q: qc, aic: cand.aic, bic: cand.bic, logLik: cand.logLik });
          if (!bestFit || cand.bic < bestFit.bic) { bestFit = cand; ordP = pc; ordQ = qc; }
        }
      }
      grid.sort((a, b) => a.bic - b.bic);
    } else {
      bestFit = fitArmaCore(series, ordP, ordQ);
    }
    if (!bestFit) fail(`ARIMA(${ordP},${ordD},${ordQ}) 估计失败，请检查样本长度或阶数。`);

    // Exact AR Characteristic Roots & Complex-Root Endogenous Cycle Period (2*pi / |arg(lambda)|)
    const companionOf = (coeffs) => {
      const m = coeffs.length;
      if (m === 0) return [];
      const C = Array.from({ length: m }, () => Array(m).fill(0));
      for (let j = 0; j < m; j++) C[0][j] = coeffs[j];
      for (let i = 1; i < m; i++) C[i][i - 1] = 1;
      return C;
    };
    const arRoots = ordP > 0 ? eigenvaluesReal(companionOf(bestFit.ar)) : [];
    const maxArMod = arRoots.length ? Math.max(...arRoots.map((r) => r.mod)) : 0;
    const isStationary = maxArMod < 1 - 1e-7;
    const complexArRoots = arRoots.filter((r) => r.im > 1e-6 && r.period != null);
    const dominantCyclePeriod = complexArRoots.length ? Number(complexArRoots[0].period.toFixed(4)) : null;
    const ar1HalfLife = ordP === 1 && bestFit.ar[0] > 0 && bestFit.ar[0] < 1 ? Number((Math.log(0.5) / Math.log(bestFit.ar[0])).toFixed(3)) : null;

    // Exact MA Invertibility Roots (eigenvalues of companion of -theta must all have modulus < 1!)
    const maRoots = ordQ > 0 ? eigenvaluesReal(companionOf(bestFit.ma.map((v) => -v))) : [];
    const maxMaMod = maRoots.length ? Math.max(...maRoots.map((r) => r.mod)) : 0;
    const isInvertible = maxMaMod < 1 - 1e-7;

    // Residual white-noise Ljung-Box check
    const resAcf = acfPacf(bestFit.residuals, { maxLag: Math.min(10, Math.floor(bestFit.residuals.length / 4)) });
    const resLb = resAcf.ljungBox6 || resAcf.lags.at(-1);

    // 80/20 Out-of-Sample 1-Step RMSE (Chap 13 Box-Jenkins Step 5)
    const inSampleRmse = Math.sqrt(bestFit.sigma2);
    let oosRmse = null, oosCount = 0;
    const frac = Math.min(0.4, Math.max(0.1, Number(oosFrac) || 0.2));
    const cut = Math.floor(T * (1 - frac));
    if (cut >= Math.max(ordP, ordQ) + 12 && T - cut >= 4) {
      const trFit = fitArmaCore(series.slice(0, cut), ordP, ordQ);
      if (trFit) {
        const epsAll = new Float64Array(T);
        let sqErr = 0;
        for (let t = 0; t < T; t++) {
          let pred = trFit.mu;
          for (let j = 1; j <= ordP; j++) pred += trFit.ar[j - 1] * ((t - j >= 0 ? series[t - j] : trFit.mu) - trFit.mu);
          for (let j = 1; j <= ordQ; j++) pred += trFit.ma[j - 1] * (t - j >= 0 ? epsAll[t - j] : 0);
          const e = series[t] - pred;
          epsAll[t] = e;
          if (t >= cut) { sqErr += e * e; oosCount++; }
        }
        if (oosCount > 0) oosRmse = Math.sqrt(sqErr / oosCount);
      }
    }

    // Multi-step forecasts + analytical expanding 95% forecast fan via Wold MA(infinity) psi weights
    const H = Math.max(1, Math.min(24, Math.trunc(Number(forecastHorizon) || 8)));
    const psi = [1];
    for (let k = 1; k < H; k++) {
      let val = k <= ordQ ? bestFit.ma[k - 1] : 0;
      for (let j = 1; j <= Math.min(k, ordP); j++) val += bestFit.ar[j - 1] * psi[k - j];
      psi.push(val);
    }
    const histY = series.slice();
    const histE = Array(Math.max(0, T - bestFit.residuals.length)).fill(0).concat(bestFit.residuals);
    const diffForecasts = [];
    let cumPsi2 = 0;
    for (let h = 1; h <= H; h++) {
      let pred = bestFit.mu;
      for (let j = 1; j <= ordP; j++) pred += bestFit.ar[j - 1] * (histY[histY.length - j] - bestFit.mu);
      for (let j = 1; j <= ordQ; j++) {
        const idxE = histE.length - j;
        if (idxE >= 0 && h <= j) pred += bestFit.ma[j - 1] * histE[idxE];
      }
      histY.push(pred);
      histE.push(0);
      cumPsi2 += psi[h - 1] * psi[h - 1];
      const seH = Math.sqrt(bestFit.sigma2 * cumPsi2);
      diffForecasts.push({ h, diffForecast: pred, seDiff: seH });
    }
    // Integrate forecasts back to level scale if d >= 1
    let lastLevel = rawSeries[Traw - 1];
    let lastDiff1 = ordD === 2 ? (rawSeries[Traw - 1] - rawSeries[Traw - 2]) : 0;
    const forecasts = diffForecasts.map((f, idx) => {
      let levelF = f.diffForecast;
      let levelSe = f.seDiff;
      if (ordD === 1) {
        lastLevel += f.diffForecast;
        levelF = lastLevel;
        // Exact variance of integrated sum of h-step differenced errors
        let vInt = 0;
        for (let k = 0; k <= idx; k++) {
          let cSum = 0;
          for (let j = 0; j <= k; j++) cSum += psi[j];
          vInt += cSum * cSum;
        }
        levelSe = Math.sqrt(bestFit.sigma2 * vInt);
      } else if (ordD === 2) {
        lastDiff1 += f.diffForecast;
        lastLevel += lastDiff1;
        levelF = lastLevel;
        levelSe = f.seDiff * Math.pow(f.h, 1.5);
      }
      return { horizon: f.h, forecast: levelF, se: levelSe, lo95: levelF - 1.959964 * levelSe, hi95: levelF + 1.959964 * levelSe };
    });

    const termNames = [ordQ === 0 ? "截距项 (_cons)" : "均值 (mu)", ...Array.from({ length: ordP }, (_, i) => `AR(${i + 1})`), ...Array.from({ length: ordQ }, (_, i) => `MA(${i + 1})`)];
    const terms = termNames.map((nm, j) => {
      const b = bestFit.params[j], se = bestFit.se[j] ?? NaN, z = Number.isFinite(se) && se > 1e-15 ? b / se : 0, pVal = normalTail(z);
      return { name: nm, coef: b, se, z, t: z, p: pVal, stars: starsOf(pVal), lo: b - 1.96 * se, hi: b + 1.96 * se };
    });

    return {
      model: `ARIMA(${ordP},${ordD},${ordQ})`,
      order: [ordP, ordD, ordQ],
      p: ordP, d: ordD, q: ordQ,
      n: T, rawObs: Traw,
      mu: bestFit.mu, intercept: bestFit.intercept,
      ar: bestFit.ar, ma: bestFit.ma,
      arCoefs: bestFit.ar, maCoefs: bestFit.ma,
      sigma: Math.sqrt(bestFit.sigma2), sigma2: bestFit.sigma2,
      logLik: bestFit.logLik, aic: bestFit.aic, bic: bestFit.bic,
      arRoots, maxArModulus: maxArMod, maxArRootModulus: maxArMod, isStationary,
      cyclePeriod: dominantCyclePeriod ?? null,
      ...(dominantCyclePeriod != null ? { dominantCyclePeriod } : {}),
      ...(ar1HalfLife != null ? { ar1HalfLife } : {}),
      maRoots, maxMaModulus: maxMaMod, isInvertible, invertible: isInvertible,
      overDifferenced: Boolean(overDifferencingWarning),
      rho1,
      trendDiagnosis: { logRecommended, meanSdCorr, overDifferencingWarning },
      residualWhiteNoise: { ljungBoxQ: resLb?.ljungBoxQ ?? null, ljungBoxP: resLb?.ljungBoxP ?? null, passAt5Pct: (resLb?.ljungBoxP ?? 1) >= 0.05 },
      inSampleRmse, oosRmse, oosCount,
      ...(grid.length ? { orderGrid: grid.slice(0, 8) } : {}),
      forecasts,
      terms, xTerm: terms[1] || terms[0],
    };
  }

  // Chap 14: Unified Asymmetric & Risk-Return GARCH Family (GARCH / GJR-GARCH / T-ARCH / EGARCH / GARCH-M / IGARCH)
  // Supports Normal & Fat-Tailed Student-t Innovations + Bollerslev-Wooldridge (1992) QML Sandwich Robust SEs + NIC + VaR Backtest
  function garchFamily(seriesOrDs, {
    y = "",
    timeCol = "",
    variant = "gjr",
    dist = "normal",
    riskTerm = "sd",
    periodsPerYear = 252,
    forecastHorizon = 10,
  } = {}) {
    const series = extractNumericSeries(seriesOrDs, { y, timeCol });
    const T = series.length;
    if (T < 40) fail(`garchFamily 需要至少 40 期观测（当前 T=${T}）。`);

    const distRaw = String(dist || "normal").toLowerCase().trim();
    const useStudentT = ["t", "student", "student_t", "student-t", "std"].includes(distRaw);

    const invertStudentUpperQuantile = (alpha, nu) => {
      // Solve P(T_nu > q) = alpha => two-sided studentTail(q, nu) = 2 * alpha
      let lo = 0, hi = 40;
      for (let it = 0; it < 64; it++) {
        const mid = 0.5 * (lo + hi);
        if (0.5 * studentTail(mid, nu) > alpha) lo = mid;
        else hi = mid;
      }
      return 0.5 * (lo + hi);
    };

    const vRaw = String(variant || "gjr").toLowerCase().replace(/[-\s]/g, "_");
    const mode = vRaw === "tarch" || vRaw === "gjr_garch" || vRaw === "gjr" ? "gjr"
      : vRaw === "egarch" ? "egarch"
      : vRaw === "garch_m" || vRaw === "garchm" ? "garch_m"
      : vRaw === "igarch" ? "igarch"
      : "garch";

    const muRaw = series.reduce((s, v) => s + v, 0) / T;
    const epsRaw = series.map((v) => v - muRaw);
    const varRaw = epsRaw.reduce((s, v) => s + v * v, 0) / T;
    if (!(varRaw > 1e-18)) fail("garchFamily 输入序列方差接近零。");
    const scaleS = Math.sqrt(varRaw);
    const yScaled = series.map((v) => (v - muRaw) / scaleS); // unit variance, zero mean

    // Pre-estimation Engle ARCH-LM(4) test on demeaned returns
    const archLmTest = (resVec, qLag = 4) => {
      const m = resVec.length;
      if (m < qLag + 10) return null;
      const r2 = resVec.map((e) => e * e);
      const yA = r2.slice(qLag);
      const xA = Array.from({ length: qLag }, (_, l) => r2.slice(qLag - 1 - l, m - 1 - l));
      const f = fitLinearCore(yA, xA, Array.from({ length: qLag }, (_, l) => `L${l + 1}`), { seType: "classical", protectedCount: 0 });
      const stat = yA.length * f.r2;
      return { stat, df: qLag, p: chiSquareTail(stat, qLag), rejectNoArch5Pct: chiSquareTail(stat, qLag) < 0.05 };
    };
    const preArchLm = archLmTest(epsRaw, 4);

    const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
    const sqrt2OverPi = Math.sqrt(2 / Math.PI);
    const c2pi = Math.log(2 * Math.PI);

    let bestPar, hScaled, stdRes, paramsOut, paramNames, persistence, isStationary, leverageParam = null, leverageDetected = null, leverageSignConvention = null, deltaVal = null;

    if (mode === "gjr") {
      // GJR-GARCH / T-ARCH: h_t = omega + alpha*e^2_{t-1} + gamma*e^2_{t-1}*I(e<0) + beta*h_{t-1}
      // Leverage iff gamma > 0; stationarity iff alpha + 0.5*gamma + beta < 1
      const unpack = ([u1, u2, u3, u4]) => {
        const omega = Math.exp(Math.max(-16, Math.min(4, u1)));
        const alpha = 0.45 * sigmoid(u2);
        const gamma = -0.35 + 1.15 * sigmoid(u3); // allows testing negative & positive gamma cleanly!
        const maxBeta = Math.max(0.01, 0.998 - alpha - Math.max(0, 0.5 * gamma));
        const beta = maxBeta * sigmoid(u4);
        return { omega, alpha, gamma, beta };
      };
      const evalGjr = (pObj, collect = false) => {
        const { omega, alpha, gamma, beta } = pObj;
        if (!(omega > 1e-9 && alpha >= 0 && alpha + gamma >= -1e-6 && beta >= 0 && alpha + 0.5 * gamma + beta < 0.9995)) return { nll: 1e18 };
        let h = 1.0, nll = 0;
        const hs = collect ? new Float64Array(T) : null;
        const zs = collect ? new Float64Array(T) : null;
        for (let t = 0; t < T; t++) {
          if (t > 0) {
            const ep = yScaled[t - 1];
            h = omega + (alpha + (ep < 0 ? gamma : 0)) * ep * ep + beta * h;
          }
          if (!(h > 1e-10) || !Number.isFinite(h)) return { nll: 1e18 };
          nll += 0.5 * (c2pi + Math.log(h) + (yScaled[t] * yScaled[t]) / h);
          if (hs) { hs[t] = h; zs[t] = yScaled[t] / Math.sqrt(h); }
        }
        return { nll, hs, zs };
      };
      const starts = [[-3.0, -1.8, -0.5, 1.8], [-2.5, -1.2, 0.2, 1.4], [-3.5, -2.2, -0.8, 2.2]];
      let best = { x: starts[0], f: 1e18 };
      for (const st of starts) {
        const r = nelderMeadMin((u) => evalGjr(unpack(u), false).nll, st, 700, 1e-10);
        if (r.f < best.f) best = r;
      }
      const pOpt = unpack(best.x);
      const fin = evalGjr(pOpt, true);
      hScaled = fin.hs; stdRes = fin.zs;
      const omOrig = pOpt.omega * varRaw;
      bestPar = [omOrig, pOpt.alpha, pOpt.gamma, pOpt.beta];
      paramNames = ["omega", "alpha", "gamma", "beta"];
      paramsOut = { omega: omOrig, alpha: pOpt.alpha, gamma: pOpt.gamma, beta: pOpt.beta, logLik: -fin.nll - T * Math.log(scaleS) };
      persistence = pOpt.alpha + 0.5 * pOpt.gamma + pOpt.beta;
      isStationary = persistence < 1;
      leverageParam = pOpt.gamma;
      leverageDetected = pOpt.gamma > 0;
      leverageSignConvention = "GJR-GARCH / T-ARCH: gamma > 0 表示存在杠杆效应（负冲击比等幅正冲击更大幅度推高波动率），平稳条件为 alpha + 0.5*gamma + beta < 1。";
    } else if (mode === "egarch") {
      // EGARCH(1,1): ln(h_t) = omega + alpha*(|z_{t-1}| - sqrt(2/pi)) + gamma*z_{t-1} + beta*ln(h_{t-1})
      // Leverage iff gamma < 0 (OPPOSITE sign to GJR!)
      const evalEg = (par, collect = false) => {
        const [om, al, gam, be] = par;
        if (Math.abs(be) >= 0.999 || Math.abs(al) > 4 || Math.abs(gam) > 4 || Math.abs(om) > 10) return { nll: 1e18 };
        let lnh = 0, nll = 0;
        const hs = collect ? new Float64Array(T) : null;
        const zs = collect ? new Float64Array(T) : null;
        for (let t = 0; t < T; t++) {
          if (t > 0) {
            const zPrev = yScaled[t - 1] / Math.sqrt(Math.exp(lnh));
            lnh = om + al * (Math.abs(zPrev) - sqrt2OverPi) + gam * zPrev + be * lnh;
          }
          if (!Number.isFinite(lnh) || lnh < -25 || lnh > 25) return { nll: 1e18 };
          const h = Math.exp(lnh);
          nll += 0.5 * (c2pi + lnh + (yScaled[t] * yScaled[t]) / h);
          if (hs) { hs[t] = h; zs[t] = yScaled[t] / Math.sqrt(h); }
        }
        return { nll, hs, zs };
      };
      const starts = [[-0.05, 0.15, -0.10, 0.90], [0.0, 0.10, -0.05, 0.85], [-0.1, 0.25, 0.0, 0.80]];
      let best = { x: starts[0], f: 1e18 };
      for (const st of starts) {
        const r = nelderMeadMin((par) => evalEg(par, false).nll, st, 700, 1e-10);
        if (r.f < best.f) best = r;
      }
      const fin = evalEg(best.x, true);
      hScaled = fin.hs; stdRes = fin.zs;
      const [omS, al, gam, be] = best.x;
      const omOrig = omS + (1 - be) * Math.log(varRaw);
      bestPar = [omOrig, al, gam, be];
      paramNames = ["omega", "alpha", "gamma", "beta"];
      paramsOut = { omega: omOrig, alpha: al, gamma: gam, beta: be, logLik: -fin.nll - T * Math.log(scaleS) };
      persistence = Math.abs(be);
      isStationary = persistence < 1;
      leverageParam = gam;
      leverageDetected = gam < 0;
      leverageSignConvention = "EGARCH(1,1): gamma < 0 表示存在杠杆效应（与 GJR/T-ARCH 符号恰好相反！），且对数方差形式天然保证条件方差严格为正。";
    } else if (mode === "garch_m") {
      const useVar = String(riskTerm || "sd").toLowerCase().startsWith("var");
      const unpack = ([m0, del, u1, u2, u3]) => {
        const omega = Math.exp(Math.max(-16, Math.min(4, u1)));
        const pers = 0.998 * sigmoid(u2);
        const share = sigmoid(u3);
        return { mu0: m0, delta: del, omega, alpha: pers * share, beta: pers * (1 - share) };
      };
      const evalGm = (pObj, collect = false) => {
        const { mu0, delta, omega, alpha, beta } = pObj;
        if (!(omega > 1e-9 && alpha + beta < 0.999) || Math.abs(delta) > 10) return { nll: 1e18 };
        let h = 1.0, nll = 0, prevE = 0;
        const hs = collect ? new Float64Array(T) : null;
        const zs = collect ? new Float64Array(T) : null;
        for (let t = 0; t < T; t++) {
          if (t > 0) h = omega + alpha * prevE * prevE + beta * h;
          if (!(h > 1e-10) || !Number.isFinite(h)) return { nll: 1e18 };
          const risk = useVar ? h : Math.sqrt(h);
          const e = yScaled[t] - mu0 - delta * risk;
          prevE = e;
          nll += 0.5 * (c2pi + Math.log(h) + (e * e) / h);
          if (hs) { hs[t] = h; zs[t] = e / Math.sqrt(h); }
        }
        return { nll, hs, zs };
      };
      const starts = [[0, 0.05, -2.5, 2.0, -2.0], [0, 0.0, -3.0, 1.5, -1.5]];
      let best = { x: starts[0], f: 1e18 };
      for (const st of starts) {
        const r = nelderMeadMin((u) => evalGm(unpack(u), false).nll, st, 700, 1e-10);
        if (r.f < best.f) best = r;
      }
      const pOpt = unpack(best.x);
      const fin = evalGm(pOpt, true);
      hScaled = fin.hs; stdRes = fin.zs;
      const omOrig = pOpt.omega * varRaw;
      deltaVal = useVar ? pOpt.delta / scaleS : pOpt.delta;
      bestPar = [muRaw + pOpt.mu0 * scaleS, deltaVal, omOrig, pOpt.alpha, pOpt.beta];
      paramNames = ["mu", useVar ? "delta_var" : "delta_sd", "omega", "alpha", "beta"];
      paramsOut = { mu: bestPar[0], delta: deltaVal, riskTerm: useVar ? "variance" : "sd", omega: omOrig, alpha: pOpt.alpha, beta: pOpt.beta, logLik: -fin.nll - T * Math.log(scaleS) };
      persistence = pOpt.alpha + pOpt.beta;
      isStationary = persistence < 1;
    } else if (mode === "igarch") {
      // IGARCH(1,1): alpha + beta = 1 (beta = 1 - alpha)
      const unpack = ([u1, u2]) => {
        const omega = Math.exp(Math.max(-18, Math.min(4, u1)));
        const alpha = 0.01 + 0.98 * sigmoid(u2);
        return { omega, alpha, beta: 1 - alpha };
      };
      const evalIg = (pObj, collect = false) => {
        const { omega, alpha, beta } = pObj;
        let h = 1.0, nll = 0;
        const hs = collect ? new Float64Array(T) : null;
        const zs = collect ? new Float64Array(T) : null;
        for (let t = 0; t < T; t++) {
          if (t > 0) h = omega + alpha * yScaled[t - 1] * yScaled[t - 1] + beta * h;
          if (!(h > 1e-10) || !Number.isFinite(h)) return { nll: 1e18 };
          nll += 0.5 * (c2pi + Math.log(h) + (yScaled[t] * yScaled[t]) / h);
          if (hs) { hs[t] = h; zs[t] = yScaled[t] / Math.sqrt(h); }
        }
        return { nll, hs, zs };
      };
      const r = nelderMeadMin((u) => evalIg(unpack(u), false).nll, [-4.0, -2.0], 500, 1e-10);
      const pOpt = unpack(r.x);
      const fin = evalIg(pOpt, true);
      hScaled = fin.hs; stdRes = fin.zs;
      const omOrig = pOpt.omega * varRaw;
      bestPar = [omOrig, pOpt.alpha, pOpt.beta];
      paramNames = ["omega", "alpha", "beta"];
      paramsOut = { omega: omOrig, alpha: pOpt.alpha, beta: pOpt.beta, logLik: -fin.nll - T * Math.log(scaleS) };
      persistence = 1.0;
      isStationary = false;
    } else {
      // Standard GARCH(1,1) delegating to proven garch11
      const g = garch11({ columns: ["__t", "__y"], rows: series.map((v, i) => ({ __t: i, __y: v })) }, { y: "__y", timeCol: "__t", periodsPerYear, forecastHorizon });
      const om = g.params.omega, al = g.params.alpha, be = g.params.beta;
      hScaled = new Float64Array(T); stdRes = new Float64Array(T);
      let h = varRaw;
      for (let t = 0; t < T; t++) {
        if (t > 0) h = om + al * epsRaw[t - 1] * epsRaw[t - 1] + be * h;
        hScaled[t] = h / varRaw; stdRes[t] = epsRaw[t] / Math.sqrt(h);
      }
      bestPar = [om, al, be]; paramNames = ["omega", "alpha", "beta"];
      paramsOut = { omega: om, alpha: al, beta: be, logLik: g.logLik };
      persistence = g.persistence; isStationary = persistence < 1;
    }

    // News Impact Curve (NIC) holding sigma_{t-1} = sample SD (scaleS) across standardized shocks z in [-3..3]
    const hBase = varRaw;
    const nicShocks = [-3, -2, -1, 0, 1, 2, 3];
    const newsImpactCurve = nicShocks.map((z) => {
      const e = z * scaleS;
      let hNext;
      if (mode === "gjr") {
        hNext = paramsOut.omega + (paramsOut.alpha + (e < 0 ? paramsOut.gamma : 0)) * e * e + paramsOut.beta * hBase;
      } else if (mode === "egarch") {
        const lnh = paramsOut.omega + paramsOut.alpha * (Math.abs(z) - sqrt2OverPi) + paramsOut.gamma * z + paramsOut.beta * Math.log(hBase);
        hNext = Math.exp(lnh);
      } else {
        hNext = paramsOut.omega + paramsOut.alpha * e * e + paramsOut.beta * hBase;
      }
      return { shock: z, shockValue: e, sigma2: hNext, sigma: Math.sqrt(Math.max(0, hNext)) };
    });
    const nicNeg2 = newsImpactCurve.find((x) => x.shock === -2)?.sigma2 ?? hBase;
    const nicPos2 = newsImpactCurve.find((x) => x.shock === 2)?.sigma2 ?? hBase;
    const nicRatioNeg2Pos2 = nicPos2 > 1e-18 ? Number((nicNeg2 / nicPos2).toFixed(4)) : 1;

    // Analytical h-step Volatility Forecast
    const H = Math.max(1, Math.min(30, Math.trunc(Number(forecastHorizon) || 10)));
    const hLast = hScaled[T - 1] * varRaw;
    const eLast = epsRaw[T - 1];
    let h1;
    if (mode === "gjr") h1 = paramsOut.omega + (paramsOut.alpha + (eLast < 0 ? paramsOut.gamma : 0)) * eLast * eLast + paramsOut.beta * hLast;
    else if (mode === "egarch") h1 = Math.exp(paramsOut.omega + paramsOut.alpha * (Math.abs(stdRes[T - 1]) - sqrt2OverPi) + paramsOut.gamma * stdRes[T - 1] + paramsOut.beta * Math.log(hLast));
    else h1 = paramsOut.omega + paramsOut.alpha * eLast * eLast + paramsOut.beta * hLast;

    const uncondVar = isStationary && mode !== "egarch"
      ? paramsOut.omega / Math.max(1e-9, 1 - persistence)
      : (mode === "egarch" && isStationary ? Math.exp(paramsOut.omega / Math.max(1e-9, 1 - paramsOut.beta)) : varRaw);
    const volForecast = [];
    for (let h = 1; h <= H; h++) {
      let fh;
      if (mode === "igarch") fh = h1 + (h - 1) * paramsOut.omega;
      else if (mode === "egarch") {
        const lnUncond = paramsOut.omega / Math.max(1e-9, 1 - paramsOut.beta);
        fh = Math.exp(lnUncond + Math.pow(paramsOut.beta, h - 1) * (Math.log(Math.max(1e-18, h1)) - lnUncond));
      } else {
        fh = uncondVar + Math.pow(persistence, h - 1) * (h1 - uncondVar);
      }
      volForecast.push({ horizon: h, variance: fh, sigma: Math.sqrt(Math.max(0, fh)), annualizedVolPct: Number((Math.sqrt(Math.max(0, fh) * periodsPerYear) * 100).toFixed(3)) });
    }

    // Optional Fat-Tailed Standardized Student-t (unit-variance) DoF nu estimation & Bollerslev-Wooldridge (1992) QML Sandwich SEs
    let studentDf = null;
    let studentLogLik = null;
    if (useStudentT) {
      // Maximize unit-variance Student-t profile log-likelihood over nu in (2.15, 120] given conditional variance path
      const evalStudentNll = (uNu) => {
        const nu = 2.15 + Math.exp(Math.max(-6, Math.min(4.8, uNu)));
        const cTerm = -logGamma(0.5 * (nu + 1)) + logGamma(0.5 * nu) + 0.5 * Math.log(Math.PI * (nu - 2));
        let sum = 0;
        for (let t = 0; t < T; t++) {
          const hOrig = Math.max(1e-18, hScaled[t] * varRaw);
          const z2 = stdRes[t] * stdRes[t];
          sum += cTerm + 0.5 * Math.log(hOrig) + 0.5 * (nu + 1) * Math.log(1 + z2 / (nu - 2));
        }
        return { nll: sum, nu };
      };
      let bestNu = { f: 1e18, x: [Math.log(6)] };
      for (const s0 of [Math.log(3.5), Math.log(6.0), Math.log(12.0)]) {
        const rNu = nelderMeadMin((u) => evalStudentNll(u[0]).nll, [s0], 160, 1e-9);
        if (rNu.f < bestNu.f) bestNu = rNu;
      }
      const optNu = evalStudentNll(bestNu.x[0]);
      studentDf = Number(optNu.nu.toFixed(4));
      studentLogLik = -optNu.nll;
      paramsOut.studentDf = studentDf;
      paramsOut.gaussianLogLik = paramsOut.logLik;
      paramsOut.logLik = studentLogLik;
    }

    // Bollerslev-Wooldridge (1992) QML Sandwich Robust Covariance V_QML = H^{-1} * J * H^{-1}
    const computeQmlStandardErrors = () => {
      const kP = bestPar.length;
      const perObsNll = (theta) => {
        const out = new Float64Array(T);
        if (mode === "gjr") {
          const [om, al, gam, be] = theta;
          if (!(om > 1e-12 && al >= -1e-6 && be >= 0 && al + 0.5 * gam + be < 0.9999)) return null;
          let h = varRaw;
          for (let t = 0; t < T; t++) {
            if (t > 0) {
              const ep = epsRaw[t - 1];
              h = om + (al + (ep < 0 ? gam : 0)) * ep * ep + be * h;
            }
            if (!(h > 1e-15) || !Number.isFinite(h)) return null;
            out[t] = 0.5 * (c2pi + Math.log(h) + (epsRaw[t] * epsRaw[t]) / h);
          }
          return out;
        }
        if (mode === "egarch") {
          const [om, al, gam, be] = theta;
          if (Math.abs(be) >= 0.9999) return null;
          let lnh = Math.log(varRaw);
          for (let t = 0; t < T; t++) {
            if (t > 0) {
              const zPrev = epsRaw[t - 1] / Math.sqrt(Math.exp(lnh));
              lnh = om + al * (Math.abs(zPrev) - sqrt2OverPi) + gam * zPrev + be * lnh;
            }
            if (!Number.isFinite(lnh) || lnh < -30 || lnh > 30) return null;
            const h = Math.exp(lnh);
            out[t] = 0.5 * (c2pi + lnh + (epsRaw[t] * epsRaw[t]) / h);
          }
          return out;
        }
        if (mode === "garch_m") {
          const useVar = String(riskTerm || "sd").toLowerCase().startsWith("var");
          const [mu0, del, om, al, be] = theta;
          if (!(om > 1e-12 && al >= 0 && be >= 0 && al + be < 0.9999)) return null;
          let h = varRaw, prevE = 0;
          for (let t = 0; t < T; t++) {
            if (t > 0) h = om + al * prevE * prevE + be * h;
            if (!(h > 1e-15) || !Number.isFinite(h)) return null;
            const rk = useVar ? h : Math.sqrt(h);
            const e = series[t] - mu0 - del * rk;
            prevE = e;
            out[t] = 0.5 * (c2pi + Math.log(h) + (e * e) / h);
          }
          return out;
        }
        if (mode === "igarch") {
          const [om, al] = theta;
          if (!(om > 1e-12 && al > 0 && al < 1)) return null;
          let h = varRaw;
          for (let t = 0; t < T; t++) {
            if (t > 0) h = om + al * epsRaw[t - 1] * epsRaw[t - 1] + (1 - al) * h;
            if (!(h > 1e-15) || !Number.isFinite(h)) return null;
            out[t] = 0.5 * (c2pi + Math.log(h) + (epsRaw[t] * epsRaw[t]) / h);
          }
          return out;
        }
        const [om, al, be] = theta;
        if (!(om > 1e-12 && al >= 0 && be >= 0 && al + be < 0.9999)) return null;
        let h = varRaw;
        for (let t = 0; t < T; t++) {
          if (t > 0) h = om + al * epsRaw[t - 1] * epsRaw[t - 1] + be * h;
          if (!(h > 1e-15) || !Number.isFinite(h)) return null;
          out[t] = 0.5 * (c2pi + Math.log(h) + (epsRaw[t] * epsRaw[t]) / h);
        }
        return out;
      };

      const kEffP = mode === "igarch" ? 2 : kP;
      const baseTheta = bestPar.slice(0, kEffP);
      const l0 = perObsNll(baseTheta);
      if (!l0) return null;
      const steps = baseTheta.map((v, j) => Math.max(j === 0 && mode !== "egarch" ? varRaw * 1e-4 : 1e-5, Math.abs(v) * 1e-4));
      const scores = Array.from({ length: T }, () => new Float64Array(kEffP));
      const Hmat = Array.from({ length: kEffP }, () => Array(kEffP).fill(0));
      const sumVec = (arr) => { let s = 0; for (let t = 0; t < T; t++) s += arr[t]; return s; };
      const f0 = sumVec(l0);

      const plusVecs = [], minusVecs = [];
      for (let j = 0; j < kEffP; j++) {
        const tp = baseTheta.slice(), tm = baseTheta.slice();
        tp[j] += steps[j]; tm[j] -= steps[j];
        const lp = perObsNll(tp), lm = perObsNll(tm);
        if (!lp || !lm) return null;
        plusVecs.push(lp); minusVecs.push(lm);
        for (let t = 0; t < T; t++) scores[t][j] = (lp[t] - lm[t]) / (2 * steps[j]);
        Hmat[j][j] = (sumVec(lp) - 2 * f0 + sumVec(lm)) / (steps[j] * steps[j]);
      }
      for (let i = 0; i < kEffP; i++) {
        for (let j = i + 1; j < kEffP; j++) {
          const tpp = baseTheta.slice(), tpm = baseTheta.slice(), tmp = baseTheta.slice(), tmm = baseTheta.slice();
          tpp[i] += steps[i]; tpp[j] += steps[j];
          tpm[i] += steps[i]; tpm[j] -= steps[j];
          tmp[i] -= steps[i]; tmp[j] += steps[j];
          tmm[i] -= steps[i]; tmm[j] -= steps[j];
          const lpp = perObsNll(tpp), lpm = perObsNll(tpm), lmp = perObsNll(tmp), lmm = perObsNll(tmm);
          if (!lpp || !lpm || !lmp || !lmm) return null;
          const hij = (sumVec(lpp) - sumVec(lpm) - sumVec(lmp) + sumVec(lmm)) / (4 * steps[i] * steps[j]);
          Hmat[i][j] = hij; Hmat[j][i] = hij;
        }
      }
      const Jmat = Array.from({ length: kEffP }, () => Array(kEffP).fill(0));
      for (let t = 0; t < T; t++) {
        const gt = scores[t];
        for (let i = 0; i < kEffP; i++) {
          for (let j = i; j < kEffP; j++) Jmat[i][j] += gt[i] * gt[j];
        }
      }
      for (let i = 0; i < kEffP; i++) for (let j = 0; j < i; j++) Jmat[i][j] = Jmat[j][i];
      try {
        const Hpsd = makePsdSymmetric(Hmat).matrix;
        for (let i = 0; i < kEffP; i++) Hpsd[i][i] = Math.max(Hpsd[i][i], 1e-8);
        const Hinv = invert(Hpsd);
        const Vqml = matMul(matMul(Hinv, Jmat), Hinv);
        const qmlSe = bestPar.map((_, idx) => {
          const useIdx = mode === "igarch" && idx === 2 ? 1 : idx;
          return Math.sqrt(Math.max(0, Vqml[useIdx][useIdx]));
        });
        const imSe = bestPar.map((_, idx) => {
          const useIdx = mode === "igarch" && idx === 2 ? 1 : idx;
          return Math.sqrt(Math.max(0, Hinv[useIdx][useIdx]));
        });
        return { qmlSe, imSe };
      } catch {
        return null;
      }
    };
    const seBundle = computeQmlStandardErrors();

    // Post-estimation standardized residual ARCH-LM + GARCH-VaR vs Static-VaR Kupiec POF backtest
    const postArchLm = archLmTest(Array.from(stdRes), 4);
    const condSigma = Array.from(hScaled, (h) => Math.sqrt(Math.max(1e-18, h * varRaw)));
    const z95Norm = 1.6448536269514722, z99Norm = 2.3263478740408408;
    const tScale = useStudentT && studentDf > 2.05 ? Math.sqrt((studentDf - 2) / studentDf) : 1;
    const z95 = useStudentT && studentDf > 2.05 ? invertStudentUpperQuantile(0.05, studentDf) * tScale : z95Norm;
    const z99 = useStudentT && studentDf > 2.05 ? invertStudentUpperQuantile(0.01, studentDf) * tScale : z99Norm;
    const gVar95 = condSigma.map((s) => Math.max(0, -(muRaw - z95 * s)));
    const gVar99 = condSigma.map((s) => Math.max(0, -(muRaw - z99 * s)));
    const gVar99Normal = condSigma.map((s) => Math.max(0, -(muRaw - z99Norm * s)));
    const sVar95 = Array(T).fill(Math.max(0, -(muRaw - z95 * scaleS)));
    const sVar99 = Array(T).fill(Math.max(0, -(muRaw - z99 * scaleS)));

    const btGarch95 = kupiecBacktest(series, gVar95, 0.05);
    const termsDetailed = paramNames.map((nm, i) => {
      const b = bestPar[i];
      const qSe = seBundle?.qmlSe?.[i] ?? null;
      const mSe = seBundle?.imSe?.[i] ?? null;
      const zVal = qSe && qSe > 0 ? b / qSe : null;
      const pVal = zVal != null ? normalTail(zVal) : null;
      return {
        name: nm,
        coef: b,
        ...(qSe != null ? { se: qSe, qmlSe: qSe, imSe: mSe, z: zVal, p: pVal, stars: starsOf(pVal) } : {}),
      };
    });

    return {
      model: (mode === "gjr" ? "GJR-GARCH(1,1)" : mode === "egarch" ? "EGARCH(1,1)" : mode === "garch_m" ? "GARCH-M(1,1)" : mode === "igarch" ? "IGARCH(1,1)" : "GARCH(1,1)") + (useStudentT ? "-t" : ""),
      variant: mode,
      distribution: useStudentT ? "student_t" : "normal",
      ...(studentDf != null ? { studentDf } : {}),
      seMethod: seBundle ? "Bollerslev-Wooldridge (1992) QML Sandwich" : "none",
      n: T,
      mu: muRaw,
      params: paramsOut,
      omega: paramsOut.omega ?? null,
      alpha: paramsOut.alpha ?? null,
      beta: paramsOut.beta ?? null,
      gamma: paramsOut.gamma ?? null,
      persistence,
      isStationary,
      ...(isStationary && persistence > 0 ? { halfLifePeriods: Number((Math.log(0.5) / Math.log(persistence)).toFixed(2)) } : {}),
      ...(leverageParam != null ? { leverageParam, leverageDetected, leverageSignConvention } : {}),
      ...(deltaVal != null ? { riskPremiumDelta: deltaVal } : {}),
      unconditionalVolPct: isStationary ? Number((Math.sqrt(Math.max(0, uncondVar) * periodsPerYear) * 100).toFixed(3)) : null,
      newsImpactCurve,
      nicRatioNeg2Pos2,
      nicRatio: nicRatioNeg2Pos2,
      var1d95Pct: Number((gVar95[T - 1] * 100).toFixed(4)),
      var1d99Pct: Number((gVar99[T - 1] * 100).toFixed(4)),
      normalVar1d99Pct: Number((gVar99Normal[T - 1] * 100).toFixed(4)),
      kupiecP: btGarch95.kupiecP,
      preArchLm,
      postArchLm,
      volForecast,
      varBacktest: {
        garch95: btGarch95,
        static95: kupiecBacktest(series, sVar95, 0.05),
        garch99: kupiecBacktest(series, gVar99, 0.01),
        static99: kupiecBacktest(series, sVar99, 0.01),
        kupiecP: btGarch95.kupiecP,
      },
      terms: termsDetailed,
    };
  }

  // Chap 14: Foucault-Sraer-Thesmar (2011 JF) Volatility Triplet (Vol1 / Vol2 / Vol3 IVOL) + Amihud (2002) Illiquidity + Tail Risk
  function volTriplet(dsOrRows, {
    retCol = "",
    y = "",
    marketRetCol = "",
    volumeCol = "",
    groupCol = "",
    rfCol = "",
  } = {}) {
    const ds = asDataset(dsOrRows);
    const rCol = String(retCol || y || "").trim();
    const mCol = String(marketRetCol || "").trim();
    const vCol = String(volumeCol || "").trim();
    const gCol = String(groupCol || "").trim();
    const rfC = String(rfCol || "").trim();
    if (!rCol || !ds.columns.includes(rCol)) fail("volTriplet 需要有效的收益率列 retCol (或 y)。");

    const computeGroup = (subRows) => {
      const rets = [], mRets = [], rfVals = [], vols = [];
      for (const r of subRows) {
        const rv = asNumber(r[rCol]);
        if (!Number.isFinite(rv)) continue;
        const mv = mCol && ds.columns.includes(mCol) ? asNumber(r[mCol]) : NaN;
        const rfv = rfC && ds.columns.includes(rfC) ? asNumber(r[rfC]) : 0;
        const vv = vCol && ds.columns.includes(vCol) ? asNumber(r[vCol]) : NaN;
        if (mCol && !Number.isFinite(mv)) continue;
        rets.push(rv);
        if (mCol) mRets.push(mv);
        rfVals.push(Number.isFinite(rfv) ? rfv : 0);
        if (Number.isFinite(vv) && vv > 0) vols.push({ r: rv, v: vv });
      }
      const n = rets.length;
      if (n < 5) return { n };
      const m1 = momentStats(rets);
      const vol1 = m1.sd;
      let vol2 = null, vol3 = null, capmAlpha = null, capmBeta = null;
      if (mCol && mRets.length === n) {
        const adj = rets.map((r, i) => r - mRets[i]);
        vol2 = momentStats(adj).sd;
        const exR = rets.map((r, i) => r - rfVals[i]);
        const exM = mRets.map((m, i) => m - rfVals[i]);
        try {
          const capm = fitLinearCore(exR, [exM], [mCol], { seType: "classical", protectedCount: 0 });
          capmAlpha = capm.terms[0].coef;
          capmBeta = capm.terms[1].coef;
          vol3 = Math.sqrt(capm.sse / Math.max(1, n - 2)); // True Idiosyncratic Volatility (IVOL)
        } catch {}
      }
      const amihud = vols.length >= 3 ? vols.reduce((s, o) => s + Math.abs(o.r) / o.v, 0) / vols.length : null;
      const sorted = rets.slice().sort((a, b) => a - b);
      const empVar95 = -quantile(sorted, 0.05);
      const empVar99 = -quantile(sorted, 0.01);
      const normVar95 = -(m1.mean - 1.6448536 * vol1);
      const normVar99 = -(m1.mean - 2.3263479 * vol1);
      return {
        n, meanReturn: m1.mean,
        vol1, ...(vol2 != null ? { vol2 } : {}), ...(vol3 != null ? { vol3, capmAlpha, capmBeta } : {}),
        ...(amihud != null ? { amihud } : {}),
        tailRisk: {
          skewness: m1.skewness, excessKurtosis: m1.excessKurtosis, jarqueBera: m1.jarqueBera,
          normalVar95: normVar95, empiricalVar95: empVar95,
          normalVar99: normVar99, empiricalVar99: empVar99,
          tailUnderestimation99Ratio: normVar99 > 1e-12 ? Number((empVar99 / normVar99).toFixed(3)) : null,
        },
      };
    };

    const overall = computeGroup(ds.rows);
    let byGroup = null;
    if (gCol && ds.columns.includes(gCol)) {
      const grpMap = new Map();
      for (const r of ds.rows) {
        const k = String(r[gCol] ?? "").trim();
        if (missing(k)) continue;
        if (!grpMap.has(k)) grpMap.set(k, []);
        grpMap.get(k).push(r);
      }
      byGroup = [...grpMap.entries()].sort((a, b) => compareTimeKey(a[0], b[0])).map(([group, sub]) => ({ group, ...computeGroup(sub) }));
    }
    return {
      model: "vol_triplet",
      n: overall.n,
      vol1: overall.vol1,
      vol2: overall.vol2,
      vol3: overall.vol3,
      amihud: overall.amihud,
      retCol: rCol,
      ...(mCol ? { marketRetCol: mCol } : {}),
      ...(vCol ? { volumeCol: vCol } : {}),
      summary: overall,
      overall,
      ...(byGroup ? { byGroup } : {}),
    };
  }

  // =========================================================================
  // Teacher Syllabus 1-2-3 A2 & Earnings Management:
  // Zero-Forward-Looking Abnormal Metric & Discretionary Accruals Estimator
  // Supports:
  //   - presets: "modified_jones" (Dechow et al. 1995) | "kothari_jones" (Kothari et al. 2005) | "custom"
  //   - schemes: "industry_year" (cross-sectional by CSRC industry x year, minGroupObs=10) |
  //              "entity_rolling" (firm-level backward-looking rolling window [t-W, t-1], zero FL) |
  //              "pooled" (full-sample reference with explicit Forward-Looking bias warning)
  // =========================================================================
  function normalizeCsrcIndustry(rawCode, csrcRule = true) {
    const s = String(rawCode ?? "").trim().toUpperCase();
    if (!s) return "";
    if (!csrcRule) return s;
    // Standard Chinese A-share accounting rule: Manufacturing ('C') uses 2-digit sub-code (e.g. C39), non-manufacturing uses 1-letter gate ('A','B','F'...)
    if (/^C\d{2}/i.test(s)) return s.slice(0, 3);
    if (/^[A-Z]\d*/i.test(s)) return s.slice(0, 1);
    return s;
  }

  function solveOlsRaw(Xmat, yVec, withIntercept = true) {
    const n = yVec.length;
    const pRaw = Xmat[0]?.length || 0;
    const k = withIntercept ? pRaw + 1 : pRaw;
    if (n < k + 1 || k < 1) return null;
    const G = Array.from({ length: k }, () => Array(k).fill(0));
    const rhs = Array(k).fill(0);
    for (let i = 0; i < n; i++) {
      const row = withIntercept ? [1, ...Xmat[i]] : Xmat[i];
      const yi = yVec[i];
      for (let a = 0; a < k; a++) {
        rhs[a] += row[a] * yi;
        for (let b = a; b < k; b++) G[a][b] += row[a] * row[b];
      }
    }
    for (let a = 0; a < k; a++) {
      G[a][a] += 1e-10; // tiny Tikhonov ridge guard against near-collinear small cells
      for (let b = 0; b < a; b++) G[a][b] = G[b][a];
    }
    try {
      const invG = invert(G);
      return invG.map((r) => dot(r, rhs));
    } catch {
      return null;
    }
  }

  function estimateAbnormalMetric(dsOrRows, {
    preset = "custom",
    scheme = "industry_year",
    y = "",
    x = [],
    entityCol = "",
    timeCol = "",
    industryCol = "",
    csrcIndustryRule = true,
    minGroupObs = 10,
    window = 12,
    minWindowObs = 6,
    strictPastWindow = true,
    // Raw accounting columns for Modified Jones / Kothari Jones automatic construction
    niCol = "",
    ocfCol = "",
    assetsCol = "",
    revCol = "",
    recCol = "",
    ppeCol = "",
    roaCol = "",
    outCol = "",
    includeAugmentedRows = true,
  } = {}) {
    const ds = asDataset(dsOrRows);
    const N = ds.rows.length;
    if (N < 8) fail("estimateAbnormalMetric 样本观测过少（N=" + N + "）。");

    const pNorm = String(preset || "custom").toLowerCase().trim();
    const isModJones = ["modified_jones", "mod_jones", "jones", "da", "earnings_management", "盈余管理"].includes(pNorm);
    const isKothari = ["kothari", "kothari_jones", "performance_matched_jones"].includes(pNorm);
    const isJonesFamily = isModJones || isKothari;

    const sRaw = String(scheme || (industryCol || isJonesFamily ? "industry_year" : "entity_rolling")).toLowerCase().trim();
    const mode = ["entity_rolling", "rolling", "stock_rolling", "firm_rolling"].includes(sRaw)
      ? "entity_rolling"
      : ["pooled", "full_sample", "full"].includes(sRaw)
        ? "pooled"
        : "industry_year";

    const findCol = (cand, rx) => {
      if (cand && ds.columns.includes(cand)) return cand;
      return ds.columns.find((c) => rx.test(c)) || "";
    };
    const idC = findCol(entityCol, /^(?:stkcd|firm_?id|code|id|entity|证券代码|股票代码)$/i);
    const tmC = findCol(timeCol, /^(?:year|yr|accper|time|period|quarter|month|date|年份|会计期间)$/i);
    const indC = findCol(industryCol, /^(?:indcd|nnindcd|industry|ind|行业代码|行业)$/i);

    const outName = String(outCol || (isJonesFamily ? "da" : `abn_${y || "metric"}`)).trim();
    const absOutName = `abs_${outName}`;
    const normalOutName = `normal_${isJonesFamily ? "accruals" : (y || "metric")}`;

    // Prepare row-wise regression target yVal, fit design vector xFit, and prediction design vector xPred
    const yArr = new Array(N).fill(NaN);
    const xFitArr = new Array(N).fill(null);
    const xPredArr = new Array(N).fill(null);
    let withIntercept = !isJonesFamily;

    if (isJonesFamily) {
      const niC = findCol(niCol, /^(?:ni|net_?income|net_?profit|b002000000|净利润)$/i);
      const ocfC = findCol(ocfCol, /^(?:ocf|cfo|cashflow_op|c001000000|经营现金流)$/i);
      const astC = findCol(assetsCol, /^(?:assets|total_?assets|ta_asset|a001000000|资产总计|总资产)$/i);
      const revC = findCol(revCol, /^(?:rev|revenue|sales|b001100000|b001101000|营业总收入|营业收入)$/i);
      const recC = findCol(recCol, /^(?:rec|ar|receivable|receivables|a001111000|应收账款)$/i);
      const ppeC = findCol(ppeCol, /^(?:ppe|fixed_?assets|a001212000|固定资产)$/i);
      const roaC = findCol(roaCol, /^(?:roa|f050201b|总资产净利润率)$/i);
      if (!idC || !tmC || !niC || !ocfC || !astC || !revC || !ppeC) {
        fail("修正 Jones 盈余管理估计需要个体列(entityCol/stkcd)、时间列(timeCol/year)、净利润(niCol)、经营现金流(ocfCol)、总资产(assetsCol)、营业收入(revCol)与固定资产(ppeCol)。");
      }
      // Index by firm sorted chronologically to compute exact 1-period lag A_{t-1}, dREV_t, dREC_t without gap jumps
      const byFirm = new Map();
      for (let i = 0; i < N; i++) {
        const fk = String(ds.rows[i][idC] ?? "").trim();
        const tk = String(ds.rows[i][tmC] ?? "").trim();
        if (!fk || !tk) continue;
        const yrNum = Number(tk.slice(0, 4));
        if (!byFirm.has(fk)) byFirm.set(fk, []);
        byFirm.get(fk).push({ i, tk, yrNum });
      }
      for (const list of byFirm.values()) {
        list.sort((a, b) => (Number.isFinite(a.yrNum) && Number.isFinite(b.yrNum) ? a.yrNum - b.yrNum : compareTimeKey(a.tk, b.tk)));
        for (let p = 1; p < list.length; p++) {
          const cur = list[p], prev = list[p - 1];
          if (Number.isFinite(cur.yrNum) && Number.isFinite(prev.yrNum) && cur.yrNum - prev.yrNum !== 1) continue;
          const rCur = ds.rows[cur.i], rPrev = ds.rows[prev.i];
          const aLag = asNumber(rPrev[astC]);
          const ni = asNumber(rCur[niC]);
          const ocf = asNumber(rCur[ocfC]);
          const rev1 = asNumber(rCur[revC]), rev0 = asNumber(rPrev[revC]);
          const rec1 = recC ? asNumber(rCur[recC]) : 0, rec0 = recC ? asNumber(rPrev[recC]) : 0;
          const ppe = asNumber(rCur[ppeC]);
          const roaVal = isKothari ? (roaC ? asNumber(rPrev[roaC]) : (ni / Math.max(1e-9, aLag))) : 0;
          if (!(aLag > 0) || ![ni, ocf, rev1, rev0, ppe, rec1, rec0].every(Number.isFinite)) continue;
          if (isKothari && !Number.isFinite(roaVal)) continue;
          const taScaled = (ni - ocf) / aLag;
          const invA = 1 / aLag;
          const dRevScaled = (rev1 - rev0) / aLag;
          const dRevMinusRecScaled = ((rev1 - rev0) - (rec1 - rec0)) / aLag;
          const ppeScaled = ppe / aLag;
          yArr[cur.i] = taScaled;
          xFitArr[cur.i] = isKothari ? [invA, dRevScaled, ppeScaled, roaVal] : [invA, dRevScaled, ppeScaled];
          xPredArr[cur.i] = isKothari ? [invA, dRevMinusRecScaled, ppeScaled, roaVal] : [invA, dRevMinusRecScaled, ppeScaled];
        }
      }
    } else {
      const yCol = String(y || "").trim();
      const xCols = (Array.isArray(x) ? x : x ? [x] : []).map((s) => String(s || "").trim()).filter(Boolean);
      if (!yCol || !ds.columns.includes(yCol) || !xCols.length || xCols.some((c) => !ds.columns.includes(c))) {
        fail("自定义 Abnormal 指标估计需要有效的因变量 y 与至少 1 个基准解释变量 x。");
      }
      withIntercept = true;
      for (let i = 0; i < N; i++) {
        const yv = asNumber(ds.rows[i][yCol]);
        const xv = xCols.map((c) => asNumber(ds.rows[i][c]));
        if (Number.isFinite(yv) && xv.every(Number.isFinite)) {
          yArr[i] = yv;
          xFitArr[i] = xv;
          xPredArr[i] = xv;
        }
      }
    }

    const abnVals = new Array(N).fill(null);
    const normVals = new Array(N).fill(null);
    let groupsEstimated = 0, groupsSkippedSmallN = 0;
    const minGrp = Math.max(4, Math.trunc(Number(minGroupObs) || 10));
    const winLen = Math.max(3, Math.trunc(Number(window) || 12));
    const minWin = Math.max(3, Math.min(winLen, Math.trunc(Number(minWindowObs) || Math.ceil(winLen * 0.6))));

    if (mode === "industry_year") {
      if (!tmC) fail("分年度-分行业截面估计 (scheme:'industry_year') 需要时间列 timeCol。");
      const cells = new Map();
      for (let i = 0; i < N; i++) {
        if (!Number.isFinite(yArr[i]) || !xFitArr[i]) continue;
        const yrKey = String(ds.rows[i][tmC] ?? "").trim().slice(0, 4);
        const indKey = indC ? normalizeCsrcIndustry(ds.rows[i][indC], csrcIndustryRule) : "ALL";
        if (!yrKey || (indC && !indKey)) continue;
        const cellKey = `${yrKey}::${indKey}`;
        if (!cells.has(cellKey)) cells.set(cellKey, []);
        cells.get(cellKey).push(i);
      }
      for (const idxs of cells.values()) {
        if (idxs.length < minGrp) {
          groupsSkippedSmallN++;
          continue;
        }
        const beta = solveOlsRaw(idxs.map((i) => xFitArr[i]), idxs.map((i) => yArr[i]), withIntercept);
        if (!beta) continue;
        groupsEstimated++;
        for (const i of idxs) {
          const xp = withIntercept ? [1, ...xPredArr[i]] : xPredArr[i];
          const nda = dot(beta, xp);
          normVals[i] = nda;
          abnVals[i] = yArr[i] - nda;
        }
      }
    } else if (mode === "entity_rolling") {
      if (!idC || !tmC) fail("个股滚动窗口估计 (scheme:'entity_rolling') 需要个体列 entityCol 与时间列 timeCol。");
      const byEnt = new Map();
      for (let i = 0; i < N; i++) {
        const ek = String(ds.rows[i][idC] ?? "").trim();
        const tk = String(ds.rows[i][tmC] ?? "").trim();
        if (!ek || !tk) continue;
        if (!byEnt.has(ek)) byEnt.set(ek, []);
        byEnt.get(ek).push({ i, tk });
      }
      for (const list of byEnt.values()) {
        list.sort((a, b) => compareTimeKey(a.tk, b.tk));
        for (let pos = 0; pos < list.length; pos++) {
          const curIdx = list[pos].i;
          if (!Number.isFinite(yArr[curIdx]) || !xPredArr[curIdx]) continue;
          const endPos = strictPastWindow ? pos - 1 : pos;
          const startPos = Math.max(0, endPos - winLen + 1);
          if (endPos < startPos) continue;
          const winIdxs = [];
          for (let w = startPos; w <= endPos; w++) {
            const wi = list[w].i;
            if (Number.isFinite(yArr[wi]) && xFitArr[wi]) winIdxs.push(wi);
          }
          if (winIdxs.length < minWin) {
            groupsSkippedSmallN++;
            continue;
          }
          const beta = solveOlsRaw(winIdxs.map((wi) => xFitArr[wi]), winIdxs.map((wi) => yArr[wi]), withIntercept);
          if (!beta) continue;
          groupsEstimated++;
          const xp = withIntercept ? [1, ...xPredArr[curIdx]] : xPredArr[curIdx];
          const yh = dot(beta, xp);
          normVals[curIdx] = yh;
          abnVals[curIdx] = yArr[curIdx] - yh;
        }
      }
    } else {
      // Pooled full-sample regression (pedagogical baseline — carries explicit Forward-Looking warning!)
      const validIdxs = [];
      for (let i = 0; i < N; i++) if (Number.isFinite(yArr[i]) && xFitArr[i]) validIdxs.push(i);
      const beta = solveOlsRaw(validIdxs.map((i) => xFitArr[i]), validIdxs.map((i) => yArr[i]), withIntercept);
      if (beta) {
        groupsEstimated = 1;
        for (const i of validIdxs) {
          const xp = withIntercept ? [1, ...xPredArr[i]] : xPredArr[i];
          const yh = dot(beta, xp);
          normVals[i] = yh;
          abnVals[i] = yArr[i] - yh;
        }
      }
    }

    const validAbn = abnVals.filter((v) => v != null && Number.isFinite(v));
    if (!validAbn.length) {
      fail(`Abnormal 指标在当前窗口/分组门槛（scheme=${mode}, minObs=${mode === "industry_year" ? minGrp : minWin}）下无有效估计值，请调小 minGroupObs/window 或检查滞后资产连续性。`);
    }
    const absAbn = validAbn.map(Math.abs);
    const meanAbn = validAbn.reduce((s, v) => s + v, 0) / validAbn.length;
    const sdAbn = validAbn.length > 1 ? Math.sqrt(validAbn.reduce((s, v) => s + (v - meanAbn) ** 2, 0) / (validAbn.length - 1)) : 0;
    const meanAbs = absAbn.reduce((s, v) => s + v, 0) / absAbn.length;
    const sortedAbs = absAbn.slice().sort((a, b) => a - b);

    const outColumns = [...ds.columns, outName, absOutName, normalOutName];
    const augmentedRows = includeAugmentedRows
      ? ds.rows.map((r, i) => ({
          ...r,
          [outName]: abnVals[i] != null ? Number(abnVals[i].toFixed(6)) : "",
          [absOutName]: abnVals[i] != null ? Number(Math.abs(abnVals[i]).toFixed(6)) : "",
          [normalOutName]: normVals[i] != null ? Number(normVals[i].toFixed(6)) : "",
        }))
      : null;

    return {
      model: isKothari ? "Kothari (2005) Performance-Matched Modified Jones" : (isModJones ? "Dechow et al. (1995) Modified Jones Discretionary Accruals" : "Abnormal Residual Estimator"),
      preset: isKothari ? "kothari_jones" : (isModJones ? "modified_jones" : "custom"),
      scheme: mode,
      hasForwardLookingBias: mode === "pooled",
      ...(mode === "pooled" ? {
        forwardLookingWarning: "严重方法论提示：全样本混合回归 (pooled) 使用了 t+1..T 的未来期观测估计斜率参数，存在前视偏差 (Forward-Looking Bias) 且忽略了行业/个体参数时变性；实证主规格请改用 scheme:'industry_year'（分年度-分行业截面）或 scheme:'entity_rolling'（个股固定历史滚动窗口）！",
      } : {}),
      windowGuidance: {
        annualAccounting: "年度财务/盈余管理(DA)：首选分年度-分行业截面回归(industry_year, CSRC制造业取二级代码、其余取一级门类，每行业-年至少10~15家公司)；若做企业时间序列滚动至少需 5–8 年连续历史。",
        quarterlyFundamental: "季频基本面/异常指标：个股向后滚动窗口建议 12–20 个季度（3–5 年，最少 8 季有效观测）。",
        monthlyReturnFactor: "月频收益率/滚动Beta/特质波动：个股向后滚动窗口标准为 36–60 个月（最少 24 个月）。",
        dailyMarketModel: "日频超额收益/市场模型：个股向后滚动估计窗标准为 120–250 个交易日（事件前隔离 [-250, -20] 防止事件污染）。",
      },
      totalRows: N,
      estimatedRows: validAbn.length,
      groupsEstimated,
      groupsSkippedSmallN,
      outputColumn: outName,
      absOutputColumn: absOutName,
      normalOutputColumn: normalOutName,
      summary: {
        n: validAbn.length,
        mean: Number(meanAbn.toFixed(6)),
        sd: Number(sdAbn.toFixed(6)),
        absMean: Number(meanAbs.toFixed(6)),
        absMedian: Number(quantile(sortedAbs, 0.5).toFixed(6)),
        absP90: Number(quantile(sortedAbs, 0.9).toFixed(6)),
      },
      ...(augmentedRows ? { outColumns, augmentedRows } : {}),
    };
  }

  // =========================================================================
  // Teacher Syllabus 1-2-3 A3:
  // Machine Learning Indicator Construction with Strict Zero Forward-Looking (No-FL) Guarantee
  // Chronological Expanding / Rolling Window + Train-Only Z-Score Scaling + Walk-Forward Lambda Tuning (Ridge / LASSO / Elastic-Net)
  // =========================================================================
  function fitPenalizedLinear(Xstd, yTrain, { method = "ridge", lambda = 1.0, alphaL1 = 0.5, maxIter = 120 } = {}) {
    const n = yTrain.length;
    const p = Xstd[0]?.length || 0;
    if (n < 4 || p < 1) return null;
    const yMean = yTrain.reduce((s, v) => s + v, 0) / n;
    const yc = yTrain.map((v) => v - yMean);
    const mLow = String(method || "ridge").toLowerCase();

    if (mLow === "ridge") {
      const G = Array.from({ length: p }, () => Array(p).fill(0));
      const rhs = Array(p).fill(0);
      for (let i = 0; i < n; i++) {
        const xi = Xstd[i];
        for (let a = 0; a < p; a++) {
          rhs[a] += xi[a] * yc[i];
          for (let b = a; b < p; b++) G[a][b] += xi[a] * xi[b];
        }
      }
      const pen = Math.max(1e-6, lambda * n);
      for (let a = 0; a < p; a++) {
        G[a][a] += pen;
        for (let b = 0; b < a; b++) G[a][b] = G[b][a];
      }
      const invG = invert(G);
      return { intercept: yMean, weights: invG.map((r) => dot(r, rhs)) };
    }

    // Coordinate Descent for LASSO (alpha=1) / Elastic-Net (0 < alpha < 1)
    const alpha = mLow === "lasso" ? 1.0 : Math.max(0.05, Math.min(1.0, Number(alphaL1) || 0.5));
    const l1 = lambda * alpha;
    const l2 = lambda * (1 - alpha);
    const w = new Float64Array(p);
    const xNorm2 = new Float64Array(p);
    for (let j = 0; j < p; j++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += Xstd[i][j] * Xstd[i][j];
      xNorm2[j] = s / n;
    }
    const res = Float64Array.from(yc);
    const softThresh = (z, gam) => (z > gam ? z - gam : (z < -gam ? z + gam : 0));
    for (let it = 0; it < maxIter; it++) {
      let maxDelta = 0;
      for (let j = 0; j < p; j++) {
        if (xNorm2[j] < 1e-12) continue;
        const oldW = w[j];
        let rho = 0;
        for (let i = 0; i < n; i++) rho += Xstd[i][j] * (res[i] + oldW * Xstd[i][j]);
        rho /= n;
        const newW = softThresh(rho, l1) / (xNorm2[j] + l2);
        const diff = newW - oldW;
        if (Math.abs(diff) > 1e-12) {
          w[j] = newW;
          for (let i = 0; i < n; i++) res[i] -= diff * Xstd[i][j];
          if (Math.abs(diff) > maxDelta) maxDelta = Math.abs(diff);
        }
      }
      if (maxDelta < 1e-7) break;
    }
    return { intercept: yMean, weights: Array.from(w) };
  }

  function buildMlIndicatorNoFL(dsOrRows, {
    y = "",
    features = [],
    x = [],
    timeCol = "",
    method = "ridge",
    windowScheme = "expanding",
    minTrainPeriods = 2,
    rollingPeriods = 5,
    forecastLag = 1,
    lambdas = [0.02, 0.1, 0.5, 2.0, 8.0],
    outCol = "",
    includeAugmentedRows = true,
  } = {}) {
    const ds = asDataset(dsOrRows);
    const yCol = String(y || "").trim();
    const featCols = [...new Set((Array.isArray(features) && features.length ? features : (Array.isArray(x) ? x : [x])).map((s) => String(s || "").trim()).filter(Boolean))];
    const tmC = timeCol && ds.columns.includes(timeCol)
      ? timeCol
      : (ds.columns.find((c) => /^(?:year|yr|month|date|time|period|accper|年份|期间)$/i.test(c)) || "");
    if (!yCol || !ds.columns.includes(yCol)) fail("机器学习指标构建 (buildMlIndicatorNoFL) 需要有效的训练目标列 y。");
    if (!featCols.length || featCols.some((c) => !ds.columns.includes(c))) fail("机器学习指标构建需要至少 1 个有效的特征列 features/x。");
    if (!tmC) fail("为严格杜绝前视偏差 (Forward-Looking Bias)，机器学习指标构建必须指定时间列 timeCol 以执行时序滚动/扩展训练！");

    const mKind = ["lasso", "l1"].includes(String(method).toLowerCase())
      ? "lasso"
      : (["elastic_net", "elasticnet", "enet"].includes(String(method).toLowerCase()) ? "elastic_net" : "ridge");
    const scheme = String(windowScheme || "expanding").toLowerCase().startsWith("roll") ? "rolling" : "expanding";
    const hLag = Math.max(1, Math.trunc(Number(forecastLag) || 1));
    const minP = Math.max(1, Math.trunc(Number(minTrainPeriods) || 2));
    const rollP = Math.max(minP, Math.trunc(Number(rollingPeriods) || 5));
    const outName = String(outCol || `ml_${mKind}_nofl`).trim();

    // Group row indices strictly chronologically by period
    const byPeriod = new Map();
    for (let i = 0; i < ds.rows.length; i++) {
      const tk = String(ds.rows[i][tmC] ?? "").trim();
      if (!tk) continue;
      if (!byPeriod.has(tk)) byPeriod.set(tk, []);
      byPeriod.get(tk).push(i);
    }
    const sortedPeriods = [...byPeriod.keys()].sort(compareTimeKey);
    if (sortedPeriods.length < minP + hLag) {
      fail(`时间期数不足以执行严格无前视样本外训练（当前共 ${sortedPeriods.length} 期，至少需 minTrainPeriods(${minP}) + forecastLag(${hLag}) 期）。`);
    }

    const extractTrainOnlyScaler = (trainIdxs) => {
      const p = featCols.length;
      const means = new Float64Array(p);
      const sds = new Float64Array(p);
      for (let j = 0; j < p; j++) {
        const vals = [];
        for (const idx of trainIdxs) {
          const v = asNumber(ds.rows[idx][featCols[j]]);
          if (Number.isFinite(v)) vals.push(v);
        }
        const m = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
        const sd = vals.length > 1 ? Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / (vals.length - 1)) : 1;
        means[j] = m;
        sds[j] = sd > 1e-12 ? sd : 1;
      }
      return {
        means,
        sds,
        transformRow(rowIdx) {
          const r = ds.rows[rowIdx];
          return featCols.map((c, j) => {
            const v = asNumber(r[c]);
            return Number.isFinite(v) ? (v - means[j]) / sds[j] : 0; // impute missing strictly with historical train mean (0 in z-score)!
          });
        },
      };
    };

    const predsNoFL = new Array(ds.rows.length).fill(null);
    const oosActual = [], oosPred = [];
    const chosenLambdas = [];
    let lastWeights = new Array(featCols.length).fill(0);

    for (let tIdx = minP + hLag - 1; tIdx < sortedPeriods.length; tIdx++) {
      const trainEnd = tIdx - hLag; // ONLY periods <= t - forecastLag! Zero look-ahead!
      const trainStart = scheme === "rolling" ? Math.max(0, trainEnd - rollP + 1) : 0;
      const trainPeriods = sortedPeriods.slice(trainStart, trainEnd + 1);
      const trainIdxs = [];
      for (const pk of trainPeriods) {
        for (const i of byPeriod.get(pk)) {
          if (Number.isFinite(asNumber(ds.rows[i][yCol]))) trainIdxs.push(i);
        }
      }
      if (trainIdxs.length < Math.max(8, featCols.length + 2)) continue;

      // Chronological walk-forward hyperparameter selection inside historical trainPeriods ONLY
      let bestLambda = lambdas[0] || 0.5;
      if (trainPeriods.length >= 2 && lambdas.length > 1) {
        const valPeriod = trainPeriods[trainPeriods.length - 1];
        const subTrainIdxs = [];
        const subValIdxs = [];
        for (const pk of trainPeriods.slice(0, -1)) {
          for (const i of byPeriod.get(pk)) if (Number.isFinite(asNumber(ds.rows[i][yCol]))) subTrainIdxs.push(i);
        }
        for (const i of byPeriod.get(valPeriod)) if (Number.isFinite(asNumber(ds.rows[i][yCol]))) subValIdxs.push(i);
        if (subTrainIdxs.length >= 6 && subValIdxs.length >= 2) {
          const subScaler = extractTrainOnlyScaler(subTrainIdxs);
          const Xsub = subTrainIdxs.map((i) => subScaler.transformRow(i));
          const ySub = subTrainIdxs.map((i) => asNumber(ds.rows[i][yCol]));
          let bestMse = Infinity;
          for (const lam of lambdas) {
            const fit = fitPenalizedLinear(Xsub, ySub, { method: mKind, lambda: Number(lam) });
            if (!fit) continue;
            let mse = 0;
            for (const vi of subValIdxs) {
              const yh = fit.intercept + dot(fit.weights, subScaler.transformRow(vi));
              const e = asNumber(ds.rows[vi][yCol]) - yh;
              mse += e * e;
            }
            if (mse < bestMse) { bestMse = mse; bestLambda = Number(lam); }
          }
        }
      }
      chosenLambdas.push({ period: sortedPeriods[tIdx], trainSpan: `${trainPeriods[0]}..${trainPeriods.at(-1)}`, lambda: bestLambda, nTrain: trainIdxs.length });

      // Refit on full historical trainIdxs using train-only scaler and freeze to predict period tIdx
      const scaler = extractTrainOnlyScaler(trainIdxs);
      const Xtr = trainIdxs.map((i) => scaler.transformRow(i));
      const yTr = trainIdxs.map((i) => asNumber(ds.rows[i][yCol]));
      const finalFit = fitPenalizedLinear(Xtr, yTr, { method: mKind, lambda: bestLambda });
      if (!finalFit) continue;
      lastWeights = finalFit.weights;

      for (const testIdx of byPeriod.get(sortedPeriods[tIdx])) {
        const xTest = scaler.transformRow(testIdx);
        const yHat = finalFit.intercept + dot(finalFit.weights, xTest);
        predsNoFL[testIdx] = yHat;
        const yTrue = asNumber(ds.rows[testIdx][yCol]);
        if (Number.isFinite(yTrue)) {
          oosActual.push(yTrue);
          oosPred.push(yHat);
        }
      }
    }

    if (!oosPred.length) fail("无前视样本外预测期无有效观测，请检查 y 与时间列取值。");

    const oosMean = oosActual.reduce((s, v) => s + v, 0) / oosActual.length;
    let sseOos = 0, sstDemean = 0, sstZero = 0;
    for (let i = 0; i < oosActual.length; i++) {
      const e = oosActual[i] - oosPred[i];
      sseOos += e * e;
      sstDemean += (oosActual[i] - oosMean) ** 2;
      sstZero += oosActual[i] * oosActual[i];
    }
    const oosR2 = sstDemean > 1e-18 ? 1 - sseOos / sstDemean : 0;
    const oosZeroBenchR2 = sstZero > 1e-18 ? 1 - sseOos / sstZero : 0;

    // Deliberately compute Naive Full-Sample Fit (WITH Forward-Looking leakage) ONLY to quantify how much FL inflates R2!
    const allValidIdxs = [];
    for (let i = 0; i < ds.rows.length; i++) if (Number.isFinite(asNumber(ds.rows[i][yCol]))) allValidIdxs.push(i);
    let naiveFlInSampleR2 = null;
    if (allValidIdxs.length >= 8) {
      const flScaler = extractTrainOnlyScaler(allValidIdxs);
      const Xfl = allValidIdxs.map((i) => flScaler.transformRow(i));
      const yFl = allValidIdxs.map((i) => asNumber(ds.rows[i][yCol]));
      const flFit = fitPenalizedLinear(Xfl, yFl, { method: mKind, lambda: lambdas[0] || 0.05 });
      if (flFit) {
        const ym = yFl.reduce((s, v) => s + v, 0) / yFl.length;
        let sseFl = 0, sstFl = 0;
        for (let i = 0; i < yFl.length; i++) {
          const yh = flFit.intercept + dot(flFit.weights, Xfl[i]);
          sseFl += (yFl[i] - yh) ** 2;
          sstFl += (yFl[i] - ym) ** 2;
        }
        naiveFlInSampleR2 = sstFl > 1e-18 ? Number((1 - sseFl / sstFl).toFixed(5)) : 0;
      }
    }

    const featureImportance = featCols
      .map((c, j) => ({ feature: c, standardizedWeight: Number((lastWeights[j] || 0).toFixed(6)), absWeight: Math.abs(lastWeights[j] || 0), nonZeroSelected: Math.abs(lastWeights[j] || 0) > 1e-8 }))
      .sort((a, b) => b.absWeight - a.absWeight);

    const outColumns = [...ds.columns, outName];
    const augmentedRows = includeAugmentedRows
      ? ds.rows.map((r, i) => ({ ...r, [outName]: predsNoFL[i] != null ? Number(predsNoFL[i].toFixed(6)) : "" }))
      : null;

    return {
      model: `Zero-Forward-Looking ${mKind.toUpperCase()} (${scheme} window)`,
      method: mKind,
      windowScheme: scheme,
      forecastLag: hLag,
      strictlyNoForwardLooking: true,
      antiFlSafeguards: [
        `1. 时序严格因果切分：预测第 t 期指标时，训练集严格截断于 <= t-${hLag} 期，早于首轮训练窗的初始期全部留空（绝不回填样本内拟合值）`,
        "2. 训练集内独立标准化与缺失插补：每个滚动步仅使用历史训练集的均值与标准差做 Z-score 变换，杜绝全样本 fit_transform 泄露未来分布矩",
        "3. 时序步进验证调参 (Walk-Forward Validation)：严禁随机 K-Fold 跨期交叉验证，仅在历史训练集末端期优选惩罚系数 lambda",
      ],
      outputColumn: outName,
      totalRows: ds.rows.length,
      oosPredictedRows: predsNoFL.filter((v) => v != null).length,
      oosNoFlR2: Number(oosR2.toFixed(5)),
      oosZeroBenchmarkR2: Number(oosZeroBenchR2.toFixed(5)),
      naiveFullSampleFlR2: naiveFlInSampleR2,
      flLeakageInflation: naiveFlInSampleR2 != null ? Number((naiveFlInSampleR2 - oosR2).toFixed(5)) : null,
      featureImportance,
      walkForwardSchedule: chosenLambdas,
      ...(augmentedRows ? { outColumns, augmentedRows } : {}),
    };
  }

  globalThis.FinAnalytics = Object.freeze({
    isMissing: missing,
    asNumber,
    parseCSV,
    MARKET_PRESETS,
    pricesFromCSV,
    sampleResearch,
    samplePrices,
    normalizeParams,
    backtest,
    optimize,
    verifySplit,
    generateQuantCode,
    fTail,
    studentTail,
    chiSquareTail,
    normPdf,
    normCdf,
    compareTimeKey,
    jacobiEigenSymmetric,
    eigenvaluesReal,
    tTest,
    olsDiagnostics,
    bartikIV,
    panelRE,
    hausmanTest,
    bpLmTest,
    panelFD,
    xtsum,
    constructFactors,
    tobitReg,
    truncReg,
    multinomialLogit,
    pcaAnalysis,
    mleTripleTest,
    dccGarch,
    acfPacf,
    arimaModel,
    garchFamily,
    volTriplet,
    estimateAbnormalMetric,
    buildMlIndicatorNoFL,
    detectPanelStructure,
    modelCoverage,
    auditDataset,
    regress,
    runBaselineSuite,
    regressIV,
    regressHeterogeneity,
    regressMediation,
    regressLagged,
    runPlacebo,
    eventStudy,
    staggeredDid,
    osterBounds,
    psmMatch,
    entropyBalance,
    famaMacBeth,
    portfolioSort,
    grsTest,
    marketEventStudy,
    garch11,
    cointegration,
    johansenCointegration,
    rddEstimate,
    synthControl,
    fitGLM,
    varAnalysis,
    quantileRegression,
    coxPH,
    panelDynamicGMM,
    portfolioOpt,
    blackLitterman,
    yieldCurve,
    randomizationInference,
    powerMDE,
    factorAttribution,
    formatRegTable,
    timeSeriesAnalysis,
    runResearchCheck,
    generateResearchCode,
  });
})();
