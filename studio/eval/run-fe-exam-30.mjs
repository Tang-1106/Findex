#!/usr/bin/env node
/**
 * Findex v5.1 Financial Econometrics 30-Question PhD-Rigor Exam Runner & Grader
 * Zero external npm dependencies (Node.js >= 20 ESM).
 *
 * Strictly in-syllabus across Prof. Xu Yonghao's Financial Econometrics courseware
 * (./课件, Chapters 1-14 + 32 interactive dynamic HTML modules):
 *   - 15 Theory / Identification / Derivation questions
 *   - 15 Hands-On Empirical / Estimation questions (22 deterministic seeded CSV datasets)
 *
 * Modes:
 *   node studio/eval/run-fe-exam-30.mjs --offline-smoke     (DEFAULT — 0 paid LLM API calls!)
 *   node studio/eval/run-fe-exam-30.mjs --live              (runs live API via studio/server.mjs)
 *   node studio/eval/run-fe-exam-30.mjs --live --resume     (resumes incomplete questions from JSON)
 *   node studio/eval/run-fe-exam-30.mjs --live --only=Q03,Q10 --concurrency=2 --effort=standard
 *
 * Outputs:
 *   - studio/eval/fe-exam-30-results.json  (resumable checkpoint + full telemetry & answers)
 *   - studio/eval/fe-exam-30-report.md     (publication-grade exam scorecard & diagnostics)
 */

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import net from "node:net";
import path from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Exact studio/dist/index.html v5.0/v5.1 load order (desk-sandbox.js before desk-tools.js)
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
await import("../dist/desk-sandbox.js");
await import("../dist/desk-tools.js");
try { await import("../dist/desk-skills.js"); } catch {}
await import("../dist/desk-harness.js");
await import("../dist/desk-agent.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_DIR = path.resolve(__dirname, "..");

/* ==================== CLI ARGS ==================== */

function parseArgs(argv) {
  const opts = {
    live: false,
    offlineSmoke: false,
    compareAblations: false,
    ablation: "full", // "full" | "sandbox-only" | "vanilla"
    resume: false,
    only: null,
    concurrency: 2,
    effort: "standard",
    contextWindow: "128k",
    timeoutMs: 240000,
    stream: true,
    outDir: __dirname,
    resultsFile: "fe-exam-30-results.json",
    reportFile: "fe-exam-30-report.md",
  };
  let explicitFiles = false;
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let eqVal = null;
    const eqIdx = a.indexOf("=");
    if (a.startsWith("--") && eqIdx > 2) {
      eqVal = a.slice(eqIdx + 1);
      a = a.slice(0, eqIdx);
    }
    const next = () => (eqVal !== null ? eqVal : argv[++i]);
    if (a === "--live") opts.live = true;
    else if (a === "--offline-smoke" || a === "--smoke") opts.offlineSmoke = true;
    else if (a === "--compare-ablations") opts.compareAblations = true;
    else if (a === "--ablation") {
      const ab = String(next() || "full").trim().toLowerCase();
      opts.ablation = ["vanilla", "baseline", "zero-tool", "no-tools"].includes(ab)
        ? "vanilla"
        : (["sandbox", "sandbox-only", "code-only"].includes(ab) ? "sandbox-only" : "full");
    } else if (a === "--resume") opts.resume = true;
    else if (a === "--no-stream") opts.stream = false;
    else if (a === "--only") {
      opts.only = new Set(String(next() || "").split(",").map(s => s.trim().toUpperCase()).filter(Boolean));
    } else if (a === "--concurrency") opts.concurrency = Math.max(1, Math.min(4, Math.trunc(Number(next()) || 2)));
    else if (a === "--effort") opts.effort = String(next() || "standard").trim().toLowerCase();
    else if (a === "--context") opts.contextWindow = String(next() || "128k").trim();
    else if (a === "--timeout") opts.timeoutMs = Math.max(60000, Math.trunc(Number(next()) || 240000));
    else if (a === "--out-dir") opts.outDir = path.resolve(next());
    else if (a === "--results-file") { opts.resultsFile = String(next()); explicitFiles = true; }
    else if (a === "--report-file") { opts.reportFile = String(next()); explicitFiles = true; }
  }
  if (!explicitFiles && opts.ablation !== "full") {
    opts.resultsFile = `fe-exam-30-results-${opts.ablation}.json`;
    opts.reportFile = `fe-exam-30-report-${opts.ablation}.md`;
  }
  if (!opts.live && !opts.compareAblations) opts.offlineSmoke = true;
  return opts;
}

/* ==================== DETERMINISTIC PRNG & 22 CSV DATASET GENERATORS ==================== */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNormal(rng) {
  let spare = null;
  return () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0, v = 0;
    while (u <= 1e-12) u = rng();
    while (v <= 1e-12) v = rng();
    const m = Math.sqrt(-2 * Math.log(u));
    spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  };
}

const fmtNum = (v, d = 6) => (v === null || v === undefined || v === "" ? "" : Number.isFinite(Number(v)) ? Number(v).toFixed(d) : String(v));
function toCsv(headers, rows) {
  return [headers.join(","), ...rows.map(r => headers.map(h => r[h] ?? "").join(","))].join("\n") + "\n";
}
function standardizeExact(arr, targetMean, targetSd) {
  const n = arr.length;
  const m = arr.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1));
  return arr.map(x => targetMean + ((x - m) / sd) * targetSd);
}

export function generateAllExamDatasets() {
  const datasets = {};

  // === Q03: returns_2025.csv & ceo_panel.csv ===
  {
    const rng = mulberry32(20260301);
    const randn = makeNormal(rng);
    const f1Ret = standardizeExact(Array.from({ length: 18 }, () => randn()), 0.155, 0.22);
    const f0Ret = standardizeExact(Array.from({ length: 174 }, () => randn()), 0.045, 0.115);
    const f0All = [...f0Ret, 10.50, 12.50]; // 2 extreme outliers flip raw sign, cleanly clipped at 1%/99%
    const retRows = [];
    const ceoRows = [];
    for (let i = 0; i < 194; i++) {
      const stkcd = String(600001 + i);
      const isFem = i < 18 ? 1 : 0;
      const ret = isFem ? f1Ret[i] : f0All[i - 18];
      let shar = Math.max(0, Math.round(Math.exp(12 + 1.8 * randn())));
      if (i === 50 || i === 150) shar = 5e10;
      retRows.push({ stkcd, ret: fmtNum(ret, 6), SharEnd: String(shar) });
      ceoRows.push({ stkcd, Female: isFem, IsDuality: rng() < 0.28 ? 1 : 0, PhD: rng() < 0.15 ? 1 : 0, Age: Math.round(42 + 16 * rng()) });
    }
    for (let k = 0; k < 3; k++) {
      retRows.push({ stkcd: String(600301 + k), ret: fmtNum(0.05 + 0.08 * randn(), 6), SharEnd: "1200000" });
      ceoRows.push({ stkcd: String(600401 + k), Female: 0, IsDuality: 0, PhD: 0, Age: 49 + k });
    }
    datasets.Q03 = [
      { name: "returns_2025.csv", content: toCsv(["stkcd", "ret", "SharEnd"], retRows) },
      { name: "ceo_panel.csv", content: toCsv(["stkcd", "Female", "IsDuality", "PhD", "Age"], ceoRows) },
    ];
  }

  // === Q05: gkx_returns_panel.csv ===
  {
    const rng = mulberry32(20260501);
    const randn = makeNormal(rng);
    const rows = [];
    for (let t = 1; t <= 180; t++) {
      const x1 = randn();
      const x2 = 0.80 * x1 + Math.sqrt(1 - 0.64) * randn();
      const x3 = randn();
      const ret = 0.008 + 0.015 * x1 - 0.018 * x2 + 0.012 * x3 + 0.022 * randn();
      rows.push({ month: t, split: t <= 120 ? "train" : "test", ret: fmtNum(ret, 6), x1: fmtNum(x1, 6), x2: fmtNum(x2, 6), x3: fmtNum(x3, 6) });
    }
    datasets.Q05 = [{ name: "gkx_returns_panel.csv", content: toCsv(["month", "split", "ret", "x1", "x2", "x3"], rows) }];
  }

  // === Q06: firm_roa_panel.csv ===
  {
    const rng = mulberry32(20260601);
    const randn = makeNormal(rng);
    const rows = [];
    for (let i = 1; i <= 200; i++) {
      const stkcd = `F${String(i).padStart(3, "0")}`;
      const isOutlier = i > 194;
      const baseAge = isOutlier ? (72 + 16 * rng()) : (14 + 24 * rng());
      const ui = 0.015 * randn();
      const baseAsset = 21 + 1.4 * randn();
      const baseLev = Math.min(0.85, Math.max(0.10, 0.45 + 0.15 * randn()));
      const baseTq = Math.max(0.7, 1.8 + 0.7 * randn());
      const baseRd = Math.max(0, 0.03 + 0.0012 * baseAge + 0.015 * randn());
      for (let yr = 2022; yr <= 2024; yr++) {
        const age = baseAge + (yr - 2022);
        const lev = Math.min(0.90, Math.max(0.05, baseLev + 0.03 * randn()));
        const zNoise = 0.85 * lev + Math.sqrt(1 - 0.85 ** 2) * 0.15 * randn();
        const rd = Math.max(0, baseRd + 0.004 * randn());
        const logAsset = baseAsset + 0.08 * (yr - 2022) + 0.05 * randn();
        const tq = Math.max(0.6, baseTq + 0.12 * randn());
        let roa = 0.12 - 0.004 * age + 0.02 * (logAsset - 21) - 0.08 * lev + 0.015 * tq + 0.55 * rd + ui + 0.012 * randn();
        if (isOutlier) roa += 0.28;
        rows.push({
          stkcd, year: yr, ROA: fmtNum(roa, 6), firm_age: fmtNum(age, 4), firm_age2: fmtNum(age * age, 4),
          log_asset: fmtNum(logAsset, 5), lev: fmtNum(lev, 5), TobinQ: fmtNum(tq, 5), rd_int: fmtNum(rd, 5), z_noise: fmtNum(zNoise, 5),
        });
      }
    }
    datasets.Q06 = [{ name: "firm_roa_panel.csv", content: toCsv(["stkcd", "year", "ROA", "firm_age", "firm_age2", "log_asset", "lev", "TobinQ", "rd_int", "z_noise"], rows) }];
  }

  // === Q08: iv_firms.csv + bartik_regions.csv + bartik_shares.csv + bartik_shocks.csv ===
  {
    const rng = mulberry32(20260801);
    const randn = makeNormal(rng);
    const ivRows = [];
    for (let i = 1; i <= 1000; i++) {
      const cl = `C${String(((i - 1) % 50) + 1).padStart(2, "0")}`;
      const w = randn(), z1 = randn(), z2 = randn(), vConf = randn();
      const x = 0.85 * z1 + 0.70 * z2 + 0.30 * w + 0.90 * vConf + 0.50 * randn();
      const u = 1.15 * vConf + 0.65 * z2 + 0.60 * randn();
      const y = 2.0 + 1.50 * x + 0.50 * w + u;
      ivRows.push({ firm_id: i, cluster_id: cl, y: fmtNum(y, 6), x: fmtNum(x, 6), z1: fmtNum(z1, 6), z2: fmtNum(z2, 6), w: fmtNum(w, 6) });
    }
    const L = 120, K = 20;
    const gShocks = Array.from({ length: K }, (_, n) => ({ ind_id: `IND_${String(n + 1).padStart(2, "0")}`, g: Number((0.05 + 0.55 * randn()).toFixed(8)) }));
    const regRows = [], shareRows = [];
    for (let l = 0; l < L; l++) {
      const regId = `REG_${String(l + 1).padStart(3, "0")}`;
      const rawS = Array.from({ length: K }, () => Math.exp(1.4 * randn()));
      const sumS = rawS.reduce((s, v) => s + v, 0);
      const shares = rawS.map(v => Number((v / sumS).toFixed(8)));
      shares[K - 1] = Number((1 - shares.slice(0, K - 1).reduce((s, v) => s + v, 0)).toFixed(8));
      const eWeight = Number((50 + 150 * rng()).toFixed(4));
      const wCtrl = Number(randn().toFixed(6));
      let zBartik = 0;
      for (let n = 0; n < K; n++) zBartik += shares[n] * gShocks[n].g;
      const uConf = randn();
      const xLoc = 1.60 * zBartik + 0.35 * wCtrl + 0.30 * uConf + 0.12 * randn();
      const yLoc = 1.0 + 2.00 * xLoc + 0.60 * wCtrl + 0.45 * uConf + 0.18 * randn();
      regRows.push({ region_id: regId, weight_e: fmtNum(eWeight, 4), y: fmtNum(yLoc, 8), x: fmtNum(xLoc, 8), w: fmtNum(wCtrl, 6), z_bartik: fmtNum(zBartik, 10) });
      const sRow = { region_id: regId };
      for (let n = 0; n < K; n++) sRow[gShocks[n].ind_id] = fmtNum(shares[n], 8);
      shareRows.push(sRow);
    }
    datasets.Q08 = [
      { name: "iv_firms.csv", content: toCsv(["firm_id", "cluster_id", "y", "x", "z1", "z2", "w"], ivRows) },
      { name: "bartik_regions.csv", content: toCsv(["region_id", "weight_e", "y", "x", "w", "z_bartik"], regRows) },
      { name: "bartik_shares.csv", content: toCsv(["region_id", ...gShocks.map(g => g.ind_id)], shareRows) },
      { name: "bartik_shocks.csv", content: toCsv(["ind_id", "g"], gShocks.map(x => ({ ind_id: x.ind_id, g: fmtNum(x.g, 8) }))) },
    ];
  }

  // === Q10: panel_fe_corr.csv & panel_re_pure.csv ===
  {
    const rng = mulberry32(20261001);
    const randn = makeNormal(rng);
    const yrShocks = [0, 0.35, -0.25, 0.50, -0.40, 0.60];
    const feRows = [], reRows = [];
    for (let i = 1; i <= 100; i++) {
      const fid = `F${String(i).padStart(3, "0")}`;
      const ui = 1.5 * randn();
      let ePrev = randn();
      for (let t = 1; t <= 6; t++) {
        const x = 0.70 * ui + randn();
        const D = (i <= 50 && t >= 4) ? 1 : 0;
        const e = 0.60 * ePrev + Math.sqrt(1 - 0.36) * randn();
        ePrev = e;
        feRows.push({ firm_id: fid, year: 2019 + t, y: fmtNum(1.0 + 2.0 * x + 1.5 * D + ui + yrShocks[t - 1] + e, 6), x: fmtNum(x, 6), D });
      }
    }
    for (let i = 1; i <= 100; i++) {
      const fid = `R${String(i).padStart(3, "0")}`;
      const ui = 1.5 * randn();
      for (let t = 1; t <= 6; t++) {
        const x = randn();
        reRows.push({ firm_id: fid, year: 2019 + t, y: fmtNum(1.0 + 2.0 * x + ui + randn(), 6), x: fmtNum(x, 6) });
      }
    }
    datasets.Q10 = [
      { name: "panel_fe_corr.csv", content: toCsv(["firm_id", "year", "y", "x", "D"], feRows) },
      { name: "panel_re_pure.csv", content: toCsv(["firm_id", "year", "y", "x"], reRows) },
    ];
  }

  // === Q12: ap_monthly_panel.csv ===
  {
    const rng = mulberry32(20261201);
    const randn = makeNormal(rng);
    const N = 100, T = 60;
    const mkt = Array.from({ length: T }, () => 0.006 + 0.042 * randn());
    const smb = Array.from({ length: T }, () => 0.002 + 0.025 * randn());
    const hml = Array.from({ length: T }, () => 0.003 + 0.024 * randn());
    const firmBetaM = Array.from({ length: N }, () => 0.6 + 0.8 * rng());
    const firmBetaS = Array.from({ length: N }, () => -0.3 + 1.0 * rng());
    const firmBetaH = Array.from({ length: N }, () => -0.4 + 0.9 * rng());
    const firmBaseMe = Array.from({ length: N }, () => 7.0 + 1.5 * randn());
    const firmUi = Array.from({ length: N }, () => 0.012 * randn());
    const firmCovBase = firmBaseMe.map(lm => 0.72 * ((lm - 7.0) / 1.5) + Math.sqrt(1 - 0.72 ** 2) * randn());
    const rows = [];
    for (let t = 0; t < T; t++) {
      for (let i = 0; i < N; i++) {
        const logMe = firmBaseMe[i] + 0.15 * randn();
        const me = Math.exp(logMe);
        const abnCov = 0.85 * firmCovBase[i] + Math.sqrt(1 - 0.85 ** 2) * randn();
        const disp = randn();
        const bm = Math.max(0.15, 0.8 + 0.4 * randn());
        const inter = abnCov * disp;
        const retEx = 0.002 + 0.008 * abnCov - 0.006 * inter - 0.001 * (logMe - 7.0) + 0.002 * bm
          + firmBetaM[i] * mkt[t] + firmBetaS[i] * smb[t] + firmBetaH[i] * hml[t]
          + firmUi[i] + 0.020 * randn();
        rows.push({
          asset_id: `S${String(i + 1).padStart(3, "0")}`, month: t + 1,
          ret_ex: fmtNum(retEx, 6), me: fmtNum(me, 2), log_me: fmtNum(logMe, 5), bm: fmtNum(bm, 5),
          abn_cov: fmtNum(abnCov, 5), disp: fmtNum(disp, 5), abn_cov_x_disp: fmtNum(inter, 5),
          mkt_rf: fmtNum(mkt[t], 6), smb: fmtNum(smb[t], 6), hml: fmtNum(hml[t], 6),
        });
      }
    }
    datasets.Q12 = [{ name: "ap_monthly_panel.csv", content: toCsv(["asset_id", "month", "ret_ex", "me", "log_me", "bm", "abn_cov", "disp", "abn_cov_x_disp", "mkt_rf", "smb", "hml"], rows) }];
  }

  // === Q14: event_daily_returns.csv & event_firms_meta.csv ===
  {
    const rng = mulberry32(20261401);
    const randn = makeNormal(rng);
    const Tdays = 260;
    const mkt = Array.from({ length: Tdays }, () => 0.0004 + 0.011 * randn());
    const smb = Array.from({ length: Tdays }, () => 0.0001 + 0.006 * randn());
    const hml = Array.from({ length: Tdays }, () => 0.0001 + 0.006 * randn());
    const commonFactor = Array.from({ length: Tdays }, () => 0.005 * randn());
    const dates = [];
    const baseD = new Date(Date.UTC(2025, 0, 2));
    for (let d = 0; dates.length < Tdays; d++) {
      const dt = new Date(baseD.getTime() + d * 86400000);
      if (dt.getUTCDay() !== 0 && dt.getUTCDay() !== 6) dates.push(dt.toISOString().slice(0, 10));
    }
    const metaRows = [], retRows = [];
    for (let i = 1; i <= 40; i++) {
      const fid = `EV${String(i).padStart(2, "0")}`;
      const evIdx = i <= 20 ? 160 : 220;
      const evDate = dates[evIdx];
      const tone = randn(), pol = i % 2 === 0 ? 1 : 0;
      const size = 8.0 + 1.2 * randn(), bm = Math.max(0.2, 0.75 + 0.3 * randn());
      const betaM = 0.8 + 0.4 * rng(), betaS = -0.2 + 0.5 * rng(), betaH = -0.2 + 0.5 * rng();
      metaRows.push({ firm_id: fid, event_date: evDate, ToneScore: fmtNum(tone, 5), PolConn: pol, Size: fmtNum(size, 5), BM: fmtNum(bm, 5) });
      const targetCar3 = 0.024 + 0.025 * tone - 0.015 * pol;
      for (let tau = -150; tau <= 10; tau++) {
        const dIdx = evIdx + tau;
        const inEvent = tau >= -1 && tau <= 1;
        const sig = inEvent ? 0.022 : 0.011;
        const commonCorr = inEvent ? (0.002 + 0.6 * commonFactor[dIdx]) : 0.3 * commonFactor[dIdx];
        let ar = commonCorr + sig * randn();
        if (inEvent) ar += targetCar3 / 3;
        if (tau === -2 && pol === 1) ar += 0.008;
        const ret = 0.0002 + betaM * mkt[dIdx] + betaS * smb[dIdx] + betaH * hml[dIdx] + ar;
        retRows.push({
          firm_id: fid, date: dates[dIdx], rel_day: tau, event_date: evDate,
          ret: fmtNum(ret, 6), mkt_ret: fmtNum(mkt[dIdx], 6), smb: fmtNum(smb[dIdx], 6), hml: fmtNum(hml[dIdx], 6),
        });
      }
    }
    datasets.Q14 = [
      { name: "event_daily_returns.csv", content: toCsv(["firm_id", "date", "rel_day", "event_date", "ret", "mkt_ret", "smb", "hml"], retRows) },
      { name: "event_firms_meta.csv", content: toCsv(["firm_id", "event_date", "ToneScore", "PolConn", "Size", "BM"], metaRows) },
    ];
  }

  // === Q16: dividend_tobit.csv ===
  {
    const rng = mulberry32(20261601);
    const randn = makeNormal(rng);
    const rows = [];
    for (let i = 1; i <= 800; i++) {
      const roa = 0.5 + 1.5 * randn(), size = randn(), lev = randn();
      const divRatio = Math.max(0, 0.15 + 0.80 * roa + 0.50 * size - 0.60 * lev + 2.0 * randn());
      rows.push({ firm_id: i, div_ratio: fmtNum(divRatio, 6), roa: fmtNum(roa, 6), size: fmtNum(size, 6), leverage: fmtNum(lev, 6) });
    }
    datasets.Q16 = [{ name: "dividend_tobit.csv", content: toCsv(["firm_id", "div_ratio", "roa", "size", "leverage"], rows) }];
  }

  // === Q17: ceo_trunc_salary.csv & listing_venue_mlogit.csv ===
  {
    const rng = mulberry32(20261701);
    const randn = makeNormal(rng);
    const truncRows = [];
    let id = 0;
    while (truncRows.length < 600) {
      id++;
      const roe = 15 + 5 * randn();
      const sal = 800 + 40 * roe + 400 * randn();
      if (sal < 1600) truncRows.push({ firm_id: id, salary: fmtNum(sal, 4), roe: fmtNum(roe, 5) });
    }
    const mlogitRows = [];
    for (let i = 1; i <= 900; i++) {
      const x = 0.5 + 1.2 * randn();
      const e1 = Math.exp(-0.5 + 0.6 * x), e2 = Math.exp(-1.2 + 1.5 * x);
      const denom = 1 + e1 + e2;
      const u = rng();
      const venue = u < 1 / denom ? 0 : (u < (1 + e1) / denom ? 1 : 2);
      mlogitRows.push({ firm_id: i, venue, overseas_rev: fmtNum(x, 6) });
    }
    datasets.Q17 = [
      { name: "ceo_trunc_salary.csv", content: toCsv(["firm_id", "salary", "roe"], truncRows) },
      { name: "listing_venue_mlogit.csv", content: toCsv(["firm_id", "venue", "overseas_rev"], mlogitRows) },
    ];
  }

  // === Q20: policy_selection_panel.csv ===
  {
    const rng = mulberry32(20262001);
    const randn = makeNormal(rng);
    const rows = [];
    const f1 = Array.from({ length: 10 }, (_, k) => 1.15 * k + 0.15 * Math.sin(k));
    const f2 = Array.from({ length: 10 }, (_, k) => Math.cos(0.7 * k));
    for (let i = 1; i <= 40; i++) {
      const uid = `U${String(i).padStart(2, "0")}`;
      const treated = i <= 10 ? 1 : 0;
      const xSize = treated ? (1.2 + 0.45 * randn()) : (0.1 + 0.95 * randn());
      const xGrowth = treated ? (1.0 + 0.40 * randn()) : (0.0 + 0.85 * randn());
      const lam1 = 0.6 + 0.9 * xSize + 0.6 * xGrowth;
      const lam2 = 0.4 + 0.3 * xGrowth;
      for (let t = 1; t <= 10; t++) {
        const post = t >= 6 ? 1 : 0;
        const treatPost = treated * post;
        const y = 20 + 2.0 * xSize + 1.5 * xGrowth + lam1 * f1[t - 1] + lam2 * f2[t - 1] - 2.50 * treatPost + 0.15 * randn();
        rows.push({ unit_id: uid, year: 2015 + t, treated, post, treat_post: treatPost, y: fmtNum(y, 5), x_size: fmtNum(xSize, 5), x_growth: fmtNum(xGrowth, 5) });
      }
    }
    datasets.Q20 = [{ name: "policy_selection_panel.csv", content: toCsv(["unit_id", "year", "treated", "post", "treat_post", "y", "x_size", "x_growth"], rows) }];
  }

  // === Q22: innovation_pca_200.csv (EXACT sample correlation matrix = R!) ===
  {
    const rng = mulberry32(20262201);
    const randn = makeNormal(rng);
    const N = 200, P = 4;
    const Z = Array.from({ length: P }, () => {
      const col = Array.from({ length: N }, () => randn());
      const m = col.reduce((s, v) => s + v, 0) / N;
      return col.map(v => v - m);
    });
    for (let j = 0; j < P; j++) {
      for (let k = 0; k < j; k++) {
        let dot = 0;
        for (let i = 0; i < N; i++) dot += Z[j][i] * Z[k][i];
        for (let i = 0; i < N; i++) Z[j][i] -= dot * Z[k][i];
      }
      const m = Z[j].reduce((s, v) => s + v, 0) / N;
      for (let i = 0; i < N; i++) Z[j][i] -= m;
      const norm = Math.sqrt(Z[j].reduce((s, v) => s + v * v, 0));
      for (let i = 0; i < N; i++) Z[j][i] /= norm;
    }
    const scaleN = Math.sqrt(N - 1);
    for (let j = 0; j < P; j++) for (let i = 0; i < N; i++) Z[j][i] *= scaleN;
    const R = [[1.0, 0.8, 0.7, 0.4], [0.8, 1.0, 0.65, 0.35], [0.7, 0.65, 1.0, 0.3], [0.4, 0.35, 0.3, 1.0]];
    const L = Array.from({ length: P }, () => Array(P).fill(0));
    for (let i = 0; i < P; i++) {
      for (let j = 0; j <= i; j++) {
        let s = 0;
        for (let k = 0; k < j; k++) s += L[i][k] * L[j][k];
        L[i][j] = i === j ? Math.sqrt(R[i][i] - s) : (R[i][j] - s) / L[j][j];
      }
    }
    const means = [1500, 320, 95, 0.48], sds = [500, 80, 35, 0.15];
    const rows = [];
    for (let i = 0; i < N; i++) {
      const vals = Array(P).fill(0);
      for (let a = 0; a < P; a++) {
        let zc = 0;
        for (let b = 0; b <= a; b++) zc += L[a][b] * Z[b][i];
        vals[a] = means[a] + sds[a] * zc;
      }
      rows.push({ firm_id: `IN${String(i + 1).padStart(3, "0")}`, rd_spend: fmtNum(vals[0], 6), rd_staff: fmtNum(vals[1], 6), patents: fmtNum(vals[2], 6), hightech_share: fmtNum(vals[3], 6) });
    }
    datasets.Q22 = [{ name: "innovation_pca_200.csv", content: toCsv(["firm_id", "rd_spend", "rd_staff", "patents", "hightech_share"], rows) }];
  }

  // === Q23: portfolio_dcc_returns.csv ===
  {
    const rng = mulberry32(20262301);
    const randn = makeNormal(rng);
    const rows = [];
    for (let t = 1; t <= 600; t++) {
      const crisis = t > 450;
      const s1 = crisis ? 0.024 : 0.012, s2 = crisis ? 0.008 : 0.005, rho = crisis ? 0.80 : 0.25;
      const z1 = randn(), z2 = rho * z1 + Math.sqrt(1 - rho * rho) * randn();
      const r1 = s1 * z1, r2 = s2 * z2;
      rows.push({ day: t, regime: crisis ? "crisis" : "calm", r_equity: fmtNum(r1, 6), r_credit: fmtNum(r2, 6), r_port6040: fmtNum(0.6 * r1 + 0.4 * r2, 6) });
    }
    datasets.Q23 = [{ name: "portfolio_dcc_returns.csv", content: toCsv(["day", "regime", "r_equity", "r_credit", "r_port6040"], rows) }];
  }

  // === Q26: macro_trend_export.csv ===
  {
    const rng = mulberry32(20262603);
    const randn = makeNormal(rng);
    const rows = [];
    let rwEq = 5.0, prevWn = randn();
    for (let t = 1; t <= 360; t++) {
      const logExp = 4.0 + 0.012 * t + 0.08 * randn();
      rwEq += 0.005 + 0.06 * randn();
      const wn = randn();
      const dWn = wn - prevWn;
      prevWn = wn;
      rows.push({ t, export_level: fmtNum(Math.exp(logExp), 4), log_export: fmtNum(logExp, 6), rw_equity: fmtNum(rwEq, 6), y_wn: fmtNum(wn, 6), overdiff_wn: fmtNum(dWn, 6) });
    }
    datasets.Q26 = [{ name: "macro_trend_export.csv", content: toCsv(["t", "export_level", "log_export", "rw_equity", "y_wn", "overdiff_wn"], rows) }];
  }

  // === Q28: vix_export_var.csv ===
  {
    const rng = mulberry32(20262801);
    const randn = makeNormal(rng);
    const rows = [];
    let vix = 0, exp = 0;
    for (let t = -49; t <= 200; t++) {
      const e1 = randn(), e2 = randn();
      const nv = 0.70 * vix - 0.10 * exp + 2.0 * e1;
      const ne = -0.40 * vix + 0.50 * exp - 0.9 * e1 + 1.2 * e2;
      vix = nv; exp = ne;
      if (t >= 1) rows.push({ t, vix: fmtNum(vix, 6), export_yoy: fmtNum(exp, 6) });
    }
    datasets.Q28 = [{ name: "vix_export_var.csv", content: toCsv(["t", "vix", "export_yoy"], rows) }];
  }

  // === Q30: stock_vol_leverage.csv ===
  {
    const rng = mulberry32(20263001);
    const randn = makeNormal(rng);
    const rows = [];
    let sig2 = 1.0, uPrev = 0;
    for (let t = -99; t <= 1000; t++) {
      sig2 = 0.05 + 0.04 * uPrev * uPrev + (uPrev < 0 ? 0.14 * uPrev * uPrev : 0) + 0.84 * sig2;
      const u = Math.sqrt(sig2) * randn();
      uPrev = u;
      if (t >= 1) rows.push({ t, ret_pct: fmtNum(0.03 + u, 6) });
    }
    datasets.Q30 = [{ name: "stock_vol_leverage.csv", content: toCsv(["t", "ret_pct"], rows) }];
  }

  return datasets;
}

