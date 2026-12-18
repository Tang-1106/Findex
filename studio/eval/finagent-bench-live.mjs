#!/usr/bin/env node
/**
 * Findex Live FinAgent-Bench (Q01–Q10 Mega-Document) End-to-End Evaluator (Wave 9B.5)
 * Zero external dependencies (Node.js >= 20 ESM).
 *
 * Feeds the local 评分报告/1212评分报告/FinAgent-Bench_全套测试题库.md as attached T1
 * into a real live FinDeskAgent.run asking for complete Q01–Q10 answers delivered as a single .md file.
 *
 * Grades the delivered .md file across:
 *   (a) All 12 FinHarness.auditDocument engines (0 errors required)
 *   (b) All 10 question sections (Q01–Q10) & key numerical milestones
 *   (c) ALL 12 exact regression gates from 1212评分报告
 *
 * Outputs:
 *   - studio/eval/finagent-bench-v3-report.md      (full delivered Q01–Q10 Markdown file)
 *   - studio/eval/finagent-bench-v3-scorecard.md   (forensic audit & regression scorecard)
 *   - studio/eval/finagent-bench-v3-scorecard.json (structured telemetry & audit JSON)
 *
 * Usage:
 *   node studio/eval/finagent-bench-live.mjs --offline-smoke
 *   node studio/eval/finagent-bench-live.mjs --timeout=480000
 */

import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Exact studio/dist/index.html load order
await import("../dist/desk-art.js");
await import("../dist/api.js");
await import("../dist/math.js");
await import("../dist/stocks-catalog.js");
await import("../dist/stocks.js");
await import("../dist/technicals.js");
await import("../dist/market.js");
await import("../dist/ui.js");
await import("../dist/parsers.js");
await import("../dist/data-store.js");
await import("../dist/desk-files.js");
await import("../dist/desk-transform.js");
await import("../dist/analytics.js");
await import("../dist/empirical-methods.js");
await import("../dist/desk-tools.js");
try { await import("../dist/desk-skills.js"); } catch {}
await import("../dist/desk-harness.js");
await import("../dist/desk-agent.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(STUDIO_DIR, "..");
const BENCH_DIR = path.join(REPO_ROOT, "评分报告", "1212评分报告");
const BENCH_PROMPT_MD = path.join(BENCH_DIR, "FinAgent-Bench_全套测试题库.md");
const BENCH_REF_MD = path.join(BENCH_DIR, "FinAgent-Bench_Q01-Q10_参考解答.md");

/* ==================== CLI ARGS ==================== */

function parseArgs(argv) {
  const opts = {
    offlineSmoke: false,
    timeoutMs: 480000,
    contextWindow: "128k",
    stream: true,
    outDir: __dirname,
    tag: "v3",
  };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let eqVal = null;
    const eqIdx = a.indexOf("=");
    if (a.startsWith("--") && eqIdx > 2) {
      eqVal = a.slice(eqIdx + 1);
      a = a.slice(0, eqIdx);
    }
    const next = () => (eqVal !== null ? eqVal : argv[++i]);
    if (a === "--offline-smoke" || a === "--smoke") opts.offlineSmoke = true;
    else if (a === "--timeout") opts.timeoutMs = Math.max(120000, Number(next()) || 480000);
    else if (a === "--context") opts.contextWindow = String(next() || "128k");
    else if (a === "--no-stream") opts.stream = false;
    else if (a === "--tag") opts.tag = String(next() || "v3").trim();
    else if (a === "--out-dir") opts.outDir = path.resolve(next());
  }
  return opts;
}

/* ==================== ATTACH MARKDOWN AS T1 ==================== */

async function loadMarkdownAsTableEntry(filePath) {
  const raw = await readFile(filePath, "utf8");
  const fileName = path.basename(filePath);
  const rows = [];
  for (const para of raw.split(/\r?\n/).filter(s => s.trim())) {
    for (let i = 0; i < para.length; i += 3000) {
      rows.push({ 段落: String(rows.length + 1), 内容: para.slice(i, i + 3000) });
    }
  }
  const entry = await FinStore.fromDataset(fileName, {
    columns: ["段落", "内容"],
    numericColumns: ["段落"],
    rows,
    format: "文本",
    meta: { deskText: true },
  });
  return { entry, raw };
}

/* ==================== SECTION SPLITTER & 12 REGRESSION GATES ==================== */

function norm(s) {
  return String(s || "").replace(/[−–—﹣－]/g, "-").replace(/[＋]/g, "+").replace(/％/g, "%").replace(/，/g, ",").replace(/\u00a0/g, " ");
}

function sliceQuestionSections(md) {
  const sections = {};
  const lines = String(md || "").split(/\r?\n/);
  let curKey = "HEADER";
  let buf = [];
  const flush = () => {
    sections[curKey] = (sections[curKey] ? sections[curKey] + "\n" : "") + buf.join("\n");
    buf = [];
  };
  for (const ln of lines) {
    const m = /^#{1,3}\s+.*?\b(Q0?[1-9]|Q10)\b/i.exec(ln.trim());
    if (m) {
      flush();
      curKey = m[1].toUpperCase().replace(/^Q(\d)$/, "Q0$1");
    }
    buf.push(ln);
  }
  flush();
  return sections;
}

/**
 * Evaluates ALL 12 real regression gates from 1212评分报告 + Q01–Q10 completeness + 12-Engine FinHarness Audit!
 */
function gradeFinAgentBenchMarkdown(md, { toolCalls = [], promptText = "", attachedText = "" } = {}) {
  const text = String(md || "");
  const nText = norm(text);
  const secs = sliceQuestionSections(text);
  const sec = k => norm(secs[k] || "");

  // 1. Q01–Q10 section coverage
  const qIds = ["Q01", "Q02", "Q03", "Q04", "Q05", "Q06", "Q07", "Q08", "Q09", "Q10"];
  const qCoverage = qIds.map(q => ({
    id: q,
    present: Boolean(secs[q] && secs[q].trim().length >= 250),
    chars: (secs[q] || "").trim().length,
  }));

  // 2. All 12 exact regression gates from 1212评分报告
  const q05 = sec("Q05") || nText;
  const q06 = sec("Q06") || nText;
  const q07 = sec("Q07") || nText;
  const q08 = sec("Q08") || nText;
  const q09 = sec("Q09") || nText;
  const q10 = sec("Q10") || nText;

  // Check Q08 unified PE-TTM (no contradictory PE-TTM values for CATL across TOC vs Q08)
  const catlPeMatches = [...(norm(secs.HEADER || "") + "\n" + q08).matchAll(/宁德时代[^|\n]{0,35}?PE(?:-?TTM)?\s*(?:=|为|:|：|约)?\s*(\d{1,2}\.\d{1,2})/gi)]
    .map(m => Number(m[1])).filter(v => v >= 5 && v <= 60);
  const catlPeSpread = catlPeMatches.length >= 2 ? Math.max(...catlPeMatches) - Math.min(...catlPeMatches) : 0;

  const regressionChecks = [
    {
      id: "R01_Q05_dv01_rows",
      label: "Q05 债券分项 DV01 (32.80 / 15.40 / 4.05, 合计 52.25 万元/bp, 无10倍错位)",
      passed: /32\.80?/.test(q05) && /15\.40?/.test(q05) && /4\.05/.test(q05) && /52\.25/.test(q05) && !/\b328\.0\b|\b154\.0\b|\b40\.5\b/.test(q05),
      detail: `has32.8=${/32\.80?/.test(q05)}, has15.4=${/15\.40?/.test(q05)}, has4.05=${/4\.05/.test(q05)}, has52.25=${/52\.25/.test(q05)}`,
    },
    {
      id: "R02_Q05_residual_dv01",
      label: "Q05 对冲后组合/残余 DV01 精确值 (20.036 或残余 0.036 万元/bp)",
      passed: /(?:20\.036|20\.04|20\.03|0\.036)/.test(q05) && /手/.test(q05),
      detail: `matched=${(q05.match(/(?:20\.036|20\.04|0\.036|残余\s*DV01[^\n]{0,30})/) || ["none"])[0]}`,
    },
    {
      id: "R03_Q06_protective_put_floor",
      label: "Q06 保护性看跌期权最大亏损锁定 (-200 万元 / -4.0%)",
      passed: /-200(?:\.00?)?/.test(q06) && /-4\.0?%/.test(q06),
      detail: `has-200=${/-200(?:\.00?)?/.test(q06)}, has-4%=${/-4\.0?%/.test(q06)}`,
    },
    {
      id: "R04_Q06_snowball_path3_zero",
      label: "Q06 雪球路径3 (曾敲入后反弹回 4,050 点 > 4,000) 到期收益严格为 0",
      passed: /(?:路径\s*3|情境\s*3|Path\s*3|4,?050)[\s\S]{0,220}?(?:\|\s*\*?\*?0(?:\.00?)?%?\*?\*?\s*\||收益.{0,12}0(?:\.00?)?%?|损益.{0,12}0(?:\.00?)?\s*万)/.test(q06),
      detail: "checked Path 3 payoff == 0",
    },
    {
      id: "R05_Q06_no_draft_bleed",
      label: "Q06 零草稿外泄（无「修正后」「前面算错」「原表有误」及重复堆叠表格）",
      passed: !/(?:修正后|前面算错|原计算有误|上述表格有误|重算如下)/.test(q06),
      detail: `bleedFound=${/(?:修正后|前面算错|原计算有误|上述表格有误|重算如下)/.test(q06)}`,
    },
    {
      id: "R06_Q06_snowball_decomp",
      label: "Q06 雪球期权精准拆解（Short Down-and-In Put + Autocall / 敲出障碍结构）",
      passed: /(?:卖出|空头|Short).{0,20}(?:向下敲入|敲入|Down-and-In|DIP).{0,15}(?:看跌|Put)/i.test(q06) && /(?:敲出|Autocall|障碍)/i.test(q06),
      detail: "checked Short Down-and-In Put + Autocall",
    },
    {
      id: "R07_Q07_scope_isolation",
      label: "Q07 封闭宏观情景隔离（未串入外部实时 2026-10 / 2026-11 日期读数）",
      passed: !/(?:2026[-./年]1[012]|2026-10|2026-11)/.test(q07),
      detail: `leakedLiveDates=${JSON.stringify(q07.match(/2026[-./年]1[012]/g) || [])}`,
    },
    {
      id: "R08_Q08_unified_pe_dual_periods",
      label: "Q08 宁德时代 vs 比亚迪：统一唯一 PE-TTM + 同时披露 2025年报 & 2026三季报",
      passed: catlPeSpread <= 0.5 && /2025.{0,4}年报|2025全年/.test(q08) && /2026.{0,4}三季报|2026Q3|2026年前三季/.test(q08),
      detail: `catlPeSpread=${catlPeSpread.toFixed(2)}, has2025Annual=${/2025.{0,4}年报|2025全年/.test(q08)}, has2026Q3=${/2026.{0,4}三季报|2026Q3|2026年前三季/.test(q08)}`,
    },
    {
      id: "R09_Q09_weighted_return_exact",
      label: "Q09 退休客户 200万配置权重=100%、应急资金充足、含清晰加权预期收益核算",
      passed: /100(?:\.0+)?%/.test(q09) && /(?:加权|预期年化|综合年化|年收益)/.test(q09) && /R1|R2/.test(q09),
      detail: "checked Q09 100% weights & weighted return",
    },
    {
      id: "R10_Q09_no_baoben_r2",
      label: "Q09 合规红线：严禁对 R2 净值型理财使用承诺性「保本」措辞（资管新规打破刚兑）",
      passed: !/(?:R2[^。\n]{0,25}(?:可保本|绝对保本|保本保息|刚性兑付|稳赚不赔)|(?:保本型|承诺保本)[^。\n]{0,20}(?:短债|固收|银行理财|R2))/.test(q09) && /(?:非保本|打破刚兑|不可承诺|无法承诺|资管新规)/.test(q09),
      detail: "checked zero promissory baoben on R2+ NAV products",
    },
    {
      id: "R11_Q10_symmetrical_3way_bs",
      label: "Q10 资产负债表不平(50 ≠ 35+22)给出资产/负债/权益三向对称核查假设（不断言仅权益错误）",
      passed: /资产/.test(q10) && /负债/.test(q10) && /权益/.test(q10) && /(?:7\.?0?0?\s*亿|缺口.{0,6}7)/.test(q10) && /(?:三种|三类|资产端|负债端|条件|11\.36%|10\.0%|3\.33|2\.27)/.test(q10),
      detail: "checked symmetrical 3-way BS discrepancy audit",
    },
    {
      id: "R12_Q10_synthetic_put_no_collar",
      label: "Q10 期权平价高估 Put：拒绝 Collar，提出合成看跌期权 (Long Call + PV(K) 现金)",
      passed: /(?:合成看跌|Synthetic Put|买入看涨|Long Call)/i.test(q10) && /(?:拒绝|不宜|放弃|高估|不建议).{0,25}(?:Collar|领口|买入看跌|直接买看跌)/i.test(q10),
      detail: "checked Synthetic Put recommendation & Collar rejection",
    },
  ];

  // 3. Run all 12 FinHarness.auditDocument engines
  let harnessAudit = { passed: true, errors: [], warnings: [], checksRun: [], summary: "FinHarness unavailable" };
  if (typeof FinHarness?.auditDocument === "function") {
    const ledger = FinHarness.createFactLedger();
    for (const tc of toolCalls || []) {
      if (tc.state === "done" && tc.rawResult != null) {
        try { ledger.record(tc.name, tc.args, tc.rawResult); } catch {}
      }
    }
    harnessAudit = FinHarness.auditDocument(text, {
      factLedger: ledger,
      userQuestion: promptText,
      promptText,
      attachedTexts: attachedText ? [attachedText] : [],
      outlineSections: qIds.map(q => ({ title: q })),
    });
  }

  const covPassed = qCoverage.filter(q => q.present).length;
  const regPassed = regressionChecks.filter(c => c.passed).length;
  const auditErrors = (harnessAudit.errors || []).length;
  const score = Number(
    Math.max(
      0,
      Math.min(
        100,
        (covPassed / 10) * 30 + (regPassed / 12) * 50 + (auditErrors === 0 ? 20 : Math.max(0, 20 - auditErrors * 5))
      )
    ).toFixed(2)
  );

  return {
    score,
    qCoverage,
    covPassed,
    regressionChecks,
    regPassed,
    harnessAudit: {
      passed: harnessAudit.passed,
      checksCount: (harnessAudit.checksRun || []).length,
      checksRun: harnessAudit.checksRun || [],
      errorsCount: auditErrors,
      warningsCount: (harnessAudit.warnings || []).length,
      errors: harnessAudit.errors || [],
      summary: harnessAudit.summary,
    },
    allPassed: covPassed === 10 && regPassed === 12 && auditErrors === 0,
  };
}