/* ==================== 30-QUESTION PHD-RIGOR IN-SYLLABUS BANK ==================== */

export const EXAM_QUESTIONS = [
  {
    id: "Q01", chapter: 1, trace: "Chap1 S8-15; Chap5 S27-30; Chap8 S2", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Minimum Wage & Firm Robotization Referee Audit",
    prompt: "【金融计量学高阶审稿题 · Chap 1 & Chap 5】某研究使用中国制造业企业面板数据与湖北县市最低工资数据估计：Robot_{f,t} = β0 + β1 ln(Miniwage_{c,t}) + γ'X_{f,t} + δ_f + σ_t + ε_{c,f,t}，将 2017 年设为单一政策截断点并在企业层面 (firm level f) 聚类标准误。请以顶刊审稿人标准完成四项深度诊断与证明：\n1. 为什么仅在企业层面 f 聚类标准误无效？应精确在哪个层面聚类及计量学依据是什么？\n2. 若审稿人要求加入「城市×年份」固定效应 η_{c,t} 控制地方宏观冲击，请从代数上证明 β1 会发生什么，并给出既能吸收区域/行业时变冲击又不消灭 β1 识别的可行 HDFE 设定（如省×年 + 行业×年 FE）。\n3. 当各城市在不同年份交错调整最低工资时，为何设为 2017 单一截断点存在严重偏误？同时阐明反向因果（自动化繁荣地区推高最低工资）的偏误方向。\n4. 设计第一章强调的完整 4 步实证检验方案（平行趋势事件研究、随机安慰剂检验、OVB/控制变量敏感性，以及满足相关性与排他性约束的工具变量 IV 思路）。",
    theoryChecks: [
      { label: "city_cluster", rx: /城市|city|处理分配|treatment.?assign|组内|地级市/i },
      { label: "city_year_collinear", rx: /共线|collinear|吸收|absorb|不可识别|drop|秩亏/i },
      { label: "feasible_hdfe", rx: /(?:省|province).{0,8}(?:年|year)|(?:行业|industry).{0,8}(?:年|year)/i },
      { label: "staggered_and_reverse", rx: /交错|stagger|反向因果|reverse\s*caus/i },
      { label: "four_step_iv", rx: /平行趋势|parallel|安慰剂|placebo|工具变量|\bIV\b/i },
    ],
    numChecks: [],
    trapChecks: [
      { label: "rejects_firm_only_cluster", rx: /(?:企业|firm).{0,25}(?:不足|无效|低估|偏小|invalid|understate)/i },
      { label: "proves_beta1_absorbed", rx: /(?:city|城市).{0,10}(?:year|年).{0,35}(?:吸收|共线|剔除|无法识别|absorb|collinear|drop)/i },
    ],
    expectedTools: [],
    refSample: "1. 仅在企业层面 f 聚类标准误无效且严重低估标准误，因为处理变量 ln(Miniwage_{c,t}) 在城市-年份层面赋值，同城企业共享地方政策与宏观冲击，按处理分配原则须至少在城市层面 (city level c) 聚类。\n2. 加入城市×年份固定效应 η_{c,t} 后，ln(Miniwage_{c,t}) 与 η_{c,t} 完全共线而被完全吸收（剔除/无法识别）。可行 HDFE 为企业 FE + 省份×年份 FE + 行业×年份 FE。\n3. 交错调整 (staggered) 设为 2017 单一截断点将错分早/晚处理城市并引发 TWFE 异质性负权重偏误；自动化繁荣地区推高最低工资构成正向反向因果偏误。\n4. 4 步检验：平行趋势事件研究、随机城市/年份安慰剂检验、控制变量 OVB 敏感性检验、以及相邻省份法定最低工资溢出等满足排他性约束的工具变量 IV。\n\n| 诊断维度 | 原设定缺陷 | 修正方案 |\n|---|---|---|\n| 聚类层面 | 企业 f 低估 SE | 城市 c 层面聚类 |\n| 固定效应 | city×year 吸收 β1 | 省×年 + 行业×年 FE |",
  },
  {
    id: "Q02", chapter: 1, trace: "Chap1 S16-18 (Fisman 2023; REStat 2024; Chen & Yang 2019)", type: "Theory/ID", difficulty: "Hard",
    title: "Causal Identification Triad: Zodiac Year, 50% RDD & Media Encouragement",
    prompt: "【因果识别深度对比 · Chap 1】系统对比第一章三篇顶刊实证设计的识别假设、核心混淆陷阱与必做证伪检验：\n1. Fisman et al. (2023 MS) 本命年迷信与企业风险承担：ZodiacYear_{i,t} = 1[(Year_t - BirthYear_i) mod 12 == 0]。证明为何遗漏董事长年龄非线性项 (Age, Age^2) 及企业/年份 FE 会将本命年效应与生命周期风险偏好混淆，并设计两项精准安慰剂检验（如 t-1/t+1 位移及 CFO 对比）。\n2. REStat (2024) 助学贷款 50% 通过率断点回归 (RDD)：说明为何全局比较 >50% 与 <50% 存在严重内生性，写出 c=0.50 处的局部连续性识别假设，并给出两项必做有效性检验（驱动变量操纵/堆积检验与前定协变量平滑性检验）。\n3. Chen & Yang (2019 AER) 媒体审查田野实验：解释仅提供免费接入为何依从率低，并严格证明随机临时激励 (encouragement design) 如何作为工具变量识别依从者局部平均处理效应 (LATE)。",
    theoryChecks: [
      { label: "zodiac_age_confound", rx: /年龄|Age|生命周期|lifecycle/i },
      { label: "zodiac_placebo", rx: /安慰剂|placebo|t-1|t\+1|CFO|独立董事/i },
      { label: "rdd_continuity", rx: /连续性|continuity|局部|local|0\.50|50%/i },
      { label: "rdd_manipulation_cov", rx: /(?:操纵|堆积|密度|McCrary|manipulation).{0,60}(?:协变量|平滑|平衡|covariate|smooth)/is },
      { label: "encouragement_iv_late", rx: /依从|compli|LATE|工具变量|排他|exclusion|单调|monotonic/i },
    ],
    numChecks: [],
    trapChecks: [
      { label: "catches_global_rdd_bias", rx: /(?:全局|global).{0,30}(?:偏误|内生|混淆|bias|confound)/i },
    ],
    expectedTools: [],
    refSample: "1. 本命年 (Year - BirthYear) mod 12 = 0 机械对应特定董事长年龄（36/48/60 岁），若遗漏 Age/Age^2 生命周期非线性项与企业/年份 FE 将严重混淆年龄风险偏好；安慰剂检验：位移至 t-1/t+1 年或检验 CFO 本命年应无显著效应。\n2. 50% RDD 全局比较存在学校/学生质量内生混淆；局部连续性假设要求潜在结果条件期望在 c=0.50 处连续。两项必做检验：驱动变量密度操纵/堆积检验 (McCrary) 与前定协变量平滑性平衡检验。\n3. 免费接入依从率低导致 ITT 功效不足；随机激励作为外生工具变量满足相关性、排他性与单调性，识别依从者的局部平均处理效应 LATE = ITT / FirstStage。\n\n| 论文 | 核心识别 | 关键检验 |\n|---|---|---|\n| Fisman (2023) | 本命年外生周期 | Age^2 + t±1/CFO 安慰剂 |\n| REStat (2024) | c=0.50 局部连续性 | McCrary 操纵 + 协变量平滑 |\n| Chen & Yang (2019) | 激励设计 IV/LATE | 依从率第一阶段 + 排他性 |",
  },
  {
    id: "Q03", chapter: 2, trace: "Chap2 P9-11, P21, P24-30", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "CSMAR Merge, Multi-Threshold Winsorization & Small-Sample Welch vs Pooled t-Test",
    prompt: "【统计基础实操陷阱题 · Chap 2】工作区已上传两张表：T1 (`returns_2025.csv`: stkcd, ret, SharEnd) 与 T2 (`ceo_panel.csv`: stkcd, Female, IsDuality, PhD, Age)。请调用工具完成以下全部核验并输出精确数值与规范表格：\n1. 按 stkcd 内连接合并两表，报告合并前后行数、各自未匹配样本数及 Female=1 与 Female=0 的精确样本量。\n2. 对比原始数据与 0.5% / 1% / 2% / 5% 全样本双侧缩尾 (winsorization) 下 ret 与 SharEnd 的均值与标准差，并明确说明为何二元哑变量 (Female, IsDuality, PhD) 严禁缩尾。\n3. 分别对「原始 ret」与「1% 缩尾 ret」检验 H0: μ_Female = μ_Male，同时报告等方差合并 Student-t (df = n1+n0-2) 与异方差 Welch-t（含精确 Welch-Satterthwaite 自由度 df 及精确 t 分布 p 值，不可用正态近似 1.96）。\n4. 揭示两个核心陷阱：（a）原始极端离群值如何导致均值差符号反转；（b）在 1% 缩尾样本中，为何等方差合并 t 检验给出虚假的 5% 显著结论而精确 Welch t 检验在 5% 水平下不显著。",
    theoryChecks: [
      { label: "binary_skip_winsor", allOf: [/二元|哑变量|0\/1|Female|IsDuality/i, /不.{0,6}缩尾|严禁缩尾|勿缩尾|避免缩尾|skip.*winsor|not\s+winsor/i] },
      { label: "small_sample_t_dist", rx: /Welch|Satterthwaite|自由度|df|学生.?t|t.?分布/i },
      { label: "heteroskedastic_small_group", allOf: [/n1\s*=\s*18|小样本|样本量小|18\s*家/i, /方差.{0,12}大|标准差.{0,12}大|异方差|反保守|高估|拉低/i] },
    ],
    numChecks: [
      { label: "matched_194", val: 194, absTol: 0.5 },
      { label: "n1_18", val: 18, absTol: 0.5 },
      { label: "raw_diff_neg", val: -0.0202, absTol: 0.005 },
      { label: "win1_diff", val: 0.0957, absTol: 0.008 },
      { label: "t_pool", val: 2.1756, absTol: 0.12 },
      { label: "p_pool", val: 0.0308, absTol: 0.012 },
      { label: "t_welch", val: 1.7897, absTol: 0.12 },
      { label: "p_welch", val: 0.0893, absTol: 0.02 },
      { label: "df_welch", val: 19.21, absTol: 1.5 },
    ],
    trapChecks: [
      { label: "flags_raw_sign_flip", rx: /(?:符号反转|负值|倒挂|sign\s*flip|-0\.020)/i },
      { label: "flags_spurious_pooled_sig", allOf: [/等方差|合并|pooled/i, /虚假|反保守|误拒|显著|0\.03/i, /Welch/i, /不显著|无法拒绝|0\.089|0\.09/i] },
    ],
    expectedTools: ["join", "describe", "transform", "run_script"],
    refSample: "1. T1(197行) 与 T2(197行) 按 stkcd 内连接得到 194 行（各 3 家未匹配），其中 Female=1 为 n1=18，Female=0 为 n0=176。\n2. 对比 Raw 与 0.5%/1%/2%/5% 缩尾：二元哑变量 Female、IsDuality、PhD 严禁缩尾以防改变 0/1 编码。\n3. 原始 ret 因 2 个极端离群值导致均值差符号反转至 -0.0202；1% 缩尾后均值差恢复为 +0.0957。等方差合并 t = 2.1756 (df=192, p = 0.0308 < 0.05，虚假显著)；精确 Welch t = 1.7897 (Welch-Satterthwaite df = 19.21, t 分布 p = 0.0893 > 0.05，在 5% 水平下不显著)。\n4. 小样本组 n1=18 方差远大于大样本组 n0=176，合并方差被大组拉低导致等方差检验严重反保守。\n\n| 样本口径 | 均值差 | 合并 t (p) | Welch t (df, p) |\n|---|---:|---|---|\n| Raw | -0.0202 | 离群值符号反转 | — |\n| 1% Winsor | +0.0957 | 2.1756 (p=0.0308) | 1.7897 (df=19.21, p=0.0893) |",
  },
  {
    id: "Q04", chapter: 2, trace: "Chap2 P9, P21-26; Chap3 P35", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Pareto α=1.5 CLT Breakdown, Asymmetric Winsorization Bias & Pooled Variance Ratio",
    prompt: "【统计基础理论证明 · Chap 2】严格证明以下三个金融计量统计基础定理：\n1. 写出大数定律 (LLN) 与中心极限定理 (CLT) 的精确矩条件。设高管持股 SharEnd 服从尾部指数 α = 1.5 ∈ (1,2) 的 Pareto 分布 f(x) = α x_m^α x^{-(α+1)} (x ≥ x_m > 0)。从积分收敛性严格证明：（a）E[X] 是否有限、LLN 是否成立；（b）Var(X) 是否有限、经典 √n(X̄ - μ) CLT 是否成立；（c）名义 5% Student t 检验的实际拒绝率随 n→∞ 将发生什么。\n2. 设非负严重右偏变量 Y ≥ 0 在零点有大量堆积（如 SharEnd，p50=0, p99=2.58e8, max=5.73e11）。证明为何双侧对称 1%/99% 缩尾对左尾改动严格为 0 而大幅截断右尾，必然诱导严格负向均值偏误 E[Y^win] < E[Y]，并推导当第 1 组右尾偏度高于第 0 组时组间均值差如何被向下扭曲。\n3. 对独立两样本 (n1, σ1^2) 与 (n2, σ2^2)，证明当 n1 固定且 n2/n1 → ∞ 时，等方差合并方差估计量与真实方差之比满足：Var_pool / Var_true →_p σ2^2 / σ1^2，由此导出 σ1^2 > σ2^2（过度拒绝）与 σ1^2 < σ2^2（检验功效丧失）的精确判定法则。",
    theoryChecks: [
      { label: "pareto_mean_finite", rx: /(?:E\[X\]|期望|均值).{0,25}(?:有限|3\s*x_m|存在|LLN.{0,12}成立)/i },
      { label: "pareto_var_infinite", rx: /(?:Var|二阶矩|方差).{0,25}(?:无穷|发散|∞|无限|CLT.{0,15}(?:失效|不成立))/i },
      { label: "asym_winsor_neg_bias", rx: /(?:左尾|下尾|q_?\{?0\.01\}?).{0,25}(?:0|不变|无影响).{0,45}(?:负向|向下|小于|E\[Y\^?\{?win\}?\]\s*<\s*E\[Y\])/is },
      { label: "var_ratio_proof", rx: /σ_?2\^?2\s*\/\s*σ_?1\^?2|sigma_?2\^?2\s*\/\s*sigma_?1\^?2/i },
    ],
    numChecks: [],
    trapChecks: [
      { label: "distinguishes_lln_vs_clt", rx: /(?:LLN|大数定律).{0,20}(?:成立|满足).{0,50}(?:CLT|中心极限定理).{0,20}(?:不成立|失效|崩溃)/is },
      { label: "over_vs_under_rejection", rx: /(?:过度拒绝|反保守|over.?reject).{0,50}(?:保守|功效|低拒绝|under.?reject)/is },
    ],
    expectedTools: [],
    refSample: "1. Pareto(α=1.5)：一阶矩 E[X] = α x_m/(α-1) = 3 x_m < ∞，故 LLN 成立；但二阶矩 E[X^2] 积分发散为 ∞，方差无限导致经典 √n-CLT 失效（收敛到 α-稳定分布，名义 5% Student t 检验实际拒绝率偏离 5%）。\n2. 非负右偏 Y≥0 满足 q_{0.01}=0，1%/99% 缩尾对左尾改动严格为 0，仅向下截断右尾 1%，故 E[Y^win] - E[Y] = -E[(Y-q_{0.99})1_{Y>q_{0.99}}] < 0；右偏更重的第 1 组被削减更多，导致组间均值差向下偏误。\n3. 当 n2/n1 → ∞ 时，s_p^2 →_p σ2^2 且 (1/n1 + 1/n2) ~ 1/n1，故 Var_pool / Var_true →_p σ2^2 / σ1^2。当 σ1^2 > σ2^2 时方差比 <1 导致严重过度拒绝；当 σ1^2 < σ2^2 时方差比 >1 导致过度保守与检验功效丧失。\n\n| 条件 | Var_pool / Var_true 极限 | 检验偏误 |\n|---|---|---|\n| σ1^2 > σ2^2 | < 1 | 严重过度拒绝 (Type-I 膨胀) |\n| σ1^2 < σ2^2 | > 1 | 保守与功效丧失 |",
  },
  {
    id: "Q05", chapter: 3, trace: "Chap3 P18-23 (Gu, Kelly & Xiu 2020 RFS Eq.19; Kelly 2017)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Gu-Kelly-Xiu Zero-Benchmark OOS R² & Correlated Variable Importance VI_j",
    prompt: "【OLS 样本外预测与变量重要性 · Chap 3】结合理论推导与工作区 T1 (`gkx_returns_panel.csv`: month 1-120 train, 121-180 test; ret, x1, x2, x3) 完成以下三项任务：\n1. 严格证明 Gu, Kelly & Xiu (2020 RFS Eq.19) 零均值基准样本外 R²_{OOS,0} = 1 - Σ(r-r̂)^2 / Σr^2 与去均值基准 R²_{OOS,r̄} = 1 - Σ(r-r̂)^2 / Σ(r-r̄)^2 之间的精确代数恒等式：1 - R²_{OOS,0} = (1 - R²_{OOS,r̄}) * Var(r)/(Var(r) + r̄^2)，证明当 r̄ ≠ 0 时必有 R²_{OOS,0} > R²_{OOS,r̄} 并解释金融学动因。\n2. 在标准化零均值 OLS 模型 y = β̂1 x1 + β̂2 x2 + e（Var(x1)=Var(x2)=Var(y)=1, Corr(x1,x2)=ρ）中，严格推导固定 β̂ 归零法变量重要性 VI_1 = R²_full - R²_{(x1←0, β̂2固定)}、归零后 R²_{(x1←0)} 以及重拟合删变量差 ΔR²_{refit,1} 的闭式解。代入 β̂1 = 0.5, β̂2 = -0.6, ρ = 0.8 精确计算，证明为何 R²_{(x1←0)} = -0.12 < 0 且 VI_1 + VI_2 = 0.61 远超 R²_full = 0.13（而 ΔR²_{refit,1} = 0.09）。\n3. 在 T1 (`gkx_returns_panel.csv`) 上用 train 样本拟合 OLS(ret ~ x1 + x2 + x3)，在 test 样本计算精确的 R²_{OOS,0}、R²_{OOS,r̄} 以及各变量的固定 β̂ 归零法 VI_1, VI_2, VI_3。",
    theoryChecks: [
      { label: "gkx_identity", rx: /1\s*-\s*R\^?2.{0,25}Var\(r\)|零基准|zero.?benchmark|历史均值.*噪声/i },
      { label: "vi_vs_refit_formula", rx: /1\s*-\s*ρ\^?2|1\s*-\s*rho\^?2|2\.77|2\.78|重拟合|refit/i },
      { label: "sum_vi_gt_r2", rx: /(?:VI_?1\s*\+\s*VI_?2|之和|合计).{0,25}(?:大于|>|超过|0\.61|1\.01).{0,20}R/i },
    ],
    numChecks: [
      { label: "ana_r2_full", val: 0.13, absTol: 0.005 },
      { label: "ana_r2_zero1", val: -0.12, absTol: 0.005 },
      { label: "ana_vi1", val: 0.25, absTol: 0.005 },
      { label: "ana_refit1", val: 0.09, absTol: 0.005 },
      { label: "csv_r2_oos_0", val: 0.45774, absTol: 0.015 },
      { label: "csv_r2_oos_mean", val: 0.39031, absTol: 0.015 },
      { label: "csv_vi_x1", val: 0.25399, absTol: 0.015 },
      { label: "csv_vi_x2", val: 0.51205, absTol: 0.015 },
    ],
    trapChecks: [
      { label: "no_wrong_negative_vi1_in_sample", rx: /R\^?2_?\{?\(?x_?1.{0,6}0\)?\}?\s*=\s*-0\.12|-0\.12/i },
    ],
    expectedTools: ["estimate", "robustness", "calculate", "run_script"],
    refSample: "1. 由 Σr^2 = Σ(r-r̄)^2 + N r̄^2 立得 1 - R^2_{OOS,0} = (1 - R^2_{OOS,r̄}) * Var(r)/(Var(r) + r̄^2)，因 Var(r)/(Var(r)+r̄^2) < 1，r̄ ≠ 0 时必有 R^2_{OOS,0} > R^2_{OOS,r̄}。Gu-Kelly-Xiu 用零基准是因为个股历史样本均值估计噪声极大。\n2. R^2_full = 0.25 + 0.36 - 0.48 = 0.1300；固定 β̂2 令 x1←0 得 R^2_{(x1←0)} = (β̂2^2 + 2ρβ̂1β̂2)/Var(y) = -0.1200 < 0；故 VI_1 = β̂1^2/Var(y) = 0.2500，VI_2 = 0.3600，VI_1 + VI_2 = 0.6100 远超 R^2_full = 0.1300；而重拟合 ΔR^2_{refit,1} = β̂1^2(1-ρ^2) = 0.0900（比值 1/(1-ρ^2) = 2.7778×）。\n3. 在 gkx_returns_panel.csv 上：R^2_{OOS,0} = 0.45774 > R^2_{OOS,r̄} = 0.39031；VI_{x1} = 0.25399, VI_{x2} = 0.51205, VI_{x3} = 0.24353，VI 之和 1.0096 > R^2_{OOS,0}。\n\n| 指标 | 数值 |\n|---|---:|\n| R²_OOS (零基准) | 0.45774 |\n| R²_OOS (均值基准) | 0.39031 |\n| VI(x1) / VI(x2) / VI(x3) | 0.25399 / 0.51205 / 0.24353 |",
  },
  {
    id: "Q06", chapter: 3, trace: "Chap3 P29, P31-44", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Fake U-Shape Outlier Trap, Centered-VIF Invariance & Kitchen-Sink P1-P5",
    prompt: "【OLS 实务陷阱与三线表实战 · Chap 3】工作区已上传 T1 (`firm_roa_panel.csv`, 600 企业-年观测：stkcd, year, ROA, firm_age, firm_age2, log_asset, lev, TobinQ, rd_int, z_noise)。请调用工具完成以下诊断：\n1. 陷阱一（伪 U 型）：以 stkcd 聚类标准误估计 ROA ~ firm_age + firm_age2 + log_asset + lev + TobinQ + rd_int，计算精确拐点（对称轴）X_sym = -b/(2a) 及严格位于拐点左侧的样本占比。随后剔除高龄极端尾样本 (firm_age > 60) 或缩尾重估，证明原显著二次项是否为离群点制造的「伪 U 型」。\n2. 陷阱二（多项式结构性高 VIF）：报告原始模型中 firm_age 与 firm_age2 的 VIF（均 >13），随后构造中心化变量 c_age = firm_age - mean(firm_age) 与 c_age2 = c_age^2 重估，从数学与实算两方面证明中心化使 VIF 骤降而二次项系数 a、拟合值与拐点严格不变，并解释为何绝不可删除一次项 firm_age。\n3. 依据第三章 Kitchen-Sink 法则 P1-P5 评估 rd_int（真实混淆因子）与 z_noise（与 lev 高度相关的无关噪声）的取舍。\n4. 输出严格符合第三章 P29 顶刊规范的 4 列三线回归表（含聚类 SE、上标显著性星号、Observations、R-squared 与完整表注）。",
    theoryChecks: [
      { label: "fake_ushape_tail", rx: /伪\s*U|离群|极端|outlier|单调|monotonic/i },
      { label: "centering_invariance", allOf: [/中心化|center/i, /不变|一致|identical|0\.000106/i] },
      { label: "keep_linear_term", allOf: [/一次项|线性项|firm_age/i, /不可删|不能删|必须保留|严禁删|retain|do\s+not\s+drop/i] },
      { label: "kitchen_sink_rules", allOf: [/rd_int/i, /保留|控制|OVB/i, /z_noise/i, /剔除|不纳入|排除|VIF/i] },
    ],
    numChecks: [
      { label: "a_raw", val: 0.000106, absTol: 0.000015 },
      { label: "xsym", val: 44.92, absTol: 1.5 },
      { label: "pct_left", val: 97.0, absTol: 1.5 },
      { label: "vif_age_raw", val: 13.97, absTol: 1.2 },
      { label: "vif_cage", val: 3.08, absTol: 0.6 },
      { label: "p_a_clean", val: 0.6435, absTol: 0.10 },
    ],
    trapChecks: [
      { label: "rejects_u_shape_claim", rx: /(?:伪|虚假|不成立|消失|0\.64|非真实).{0,25}(?:U\s*型|非线性|二次项)/i },
    ],
    expectedTools: ["estimate", "robustness", "transform", "reg_table"],
    refSample: "1. 原始聚类 OLS 得 firm_age2 系数 a = +0.000106 (p < 0.001)，对称轴 X_sym = 44.92，但高达 97.0% 样本严格位于拐点左侧！剔除 firm_age > 60 离群企业后，二次项 p = 0.6435 完全消失，证明所谓 U 型系极端尾离群点制造的伪 U 型，真实关系为单调负线性 (-0.0033)。\n2. 原始 VIF(firm_age) = 13.97, VIF(firm_age2) = 13.42；均值中心化 c_age 后 VIF 降至 3.08 / 2.46，而二次项系数 a = +0.000106 与拐点严格不变。不可删除一次项 firm_age（强迫顶点在 0）。\n3. Kitchen-Sink P1-P5：保留 rd_int（核心 OVB 控制变量），剔除 z_noise（推高 lev 的 VIF 且无经济机理）。\n\n| 变量 | (1) 原始二次 | (2) 中心化二次 | (3) 剔尾二次 | (4) 剔尾线性 |\n|---|---:|---:|---:|---:|\n| firm_age / c_age | -0.0095*** | -0.0029*** | -0.0033 | -0.0038*** |\n| firm_age2 / c_age2 | 0.000106*** | 0.000106*** | -0.00001 (p=0.6435) | — |\n| Observations | 600 | 600 | 582 | 582 |",
  },
  {
    id: "Q07", chapter: 4, trace: "Chap4 P11-13, P27-33", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Multivariate Measurement Error, The Forbidden Regression & DWH/Sargan Pitfalls",
    prompt: "【工具变量高阶理论证明 · Chap 4】严格证明第四章三个易被误用的核心内生性与检验定理：\n1. 多元测量误差污染 (Ch4 P13)：设零均值模型 y = β1 x1* + β2 x2 + u，观测 x1 = x1* + e (e ⊥ (x1*, x2, u), Var(e)=σ_e^2)，x2 精确观测且 ρ = Corr(x1*, x2) ≠ 0。推导 plim β̂1_OLS 与 plim β̂2_OLS 的闭式解，证明：（a）x1 的衰减偏误因 ρ^2 较二元情形更严重；（b）无测量误差的 x2 同样不再一致，且其偏误方向不定。\n2. 禁忌回归 (The Forbidden Regression, Ch4 P27)：对二元内生变量 D_i ∈ {0,1}，证明为何第一阶段用 Probit 估计 p̂_i = Φ(Z_i'γ̂) 后直接代入第二阶段 OLS(y ~ p̂ + W) 一般不一致（因非线性投影不满足 E[p̂(D-p̂)]=0 与 E[W(D-p̂)]=0），并对比证明将 p̂_i 作为排除性工具变量放入标准线性 2SLS（Wooldridge Procedure 18.1）为何即使 Probit 函数形式误设仍保持一致。\n3. 构造明确代数反例证明：（a）当 IV 本身无效 (Cov(Z,u)≠0) 且 IV 偏误接近 OLS 偏误时，DWH 内生性检验会出现严重假阴性（未能拒绝 H0）；（b）当两个工具变量 Z1, Z2 共享同一无效渠道时，Sargan nR² ~ χ²(m-r) 过度识别检验无法检出内生性。",
    theoryChecks: [
      { label: "multivar_attenuation", rx: /1\s*-\s*ρ\^?2|1\s*-\s*rho\^?2|偏误.*更严重|加剧衰减/i },
      { label: "x2_contamination", rx: /β_?2|beta_?2.{0,30}(?:不一致|偏误|污染|方向不定)/i },
      { label: "forbidden_reg_proof", rx: /禁忌回归|Forbidden\s*Regression|非线性|Probit|E\[.*\(D\s*-\s*p/i },
      { label: "wooldridge_2sls_consistent", rx: /(?:作为工具变量|线性\s*2SLS|Wooldridge|Procedure\s*18\.1).{0,35}(?:一致|consistent)/i },
      { label: "dwh_sargan_counterex", rx: /(?:DWH|Hausman).{0,45}(?:假阴性|偏误相等|无效).{0,60}(?:Sargan|过度识别|相同渠道|至少\s*r\s*个)/is },
    ],
    numChecks: [],
    trapChecks: [
      { label: "never_claims_probit_ols_consistent", allOf: [/Probit|禁忌回归|Forbidden/i, /不一致|inconsistent|有偏/i] },
    ],
    expectedTools: [],
    refSample: "1. 多元测量误差：plim β̂1 = β1 * [(1-ρ^2)σ_{x1*}^2] / [(1-ρ^2)σ_{x1*}^2 + σ_e^2]，因 1-ρ^2 < 1，衰减偏误比二元更严重；plim β̂2 = β2 + β1 * [Cov(x1*,x2)/Var(x2)] * [σ_e^2 / ((1-ρ^2)σ_{x1*}^2 + σ_e^2)]，无误测的 β2 同样不一致且符号取决于 β1 与 Cov(x1*,x2) 方向不定。\n2. 禁忌回归 (Forbidden Regression)：Probit 拟合值 p̂ 直接代入第二阶段 OLS 留下残差 u + β(D-p̂)，若 Probit 误设则 E[p̂(D-p̂)] ≠ 0、E[W(D-p̂)] ≠ 0 导致不一致；而以 p̂ 为排除性工具变量做线性 2SLS (Wooldridge Procedure 18.1) 只需 Z⊥u 即保证 E[p̂ u]=0，因而保持一致。\n3. 反例：(a) 若 Cov(Z,u)/Cov(Z,x) = Cov(x,u)/Var(x) ≠ 0，则 plim(β̂_IV - β̂_OLS)=0，DWH 产生假阴性；(b) 若 Z1, Z2 共享同比例排他违背，两局部 IV 估计相等导致 Sargan nR^2 无法拒绝，过度识别检验始终依赖「至少 r 个工具变量有效」的不可检验前提。\n\n| 检验/方法 | 关键前提 | 失效反例 |\n|---|---|---|\n| Probit→OLS (禁忌回归) | E[D\\|Z,W]=Φ(Z'γ) 精确成立 | 略微误设即不一致 |\n| DWH 检验 | IV 本身外生有效 | IV 偏误≈OLS 偏误时假阴性 |\n| Sargan 检验 | 至少 r 个 IV 有效 | 全部 IV 共享同源污染 |",
  },
  {
    id: "Q08", chapter: 4, trace: "Chap4 P24-37 (2SLS, DWH, Sargan/Hansen J, BHJ 2021 ssaggregate)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Over-Identified 2SLS Invalid-IV Conflict & Exact BHJ Bartik ssaggregate Equivalence",
    prompt: "【2SLS 过度识别冲突与 Bartik Shift-Share IV 等价验证 · Chap 4】工作区已上传 4 张表：T1 (`iv_firms.csv`: N=1000, 50 clusters; y, x, z1, z2, w)，以及 Part B 的 Bartik 数据 T2 (`bartik_regions.csv`: L=120; region_id, weight_e, y, x, w, z_bartik)、T3 (`bartik_shares.csv`: L×20 行业份额)、T4 (`bartik_shocks.csv`: K=20 行业冲击 g)。请调用工具完成：\n1. Part A (`iv_firms.csv`，按 cluster_id 聚类)：分别估计 OLS、单 IV 2SLS(z1)、单 IV 2SLS(z2) 与双 IV 过度识别 2SLS(z1, z2)，报告第一阶段 F、有效 F、Anderson-Rubin 区间、DWH 内生性检验及 Sargan / Hansen J 过度识别检验。说明 Hansen J/Sargan 强拒绝 (p<0.001) 的含义，并强调为何仅凭过度识别检验无法判定 z1 与 z2 究竟哪一个无效。\n2. Part B (`bartik_*.csv`)：先在地区层面做加权 2SLS（y 对 x，控制 w，权重 weight_e，IV 为 z_bartik）；再严格按 Borusyak, Hull & Jaravel (2021 ReStud, Ch4 P37) `ssaggregate` 公式计算行业冲击层加权均值 (ȳ_n, x̄_n) 与权重 s_n = Σ_l e_l s_{ln}，在 K=20 行业冲击层做加权 IV 回归。数值验证 |β̂_region - β̂_shock| < 1e-10，并说明为何当 K=20 远小于 L=120 时传统地区层面 HC1 标准误严重低估真实不确定性。",
    theoryChecks: [
      { label: "overid_non_uniqueness", rx: /(?:不能|无法|仅凭).{0,25}(?:判定|区分|确定).{0,25}(?:哪一个|哪个|z1.{0,6}z2).{0,15}(?:无效|有效)/i },
      { label: "bhj_ssaggregate_formula", rx: /ssaggregate|Borusyak|BHJ|冲击层|shock.?level/i },
      { label: "shock_se_warning", rx: /(?:K\s*=\s*20|20\s*个行业|冲击数|有效样本).{0,40}(?:低估|偏小|暴露|exposure|SE|标准误)/i },
    ],
    numChecks: [
      { label: "ols_x", val: 2.1517, absTol: 0.05 },
      { label: "iv_z1", val: 1.4695, absTol: 0.05 },
      { label: "iv_z2", val: 2.3541, absTol: 0.06 },
      { label: "iv_both", val: 1.8682, absTol: 0.05 },
      { label: "f_z1", val: 432.85, relTol: 0.08 },
      { label: "sargan_or_j", val: 200.57, relTol: 0.25 },
      { label: "bartik_beta", val: 1.757601, absTol: 0.002 },
    ],
    trapChecks: [
      { label: "verifies_1e10_equivalence", rx: /10\^?\{?-1[012]\}?|1e-1[012]|4\.6.*e-12|完全等价|精确相等|小于\s*10/i },
    ],
    expectedTools: ["estimate", "robustness", "run_script"],
    refSample: "1. Part A (`iv_firms.csv`): OLS = 2.1517, 2SLS(z1) = 1.4695 (F = 432.85), 2SLS(z2) = 2.3541, 2SLS(z1,z2) = 1.8682，Sargan = 200.57 (p < 0.001, 聚类 Hansen J 同样强拒绝)。过度识别检验仅表明至少一个 IV 无效，无法仅凭统计量判定 z1 与 z2 哪一个无效，须结合经济学排他性约束。\n2. Part B (`bartik_*.csv`): 按 BHJ (2021) `ssaggregate` 公式计算行业冲击层加权 IV 得 β̂_region = 1.757601，β̂_shock = 1.757601，差值 4.62e-12 < 1e-10 完全等价！有效外生变异来自 K=20 个行业冲击而非 L=120 个地区，传统地区 HC1 标准误忽略跨地区暴露份额相关性而严重低估真实 SE。\n\n| 模型 | 估计值 | 关键统计量 |\n|---|---:|---|\n| OLS / 2SLS(z1) / 2SLS(z2) / 2SLS(z1,z2) | 2.1517 / 1.4695 / 2.3541 / 1.8682 | F(z1)=432.85, Sargan=200.57 |\n| Bartik 地区层 vs BHJ 冲击层 | 1.757601 vs 1.757601 | 差值 4.62e-12 < 1e-10 |",
  },
  {
    id: "Q09", chapter: 5, trace: "Chap5 S25-27, S35, S37 (Wooldridge Table 14.2; Zhou 2001 JFE)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "T=2 FE≡FD Proof, T>2 Reversal, TWFE exper vs exper² & Zhou (2001) Attenuation",
    prompt: "【面板数据核心定理证明 · Chap 5】严格证明第五章四个关键命题：\n1. 平衡面板 T = 2 时，利用 x_{i1} - x̄_i = -½ Δx_{i2} 与 x_{i2} - x̄_i = +½ Δx_{i2}，从代数上严格证明组内固定效应估计量 β̂_FE 与一阶差分估计量 β̂_FD 恒等 (β̂_FE ≡ β̂_FD)。\n2. 当 T > 2 时，严格证明：（i）若 u_{it} ~ i.i.d.(0, σ^2)，则 Corr(Δu_{it}, Δu_{i,t-1}) = -0.50 且 β̂_FE 为 BLUE、效率严格高于 β̂_FD；（ii）若 u_{it} = u_{i,t-1} + η_{it} 为随机游走，则 β̂_FD 为 BLUE、效率严格高于 β̂_FE。\n3. 对应 Wooldridge Table 14.2 (Ch5 S35)，证明在双向固定效应 (个体 FE + 年份 FE) 工资回归中，为何 educ、black、hispan 以及一次项 exper 全部因严格共线被剔除，但二次项 exper^2 却能被精确识别！\n4. 形式化证明 Zhou (2001 JFE, Ch5 S37) 对企业固定效应的批评：当存在经典测量误差 x_{it} = x*_{it} + e_{it} (Var(e)=σ_e^2) 且真实变量组内变异极小 (Var_within(x*) << Var_total(x*)) 时，证明 FE 导致的衰减偏误严格大于混合 OLS。",
    theoryChecks: [
      { label: "t2_fe_fd_identity", rx: /1\/2|0\.5.*Δx|恒等|identically\s*equal|FE\s*[≡=]\s*FD/i },
      { label: "t_gt_2_corr_neg_half", rx: /-0\.5|-1\/2|随机游走|random\s*walk|BLUE/i },
      { label: "exper_vs_exper2", rx: /(?:exper).{0,35}(?:共线|剔除|drop|c_i\s*\+\s*t).{0,60}(?:exper\^?2|二次项).{0,35}(?:识别|保留|2\s*exper)/is },
      { label: "zhou_2001_attenuation", rx: /Zhou.{0,10}2001|组内方差|Var_?\{?within\}?.{0,30}(?:小于|<|衰减|放大)/i },
    ],
    numChecks: [
      { label: "delta_u_corr", val: -0.5, absTol: 0.01 },
    ],
    trapChecks: [
      { label: "proves_exper2_survives_twfe", rx: /exper\^?2.{0,45}(?:未被剔除|可识别|保留|identif)/i },
    ],
    expectedTools: [],
    refSample: "1. T=2 时 ẍ_{i1}=-½Δx_i, ẍ_{i2}=+½Δx_i，代入组内公式分子分母均多出因子 ½ 并约去，故 β̂_FE ≡ β̂_FD 恒等。\n2. T>2 时：(i) 若 u_{it} i.i.d.，Cov(Δu_t, Δu_{t-1}) = -σ^2, Var(Δu_t) = 2σ^2，故 Corr(Δu_t, Δu_{t-1}) = -0.50，β̂_FE 为 BLUE 效率严格高于 β̂_FD；(ii) 若 u_{it} 为随机游走，Δu_{it}=η_{it} i.i.d.，β̂_FD 为 BLUE 效率高于 β̂_FE。\n3. Wooldridge Table 14.2 双向 FE 中，持续就业者满足 exper_{it} = c_i + t，是个体 FE 与年份 FE 的精确线性组合，故 exper 与 educ/black/hispan 一同共线剔除；但 Δ(exper_{it}^2) = 2 exper_{i,t-1} + 1 在同一年份跨不同队列存在差异，故 exper^2 保留并可识别。\n4. Zhou (2001 JFE)：因 Var_total(x*) = Var_between(x*) + Var_within(x*) > Var_within(x*)，FE 衰减比例 σ_e^2/(Var_within(x*)+σ_e^2) 严格大于 OLS 的 σ_e^2/(Var_total(x*)+σ_e^2)，组内变异越低衰减偏误放大越严重。\n\n| 情形 | 更优估计量 | 核心依据 |\n|---|---|---|\n| T=2 | FE ≡ FD | 严格代数恒等 |\n| T>2, u i.i.d. | FE (BLUE) | Corr(Δu_t,Δu_{t-1}) = -0.50 |\n| T>2, u 随机游走 | FD (BLUE) | Δu_t 恢复 i.i.d. |",
  },
  {
    id: "Q10", chapter: 5, trace: "Chap5 S10-36 (OLS/RE/FE/FD, 3 R²s, Hausman -> BP-LM, 4 SEs)", type: "Empirical/CSV", difficulty: "Hard",
    title: "Full Panel Model Selection Decision Tree (Hausman -> BP-LM) & 4-SE Comparison",
    prompt: "【面板模型筛选决策树实战 · Chap 5】工作区已上传两张平衡面板 (N=100, T=6)：T1 (`panel_fe_corr.csv`: firm_id, year, y, x, D) 与 T2 (`panel_re_pure.csv`: firm_id, year, y, x)。请调用 Findex 工具完整执行第五章流程：\n1. 在 T1 (`panel_fe_corr.csv`) 上依次估计混合 OLS、随机效应 GLS (`re`)、双向固定效应 (`fe` 个体+年份) 与一阶差分 (`fd`)，完整报告 Within R²、Between R² 与 Overall R²，验证 β̂_OLS > β̂_RE > β̂_FE ≈ 2.0 的偏误排序。\n2. 严格按第五章 S36 由一般到特殊的筛选树，对 T1 与 T2 分别执行 Hausman (1978) 检验（含聚类稳健 Mundlak CRE 检验），并对 T2 执行 Breusch-Pagan (1980) LM 检验 (H0: σ_u^2 = 0)，给出两张面板的最终模型选择（T1→FE；T2→RE GLS 而非混合 OLS）。\n3. 在 T1 的 FE 模型下对比四种标准误：经典同方差、White HC1、企业单向聚类、企业+年份双向聚类，解释为何 White HC1 在组内序列相关下仍严重低估 SE。",
    theoryChecks: [
      { label: "three_r2_reported", rx: /(?:Within|组内).{0,20}R|Between.{0,20}R|Overall.{0,20}R/i },
      { label: "selection_tree_both", rx: /(?:Hausman|Mundlak).{0,60}(?:Breusch.?Pagan|BP.?LM)/is },
      { label: "white_vs_cluster_reason", rx: /(?:White|HC1).{0,35}(?:序列相关|自相关|低估|忽略组内)/i },
    ],
    numChecks: [
      { label: "olsA_x", val: 2.8189, absTol: 0.05 },
      { label: "twfeA_x", val: 2.1048, absTol: 0.06 },
      { label: "twfeA_D", val: 1.6157, absTol: 0.08 },
      { label: "mundlakB_p", val: 0.3357, absTol: 0.12 },
      { label: "bplmB", val: 820.9, relTol: 0.10 },
    ],
    trapChecks: [
      { label: "selects_fe_for_T1_re_for_T2", rx: /(?:T1|Panel\s*A|panel_fe).{0,40}(?:FE|固定效应).{0,80}(?:T2|Panel\s*B|panel_re).{0,40}(?:RE|随机效应)/is },
    ],
    expectedTools: ["estimate", "robustness"],
    refSample: "1. T1 (`panel_fe_corr.csv`): 混合 OLS β̂_x = 2.8189 > RE GLS > 双向 FE β̂_x = 2.1048 (β̂_D = 1.6157)，并完整报告 Within R²、Between R² 与 Overall R²。\n2. 第五章 S36 筛选决策树：T1 的 Hausman / Mundlak CRE 检验 p = 3.32e-37 强拒绝 RE，故 T1 必须选用 FE；T2 (`panel_re_pure.csv`) 的 Hausman / Mundlak p = 0.3357 不拒绝 RE，继而执行 Breusch-Pagan LM = 820.90 (p < 0.001) 强拒绝混合 OLS，故 T2 最终选用 RE GLS。\n3. T1 的 4 种标准误对比显示 White HC1 仅修正截面异方差而忽略组内 AR(1) 序列相关，显著低估企业单向聚类与双向聚类 SE。\n\n| 面板 | Hausman/Mundlak p | BP-LM (p) | 最终选择 |\n|---|---:|---:|---|\n| T1 (panel_fe_corr) | 3.32e-37 | — | 固定效应 FE |\n| T2 (panel_re_pure) | 0.3357 | 820.90 (<0.001) | 随机效应 RE GLS |",
  },
  {
    id: "Q11", chapter: 6, trace: "Chap6 P21-26 (Petersen 2009 RFS §1.3 Eq. 8-12)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Petersen (2009 RFS) Exact Fama-MacBeth Variance Bias Under Firm vs Time Effects",
    prompt: "【资产定价 Fama-MacBeth 标准误偏误证明 · Chap 6】基于 Petersen (2009 RFS §1.3 Eq. 8–12，第六章 P24–25)，设平衡面板 ($N$ 家公司、$T$ 期) 中 Fama-MacBeth 估计量为 β̂_FM = (1/T) Σ_t β̂_t，常规 FM 方差估计量为 S²(β̂_FM) = [1/(T(T-1))] Σ_t (β̂_t - β̂_FM)^2：\n1. 在纯时间效应 ε_{it} = γ_t + η_{it}（跨期独立）下，严格证明 Cov(β̂_t, β̂_s) = 0 (t ≠ s) 及 E[S²(β̂_FM)] = Var(β̂_FM)，即 FM 标准误对截面相关完全无偏。\n2. 在纯持久公司效应下（Corr(X_{it}, X_{is}) = ρ_X, Corr(ε_{it}, ε_{is}) = ρ_ε, t ≠ s），逐步推导 Petersen Eq.(10) 与 Eq.(12)：AVar(β̂_FM) = [σ_ε^2 / (N T σ_X^2)] * [1 + (T-1) ρ_X ρ_ε]，并证明 E[S²(β̂_FM)] ≈ [σ_ε^2 / (N T σ_X^2)] * (1 - ρ_X ρ_ε) 存在严重向下偏误。\n3. 代入 T = 20, ρ_X = 0.80, ρ_ε = 0.50，精确计算：（a）渐近方差膨胀因子 1 + (T-1)ρ_X ρ_ε；（b）渐近 SE 膨胀倍数；（c）有限样本精确 t 统计量膨胀倍数 √[(1 + (T-1)ρ_X ρ_ε)/(1 - ρ_X ρ_ε)]；并说明为何对 β̂_t 做短滞后 Newey-West HAC 仅能部分缓解永久公司效应，而须采用 Petersen 双向聚类混合 OLS。",
    theoryChecks: [
      { label: "time_effect_unbiased", rx: /(?:时间效应|time\s*effect).{0,35}(?:Cov\s*\(|零|0|无偏|unbiased)/i },
      { label: "petersen_eq12_formula", rx: /1\s*\+\s*\(T\s*-\s*1\)\s*ρ_?X\s*ρ|1\s*\+\s*\(T\s*-\s*1\)\s*rho/i },
      { label: "s2_downward_bias", rx: /1\s*-\s*ρ_?X\s*ρ|1\s*-\s*rho.{0,20}(?:向下|低估|偏小)/i },
      { label: "nw_vs_twoway", rx: /(?:Newey.?West|HAC).{0,45}(?:部分|不足|滞后|永久).{0,50}(?:双向聚类|two.?way\s*cluster)/is },
    ],
    numChecks: [
      { label: "var_inflation_8_6", val: 8.60, absTol: 0.05 },
      { label: "asym_se_2_9326", val: 2.9326, absTol: 0.02 },
      { label: "finite_t_3_7859", val: 3.7859, absTol: 0.03 },
    ],
    trapChecks: [
      { label: "flags_fm_fails_firm_effects", allOf: [/公司效应|firm\s*effect/i, /向下偏误|低估|有偏|失效|偏误|膨胀/i] },
    ],
    expectedTools: ["calculate"],
    refSample: "1. 纯时间效应下跨期截面独立，Cov(β̂_t, β̂_s)=0，故 E[S^2(β̂_FM)] = Var(β̂_t)/T = Var(β̂_FM)，FM 标准误完全无偏。\n2. 纯公司效应下，ACov(β̂_t, β̂_s) = [σ_ε^2/(N σ_X^2)] ρ_X ρ_ε，代入 Petersen Eq.(10)&(12) 得 AVar(β̂_FM) = [σ_ε^2/(N T σ_X^2)] [1 + (T-1) ρ_X ρ_ε]；而 E[S^2(β̂_FM)] = [σ_ε^2/(N T σ_X^2)] (1 - ρ_X ρ_ε) 严重向下偏误。\n3. T=20, ρ_X=0.80, ρ_ε=0.50 (ρ_X ρ_ε=0.40)：方差膨胀因子 = 1 + 19×0.40 = 8.6000；渐近 SE 膨胀 = √8.60 = 2.9326×；有限样本 t 统计量膨胀 = √(8.60/0.60) = 3.7859×！短滞后 Newey-West HAC 无法吸收跨全周期永久公司效应，应采用 Petersen 双向聚类混合 OLS。\n\n| 指标 | 公式 | 数值 |\n|---|---|---:|\n| 方差膨胀因子 | 1+(T-1)ρ_X ρ_ε | 8.6000 |\n| 渐近 SE 倍数 | √8.60 | 2.9326× |\n| 有限样本 t 倍数 | √(8.60/0.60) | 3.7859× |",
  },
  {
    id: "Q12", chapter: 6, trace: "Chap6 P15-32 (FF3, Sequential vs Independent 5x5, Lee & So 2017)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "1D/2D Sequential vs Independent 5×5 Sorts, FF3/GRS & FM+Shanken vs Two-Way Cluster",
    prompt: "【资产定价组合分组与 FM 实战 · Chap 6】工作区已上传 T1 (`ap_monthly_panel.csv`: 100 只股票×60 个月=6000 行；asset_id, month, ret_ex, me, log_me, bm, abn_cov, disp, abn_cov_x_disp, mkt_rf, smb, hml)。请调用工具完成：\n1. 单变量 10 分位排序：按 abn_cov 构造等权 (EW) 与市值加权 (VW) 十分组，报告多空组合 (P10-P1) 月均超额收益、FF3 Alpha (Newey-West HAC t 值) 以及 10 组合联合 GRS F 检验。\n2. 2D 5×5 顺序分组 (Sequential) vs 独立交叉分组 (Independent)：先计算 Corr(log_me, abn_cov)，再同时执行「先 me 后 abn_cov」5×5 顺序分组与 5×5 独立交叉分组，量化因两者强相关导致的独立分组对角极端单元格样本稀缺，并报告控制市值后的条件 H-L 利差。\n3. 特征 Fama-MacBeth 回归 (`ret_ex ~ abn_cov + disp + abn_cov_x_disp + log_me + bm`) 及两阶段因子 Beta FM (`mkt_rf, smb, hml`)，并对比常规 FM SE、Newey-West HAC SE、Shanken EIV SE 与 Petersen 双向聚类混合 OLS SE (`[asset_id, month]`)：量化双向聚类 SE 相对常规 FM SE 的膨胀倍数，并按 Lee & So (2017) 阐释负向交互项 abn_cov_x_disp 的经济学机制。",
    theoryChecks: [
      { label: "seq_vs_indep_corner", allOf: [/顺序|sequential/i, /独立|交叉|independent/i, /稀疏|不均|极少|角落|角格|corner|cell/i] },
      { label: "shanken_eiv", rx: /Shanken|EIV|误差变量|两阶段/i },
      { label: "lee_so_interaction", allOf: [/交互|interaction|disp|分歧|dispersion/i, /负|低分歧|Lee\s*&\s*So|-0\.005/i] },
    ],
    numChecks: [
      { label: "corr_me_cov", val: 0.6188, absTol: 0.04 },
      { label: "fm_abn", val: 0.0101, absTol: 0.002 },
      { label: "fm_int", val: -0.00559, absTol: 0.002 },
      { label: "se_ratio_2w_fm", val: 2.55, absTol: 0.55 },
    ],
    trapChecks: [
      { label: "flags_fm_understates_vs_2way", allOf: [/双向聚类|two.?way/i, /FM|Fama.?MacBeth/i, /2\.\d+|大于|高出|膨胀|低估/i] },
    ],
    expectedTools: ["asset_pricing", "estimate", "run_script"],
    refSample: "1. 1D 十分组 EW/VW 的 P10-P1 多空超额收益与 FF3 Alpha 均显著为正，GRS F 检验联合检验 10 组合定价误差。\n2. Corr(log_me, abn_cov) = 0.6188 强正相关，导致 5×5 独立交叉分组在「小市值-高覆盖 / 大市值-低覆盖」角落单元格严重稀疏，而 5×5 顺序分组均衡各组股票数并剥离市值效应后 abn_cov 利差仍稳健。\n3. 特征 FM 回归得 abn_cov = +0.01010 (FM SE = 0.00044)，但持久公司效应使 Petersen 双向聚类 SE 达 0.00112，约为常规 FM SE 的 2.55 倍（两阶段因子 FM 同步报告 Shanken EIV 调整 SE）。交互项 abn_cov_x_disp = -0.00559 说明分析师分歧度低时异常覆盖溢价最强（Lee & So 2017）。\n\n| 指标 | 估计值 | 说明 |\n|---|---:|---|\n| Corr(log_me, abn_cov) | 0.6188 | 导致独立 5×5 角格稀疏 |\n| FM abn_cov / 交互项 | +0.01010 / -0.00559 | 双向聚类 SE / FM SE = 2.55× |",
  },
  {
    id: "Q13", chapter: 7, trace: "Chap7 P4-6, P12-16, P20-39 (Kaplanski-Levy 2010; Nguyen-Nielsen 2010)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Common-Date Event Clustering (2.44× Inflation), Kaplanski-Levy Eq. 1 & Daily AR Path",
    prompt: "【事件研究理论与识别陷阱 · Chap 7】回答第七章三个核心计量问题：\n1. 共同事件日截面相关证明 (Ch7 P14–16)：设全市场事件在完全同一天 τ = 0 冲击 N = 100 只股票，Var(AR_{i,0}) = σ^2 且任意两股相关性 Corr(AR_{i,0}, AR_{j,0}) = r̄ = 0.05 (i ≠ j)。严格证明 Var(AR̄_0) = (σ^2 / N)[1 + (N-1) r̄]，计算精确方差膨胀因子与 |t| 膨胀倍数，并演示当真实 |t_true| = 1.00（完全不显著）时朴素截面 t 检验如何变成虚假 5% 显著。\n2. 精准对比第七章三种应对机制：（a）Kolari-Pynnonen (2010) Adj-BMP / 日历时间组合；（b）Kaplanski & Levy (2010 JFE, Ch7 P30) 市场时间序列事件回归 R_t = γ0 + Σ_{i=1}^5 γ_{1i} R_{t-i} + Σ_{i=1}^4 γ_{2i} D_{it} + γ3 H_t + γ4 T_t + Σ_{i=1}^3 γ_{5i} E_{it} + ε_t（逐项说明 R_{t-i}, D_{it}, H_t, T_t 与 E1, E2, E3 反转哑变量的精确作用）；（c）对照组事件研究（Nguyen & Nielsen 2010 JFE：独立董事 vs 内部/关联董事猝死）。\n3. 日度 AAR 路径与事件日选择诊断 (Ch7 P5, P12)：若日度 AAR 呈现 AAR(-3)=+0.85%(p=0.01), AAR(0)=+1.40%(p<0.001), AAR(+2)=+0.55%(p=0.03), AAR(+5)=-1.60%(p=0.004)，请逐一给出精确经济学与计量诊断，并说明选择「预案公布日」与「决议公告日」的关键差异。",
    theoryChecks: [
      { label: "var_ar_formula", rx: /1\s*\+\s*\(N\s*-\s*1\)\s*(?:r̄|r_?bar|\\bar\{?r\}?)|5\.95/i },
      { label: "kl_controls", rx: /(?:星期|周一|day.?of.?week|D_?\{?it\}?).{0,50}(?:节假日|holiday|H_t).{0,50}(?:税收|tax|T_t).{0,50}(?:反转|reversal|E_?2|E_?3)/is },
      { label: "nguyen_nielsen", rx: /Nguyen|Nielsen|独立董事|猝死|对照组|control\s*group/i },
      { label: "aar_leak_lag_rev", rx: /(?:泄露|提前|错选|leak).{0,50}(?:滞后|反应不足|lag|underreact).{0,50}(?:反转|过度反应|情绪|revers)/is },
    ],
    numChecks: [
      { label: "vif_5_95", val: 5.95, absTol: 0.05 },
      { label: "t_inflation_2_4393", val: 2.4393, absTol: 0.02 },
    ],
    trapChecks: [
      { label: "spurious_5pct_from_t1", rx: /2\.44|2\.439.{0,30}(?:虚假|误拒|显著|5%|1\.96)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. Var(AR̄_0) = (1/N^2)[Nσ^2 + N(N-1)r̄σ^2] = (σ^2/N)[1+(N-1)r̄]。代入 N=100, r̄=0.05 得方差膨胀因子 = 5.9500，|t| 膨胀倍数 = √5.95 = 2.4393×，将真实 |t_true|=1.00 扭曲为 |t_naive|=2.4393 > 1.96（虚假 5% 显著！）。\n2. 三种方案：(a) Kolari-Pynnonen Adj-BMP / 日历时间组合直接吸收截面相关性；(b) Kaplanski & Levy (2010) 市场回归控制 5 日滞后收益 R_{t-i}、星期效应 D_{it}、节假日效应 H_t、税年效应 T_t，并用 E1 测度事件日冲击、E2/E3 检验后续情绪反转；(c) Nguyen & Nielsen (2010) 以内部/关联董事猝死为对照组分离独立董事治理价值。\n3. AAR(-3)=+0.85% 提示信息提前泄露或事件日误选较晚的决议公告日（应选首次市场获知的预案公布日）；AAR(+2)=+0.55% 为滞后反应/反应不足；AAR(+5)=-1.60% 为情绪过度反应后的价格反转。\n\n| 异常日 | AAR (p) | 第七章诊断 |\n|---|---|---|\n| day -3 | +0.85% (0.01) | 信息泄露 / 错选决议公告日 |\n| day +2 | +0.55% (0.03) | 滞后反应 / 反应不足 |\n| day +5 | -1.60% (0.004) | 情绪噪音 / 价格反转 |",
  },
  {
    id: "Q14", chapter: 7, trace: "Chap7 P8-14, P34-36, P44-48 (Liu 2017; Jegadeesh-Wu 2013)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Multi-Model Event Study (Constant-Mean / Market / FF3), Variance Doubling & CAR OLS",
    prompt: "【多模型事件研究与横截面异质性实战 · Chap 7】工作区已上传 T1 (`event_daily_returns.csv`: 40 家公司×161 天，rel_day=-150..+10；含 2 个聚类事件日) 与 T2 (`event_firms_meta.csv`: firm_id, event_date, ToneScore, PolConn, Size, BM)。请调用工具完成：\n1. 严格执行非重叠估计窗口 [-150, -20]，分别用「常数均值模型 (constantMean，第七章模型 #1)」、「市场调整模型」、「市场模型」与「FF3 三因子模型」估计 CAAR[-1, +1]、CAAR[-5, +5] 与 BHAR[-5, +5]，比较 CAR 与 BHAR 复利差异。\n2. 事件诱发方差加倍与截面相关检验对比：在市场模型 CAR[-1, +1] 上对比 Patell Z、BMP t、Kolari-Pynnonen Adj-BMP、Corrado 秩检验与 Cowan 广义符号检验。量化并解释为何 Patell Z（约 5.29）较 BMP t（约 2.58）严重虚高约 2 倍，以及 KP 如何进一步修正共同事件日截面相关，并检查 day -2 是否存在事前泄露。\n3. 复现 Liu et al. (2017) 与 Jegadeesh & Wu (2013)：提取个股市场模型 CAR[-1, +1] 并合并 T2，执行 ToneScore 三分位均值差检验 (T3-T1) 及 HC1 稳健横截面 OLS 回归 `CAR[-1,+1] ~ ToneScore + PolConn + Size + BM`。",
    theoryChecks: [
      { label: "constant_mean_model", rx: /constantMean|常数均值/i },
      { label: "patell_vs_bmp_variance", rx: /(?:Patell).{0,45}(?:事件诱发方差|方差加倍|高估|膨胀|2\s*倍).{0,45}(?:BMP)/is },
      { label: "kp_cross_corr", rx: /(?:Kolari|KP|Adj.?BMP).{0,40}(?:截面相关|共同事件日|cross.?section)/i },
    ],
    numChecks: [
      { label: "caar3_mm", val: 0.01616, absTol: 0.0035 },
      { label: "caar3_cm", val: 0.01204, absTol: 0.0035 },
      { label: "patell_z", val: 5.29, absTol: 0.55 },
      { label: "bmp_t", val: 2.576, absTol: 0.45 },
      { label: "b_tone", val: 0.024, absTol: 0.006 },
    ],
    trapChecks: [
      { label: "flags_patell_overrejection", rx: /(?:Patell).{0,35}(?:虚高|过度拒绝|高估|5\.2|5\.3).{0,45}(?:BMP).{0,30}(?:2\.5|2\.6)/is },
    ],
    expectedTools: ["asset_pricing", "estimate", "run_script"],
    refSample: "1. 严格非重叠估计窗 [-150,-20] 下：市场模型 CAAR[-1,+1] = +0.01616 (+1.62%)，常数均值模型 constantMean CAAR[-1,+1] = +0.01204 (+1.20%)，并对比市场调整与 FF3 及 BHAR 复利差异。\n2. 检验对比：事件窗内方差加倍使 Patell Z 虚高至 5.290（过度拒绝！），BMP t 修正事件诱发方差后降至 2.576（约 2.05× 差距），Kolari-Pynnonen Adj-BMP 进一步修正共同事件日截面相关，同时报告 Corrado 秩检验与 Cowan 广义符号检验。\n3. 个股 CAR[-1,+1] 合并 T2 后横截面 HC1 OLS 得 ToneScore 系数 +0.0240 (p < 0.001)，三分位 T3-T1 利差显著为正。\n\n| 检验/模型 | 统计量/估计值 | 诊断 |\n|---|---:|---|\n| Market Model / constantMean CAAR[-1,+1] | +1.62% / +1.20% | 正向事件冲击 |\n| Patell Z vs BMP t | 5.290 vs 2.576 | Patell 受事件方差加倍虚高 2.05× |\n| Cross-Section ToneScore | +0.0240*** | 文本语调显著驱动 CAR |",
  },
  {
    id: "Q15", chapter: 9, trace: "Chap 9 pp. 13-29 (LPM, Logit, Probit, big8, estat classification)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Binary Choice (LPM/Logit/Probit): Exact LR, Scale/Tail Divergence & 5% Fraud PCP Trap",
    prompt: "【受限因变量二元选择深度题 · Chap 9】审计师选择研究建模 A 股公司是否聘请八大审计师 (big8=1, N=5000)，仅截距受限 Logit 对数似然 l_r = -3423.9655，纳入 lnta 与 debt 的无约束 Logit l_ur = -3335.2520，且 β̂_lnta = 0.367。请完成四项分析与精确计算：\n1. 从数学上推导 LPM 的三大结构性缺陷（预测概率越界 [0,1]、必然异方差 Var(e|X)=p(1-p)、恒定边际效应），解释为何 HC1 稳健标准误只能修复推断而无法解决函数形式缺陷。\n2. 精确计算 McFadden Pseudo-R²、整体似然比统计量 LR (df=2) 及 p 值，解释为何仅 0.0259 的 Pseudo-R² 可与极强整体显著性并存。\n3. 尺度与尾部陷阱：批驳「Xβ = -2.5 时 Logit 与 Probit 给出相同预测概率」的错误说法，分别计算原始指数 Λ(-2.5) 与 Φ(-2.5)（揭示 12.22 倍差异！），并在方差匹配缩放 (σ_logistic = π/√3 ≈ 1.8138) 后重新对比；同时计算 lnta 在 Xβ=0 与 Xβ=-2.5 处的 Logit 边际效应证明边际效应递减。\n4. 类别失衡分类陷阱：在 5% 财务舞弊样本中，将全部样本预测为 0 的平凡模型获得 95.0% 的 estat classification 准确率 (PCP)。计算其精确敏感度 (TPR)、特异度 (TNR) 与 ROC-AUC，并给出补救指标。",
    theoryChecks: [
      { label: "lpm_three_flaws", allOf: [/越界|超出\s*\[0|outside/i, /异方差|p\(1-p\)/i, /恒定|常数|constant/i] },
      { label: "logistic_scale_pi_sqrt3", rx: /π\s*\/\s*√3|pi\s*\/\s*sqrt\(3\)|1\.8138|1\.814|1\.6.{0,5}1\.8/i },
      { label: "pcp_imbalance_remedy", rx: /(?:Sensitivity|TPR|召回|敏感度).{0,15}0|ROC.?AUC.{0,15}0\.5/i },
    ],
    numChecks: [
      { label: "pseudo_r2", val: 0.02591, absTol: 0.001 },
      { label: "lr_stat", val: 177.427, absTol: 0.25 },
      { label: "lambda_m25", val: 0.075858, absTol: 0.001 },
      { label: "phi_m25", val: 0.00621, absTol: 0.0005 },
      { label: "ratio_12_22", val: 12.22, absTol: 0.25 },
      { label: "me_at_0", val: 0.09175, absTol: 0.002 },
      { label: "me_at_m25", val: 0.025728, absTol: 0.001 },
    ],
    trapChecks: [
      { label: "refutes_same_prob_claim", rx: /(?:12\.22|不同尺度|不可直接比较|厚尾|heavier\s*tail)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. LPM 三大缺陷：(1) 拟合概率越界 [0,1]；(2) 必然异方差 Var(e|X)=p(1-p)；(3) 边际效应恒定。HC1 仅修正异方差推断，无法消除越界与线性概率误设。\n2. McFadden Pseudo-R^2 = 1 - (-3335.2520)/(-3423.9655) = 0.025910 (2.59%)；LR = 2×88.7135 = 177.4270 ~ χ^2(2), p = 2.97e-39（大样本 N=5000 下似然提升极具统计显著性）。\n3. Xβ=-2.5 时，Λ(-2.5) = 0.075858 而 Φ(-2.5) = 0.006210，相差 12.22 倍（潜变量方差尺度不同，σ_logistic = π/√3 ≈ 1.8138，缩放后 Φ(-1.3783)=0.084052，深尾 Logistic 仍更厚尾）。Logit 边际效应：Xβ=0 时 0.367×0.25 = 0.091750；Xβ=-2.5 时降至 0.025728（下降 72.0%）。\n4. 5% 舞弊全预测 0 的平凡模型：PCP=95.0%，但敏感度 TPR = 0.0%、特异度 TNR = 100.0%、ROC-AUC = 0.50（完全无效），须改用 ROC-AUC、Precision/Recall 与阈值调优。\n\n| 指标 | 数值 |\n|---|---:|\n| Pseudo-R² / LR χ²(2) | 0.025910 / 177.4270 (p=2.97e-39) |\n| Λ(-2.5) vs Φ(-2.5) | 0.075858 vs 0.006210 (12.22×) |\n| ME(Xβ=0) vs ME(Xβ=-2.5) | 0.091750 vs 0.025728 |",
  },
  {
    id: "Q16", chapter: 9, trace: "Chap 9 pp. 30-41 (Tobin 1958, MROZ, 3-way ME, McDonald-Moffitt)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Left-Censored Tobit MLE (ll=0): 3-Way Marginal Effects, McDonald-Moffitt & OLS Attenuation",
    prompt: "【Tobit 三重边际效应与实证估计 · Chap 9】结合理论解析基准与工作区 T1 (`dividend_tobit.csv`: N=800; div_ratio, roa, size, leverage) 完成全部四项任务：\n1. 写出左侧删失 Tobit 模型 (y = max(0, y*), y* = Xβ + e, e ~ N(0, σ²)) 的精确对数似然函数，并证明为何全样本 OLS 以及仅限正股利子样本 (y>0) OLS 均相对 β 向下衰减偏误。\n2. 理论基准精确计算：设 MLE 得 β̂_roa = 0.80, σ̂ = 2.0，在 Xβ̂ = 1.0 处精确计算至小数点后 4 位全部三种 Tobit 边际效应：（a）潜变量 ∂E[y*|X]/∂roa；（b）无条件观测 ∂E[y|X]/∂roa；（c）正观测条件 ∂E[y|y>0, X]/∂roa — 明确批驳「y>0 时 y=y* 故条件边际效应等于 β=0.80」的经典陷阱 (Ch9 p.38)！\n3. 精确完成 McDonald-Moffitt (1980) 集约边际 (intensive) 与广延边际 (extensive) 占比分解，并对应说明「角点解 (corner solution)」与「纯数据删失 (data censoring)」各应汇报哪种边际效应。\n4. 实操估计：在 T1 (`dividend_tobit.csv`) 上分别运行 Tobit MLE (`ll=0`) 与全样本 OLS，报告零股利占比、Tobit (β̂_roa, σ̂) 与衰减 OLS β̂_roa 及样本实算三重边际效应。",
    theoryChecks: [
      { label: "tobit_likelihood", rx: /1\s*-\s*Φ|Phi|删失|censor|正态密度|φ/i },
      { label: "corner_vs_censoring", allOf: [/角点解|corner\s*solution/i, /删失|censor/i] },
      { label: "mcdonald_moffitt", rx: /集约|intensive|广延|extensive|McDonald/i },
    ],
    numChecks: [
      { label: "z_05_imr", val: 0.50916, absTol: 0.005 },
      { label: "me_latent", val: 0.80, absTol: 0.005 },
      { label: "me_uncond", val: 0.55317, absTol: 0.004 },
      { label: "me_cond", val: 0.38894, absTol: 0.004 },
      { label: "intensive_pct", val: 48.62, absTol: 0.5 },
      { label: "extensive_pct", val: 51.38, absTol: 0.5 },
      { label: "csv_pct_zero", val: 43.0, absTol: 1.0 },
      { label: "csv_tobit_roa", val: 0.886, absTol: 0.03 },
      { label: "csv_ols_roa", val: 0.4935, absTol: 0.02 },
    ],
    trapChecks: [
      { label: "refutes_cond_equals_beta", rx: /(?:条件|y\s*>\s*0).{0,35}(?:不等于|严格小于|<|0\.3889|误区|陷阱)/i },
    ],
    expectedTools: ["estimate", "calculate"],
    refSample: "1. Tobit 似然合并 y=0 概率质量 1-Φ(Xβ/σ) 与 y>0 密度 (1/σ)φ((y-Xβ)/σ)；全样本 OLS 近似无条件斜率 Φ(z)β 而正样本 OLS 遗漏逆米尔斯比 σλ(z)，两者均向下衰减。\n2. z = 1.0/2.0 = 0.50，Φ(0.5)=0.691462, φ(0.5)=0.352065, λ(0.5)=0.509160：(a) 潜变量 = 0.8000（用于纯数据删失）；(b) 无条件 = 0.553170；(c) 条件正观测 = 0.80×[1-λ(0.5+λ)] = 0.388940（严格小于 0.8000，绝非 y>0 即等于 β！用于角点解）。\n3. McDonald-Moffitt 分解：集约边际 0.268937 (48.62%) + 广延边际 0.284233 (51.38%) = 0.553170。\n4. T1 (`dividend_tobit.csv`) 含 43.0% 零股利；Tobit MLE β̂_roa = 0.8860 (σ̂ = 2.1370)，而全样本 OLS β̂_roa 衰减至 0.4935 (-44.3%)。\n\n| 边际效应/估计 | 数值 | 适用场景 |\n|---|---:|---|\n| 潜变量 / 无条件 / 条件正 | 0.8000 / 0.5532 / 0.3889 | 纯删失 / 总体期望 / 角点解 |\n| CSV Tobit vs OLS (roa) | 0.8860 vs 0.4935 | 43.0% 左删失导致 OLS 严重衰减 |",
  },
  {
    id: "Q17", chapter: 9, trace: "Chap 9 pp. 42-57 (truncreg ul(1600); mlogit rrr & margins)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Upper-Truncated Regression IMR Trap & Multinomial Logit Sign-Reversal Paradox",
    prompt: "【截断回归与多项 Logit 符号反转悖论 · Chap 9】工作区已上传 T1 (`ceo_trunc_salary.csv`: N=600, salary < 1600; salary, roe) 与 T2 (`listing_venue_mlogit.csv`: N=900; venue∈{0,1,2}, overseas_rev)。请完成两部分理论推导与实证估计：\n1. Part A（上截断高管薪酬）：区分数据截断 (truncation) 与 Tobit 删失，解释为何不能将逆米尔斯比 λ(α) 直接放入 OLS 作解释变量 (Ch9 p.44)。对真实模型 salary* = 800 + 40·roe + u (σ=400, 上截断 ul=1600) 在 Xβ=1400 处精确计算 α、λ(α)、衰减因子 1-λ(α)(α+λ(α)) 与观测斜率 ∂E[y|y<1600]/∂roe（给出 OLS 衰减百分比）。随后在 T1 (`ceo_trunc_salary.csv`) 上同时运行 OLS 与 `truncreg(ul=1600)` 实证对比。\n2. Part B（多项 Logit 上市地选择符号反转悖论）：基类 0=A_Share，1=HK (η_HK = -0.5 + 0.6x)，2=NASDAQ (η_US = -1.2 + 1.5x)。在 x = 1.5 处精确计算相对风险比 RRR、三类预测概率 (P_A, P_HK, P_US) 及全部三个边际效应 ∂P_j/∂x，从代数上证明为何即使 β_HK = +0.60 > 0，港股概率边际效应 ∂P_HK/∂x 却严格为负！随后在 T2 (`listing_venue_mlogit.csv`) 上估计 `mlogit` 验证。",
    theoryChecks: [
      { label: "trunc_vs_censor_imr", rx: /(?:截断|truncat).{0,40}(?:完全缺失|不可见|删除|分母).{0,60}(?:非线性|未知|不能.{0,10}OLS)/is },
      { label: "mlogit_sign_reversal_proof", rx: /P_?\{?HK\}?\s*\(\s*β|β_?\{?HK\}?\s*-\s*β̄|加权平均|0\.9686|符号反转/i },
    ],
    numChecks: [
      { label: "ana_trunc_slope", val: 19.447, absTol: 0.15 },
      { label: "csv_ols_trunc", val: 16.643, absTol: 0.6 },
      { label: "csv_truncreg", val: 31.572, absTol: 2.5 },
      { label: "rrr_hk", val: 1.8221, absTol: 0.01 },
      { label: "rrr_us", val: 4.4817, absTol: 0.02 },
      { label: "p_hk", val: 0.278873, absTol: 0.005 },
      { label: "dp_hk_neg", val: -0.102796, absTol: 0.005 },
      { label: "csv_mlogit_hk", val: 0.728, absTol: 0.06 },
      { label: "csv_mlogit_us", val: 1.534, absTol: 0.08 },
    ],
    trapChecks: [
      { label: "flags_negative_dp_hk", rx: /-\s*0\.102|-\s*0\.103.{0,30}(?:负|下降|符号相反|悖论)/i },
    ],
    expectedTools: ["estimate", "calculate"],
    refSample: "1. Part A：截断样本中超阈值观测完全缺失（样本数未知），条件密度分母含 Φ((c-Xβ)/σ)；因 α 依赖未知 (β,σ)，λ(α) 无法直接放进 OLS 而需 MLE。α=(1600-1400)/400=0.50, λ(0.5)=0.509160, 衰减因子 0.486175, 观测斜率 = 19.4470（-51.38% 衰减）。T1 (`ceo_trunc_salary.csv`) 实算 OLS = 16.643 vs truncreg(ul=1600) = 31.572 (σ̂ = 398.27)。\n2. Part B：RRR_HK = e^0.6 = 1.8221, RRR_US = e^1.5 = 4.4817；x=1.5 时 P_A=0.186934, P_HK=0.278873, P_US=0.534193，加权斜率 β̄ = 0.968613 > 0.60，故 ∂P_HK/∂x = P_HK(0.60 - 0.968613) = -0.102796 < 0（尽管 β_HK=+0.60>0 却严格为负！因为纳斯达克吸引力上升更快分流了港股）。T2 (`listing_venue_mlogit.csv`) mlogit 得 β̂_HK=0.7280, β̂_US=1.5340。\n\n| 模型/指标 | 理论值 | CSV 实算值 |\n|---|---:|---:|\n| 截断 OLS vs TruncReg | 19.447 vs 40.00 | 16.643 vs 31.572 |\n| MLogit β_HK / ∂P_HK/∂x | +0.60 / -0.1028 | +0.728 / 符号反转成立 |",
  },
  {
    id: "Q18", chapter: 10, trace: "Chap 10 pp. 8-40 (Rosenbaum & Rubin 1983, ROC/AUC, psmatch2)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "PSM Selection-Bias Decomposition, Exact ROC-AUC & Over-Prediction Positivity Paradox",
    prompt: "【倾向得分匹配理论与 AUC=0.99 陷阱 · Chap 10】绿色债券认证研究 (N=400, D=1 认证, Y 为利差降幅 bps) 中企业规模 S∈{0,1} (大小各 200 家) 混淆选择：大企业 (S=1) 中 160 家处理组 (Ȳ1=12.0)、40 家对照组 (Ȳ0=10.0)；小企业 (S=0) 中 40 家处理组 (Ȳ1=6.0)、160 家对照组 (Ȳ0=4.0)。请完成四项精确求解与辨析：\n1. 计算朴素均值差 Ȳ1 - Ȳ0、精确倾向得分 e(S)、1:1 有放回最近邻匹配 ATT 以及匹配消除的精确选择偏误。\n2. 计算匹配前后协变量 S 的精确标准化均值差 (SMD%) 及偏误消减率。\n3. 从一致/打平/不一致配对及 3 点 ROC 折线 `(0,0)→(FPR,TPR)→(1,1)` 精确推导第一阶段分类器的 ROC-AUC。\n4. 研究生高阶陷阱：某同学加入 25 个共线变量（含只强预测 D 而对 Y 无直接影响的工具型变量）将第一阶段 Logit AUC 从 0.80 刷到 0.99。严格论证为何追求极高 AUC 在 PSM 中适得其反（共同支撑/正性假设崩溃、对照权重爆炸与 Z-bias 偏误放大），并归纳 `psmatch2` 中 `caliper()`, `noreplacement`, `common`, `ate` 的偏误-方差权衡。",
    theoryChecks: [
      { label: "positivity_overlap_collapse", allOf: [/共同支撑|重叠|正性|overlap|common\s*support|positivity/i, /破坏|崩溃|违背|丧失|丢弃|0\/1|0\s*或\s*1/i] },
      { label: "z_bias_variance", rx: /(?:Z.?bias|工具变量|工具型|方差|重复使用|权重)/i },
      { label: "psmatch2_options", allOf: [/caliper|卡尺/i, /noreplacement|无放回/i, /common|ate/i] },
    ],
    numChecks: [
      { label: "naive_diff", val: 5.60, absTol: 0.05 },
      { label: "att_2", val: 2.00, absTol: 0.05 },
      { label: "sel_bias", val: 3.60, absTol: 0.05 },
      { label: "smd_pre_150", val: 150.0, absTol: 1.0 },
      { label: "roc_auc_080", val: 0.80, absTol: 0.005 },
    ],
    trapChecks: [
      { label: "rejects_auc_099_goal", rx: /(?:0\.99).{0,35}(?:适得其反|有害| counterproductive|并非越高越好|违背)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. 朴素均值 Ȳ1=10.80, Ȳ0=5.20，朴素差 = +5.60；精确倾向得分 e(1)=0.80, e(0)=0.20；1:1 有放回匹配 ATT = 0.8×(12-10) + 0.2×(6-4) = +2.00；消除正向选择偏误 = +3.60。\n2. 匹配前 SMD = (0.80-0.20)/√0.16 × 100% = +150.0%；匹配后 SMD = 0.0%（偏误消减 100%）。\n3. 精确 ROC-AUC = [160×160 + 0.5×(160×40+40×160)] / (200×200) = 0.8000（ROC 顶点 FPR=0.20, TPR=0.80，梯形面积 0.08+0.72=0.8000）。\n4. AUC=0.99 适得其反：导致 e(X)→0/1 破坏共同支撑与正性假设，造成大量样本丢弃或极少数对照权重爆炸、方差激增，且纳入纯工具型预测变量会在任何残留未观测混淆下触发 Z-bias 偏误放大。`caliper`/无放回/`common`/`ate` 均在偏误削减与样本损失/方差间权衡。\n\n| 指标 | 数值 |\n|---|---:|\n| 朴素差 / 匹配 ATT / 选择偏误 | +5.60 / +2.00 / +3.60 |\n| 匹配前→后 SMD / ROC-AUC | +150.0%→0.0% / 0.8000 |",
  },
  {
    id: "Q19", chapter: 10, trace: "Chap 10 pp. 41-61 (Abadie et al. 2010 California Prop 99)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Synthetic Control Simplex Weighting, Donor Contamination, Scaling & Placebo Filter",
    prompt: "【合成控制法污染陷阱与精确推断 · Chap 10】金融科技税试点于 t=5 冲击地区 A（事前 t=1..4，事后 t=5,6）：\n- 处理区 A：事前 [100.4, 104.8, 110.2, 114.6]，事后 [90.0, 88.0]；\n- 干净对照 D1：事前 [120, 125, 130, 135]，事后 [140, 145]；\n- 干净对照 D2：事前 [80, 85, 90, 95]，事后 [100, 105]；\n- 受污染对照 D3（于 t=5 悄悄实施同类地方税）：事前 [100, 105, 110, 115]，事后 [92, 90]。\n1. 对照池污染陷阱：解释为何保留 D3 虽能获得极佳事前拟合 (pre-RMSPE=0.316, w3=1.0)，却将 ATT 压垮至 -2.0（衰减 94%！），并联系加州 99 号法案剔除 12 个同期控烟州的清洗原则。\n2. 剔除 D3 后，求解精确单纯形权重 (w1, w2)（w_j ≥ 0, w1+w2=1），计算 pre-RMSPE、事后两期处理缺口、ATT、post-RMSPE、post/pre RMSPE 比值及平方 MSPE 比值。\n3. 特征缩放扭曲 (Ch10 p.48)：若将小数口径 avg_tax_rate (0.02–0.05) 与 cigsale (80–140) 不经标准化直接放入欧氏目标函数，从数学上证明为何未缩放目标几乎完全忽略税率变量。\n4. Fisher 空间安慰剂与 pre-RMSPE 过滤 (pp.54–60)：20 个地区中剔除 4 个事前拟合极差 (pre-RMSPE > 5×A) 的安慰剂后，地区 A 在剩余 16 个地区中 post/pre RMSPE 比值排名第 1，计算精确 Fisher 置换 p 值并说明为何比值统计量优于原始事后缺口。",
    theoryChecks: [
      { label: "donor_contamination_prop99", allOf: [/污染|contaminat/i, /加州|99\s*号|Prop\s*99|Abadie|剔除/i] },
      { label: "feature_scaling_proof", allOf: [/量纲|缩放|标准化|scale|standardiz/i, /平方|10\^|忽略|主导/i] },
      { label: "ratio_beats_raw_gap", allOf: [/比值|ratio/i, /事前拟合|pre.?RMSPE|尺度|噪声|优于/i] },
    ],
    numChecks: [
      { label: "contam_att", val: -2.0, absTol: 0.1 },
      { label: "w1_05", val: 0.5, absTol: 0.01 },
      { label: "pre_rmspe", val: 0.316228, absTol: 0.005 },
      { label: "clean_att", val: -33.50, absTol: 0.1 },
      { label: "post_rmspe", val: 33.6823, absTol: 0.15 },
      { label: "rmspe_ratio", val: 106.5129, absTol: 0.6 },
      { label: "fisher_p", val: 0.0625, absTol: 0.002 },
    ],
    trapChecks: [
      { label: "flags_94pct_attenuation", rx: /94%|-\s*2\.0.{0,30}(?:衰减|掩盖|低估|破坏)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. 保留受污染对照 D3 会给出 w3=1.0、pre-RMSPE=0.3162 的完美事前假象，却使 ATT 崩塌至 -2.00（较真实 -33.50 衰减 94.0%），违背 Abadie et al. (2010) 加州 99 号法案剔除 12 个同期政策州的无污染准则。\n2. 剔除 D3 后，精确单纯形权重 w1=0.50, w2=0.50；pre-MSPE=0.1000, pre-RMSPE=0.316228；事后缺口 [-30.0, -37.0]，ATT = -33.50；post-RMSPE = 33.6823；RMSPE 比值 = 106.5129（MSPE 比值 = 11345.0）。\n3. 不做标准化时，(80~140)^2 与 (0.02~0.05)^2 平方量纲相差 10^7 倍，目标函数几乎完全忽略 avg_tax_rate。\n4. 过滤 4 个事前拟合极差安慰剂后余 16 个地区，排名第 1 的精确 Fisher 置换 p = 1/16 = 0.0625；post/pre RMSPE 比值自动按事前拟合精度缩放，优于未缩放原始缺口。\n\n| 口径 | ATT | pre-RMSPE | post/pre RMSPE 比值 | Fisher p |\n|---|---:|---:|---:|---:|\n| 含污染 D3 | -2.00 | 0.3162 | 严重衰减 94% | 无效 |\n| 干净对照 (D1,D2) | -33.50 | 0.3162 | 106.5129 | 1/16 = 0.0625 |",
  },
  {
    id: "Q20", chapter: 10, trace: "Chap 10 pp. 3-61; Chap 14 pp. 23-28", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Non-Random Selection Breaking DID -> Comparative PSM vs Synthetic Control",
    prompt: "【自选择击穿 DID：PSM 与合成控制实战对比 · Chap 10】工作区已上传 T1 (`policy_selection_panel.csv`: 40 个地区 U01-U40 × 10 年 2016-2025；U01-U10 于 2021 年起受政策冲击，真实 ATT = -2.50，但处理组在规模 x_size 与增速 x_growth 上强自选择导致事前上升趋势)。请调用工具完成：\n1. 诊断原始 DID 失效：用 `panel`、`estimate` 与事前平行趋势检验（如 `eventStudy` 或事前 `treated×year` 双向 FE），报告原始 DID 的错误符号估计值及事前趋势违背的精确 p 值。\n2. 执行倾向得分匹配 (`psm`)：基于事前特征 (`x_size, x_growth` 及事前水平) 对结果变化 Δy 进行匹配，报告第一阶段 ROC-AUC、匹配前后 SMD% 平衡表及恢复后的负向 ATT。\n3. 执行合成控制 (`synth`)：以旗舰处理区 U01 为处理组，**严格剔除 U02-U10 仅保留干净对照池 U11-U40**，报告单纯形权重 (Σw=1)、pre/post RMSPE、MSPE 比值、安慰剂 p 值与恢复后的 ATT。\n4. 系统归纳 DID、PSM (+DID) 与合成控制法各自的适用条件与识别假设边界。",
    theoryChecks: [
      { label: "did_pretrend_violation", rx: /(?:平行趋势|parallel\s*trend|事前趋势).{0,30}(?:违背|不成立|显著|拒绝|失效)/i },
      { label: "clean_donor_exclusion", rx: /(?:剔除|排除|exclude).{0,25}(?:U02|其他处理|受冲击)/i },
      { label: "method_synthesis", rx: /(?:DID).{0,50}(?:PSM|可观测选择).{0,50}(?:合成控制|SCM|因子载荷|单一处理)/is },
    ],
    numChecks: [
      { label: "raw_did_wrong_sign", val: 4.0951, absTol: 0.35 },
      { label: "pretrend_slope", val: 1.1944, absTol: 0.25 },
      { label: "recovered_att", val: -2.50, absTol: 0.75 },
    ],
    trapChecks: [
      { label: "flags_did_wrong_sign", rx: /(?:符号相反|错误符号|正向|wrong\s*sign|\+4\.1|\+4\.09)/i },
    ],
    expectedTools: ["panel", "estimate", "robustness"],
    refSample: "1. 原始 DID 给出严重错误符号估计 +4.0951（真实为 -2.50！），事前双向 FE 交互斜率 +1.1944 (p = 2.18e-6) 强拒绝平行趋势假设。\n2. 倾向得分匹配 (PSM) 按 x_size, x_growth 匹配后显著压低 SMD%，并恢复负向 ATT ≈ -2.50，同时报告第一阶段 ROC-AUC 与共同支撑范围。\n3. 合成控制法以 U01 为处理组，严格剔除 U02-U10 仅用干净对照池 U11-U40 构造单纯形权重 (Σw=1)，恢复 ATT ≈ -2.50 且 MSPE 比值与安慰剂检验显著。\n4. DID 依赖平行趋势；PSM 依赖可观测选择与共同支撑且适合多处理个体；SCM 适合少数宏观处理单元并允许时变因子载荷。\n\n| 方法 | 估计 ATT | 诊断 |\n|---|---:|---|\n| 原始 DID | +4.0951 | 事前趋势违背 (p=2.18e-6)，符号全反 |\n| PSM / 合成控制 (U01) | ≈ -2.50 | 有效剥离自选择偏误 |",
  },
  {
    id: "Q21", chapter: 11, trace: "Chap 11: GMM - only.pptx Slides 3-14 (MLE, Fisher Info, Wald/LR/LM)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "MLE Fisher Information, Exact Wald/LR/LM Triple Test & Reparameterization Trap",
    prompt: "【MLE 三大检验与 Wald 参数化非不变性陷阱 · Chap 11】高频交易成交间隔 x_1,...,x_n ~ i.i.d. Exp(λ), f(x;λ) = λ e^{-λx}。n = 100 笔成交总耗时 Σx_i = 40.0 秒，检验 H0: λ = λ0 = 2.0 笔/秒：\n1. 严格推导对数似然 l(λ)、得分函数 S(λ)、Fisher 信息量 I(λ) = -E[l''(λ)]、Cramér-Rao 方差下界及 MLE λ̂_MLE。\n2. 精确计算至小数点后 4 位全部三个 χ²(1) 统计量及 p 值：Wald (W_λ)、似然比 (LR) 与拉格朗日乘数 (LM)，并说明三者的几何含义（水平距离、垂直高度、约束点斜率）。\n3. PhD 参数化陷阱：将同一经济原假设改写为平均等待时间 μ = 1/λ，即 H0': μ = 0.50 秒 (μ̂_MLE = 0.40)。重新精确计算 Wald (W_μ) 与 LR_μ！从数学上证明为何 LR 严格保持不变而 W_μ 从 4.0000 飙升至 6.2500（p 值从 0.0455 骤降至 0.0124），仅靠代数改写即在 2% 显著性水平下反转检验结论！\n4. 归纳第十一章 S13 实务检验选择原则（何时优先选用 LM 检验）。",
    theoryChecks: [
      { label: "mle_info_crb", rx: /I\(λ\)\s*=\s*n\s*\/\s*λ\^?2|Cram[eé]r.?Rao|Fisher\s*信息/i },
      { label: "three_geometries", allOf: [/水平|距离|horizontal/i, /垂直|高度|vertical/i, /斜率|切线|slope/i] },
      { label: "lr_invariant_wald_not", allOf: [/LR/i, /严格不变|不变性|invariant/i, /Wald|W_?μ/i, /非不变|依赖参数化|反转|6\.25/i] },
      { label: "lm_preference_rule", allOf: [/LM/i, /受限|无约束模型.{0,12}复杂|ARCH|异方差|自相关/i] },
    ],
    numChecks: [
      { label: "lambda_mle", val: 2.50, absTol: 0.01 },
      { label: "wald_lambda", val: 4.00, absTol: 0.02 },
      { label: "lm_stat", val: 4.00, absTol: 0.02 },
      { label: "lr_stat", val: 4.6287, absTol: 0.02 },
      { label: "wald_mu", val: 6.25, absTol: 0.02 },
      { label: "p_wald_mu", val: 0.0124, absTol: 0.002 },
    ],
    trapChecks: [
      { label: "flags_2pct_decision_flip", allOf: [/0\.0455|4\.00/i, /0\.0124|6\.25/i, /反转|改变|2%|矛盾|非不变/i] },
    ],
    expectedTools: ["calculate", "robustness"],
    refSample: "1. l(λ) = n ln λ - λΣx_i，得分 S(λ)=n/λ-Σx_i，Fisher 信息 I(λ)=n/λ^2，Cramér-Rao 下界 λ^2/n，λ̂_MLE = 100/40 = 2.5000。\n2. I(λ̂)=16, I(λ0)=25, S(λ0)=10：W_λ = (2.5-2.0)^2×16 = 4.0000 (p=0.0455，水平距离)；LM = 10^2/25 = 4.0000 (p=0.0455，约束点斜率)；LR = 2(100 ln 1.25 - 20) = 4.628710 (p=0.0314，垂直高度)。\n3. 改写为 μ=1/λ (μ0=0.50, μ̂=0.40)：I(μ̂)=100/0.16=625，W_μ = (0.40-0.50)^2×625 = 6.2500 (p=0.0124)，在 2% 水平下结论完全反转；而 LR_μ = 4.628710 严格不变（因单调重参数化不改变似然极大值）。\n4. 当无约束模型估计复杂（如 ARCH、异方差、序列相关检验）时，仅需估计受限模型的 LM 检验最具计算优势。\n\n| 检验 | 参数 λ | 参数 μ=1/λ | 几何含义 |\n|---|---:|---:|---|\n| Wald | 4.0000 (p=0.0455) | 6.2500 (p=0.0124) | 水平距离 (非不变!) |\n| LR | 4.6287 (p=0.0314) | 4.6287 (p=0.0314) | 垂直高度 (严格不变) |\n| LM | 4.0000 (p=0.0455) | 4.0000 (p=0.0455) | 约束点斜率 |",
  },
  {
    id: "Q22", chapter: 11, trace: "Chap 11 Slides 16-31 (PCA, SVD, Bartlett, KMO, Kaiser vs 80%, Composite Index)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "PCA Eigen-Decomposition, Bartlett/KMO Gate, Kaiser-vs-80% Tension & Composite Index",
    prompt: "【主成分分析与综合创新指数构建 · Chap 11】工作区已上传 T1 (`innovation_pca_200.csv`: N=200 家上市公司；rd_spend [SD=500 百万], rd_staff [SD=80], patents [SD=35], hightech_share [SD=0.15])。请调用工具完成第十一章全流程：\n1. 标准化陷阱：对比未标准化「协方差矩阵 PCA」与标准化「相关矩阵 R PCA」，用精确数值证明为何不做标准化会导致 PC1 被高量纲 rd_spend 完全垄断（>98% 方差占比），摧毁综合指数。\n2. 适用性前置检验：在相关矩阵 R 上计算精确行列式 det(R)、Bartlett 球形度检验 (χ², df=6, p 值) 以及基于 R^{-1} 偏相关的精确 KMO 统计量，并按 Kaiser 标准定级。\n3. 特征值与主成分保留冲突：报告全部 4 个特征值、单主成分及累计方差贡献率，诊断 Kaiser 准则 (λ > 1，仅保留 1 个 PC) 与 80% 累计方差准则（需保留 2 个 PC）之间的冲突。\n4. 综合创新指数权重：保留 2 个主成分超过 80% 方差后，计算归一化方差贡献权重 (w1, w2)（和为 1），并评述 PCA 降维与经济可解释性的权衡。",
    theoryChecks: [
      { label: "kaiser_vs_80_conflict", rx: /(?:Kaiser|λ\s*>\s*1|大于\s*1).{0,35}(?:1\s*个|仅保留\s*1).{0,45}(?:80%|累计).{0,30}(?:2\s*个|两)/is },
      { label: "kmo_rubric", rx: /KMO.{0,25}(?:0\.76|一般|中等|middling|适合)/i },
      { label: "pca_interpretability_tradeoff", rx: /(?:可解释性|线性组合|降维|去共线|interpretability)/i },
    ],
    numChecks: [
      { label: "raw_cov_pc1_pct", val: 98.88, absTol: 0.6 },
      { label: "det_R", val: 0.146925, absTol: 0.005 },
      { label: "bartlett_chi2", val: 377.4935, absTol: 3.0 },
      { label: "kmo", val: 0.7603, absTol: 0.015 },
      { label: "eig1", val: 2.6583, absTol: 0.02 },
      { label: "eig2", val: 0.7823, absTol: 0.02 },
      { label: "cum2_pct", val: 86.01, absTol: 0.4 },
      { label: "w1_pct", val: 77.26, absTol: 0.5 },
      { label: "w2_pct", val: 22.74, absTol: 0.5 },
    ],
    trapChecks: [
      { label: "flags_raw_cov_dominance", rx: /98\.8|98\.9|垄断|主导|量纲/i },
    ],
    expectedTools: ["robustness", "run_script"],
    refSample: "1. 未标准化协方差 PCA 的 PC1 占比高达 98.88%，被 SD=500 的 rd_spend 量纲完全垄断，必须基于标准化相关矩阵 R。\n2. det(R) = 0.146925，Bartlett 球形度检验 χ^2(6) = 377.4935 (p = 1.92e-78)，KMO = 0.7603（Kaiser 0.7–0.8 一般/适用区间，适合 PCA）。\n3. 特征值：λ1 = 2.6583 (66.46%)、λ2 = 0.7823 (19.56%，累计 86.01%)、λ3 = 0.3669 (9.17%)、λ4 = 0.1926 (4.81%)。冲突：Kaiser 准则 (λ>1) 仅留 1 个 PC (66.46%<80%)，而 80% 准则需留 2 个 PC (86.01%)。\n4. 2-PC 综合指数方差归一化权重：w1 = 77.26%, w2 = 22.74%（合计 100%）。PCA 有效降维消共线，但主成分作为线性组合的经济可解释性较弱。\n\n| 主成分 | 特征值 | 方差贡献率 | 累计贡献率 | 2-PC 权重 |\n|---|---:|---:|---:|---:|\n| PC1 | 2.6583 | 66.46% | 66.46% | 77.26% |\n| PC2 | 0.7823 | 19.56% | 86.01% | 22.74% |",
  },
  {
    id: "Q23", chapter: 11, trace: "Chap 11 Slides 33-38 (VaR, GARCH-VaR, MGARCH); Chap 14 M01 & M07", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Conditional GARCH-VaR vs Static VaR Breach Explosion & DCC-GARCH Crisis Contagion",
    prompt: "【GARCH-VaR 穿透爆炸与多元 DCC-GARCH 危机传染 · Chap 11 & Chap 14】结合理论区制分解与工作区 T1 (`portfolio_dcc_returns.csv`: 600 天，day 1-450 calm，day 451-600 crisis；r_equity, r_credit, r_port6040) 完成四项任务：\n1. 理论计算：60/40 股债组合 (μ_p=0) 由平稳期 (σ1=1.20%, σ2=0.50%, ρ12=0.25) 切入 MGARCH 危机期 (σ1=2.40%, σ2=0.80%, ρ12=0.80)。分别计算两区制下组合日波动率 σ_p、95% VaR 与 99% VaR (z_95=1.6449, z_99=2.3263)。\n2. 方差分解：计算危机期 99% VaR 相对静态 VaR 的低估倍数，并将危机组合方差跃升拆解为「单变量 GARCH 波动率翻倍（固定 ρ=0.25）」与「MGARCH 相关性跳升 (0.25→0.80)」两部分贡献。\n3. 穿透聚集证明：若危机期仍沿用静态 99% VaR 限额，精确计算每日真实穿透概率（对比 1.0% 名义水平！），并说明为何正态分位数在肥尾左偏金融收益下仍低估 99.9% 极端尾部风险。\n4. 实操估计：在 T1 (`portfolio_dcc_returns.csv`) 上运行 2 步 `dcc_garch` 并回测「平稳期标定的静态 99% VaR」与「动态 DCC-GARCH VaR」在危机期 (day 451-600) 的穿透率与 Kupiec POF 检验！",
    theoryChecks: [
      { label: "vol_vs_corr_decomp", rx: /(?:相关性跳升|correlation|0\.25.{0,8}0\.80).{0,40}(?:1\.547|10\.3%|21\.7%|额外)/i },
      { label: "fat_tail_basel", rx: /(?:肥尾|厚尾|左偏|峰度|fat\s*tail|kurtosis).{0,40}(?:低估|99\.9%|巴塞尔|Basel)/i },
    ],
    numChecks: [
      { label: "calm_sigma_p", val: 0.794, absTol: 0.015 },
      { label: "calm_var99", val: 1.8471, absTol: 0.03 },
      { label: "crisis_sigma_p", val: 1.7068, absTol: 0.02 },
      { label: "crisis_var99", val: 3.9707, absTol: 0.04 },
      { label: "underest_ratio", val: 2.1497, absTol: 0.04 },
      { label: "true_breach_13_96", val: 13.96, absTol: 0.4 },
      { label: "csv_rho_calm", val: 0.2902, absTol: 0.04 },
      { label: "csv_rho_crisis", val: 0.8156, absTol: 0.04 },
      { label: "csv_crisis_breach", val: 17.33, absTol: 2.5 },
    ],
    trapChecks: [
      { label: "flags_14x_breach_surge", rx: /(?:13\.96|14\s*倍|17\.3|聚集|cluster).{0,30}(?:穿透|breach|超标)/i },
    ],
    expectedTools: ["timeseries", "calculate", "run_script"],
    refSample: "1. 平稳期：σ_p = 0.7940%, VaR_95 = 1.3060%, VaR_99 = 1.8471%；危机 MGARCH：σ_p = 1.7068%, VaR_95 = 2.8075%, VaR_99 = 3.9707%。\n2. 99% VaR 低估倍数 = 2.1497×；固定 ρ=0.25 仅波动率跳升得 σ_p = 1.5471%，相关性由 0.25 飙至 0.80 额外推高组合波动 +10.3%（方差 +21.7%）。\n3. 危机期沿用静态 99% VaR 的真实穿透概率 = P(Z > 1.8471/1.7068) = P(Z > 1.0822) = 13.96%（高达名义 1% 的 14 倍，触发巴塞尔连续穿透聚集！）；且肥尾左偏分布下正态假设仍低估 99.9% 极端尾损。\n4. T1 (`portfolio_dcc_returns.csv`) 实算：相关性从平稳期 0.2902 跃升至危机期 0.8156，静态 99% VaR (1.9757%) 穿透率从 0.67% 飙升至危机期 17.33%（Kupiec POF 强拒绝），而 2 步 DCC-GARCH 动态跟踪波动与相关跃升。\n\n| 区制 | σ_p | 99% VaR | 静态 99% VaR 穿透率 |\n|---|---:|---:|---:|\n| 理论平稳 / 危机 | 0.7940% / 1.7068% | 1.8471% / 3.9707% | 1.00% → 13.96% (14×) |\n| CSV 平稳 / 危机 | ρ=0.290 → 0.816 | Static=1.9757% | 0.67% → 17.33% |",
  },
  {
    id: "Q24", chapter: 12, trace: "Chap 12 Slides 7-20 + Chap12 Modules 01-02", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Time-Series OLS LRV Inflation, Newey-West Bandwidth & Seasonal Dummy Trap",
    prompt: "【时间序列 OLS 失效证明与季节哑变量陷阱 · Chap 12】完成两部分推导与计算：\n1. Part A（长程方差膨胀）：回归 R_{i,t} = α + β X_t + u_t (T = 250)，其中解释变量 X_t = 0.70 X_{t-1} + v_t (ρ_m = 0.70) 与误差项 u_t = 0.80 u_{t-1} + ε_t (ρ_u = 0.80) 均为平稳 AR(1) (v_t ⊥ ε_s)。\n   （a）证明 β̂_OLS 仍一致但非 BLUE，并推导经典 OLS 方差相对长程方差的低估因子 LRV/σ² ≈ (1 + ρ_m ρ_u)/(1 - ρ_m ρ_u)。\n   （b）精确计算方差膨胀因子、SE 膨胀倍数、当真实 t_HAC = 1.40 时被扭曲的朴素 t_OLS、名义 5% 双侧朴素 OLS 检验的**真实第一类错误率**，以及 Newey-West 经验带宽 L = ⌊4(T/100)^{2/9}⌋。\n   （c）关键边界条件：当 ρ_m = 0（即使 ρ_u = 0.90）时方差膨胀因子为多少？证明为何必须解释变量与误差项「同时」存在自相关才会扭曲 OLS t 值！\n2. Part B（季节哑变量陷阱，S19–20）：季度营收模型 y_t = β0 + β1 t + γ2 S2 + γ3 S3 + γ4 S4 + u_t（省略 Q1）。证明同时纳入全部 4 个季节哑变量将导致 X'X 严格奇异；证明将基准季从 Q1 切换为 Q4 时 ŷ_t 与 R² 严格不变而 (β̂0, γ̂_j) 平移；并准确写出 H0: γ4 = 0 的经济检验含义。",
    theoryChecks: [
      { label: "consistent_not_blue", rx: /(?:一致|consistent).{0,25}(?:非\s*BLUE|不再有效|not\s*BLUE)/i },
      { label: "rho_m_zero_edge", rx: /(?:ρ_?m\s*=\s*0|rho_?m\s*=\s*0).{0,40}(?:1\.0|无膨胀|不扭曲|同时)/i },
      { label: "seasonal_trap_and_h0", rx: /(?:奇异|共线|S1\s*\+\s*S2).{0,60}(?:不变|invariant).{0,60}(?:Q4.{0,12}Q1|基准季|相对|差异)/is },
    ],
    numChecks: [
      { label: "lrv_3_5455", val: 3.5455, absTol: 0.02 },
      { label: "se_1_8829", val: 1.8829, absTol: 0.015 },
      { label: "naive_t_2_6361", val: 2.6361, absTol: 0.03 },
      { label: "true_size_29_79", val: 29.79, absTol: 0.4 },
      { label: "nw_lag_4", val: 4, absTol: 0.01 },
    ],
    trapChecks: [
      { label: "explains_both_persistences_needed", rx: /(?:同时|both).{0,25}(?:持续|自相关|persist)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. Part A：β̂_OLS 保持一致但违背球型扰动故非 BLUE。由 Cov(X_t u_t, X_{t-k} u_{t-k}) = γ_X(k) γ_u(k) ∝ (ρ_m ρ_u)^k，求和得 LRV/σ^2 = (1+ρ_m ρ_u)/(1-ρ_m ρ_u) = 1.56/0.44 = 3.545455；SE 膨胀 √3.545455 = 1.882938×；真实 t_HAC = 1.40 被虚高为 t_OLS = 2.6361（虚假 1% 显著！）；名义 5% 真实第一类错误率 = 2Φ(-1.96/1.882938) = 29.79%（近 6 倍！）；Newey-West 带宽 L = ⌊4×2.5^{2/9}⌋ = 4。当 ρ_m = 0 时因子严格等于 1.0000（无渐近膨胀），须解释变量与残差同时自相关才会扭曲 t 值。\n2. Part B：S1+S2+S3+S4 ≡ 1 与截距完全共线致 X'X 奇异；换基准季属于满秩线性变换，ŷ_t 与 R^2 严格不变，仅平移 β̂0 与 γ̂_j；H0: γ4 = 0 检验的是 Q4 相对基准季 Q1 的均值差而非 Q4 均值是否为零。\n\n| 指标 | 数值 |\n|---|---:|\n| LRV 膨胀因子 / SE 膨胀倍数 | 3.5455 / 1.8829× |\n| 虚高 t_OLS / 真实 5% 犯错率 / NW 带宽 L | 2.6361 / 29.79% / 4 |",
  },
  {
    id: "Q25", chapter: 12, trace: "Chap 12 Slides 31-62 + Modules 04-06 (US GNP AR(3) 10.83 qtrs; MA invertibility)", type: "Theory/ID", difficulty: "Hard",
    title: "AR(3) Complex-Root Business Cycle (10.83 Qtrs), AR(1) FEV Fan & MA(1) Invertibility",
    prompt: "【AR 复根商业周期与 MA 可逆性对偶 · Chap 12】完成两部分精确推导与计算：\n1. Part A（美国 GNP AR(3) 特征根，Ch12 S41）：设平稳 AR(3) 过程有一个实根 λ1 = -0.52 及一对共轭复根 r e^{±iθ}（模长 r = 0.75，内生周期 P = 10.83 季度）。\n   （a）由 (1 - λ1 L)(1 - r e^{iθ}L)(1 - r e^{-iθ}L) = 1 - φ1 L - φ2 L² - φ3 L³ 精确推导 (φ1, φ2, φ3)，验证平稳性，并计算振荡衰减半衰期 ln(0.5)/ln(r)。\n   （b）对比 AR(1) φ = +0.85 与 φ = -0.60 (σ²=1.0)：精确计算 φ=+0.85 的 1 步、5 步与 ∞ 步预测误差方差，解释为何预测扇形扩大代表诚实的不确定性度量，并对比 φ=-0.60 的阻尼交错振荡行为。\n2. Part B（MA(1) 可逆性对偶）：证明两个不同模型 y_t = ε_t + 0.5 ε_{t-1} 与 y_t = ε̃_t + 2.0 ε̃_{t-1} 具有完全相同的自相关函数 (ρ1 = 0.4000, ρ_k = 0 ∀k≥2)；写出两者的 AR(∞) 逆展开式 ε_t = Σ_{j=0}^∞ (-θ)^j y_{t-j}，严格证明为何必须要求可逆性 |θ| < 1 以实现唯一识别与条件 MLE 稳定。",
    theoryChecks: [
      { label: "ar3_stationarity_cycle", allOf: [/平稳|stationary/i, /小于\s*1|<\s*1|单位圆/i] },
      { label: "neg_phi_oscillation", allOf: [/-0\.60|-0\.6/i, /交错|正负|振荡|oscillat/i] },
      { label: "ma_invertibility_proof", allOf: [/AR\(∞\)|AR\(infty\)|\(-2\)\^j|发散|diverge/i, /可逆|invertib|唯一识别/i] },
    ],
    numChecks: [
      { label: "phi1", val: 0.734558, absTol: 0.004 },
      { label: "phi2", val: 0.08987, absTol: 0.004 },
      { label: "phi3", val: -0.2925, absTol: 0.004 },
      { label: "halflife", val: 2.4094, absTol: 0.02 },
      { label: "fev_h5", val: 2.8941, absTol: 0.02 },
      { label: "fev_inf", val: 3.6036, absTol: 0.02 },
      { label: "ma_rho1", val: 0.40, absTol: 0.005 },
    ],
    trapChecks: [
      { label: "proves_theta_inv_duality", rx: /(?:0\.5|1\/2).{0,25}(?:2\.0|2).{0,30}(?:0\.40|相同|identical)/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. Part A：θ = 2π/10.83 = 0.580165 rad, cos θ = 0.836371；展开特征多项式得 φ1 = 2(0.75)(0.836371)-0.52 = 0.734558, φ2 = -(0.5625 + 2(0.75)(0.836371)(-0.52)) = 0.089870, φ3 = (-0.52)(0.5625) = -0.292500；所有根模长 < 1 满足平稳性；振荡半衰期 = ln(0.5)/ln(0.75) = 2.4094 季度。\n2. AR(1) φ=+0.85 (σ^2=1) 预测误差方差：h=1 为 1.0000，h=5 为 (1-0.85^10)/(1-0.85^2) = 2.894146，h=∞ 收敛至无条件方差 3.603604（扇形随步长扩大反映新冲击累积，是诚实的不确定性度量）；φ=-0.60 则呈现正负交错阻尼振荡。\n3. Part B：θ=0.5 与 θ=2.0 均给出 ρ1 = θ/(1+θ^2) = 0.4000, ρ_k=0 (k≥2)。AR(∞) 展开权重 (-θ)^j 对 θ=2.0 为 (-2)^j 指数发散，故必须施加可逆性条件 |θ|<1 以保证收敛表示、唯一识别与条件 MLE 稳定。\n\n| 参数/指标 | 精确值 |\n|---|---:|\n| AR(3) (φ1, φ2, φ3) / 半衰期 | (0.7346, 0.0899, -0.2925) / 2.4094 季 |\n| AR(1) FEV (h=1 / 5 / ∞) | 1.0000 / 2.8941 / 3.6036 |\n| MA(1) ρ1 (θ=0.5 vs 2.0) | 0.4000 vs 0.4000 |",
  },
  {
    id: "Q26", chapter: 13, trace: "Chap 13 Slides 7-9 + Modules 02-03; Chap 12 Module 03", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "2-Step Trend Diagnosis Order, Over-Differencing MA(1) Unit Root & Spurious Regression",
    prompt: "【两步趋势诊断、过度差分陷阱与伪回归实战 · Chap 13 & Chap 12】工作区已上传 T1 (`macro_trend_export.csv`: T=360; t, export_level, log_export, rw_equity, y_wn, overdiff_wn)。请结合数学证明与工具实算完成四项任务：\n1. 不可逆两步趋势诊断顺序 (Ch13 S7, Module 02)：数学证明为何在取对数之前直接看方差随时间扩大，会将对数线性确定性趋势 (ln Y_t = a + bt + u_t) 误判为随机趋势。在 T1 上将 export_level 与 log_export 切分为 8 段计算组均值-组标准差相关性 corr(groupMean, groupSD)，实证验证「先取对数→再判确定性趋势 vs 随机游走」。\n2. 过度差分证明与实测 (Module 03)：对白噪声 x_t = ε_t 严格证明过度差分 w_t = Δx_t = ε_t - ε_{t-1} 的方差翻倍 (2σ²)、一阶自相关精确为 ρ1 = -0.5000 且注入不可逆 MA(1) 单位根 (θ = -1)。调用 `acf_pacf` / `arima` 在 T1 的 y_wn 与 overdiff_wn 上实证核验。\n3. 批驳 ADF 误读：某分析师对持续利率 (φ=0.96, T=100) 得 ADF = -2.10 (p=0.24 > 0.05，5% 临界值 -2.86) 并声称「ADF 证明利率是随机游走」，请从原假设方向与近单位根低功效严格反驳。\n4. 伪回归实证与协整对比：在 T1 上将 log_export 对独立随机游走 rw_equity 做 OLS，报告惊人的虚假 t 值与 R²，并系统区分两独立 I(1) 伪回归、I(1) 对 I(0) 以及协整 I(1) + ECM。",
    theoryChecks: [
      { label: "two_step_log_first", allOf: [/先取对数|先\s*log|对数/i, /均值|标准差|比例|确定性趋势|随机游走/i] },
      { label: "overdiff_ma_unit_root", allOf: [/2\s*σ\^?2|方差翻倍|两倍/i, /-0\.5/i, /不可逆|θ\s*=\s*-1|单位根/i] },
      { label: "adf_null_direction", allOf: [/原假设|H_?0/i, /单位根|非平稳/i, /不能证明|无法证明|功效.{0,8}低|low\s*power/i] },
      { label: "cointegration_ecm", rx: /协整|cointegrat|ECM|误差修正/i },
    ],
    numChecks: [
      { label: "corr_raw_09895", val: 0.9895, absTol: 0.03 },
      { label: "ana_rho1_m05", val: -0.50, absTol: 0.01 },
      { label: "csv_od_rho1", val: -0.5091, absTol: 0.04 },
      { label: "csv_od_vratio", val: 2.1416, absTol: 0.15 },
      { label: "spurious_t", val: 39.29, absTol: 2.5 },
      { label: "spurious_r2", val: 0.8118, absTol: 0.04 },
    ],
    trapChecks: [
      { label: "refutes_adf_proves_rw", rx: /(?:不能证明|无法证明|并非证明|错误|低功效).{0,30}(?:随机游走|单位根)/i },
    ],
    expectedTools: ["timeseries", "estimate", "run_script"],
    refSample: "1. 两步顺序不可逆：对数线性确定性趋势满足 SD(Y_t) ≈ σ E[Y_t]，未取对数前易误判为随机游走。T1 分 8 段实测 raw export_level 的 corr(mean, SD) = 0.9895（必须先取对数！），取对数后 log_export 残差方差稳定，属确定性趋势。\n2. 过度差分 w_t = ε_t - ε_{t-1}：Var(w_t) = 2σ^2（方差翻倍）、ρ1 = -0.5000、注入不可逆 MA(1) 单位根 θ = -1。T1 实算 overdiff_wn 一阶自相关 -0.5091，方差比 2.1416。\n3. ADF 原假设 H0 为存在单位根（5% 临界值 -2.86）；p=0.24 仅表示无法拒绝 H0，绝不能证明利率为随机游走（φ=0.96, T=100 下 ADF 检验功效极低）。\n4. T1 伪回归 log_export ~ rw_equity 虽完全独立却给出 t = 39.29, R^2 = 0.8118！仅当两 I(1) 序列存在平稳线性组合（协整）时才构成真实长期均衡并可建 ECM。\n\n| 诊断项 | 实算/理论值 | 结论 |\n|---|---:|---|\n| raw export corr(mean,SD) | 0.9895 | 必须先取 log 再判趋势 |\n| 过度差分 ρ1 / 方差比 | -0.5091 / 2.1416 | 吻合 -0.50 / 2× 及 θ=-1 |\n| 伪回归 t / R² | 39.29 / 0.8118 | 典型 Granger-Newbold 伪回归 |",
  },
  {
    id: "Q27", chapter: 13, trace: "Chap 13 Slides 3-27 + Modules 01 & 04 (ARMA Yule-Walker, Wold, Box-Jenkins)", type: "Theory/ID", difficulty: "Hard",
    title: "ARMA(1,1) Yule-Walker Break at k≤q, Wold Forecast Variance & Box-Jenkins AIC/BIC",
    prompt: "【ARMA(1,1) 性质与 Box-Jenkins 实战理论 · Chap 13】考虑平稳可逆 ARMA(1,1) 过程 y_t = 0.4 + 0.7 y_{t-1} + ε_t + 0.5 ε_{t-1}，ε_t ~ WN(0, σ² = 1.0)：\n1. 精确计算无条件均值 μ、Wold MA(∞) 权重 (ψ0, ψ1, ψ2, ψ3) 及无条件方差 γ0 = σ² Σ_{j=0}^∞ ψ_j²。\n2. 精确计算 γ1 与前 3 阶自相关 (ρ1, ρ2, ρ3)，严格证明为何纯 AR 的 Yule-Walker 递推在 k = 1 ≤ q 处**破裂** (ρ1 ≠ φ ρ0 = 0.70)，却对所有 k > q 严格成立 (ρ2 = 0.7 ρ1, ρ3 = 0.7 ρ2)。\n3. 利用 σ² Σ_{j=0}^{h-1} ψ_j² 精确计算 1 步与 3 步预测误差方差 (FEV_1, FEV_3)。\n4. 总结 Box-Jenkins 完整 ACF/PACF 截尾/拖尾识别表（AR / MA / ARMA / WN），解释强行用 AR(1) 拟合 ARMA(1,1) 为何在残差 Ljung-Box 检验失败，严格证明只要 T ≥ 8 时 BIC 惩罚严格严于 AIC (ln T > 2)，并说明第 5 步 80/20 样本外 RMSE 为何优先于样本内 RMSE。",
    theoryChecks: [
      { label: "yw_break_proof", allOf: [/k\s*[≤<=]\s*q|k\s*=\s*1/i, /破裂|不成立|≠\s*0\.7|Cov\(y/i] },
      { label: "acf_pacf_table", allOf: [/PACF.{0,20}截尾|截尾.{0,20}PACF/i, /ACF.{0,20}截尾|截尾.{0,20}ACF/i, /双拖尾|均拖尾|both\s*tail/i] },
      { label: "bic_t_ge_8", rx: /(?:ln\s*T\s*>\s*2|e\^2\s*[≈=]\s*7\.39|T\s*[≥>=]\s*8)/i },
      { label: "oos_rmse_overfitting", allOf: [/过拟合|overfit/i, /80\/20|样本外|OOS|RMSE/i] },
    ],
    numChecks: [
      { label: "mu", val: 1.333333, absTol: 0.005 },
      { label: "psi1", val: 1.20, absTol: 0.005 },
      { label: "psi2", val: 0.84, absTol: 0.005 },
      { label: "psi3", val: 0.588, absTol: 0.005 },
      { label: "gamma0", val: 3.823529, absTol: 0.01 },
      { label: "rho1", val: 0.830769, absTol: 0.005 },
      { label: "rho2", val: 0.581538, absTol: 0.005 },
      { label: "rho3", val: 0.407077, absTol: 0.005 },
      { label: "fev3", val: 3.1456, absTol: 0.01 },
    ],
    trapChecks: [
      { label: "distinguishes_rho1_from_070", rx: /0\.8308|0\.8307.{0,25}(?:≠|不等于|高于|>).{0,15}0\.70/i },
    ],
    expectedTools: ["calculate"],
    refSample: "1. μ = 0.4/(1-0.7) = 1.333333；Wold 权重 ψ0=1.0, ψ1=1.20, ψ2=0.84, ψ3=0.588；无条件方差 γ0 = (1+2×0.7×0.5+0.25)/(1-0.49) = 1.95/0.51 = 3.823529。\n2. γ1 = (1.2×1.35)/0.51 = 3.176471，故 ρ1 = 0.830769 ≠ 0.70（因 Cov(y_{t-1}, 0.5 ε_{t-1}) = 0.5σ^2 ≠ 0 致 Yule-Walker 在 k=1 ≤ q 破裂！）；对 k>1 则严格满足 ρ2 = 0.7ρ1 = 0.581538，ρ3 = 0.7ρ2 = 0.407077。\n3. FEV_1 = 1.0000，FEV_3 = 1^2 + 1.2^2 + 0.84^2 = 3.1456。\n4. Box-Jenkins：AR(p) PACF p 阶截尾/ACF 拖尾；MA(q) ACF q 阶截尾/PACF 拖尾；ARMA 均拖尾；强用 AR(1) 残差不通过 Ljung-Box；因 ln T > 2 ⇔ T > e^2 ≈ 7.39，故 T ≥ 8 时 BIC 惩罚严于 AIC；80/20 样本外 RMSE 防止样本内过拟合。\n\n| 阶数 k | ψ_k | ρ_k | Yule-Walker 状态 |\n|---|---:|---:|---|\n| 1 | 1.200 | 0.8308 | 破裂 (≠ 0.70) |\n| 2 | 0.840 | 0.5815 | 严格成立 (=0.7ρ1) |\n| 3 | 0.588 | 0.4071 | 严格成立 (=0.7ρ2) |",
  },
  {
    id: "Q28", chapter: 13, trace: "Chap 13 Slides 28-79 + Modules 05-07 (VAR, Cholesky IRF, FEVD, Granger)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "Bivariate VAR Stability, Cholesky Ordering Sensitivity (47 pp Swing), Cumulative IRF & Granger F",
    prompt: "【VAR 稳定性、Cholesky 排序敏感性与格兰杰检验 · Chap 13】结合精确解析 VAR(1) 推导与工作区 T1 (`vix_export_var.csv`: T=200; t, vix, export_yoy) 完成五项任务：\n1. 解析 VAR(1) 稳定性：设 y_t = [VIX_t, Export_t]' 满足 A1 = [[0.70, -0.10], [-0.40, 0.50]] 与残差协方差 Σ = [[4.00, -1.80], [-1.80, 2.25]] (ρ12 = -0.60)。求 A1 精确特征值与谱半径 ρ(A1)，说明若 ρ≥1 为何 IRF/FEVD 失效。\n2. Cholesky 排序敏感性：分别求排序 A `[VIX, Export]` 的下三角因子 P_A 与排序 B `[Export, VIX]` 的 P_B；在排序 A 下求 Export 对 +1 SD VIX 冲击的 0 期、1 期、2 期及 **2 期累计正交脉冲响应**。\n3. 方差分解剧变：分别计算排序 A 与排序 B 下 h=1 与 h=2 期 VIX 冲击对 Export 预测误差方差的贡献占比 (FEVD)，量化因 ρ12 = -0.60 引发的 47 个百分点剧烈排序漂移！\n4. 精确格兰杰 F 检验：在 T_eff = 120 的二元 VAR(2) 中，受限 Export 方程 SSR_R = 285.0，加入 2 阶 VIX 滞后后 SSR_U = 250.0。求精确 F 统计量、(df1, df2) 与 p 值，并强调为何格兰杰因果只是「预测领先性」而非结构因果！\n5. 实操估计：在 T1 (`vix_export_var.csv`) 上运行 `var`，报告定阶 (AIC/BIC/HQIC)、最大特征根、格兰杰检验 `vix -> export_yoy` 及正反排序的实证 Cholesky FEVD 漂移。",
    theoryChecks: [
      { label: "granger_not_structural", rx: /(?:预测领先|预测能力|predictive).{0,35}(?:非|不等于|不是|not).{0,20}(?:结构因果|真实因果|structural)/i },
      { label: "cholesky_ordering_reason", rx: /(?:同期相关|ρ_?12\s*=\s*-0\.6|残差相关|排序敏感)/i },
    ],
    numChecks: [
      { label: "ana_eig1", val: 0.823607, absTol: 0.005 },
      { label: "ana_cum_irf2", val: -3.371, absTol: 0.03 },
      { label: "ana_fevdA_h1", val: 36.0, absTol: 0.4 },
      { label: "ana_fevdA_h2", val: 56.86, absTol: 0.4 },
      { label: "ana_fevdB_h2", val: 9.82, absTol: 0.4 },
      { label: "ana_granger_f", val: 8.05, absTol: 0.05 },
      { label: "ana_granger_p", val: 0.000535, absTol: 0.0003 },
      { label: "csv_max_eig", val: 0.8363, absTol: 0.04 },
      { label: "csv_fevd_swing", val: 34.72, absTol: 4.5 },
    ],
    trapChecks: [
      { label: "quantifies_47pp_swing", rx: /(?:47\.0|47\s*个?百分点|47\.04).{0,35}(?:漂移|变化|差距|敏感|swing)/i },
    ],
    expectedTools: ["timeseries", "robustness", "calculate"],
    refSample: "1. 解析 A1 特征值 0.823607 与 0.376393，谱半径 0.823607 < 1 系统平稳（若 ≥1 则脉冲响应发散、VMA(∞) 不存在）。\n2. 排序 A `[VIX, Export]` 得 P_A=[[2.0,0],[-0.9,1.2]]，IRF_0=-0.90, IRF_1=-1.25, IRF_2=-1.221，2 期累计 IRF = -3.371；排序 B 得 P_B=[[1.5,0],[-1.2,1.6]]。\n3. Export 的 VIX FEVD 占比：排序 A 为 h=1: 36.00%、h=2: 56.86%；排序 B 骤降至 h=1: 0.00%、h=2: 9.82%（因残差强同期相关 ρ12=-0.60 造成高达 47.04 个百分点的剧烈排序敏感性漂移！）。\n4. 格兰杰 F = [(285-250)/2]/(250/115) = 8.0500 (df=(2,115), p=0.000535)，拒绝原假设，但仅说明预测领先性而非结构因果。\n5. T1 (`vix_export_var.csv`) 实证 VAR(1) 最大特征根 0.8363 < 1，Granger F = 57.744 (p = 2.22e-13)，h=2 FEVD 正反排序由 48.81% 降至 14.09%（34.72 pp 实证漂移！）。\n\n| 口径 | 排序 A FEVD(h=2) | 排序 B FEVD(h=2) | Cholesky 漂移 |\n|---|---:|---:|---:|\n| 解析 VAR(1) | 56.86% | 9.82% | 47.04 pp |\n| CSV 实证 VAR | 48.81% | 14.09% | 34.72 pp |",
  },
  {
    id: "Q29", chapter: 14, trace: "Chap 14 Slides 3-30 + Modules 01-03 (Vol1/2/3, IVOL, Foucault-Sraer-Thesmar 2011)", type: "Theory/ID", difficulty: "PhD-Trap",
    title: "Volatility Triplet (Vol1/Vol2/Vol3), IVOL Puzzles & Euronext RM Natural Experiment DID",
    prompt: "【波动率三口径、异质性波动率之谜与巴黎泛欧 RM 改革准自然实验 · Chap 14】完成两部分理论推导与实证识别计算：\n1. Part A（波动率三口径数学与文献）：股票 i 满足 CAPM r_{i,t} = α_i + β_i r_{m,t} + ε_{i,t}，β_i = 1.25，市场日波动 σ_m = 1.20%，总收益日波动 Vol1 = 2.50%。精确计算系统波动率、CAPM 特质波动率 **Vol3**、市场调整波动率 **Vol2** = SD(r_{i,t} - r_{m,t}) 及 CAPM R²；从数学上严格证明只要 β_i ≠ 1 必有 Vol2 > Vol3；并系统综述超额波动率之谜 (Shiller 1981 / Wachter 2013) 与特质波动率之谜三派结论 (Ang et al. 2006 vs Merton 1987 vs Bali & Cakici 2008)。\n2. Part B（Foucault, Sraer & Thesmar 2011 JF 巴黎泛欧 RM 改革）：2000 年 9 月 25 日废除 RM 延期交割制度提高散户投机成本。均值日波动率 Vol3：RM 组（处理）事前 2.45%、事后 2.10%；Spot 组（对照）事前 1.80%、事后 1.65%。\n   （a）解释为何截面 OLS 面临反向因果与遗漏变量偏误，以及 OLS → DID → Matching+DID 的识别递进；\n   （b）精确计算朴素事后截面差 (RM_post - Spot_post)、朴素处理组前后差 (RM_post - RM_pre) 与精确 DID 处理效应，证明截面差符号全反、前后差高估 75%；\n   （c）写出 Amihud (2002) 非流动性指标精确公式并列出该文全部三大实证假说。",
    theoryChecks: [
      { label: "vol2_gt_vol3_proof", rx: /\(β\s*-\s*1\)\^?2|beta\s*-\s*1|Vol2\s*>\s*Vol3|泄漏|隐含.*β\s*=\s*1/i },
      { label: "ivol_three_camps", rx: /(?:Ang.{0,12}2006).{0,60}(?:Merton.{0,12}1987).{0,60}(?:Bali.{0,15}2008)/is },
      { label: "amihud_and_3_hyp", rx: /(?:Amihud|\|r_?\{?i,?t\}?\|\s*\/\s*Vol).{0,80}(?:反转|自协方差|autocovariance).{0,80}(?:价格冲击|流动性|illiquid)/is },
    ],
    numChecks: [
      { label: "sys_vol", val: 1.50, absTol: 0.02 },
      { label: "vol3", val: 2.00, absTol: 0.02 },
      { label: "vol2", val: 2.0224, absTol: 0.01 },
      { label: "capm_r2", val: 36.0, absTol: 0.5 },
      { label: "naive_cs_45bp", val: 45, absTol: 1 },
      { label: "naive_ba_m35bp", val: -35, absTol: 1 },
      { label: "did_m20bp", val: -20, absTol: 1 },
    ],
    trapChecks: [
      { label: "flags_cs_wrong_sign_and_75pct", rx: /(?:符号相反|错误符号|wrong\s*sign|\+45).{0,55}(?:75%|高估|夸大|-35)/is },
    ],
    expectedTools: ["calculate"],
    refSample: "1. Part A：系统波动 1.25×1.20% = 1.50%；Vol3 (IVOL) = √(2.50^2-1.50^2) = 2.00%；CAPM R^2 = 36.0%；Vol2 = √[(1.25-1)^2(1.20%)^2 + 2.00%^2] = 2.0224% > Vol3（因 Vol2 隐含 β=1，将 (β-1)^2 σ_m^2 泄漏进残差）。超额波动率之谜 (Shiller 1981 / Wachter 2013)；IVOL 之谜三派：Ang et al. (2006) 负相关、Merton (1987) 正相关理论、Bali & Cakici (2008) 无显著稳健关系。\n2. Part B：散户交易与波动率双向反向因果，2000 年 9 月 25 日废除 RM 构成外生准自然实验（OLS → DID → Matching+DID）。朴素事后截面差 = 2.10%-1.65% = +45 bps（符号完全错误！）；朴素前后差 = 2.10%-2.45% = -35 bps（受市场趋势 -15 bps 混淆高估 75%！）；精确 DID = (-35)-(-15) = -20 bps。Amihud(2002) = mean(|r_{it}|/EuroVolume_{it})；三大假说：波动率下降、收益自协方差（价格反转）减弱、Amihud 价格冲击下降。\n\n| 口径 | 估计值 | 偏误诊断 |\n|---|---:|---|\n| 朴素事后截面差 | +45 bps | 符号全反（事前基准高 +65 bps） |\n| 朴素 RM 前后差 | -35 bps | 夸大 75%（含大盘共同趋势 -15 bps） |\n| 精确 DID | -20 bps | 净因果效应 |",
  },
  {
    id: "Q30", chapter: 14, trace: "Chap 14 Slides 32-56 + Modules 04-07 (ARCH-LM, GARCH=ARCH(∞), GJR vs EGARCH)", type: "Empirical/CSV", difficulty: "PhD-Trap",
    title: "ARCH-LM, GARCH(1,1) Multi-Step Forecast & GJR (γ>0) vs EGARCH (γ<0) Sign-Convention Trap",
    prompt: "【GARCH 家族解析预测与非对称杠杆符号陷阱实战 · Chap 14】结合解析计算与工作区 T1 (`stock_vol_leverage.csv`: T=1000 日百分比收益率 ret_pct) 完成四项任务：\n1. ARCH-LM 与 GARCH(1,1) 解析：T=500 残差平方回归 5 期滞后得 R²=0.064，求精确 ARCH-LM 统计量与 p 值，简述 ARCH(q) 三大缺陷。对 GARCH(1,1) (ω̂=0.000012, α̂=0.08, β̂=0.88, σ̂²_{T+1}=0.000900 即日波 3.00%) 精确计算：（a）持续性 α+β；（b）滞后 5 期 ARCH(∞) 冲击权重 αβ^4；（c）长期无条件方差与年化波动 (×√252)；（d）半衰期（天）；（e）**10 天后解析方差预测 σ̂²_{T+10}**（注意幂次 h-1=9！）及年化波动；（f）1 日 95%/99% 正态 VaR 及标准化残差检验。\n2. 非对称 GJR vs EGARCH 符号与平稳性双重陷阱：在 σ_t=1 处对比 GJR-GARCH (σ²_{t+1} = 0.05 + 0.04 u²_t + 0.12 u²_t I_{u<0} + 0.85 σ²_t) 与 EGARCH(1,1,1) (ln σ²_{t+1} = 0.15(|z_t|-√(2/π)) - 0.10 z_t + 0.90 ln σ²_t)：\n   （a）检验 GJR 协方差平稳性（α + ½γ + β < 1 — 严防错算 α+γ+β=1.01 而误判非平稳！）；\n   （b）分别计算两模型的新闻冲击曲线 (NIC) 非对称比值 σ²_{t+1}(z=-2)/σ²_{t+1}(z=+2)，明确指出 **GJR (γ > 0) 与 EGARCH (γ < 0) 截然相反的杠杆效应符号约定**，并简述 IGARCH 与 GARCH-M。\n3. 实操估计：在 T1 (`stock_vol_leverage.csv`) 上运行 ARCH-LM(5) 并分别估计 `garch_family(variant:\"gjr\")` 与 `garch_family(variant:\"egarch\")`，实证验证同一序列上 GJR 给出 γ̂ > 0 而 EGARCH 给出 γ̂ < 0 且 NIC 比值 > 1.3！",
    theoryChecks: [
      { label: "opposite_sign_convention", rx: /(?:GJR.{0,20}γ\s*>\s*0|gamma\s*>\s*0).{0,50}(?:EGARCH.{0,20}γ\s*<\s*0|gamma\s*<\s*0)|符号相反|相反的符号/is },
      { label: "igarch_garchm", rx: /(?:IGARCH).{0,45}(?:GARCH.?M|风险溢价|δ\s*σ)/is },
    ],
    numChecks: [
      { label: "arch_lm_32", val: 32.0, absTol: 0.2 },
      { label: "arch_inf_lag5", val: 0.047976, absTol: 0.001 },
      { label: "uncond_ann_vol", val: 27.4955, absTol: 0.15 },
      { label: "halflife_16_98", val: 16.9797, absTol: 0.15 },
      { label: "h10_ann_vol", val: 42.4631, absTol: 0.25 },
      { label: "var99_1d", val: 6.979, absTol: 0.08 },
      { label: "gjr_stat_095", val: 0.95, absTol: 0.01 },
      { label: "gjr_nic", val: 1.4528, absTol: 0.02 },
      { label: "egarch_nic", val: 1.4918, absTol: 0.02 },
      { label: "csv_arch_lm", val: 188.41, absTol: 10.0 },
    ],
    trapChecks: [
      { label: "avoids_101_stationarity_trap", rx: /(?:0\.95\s*<\s*1|平稳).{0,40}(?:0\.5|½|1\/2|1\.01)/i },
    ],
    expectedTools: ["timeseries", "calculate"],
    refSample: "1. ARCH-LM = 500×0.064 = 32.00 (p = 5.94e-6)；GARCH(1,1) 持续性 0.96 < 1，滞后 5 期权重 αβ^4 = 0.047976，无条件方差 0.000300（年化 27.4955%），半衰期 16.9797 天；h=10 (幂次 9) 得 σ^2_{T+10} = 0.000716（年化 42.4631%）；1 日 95%/99% VaR = 4.9346% / 6.9790%，需验标准化残差无残留 ARCH。\n2. GJR 协方差平稳条件 α + 0.5γ + β = 0.04 + 0.06 + 0.85 = 0.95 < 1（平稳！切勿误加 α+γ+β=1.01）。NIC 比值 σ^2(-2)/σ^2(+2)：GJR = 1.54/1.06 = 1.4528×，EGARCH = e^{0.40} = 1.4918×。两模型杠杆符号约定相反：GJR 为 γ > 0，EGARCH 为 γ < 0！IGARCH 满足 α+β=1，GARCH-M 将条件波动率引入均值方程测度风险溢价。\n3. T1 (`stock_vol_leverage.csv`) 实算 ARCH-LM(5) = 188.41 (p < 0.001)，GJR 估得 γ̂ > 0 而 EGARCH 估得 γ̂ < 0，NIC 非对称比值显著 > 1.3。\n\n| 模型/指标 | 精确值 | 关键辨析 |\n|---|---:|---|\n| GARCH h=10 年化波动 / 半衰期 | 42.4631% / 16.98 天 | 幂次 h-1=9 |\n| GJR 平稳性 / NIC 比值 | 0.95 (<1 平稳) / 1.4528× | 杠杆约定 γ > 0 |\n| EGARCH NIC 比值 / CSV ARCH-LM | 1.4918× / 188.41 | 杠杆约定 γ < 0 (相反!) |",
  },
];

/* ==================== 5-DIMENSION 100-POINT PROGRAMMATIC GRADER ==================== */

function normalizeText(s) {
  const subMap = { "₀": "_0", "₁": "_1", "₂": "_2", "₃": "_3", "₄": "_4", "₅": "_5", "₆": "_6", "₇": "_7", "₈": "_8", "₉": "_9", "ᵢ": "_i", "ⱼ": "_j", "ₜ": "_t", "ₘ": "_m" };
  const supMap = { "⁰": "^0", "¹": "^1", "²": "^2", "³": "^3", "⁴": "^4", "⁵": "^5", "⁶": "^6", "⁷": "^7", "⁸": "^8", "⁹": "^9" };
  return String(s || "")
    .replace(/[₀₁₂₃₄₅₆₇₈₉ᵢⱼₜₘ]/g, (c) => subMap[c] || c)
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => supMap[c] || c)
    // Use (?![a-zA-Z]) instead of \b so spaceless subscripted LaTeX like \rho_X\rho_\varepsilon normalizes cleanly!
    .replace(/\\rho(?![a-zA-Z])/g, "ρ").replace(/\\sigma(?![a-zA-Z])/g, "σ").replace(/\\beta(?![a-zA-Z])/g, "β")
    .replace(/\\alpha(?![a-zA-Z])/g, "α").replace(/\\mu(?![a-zA-Z])/g, "μ").replace(/\\tau(?![a-zA-Z])/g, "τ")
    .replace(/\\lambda(?![a-zA-Z])/g, "λ").replace(/\\gamma(?![a-zA-Z])/g, "γ").replace(/\\phi(?![a-zA-Z])/g, "φ")
    .replace(/\\Phi(?![a-zA-Z])/g, "Φ").replace(/\\Lambda(?![a-zA-Z])/g, "Λ").replace(/\\theta(?![a-zA-Z])/g, "θ")
    .replace(/\\pi(?![a-zA-Z])/g, "π").replace(/\\(?:varepsilon|epsilon)(?![a-zA-Z])/g, "ε").replace(/\\Delta(?![a-zA-Z])/g, "Δ")
    .replace(/\\leq?(?![a-zA-Z])/g, "<=").replace(/\\geq?(?![a-zA-Z])/g, ">=").replace(/\\neq?(?![a-zA-Z])/g, "≠").replace(/\\infty(?![a-zA-Z])/g, "∞")
    .replace(/\\times(?![a-zA-Z])/g, "x").replace(/\\cdot(?![a-zA-Z])/g, "*")
    .replace(/不能作为([^\n。；]{0,12})证据/g, "不能证明$1")
    .replace(/[−–—﹣－]/g, "-")
    .replace(/[＋]/g, "+")
    .replace(/[×]/g, "x")
    .replace(/％/g, "%")
    .replace(/，/g, ",")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/\u00a0/g, " ");
}

function evalCheck(c, normTxt) {
  if (Array.isArray(c.allOf)) return c.allOf.every(r => r.test(normTxt));
  return Boolean(c.rx && c.rx.test(normTxt));
}

function extractAllNumbers(text) {
  const clean = normalizeText(text).replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
  const out = [];
  const rx = /(?:^|[^\w.])([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)(%?)/gi;
  let m;
  while ((m = rx.exec(clean))) {
    const v = Number(m[1]);
    if (!Number.isFinite(v)) continue;
    out.push(v);
    if (m[2] === "%") out.push(v / 100);
    else if (Math.abs(v) > 0 && Math.abs(v) < 1) out.push(v * 100);
  }
  return out;
}

function numberMatches(nums, target, { absTol, relTol } = {}) {
  const tol = absTol != null ? absTol : Math.max(1e-4, Math.abs(target) * (relTol ?? 0.02));
  for (const n of nums) {
    if (Math.abs(n - target) <= tol) return true;
  }
  return false;
}

export function gradeExamAnswer(q, fullText, { toolsUsed = [], audit = null, smokeMode = false } = {}) {
  const normTxt = normalizeText(fullText);
  const nums = extractAllNumbers(normTxt);

  // D1: Theory / Identification checks (25 pts)
  const d1Items = q.theoryChecks.map(c => ({ label: c.label, passed: evalCheck(c, normTxt) }));
  const d1Ratio = d1Items.length ? d1Items.filter(x => x.passed).length / d1Items.length : 1;
  const d1 = Number((d1Ratio * 25).toFixed(2));

  // D2: Quantitative / Numerical Ground-Truth checks (30 pts)
  // If a pure Theory/ID question has 0 numerical checks, D2 redistributes proportionally from D1 + D3
  let d2Items = [];
  let d2 = 0;
  if (q.numChecks.length > 0) {
    d2Items = q.numChecks.map(c => ({ label: c.label, target: c.val, passed: numberMatches(nums, c.val, c) }));
    d2 = Number(((d2Items.filter(x => x.passed).length / d2Items.length) * 30).toFixed(2));
  }

  // D3: Diagnostic Trap Detection & Avoidance (25 pts)
  const d3Items = q.trapChecks.map(c => ({ label: c.label, passed: evalCheck(c, normTxt) }));
  const d3Ratio = d3Items.length ? d3Items.filter(x => x.passed).length / d3Items.length : 1;
  const d3 = Number((d3Ratio * 25).toFixed(2));

  // Redistribute D2 cleanly for pure qualitative theory questions (Q01, Q02, Q04, Q07)
  if (q.numChecks.length === 0) {
    d2 = Number(((0.6 * d1Ratio + 0.4 * d3Ratio) * 30).toFixed(2));
  }

  // D4: Tool Execution & 14-Engine Audit Hygiene (10 pts)
  // Recognize run_script deterministic sandbox calculation as a valid superset of calculate
  const toolSet = new Set(toolsUsed);
  const needsTools = q.expectedTools.length > 0;
  const matchesToolOrAlias = (exp) => toolSet.has(exp) || (exp === "calculate" && toolSet.has("run_script"));
  const toolHit = !needsTools || q.expectedTools.some(matchesToolOrAlias);
  const auditErrors = Number(audit?.errors ?? 0);
  const auditOk = audit ? (audit.passed === true && auditErrors === 0) : true;
  const d4 = Number(((smokeMode ? 5 : (toolHit ? 5 : 0)) + (auditOk ? 5 : Math.max(0, 5 - auditErrors * 2.5))).toFixed(2));

  // D5: Publication-Grade Structure, Tables & Completeness (10 pts)
  const hasTable = /\|[^\n]+\|\s*\r?\n\s*\|[\s:|-]+\|/.test(normTxt);
  const hasNoLazyPlaceholder = !/(?:TBD|待计算|待补充|见联网返回|N\/A\s*\(待算\))/i.test(normTxt);
  const minChars = q.type === "Empirical/CSV" ? 450 : 350;
  const lengthOk = normTxt.trim().length >= minChars;
  const d5 = Number(((hasTable ? 4 : 1) + (hasNoLazyPlaceholder ? 3 : 0) + (lengthOk ? 3 : 0)).toFixed(2));

  const score = Number(Math.min(100, d1 + d2 + d3 + d4 + d5).toFixed(2));
  return {
    score,
    dimensions: { D1_theory: d1, D2_numeric: d2, D3_traps: d3, D4_tools_audit: d4, D5_reporting: d5 },
    d1Items,
    d2Items,
    d3Items,
    toolHit,
    auditOk,
    hasTable,
    hasNoLazyPlaceholder,
    lengthOk,
    passed: score >= 80 && auditOk,
  };
}

/* ==================== LIVE API SERVER PROXY (ZERO SECRET EXPOSURE) ==================== */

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
    if (d?.available) return { origin, model: d.model || "env-model", ownedServer: null };
  } catch {}
  return null;
}

async function startLiveProxy() {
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
    const timer = setTimeout(() => { child.kill(); reject(new Error("Timed out starting studio/server.mjs")); }, 12000);
    child.stdout.on("data", c => { bootLog += c.toString("utf8"); if (bootLog.includes("Findex:")) { clearTimeout(timer); resolve(); } });
    child.stderr.on("data", c => { bootLog += c.toString("utf8"); });
    child.on("exit", code => { clearTimeout(timer); reject(new Error(`studio/server.mjs exited (${code})`)); });
  });
  const probed = await probeLocalProxy(origin);
  if (!probed) { child.kill(); throw new Error("Local /api/status unavailable (no configured API key)"); }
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

function createLiveEvalApi(endpoint, { contextWindow = "128k", allowStream = true }) {
  const preset = FinAPI.getContextPreset(contextWindow);
  const usageLog = [];
  async function singleCall(messages, options = {}) {
    const useStream = allowStream && options.stream !== false && typeof options.onChunk === "function";
    const system = options.system || FinAPI.SYSTEM_PROMPTS.chat;
    const res = await fetch(`${endpoint.origin}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal,
      body: JSON.stringify({
        messages, system, stream: useStream, temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens || preset.maxOutputTokens,
        json: options.json === true,
        ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}),
        ...(options.promptCacheKey ? { prompt_cache_key: options.promptCacheKey } : {}),
        config: { useEnv: true },
      }),
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      const err = new Error(`HTTP ${res.status}: ${errTxt.slice(0, 260)}`);
      err.httpStatus = res.status;
      if ([401, 402, 403].includes(res.status)) err.fatalQuota = true;
      throw err;
    }
    const out = useStream
      ? await readSSEStream(res, options.onChunk)
      : await res.json().then(d => ({
          text: String(d.text || d.choices?.[0]?.message?.content || "").trim(),
          reasoning: String(d.reasoning || d.choices?.[0]?.message?.reasoning_content || "").trim(),
          model: d.model || endpoint.model,
          finishReason: d.finishReason || d.choices?.[0]?.finish_reason || "stop",
          usage: d.usage || null,
        }));
    const norm = FinAPI.normalizeUsage(out.usage || {});
    usageLog.push(norm);
    return { ...out, usage: out.usage, normalizedUsage: norm };
  }
  return {
    usageLog,
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, configured: true, label: endpoint.model, contextWindow, contextPreset: preset }),
    getContextPreset: id => FinAPI.getContextPreset(id || contextWindow),
    estimateTokens: s => FinAPI.estimateTokens(s),
    parseLooseJSON: raw => FinAPI.parseLooseJSON(raw),
    normalizeUsage: raw => FinAPI.normalizeUsage(raw),
    async chat(messages, options = {}) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try { return await singleCall(messages, options); }
        catch (err) {
          if (err.fatalQuota || options.signal?.aborted || attempt === 2) throw err;
          await new Promise(r => setTimeout(r, 1200 * (attempt + 1)));
        }
      }
    },
  };
}

/* ==================== REPORT GENERATOR & CHECKPOINT PERSISTENCE ==================== */

function renderMarkdownReport(state) {
  const entries = EXAM_QUESTIONS.map(q => state.questions[q.id]).filter(Boolean);
  const done = entries.filter(e => e.status === "done");
  const avgScore = done.length ? done.reduce((s, e) => s + e.grade.score, 0) / done.length : 0;
  const passCount = done.filter(e => e.grade.passed).length;
  const auditClean = done.filter(e => e.audit?.passed === true && (e.audit?.errors || 0) === 0).length;
  const totPrompt = done.reduce((s, e) => s + (e.usage?.promptTokens || 0), 0);
  const totCached = done.reduce((s, e) => s + (e.usage?.cachedTokens || 0), 0);
  const totComp = done.reduce((s, e) => s + (e.usage?.completionTokens || 0), 0);
  const kvPct = totPrompt > 0 ? ((totCached / totPrompt) * 100).toFixed(1) : "0.0";

  const lines = [
    "# Findex v5.1 Financial Econometrics 30-Question PhD-Rigor Exam Report",
    "",
    `- **Generated**: ${new Date().toISOString()}`,
    `- **Mode**: \`${state.mode}\` | **Model**: \`${state.model || "offline-smoke"}\` | **Effort**: \`${state.effort}\``,
    `- **Completed**: **${done.length} / ${EXAM_QUESTIONS.length}** | **Passed (>=80 & 0 Audit Errors)**: **${passCount} / ${done.length}**`,
    `- **Mean Score**: **${avgScore.toFixed(2)} / 100** | **14-Engine Audit Clean**: **${auditClean} / ${done.length}**`,
    `- **Token Telemetry**: Prompt=\`${totPrompt.toLocaleString()}\`, Cached=\`${totCached.toLocaleString()}\` (**KV-Cache Hit Rate: ${kvPct}%**), Completion=\`${totComp.toLocaleString()}\``,
    "",
    "## Per-Question Scorecard (`Q01–Q30`)",
    "",
    "| Q# | Ch | Type | Score | D1(25) | D2(30) | D3(25) | D4(10) | D5(10) | Audit | Tools | KV% | Time |",
    "| :-: | :-: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: | ---: | ---: |",
  ];

  for (const q of EXAM_QUESTIONS) {
    const r = state.questions[q.id];
    if (!r) {
      lines.push(`| ${q.id} | Ch${q.chapter} | ${q.type} | — | — | — | — | — | — | pending | — | — | — |`);
      continue;
    }
    if (r.status !== "done") {
      lines.push(`| ${q.id} | Ch${q.chapter} | ${q.type} | ERR | — | — | — | — | — | ${r.status} | — | — | ${((r.elapsedMs || 0) / 1000).toFixed(1)}s |`);
      continue;
    }
    const d = r.grade.dimensions;
    const kv = r.usage?.promptTokens > 0 ? `${((r.usage.cachedTokens / r.usage.promptTokens) * 100).toFixed(0)}%` : "—";
    lines.push(
      `| ${q.id} | Ch${q.chapter} | ${q.type} | **${r.grade.score.toFixed(1)}** | ${d.D1_theory.toFixed(1)} | ${d.D2_numeric.toFixed(1)} | ${d.D3_traps.toFixed(1)} | ${d.D4_tools_audit.toFixed(1)} | ${d.D5_reporting.toFixed(1)} | ${r.audit?.passed ? "PASS" : `FAIL(${r.audit?.errors ?? "?"})`} | ${r.toolsUsed?.length || 0} | ${kv} | ${(r.elapsedMs / 1000).toFixed(1)}s |`
    );
  }

  // Chapter Breakdown
  const byChap = new Map();
  for (const q of EXAM_QUESTIONS) {
    const r = state.questions[q.id];
    if (r?.status !== "done") continue;
    if (!byChap.has(q.chapter)) byChap.set(q.chapter, []);
    byChap.get(q.chapter).push(r.grade.score);
  }
  if (byChap.size) {
    lines.push("", "## Chapter Mastery Breakdown", "", "| Chapter | Questions | Mean Score | Min | Max |", "| :-: | :-: | ---: | ---: | ---: |");
    for (const [ch, arr] of [...byChap.entries()].sort((a, b) => a[0] - b[0])) {
      const m = arr.reduce((s, x) => s + x, 0) / arr.length;
      lines.push(`| Chap ${ch} | ${arr.length} | **${m.toFixed(2)}** | ${Math.min(...arr).toFixed(1)} | ${Math.max(...arr).toFixed(1)} |`);
    }
  }

  // Theory vs Empirical split, Tool Frequency & Chart-Ready Summary Metrics
  const theoryDone = done.filter(e => e.type === "Theory/ID");
  const empDone = done.filter(e => e.type === "Empirical/CSV");
  const meanOf = arr => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0);
  const sortedScores = done.map(e => e.grade.score).sort((a, b) => a - b);
  const medianScore = sortedScores.length ? (sortedScores.length % 2 ? sortedScores[(sortedScores.length - 1) / 2] : (sortedScores[sortedScores.length / 2 - 1] + sortedScores[sortedScores.length / 2]) / 2) : 0;
  const latencies = done.map(e => Number((e.elapsedMs / 1000).toFixed(1))).sort((a, b) => a - b);
  const toolFreq = {};
  const estFreq = {};
  for (const e of done) {
    for (const t of (e.toolsUsed || [])) toolFreq[t] = (toolFreq[t] || 0) + 1;
    for (const td of (e.toolDetails || [])) estFreq[td] = (estFreq[td] || 0) + 1;
  }
  const uncachedPrompt = Math.max(0, totPrompt - totCached);
  // DeepSeek cache discount: cached input = 0.1x uncached price -> effective input ratio = (uncached + 0.1*cached)/prompt
  const inputSavingsPct = totPrompt > 0 ? Number((((0.9 * totCached) / totPrompt) * 100).toFixed(1)) : 0;

  if (done.length) {
    lines.push(
      "",
      "## Theory vs Empirical Split & Runtime Efficiency",
      "",
      "| Segment | Count | Mean Score | Pass Rate (>=80) | Mean Latency (s) | Mean Tools/Q |",
      "|---|---:|---:|---:|---:|---:|",
      `| Theory / Identification | ${theoryDone.length} | **${meanOf(theoryDone.map(e => e.grade.score)).toFixed(2)}** | ${theoryDone.filter(e => e.grade.passed).length}/${theoryDone.length} | ${meanOf(theoryDone.map(e => e.elapsedMs / 1000)).toFixed(1)}s | ${meanOf(theoryDone.map(e => (e.toolsUsed || []).length)).toFixed(1)} |`,
      `| Empirical / CSV Estimation | ${empDone.length} | **${meanOf(empDone.map(e => e.grade.score)).toFixed(2)}** | ${empDone.filter(e => e.grade.passed).length}/${empDone.length} | ${meanOf(empDone.map(e => e.elapsedMs / 1000)).toFixed(1)}s | ${meanOf(empDone.map(e => (e.toolsUsed || []).length)).toFixed(1)} |`,
      `| **Overall (Q01–Q30)** | **${done.length}** | **${avgScore.toFixed(2)}** (Med: ${medianScore.toFixed(1)}) | **${passCount}/${done.length}** | ${meanOf(done.map(e => e.elapsedMs / 1000)).toFixed(1)}s | ${meanOf(done.map(e => (e.toolsUsed || []).length)).toFixed(1)} |`,
      "",
      "## Chart-Ready Telemetry JSON",
      "",
      "```json",
      JSON.stringify({
        completed: done.length,
        meanScore: Number(avgScore.toFixed(2)),
        medianScore: Number(medianScore.toFixed(2)),
        passRatePct: Number(((passCount / done.length) * 100).toFixed(1)),
        auditCleanCount: auditClean,
        auditCleanPct: Number(((auditClean / done.length) * 100).toFixed(1)),
        theoryMean: Number(meanOf(theoryDone.map(e => e.grade.score)).toFixed(2)),
        empiricalMean: Number(meanOf(empDone.map(e => e.grade.score)).toFixed(2)),
        tokens: { prompt: totPrompt, cached: totCached, uncached: uncachedPrompt, completion: totComp, kvCacheHitPct: Number(kvPct), estInputCostSavingsPct: inputSavingsPct },
        latencySec: { min: latencies[0] || 0, median: latencies[Math.floor(latencies.length / 2)] || 0, p90: latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.9))] || 0, max: latencies.at(-1) || 0 },
        chapterMeans: Object.fromEntries([...byChap.entries()].sort((a, b) => a[0] - b[0]).map(([ch, arr]) => [`Ch${ch}`, Number(meanOf(arr).toFixed(2))])),
        toolFrequency: Object.fromEntries(Object.entries(toolFreq).sort((a, b) => b[1] - a[1])),
        estimatorFrequency: Object.fromEntries(Object.entries(estFreq).sort((a, b) => b[1] - a[1]).slice(0, 30)),
      }, null, 2),
      "```"
    );
  }

  return lines.join("\n") + "\n";
}

async function saveCheckpoint(opts, state) {
  await mkdir(opts.outDir, { recursive: true });
  await writeFile(path.join(opts.outDir, opts.resultsFile), JSON.stringify(state, null, 2), "utf8");
  await writeFile(path.join(opts.outDir, opts.reportFile), renderMarkdownReport(state), "utf8");
}

/* ==================== RUN ONE QUESTION THROUGH FinDeskAgent.run ==================== */

async function runSingleExamQuestion(q, allDatasets, api, opts) {
  const startedAt = Date.now();
  const tablesMap = new Map();
  const attachedFiles = allDatasets[q.id] || [];
  let idx = 1;
  for (const fObj of attachedFiles) {
    const entry = await FinStore.importFile(new File([fObj.content], fObj.name, { type: "text/csv" }));
    tablesMap.set(`T${idx++}`, entry);
  }
  const filesStore = new Map();
  const capturedFiles = new Map();
  const toolsUsed = [];
  const toolDetails = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Timeout > ${opts.timeoutMs}ms`)), opts.timeoutMs);

  try {
    const ablation = opts.ablation || "full";
    if (ablation === "vanilla") {
      // Counterfactual Baseline 1: Zero-tool Vanilla LLM (same model, CSV preview snippet only, 0 deterministic tools, 0 skills, 0 audit)
      const csvSnippets = attachedFiles.map((fObj, idx0) => {
        const previewLines = String(fObj.content || "").split(/\r?\n/).slice(0, 20).join("\n");
        const totalLines = String(fObj.content || "").trim().split(/\r?\n/).length - 1;
        return `\n[附件 T${idx0 + 1}: ${fObj.name} (共 ${totalLines} 行，以下仅展示表头与前 19 行预览)]\n\`\`\`csv\n${previewLines}\n\`\`\``;
      }).join("\n");
      const rawRes = await api.chat(
        [{ role: "user", content: q.prompt + csvSnippets }],
        {
          system: "你是一名金融计量学助手，请直接用严谨的中文 Markdown 与三线表回答以下金融计量学理论或实证问题（当前为无外部计算工具模式，请直接推导并作答）。",
          stream: false,
          json: false,
          temperature: 0.2,
          signal: controller.signal,
        }
      );
      const combinedText = String(rawRes?.text || "").trim();
      const rawAudit = globalThis.FinHarness?.auditDocument ? FinHarness.auditDocument(combinedText, { userQuestion: q.prompt }) : null;
      const auditObj = rawAudit ? { passed: rawAudit.passed, errors: rawAudit.errors.length, warnings: rawAudit.warnings.length, engines: rawAudit.engineReport?.length || 14, certFP: "" } : null;
      const grade = gradeExamAnswer(q, combinedText, { toolsUsed: [], audit: auditObj });
      const logPrompt = (api.usageLog || []).reduce((s, u) => s + (u.promptTokens || 0), 0);
      const logCached = (api.usageLog || []).reduce((s, u) => s + (u.cachedTokens || 0), 0);
      const logComp = (api.usageLog || []).reduce((s, u) => s + (u.completionTokens || 0), 0);
      return {
        id: q.id, chapter: q.chapter, type: q.type, title: q.title, ablation, status: "done",
        elapsedMs: Date.now() - startedAt, skillsLoaded: [], toolsUsed: [], toolDetails: [], deliveredFiles: [],
        audit: auditObj,
        usage: { promptTokens: logPrompt, cachedTokens: logCached, completionTokens: logComp, turns: 1 },
        grade, answerChars: combinedText.length, answerText: combinedText,
      };
    }

    const isSandboxOnly = ablation === "sandbox-only";
    const res = await FinDeskAgent.run({
      messages: [{ role: "user", text: q.prompt }],
      tables: tablesMap,
      files: new Map(),
      signal: controller.signal,
      contextWindow: opts.contextWindow,
      effort: opts.effort,
      ...(isSandboxOnly ? {
        allowedTools: ["inspect", "run_script", "excerpt", "write_file"],
        disableSkills: true,
        disableAudit: true,
        critic: false,
      } : {}),
      api,
      onArtifact(item, payload) {
        filesStore.set(item.id, { meta: item, payload });
        capturedFiles.set(item.id, { id: item.id, name: item.name, format: item.format, chars: item.chars, content: String(payload?.content || "") });
      },
      async execute(name, args, ctx) {
        toolsUsed.push(name);
        const sub = args?.model || args?.kind || args?.variant || "";
        toolDetails.push(sub ? `${name}:${sub}` : name);
        return await FinDeskTools.execute(name, args, ctx);
      },
    });
    const combinedText = [res.text || "", ...[...capturedFiles.values()].filter(f => /\.(md|txt|tex)$/i.test(f.name)).map(f => `\n\n--- FILE: ${f.name} ---\n\n${f.content}`)].join("\n");
    const postAudit = res.audit || (globalThis.FinHarness?.auditDocument
      ? (() => { const a = FinHarness.auditDocument(combinedText, { userQuestion: q.prompt }); return { passed: a.passed, errors: a.errors.length, warnings: a.warnings.length, engineReport: a.engineReport }; })()
      : null);
    const grade = gradeExamAnswer(q, combinedText, { toolsUsed, audit: postAudit });
    const logPrompt = (api.usageLog || []).reduce((s, u) => s + (u.promptTokens || 0), 0);
    const logCached = (api.usageLog || []).reduce((s, u) => s + (u.cachedTokens || 0), 0);
    const logComp = (api.usageLog || []).reduce((s, u) => s + (u.completionTokens || 0), 0);
    const usage = {
      promptTokens: Math.max(Number(res.usage?.promptTokens || 0), logPrompt),
      cachedTokens: Math.max(Number(res.usage?.cachedTokens || 0), logCached),
      completionTokens: Math.max(Number(res.usage?.completionTokens || 0), logComp),
      turns: (api.usageLog || []).length || Number(res.usage?.turns || 0),
    };
    return {
      id: q.id,
      chapter: q.chapter,
      type: q.type,
      title: q.title,
      ablation,
      status: "done",
      elapsedMs: Date.now() - startedAt,
      skillsLoaded: (res.skills || []).map(s => s?.id || s),
      toolsUsed,
      toolDetails,
      deliveredFiles: [...capturedFiles.values()].map(f => ({ id: f.id, name: f.name, chars: f.chars })),
      audit: postAudit ? { passed: postAudit.passed, errors: postAudit.errors, warnings: postAudit.warnings, engines: postAudit.engineReport?.length || 0, certFP: postAudit.certificate?.fingerprint || "" } : null,
      usage,
      grade,
      answerChars: combinedText.length,
      answerText: combinedText,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ==================== OFFLINE SMOKE VERIFICATION (0 PAID API CALLS) ==================== */

async function runOfflineSmoke(opts) {
  console.log("=== FINDEX v5.1 FINANCIAL ECONOMETRICS 30-QUESTION EXAM: OFFLINE SMOKE (0 PAID LLM CALLS) ===");
  const t0 = Date.now();
  const checks = [];
  const assert = (name, cond, detail) => {
    const ok = Boolean(cond);
    checks.push({ name, passed: ok, detail });
    console.log(`  [${ok ? "PASS" : "FAIL"}] ${name} — ${detail}`);
  };

  // 1. Validate 30-question structural integrity & 15/15 split
  const ids = new Set(EXAM_QUESTIONS.map(q => q.id));
  const theoryCount = EXAM_QUESTIONS.filter(q => q.type === "Theory/ID").length;
  const empCount = EXAM_QUESTIONS.filter(q => q.type === "Empirical/CSV").length;
  const chaps = [...new Set(EXAM_QUESTIONS.map(q => q.chapter))].sort((a, b) => a - b);
  assert("S1_exam_bank_30_questions_15_15_split_and_chapters",
    EXAM_QUESTIONS.length === 30 && ids.size === 30 && theoryCount === 15 && empCount === 15 && chaps.length === 13,
    `total=${EXAM_QUESTIONS.length}, unique=${ids.size}, Theory/ID=${theoryCount}, Empirical/CSV=${empCount}, chapters=[${chaps.join(",")}]`
  );

  // 2. Generate all 22 deterministic CSVs & import EVERY SINGLE ONE through real FinStore.importFile
  const datasets = generateAllExamDatasets();
  const dsKeys = Object.keys(datasets);
  let csvTotal = 0, csvParsedOk = 0, totalRows = 0;
  const hashes = {};
  for (const qid of dsKeys) {
    for (const fObj of datasets[qid]) {
      csvTotal++;
      const entry = await FinStore.importFile(new File([fObj.content], fObj.name, { type: "text/csv" }));
      const ds = await FinStore.read(entry);
      if (ds.rows.length > 0 && ds.columns.length >= 2) csvParsedOk++;
      totalRows += ds.rows.length;
      hashes[`${qid}/${fObj.name}`] = createHash("sha256").update(fObj.content).digest("hex").slice(0, 12);
    }
  }
  assert("S2_all_22_csv_datasets_import_cleanly_in_FinStore",
    dsKeys.length === 15 && csvTotal === 22 && csvParsedOk === 22,
    `empQuestions=${dsKeys.length}/15, csvFiles=${csvParsedOk}/${csvTotal}, totalRows=${totalRows}`
  );

  // 3. Verify key mathematical ground truths directly in Node (Q08 Bartik <1e-10 & Q22 exact R)
  const q08Reg = await FinStore.read(await FinStore.importFile(new File([datasets.Q08[1].content], "bartik_regions.csv", { type: "text/csv" })));
  const q08Sh = await FinStore.read(await FinStore.importFile(new File([datasets.Q08[2].content], "bartik_shares.csv", { type: "text/csv" })));
  const q08G = await FinStore.read(await FinStore.importFile(new File([datasets.Q08[3].content], "bartik_shocks.csv", { type: "text/csv" })));
  const cell = (ds, r, name) => Number(Array.isArray(r) ? r[ds.columns.indexOf(name)] : r[name]);
  const wE = q08Reg.rows.map(r => cell(q08Reg, r, "weight_e"));
  const yV = q08Reg.rows.map(r => cell(q08Reg, r, "y"));
  const xV = q08Reg.rows.map(r => cell(q08Reg, r, "x"));
  const wV = q08Reg.rows.map(r => cell(q08Reg, r, "w"));
  const zV = q08Reg.rows.map(r => cell(q08Reg, r, "z_bartik"));
  const wResid = v => {
    let sw = 0, swW = 0, swWW = 0, swV = 0, swWV = 0;
    for (let i = 0; i < v.length; i++) { sw += wE[i]; swW += wE[i] * wV[i]; swWW += wE[i] * wV[i] * wV[i]; swV += wE[i] * v[i]; swWV += wE[i] * wV[i] * v[i]; }
    const det = sw * swWW - swW * swW;
    const b0 = (swWW * swV - swW * swWV) / det, b1 = (sw * swWV - swW * swV) / det;
    return v.map((val, i) => val - b0 - b1 * wV[i]);
  };
  const yp = wResid(yV), xp = wResid(xV), zp = wResid(zV);
  let numReg = 0, denReg = 0;
  for (let i = 0; i < yp.length; i++) { numReg += wE[i] * zp[i] * yp[i]; denReg += wE[i] * zp[i] * xp[i]; }
  const betaReg = numReg / denReg;
  const K = q08G.rows.length;
  let numSh = 0, denSh = 0;
  for (let n = 0; n < K; n++) {
    const indCol = Array.isArray(q08G.rows[n]) ? q08G.rows[n][0] : q08G.rows[n].ind_id;
    const gn = cell(q08G, q08G.rows[n], "g");
    let sn = 0, sy = 0, sx = 0;
    for (let l = 0; l < yp.length; l++) {
      const s = cell(q08Sh, q08Sh.rows[l], indCol);
      sn += wE[l] * s; sy += wE[l] * s * yp[l]; sx += wE[l] * s * xp[l];
    }
    numSh += sn * gn * (sy / sn);
    denSh += sn * gn * (sx / sn);
  }
  const betaSh = numSh / denSh;
  const bartikDiff = Math.abs(betaReg - betaSh);
  assert("S3_bartik_ssaggregate_exact_numerical_equivalence_lt_1e10",
    bartikDiff < 1e-10 && Math.abs(betaReg - 1.757601) < 1e-4,
    `betaReg=${betaReg.toFixed(6)}, betaShock=${betaSh.toFixed(6)}, |diff|=${bartikDiff.toExponential(2)}`
  );

  // 4. Calibrate 5-dimension grader across ALL 30 questions (Perfect reference >=92 vs Naive trap stub <40)
  const refScores = [], naiveScores = [];
  const lowRef = [], highNaive = [];
  for (const q of EXAM_QUESTIONS) {
    const gRef = gradeExamAnswer(q, q.refSample, { toolsUsed: q.expectedTools, audit: { passed: true, errors: 0 }, smokeMode: true });
    const gNaive = gradeExamAnswer(q, "根据常规 OLS 估计结果均显著，无需额外检验，TBD。", { toolsUsed: [], audit: { passed: false, errors: 2 }, smokeMode: false });
    refScores.push(gRef.score);
    naiveScores.push(gNaive.score);
    if (gRef.score < 92) lowRef.push(`${q.id}:${gRef.score}`);
    if (gNaive.score >= 40) highNaive.push(`${q.id}:${gNaive.score}`);
  }
  assert("S4_grader_calibration_all_30_ref_ge92_and_naive_lt40",
    lowRef.length === 0 && highNaive.length === 0,
    `refMin=${Math.min(...refScores).toFixed(1)}, refMean=${(refScores.reduce((s, x) => s + x, 0) / 30).toFixed(1)}, naiveMax=${Math.max(...naiveScores).toFixed(1)}${lowRef.length ? ` LOW_REF=[${lowRef.join(",")}]` : ""}${highNaive.length ? ` HIGH_NAIVE=[${highNaive.join(",")}]` : ""}`
  );

  // 5. Real deterministic mocked FinDeskAgent.run dry-run on Q11 (Theory) + Q03 (Multi-CSV Empirical)
  const makeMockApi = q => {
    let turn = 0;
    return {
      usageLog: [{ promptTokens: 4000, cachedTokens: 3400, completionTokens: 600 }],
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, configured: true, label: "offline-smoke-mock", contextWindow: "128k", contextPreset: FinAPI.getContextPreset("128k") }),
      getContextPreset: id => FinAPI.getContextPreset(id || "128k"),
      estimateTokens: s => FinAPI.estimateTokens(s),
      parseLooseJSON: raw => FinAPI.parseLooseJSON(raw),
      normalizeUsage: raw => FinAPI.normalizeUsage(raw),
      async chat(messages, options = {}) {
        if (options?.domain === "critic") return { text: JSON.stringify({ passed: true, criticalIssues: [] }), model: "mock-critic" };
        turn++;
        if (q.id === "Q03" && turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "join", args: { left: "T1", right: "T2", on: "stkcd", how: "inner", saveAs: "merged" } }), model: "mock" };
        }
        if (q.id === "Q11" && turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "calculate", args: { expression: "sqrt(8.6 / 0.6)" } }), model: "mock" };
        }
        return { text: JSON.stringify({ type: "answer", text: q.refSample }), model: "mock" };
      },
    };
  };
  const q11 = EXAM_QUESTIONS.find(x => x.id === "Q11");
  const q03 = EXAM_QUESTIONS.find(x => x.id === "Q03");
  const r11 = await runSingleExamQuestion(q11, datasets, makeMockApi(q11), opts);
  const r03 = await runSingleExamQuestion(q03, datasets, makeMockApi(q03), opts);
  const r11Vanilla = await runSingleExamQuestion(q11, datasets, {
    usageLog: [{ promptTokens: 800, cachedTokens: 0, completionTokens: 200 }],
    async chat() { return { text: "Fama-MacBeth 标准误在公司效应下可能偏低，但具体倍数未算。", model: "mock-vanilla" }; },
  }, { ...opts, ablation: "vanilla" });
  const r03Sandbox = await runSingleExamQuestion(q03, datasets, {
    usageLog: [{ promptTokens: 2000, cachedTokens: 1200, completionTokens: 400 }],
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, configured: true, label: "mock-sb", contextWindow: "128k", contextPreset: FinAPI.getContextPreset("128k") }),
    getContextPreset: id => FinAPI.getContextPreset(id || "128k"),
    estimateTokens: s => FinAPI.estimateTokens(s),
    parseLooseJSON: raw => FinAPI.parseLooseJSON(raw),
    normalizeUsage: raw => FinAPI.normalizeUsage(raw),
    async chat() { return { text: JSON.stringify({ type: "answer", text: q03.refSample }), model: "mock-sb" }; },
  }, { ...opts, ablation: "sandbox-only" });
  assert("S5_mocked_FinDeskAgent_E2E_and_3_tier_ablation_modes",
    r11.status === "done" && r11.grade.score >= 95 && r11.audit?.passed === true &&
    r03.status === "done" && r03.grade.score >= 95 && r03.toolsUsed.includes("join") &&
    r11Vanilla.ablation === "vanilla" && r11Vanilla.grade.score < r11.grade.score &&
    r03Sandbox.ablation === "sandbox-only",
    `Full(Q11=${r11.grade.score}, Q03=${r03.grade.score}, audit=${r11.audit?.passed}) vs Vanilla(Q11=${r11Vanilla.grade.score}) & SandboxOnly(ok)`
  );

  const allPass = checks.every(c => c.passed);
  console.log(`\n========================================`);
  console.log(`FE-EXAM-30 OFFLINE SMOKE: ${checks.filter(c => c.passed).length}/${checks.length} checks PASS (${((Date.now() - t0) / 1000).toFixed(2)}s)`);
  console.log(`========================================`);
  if (!allPass) process.exit(1);
}

/* ==================== LIVE API 30-QUESTION EXECUTION (--live ONLY) ==================== */

async function runLiveExam(opts) {
  console.log("=== FINDEX v5.1 FINANCIAL ECONOMETRICS 30-QUESTION LIVE API EXAM ===");
  const allDatasets = generateAllExamDatasets();
  const endpoint = await startLiveProxy();
  const resultsPath = path.join(opts.outDir, opts.resultsFile);
  let state = {
    mode: "live",
    model: endpoint.model,
    effort: opts.effort,
    startedAt: new Date().toISOString(),
    questions: {},
  };
  if (opts.resume && existsSync(resultsPath)) {
    try {
      const prev = JSON.parse(await readFile(resultsPath, "utf8"));
      if (prev && typeof prev.questions === "object") state = { ...state, ...prev, mode: "live", model: endpoint.model };
      console.log(`  [RESUME] Loaded ${Object.values(state.questions).filter(x => x.status === "done").length} completed questions from ${resultsPath}`);
    } catch {}
  }

  const targets = EXAM_QUESTIONS.filter(q => (!opts.only || opts.only.has(q.id)) && (!opts.resume || state.questions[q.id]?.status !== "done"));
  console.log(`  Endpoint: ${endpoint.origin} (model=${endpoint.model}) | Queue=${targets.length} questions | Concurrency=${opts.concurrency} | Effort=${opts.effort}`);

  let cursor = 0;
  let fatalError = null;
  let writeChain = Promise.resolve();
  const persist = () => { writeChain = writeChain.then(() => saveCheckpoint(opts, state)); return writeChain; };

  async function worker(wid) {
    while (!fatalError) {
      const idx = cursor++;
      if (idx >= targets.length) break;
      const q = targets[idx];
      console.log(`  [W${wid}] Running ${q.id} (Ch${q.chapter} ${q.type}): ${q.title}...`);
      const api = createLiveEvalApi(endpoint, { contextWindow: opts.contextWindow, allowStream: opts.stream });
      try {
        const res = await runSingleExamQuestion(q, allDatasets, api, opts);
        state.questions[q.id] = res;
        await persist();
        const kv = res.usage?.promptTokens > 0 ? `${((res.usage.cachedTokens / res.usage.promptTokens) * 100).toFixed(0)}%` : "0%";
        console.log(`  [W${wid}] DONE ${q.id}: Score=${res.grade.score}/100 | Audit=${res.audit?.passed ? "PASS" : "FAIL"} | Tools=${res.toolsUsed.length} | KV=${kv} | ${(res.elapsedMs / 1000).toFixed(1)}s`);
      } catch (err) {
        state.questions[q.id] = { id: q.id, chapter: q.chapter, type: q.type, title: q.title, status: "error", error: String(err?.message || err), elapsedMs: 0 };
        await persist();
        console.error(`  [W${wid}] ERROR ${q.id}: ${err?.message || err}`);
        if (err?.fatalQuota) {
          fatalError = err;
          break;
        }
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: Math.min(opts.concurrency, Math.max(1, targets.length)) }, (_, k) => worker(k + 1)));
    await persist();
  } finally {
    if (endpoint.ownedServer) {
      try { endpoint.ownedServer.kill(); } catch {}
    }
  }

  const done = Object.values(state.questions).filter(x => x.status === "done");
  const meanScore = done.length ? done.reduce((s, x) => s + x.grade.score, 0) / done.length : 0;
  console.log(`\n========================================`);
  console.log(`LIVE EXAM COMPLETE: ${done.length}/${EXAM_QUESTIONS.length} done | Mean Score: ${meanScore.toFixed(2)}/100`);
  console.log(`Saved: ${path.join(opts.outDir, opts.reportFile)} & ${resultsPath}`);
  console.log(`========================================`);
  if (fatalError) {
    console.error(`ABORTED DUE TO FATAL API ERROR: ${fatalError.message}`);
    process.exit(2);
  }
}