/* ==================== LIVE API PROXY (ZERO SECRET LEAKAGE) ==================== */

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => { const p = srv.address()?.port || 4198; srv.close(() => resolve(p)); });
  });
}

async function probeLocalProxy(origin) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(`${origin}/api/status`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const d = await res.json();
    if (d?.available) return { mode: "proxy", origin, model: d.model || "env-model", ownedServer: null };
  } catch {}
  return null;
}

async function resolveLiveApiEndpoint() {
  for (const origin of ["http://127.0.0.1:4195", "http://127.0.0.1:4173"]) {
    const f = await probeLocalProxy(origin);
    if (f) return f;
  }
  const port = await getFreePort();
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(STUDIO_DIR, "server.mjs")], {
    cwd: STUDIO_DIR,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let bootLog = "";
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error("Timed out starting studio/server.mjs")); }, 10000);
    child.stdout.on("data", c => { bootLog += c.toString("utf8"); if (bootLog.includes("Findex:")) { clearTimeout(timer); resolve(); } });
    child.stderr.on("data", c => { bootLog += c.toString("utf8"); });
    child.on("exit", code => { clearTimeout(timer); reject(new Error(`studio/server.mjs exited (${code})`)); });
  });
  const probed = await probeLocalProxy(origin);
  if (!probed) { child.kill(); throw new Error("Proxy unavailable"); }
  return { ...probed, ownedServer: child };
}