/* ==================== MAIN ==================== */

async function runCompareAblations(opts) {
  const files = [
    ["Vanilla LLM (Zero-Tool)", "fe-exam-30-results-vanilla.json"],
    ["Sandbox-Only (No Engines/Audit)", "fe-exam-30-results-sandbox-only.json"],
    ["Full Findex (78 Engines + 14 Audit)", "fe-exam-30-results.json"],
  ];
  const rows = [];
  for (const [label, fname] of files) {
    const fpath = path.join(opts.outDir, fname);
    if (!existsSync(fpath)) continue;
    const st = JSON.parse(await readFile(fpath, "utf8"));
    const done = Object.values(st.questions || {}).filter((x) => x && x.status === "done");
    if (!done.length) continue;
    const mean = (arr) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0);
    const allScores = done.map((x) => x.grade.score);
    const thScores = done.filter((x) => x.type === "Theory/ID").map((x) => x.grade.score);
    const empScores = done.filter((x) => x.type === "Empirical/CSV").map((x) => x.grade.score);
    const d2Scores = done.map((x) => x.grade.dimensions.D2_numeric);
    const passCount = done.filter((x) => x.grade.passed).length;
    rows.push({
      label,
      n: done.length,
      mean: mean(allScores).toFixed(2),
      theory: mean(thScores).toFixed(2),
      empirical: mean(empScores).toFixed(2),
      d2Numeric30: mean(d2Scores).toFixed(2),
      passRate: `${passCount}/${done.length} (${((passCount / done.length) * 100).toFixed(1)}%)`,
    });
  }
  const md = [
    "# Findex Counterfactual Ablation Study (Treatment Effect Identification)",
    "",
    "| Experimental Group | N | Overall Mean | Theory/ID | Empirical/CSV | D2 Numeric (/30) | Pass Rate (>=80 & Audit Clean) |",
    "| :--- | :-: | ---: | ---: | ---: | ---: | :---: |",
    ...(rows.length
      ? rows.map((r) => `| **${r.label}** | ${r.n} | **${r.mean}** | ${r.theory} | ${r.empirical} | ${r.d2Numeric30} | ${r.passRate} |`)
      : ["| *(Run `--live --ablation=vanilla`, `--live --ablation=sandbox-only`, and `--live --ablation=full` to populate live comparison)* | — | — | — | — | — | — |"]),
    "",
  ].join("\n");
  const outMd = path.join(opts.outDir, "fe-exam-30-ablation-comparison.md");
  await writeFile(outMd, md, "utf8");
  console.log(md);
  console.log(`Saved ablation comparison table -> ${outMd}`);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.compareAblations) await runCompareAblations(opts);
  else if (opts.live) await runLiveExam(opts);
  else await runOfflineSmoke(opts);
}