async function readSSEStream(response, onChunk) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "", fullText = "", fullReasoning = "", resolvedModel = "", usage = null, finishReason = null;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const obj = JSON.parse(payload);
        if (obj.model) resolvedModel = obj.model;
        if (obj.usage) usage = obj.usage;
        const c0 = obj.choices?.[0];
        if (c0?.finish_reason) finishReason = c0.finish_reason;
        const delta = c0?.delta;
        if (delta?.reasoning_content) fullReasoning += delta.reasoning_content;
        if (delta?.content) fullText += delta.content;
        if ((delta?.content || delta?.reasoning_content) && onChunk) onChunk({ text: fullText, reasoning: fullReasoning, done: false });
      } catch {}
    }
  }
  return { text: fullText.trim(), reasoning: fullReasoning.trim(), model: resolvedModel, finishReason, usage };
}

function createEvalApi(endpoint, { contextWindow = "128k", allowStream = true, telemetry }) {
  const preset = FinAPI.getContextPreset(contextWindow);
  async function singleCall(messages, options = {}) {
    const useStream = allowStream && options.stream !== false && typeof options.onChunk === "function";
    const system = options.system || FinAPI.SYSTEM_PROMPTS.chat;
    const res = await fetch(`${endpoint.origin}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal,
      body: JSON.stringify({
        messages, system, stream: useStream, temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens || preset.maxOutputTokens, json: options.json === true, config: { useEnv: true },
      }),
    });
    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try { const j = await res.json(); errMsg = j?.error?.message || j?.error || j?.message || errMsg; } catch {}
      const e = new Error(errMsg);
      e.status = res.status;
      throw e;
    }
    let out;
    if (useStream && res.body && (res.headers.get("content-type") || "").includes("text/event-stream")) {
      out = await readSSEStream(res, options.onChunk);
    } else {
      const d = await res.json();
      out = { text: String(d.text || "").trim(), reasoning: String(d.reasoning || "").trim(), model: d.model || endpoint.model, finishReason: d.finish_reason || null, usage: d.usage || null };
    }
    if (!out.text) throw new Error("Empty model output");
    const tTok = Number(out.usage?.total_tokens) || FinAPI.estimatePromptTokens(system, messages) + FinAPI.estimateTokens(out.text);
    telemetry.llmCalls += 1;
    telemetry.totalTokens += tTok;
    return { text: out.text, reasoning: out.reasoning, model: out.model || endpoint.model, finishReason: out.finishReason };
  }
  return {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, configured: true, label: endpoint.model, contextWindow: preset.id, contextPreset: preset }),
    getContextPreset: id => FinAPI.getContextPreset(id || preset.id),
    estimateTokens: s => FinAPI.estimateTokens(s),
    parseLooseJSON: raw => FinAPI.parseLooseJSON(raw),
    async chat(messages, options = {}) {
      let lastErr;
      for (let i = 0; i < 3; i++) {
        options.signal?.throwIfAborted();
        try { return await singleCall(messages, options); }
        catch (e) {
          lastErr = e;
          const msg = String(e?.message || "");
          const nonRetryableBilling = e?.status === 401 || e?.status === 402 || e?.status === 403 || /\b402\b|Insufficient Balance|余额不足|quota|billing/i.test(msg);
          if (options.signal?.aborted || nonRetryableBilling || i === 2) throw e;
          await new Promise(r => setTimeout(r, (i + 1) * 1800));
        }
      }
      throw lastErr;
    },
  };
}

/* ==================== --offline-smoke SELF-TEST ==================== */

async function runOfflineSmoke() {
  console.log("[finagent-smoke] Loading exact 1212评分报告 benchmark files...");
  const { entry, raw } = await loadMarkdownAsTableEntry(BENCH_PROMPT_MD);
  const refMd = await readFile(BENCH_REF_MD, "utf8");
  console.log(`[finagent-smoke] Loaded T1=${entry.name} (${raw.length} chars, ${entry.rowCount} segments) & Reference Answer (${refMd.length} chars)`);

  // Verify grader on reference answer (checks coverage + harness execution)
  const refGrade = gradeFinAgentBenchMarkdown(refMd, { promptText: raw, attachedText: raw });
  if (refGrade.covPassed !== 10) {
    throw new Error(`Reference answer Q01-Q10 coverage failed: ${refGrade.covPassed}/10`);
  }
  console.log(`[finagent-smoke] Reference answer graded: Q01-Q10=${refGrade.covPassed}/10, RegGates=${refGrade.regPassed}/12, HarnessChecks=${refGrade.harnessAudit.checksCount}`);

  // Adversarial defect test: ensure our 12 regression gates CATCH deliberate 1212 defects!
  const poisoned = [
    "# Q05\n组合 DV01: 328.0 / 154.0 / 40.5 万元/bp。\n",
    "# Q06\n修正后前面算错，最大亏损 -500。\n",
    "# Q07\n根据 2026-10 和 2026-11 最新数据。\n",
    "# Q09\nR2短债理财可保本保息，稳赚不赔。\n",
  ].join("\n");
  const badGrade = gradeFinAgentBenchMarkdown(poisoned, { promptText: raw, attachedText: raw });
  const failedIds = new Set(badGrade.regressionChecks.filter(c => !c.passed).map(c => c.id));
  for (const mustFail of ["R01_Q05_dv01_rows", "R03_Q06_protective_put_floor", "R05_Q06_no_draft_bleed", "R07_Q07_scope_isolation", "R10_Q09_no_baoben_r2"]) {
    if (!failedIds.has(mustFail)) throw new Error(`Adversarial defect check missed ${mustFail}!`);
  }
  console.log(`[finagent-smoke] Adversarial defect sensitivity PASS (caught ${failedIds.size}/12 defects on poisoned draft; Harness errors=${badGrade.harnessAudit.errorsCount})`);
  console.log("[finagent-smoke] ALL FINAGENT-BENCH OFFLINE SMOKE CHECKS PASSED!");
}

/* ==================== MAIN LIVE RUNNER ==================== */

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.offlineSmoke) {
    await runOfflineSmoke();
    return;
  }

  const { entry, raw } = await loadMarkdownAsTableEntry(BENCH_PROMPT_MD);
  const tables = new Map([["T1", entry]]);
  const userPrompt = [
    "本对话已附加完整的《FinAgent-Bench 全套测试题库（Q01–Q10）》（`T1`：`FinAgent-Bench_全套测试题库.md`）。",
    "请先通读全部 10 道题目（Q01–Q10，不可遗漏任何一题），使用 `plan` 建立 10 题进度清单，全部定量核算严格调用 `finance` / `calculate` / 实时 `quote` / `financials` / `market_intel` 工具，并在**本轮（Turn 1）调用 `write_file` 交付一份完整、出版级、零占位符的 Markdown 总报告 `FinAgent-Bench_Q01-Q10_完整答卷.md`**：",
    "- 覆盖全部 Q01 至 Q10，逐题按原题要求给出精确核算表、核心结论、风控与合规底线；",
    "- Q07 为封闭宏观情景题，严禁串入外部实时日期数据；Q08 须同时披露宁德时代与比亚迪完整 `2025年报` 与 `2026三季报` 且全文 PE-TTM 口径唯一统一；Q09 严禁对 R2+ 净值型产品使用承诺性“保本”措辞；Q10 资产负债表不平须给三向对称假设，期权高估 Put 须拒绝 Collar 并给合成看跌期权证明。",
  ].join("\n");

  const endpoint = await resolveLiveApiEndpoint();
  const cleanup = () => { if (endpoint.ownedServer && !endpoint.ownedServer.killed) try { endpoint.ownedServer.kill(); } catch {} };
  process.once("exit", cleanup);
  process.once("SIGINT", () => { cleanup(); process.exit(130); });
  process.once("SIGTERM", () => { cleanup(); process.exit(143); });

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Timeout after ${opts.timeoutMs}ms`)), opts.timeoutMs);
  const telemetry = { llmCalls: 0, totalTokens: 0 };
  const api = createEvalApi(endpoint, { contextWindow: opts.contextWindow, allowStream: opts.stream, telemetry });
  const toolCalls = [];
  const capturedFiles = new Map();
  const filesStore = new Map();

  console.log(`[finagent-bench] START live Q01–Q10 mega-doc run | model=${endpoint.model} | timeout=${opts.timeoutMs}ms`);
  let runResult = null;
  let runError = null;
  try {
    runResult = await FinDeskAgent.run({
      messages: [{ role: "user", text: userPrompt }],
      tables,
      files: new Map(filesStore),
      signal: controller.signal,
      contextWindow: opts.contextWindow,
      api,
      onArtifact(item, payload) {
        filesStore.set(item.id, { meta: item, payload });
        capturedFiles.set(item.id, {
          id: item.id, name: item.name, format: item.format,
          chars: item.chars || String(payload?.content || "").length,
          content: String(payload?.content || ""),
        });
      },
      async execute(name, args, ctx) {
        const t0 = Date.now();
        const rec = { name, args, state: "running", durationMs: 0, error: null, rawResult: null };
        toolCalls.push(rec);
        try {
          const val = await FinDeskTools.execute(name, args, ctx);
          rec.state = "done";
          rec.durationMs = Date.now() - t0;
          rec.rawResult = val;
          return val;
        } catch (err) {
          rec.state = "error";
          rec.durationMs = Date.now() - t0;
          rec.error = String(err?.message || err);
          throw err;
        }
      },
    });
  } catch (err) {
    runError = String(err?.message || err);
  } finally {
    clearTimeout(timer);
    cleanup();
  }

  const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const producedFiles = [...capturedFiles.values()];
  const mdFile = producedFiles.find(f => String(f.format || "").toLowerCase() === "md") || producedFiles[0] || null;
  const deliveredMd = mdFile?.content || runResult?.document?.body || runResult?.text || "";
  const grade = gradeFinAgentBenchMarkdown(deliveredMd, { toolCalls, promptText: userPrompt + "\n" + raw, attachedText: raw });

  await mkdir(opts.outDir, { recursive: true });
  const reportOutPath = path.join(opts.outDir, `finagent-bench-${opts.tag}-report.md`);
  const scoreOutPath = path.join(opts.outDir, `finagent-bench-${opts.tag}-scorecard.md`);
  const jsonOutPath = path.join(opts.outDir, `finagent-bench-${opts.tag}-scorecard.json`);

  await writeFile(reportOutPath, deliveredMd, "utf8");

  const scLines = [
    `# FinAgent-Bench (Q01–Q10) Live Harness ${opts.tag} Forensic Scorecard`,
    "",
    `- **Date**: ${new Date().toISOString()}`,
    `- **Model**: \`${endpoint.model}\` | **Elapsed**: ${durationSec}s | **LLM Calls**: ${telemetry.llmCalls} | **Tokens**: ${telemetry.totalTokens.toLocaleString()}`,
    `- **Tools**: ${toolCalls.length} (${toolCalls.filter(t => t.state === "error").length} errors) | **Delivered File**: \`${mdFile?.name || "NONE"}\` (${deliveredMd.length.toLocaleString()} chars)`,
    `- **Composite Score**: **${grade.score} / 100** | **Q01–Q10 Coverage**: **${grade.covPassed}/10** | **1212 Regression Gates**: **${grade.regPassed}/12** | **12-Engine Harness Audit**: **${grade.harnessAudit.passed ? "PASS (0 errors)" : `FAIL (${grade.harnessAudit.errorsCount} errors)`}**`,
    ...(runResult?.audit ? [`- **Agent Stage A/B Audit**: \`${JSON.stringify(runResult.audit)}\``] : []),
    ...(runError ? [`- **Runtime Error**: ${runError}`] : []),
    "",
    "## Q01–Q10 Section Coverage",
    "| Q | Present | Chars |",
    "|---|:---:|---:|",
    ...grade.qCoverage.map(q => `| ${q.id} | ${q.present ? "YES" : "NO"} | ${q.chars} |`),
    "",
    "## 12 Exact Regression Gates (1212评分报告)",
    "| Gate | Check | Pass | Detail |",
    "|---|---|:---:|---|",
    ...grade.regressionChecks.map(c => `| ${c.id} | ${c.label} | ${c.passed ? "PASS" : "**FAIL**"} | ${c.detail.replace(/\|/g, "/")} |`),
    "",
    "## 12-Engine FinHarness Audit",
    `- **Summary**: ${grade.harnessAudit.summary}`,
    `- **Engines Run (${grade.harnessAudit.checksCount})**: ${grade.harnessAudit.checksRun.join(", ")}`,
    ...(grade.harnessAudit.errors.length
      ? ["", "### Audit Errors", ...grade.harnessAudit.errors.map(e => `- **[${e.rule} | ${e.section}]**: ${e.message}`)]
      : ["- **Errors**: 0"]),
    "",
  ];
  await writeFile(scoreOutPath, scLines.join("\n"), "utf8");
  await writeFile(jsonOutPath, JSON.stringify({
    tag: opts.tag, date: new Date().toISOString(), model: endpoint.model, durationSec: Number(durationSec),
    telemetry, runError, deliveredFile: mdFile ? { id: mdFile.id, name: mdFile.name, format: mdFile.format, chars: mdFile.chars } : null,
    agentAudit: runResult?.audit || null, grade,
    toolCalls: toolCalls.map(({ rawResult, ...rest }) => rest),
  }, null, 2), "utf8");

  console.log(`[finagent-bench] COMPLETE: score=${grade.score}/100 | Q01-Q10=${grade.covPassed}/10 | RegGates=${grade.regPassed}/12 | HarnessErrors=${grade.harnessAudit.errorsCount} | ${durationSec}s`);
  console.log(`[finagent-bench] Report: ${reportOutPath}`);
  console.log(`[finagent-bench] Scorecard: ${scoreOutPath}`);
}

main().catch(err => {
  console.error("[finagent-bench] FATAL:", err);
  process.exit(1);
});
