import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./dist/desk-fonts.js";
import "./dist/desk-art.js";
import "./dist/api.js";
import "./dist/math.js";
import "./dist/stocks-catalog.js";
import "./dist/stocks.js";
import "./dist/technicals.js";
import "./dist/market.js";
import "./dist/ui.js";
import "./dist/parsers.js";
import "./dist/data-store.js";
import "./dist/desk-files.js";
import "./dist/desk-transform.js";
import "./dist/analytics.js";
import "./dist/empirical-methods.js";
import "./dist/desk-sandbox.js";
import "./dist/desk-tools.js";
import "./dist/desk-skills.js";
import "./dist/desk-harness.js";
import "./dist/desk-agent.js";
import "./dist/desk-studio-tools.js";

const signal = () => new AbortController().signal;

async function makeTable(name, columns, rows, labels = {}) {
  const objects = rows.map(r => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? ""])));
  return FinStore.fromDataset(name, { columns, rows: objects, format: "测试", meta: { labels } });
}

function makeCtx(entries) {
  const tables = new Map(Object.entries(entries));
  let next = tables.size;
  const outputs = [], recipes = [];
  return {
    tables,
    signal: signal(),
    recipes,
    outputs,
    add(entry) {
      const id = "T" + (++next);
      tables.set(id, entry);
      outputs.push({ id, entryId: entry.id, name: entry.name, rows: entry.rowCount });
      return id;
    },
  };
}

test("inspect 返回样本值、低基数频数、分位数及空列/重复列/极端值质量提示", async () => {
  const rows = [];
  for (let i = 1; i <= 40; i++) {
    const val = i === 40 ? 99999 : i * 0.5;
    rows.push([String(i).padStart(6, "0"), i % 2, val, val, i === 1 ? "水印" : "", "常量"]);
  }
  const t = await makeTable("quality.csv", ["证券代码", "flag", "x", "x_dup", "_", "const_col"], rows, { flag: "二元标识" });
  const ctx = makeCtx({ T1: t });
  const res = await FinDeskTools.execute("inspect", { table: "T1" }, ctx);
  const byName = Object.fromEntries(res.fields.map(f => [f.field, f]));
  assert.equal(byName["证券代码"].type, "zeroPaddedCode");
  assert.deepEqual(byName["证券代码"].samples.slice(0, 2), ["000001", "000002"]);
  assert.equal(byName.flag.type, "binary");
  assert.deepEqual(byName.flag.topValues, { "0": 20, "1": 20 });
  assert.equal(byName.x.p50, 10.25);
  assert.equal(res.sampleRows.length, 3);
  assert.ok(res.issues.emptyOrSparse.some(s => s.startsWith("_")));
  assert.ok(res.issues.constant.some(s => s.startsWith("const_col")));
  assert.ok(res.issues.possibleDuplicates.some(s => s.includes("x_dup") && s.includes("x")));
  assert.ok(res.issues.extremeOutliers.some(s => s.startsWith("x ")));
});

test("join 支持显式 leftOn/rightOn、m:1 多粒度合并、键格式标准化与零匹配自动诊断", async () => {
  const firms = await makeTable("firms", ["Code", "Year", "y"], [
    ["1", "2020", "10"], ["1", "2021", "12"], ["2", "2020", "8"], ["2", "2021", "9"]
  ]);
  const controls = await makeTable("controls", ["股票代码", "证券代码", "年份", "所属城市代码", "Size"], [
    ["1", "000001", "2020", "440300", "20"],
    ["1", "000001", "2021", "440300", "21"],
    ["2", "000002", "2020", "110000", "19"],
    ["2", "000002", "2021", "110000", "19.5"],
  ]);
  const cities = await makeTable("cities", ["城市代码", "年份", "did"], [
    ["440300", "2020", "0"], ["440300", "2021", "1"],
    ["110000", "2020", "0"], ["110000", "2021", "0"],
  ]);
  const ctx = makeCtx({ T1: firms, T2: controls, T3: cities });

  const diag = await FinDeskTools.execute("join", { left: "T1", right: "T2", leftOn: ["Code", "Year"], rightOn: ["证券代码", "年份"], dryRun: true }, ctx);
  assert.equal(diag.matchedLeftRows, 0);
  assert.ok(diag.normalizationHint && ["integer", "stock6"].includes(diag.normalizationHint.rule));

  const j1 = await FinDeskTools.execute("join", { left: "T1", right: "T2", leftOn: ["Code", "Year"], rightOn: ["证券代码", "年份"], normalize: ["stock6", "exact"], mode: "inner", name: "企业合并" }, ctx);
  assert.equal(j1.rows, 4);
  assert.equal(j1.matchRate, 100);
  assert.equal(j1.cardinality, "1:1");

  const j2 = await FinDeskTools.execute("join", { left: j1.resultTable, right: "T3", leftOn: ["所属城市代码", "Year"], rightOn: ["城市代码", "年份"], mode: "left", name: "三表合并" }, ctx);
  assert.equal(j2.rows, 4);
  assert.equal(j2.matchRate, 100);
  assert.ok(j2.addedColumns.includes("did"));

  const extra = await makeTable("extra", ["Code", "Year", "y"], [["1", "2020", "99"], ["3", "2020", "77"]]);
  ctx.tables.set("T6", extra);
  const jOuter = await FinDeskTools.execute("join", { left: "T1", right: "T6", leftOn: ["Code", "Year"], rightOn: ["Code", "Year"], mode: "outer", conflict: "suffix" }, ctx);
  assert.equal(jOuter.rows, 5);
  assert.equal(jOuter.rightOnlyRows, 1);
  assert.ok(jOuter.addedColumns.includes("y_r"));
});

test("transform 组合流水线支持删空/重列、SQL/Python表达式筛选、去重、面板安全填充与滞后、公式构造与缩尾", async () => {
  const rows = [
    ["1", "2020", "0", "0", "10", "10", "100", "320281", "水印"],
    ["1", "2021", "0", "0", "20", "20", "200", "320281", ""],
    ["1", "2021", "0", "0", "20", "20", "", "320281", ""],
    ["1", "2023", "0", "0", "30", "30", "300", "320281", ""],
    ["2", "2020", "1", "0", "15", "15", "150", "110000", ""],
    ["3", "2020", "0", "1", "25", "25", "250", "110000", ""],
    ["4", "2020", "0", "0", "5000", "5000", "50", "440300", ""],
    ["5", "2020", "0", "0", "12", "12", "120", "440300", ""],
    ["6", "2020", "0", "0", "14", "14", "140", "440300", ""],
    ["7", "2020", "0", "0", "16", "16", "160", "440300", ""],
    ["8", "2020", "0", "0", "18", "18", "180", "440300", ""],
    ["9", "2020", "0", "0", "22", "22", "220", "440300", ""],
    ["10", "2020", "0", "0", "24", "24", "240", "440300", ""],
    ["11", "2020", "0", "0", "26", "26", "260", "440300", ""],
  ];
  const t = await makeTable("raw", ["Code", "Year", "是否stpt", "是否金融", "Mfee", "AgC1_1", "Employ", "所属城市代码", "_"], rows);
  const ctx = makeCtx({ T1: t });

  const res = await FinDeskTools.execute("transform", {
    table: "T1",
    name: "清洗后样本",
    steps: [
      { op: "dropColumns", empty: true, duplicates: true },
      { op: "deduplicate", keys: ["Code", "Year"], keep: "mostComplete" },
      { op: "filter", expr: "是否stpt = 0 and 是否金融 <> 1 and Mfee is not null" },
      { op: "formatKey", column: "Code", target: "证券代码6位", rule: "stock6" },
      { op: "compute", name: "地级市代码", expr: "substr(所属城市代码, 0, 4) + '00'" },
      { op: "compute", name: "ln_Employ", expr: "ln(Employ + 1)" },
      { op: "panelOp", id: "Code", time: "Year", column: "Mfee", kind: "lag", periods: 1, name: "L_Mfee" },
      { op: "winsorize", columns: ["Mfee"], lower: 0.05, upper: 0.95 },
    ],
  }, ctx);

  assert.equal(res.inputRows, 14);
  assert.equal(res.outputRows, 11);
  const cleaned = await FinStore.read(ctx.tables.get(res.resultTable));
  assert.ok(!cleaned.columns.includes("_"));
  assert.ok(!cleaned.columns.includes("AgC1_1"));
  const r2021 = cleaned.rows.find(r => r.Code === "1" && r.Year === "2021");
  const r2023 = cleaned.rows.find(r => r.Code === "1" && r.Year === "2023");
  const rOut = cleaned.rows.find(r => r.Code === "4");
  assert.equal(r2021.Employ, "200");
  assert.equal(r2021["证券代码6位"], "000001");
  assert.equal(r2021["地级市代码"], "320200");
  assert.equal(r2021.L_Mfee, "10");
  assert.equal(r2023.L_Mfee, "");
  assert.ok(Number(rOut.Mfee) < 5000);
  assert.ok(Math.abs(Number(r2021.ln_Employ) - Math.log(201)) < 1e-10);

  await assert.rejects(FinDeskTools.execute("transform", {
    table: "T1",
    steps: [{ op: "fillMissing", columns: ["Employ"], strategy: "ffill" }],
  }, ctx), /groupBy/);
});

test("describe、compare(含缩尾/交互FE/共线控制自动剔除/复算)与 robustness(eventStudy) 在已知数据生成过程上准确还原参数", async () => {
  const rows = [];
  for (let i = 1; i <= 30; i++) {
    const cohort = i <= 10 ? 2015 : i <= 20 ? 2017 : null;
    const ind = i % 3 === 0 ? "A" : i % 3 === 1 ? "B" : "C";
    for (let yr = 2011; yr <= 2020; yr++) {
      const treated = cohort !== null && yr >= cohort ? 1 : 0;
      const x1 = ((i * 7 + yr * 3) % 13) / 5;
      const indYrShock = (ind === "A" ? 0.3 : ind === "B" ? -0.2 : 0.1) * (yr - 2010);
      const eps = (((i * 31 + yr * 17) % 19) - 9) * 0.01;
      const y = 1.0 + i * 0.2 + (yr - 2010) * 0.4 + indYrShock + 2.5 * treated + 0.8 * x1 + eps;
      rows.push([String(i), String(yr), ind, String(cohort ? 1 : 0), String(treated), String(y), String(x1), String(x1)]);
    }
  }
  const t = await makeTable("did_panel.csv", ["firm", "year", "ind", "treat", "did", "y", "x1", "x1_dup"], rows);
  const ctx = makeCtx({ T1: t });

  const desc = await FinDeskTools.execute("describe", { table: "T1", columns: ["y", "did", "x1"], correlations: true, vif: true, byGroup: "treat" }, ctx);
  assert.equal(desc.stats.length, 3);
  assert.equal(desc.balance.variables.length, 3);
  assert.equal(desc.correlations.vars.length, 3);

  const cmp = await FinDeskTools.execute("compare", {
    table: "T1", y: "y", x: "did", controls: ["x1", "x1_dup"],
    entity: "firm", time: "year", extraFE: ["ind#year"], cluster: "firm", winsorPct: 0.01,
  }, ctx);
  assert.equal(cmp.estimable, true);
  const main = cmp.models.at(-1);
  assert.ok(main.omitted.includes("x1_dup"));
  assert.ok(Math.abs(main.coefficient - 2.5) < 0.08, "expected ~2.5 got " + main.coefficient);

  const tmp = await mkdtemp(path.join(tmpdir(), "findex-replay-ext-"));
  try {
    const input = path.join(tmp, t.name), recipe = path.join(tmp, "recipe.json");
    await writeFile(input, [t.columns, ...rows].map(r => r.join(",")).join("\n"));
    await writeFile(recipe, JSON.stringify({ version: 1, recipes: ctx.recipes }));
    const replay = fileURLToPath(new URL("./replay-desk.mjs", import.meta.url));
    const out = execFileSync(process.execPath, [replay, recipe, input], { stdio: "pipe", encoding: "utf8" });
    assert.match(out, /主规格 N=300/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }

  const es = await FinDeskTools.execute("robustness", {
    table: "T1", kind: "eventStudy", y: "y", treatment: "did", controls: ["x1"],
    entity: "firm", time: "year", extraFE: ["ind#year"], cluster: "firm", pre: 3, post: 3, ref: -1,
  }, ctx);
  assert.equal(es.preTrendSummary.significantAt5Pct, 0);
  assert.ok(es.staggeredCaveat);
  const t0 = es.periods.find(p => p.relTime === 0);
  const post2 = es.periods.find(p => p.relTime === 2);
  assert.ok(Math.abs(t0.coef - 2.5) < 0.08);
  assert.ok(Math.abs(post2.coef - 2.5) < 0.08);

  await assert.rejects(FinDeskTools.execute("robustness", {
    table: "T1", kind: "eventStudy", y: "y", treatment: "did", eventTime: "year",
    entity: "firm", time: "year", cluster: "firm",
  }, ctx), /eventTime/);

  const pl = await FinDeskTools.execute("robustness", {
    table: "T1", kind: "placebo", y: "y", x: "did", controls: ["x1"],
    entity: "firm", time: "year", extraFE: ["ind#year"], cluster: "firm", runs: 80,
  }, ctx);
  assert.ok(Math.abs(pl.placeboMean) < 0.2);
  assert.ok(pl.empiricalP < 0.05);
});

test("FinDeskAgent 支持批量并行工具调用、持久工作记忆账本与满步数优雅总结", async () => {
  const t1 = await makeTable("a.csv", ["id", "x"], [["1", "2"], ["2", "4"]]);
  const t2 = await makeTable("b.csv", ["id", "z"], [["1", "10"], ["2", "20"]]);
  let turn = 0;
  let turn1Prefix = "";
  const api = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-model" }),
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      turn++;
      const tailMsg = messages.at(-1).content;
      if (turn === 1) {
        turn1Prefix = messages[0].content;
        return { text: JSON.stringify({ type: "tools", calls: [{ name: "inspect", args: { table: "T1" } }, { name: "inspect", args: { table: "T2" } }] }) };
      }
      assert.equal(messages[0].content, turn1Prefix, "v5.0 immutable prefix must remain byte-identical across turns");
      if (turn === 2) {
        assert.match(tailMsg, /completedSteps/);
        assert.match(tailMsg, /inspect\(T1\)/);
        assert.match(tailMsg, /inspect\(T2\)/);
        return { text: JSON.stringify({ type: "tool", name: "join", args: { left: "T1", right: "T2", leftOn: ["id"], rightOn: ["id"], name: "合并测试" } }) };
      }
      assert.match(tailMsg, /"id":"T3"/);
      return { text: JSON.stringify({ type: "answer", text: "已完成批量检查并合并生成 T3。" }) };
    },
  };
  const r = await FinDeskAgent.run({ messages: [{ role: "user", text: "合并这两张表" }], tables: new Map([["T1", t1], ["T2", t2]]), api, signal: signal() });
  assert.equal(r.text, "已完成批量检查并合并生成 T3。");
  assert.equal(r.outputs.length, 1);
  assert.equal(r.outputs[0].id, "T3");
  assert.ok(r.trace.some(s => s.name === "join" && s.state === "done"));

  let calls = 0;
  const limitApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock" }),
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      calls++;
      if (/工具调用预算已满/.test(messages.at(-1).content)) {
        return { text: JSON.stringify({ type: "answer", text: "已汇总全部完成步骤的真实结果。" }) };
      }
      return { text: JSON.stringify({ type: "tool", name: "calculate", args: { expression: `${calls}+1` } }) };
    },
  };
  const r2 = await FinDeskAgent.run({ messages: [{ role: "user", text: "连续算一下" }], tables: new Map([["T1", t1]]), api: limitApi, signal: signal() });
  assert.equal(r2.text, "已汇总全部完成步骤的真实结果。");
  assert.equal(r2.trace.length, 28);

  // Truncated long answer JSON recovers cleanly instead of discarding finished work
  const truncApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock" }),
    parseLooseJSON: JSON.parse,
    async chat() {
      return { text: '{"type":"answer","text":"这是一段完整的实证分析结果汇报，样本量为 18777，主回归系数显著为负，但由于输出很长末尾缺少右花括号' };
    },
  };
  const r3 = await FinDeskAgent.run({ messages: [{ role: "user", text: "汇报结果" }], tables: new Map(), api: truncApi, signal: signal() });
  assert.match(r3.text, /样本量为 18777/);
});

test("真实 ISSUE/120701 三份 Stata 表端到端检查、双阶段合并、清洗与 DID 回归", async (t) => {
  const { existsSync } = await import("node:fs");
  const base = new URL("../ISSUE/120701/", import.meta.url);
  if (!existsSync(new URL("Vtr.dta", base))) {
    t.skip("Optional gitignored ISSUE/120701/*.dta fixture not present");
    return;
  }
  const loadDta = async (name) => FinStore.importFile(new File([await readFile(new URL(name, base))], name));
  const t1 = await loadDta("Vtr.dta");
  const t2 = await loadDta("实证常用控制变量_原始未处理.dta");
  const t3 = await loadDta("中国制造2025试点示范城市数据.dta");
  const ctx = makeCtx({ T1: t1, T2: t2, T3: t3 });

  const rec12 = FinStore.recommend([t1, t2]);
  assert.deepEqual(rec12.keys, ["Code", "Year"]);

  const i1 = await FinDeskTools.execute("inspect", { table: "T1" }, ctx);
  assert.ok(i1.issues.emptyOrSparse.some(s => s.startsWith("_")));
  const i2 = await FinDeskTools.execute("inspect", { table: "T2", limit: 70 }, ctx);
  assert.equal(i2.fields.length, 69);
  assert.ok(i2.issues.possibleDuplicates.some(s => s.includes("AgC1_1") && s.includes("Mfee")));

  const j12 = await FinDeskTools.execute("join", { left: "T1", right: "T2", leftOn: ["Code", "Year"], rightOn: ["股票代码", "年份"], mode: "inner", name: "Vtr与控制变量" }, ctx);
  assert.equal(j12.rows, 66892);
  const j123 = await FinDeskTools.execute("join", { left: j12.resultTable, right: "T3", leftOn: ["所属城市代码", "Year"], rightOn: ["城市代码", "年份"], mode: "left", name: "三表合并" }, ctx);
  assert.equal(j123.rows, 66892);
  assert.equal(j123.matchedLeftRows, 60712);

  const cleaned = await FinDeskTools.execute("transform", {
    table: j123.resultTable,
    name: "实证清洗样本",
    steps: [
      { op: "dropColumns", empty: true, duplicates: true },
      { op: "filter", expr: "是否stpt == 0 && 是否金融 == 0" },
      { op: "dropMissing", columns: ["Vtr", "did"] },
      { op: "winsorize", columns: ["Vtr", "Size", "Lev", "ROA", "Cashflow", "Growth"], lower: 0.01, upper: 0.99 },
    ],
  }, ctx);
  assert.equal(cleaned.outputRows, 18793);

  const cmp = await FinDeskTools.execute("compare", {
    table: cleaned.resultTable, y: "Vtr", x: "did",
    controls: ["Size", "Lev", "ROA", "Cashflow", "Growth"],
    entity: "Code", time: "Year", cluster: "Code",
  }, ctx);
  assert.equal(cmp.estimable, true);
  assert.equal(cmp.complete, 18777);
  assert.equal(cmp.models.length, 3);
  const es = await FinDeskTools.execute("robustness", {
    table: cleaned.resultTable, kind: "eventStudy", y: "Vtr", treatment: "did",
    controls: ["Size", "Lev", "ROA", "Cashflow", "Growth"],
    entity: "Code", time: "Year", cluster: "Code", pre: 4, post: 4,
  }, ctx);
  assert.equal(es.n, 18777);
  assert.equal(es.periods.length, 9);
});

test("organize_files 分级整理右侧文件目录并记录表血缘，eventStudy 拦截静态 treat，renderProse 正确渲染星号加粗", async () => {
  const t1 = await makeTable("panel.csv", ["code", "year", "y", "x"], [
    ["1", "2020", "10", "0"], ["1", "2021", "15", "1"],
    ["2", "2020", "8", "0"], ["2", "2021", "9", "0"],
  ]);
  let workspace = null;
  const ctx = makeCtx({ T1: t1 });
  ctx.setWorkspace = (w) => { workspace = w; };
  ctx.add = (entry, meta = {}) => {
    const id = "T" + (ctx.tables.size + 1);
    ctx.tables.set(id, entry);
    ctx.outputs.push({ id, entryId: entry.id, name: entry.name, rows: entry.rowCount, ...meta });
    return id;
  };

  const tr = await FinDeskTools.execute("transform", {
    table: "T1", name: "panel_clean",
    steps: [{ op: "compute", name: "y2", expr: "y * 2" }],
  }, ctx);
  assert.equal(tr.resultTable, "T2");
  assert.deepEqual(ctx.outputs[0].parents, ["T1"]);
  assert.match(ctx.outputs[0].provenance, /基于 T1/);

  const org = await FinDeskTools.execute("organize_files", {
    summary: "已基于 T1 构造 y2 生成交付表 T2。",
    groups: [
      { title: "00 原始输入", items: [{ id: "T1", role: "raw", note: "原始面板" }] },
      { title: "01 清洗与交付", items: [{ id: "T2", role: "primary", parent: "T1", note: "新增 y2 = y*2" }] },
    ],
  }, ctx);
  assert.equal(org.groupsCount, 2);
  assert.equal(workspace.groups[1].items[0].role, "primary");

  // eventStudy rejects time-invariant treat column
  const staticRows = [];
  for (let i = 1; i <= 20; i++) {
    const treat = i <= 10 ? 1 : 0;
    for (let yr = 2015; yr <= 2020; yr++) {
      staticRows.push({ firm: String(i), year: String(yr), treat: String(treat), y: String(i + yr * 0.1) });
    }
  }
  const dsStatic = { columns: ["firm", "year", "treat", "y"], rows: staticRows };
  assert.throws(
    () => FinAnalytics.eventStudy(dsStatic, { y: "y", idCol: "firm", timeCol: "year", treatmentCol: "treat", clusterCol: "firm" }),
    /静态分组标识/
  );

  // renderProse handles bold with significance stars cleanly
  const h1 = FinUI.renderProse("主规格：**-0.9023* (p=0.083)** 与 **-0.861***；普通：0.6412*** 和 0.5123***");
  assert.ok(!h1.includes("**"), "should not leak raw **: " + h1);
  assert.match(h1, /<strong>-0\.9023<sup>&#42;<\/sup> \(p=0\.083\)<\/strong>/);
  assert.match(h1, /<strong>-0\.861<sup>&#42;<\/sup><\/strong>/);
  assert.match(h1, /0\.6412<sup>&#42;&#42;&#42;<\/sup>/);
  assert.match(h1, /0\.5123<sup>&#42;&#42;&#42;<\/sup>/);
});

test("finance 金融估值与风险工具精确核算 DCF/WACC/债券/BS期权/风险收益/杜邦分解", async () => {
  const ctx = makeCtx({});
  const dcf = await FinDeskTools.execute("finance", {
    kind: "dcf", cashflows: [10, 12, 14, 16, 18], rate: 0.1, terminalGrowth: 0.025, initialInvestment: 120,
  }, ctx);
  assert.ok(dcf.enterpriseValue > 180 && dcf.enterpriseValue < 220);
  assert.ok(dcf.npv > 60 && dcf.irr > 0.15);
  assert.equal(dcf.sensitivity.length, 3);

  const wacc = await FinDeskTools.execute("finance", {
    kind: "wacc", equity: 70, debt: 30, rf: 0.03, beta: 1.2, erp: 0.05, costOfDebt: 0.05, taxRate: 0.25,
  }, ctx);
  // ke = 0.09, afterTaxKd = 0.0375, wacc = 0.7*0.09 + 0.3*0.0375 = 0.07425
  assert.ok(Math.abs(wacc.wacc - 0.07425) < 1e-6);

  const bond = await FinDeskTools.execute("finance", {
    kind: "bond", face: 100, couponRate: 0.05, ytm: 0.05, years: 5, freq: 2,
  }, ctx);
  assert.ok(Math.abs(bond.price - 100) < 1e-6);
  const bondRoundTrip = await FinDeskTools.execute("finance", {
    kind: "bond", face: 100, couponRate: 0.05, price: bond.price, years: 5, freq: 2,
  }, ctx);
  assert.ok(Math.abs(bondRoundTrip.ytm - 0.05) < 1e-5);
  assert.ok(bond.modifiedDuration > 4.2 && bond.modifiedDuration < 4.5);

  const call = await FinDeskTools.execute("finance", { kind: "option", spot: 100, strike: 100, rate: 0.05, vol: 0.2, years: 1, type: "call" }, ctx);
  const put = await FinDeskTools.execute("finance", { kind: "option", spot: 100, strike: 100, rate: 0.05, vol: 0.2, years: 1, type: "put" }, ctx);
  // Put-Call Parity: C - P == S - K * exp(-rT)
  assert.ok(Math.abs((call.price - put.price) - (100 - 100 * Math.exp(-0.05))) < 1e-4);
  assert.ok(Math.abs(call.price - 10.4506) < 0.01);

  const risk = await FinDeskTools.execute("finance", {
    kind: "risk", prices: [100, 105, 102, 110, 108, 120], rf: 0.02, periodsPerYear: 12,
  }, ctx);
  assert.ok(risk.totalReturnPct > 19.9 && risk.maxDrawdownPct < 0 && Number.isFinite(risk.sharpe));

  const dp = await FinDeskTools.execute("finance", {
    kind: "dupont", netIncome: 15, revenue: 100, assets: 200, equity: 100, ebt: 20, ebit: 25,
  }, ctx);
  assert.equal(dp.roePct, 15);
  assert.equal(dp.fiveFactor.ebitMarginPct, 25);
});

test("上下文窗口多档切换（64K–1M）、live context/phase 回调、结构化 brief 与可读性图表/提示框渲染", async () => {
  assert.deepEqual(FinAPI.CONTEXT_PRESETS.map(p => p.id), ["64k", "128k", "256k", "512k", "1m"]);
  assert.equal(FinAPI.getContextPreset("32k").id, "64k");
  assert.equal(FinAPI.getContextPreset("200k").id, "256k");
  const est = FinDeskAgent.estimateContext({ messages: [{ role: "user", text: "你好" }], tables: new Map(), contextWindow: "128k", api: FinAPI });
  assert.equal(est.presetId, "128k");
  assert.equal(est.limitTokens, 131072);
  assert.ok(est.usedTokens > 1000 && est.pct < 20);
  const est1m = FinDeskAgent.estimateContext({ messages: [{ role: "user", text: "你好" }], tables: new Map(), contextWindow: "1m", api: FinAPI });
  assert.equal(est1m.presetId, "1m");
  assert.equal(est1m.limitTokens, 1048576);
  assert.equal(est1m.maxOutputTokens, 32768);

  const seenCtx = [], seenPhases = [];
  let step = 0;
  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "32k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(_req, opts) {
      step++;
      if (step === 1) {
        assert.equal(opts.maxTokens, 12288);
        return { text: JSON.stringify({ type: "tool", name: "finance", args: { kind: "wacc", equity: 60, debt: 40, costOfEquity: 0.1, costOfDebt: 0.05, taxRate: 0.25 } }) };
      }
      return {
        text: JSON.stringify({
          type: "answer",
          headline: "WACC 为 7.50%，资本结构较为稳健。",
          stance: "估值基准",
          kpis: [{ label: "WACC", value: "7.50%", tone: "pos" }],
          risks: ["债务利率上行 100bp 将抬升 WACC 约 30bp"],
          text: "> [!SUMMARY] 结论要点\n> WACC 为 **7.50%**。\n\n> [!RISK]\n> 对折现率敏感。\n\n```findex-chart\n{\"type\":\"bar\",\"title\":\"资本成本对比\",\"unit\":\"%\",\"labels\":[\"Ke\",\"税后Kd\",\"WACC\"],\"series\":[{\"name\":\"成本\",\"values\":[10,3.75,7.5]}]}\n```",
        }),
      };
    },
  };
  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "算下 WACC" }],
    tables: new Map(),
    contextWindow: "32k",
    api: mockApi,
    signal: signal(),
    onContext: (c) => seenCtx.push(c),
    onPhase: (p) => seenPhases.push(p),
  });
  assert.equal(seenCtx.at(-1).presetId, "64k");
  assert.ok(seenPhases.includes("quant"));
  assert.equal(out.brief.headline, "WACC 为 7.50%，资本结构较为稳健。");
  assert.equal(out.brief.kpis[0].value, "7.50%");

  const rendered = FinUI.renderProse(out.text);
  assert.match(rendered, /prose-callout is-summary/);
  assert.match(rendered, /prose-callout is-risk/);
  assert.match(rendered, /fin-chart-card/);
  assert.match(rendered, /plot-svg/);

  assert.match(FinArt.workStage("quant"), /work-stage-svg/);
  assert.match(FinArt.workStage("write"), /st-nib/);
  assert.match(FinArt.ctxRing(42), /ctx-ring/);
});

test("FinFiles 生成真实可往返解析的 Word(.docx)、多 Sheet Excel(.xlsx)、HTML 报告与 CSV", async () => {
  const md = "# 投研报告\n\n> [!SUMMARY] 核心要点\n> 估值 **246.08 亿元**。\n\n## 明细表\n\n| 指标 | 数值 |\n|---|---:|\n| 企业价值 | 246.08 |\n| 终值占比 | 75.6% |\n";
  const docxBytes = FinFiles.exportDocx(md, { title: "投研报告" });
  assert.equal(docxBytes[0], 0x50); // PK zip magic
  assert.equal(docxBytes[1], 0x4b);
  const extractedWord = await FinData.readWordText(new File([docxBytes], "report.docx"));
  assert.match(extractedWord, /投研报告/);
  assert.match(extractedWord, /246\.08/);
  assert.match(extractedWord, /终值占比/);

  const xlsxBytes = FinFiles.exportXlsx([
    { name: "股票样本", columns: ["证券代码", "名称", "ROE"], rows: [["000001", "平安银行", 11.25], ["600519", "贵州茅台", 32.8]] },
    { name: "敏感性", columns: ["WACC", "EV"], rows: [["8.5%", 288.99], ["9.5%", 246.08]] },
  ]);
  const parsedS1 = await FinData.parseXLSX(xlsxBytes.buffer, 0);
  assert.equal(parsedS1.rows.length, 2);
  assert.equal(parsedS1.rows[0]["证券代码"], "000001"); // leading zero preserved!
  assert.equal(parsedS1.rows[1].ROE, "32.8");
  const parsedS2 = await FinData.parseXLSX(xlsxBytes.buffer, 1);
  assert.equal(parsedS2.rows[1].EV, "246.08");

  const html = FinFiles.exportHtml(md, { title: "投研报告" });
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /prose-callout is-summary/);
  assert.match(html, /window\.print\(\)/);
});

test("write_file 分段追加长文档、打包多表 Excel、反幻觉文件交付拦截与超长文本自动续写", async () => {
  const t1 = await makeTable("firms.csv", ["code", "y"], [["000001", "10"], ["000002", "20"]]);
  const t2 = await makeTable("summary.csv", ["group", "mean"], [["A", "15"]]);

  // 1) Anti-hallucination guard catches fake "已写入右侧 .md" and forces real write_file + append!
  let turn1 = 0;
  const delivered = [];
  const guardApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      turn1++;
      if (turn1 === 1) {
        // Hallucinated file delivery without calling write_file!
        return { text: JSON.stringify({ type: "answer", text: "完整参考解答已写入右侧 Markdown 文件 题库参考解答.md，覆盖全部 10 题。" }) };
      }
      if (turn1 === 2) {
        assert.match(messages.at(-1).content, /核验拦截.*write_file/);
        return { text: JSON.stringify({ type: "tool", name: "write_file", args: { mode: "create", name: "题库参考解答.md", content: "# 参考解答\n\n## Q01\n第一题完整分析。" } }) };
      }
      if (turn1 === 3) {
        return { text: JSON.stringify({ type: "tool", name: "write_file", args: { file: "F1", mode: "append", content: "## Q02\n第二题完整分析。" } }) };
      }
      if (turn1 === 4) {
        return { text: JSON.stringify({ type: "tool", name: "write_file", args: { mode: "create", name: "数据汇总.xlsx", format: "xlsx", tables: ["T1", "T2"] } }) };
      }
      return { text: JSON.stringify({ type: "answer", text: "已真实生成并写入 题库参考解答.md（F1）与 数据汇总.xlsx（F2）。" }) };
    },
  };
  const r1 = await FinDeskAgent.run({
    messages: [{ role: "user", text: "交付 md 和 xlsx 文件给我" }],
    tables: new Map([["T1", t1], ["T2", t2]]),
    api: guardApi,
    signal: signal(),
    onArtifact: (meta, payload) => delivered.push({ meta, payload }),
  });
  assert.equal(r1.files.length, 2);
  assert.equal(r1.files[0].id, "F1");
  assert.equal(r1.files[0].name, "题库参考解答.md");
  const f1Stored = await FinStore.getArtifact(r1.files[0].storageId);
  assert.match(f1Stored.content, /第一题完整分析/);
  assert.match(f1Stored.content, /第二题完整分析/);
  const f2Stored = await FinStore.getArtifact(r1.files[1].storageId);
  assert.equal(f2Stored.sheets.length, 2);
  const f2Built = FinFiles.buildDownload({ ...r1.files[1], ...f2Stored }, "xlsx");
  const f2Parsed = await FinData.parseXLSX(f2Built.data.buffer, 0);
  assert.equal(f2Parsed.rows[0].code, "000001");

  // 2) Seamless auto-continuation when finishReason === "length"
  let turn2 = 0;
  const contApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "64k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat() {
      turn2++;
      if (turn2 === 1) {
        return { text: '{"type":"answer","text":"## 一、资产配置\\n1. A股：红利占优。\\n2. 港股：对海外流动性', finishReason: "length" };
      }
      return { text: JSON.stringify({ type: "answer", text: "（美元、美债利率）高度敏感，建议逢低分批配置。\n\n## 二、风险提示\n注意汇率波动。" }), finishReason: "stop" };
    },
  };
  const r2 = await FinDeskAgent.run({
    messages: [{ role: "user", text: "写一份五大类资产长研报" }],
    tables: new Map(),
    api: contApi,
    signal: signal(),
  });
  assert.equal(turn2, 2);
  assert.match(r2.text, /A股：红利占优/);
  assert.match(r2.text, /建议逢低分批配置/);
  assert.match(r2.text, /注意汇率波动/);
  assert.ok(!r2.text.includes("已在末尾截断"));

  // 3) Truncated document JSON recovers BOTH text & document into F1 AND auto-continues document body!
  let turn3 = 0;
  const docContApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat() {
      turn3++;
      if (turn3 === 1) {
        return {
          text: '{"type":"answer","text":"完整解答已写入右侧文件。","document":{"name":"全套解答.md","body":"# 全套解答\\n\\n## Q01\\n前半部分内容已写出',
          finishReason: "length",
        };
      }
      return { text: JSON.stringify({ type: "answer", text: "，并在续写段补齐 Q02–Q10 全部核算结论。" }), finishReason: "stop" };
    },
  };
  const r3 = await FinDeskAgent.run({
    messages: [{ role: "user", text: "交付完整解答 md" }],
    tables: new Map(),
    api: docContApi,
    signal: signal(),
  });
  assert.equal(r3.files.length, 1);
  assert.equal(r3.files[0].name, "全套解答.md");
  const dStored = await FinStore.getArtifact(r3.files[0].storageId);
  assert.match(dStored.content, /前半部分内容已写出/);
  assert.match(dStored.content, /补齐 Q02–Q10 全部核算结论/);
});

test("扩展 finance 引擎：DCF 股权桥敏感性、债券组合单位安全 DV01、多腿期权策略极值、并购增厚与 Put-Call Parity", async () => {
  const ctx = makeCtx({});

  // 1) DCF with equity bridge & per-share sensitivity grid
  const dcf = await FinDeskTools.execute("finance", {
    kind: "dcf",
    cashflows: [100, 112, 125, 138, 150],
    rate: 0.09,
    terminalGrowth: 0.03,
    netDebt: 200,
    shares: 100,
    rateGrid: [0.08, 0.09, 0.10],
    growthGrid: [0.02, 0.03, 0.04],
  }, ctx);
  assert.ok(Math.abs(dcf.equityValue - (dcf.enterpriseValue - 200)) < 1e-3);
  assert.ok(Math.abs(dcf.pricePerShare - dcf.equityValue / 100) < 1e-3);
  assert.equal(dcf.sensitivity.length, 3);
  assert.equal(Object.keys(dcf.sensitivity[0].values).length, 3);
  assert.equal(dcf.sensitivityRange.metric, "pricePerShare");
  assert.ok(dcf.sensitivityRange.min < dcf.pricePerShare && dcf.pricePerShare < dcf.sensitivityRange.max);
  // Every sensitivity cell carries exact equityValue & pricePerShare matching EV - netDebt
  for (const row of dcf.sensitivity) {
    for (const cell of Object.values(row.values)) {
      assert.ok(Math.abs(cell.equityValue - (cell.ev - 200)) < 0.02);
      assert.ok(Math.abs(cell.pricePerShare - cell.equityValue / 100) < 0.01);
    }
  }

  // 2) Bond portfolio: weighted duration/convexity, unit-safe DV01 (亿元 -> 万元/bp), scenarios & futures hedge
  const bp = await FinDeskTools.execute("finance", {
    kind: "bondPortfolio",
    unit: "亿元",
    positions: [
      { name: "短端利率债", mv: 3, duration: 2.0, convexity: 6, bucket: "short" },
      { name: "中端信用债", mv: 4, duration: 5.0, convexity: 32, bucket: "mid" },
      { name: "长端国债", mv: 3, duration: 8.75, convexity: 86.6667, bucket: "long" },
    ],
    scenarios: [
      { name: "平行上行100bp", shiftBps: 100 },
      { name: "陡峭化扭转", shiftsBps: { short: 25, mid: 60, long: 100 } },
    ],
    hedgeFuture: { name: "10年期国债期货", contractFace: 100, price: 102, ctdDuration: 8.5, cf: 1.02, unit: "万元" },
  }, ctx);
  assert.equal(bp.totalValue, 10);
  assert.ok(Math.abs(bp.weightedModDuration - 5.225) < 1e-4);
  // 10亿元 * 5.225 * 0.0001 = 0.005225亿元 = 52.25万元/bp = 522,500元/bp (NO 10x unit drop!)
  assert.ok(Math.abs(bp.dv01WanYuan - 52.25) < 1e-3);
  assert.ok(Math.abs(bp.dv01Yuan - 522500) < 10);
  assert.equal(bp.scenarios.length, 2);
  assert.ok(bp.scenarios[0].totalPnl < 0 && bp.scenarios[0].pctChange < -4.5);
  assert.ok(bp.scenarios[1].totalPnl > bp.scenarios[0].totalPnl); // twist hits less than parallel +100bp
  assert.ok(bp.hedge.contractsRounded > 500 && bp.hedge.contractsRounded < 700);

  // 3) Multi-leg option strategy: Protective Put & Collar exact maxLoss / maxProfit / breakeven
  const pPut = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 100,
    stockQty: 100,
    legs: [{ type: "put", side: "long", strike: 95, premium: 3, qty: 100 }],
  }, ctx);
  assert.equal(pPut.maxLoss, 800);
  assert.equal(pPut.maxProfit, "无限");
  assert.deepEqual(pPut.breakevens, [103]);

  const collar = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 100,
    stockQty: 100,
    legs: [
      { type: "put", side: "long", strike: 95, premium: 3, qty: 100 },
      { type: "call", side: "short", strike: 110, premium: 2, qty: 100 },
    ],
  }, ctx);
  assert.equal(collar.maxLoss, 600);
  assert.equal(collar.maxProfit, 900);
  assert.deepEqual(collar.breakevens, [101]);

  // 4) M&A accretion/dilution & blended after-tax cost of funds
  const maStock = await FinDeskTools.execute("finance", {
    kind: "ma",
    acquirerNetIncome: 1000,
    acquirerShares: 500,
    acquirerPrice: 20,
    targetNetIncome: 120,
    purchasePrice: 2400,
    stockAmount: 2400,
    taxRate: 0.25,
  }, ctx);
  assert.match(maStock.verdict, /摊薄/);
  assert.equal(maStock.funding.newSharesIssued, 120);
  assert.ok(maStock.breakevenPreTaxSynergy > 0);
  // Plugging breakevenPreTaxSynergy back produces zero accretion/dilution
  const maZero = await FinDeskTools.execute("finance", {
    kind: "ma",
    acquirerNetIncome: 1000,
    acquirerShares: 500,
    acquirerPrice: 20,
    targetNetIncome: 120,
    purchasePrice: 2400,
    stockAmount: 2400,
    taxRate: 0.25,
    preTaxSynergy: maStock.breakevenPreTaxSynergy,
  }, ctx);
  assert.ok(Math.abs(maZero.epsChangePct) < 0.01);

  const maCashDebt = await FinDeskTools.execute("finance", {
    kind: "ma",
    acquirerNetIncome: 1000,
    acquirerShares: 500,
    acquirerPrice: 20,
    targetNetIncome: 120,
    purchasePrice: 2400,
    cashAmount: 1200,
    cashRate: 0.02,
    debtAmount: 1200,
    debtRate: 0.06,
    taxRate: 0.25,
  }, ctx);
  assert.match(maCashDebt.verdict, /增厚/);
  assert.equal(maCashDebt.financingCost.blendedCashDebtAfterTaxRatePct, 3);
  assert.ok(Math.abs(maCashDebt.financingCost.impliedCashDebtPE - 33.33) < 0.05);

  // 5) Model-free Put-Call Parity check (works even without vol)
  const parity = await FinDeskTools.execute("finance", {
    kind: "option",
    spot: 100,
    strike: 100,
    rate: 0.05,
    years: 1,
    marketCall: 12,
    marketPut: 4,
  }, ctx);
  assert.equal(parity.parity.violated, true);
  assert.ok(parity.parity.deviation > 3);
  assert.match(parity.parity.arbitrage, /卖看涨/);
});

test("长文本自动提取全篇章节目录（防漏读尾部）、excerpt 大窗/范围读取与合规审计方法自动路由", async () => {
  const rows = [];
  for (let sec = 1; sec <= 10; sec++) {
    const title = sec === 10
      ? "## 第十章 财富合规适当性审核与投研备忘录复核"
      : `## 第${sec}章 专题分析模块 ${sec}`;
    rows.push({ 段落: String(rows.length + 1), 内容: title });
    for (let k = 0; k < 32; k++) {
      rows.push({ 段落: String(rows.length + 1), 内容: `第${sec}章正文第${k + 1}段：包含关键财务数据与限制约束条件。` });
    }
  }
  const docEntry = await FinStore.fromDataset("长文档测试.md", {
    columns: ["段落", "内容"],
    numericColumns: ["段落"],
    rows,
    format: "文本",
    meta: { deskText: true },
  });
  const ctx = makeCtx({ T1: docEntry });

  // Outline mode returns all 10 headings including tail chapter > paragraph 290
  const outline = await FinDeskTools.execute("excerpt", { table: "T1", outline: true }, ctx);
  assert.equal(outline.totalParagraphs, 330);
  assert.equal(outline.sections.length, 10);
  assert.match(outline.sections.at(-1).title, /第十章 财富合规适当性审核/);

  // Explicit start..end reads tail cleanly with unreadParagraphsRemaining === 0
  const tail = await FinDeskTools.execute("excerpt", { table: "T1", start: 298, end: 330 }, ctx);
  assert.equal(tail.unreadParagraphsRemaining, 0);
  assert.match(tail.paragraphs[0].text, /第十章 财富合规适当性审核/);

  // Agent turn-0 prompt automatically embeds document section outline (including tail) and routes compliance+evidence methods
  let capturedSys = "", capturedCtx = "";
  const api = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(messages, opts) {
      capturedSys = opts.system || "";
      capturedCtx = messages[0]?.content || "";
      return { text: JSON.stringify({ type: "answer", text: "已核对全篇目录并完成回复。" }) };
    },
  };
  await FinDeskAgent.run({
    messages: [{ role: "user", text: "请逐章解答附件中的全部问题" }],
    tables: new Map([["T1", docEntry]]),
    api,
    signal: signal(),
  });
  assert.match(capturedCtx, /第十章 财富合规适当性审核与投研备忘录复核/);
  assert.ok(capturedCtx.includes("财富管理合规与适当性"));
  assert.match(capturedCtx, /证据与投研核验/);
  assert.ok(capturedSys.length < 23000, `system prompt too large: ${capturedSys.length}`);
});

test("联网行情 quote（含 A/港/美股估值倍数）、financials 多期季报公告工具与防误拒联网拦截", async (t) => {
  // 1) Mocked fetch test for A-share, HK-share, US-share quote + fundamentals merge + financials
  const nowSec = Math.floor(Date.now() / 1000) - 10;
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=0.300750")) {
      return Response.json({ data: { f43: 20634, f57: "300750", f58: "宁德时代", f59: 2, f60: 20212, f86: nowSec, f105: 64530063000, f107: 0, f116: 954786700000, f117: 879135700000, f162: 1110, f163: 1322, f164: 1089, f167: 247, f168: 129, f170: 209, f173: 17.64, f183: 442137424000, f184: 56.19, f185: 31.6, f186: 22.72, f187: 15.72, f188: 64.23, f292: 2 } });
    }
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=105.NVDA")) {
      return Response.json({ data: { f43: 126900, f57: "NVDA", f58: "英伟达", f59: 3, f60: 125570, f86: nowSec, f107: 105, f116: 3045600000000, f117: 3045600000000, f162: 0, f164: 1346, f167: 1142, f168: 48, f170: 106, f292: 2 } });
    }
    if (u.includes("push2his.eastmoney.com/api/qt/stock/kline/get")) {
      const code = u.includes("300750") ? "300750" : "NVDA";
      const market = u.includes("300750") ? 0 : 105;
      return Response.json({ data: { code, market, klines: ["2026-10-01,200,202,205,198,100000", "2026-12-11,202,206.34,208,201,120000"] } });
    }
    if (u.includes("RPT_F10_FINANCE_MAINFINADATA")) {
      return Response.json({ success: true, result: { data: [{ SECURITY_CODE: "300750", SECURITY_NAME_ABBR: "宁德时代", REPORT_DATE: "2026-09-30 00:00:00", REPORT_DATE_NAME: "2026三季报", TOTALOPERATEREVE: 442137424000, TOTALOPERATEREVETZ: 56.19, PARENTNETPROFIT: 64530063000, PARENTNETPROFITTZ: 31.6, KCFJCXSYJLR: 57875782000, KCFJCXSYJLRTZ: 32.68, XSMLL: 22.72, XSJLL: 15.72, ROEJQ: 17.64, ZCFZL: 64.23, EPSJB: 14.13, MGJYXJJE: 13.32, BPS: 83.61 }] } });
    }
    if (u.includes("RPT_DMSK_FN_CASHFLOW")) {
      return Response.json({ success: true, result: { data: [{ REPORT_DATE: "2026-09-30 00:00:00", NOTICE_DATE: "2026-10-21 00:00:00", INDUSTRY_NAME: "电池", NETCASH_OPERATE: 61625487000, CONSTRUCT_LONG_ASSET: 42167472000 }] } });
    }
    if (u.includes("RPT_DMSK_FN_INCOME")) {
      return Response.json({ success: true, result: { data: [{ REPORT_DATE: "2026-09-30 00:00:00", OPERATE_PROFIT: 80933059000, SALE_EXPENSE: 3371025000, MANAGE_EXPENSE: 9315309000, FINANCE_EXPENSE: -1446905000 }] } });
    }
    if (u.includes("np-anotice-stock.eastmoney.com")) {
      return Response.json({ data: { list: [{ art_code: "AN20261211001", notice_date: "2026-12-11 00:00:00", title_ch: "宁德时代:2026年三季报业绩说明公告" }] } });
    }
    if (u.includes("RPT_USF10_FN_GMAININDICATOR")) {
      return Response.json({ success: true, result: { data: [{ SECUCODE: "NVDA.O", SECURITY_CODE: "NVDA", SECURITY_NAME_ABBR: "英伟达", REPORT_DATE: "2026-10-25 00:00:00", DATE_TYPE: "单季报", CURRENCY: "美元", OPERATE_INCOME: 115844000000, OPERATE_INCOME_YOY: 103.21, PARENT_HOLDER_NETPROFIT: 65287000000, PARENT_HOLDER_NETPROFIT_YOY: 104.6, GROSS_PROFIT_RATIO: 74.82, NET_PROFIT_RATIO: 56.36, ROE_AVG: 26.34, DEBT_ASSET_RATIO: 28.35, BASIC_EPS: 2.71 }] } });
    }
    return new Response("");
  });

  const ctx = makeCtx({});
  const q = await FinDeskTools.execute("quote", { symbols: ["宁德时代", "NVDA"], months: 3 }, ctx);
  assert.equal(q.liveApi, true);
  assert.equal(q.items[0].price, 206.34);
  assert.equal(q.items[0].fundamentals.peTtm, 11.1);
  assert.equal(q.items[0].fundamentals.pb, 2.47);
  assert.equal(q.items[0].fundamentals.totalMarketCapYi, 9547.87);
  assert.equal(q.items[1].symbol, "NVDA.US");
  assert.equal(q.items[1].fundamentals.peTtm, 13.46);
  assert.equal(q.items[1].fundamentals.totalMarketCapBillionUSD, 3045.6);

  const fin = await FinDeskTools.execute("financials", { symbols: ["宁德时代", "NVDA"], periods: 4 }, ctx);
  assert.equal(fin.liveApi, true);
  assert.equal(fin.items[0].industry, "电池");
  assert.equal(fin.items[0].latestReport.reportPeriod, "2026三季报");
  assert.equal(fin.items[0].latestReport.revenueYi, 4421.37);
  assert.equal(fin.items[0].latestReport.operatingCashFlowYi, 616.25);
  assert.equal(fin.items[0].latestReport.freeCashFlowYi, 194.58);
  assert.equal(fin.items[0].latestAnnouncements.length, 1);
  assert.equal(fin.items[1].market, "美股");
  assert.equal(fin.items[1].latestReport.grossMarginPct, 74.82);

  // 2) Anti-false-offline guard intercepts "未提供联网行情接口" when model hasn't called quote/financials
  let turn = 0;
  const guardApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      turn++;
      if (turn === 1) {
        return { text: JSON.stringify({ type: "answer", text: "未完成部分说明：宁德时代实时行情与最新季报数据因本轮工具环境未提供联网行情接口，未能核实。" }) };
      }
      if (turn === 2) {
        assert.match(messages.at(-1).content, /核验拦截.*quote.*financials/);
        return {
          text: JSON.stringify({
            type: "tools",
            calls: [
              { name: "quote", args: { symbols: ["宁德时代"], months: 3 } },
              { name: "financials", args: { symbols: ["宁德时代"], periods: 4 } },
            ],
          }),
        };
      }
      return { text: JSON.stringify({ type: "answer", text: "已联网核实：宁德时代最新价 206.34 元、PE-TTM 11.10x、PB 2.47x，2026三季报营收 4421.37 亿元。" }) };
    },
  };
  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请对比宁德时代最新实时估值与最新季报业绩" }],
    tables: new Map(),
    api: guardApi,
    signal: signal(),
  });
  assert.equal(turn, 3);
  assert.ok(out.trace.some(s => s.name === "quote" && s.state === "done"));
  assert.ok(out.trace.some(s => s.name === "financials" && s.state === "done"));
  assert.match(out.text, /206\.34.*11\.10x.*4421\.37/);
});

test("融合金融校验引擎：期货目标久期精确手数、名义本金期权策略、雪球四情景、并购总/增量协同、适当性校验、首轮自动交付MD与防占位符拦截", async () => {
  const ctx = makeCtx({});

  // 1) Bond portfolio partial duration hedge (5.225 -> 2.0, 100万元 face, CTD dur=7.8, CF=1.0 -> 780元/bp -> 413手, NEVER 4135!)
  const bp = await FinDeskTools.execute("finance", {
    kind: "bondPortfolio",
    unit: "亿元",
    positions: [
      { name: "短端利率债", mv: 3, duration: 2.0, convexity: 6 },
      { name: "中端信用债", mv: 4, duration: 5.0, convexity: 32 },
      { name: "长端国债", mv: 3, duration: 8.75, convexity: 86.6667 },
    ],
    scenarios: [{ name: "非平行利差冲击", shiftsBps: [20, 50, 100] }],
    hedgeFuture: { contractFace: 100, unit: "万元", price: 100, ctdModDuration: 7.8, cf: 1.0, targetDuration: 2.0 },
  }, ctx);
  assert.equal(bp.hedge.futureDv01Yuan, 780);
  assert.equal(bp.hedge.targetHedgeDv01Yuan, 322500);
  assert.equal(bp.hedge.contractsRounded, 413);
  assert.ok(bp.scenarios[0].byPosition[2].durationPnl < 0 && bp.scenarios[0].byPosition[2].convexityPnl > 0);

  // 2) Index option strategy with notional + percentage strike/premium
  const pPut = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 4000,
    notional: 5000,
    legs: [{ type: "put", side: "long", strikePct: 100, premiumPct: 4 }],
  }, ctx);
  assert.equal(pPut.maxLoss, 200);
  assert.deepEqual(pPut.breakevens, [4160]);

  const collar = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 4000,
    notional: 5000,
    legs: [
      { type: "put", side: "long", strikePct: 95, premiumPct: 2 },
      { type: "call", side: "short", strikePct: 110, premiumPct: 1.6 },
    ],
  }, ctx);
  assert.equal(collar.maxLoss, 270);
  assert.equal(collar.maxProfit, 480);
  assert.deepEqual(collar.breakevens, [4016]);

  // 3) Snowball 4 paths (knock-in + recovery above 100% => strictly 0, NO coupon!)
  const sb = await FinDeskTools.execute("finance", {
    kind: "snowball",
    notional: 500,
    unit: "万元",
    couponRate: 15,
    tenorMonths: 12,
    paths: [
      { name: "路径1_第6月敲出", knockedOutMonth: 6 },
      { name: "路径2_未敲入未敲出", knockedIn: false, finalPct: 95 },
      { name: "路径3_敲入后回升至102%", knockedIn: true, finalPct: 102 },
      { name: "路径4_敲入后收于75%", knockedIn: true, finalPct: 75 },
    ],
  }, ctx);
  assert.equal(sb.paths[0].pnl, 37.5);
  assert.equal(sb.paths[1].pnl, 75);
  assert.equal(sb.paths[2].pnl, 0);
  assert.equal(sb.paths[3].pnl, -125);

  // 4) M&A distinguishes totalBreakevenPreTaxSynergy vs incrementalPreTaxSynergyNeeded
  const ma = await FinDeskTools.execute("finance", {
    kind: "ma",
    acquirerNetIncome: 15,
    acquirerShares: 5,
    acquirerPrice: 60,
    targetNetIncome: 1.2,
    offerValue: 45,
    stockAmount: 45,
    taxRate: 0.25,
    preTaxSynergy: 1.2,
  }, ctx);
  // Standalone EPS=3, newShares=0.75, pfShares=5.75, reqNI=17.25, targetReqNI=2.25, shortfallAfterTax=1.05, totalPreTax=1.40, incremental=0.20
  assert.ok(Math.abs(ma.totalBreakevenPreTaxSynergy - 1.4) < 1e-4);
  assert.ok(Math.abs(ma.incrementalPreTaxSynergyNeeded - 0.2) < 1e-4);
  assert.ok(ma.peRuleSummary.some(s => /高P\/E买低P\/E增厚/.test(s)));

  // 5) Suitability validator catches emergency shortfall & C2->R3/R4 mismatch
  const badSuit = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalCapital: 200,
    unit: "万元",
    riskLevel: "C2",
    minEmergencyCash: 50,
    allocations: [
      { name: "货币基金", weightPct: 20, riskRating: "R1", isEmergency: true },
      { name: "纯债基金", weightPct: 55, riskRating: "R2" },
      { name: "红利股票ETF", weightPct: 25, riskRating: "R4" },
    ],
  }, ctx);
  assert.equal(badSuit.compliant, false);
  assert.equal(badSuit.emergencyPass, false);
  assert.equal(badSuit.emergencyShortfall, 10);
  assert.ok(badSuit.violations.some(v => /越级违规/.test(v)));

  const okSuit = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalCapital: 200,
    unit: "万元",
    riskLevel: "C2",
    minEmergencyCash: 50,
    allocations: [
      { name: "货币基金与活期", weightPct: 25, riskRating: "R1", isEmergency: true },
      { name: "国债与大额存单", weightPct: 45, riskRating: "R1" },
      { name: "中短债与R2稳健理财", weightPct: 30, riskRating: "R2" },
    ],
  }, ctx);
  assert.equal(okSuit.compliant, true);
  assert.equal(okSuit.emergencyPass, true);

  // 6) Put-Call Parity reports exact initialArbitragePv
  const par = await FinDeskTools.execute("finance", {
    kind: "option",
    spot: 100,
    strike: 100,
    rate: 0.04,
    years: 1,
    marketCall: 15,
    marketPut: 1.12,
  }, ctx);
  // C - P = 13.88; S - K*e^(-0.04) = 100 - 96.0789 = 3.9211; diff = 9.9589 -> ~9.96
  assert.equal(par.parity.violated, true);
  assert.ok(Math.abs(par.parity.initialArbitragePv - 9.9589) < 0.01);

  // 7) First-turn automatic MD file delivery when user requests MD and model outputs long markdown text without calling write_file
  const longReport = "# 2026年投研综合分析报告\n\n" + Array.from({ length: 12 }, (_, i) => `## 第${i + 1}部分 核心分析\n这是经过完整测算的第${i + 1}部分详细结论，包含关键估值参数、现金流核验与量化触发条件，确保内容充实完整无截断。`).join("\n\n");
  const autoMdApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      assert.match(messages[0].content, /requiredDeliverable.*"format":"md"/);
      return { text: JSON.stringify({ type: "answer", text: longReport }) };
    },
  };
  const autoOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请解答全部问题并交付 MD 文件给我" }],
    tables: new Map(),
    api: autoMdApi,
    signal: signal(),
  });
  assert.equal(autoOut.files.length, 1);
  assert.equal(autoOut.files[0].name, "2026年投研综合分析报告.md");
  const storedAuto = await FinStore.getArtifact(autoOut.files[0].storageId);
  assert.match(storedAuto.content, /第12部分 核心分析/);
  assert.match(autoOut.text, /文件已自动交付/);

  // 8) Anti-placeholder guard intercepts lazy "见联网返回" in table even if model doesn't claim offline!
  let pTurn = 0;
  const placeholderApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      pTurn++;
      if (pTurn === 1) {
        return { text: JSON.stringify({ type: "answer", text: "| 公司 | PE-TTM | 营收 |\n|---|---|---|\n| 宁德时代 | 见联网返回 | 见联网返回 |" }) };
      }
      assert.match(messages.at(-1).content, /核验拦截.*占位符/);
      return { text: JSON.stringify({ type: "answer", text: "| 公司 | PE-TTM | 2026三季报营收 |\n|---|---|---|\n| 宁德时代 | 11.10x | 4421.37亿元 |" }) };
    },
  };
  const pOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "对比公司估值与季报" }],
    tables: new Map(),
    api: placeholderApi,
    signal: signal(),
  });
  assert.equal(pTurn, 2);
  assert.match(pOut.text, /4421\.37亿元/);
});

test("回归校验1：finance.strategy 小于1%期权费解析、DCF 完整股权桥与隐含退出指标、forensic 多期财报排雷与斯隆应计", async () => {
  const ctx = makeCtx({});

  // 1) finance.strategy: premiumPct < 1 (both number 0.75 and string "0.75%") + premiumRate must NOT blow up 100x
  const collarNum = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 2000,
    notional: 4000,
    legs: [
      { type: "put", side: "long", strikePct: 95, premiumPct: 2.5 },
      { type: "call", side: "short", strikePct: 110, premiumPct: 0.75 },
    ],
  }, ctx);
  // Put cost = 4000 * 2.5% = 100; Call received = 4000 * 0.75% = 30; net = -70 (-1.75%)
  // Max loss at <= 1900: -200 - 70 = -270 (6.75%); Max profit at >= 2200: +400 - 70 = +330 (8.25%); BE = 2000 * 1.0175 = 2035
  assert.equal(collarNum.netPremiumCashflow, -70);
  assert.equal(collarNum.netPremiumPct, -1.75);
  assert.equal(collarNum.maxLoss, 270);
  assert.equal(collarNum.maxLossPct, 6.75);
  assert.equal(collarNum.maxProfit, 330);
  assert.equal(collarNum.maxProfitPct, 8.25);
  assert.deepEqual(collarNum.breakevens, [2035]);
  assert.equal(collarNum.legs[1].premiumPctOfSpot, 0.75);

  const collarStrAndRate = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 2000,
    notional: 4000,
    legs: [
      { type: "put", side: "long", strikePct: "95%", premiumPct: "2.5%" },
      { type: "call", side: "short", strikePct: "110%", premiumRate: 0.0075 },
    ],
  }, ctx);
  assert.equal(collarStrAndRate.maxLoss, 270);
  assert.equal(collarStrAndRate.maxProfit, 330);
  assert.deepEqual(collarStrAndRate.breakevens, [2035]);

  // 2) finance.dcf: full EV->Equity bridge (netDebt + minorityInterest + preferredStock - nonOperatingAssets)
  // applied consistently across base, sensitivity grid, AND exitMultipleCrossCheck + implied exit metrics
  const dcf = await FinDeskTools.execute("finance", {
    kind: "dcf",
    cashflows: [10, 12, 14, 16, 18],
    rate: "9%",
    terminalGrowth: "2.5%",
    netDebt: 20,
    minorityInterest: 6,
    preferredStock: 2,
    nonOperatingAssets: 3,
    shares: 10,
    rateGrid: ["8%", "9%", "10%"],
    growthGrid: ["2%", "2.5%", "3%"],
    exitMultiple: 10,
    terminalMetric: 30,
  }, ctx);
  // totalBridgeDeduction = 20 + 6 + 2 - 3 = 25
  assert.equal(dcf.totalBridgeDeduction, 25);
  assert.ok(Math.abs(dcf.equityValue - (dcf.enterpriseValue - 25)) < 1e-3);
  assert.ok(Math.abs(dcf.pricePerShare - dcf.equityValue / 10) < 1e-3);
  for (const row of dcf.sensitivity) {
    for (const cell of Object.values(row.values)) {
      assert.ok(Math.abs(cell.equityValue - (cell.ev - 25)) < 0.02);
      assert.ok(Math.abs(cell.pricePerShare - cell.equityValue / 10) < 0.01);
    }
  }
  const ex = dcf.exitMultipleCrossCheck;
  assert.equal(ex.terminalValue, 300);
  assert.ok(Math.abs(ex.equityValue - (ex.enterpriseValue - 25)) < 1e-3);
  assert.ok(Math.abs(ex.pricePerShare - ex.equityValue / 10) < 1e-3);
  assert.ok(Math.abs(ex.impliedExitMultipleFromGordon - dcf.terminalValue / 30) < 0.01);
  // Verify impliedTerminalGrowth reproduces tvExit = 300 in Gordon Growth formula
  const impliedTvCheck = (18 * (1 + ex.impliedTerminalGrowth)) / (0.09 - ex.impliedTerminalGrowth);
  assert.ok(Math.abs(impliedTvCheck - 300) < 0.05);

  // 3) finance.forensic: out-of-order year auto-sort, sign-safe CapEx/SBC/buybacks, CFF separation,
  // DSO, AR-vs-Rev growth spread, period-aligned average-asset Sloan Accrual Ratio, and BS identity gap
  const forensic = await FinDeskTools.execute("finance", {
    kind: "forensic",
    unit: "亿元",
    periods: [
      { year: "2025", revenue: 120, netIncome: 20, ocf: 10, capex: -6, sbc: -5, buybacks: -8, ar: 40, totalAssets: 220, totalLiabilities: 130, totalEquity: 93 },
      { year: "2023", revenue: 80, netIncome: 12, ocf: 14, capex: 4, sbc: 1, buybacks: 1, ar: 16, totalAssets: 160, totalLiabilities: 90, totalEquity: 70 },
      { year: "2024", revenue: 100, netIncome: 16, ocf: 12, capex: 5, sbc: 2, buybacks: 3, ar: 25, totalAssets: 180, totalLiabilities: 105, totalEquity: 75 },
    ],
  }, ctx);
  assert.deepEqual(forensic.periods.map(p => p.period), ["2023", "2024", "2025"]);
  const [p23, p24, p25] = forensic.periods;
  // 2023: no prior assets -> endingAssetsOnly fallback (does NOT fabricate avg-asset Sloan)
  assert.equal(p23.endingAssetsOnly, true);
  assert.equal(p23.sloanAccrualPct, undefined);
  assert.equal(p23.fcf, 10);
  // 2024: AvgAssets = (160+180)/2 = 170; Sloan = (16-12)/170 = 2.3529%
  assert.equal(p24.avgTotalAssets, 170);
  assert.ok(Math.abs(p24.sloanAccrualPct - (4 / 170) * 100) < 0.02);
  // 2025: OCF=10, |CapEx|=6 => FCF=4; |SBC|=5 => FCF_ex_SBC=-1; buybacks=8 (CFF, does NOT alter FCF)
  assert.equal(p25.ocfToNetIncomePct, 50);
  assert.equal(p25.fcf, 4);
  assert.equal(p25.sbcAdjustedFcf, -1);
  assert.equal(p25.buybacksCff, 8);
  assert.equal(p25.buybackToFcfRatio, 2);
  assert.equal(p25.buybackExceedsFcf, true);
  // 2025 AvgAssets = (180+220)/2 = 200; Sloan = (20-10)/200 = 5.00%
  assert.equal(p25.avgTotalAssets, 200);
  assert.equal(p25.sloanAccrualPct, 5);
  // 2025 DSO = 40/120 * 365 = 121.67d; AR YoY = 60% vs Rev YoY = 20% => spread +40pct
  assert.ok(Math.abs(p25.dsoDays - (40 / 120) * 365) < 0.05);
  assert.equal(p25.arYoYPct, 60);
  assert.equal(p25.revenueYoYPct, 20);
  assert.equal(p25.arMinusRevGrowthSpreadPct, 40);
  // 2025 Balance sheet gap: 220 - (130 + 93) = -3
  assert.equal(p25.balanceSheetBalanced, false);
  assert.equal(p25.balanceSheetGap, -3);
  assert.ok(forensic.redFlags.some(r => /资产负债表恒等式不平/.test(r)));
  assert.ok(forensic.redFlags.some(r => /剔除SBC后自由现金流转负/.test(r)));
  assert.ok(forensic.redFlags.some(r => /股票回购.*超过当期FCF/.test(r)));
  assert.match(forensic.accountingRules, /重复\/二次加回/);
});

test("回归校验2：finance.multiples、dupont 恒等式复核、option 离散复利/分红平价、snowball 锁定期观测路径与 risk 多资产", async () => {
  const ctx = makeCtx({});

  // 1) finance.multiples (P/S equity basis + peer median + claimedValuation gap; EV/EBITDA bridge)
  const ps = await FinDeskTools.execute("finance", {
    kind: "multiples",
    multipleType: "ps",
    metric: 50,
    peerMultiples: [3.0, 4.0, 5.0, 6.0],
    claimedValuation: 360,
  }, ctx);
  assert.equal(ps.usedMultiple, 4.5);
  assert.equal(ps.impliedEquityValue, 225);
  assert.equal(ps.peerRange.low.equityValue, 150);
  assert.equal(ps.peerRange.high.equityValue, 300);
  assert.equal(ps.claimedImpliedMultiple, 7.2);
  assert.equal(ps.gapVsImplied, 135);
  assert.equal(ps.overvaluationPct, 60);

  const evEbitda = await FinDeskTools.execute("finance", {
    kind: "multiples",
    multipleType: "ev_ebitda",
    metric: 20,
    multiple: 10,
    netDebt: 30,
    minorityInterest: 10,
    shares: 8,
  }, ctx);
  assert.equal(evEbitda.impliedEv, 200);
  assert.equal(evEbitda.impliedEquityValue, 160);
  assert.equal(evEbitda.impliedPricePerShare, 20);

  // 2) finance.dupont with liabilities balance-sheet identity check & reportedRoePct audit
  const dp = await FinDeskTools.execute("finance", {
    kind: "dupont",
    netIncome: 8,
    revenue: 80,
    assets: 100,
    liabilities: 60,
    equity: 45,
    reportedRoePct: 24,
  }, ctx);
  assert.equal(dp.balanceSheetCheck.balanced, false);
  assert.equal(dp.balanceSheetCheck.gap, -5);
  assert.equal(dp.balanceSheetCheck.impliedEquityFromAssetsMinusLiabilities, 40);
  assert.equal(dp.balanceSheetCheck.roeOnImpliedEquityPct, 20);
  assert.equal(dp.reportedRoeCheck.consistent, false);

  // 3) finance.option discrete compounding + discrete dividend PV in Put-Call Parity
  const optDisc = await FinDeskTools.execute("finance", {
    kind: "option",
    spot: 100,
    strike: 100,
    rate: 0.05,
    years: 1,
    divPv: 2,
    compounding: "discrete",
    marketCall: 8,
    marketPut: 4,
  }, ctx);
  // PV(K) = 100/1.05 = 95.2381; effSpot = 98; theo C-P = 98 - 95.2381 = 2.7619; mkt C-P = 4; diff = 1.2381
  assert.equal(optDisc.parity.compounding, "discrete");
  assert.ok(Math.abs(optDisc.parity.pvStrike - 100 / 1.05) < 0.01);
  assert.ok(Math.abs(optDisc.parity.initialArbitragePv - (4 - (98 - 100 / 1.05))) < 0.01);
  assert.ok(Math.abs(optDisc.parity.maturityArbitrageValue - optDisc.parity.initialArbitragePv * 1.05) < 0.01);

  // 4) finance.snowball lockInMonths + observationPcts automatic KO/KI detection
  const sb = await FinDeskTools.execute("finance", {
    kind: "snowball",
    notional: 1000,
    couponRate: 12,
    tenorMonths: 12,
    knockOutPct: 103,
    knockInPct: 80,
    lockInMonths: 3,
    paths: [
      // Hits 105 in month 2 (during lock-in, ignored) then hits 104 in month 5 => KO at month 5
      { name: "锁定期后敲出", observationPcts: [101, 105, 104, 99, 104, 100] },
      // Hits 78 in month 4 (KI), never KO, ends at 101 => strictly 0 PnL & 0% annualized
      { name: "敲入后回升至101%", observationPcts: [98, 95, 90, 78, 85, 92, 95, 97, 99, 100, 101, 101] },
    ],
  }, ctx);
  assert.equal(sb.paths[0].knockedOutMonth, 5);
  assert.equal(sb.paths[0].pnl, 50);
  assert.equal(sb.paths[0].annualizedReturnPct, 12);
  assert.equal(sb.paths[1].knockedIn, true);
  assert.equal(sb.paths[1].knockedOutMonth, null);
  assert.equal(sb.paths[1].pnl, 0);
  assert.equal(sb.paths[1].annualizedReturnPct, 0);

  // 5) finance.risk multi-asset 2D returns array & assets array
  const risk2d = await FinDeskTools.execute("finance", {
    kind: "risk",
    names: ["债券", "股票"],
    weights: [60, 40],
    returns: [
      [0.003, 0.004, 0.002, 0.005, 0.003, 0.004],
      [0.02, -0.015, 0.03, -0.01, 0.025, 0.01],
    ],
    periodsPerYear: 12,
  }, ctx);
  assert.equal(risk2d.mode, "multiAsset");
  assert.equal(risk2d.assets.length, 2);
  assert.equal(risk2d.portfolio.weightBasis, "custom");
  assert.deepEqual(risk2d.portfolio.weightsPct, [60, 40]);
  assert.ok(Number.isFinite(risk2d.portfolio.sharpe));
});

test("回归校验3：离线模拟港股/美股现金流(含SEC EDGAR与港股全口径回退)、短代码.HK解析与跨市场报告期提示", async (t) => {
  // Build >100 synthetic SEC tickers so getSecCik cache threshold (>100) is satisfied offline
  const secTickers = {
    "0": { cik_str: 789019, ticker: "MSFT", title: "MICROSOFT CORP" },
    "1": { cik_str: 1341439, ticker: "ORCL", title: "ORACLE CORP" },
    "2": { cik_str: 1018724, ticker: "AMZN", title: "AMAZON COM INC" },
  };
  for (let i = 3; i < 112; i++) {
    secTickers[String(i)] = { cik_str: 900000 + i, ticker: `SYN${i}`, title: `SYNTHETIC ${i}` };
  }

  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    if (u.includes("searchapi.eastmoney.com")) {
      return Response.json({ QuotationCodeTable: { Data: [] } });
    }
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=105.ORCL")) {
      return Response.json({ data: { f43: 15000, f57: "ORCL", f58: "甲骨文", f107: 105 } });
    }
    if (u.includes("RPT_HKF10_FN_MAININDICATOR") && u.includes("09988.HK")) {
      return Response.json({
        success: true,
        result: {
          data: [
            { SECURITY_CODE: "09988", SECURITY_NAME_ABBR: "阿里巴巴-W", REPORT_DATE: "2026-09-30 00:00:00", REPORT_TYPE: "2026三季报", CURRENCY: "人民币", OPERATE_INCOME: 700e9, OPERATE_INCOME_YOY: 8.5, HOLDER_PROFIT: 95e9, HOLDER_PROFIT_YOY: 12.1, GROSS_PROFIT_RATIO: 39.2, NET_PROFIT_RATIO: 13.6, ROE_AVG: 11.4, DEBT_ASSET_RATIO: 36.8, BASIC_EPS: 5.1 },
            { SECURITY_CODE: "09988", SECURITY_NAME_ABBR: "阿里巴巴-W", REPORT_DATE: "2026-06-30 00:00:00", REPORT_TYPE: "2026中报", CURRENCY: "人民币", OPERATE_INCOME: 460e9, OPERATE_INCOME_YOY: 7.9, HOLDER_PROFIT: 62e9, HOLDER_PROFIT_YOY: 10.2, GROSS_PROFIT_RATIO: 38.8, NET_PROFIT_RATIO: 13.5, ROE_AVG: 10.9, DEBT_ASSET_RATIO: 36.2, BASIC_EPS: 3.3 },
          ],
        },
      });
    }
    if (u.includes("RPT_HKF10_FN_CASHFLOW_PC") && u.includes("09988.HK")) {
      return Response.json({
        success: true,
        result: {
          data: [
            // Q3 discloses OCF only (no CapEx) -> triggers latestFullCashflowReport fallback to H1!
            { REPORT_DATE: "2026-09-30 00:00:00", STD_ITEM_NAME: "经营业务现金净额", AMOUNT: 125e9 },
            { REPORT_DATE: "2026-06-30 00:00:00", STD_ITEM_NAME: "经营业务现金净额", AMOUNT: 82e9 },
            { REPORT_DATE: "2026-06-30 00:00:00", STD_ITEM_NAME: "购建固定资产", AMOUNT: -22e9 },
          ],
        },
      });
    }
    if (u.includes("RPT_HKF10_FN_BALANCE_PC") && u.includes("09988.HK")) {
      return Response.json({
        success: true,
        result: {
          data: [
            { REPORT_DATE: "2026-09-30 00:00:00", STD_ITEM_NAME: "现金及等价物", AMOUNT: 310e9 },
            { REPORT_DATE: "2026-09-30 00:00:00", STD_ITEM_NAME: "总资产", AMOUNT: 1750e9 },
            { REPORT_DATE: "2026-09-30 00:00:00", STD_ITEM_NAME: "短期贷款", AMOUNT: 20e9 },
            { REPORT_DATE: "2026-09-30 00:00:00", STD_ITEM_NAME: "长期贷款", AMOUNT: 140e9 },
          ],
        },
      });
    }
    if (u.includes("np-anotice-stock.eastmoney.com") && u.includes("ann_type=H")) {
      return Response.json({ data: { list: [{ notice_date: "2026-11-15 00:00:00", title_ch: "阿里巴巴-W：2026年三季度业绩公告" }] } });
    }
    if (u.includes("RPT_USF10_FN_GMAININDICATOR") && u.includes("MSFT")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECUCODE: "MSFT.O", SECURITY_CODE: "MSFT", SECURITY_NAME_ABBR: "微软",
            START_DATE: "2025-07-01 00:00:00", REPORT_DATE: "2026-06-30 00:00:00",
            DATE_TYPE: "年报", REPORT_DATA_TYPE: "2026年 年报", CURRENCY_ABBR: "USD",
            OPERATE_INCOME: 265e9, OPERATE_INCOME_YOY: 14.2, PARENT_HOLDER_NETPROFIT: 98e9,
            PARENT_HOLDER_NETPROFIT_YOY: 15.8, GROSS_PROFIT_RATIO: 69.5, NET_PROFIT_RATIO: 37.0,
            ROE_AVG: 34.5, DEBT_ASSET_RATIO: 46.2, BASIC_EPS: 13.1,
          }],
        },
      });
    }
    if (u.includes("RPT_USF10_FN_BALANCE") && u.includes("MSFT.O")) {
      return Response.json({
        success: true,
        result: {
          data: [
            { REPORT_DATE: "2026-06-30 00:00:00", ITEM_NAME: "现金及现金等价物", AMOUNT: 78e9 },
            { REPORT_DATE: "2026-06-30 00:00:00", ITEM_NAME: "短期债务", AMOUNT: 5e9 },
            { REPORT_DATE: "2026-06-30 00:00:00", ITEM_NAME: "长期债务", AMOUNT: 45e9 },
          ],
        },
      });
    }
    if (u.includes("sec.gov/files/company_tickers.json")) {
      return Response.json(secTickers);
    }
    if (u.includes("data.sec.gov/api/xbrl/companyfacts/CIK0000789019.json")) {
      return Response.json({
        facts: {
          "us-gaap": {
            NetCashProvidedByUsedInOperatingActivities: { units: { USD: [{ start: "2025-07-01", end: "2026-06-30", val: 128e9, form: "10-K", filed: "2026-07-30" }] } },
            PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [{ start: "2025-07-01", end: "2026-06-30", val: 52e9, form: "10-K", filed: "2026-07-30" }] } },
            ShareBasedCompensation: { units: { USD: [{ start: "2025-07-01", end: "2026-06-30", val: 11e9, form: "10-K", filed: "2026-07-30" }] } },
            PaymentsForRepurchaseOfCommonStock: { units: { USD: [{ start: "2025-07-01", end: "2026-06-30", val: 18e9, form: "10-K", filed: "2026-07-30" }] } },
          },
        },
      });
    }
    if (u.includes("RPT_USF10_FN_GMAININDICATOR") && u.includes("ORCL")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECUCODE: "ORCL.O", SECURITY_CODE: "ORCL", SECURITY_NAME_ABBR: "甲骨文",
            START_DATE: "2025-06-01 00:00:00", REPORT_DATE: "2026-05-31 00:00:00",
            DATE_TYPE: "年报", REPORT_DATA_TYPE: "2026年 年报", CURRENCY_ABBR: "USD",
            OPERATE_INCOME: 60e9, OPERATE_INCOME_YOY: 10.0, PARENT_HOLDER_NETPROFIT: 12e9,
            GROSS_PROFIT_RATIO: 71.0, NET_PROFIT_RATIO: 20.0, ROE_AVG: 40.0, DEBT_ASSET_RATIO: 88.0, BASIC_EPS: 4.2,
          }],
        },
      });
    }
    if (u.includes("CIK0001341439.json")) {
      return new Response("Service Unavailable", { status: 503 });
    }
    return new Response("");
  });

  // 1) Short 4-digit .HK code resolves & populates HK cashflow/balance/announcements + latestFullCashflowReport fallback
  const ctx = makeCtx({});
  const fin = await FinDeskTools.execute("financials", { symbols: ["9988.HK", "MSFT"], periods: 5 }, ctx);
  assert.equal(fin.liveApi, true);
  assert.match(fin.fiscalPeriodNote, /跨市场\/跨财年提示/);

  const hk = fin.items[0];
  assert.equal(hk.symbol, "09988.HK");
  assert.equal(hk.latestReport.operatingCashFlowYi, 1250);
  assert.equal(hk.latestReport.capexYi, undefined);
  assert.equal(hk.latestReport.cashYi, 3100);
  assert.equal(hk.latestReport.totalDebtYi, 1600);
  assert.equal(hk.latestFullCashflowReport.reportPeriod, "2026中报");
  assert.equal(hk.latestFullCashflowReport.operatingCashFlowYi, 820);
  assert.equal(hk.latestFullCashflowReport.capexYi, 220);
  assert.equal(hk.latestFullCashflowReport.freeCashFlowYi, 600);
  assert.equal(hk.latestAnnouncements.length, 1);

  // 2) US financials enriched with SEC EDGAR XBRL OCF/CapEx/FCF/SBC/Buybacks + Eastmoney balance sheet
  const us = fin.items[1];
  assert.equal(us.symbol, "MSFT.O");
  assert.match(us.source, /SEC EDGAR XBRL/);
  assert.equal(us.latestReport.operatingCashFlowBillion, 128);
  assert.equal(us.latestReport.capexBillion, 52);
  assert.equal(us.latestReport.freeCashFlowBillion, 76);
  assert.equal(us.latestReport.sbcBillion, 11);
  assert.equal(us.latestReport.buybacksBillion, 18);
  assert.equal(us.latestReport.cashBillion, 78);
  assert.equal(us.latestReport.totalDebtBillion, 50);

  // 3) Fail-silent SEC degradation: HTTP 503 on SEC still returns clean Eastmoney US financials
  const degraded = await FinDeskTools.execute("financials", { symbols: ["ORCL"], periods: 2 }, ctx);
  assert.equal(degraded.items[0].symbol, "ORCL.O");
  assert.equal(degraded.items[0].latestReport.revenueBillion, 60);
  assert.equal(degraded.items[0].latestReport.operatingCashFlowBillion, undefined);
});

test("回归校验4：parseLooseJSON 畸形恢复(LaTeX/孤立]/DSML)、扁平工具简写、截断write_file续写、calcGuard与非损账本", async () => {
  // 1) FinAPI.parseLooseJSON repairs invalid LaTeX escapes, stray unmatched ']}', trailing DSML, and literal newlines
  const pLatex = FinAPI.parseLooseJSON('{"type":"answer","text":"无风险利率 $R_f = 2.5\\%$, 集合 $\\{1, 2\\}$"}');
  assert.equal(pLatex.type, "answer");
  assert.match(pLatex.text, /2\.5\\%/);

  const pStrayBracket = FinAPI.parseLooseJSON('{"type":"tool","name":"write_file","args":{"name":"memo.md","content":"hello","note":"ok"}}]}');
  assert.equal(pStrayBracket.name, "write_file");
  assert.equal(pStrayBracket.args.note, "ok");

  const pDsml = FinAPI.parseLooseJSON('{"type":"answer","text":"第一行\n第二行"}</｜DSML｜function_calls>');
  assert.equal(pDsml.type, "answer");
  assert.match(pDsml.text, /第一行\n第二行/);

  // 2) FinDeskAgent handles flat tool-as-type shorthand with stray ']}'+DSML AND truncated write_file recovery with append hint
  let wTurn = 0;
  const writeRecoveryApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      wTurn++;
      if (wTurn === 1) {
        return {
          text: '{"type":"write_file","name":"投研笔记.md","format":"md","mode":"create","content":"# 投研笔记\\n\\n## 第一节\\n第一段完整正文内容已顺利写入。"}]}\n</｜DSML｜>',
        };
      }
      if (wTurn === 2) {
        // Truncated write_file append call (missing closing quotes & braces)
        return {
          text: '{"type":"tool","name":"write_file","args":{"file":"F1","mode":"append","content":"## 第二节\\n这是被截断前已写出的第二部分关键分析内容',
        };
      }
      if (wTurn === 3) {
        // Verify truncation continuation hint was delivered in observation
        assert.match(messages.at(-1).content, /被截断.*mode:'append'/);
        return {
          text: JSON.stringify({ type: "tool", name: "write_file", args: { file: "F1", mode: "append", content: "第三节收尾结论已补齐。" } }),
        };
      }
      return { text: JSON.stringify({ type: "answer", text: "已完成分段写入与续写交付。" }) };
    },
  };
  const wOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "生成一份投研笔记 md 文件" }],
    tables: new Map(),
    api: writeRecoveryApi,
    signal: signal(),
  });
  assert.equal(wTurn, 4);
  assert.equal(wOut.files.length, 1);
  assert.equal(wOut.files[0].name, "投研笔记.md");
  const wStored = await FinStore.getArtifact(wOut.files[0].storageId);
  assert.match(wStored.content, /第一段完整正文内容/);
  assert.match(wStored.content, /第二部分关键分析内容/);
  assert.match(wStored.content, /第三节收尾结论已补齐/);

  // 3) calcGuard intercepts zero-tool quantitative answers, enforces finance/calculate, and populates non-lossy ledgerNote + method routing
  let cTurn = 0;
  let seenLedger = "";
  let seenCtx0 = "";
  const calcGuardApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      cTurn++;
      if (cTurn === 1) {
        seenCtx0 = messages[0].content;
        // Skip tools and answer by mental math -> should be intercepted once by calcGuard
        return { text: JSON.stringify({ type: "answer", text: "估算债券 YTM 约 5.5%，修正久期约 4.3。" }) };
      }
      if (cTurn === 2) {
        assert.match(messages.at(-1).content, /核验拦截.*finance.*calculate/);
        return {
          text: JSON.stringify({
            type: "tools",
            calls: [
              { name: "finance", args: { kind: "dcf", cashflows: [10, 12, 14], rate: 0.1, terminalGrowth: 0.02, netDebt: 10, minorityInterest: 2, shares: 5, exitMultiple: 8, terminalMetric: 20 } },
              { name: "finance", args: { kind: "forensic", periods: [{ year: "2024", revenue: 100, netIncome: 10, ocf: 8, capex: 3, sbc: 2, totalAssets: 100 }, { year: "2025", revenue: 120, netIncome: 12, ocf: 6, capex: 3, sbc: 4, totalAssets: 120 }] } },
            ],
          }),
        };
      }
      if (cTurn === 3) {
        seenLedger = messages.at(-1).content;
        // Test broadened markdown table placeholder guard "| 待核实 |"
        return { text: JSON.stringify({ type: "answer", text: "| 指标 | 数值 |\n|---|---|\n| 估值 | 待核实 |" }) };
      }
      assert.match(messages.at(-1).content, /核验拦截.*占位符/);
      return { text: JSON.stringify({ type: "answer", text: "已完成 DCF 与财报排雷实算校验。" }) };
    },
  };
  const cOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "某公司营收 100 亿元、应收账款 30 亿元、现金流 OCF 8 亿元，并含领口期权，请精确计算 DCF 估值与斯隆应计排雷核验" }],
    tables: new Map(),
    api: calcGuardApi,
    signal: signal(),
  });
  assert.equal(cTurn, 4);
  // Method auto-loader routed both evidence (应收/现金流/OCF/斯隆) and modeling (DCF/领口/期权)
  assert.match(seenCtx0, /证据与投研核验/);
  assert.match(seenCtx0, /投行估值与衍生品建模/);
  // Non-lossy ledgerNote preserved PV_CF, PV_TV, exitMultiple, and forensic OCF/NI/Sloan
  assert.match(seenLedger, /PV_CF=.*PV_TV=.*退出法每股=.*隐含g=/);
  assert.match(seenLedger, /finance\.forensic:.*OCF\/NI=.*FCF_exSBC=.*Sloan=/);
  assert.match(cOut.text, /已完成 DCF 与财报排雷实算校验/);

  // 4) calcGuard must NOT false-positive on conceptual questions without >=2 numeric quantities
  let conceptTurn = 0;
  const conceptApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat() {
      conceptTurn++;
      return { text: JSON.stringify({ type: "answer", text: "久期衡量利率一阶敏感度，凸性衡量二阶曲率效应。" }) };
    },
  };
  const conceptOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请解释什么是久期、凸性与斯隆应计比率，它们在估值核验中有什么作用？" }],
    tables: new Map(),
    api: conceptApi,
    signal: signal(),
  });
  assert.equal(conceptTurn, 1);
  assert.match(conceptOut.text, /久期衡量利率一阶敏感度/);
});

test("Wave2回归1：金融计量学核心 — x数组支持、Newey-West HAC、timeseries诊断(DW/LB/ARCH/ADF/Granger)、IV(DWH/Sargan)与事件研究联合F检验", async () => {
  // Deterministic PRNG (Mulberry32) for 100% reproducible econometric DGPs
  let seed = 20260401;
  const rand = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randn = () => {
    const u1 = Math.max(1e-12, rand()), u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  // 1) Time-series factor DGP with stationary AR(1) + GARCH(1,1) residuals + separate Granger-cause series
  const tsRows = [];
  let ePrev = 0, epsPrev = 0, hPrev = 0.0002, xLeadPrev = 0, xLeadPrev2 = 0;
  for (let i = 0; i < 120; i++) {
    const yr = 2015 + Math.floor(i / 12);
    const mo = String((i % 12) + 1).padStart(2, "0");
    const f1 = 0.005 + 0.04 * randn();
    const f2 = 0.001 + 0.025 * randn();
    const xLead = 0.3 * xLeadPrev + 0.03 * randn();
    const regime = (Math.floor(i / 12) % 2 === 0) ? 0.00004 : 0.0009;
    const h = regime + 0.35 * epsPrev * epsPrev + 0.45 * hPrev;
    const eps = Math.sqrt(h) * randn();
    const e = 0.60 * ePrev + eps;
    const y = 0.004 + 1.10 * f1 + 0.30 * f2 + e;
    const yGranger = 0.002 + 0.60 * xLeadPrev + 0.25 * xLeadPrev2 + 0.008 * randn();
    tsRows.push([`${yr}-${mo}`, y.toFixed(6), f1.toFixed(6), f2.toFixed(6), xLead.toFixed(6), yGranger.toFixed(6)]);
    ePrev = e; epsPrev = eps; hPrev = h; xLeadPrev2 = xLeadPrev; xLeadPrev = xLead;
  }
  const tsTable = await makeTable("ts_factor.csv", ["month", "ret_ex", "mkt", "size_f", "macro_lead", "y_granger"], tsRows);
  const ctx = makeCtx({ T1: tsTable });

  // Verify estimate accepts x as array (fixes Wave 2 P0 regression) & seType:"newey-west" alias
  const estArr = await FinDeskTools.execute("estimate", {
    table: "T1", y: "ret_ex", x: ["mkt", "size_f"], seType: "newey-west",
  }, ctx);
  assert.equal(estArr.estimable, true);
  assert.equal(estArr.models[0].seType, "hac");
  assert.ok(estArr.models[0].hacLags >= 1);
  assert.ok(Math.abs(estArr.models[0].coefficient - 1.10) < 0.25);

  // Verify timeseries tool outputs simultaneous Classical/HC1/HAC, DW, LB, ARCH-LM, ADF, Granger, IR
  const tsRes = await FinDeskTools.execute("timeseries", {
    table: "T1", y: "ret_ex", x: ["mkt", "size_f"], time: "month",
    lbLags: 6, archLags: 4, includeAdf: true,
  }, ctx);
  assert.equal(tsRes.n, 120);
  assert.equal(tsRes.periodsPerYear, 12);
  assert.ok(tsRes.alpha.seHac > tsRes.alpha.seClassical, "positive AR(1) residuals should widen HAC SE over classical SE");
  assert.ok(tsRes.durbinWatson < 1.65, `expected DW < 1.65, got ${tsRes.durbinWatson}`);
  assert.equal(tsRes.ljungBox.rejectAt5Pct, true);
  assert.equal(tsRes.archLm.volatilityClustering, true);
  assert.equal(tsRes.adf.stationaryAt5Pct, true);
  assert.ok(Number.isFinite(tsRes.appraisalIR));

  const grRes = await FinDeskTools.execute("timeseries", {
    table: "T1", y: "y_granger", x: ["mkt"], time: "month", grangerX: "macro_lead", grangerLags: 2,
  }, ctx);
  assert.equal(grRes.granger.grangerCausesAt5Pct, true);

  // 2) Endogenous panel DGP for 2SLS/IV (single-IV DWH/reduced-form + multi-IV Sargan overid)
  const ivRows = [];
  for (let f = 1; f <= 40; f++) {
    const feFirm = (f - 20) * 0.05;
    for (let yr = 2016; yr <= 2023; yr++) {
      const feYr = (yr - 2019) * 0.08;
      const z1 = randn();
      const z2 = randn();
      const c1 = randn();
      const u = randn(); // unobserved confounder driving both X and Y
      const xEndog = 0.70 * z1 + 0.45 * z2 + 0.30 * c1 + 0.85 * u + 0.35 * randn();
      const yOut = feFirm + feYr + 0.50 * xEndog + 0.40 * c1 + 1.10 * u + 0.35 * randn();
      ivRows.push([String(f), String(yr), yOut.toFixed(6), xEndog.toFixed(6), z1.toFixed(6), z2.toFixed(6), c1.toFixed(6)]);
    }
  }
  const ivTable = await makeTable("iv_panel.csv", ["firm", "year", "y", "x_endog", "z1", "z2", "ctrl"], ivRows);
  ctx.tables.set("T2", ivTable);

  const iv1 = await FinDeskTools.execute("robustness", {
    table: "T2", kind: "iv", y: "y", x: "x_endog", iv: "z1", controls: ["ctrl"],
    entity: "firm", time: "year", cluster: "firm",
  }, ctx);
  assert.ok(iv1.olsTerm.coef > 0.85, "OLS should suffer strong positive omitted-variable bias");
  assert.ok(Math.abs(iv1.stage2Term.coef - 0.50) < 0.12, `2SLS should recover ~0.50, got ${iv1.stage2Term.coef}`);
  assert.ok(iv1.firstStageF > 16.38);
  assert.equal(iv1.passesStockYogo10, true);
  assert.ok(Math.abs(iv1.waldRatioCheck - iv1.stage2Term.coef) < 1e-6);
  assert.equal(iv1.dwhTest.endogenousAt5Pct, true);

  const iv2 = await FinDeskTools.execute("robustness", {
    table: "T2", kind: "iv", y: "y", x: "x_endog", iv: ["z1", "z2"], controls: ["ctrl"],
    entity: "firm", time: "year", cluster: "firm",
  }, ctx);
  assert.ok(iv2.firstStageF > 16.38);
  assert.equal(iv2.overidTest.df, 1);
  assert.equal(iv2.overidTest.passAt5Pct, true);

  // 3) Event study joint pre-trend Wald/F test on clean parallel-trend DGP
  const esRows = [];
  for (let f = 1; f <= 36; f++) {
    const treated = f <= 18;
    for (let yr = 2015; yr <= 2022; yr++) {
      const did = treated && yr >= 2019 ? 1 : 0;
      const yVal = 2.0 + f * 0.1 + (yr - 2015) * 0.25 + 1.4 * did + 0.15 * randn();
      esRows.push([String(f), String(yr), String(did), yVal.toFixed(6)]);
    }
  }
  const esTable = await makeTable("es_joint.csv", ["firm", "year", "did", "y"], esRows);
  ctx.tables.set("T3", esTable);
  const esRes = await FinDeskTools.execute("robustness", {
    table: "T3", kind: "eventStudy", y: "y", treatment: "did",
    entity: "firm", time: "year", cluster: "firm", pre: 3, post: 3, ref: -1,
  }, ctx);
  assert.ok(Number.isFinite(esRes.preTrendSummary.jointWald));
  assert.ok(Number.isFinite(esRes.preTrendSummary.jointF));
  assert.equal(esRes.preTrendSummary.jointDf, 2);
  assert.equal(esRes.preTrendSummary.jointPassAt5Pct, true);
});

test("Wave2回归2：calculate 科学函数、finance.portfolio (GMV/MSR/ERC/VaR/CVaR)、finance.lbo 回报桥与 finance.credit (Altman+Merton)", async () => {
  const ctx = makeCtx({});

  // 1) Upgraded calculate parser with transcendental & normal distribution functions
  assert.ok(Math.abs((await FinDeskTools.execute("calculate", { expression: "ln(e^2) + log10(1000) + sqrt(16)" }, ctx)).value - 9) < 1e-10);
  assert.ok(Math.abs((await FinDeskTools.execute("calculate", { expression: "normcdf(0)" }, ctx)).value - 0.5) < 1e-6);
  assert.ok(Math.abs((await FinDeskTools.execute("calculate", { expression: "norminv(0.975)" }, ctx)).value - 1.95996) < 1e-4);
  assert.equal((await FinDeskTools.execute("calculate", { expression: "round(abs(-3.14159), 2) + min(5, 2) + max(1, 3)" }, ctx)).value, 8.14);

  // 2) finance.portfolio: GMV, Max Sharpe, ERC Risk Parity, Diversification Ratio, VaR & CVaR
  const port = await FinDeskTools.execute("finance", {
    kind: "portfolio",
    names: ["股票", "国债", "黄金"],
    expectedReturns: [0.09, 0.035, 0.06],
    volatilities: [0.18, 0.05, 0.14],
    corrMatrix: [
      [1.0, -0.2, 0.05],
      [-0.2, 1.0, 0.15],
      [0.05, 0.15, 1.0],
    ],
    rf: 0.02,
    confidence: 0.95,
    notional: 1000,
  }, ctx);
  assert.ok(port.gmv.volatilityPct <= port.equalWeight.volatilityPct);
  assert.ok(port.maxSharpe.sharpe >= port.equalWeight.sharpe);
  assert.ok(port.maxSharpe.sharpe >= port.gmv.sharpe);
  // ERC must equalize risk contribution across all 3 assets (~33.33% each)
  for (const nm of ["股票", "国债", "黄金"]) {
    assert.ok(Math.abs(port.riskParity.riskContributionPct[nm] - 100 / 3) < 0.1, `ERC RC mismatch for ${nm}: ${port.riskParity.riskContributionPct[nm]}`);
  }
  assert.ok(port.riskParity.diversificationRatio > 1.2);
  assert.ok(port.riskParity.cvarPct > port.riskParity.varPct);
  assert.ok(port.riskParity.weightsPct.every(w => w >= 0));
  assert.ok(Math.abs(port.gmv.weightsPct.reduce((a, b) => a + b, 0) - 100) < 0.05);

  // 3) finance.lbo: multi-year cash sweep, mixed <1%/>1% growth array, tax shield, MoM/IRR, exact 3-driver bridge
  const lbo = await FinDeskTools.execute("finance", {
    kind: "lbo",
    years: 4,
    entryEbitda: 20,
    entryMultiple: 8,
    exitMultiple: 9,
    debtMultiple: 4,
    debtRate: 6,
    taxRate: 25,
    ebitdaGrowth: [5, 6, 8, 10],
    da: 4,
    capex: 3,
    deltaNwc: 0.5,
    cashSweepPct: 100,
  }, ctx);
  assert.equal(lbo.entryEv, 160);
  assert.equal(lbo.entryDebt, 80);
  assert.equal(lbo.entryEquity, 80);
  assert.ok(lbo.endingDebt < lbo.entryDebt);
  assert.ok(lbo.cumulativeTaxShield > 0);
  assert.ok(lbo.mom > 1.5 && lbo.irrPct > 10);
  const bridgeSum = lbo.valueBridge.ebitdaGrowth + lbo.valueBridge.multipleExpansion + lbo.valueBridge.deleveraging;
  assert.ok(Math.abs(bridgeSum - lbo.valueBridge.totalEquityGain) < 0.02);

  // 4) finance.credit: Altman Z (public) + Merton structural model (physical vs risk-neutral DD/PD/spread/EL)
  const cred = await FinDeskTools.execute("finance", {
    kind: "credit",
    totalAssets: 100, workingCapital: 15, retainedEarnings: 20, ebit: 12, marketValueEquity: 80, totalLiabilities: 60, sales: 90,
    assetValue: 150, debtFace: 100, assetVol: 0.25, years: 2, rate: 0.03, assetDrift: 0.07, lgd: 0.45,
  }, ctx);
  // Z = 1.2*0.15 + 1.4*0.20 + 3.3*0.12 + 0.6*(80/60) + 1.0*0.90 = 0.18 + 0.28 + 0.396 + 0.80 + 0.90 = 2.556 (Grey Zone)
  assert.ok(Math.abs(cred.altman.zScore - 2.556) < 1e-3);
  assert.match(cred.altman.zone, /灰色地带/);
  assert.ok(cred.merton.ddPhysical > cred.merton.ddRiskNeutral);
  assert.ok(cred.merton.pdPhysicalPct < cred.merton.pdRiskNeutralPct);
  assert.ok(Math.abs((cred.merton.equityValueE0 + cred.merton.riskyDebtValueB0) - 150) < 0.01);
  assert.ok(cred.merton.creditSpreadBps > 0);
  assert.ok(Math.abs(cred.merton.expectedLossPhysical - 100 * cred.merton.pdPhysical * 0.45) < 0.02);
});

test("Wave2回归3：BS隐含波动率反推、DGV中性对冲、收益率曲线Bootstrap/KRD、可转债赎回/阶梯票息、FX CIP与Bank/REIT", async () => {
  const ctx = makeCtx({});

  // 1) finance.option IV inversion round-trip with dividend yield
  const priced = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", spot: 100, strike: 105, rate: 0.04, divYield: 0.02, years: 0.75, vol: 0.28,
  }, ctx);
  const solved = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", spot: 100, strike: 105, rate: 0.04, divYield: 0.02, years: 0.75, marketPrice: priced.price,
  }, ctx);
  assert.ok(Math.abs(solved.impliedVol - 0.28) < 1e-4);
  assert.ok(Math.abs(solved.impliedVolPct - 28) < 0.02);

  // 2) finance.greeksHedge 2x2 Gamma-Vega + Delta neutral solver
  const hedge = await FinDeskTools.execute("finance", {
    kind: "greeksHedge",
    portfolio: { delta: -500, gamma: -120, vega: -2400 },
    instruments: [
      { name: "期权A", delta: 0.5, gamma: 0.04, vega: 0.4 },
      { name: "期权B", delta: 0.3, gamma: 0.02, vega: 0.6 },
    ],
  }, ctx);
  assert.ok(Math.abs(hedge.postHedgeResidual.delta) < 1e-6);
  assert.ok(Math.abs(hedge.postHedgeResidual.gamma) < 1e-6);
  assert.ok(Math.abs(hedge.postHedgeResidual.vega) < 1e-6);

  // 3) finance.yieldCurve mixed <1%/>1% parYields array + forwards + bond pricing & ±1bp KRDs
  const yc = await FinDeskTools.execute("finance", {
    kind: "yieldCurve",
    parYields: [0.8, 1.5, 2.4],
    bond: { face: 100, couponRate: 3.0, years: 3, freq: 1 },
  }, ctx);
  assert.equal(yc.curve[0].spotRatePct, 0.8);
  assert.ok(yc.curve[2].spotRatePct > yc.curve[1].spotRatePct && yc.curve[1].spotRatePct > yc.curve[0].spotRatePct);
  const f12 = yc.forwards.find(f => f.label === "f(1,2)").forwardRate;
  const z1 = yc.curve[0].spotRatePct / 100, z2 = yc.curve[1].spotRatePct / 100;
  assert.ok(Math.abs((1 + z1) * (1 + f12) - (1 + z2) ** 2) < 1e-5);
  const sumKrd = yc.bondValuation.keyRateDurations.reduce((s, k) => s + k.krd, 0);
  assert.ok(Math.abs(sumKrd - yc.bondValuation.effectiveDuration) < 0.01);

  // 4) finance.convertible with stepped mixed <1%/>1% couponRates + maturity redemptionPrice (>face includes last coupon)
  const cb = await FinDeskTools.execute("finance", {
    kind: "convertible",
    face: 100,
    couponRates: [0.3, 0.5, 1.0, 1.5],
    redemptionPrice: 110,
    creditYield: 5.0,
    conversionPrice: 20,
    stockPrice: 22,
    marketPrice: 121,
  }, ctx);
  assert.deepEqual(cb.cashflows, [0.3, 0.5, 1, 110]);
  assert.equal(cb.redemptionIncludesLastCoupon, true);
  assert.equal(cb.conversionValue, 110);
  assert.equal(cb.conversionPremiumPct, 10);
  const expectedPure = 0.3 / 1.05 + 0.5 / 1.05 ** 2 + 1 / 1.05 ** 3 + 110 / 1.05 ** 4;
  assert.ok(Math.abs(cb.pureBondValue - expectedPure) < 0.01);
  assert.ok(Number.isFinite(cb.ytmAtMarketPricePct));

  // Explicit cashflows override & mixed <1%/>1% sibling rates (couponRate: 0.8% alongside creditYield: 5.0%)
  const cbExplicit = await FinDeskTools.execute("finance", {
    kind: "convertible",
    cashflows: [1, 1.5, 108],
    creditYield: 4.5,
    conversionPrice: 25,
    stockPrice: 25,
    marketPrice: 115,
  }, ctx);
  assert.deepEqual(cbExplicit.cashflows, [1, 1.5, 108]);
  assert.equal(cbExplicit.conversionPremiumPct, 15);

  const cbMixedRates = await FinDeskTools.execute("finance", {
    kind: "convertible",
    face: 100, years: 3, couponRate: 0.8, creditYield: 5.0,
    conversionPrice: 20, stockPrice: 20, marketPrice: 110,
  }, ctx);
  assert.deepEqual(cbMixedRates.cashflows, [0.8, 0.8, 100.8]);

  // 5) finance.fx CIP forward, swap pips, arbitrage profit, unhedged carry breakeven & mixed <1%/>1% rates (e.g. USD/JPY 4.5% vs 0.5%)
  const fx = await FinDeskTools.execute("finance", {
    kind: "fx", spot: 7.0, baseRate: 0.05, quoteRate: 0.02, years: 1,
    marketForward: 6.85, notionalBase: 100, scenarioEndSpot: 6.70,
  }, ctx);
  // F_CIP = 7.0 * 1.02 / 1.05 = 6.80; mktForward 6.85 > 6.80 -> arbProfitQuote = 100 * (6.85*1.05 - 7.0*1.02) = 5.25
  assert.ok(Math.abs(fx.cipForward - 6.8) < 1e-5);
  assert.ok(Math.abs(fx.arbitrage.arbitrageProfitQuote - 5.25) < 0.01);
  assert.equal(fx.carry.breakevenSpot, fx.cipForward);
  assert.ok(fx.carry.unhedgedPnlQuote < 0);

  const fxLowRate = await FinDeskTools.execute("finance", {
    kind: "fx", spot: 150, baseRate: 4.5, quoteRate: 0.5, years: 1, pipScale: 100,
  }, ctx);
  assert.equal(fxLowRate.baseRatePct, 4.5);
  assert.equal(fxLowRate.quoteRatePct, 0.5);
  assert.ok(Math.abs(fxLowRate.cipForward - 150 * (1.005 / 1.045)) < 0.01);

  // 6) finance.bank (avgEquity vs endingEquity + assetQuality + stress belowBook) & finance.reit
  const bank = await FinDeskTools.execute("finance", {
    kind: "bank",
    earningAssets: 10000, nim: 1.8, nonInterestIncome: 60, costToIncome: 30,
    totalLoans: 6000, creditCost: 0.8, taxRate: 20,
    avgEquity: 800, endingEquity: 850, costOfEquity: 10, growthRate: 4, shares: 50,
    nplBalance: 72, loanLossReserves: 180,
    stressScenarios: [{ name: "信用成本上行40bp", creditCostDeltaBps: 40 }],
  }, ctx);
  // NII=180, Rev=240, PPOP=168, Prov=48, EBT=120, NI=96, ROE=96/800=12%, PB=(12-4)/(10-4)=1.3333, BVPS=850/50=17
  assert.equal(bank.base.nii, 180);
  assert.equal(bank.base.netIncome, 96);
  assert.equal(bank.base.roePct, 12);
  assert.ok(Math.abs(bank.base.justifiedPB - 4 / 3) < 1e-3);
  assert.equal(bank.base.bvps, 17);
  assert.equal(bank.assetQuality.nplRatioPct, 1.2);
  assert.equal(bank.assetQuality.provisionCoveragePct, 250);
  assert.equal(bank.assetQuality.loanLossReserveRatioPct, 3);
  // Stress +40bp on 6000 loans = +24 prov => EBT=96, NI=76.8, ROE=9.6% < Ke(10%) => belowBook: true
  assert.equal(bank.stressResults[0].roePct, 9.6);
  assert.equal(bank.stressResults[0].belowBook, true);

  const reit = await FinDeskTools.execute("finance", {
    kind: "reit", netIncome: 40, depreciation: 25, gainOnSales: 5, maintenanceCapex: 8,
    shares: 10, price: 65, dividendPerShare: 4.5, noi: 56, capRate: 7, netDebt: 150,
  }, ctx);
  assert.equal(reit.ffo, 60);
  assert.equal(reit.affo, 52);
  assert.equal(reit.nav, 650);
  assert.equal(reit.navPerShare, 65);
  assert.equal(reit.premiumToNavPct, 0);
});

test("Wave2回归4：quote 蜡烛图自动产出 riskStats 与相关性矩阵、timeseries/quant 非损账本与计量方法自动路由", async (t) => {
  const nowSec = Math.floor(Date.now() / 1000) - 10;
  const klinesA = Array.from({ length: 14 }, (_, i) => {
    const d = String(i + 1).padStart(2, "0");
    const c = (200 + i * 1.5 + (i % 3 === 0 ? -2 : 1.2)).toFixed(2);
    return `2026-11-${d},${c},${c},${c},${c},100000`;
  });
  const klinesB = Array.from({ length: 14 }, (_, i) => {
    const d = String(i + 1).padStart(2, "0");
    const c = (120 + i * 0.9 + (i % 3 === 0 ? -1.4 : 0.8)).toFixed(2);
    return `2026-11-${d},${c},${c},${c},${c},100000`;
  });
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=0.300750")) {
      return Response.json({ data: { f43: 22000, f57: "300750", f58: "宁德时代", f59: 2, f60: 21800, f86: nowSec, f107: 0, f116: 960e9, f162: 1200, f167: 250, f292: 2 } });
    }
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=105.NVDA")) {
      return Response.json({ data: { f43: 132000, f57: "NVDA", f58: "英伟达", f59: 3, f60: 131000, f86: nowSec, f107: 105, f116: 3100e9, f164: 1400, f167: 1100, f292: 2 } });
    }
    if (u.includes("push2his.eastmoney.com/api/qt/stock/kline/get") && u.includes("300750")) {
      return Response.json({ data: { code: "300750", market: 0, klines: klinesA } });
    }
    if (u.includes("push2his.eastmoney.com/api/qt/stock/kline/get") && u.includes("NVDA")) {
      return Response.json({ data: { code: "NVDA", market: 105, klines: klinesB } });
    }
    return new Response("");
  });

  const ctx = makeCtx({});
  const q = await FinDeskTools.execute("quote", { symbols: ["宁德时代", "NVDA"], months: 3 }, ctx);
  assert.ok(q.items[0].riskStats && Number.isFinite(q.items[0].riskStats.annVolPct) && Number.isFinite(q.items[0].riskStats.sharpe));
  assert.ok(q.items[1].riskStats && Number.isFinite(q.items[1].riskStats.maxDrawdownPct));
  assert.ok(q.correlationMatrix && q.correlationMatrix.labels.length === 2);
  assert.equal(q.correlationMatrix.matrix[0][0], 1);
  assert.ok(q.correlationMatrix.matrix[0][1] > 0.5 && q.correlationMatrix.matrix[0][1] <= 1);

  // Verify FinDeskAgent non-lossy ledgerNote + econometrics method auto-routing for Wave 2 tools
  const tsSmall = await makeTable("ff.csv", ["month", "y", "mkt"], Array.from({ length: 24 }, (_, i) => [
    `2024-${String((i % 12) + 1).padStart(2, "0")}`,
    (0.005 + 1.1 * ((i % 5) - 2) * 0.01 + ((i % 3) - 1) * 0.002).toFixed(5),
    (((i % 5) - 2) * 0.01).toFixed(5),
  ]));
  let turn = 0, ctx0 = "", ctx1 = "";
  const api = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      turn++;
      if (turn === 1) {
        ctx0 = messages[0].content;
        return {
          text: JSON.stringify({
            type: "tools",
            calls: [
              { name: "timeseries", args: { table: "T1", y: "y", x: ["mkt"], time: "month" } },
              { name: "finance", args: { kind: "lbo", years: 3, entryEbitda: 10, entryMultiple: 8, exitMultiple: 8, debtMultiple: 4, debtRate: 5, taxRate: 25, ebitdaGrowth: 5 } },
              { name: "finance", args: { kind: "credit", assetValue: 150, debtFace: 100, assetVol: 0.25, years: 1, rate: 0.03 } },
            ],
          }),
        };
      }
      ctx1 = messages.at(-1).content;
      return { text: JSON.stringify({ type: "answer", text: "已完成时间序列 HAC、LBO 与信用违约核算。" }) };
    },
  };
  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请对 T1 做 Fama-French 因子 HAC 回归与 LBO/Merton 违约核算" }],
    tables: new Map([["T1", tsSmall]]),
    api,
    signal: signal(),
  });
  assert.equal(turn, 2);
  assert.match(ctx0, /同样本规格比较/);
  assert.match(ctx0, /投行估值与衍生品建模/);
  assert.match(ctx1, /timeseries\(T1\):.*DW=.*LB_Q\(6\)=.*ARCH_LM\(4\)=/);
  assert.match(ctx1, /finance\.lbo\(3Y\):.*EndDebt=.*IRR=/);
  assert.match(ctx1, /finance\.credit:.*Merton DD_phys=.*spread=/);
  assert.match(out.text, /已完成时间序列 HAC/);
});

test("Wave3回归1：全场景 Markdown 交付保障 — 口语指令识别、续写继承、write_file别名与名址回退、stub补全、预算兜底与长文档预算扩容", async () => {
  // 1) Casual Chinese phrasing ("汇总为一份 md 文档发给我") + stub-F1 auto-sync when full body lands in answer.text
  let stubTurn = 0;
  const fullBody = "# 综合分析报告\n\n" + Array.from({ length: 16 }, (_, i) => `## 第${i + 1}部分\n这是完整的定量核验分析正文段落 ${i + 1}，包含精确工具核算数据与明确风险揭示结论，确保交付文件内容完整无截断。`).join("\n\n");
  const stubApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      stubTurn++;
      if (stubTurn === 1) {
        assert.match(messages[0].content, /requiredDeliverable.*"format":"md"/);
        // Test write_file aliases: body + mode:"write"
        return { text: JSON.stringify({ type: "tool", name: "write_file", args: { mode: "write", name: "汇总报告.md", body: "# 汇总报告\n\n简短大纲。" } }) };
      }
      return { text: JSON.stringify({ type: "answer", text: fullBody }) };
    },
  };
  const stubOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请把以上结论汇总为一份 md 文档发给我" }],
    tables: new Map(),
    api: stubApi,
    signal: signal(),
  });
  assert.equal(stubTurn, 2);
  assert.equal(stubOut.files.length, 1);
  assert.equal(stubOut.files[0].name, "汇总报告.md");
  const stubStored = await FinStore.getArtifact(stubOut.files[0].storageId);
  assert.ok(stubStored.content.length > 600, "stub F1 must be auto-synced with full answer body");
  assert.match(stubStored.content, /第8部分/);

  // 2) Continuation turn ("继续") inherits requestedFile from earlier user turn and materializes .md
  const contBody = "# 续写完整交付报告\n\n" + Array.from({ length: 10 }, (_, i) => `## 章节 ${i + 1}\n完整续写的定量核算内容与投资建议细节。`).join("\n\n");
  const contApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      assert.match(messages[0].content, /requiredDeliverable.*"format":"md"/);
      return { text: JSON.stringify({ type: "answer", text: contBody }) };
    },
  };
  const contOut = await FinDeskAgent.run({
    messages: [
      { role: "user", text: "请将全部核验结果整理成 md 文件交付" },
      { role: "assistant", text: "好的，已开始分析。" },
      { role: "user", text: "继续" },
    ],
    tables: new Map(),
    api: contApi,
    signal: signal(),
  });
  assert.equal(contOut.files.length, 1);
  assert.match(contOut.files[0].name, /\.md$/);
  const contStored = await FinStore.getArtifact(contOut.files[0].storageId);
  assert.match(contStored.content, /章节 10/);

  // 3) write_file aliases (markdown/overwrite/continue) + missing handle lookup by name + graceful fallback to create
  const fileMap = new Map();
  let fSeq = 0;
  const fCtx = {
    tables: new Map(),
    files: fileMap,
    signal: signal(),
    getFile: id => fileMap.get(id) || null,
    async addFile(meta, payload) {
      const id = "F" + (++fSeq);
      const item = { id, storageId: "s-" + id, ...meta };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
    async updateFile(id, patch, payload) {
      const prev = fileMap.get(id);
      const item = { ...prev.meta, ...patch };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
  };
  // Append to non-existent file gracefully falls back to create
  const wf1 = await FinDeskTools.execute("write_file", { mode: "continue", name: "备忘录.md", markdown: "# 第一节\n初稿" }, fCtx);
  assert.equal(wf1.file, "F1");
  assert.equal(wf1.mode, "create");
  // Append omitting `file` handle resolves existing F1 by filename
  const wf2 = await FinDeskTools.execute("write_file", { mode: "add", name: "备忘录.md", text: "## 第二节\n追加段" }, fCtx);
  assert.equal(wf2.file, "F1");
  assert.equal(wf2.mode, "append");
  assert.match(fileMap.get("F1").payload.content, /第一节[\s\S]*第二节/);
  // Overwrite alias replaces cleanly
  const wf3 = await FinDeskTools.execute("write_file", { mode: "overwrite", name: "备忘录.md", body: "# 覆盖版\n全新正文" }, fCtx);
  assert.equal(wf3.mode, "replace");
  assert.equal(fileMap.get("F1").payload.content, "# 覆盖版\n全新正文");

  // 4) Budget-exhausted raw non-JSON prose still auto-materializes .md deliverable, AND failed tool call does NOT poison retry
  let bCalls = 0;
  const budgetApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      bCalls++;
      if (/工具调用预算已满/.test(messages.at(-1).content)) {
        // Raw non-JSON Markdown text on final budget-full call -> must still materialize .md!
        return { text: "# 预算满兜底报告\n\n已完成全部核心测算与核验，以下为完整可下载的 Markdown 汇总结论正文。" };
      }
      return { text: JSON.stringify({ type: "tool", name: "calculate", args: { expression: `${bCalls}+1` } }) };
    },
  };
  const bOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "算完后保存为 兜底交付.md" }],
    tables: new Map(),
    api: budgetApi,
    signal: signal(),
  });
  assert.equal(bOut.files.length, 1);
  assert.equal(bOut.files[0].name, "兜底交付.md");
  const bStored = await FinStore.getArtifact(bOut.files[0].storageId);
  assert.match(bStored.content, /预算满兜底报告/);

  // 5) Mega-document (>=4 headings) scales dynamic budget to 64 turns / 240 calls and injects megaDocHint
  const megaRows = [];
  for (let s = 1; s <= 5; s++) {
    megaRows.push({ 段落: String(megaRows.length + 1), 内容: `## 模块${s} 专题测试` });
    megaRows.push({ 段落: String(megaRows.length + 1), 内容: `模块${s}详细题干内容。` });
  }
  const megaDoc = await FinStore.fromDataset("mega.md", { columns: ["段落", "内容"], numericColumns: ["段落"], rows: megaRows, format: "文本", meta: { deskText: true } });
  let megaCtx0 = "";
  const megaApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock", contextWindow: "128k" }),
    getContextPreset: FinAPI.getContextPreset,
    estimateTokens: FinAPI.estimateTokens,
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      megaCtx0 = messages[0].content;
      return { text: JSON.stringify({ type: "answer", text: "已读取长文档大纲并完成回复。" }) };
    },
  };
  await FinDeskAgent.run({ messages: [{ role: "user", text: "请概览附件" }], tables: new Map([["T1", megaDoc]]), api: megaApi, signal: signal() });
  assert.match(megaCtx0, /"maxTurns":64/);
  assert.match(megaCtx0, /"maxCalls":240/);
  assert.match(megaCtx0, /megaDocHint/);
});

test("Wave3回归2：离线模拟 SEC 10-K/annualReports、Bing RSS 检索、SSRF 安全抓取(含302内网跳转拦截)与宏观指标(NBS/FRED/WB)", async (t) => {
  const secTickers = { "0": { cik_str: 1018724, ticker: "AMZN", title: "AMAZON COM INC" } };
  for (let i = 1; i < 110; i++) secTickers[String(i)] = { cik_str: 800000 + i, ticker: `ZZZ${i}`, title: `SYN ${i}` };
  let hitPrivateIp = false;

  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    if (u.includes("127.0.0.1") || u.includes("localhost") || u.includes("169.254.169.254")) {
      hitPrivateIp = true;
      return new Response("SECRET_INTERNAL_DATA", { status: 200 });
    }
    if (u.includes("sec.gov/files/company_tickers.json")) return Response.json(secTickers);
    if (u.includes("data.sec.gov/submissions/CIK0001018724.json")) {
      return Response.json({
        name: "AMAZON COM INC",
        fiscalYearEnd: "1231",
        filings: {
          recent: {
            form: ["10-K", "10-Q", "10-K"],
            filingDate: ["2026-02-06", "2025-11-01", "2025-02-07"],
            reportDate: ["2025-12-31", "2025-09-30", "2024-12-31"],
            accessionNumber: ["0001018724-26-000004", "0001018724-25-000099", "0001018724-25-000004"],
            primaryDocument: ["amzn-20251231.htm", "amzn-20250930.htm", "amzn-20241231.htm"],
          },
        },
      });
    }
    if (u.includes("data.sec.gov/api/xbrl/companyfacts/CIK0001018724.json")) {
      return Response.json({
        facts: {
          "us-gaap": {
            // Simulate tag switch across FY2024 -> FY2025 (merged alias tags!)
            RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [{ start: "2024-01-01", end: "2024-12-31", val: 600e9, form: "10-K", filed: "2025-02-07" }] } },
            Revenues: { units: { USD: [{ start: "2025-01-01", end: "2025-12-31", val: 690e9, form: "10-K", filed: "2026-02-06" }] } },
            OperatingIncomeLoss: { units: { USD: [{ start: "2024-01-01", end: "2024-12-31", val: 68e9, form: "10-K", filed: "2025-02-07" }, { start: "2025-01-01", end: "2025-12-31", val: 85e9, form: "10-K", filed: "2026-02-06" }] } },
            NetIncomeLoss: { units: { USD: [{ start: "2024-01-01", end: "2024-12-31", val: 58e9, form: "10-K", filed: "2025-02-07" }, { start: "2025-01-01", end: "2025-12-31", val: 72e9, form: "10-K", filed: "2026-02-06" }] } },
            NetCashProvidedByUsedInOperatingActivities: { units: { USD: [{ start: "2024-01-01", end: "2024-12-31", val: 115e9, form: "10-K", filed: "2025-02-07" }, { start: "2025-01-01", end: "2025-12-31", val: 135e9, form: "10-K", filed: "2026-02-06" }] } },
            PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [{ start: "2024-01-01", end: "2024-12-31", val: 75e9, form: "10-K", filed: "2025-02-07" }, { start: "2025-01-01", end: "2025-12-31", val: 105e9, form: "10-K", filed: "2026-02-06" }] } },
            FinanceLeasePrincipalPayments: { units: { USD: [{ start: "2025-01-01", end: "2025-12-31", val: 5e9, form: "10-K", filed: "2026-02-06" }] } },
            ShareBasedCompensation: { units: { USD: [{ start: "2025-01-01", end: "2025-12-31", val: 22e9, form: "10-K", filed: "2026-02-06" }] } },
            ResearchAndDevelopmentExpense: { units: { USD: [{ start: "2025-01-01", end: "2025-12-31", val: 88e9, form: "10-K", filed: "2026-02-06" }] } },
          },
        },
      });
    }
    if (u.includes("RPT_USF10_FN_GMAININDICATOR") && u.includes("AMZN")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    if (u.includes("bing.com/search?format=rss")) {
      return new Response(
        `<?xml version="1.0" encoding="utf-8"?><rss><channel><item><title>2025年统计公报 &amp; 数据</title><link>https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html</link><description>全年国内生产总值稳步增长</description></item><item><title>恶意内网</title><link>http://127.0.0.1/internal</link><description>应被过滤</description></item></channel></rss>`,
        { headers: { "content-type": "application/xml" } }
      );
    }
    if (u === "https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html") {
      return new Response(
        "<html><head><title>2025年国民经济和社会发展统计公报</title></head><body><p>发布时间：2026-02-28</p><p>第一行无关文字</p><p>全年国内生产总值140万亿元，比上年增长5.0%。</p><p>人均可支配收入稳健增长。</p></body></html>",
        { headers: { "content-type": "text/html; charset=utf-8" } }
      );
    }
    if (u === "https://public.example.org/redirect-to-loopback") {
      return new Response("", { status: 302, headers: { location: "http://127.0.0.1:4173/api/status" } });
    }
    if (u === "https://public.example.org/redirect-public") {
      return new Response("", { status: 302, headers: { location: "https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html" } });
    }
    if (u.includes("RPT_ECONOMY_CPI")) {
      return Response.json({ result: { data: [{ TIME: "2026年02月", NATIONAL_SAME: 0.7, NATIONAL_SEQUENTIAL: 0.2, NATIONAL_ACCUMULATE: 0.6 }] } });
    }
    if (u.includes("fredgraph.csv?id=CPIAUCSL")) {
      const rows = ["observation_date,CPIAUCSL"];
      for (let m = 0; m < 14; m++) rows.push(`2025-${String((m % 12) + 1).padStart(2, "0")}-01,${(300 + m * 0.75).toFixed(2)}`);
      return new Response(rows.join("\n"), { headers: { "content-type": "text/csv" } });
    }
    if (u.includes("api.worldbank.org/v2/country/CHN/indicator/NY.GDP.MKTP.KD.ZG")) {
      return Response.json([{ page: 1 }, [{ date: "2025", value: 5.0, country: { value: "China" }, indicator: { value: "GDP growth (annual %)" } }]]);
    }
    return new Response("");
  });

  const ctx = makeCtx({});

  // 1) SEC EDGAR 10-K Archives URLs + merged-alias multi-year audited annualReports + YoY + finance leases
  const secFin = await FinDeskTools.execute("financials", { symbols: ["AMZN"], periods: 4 }, ctx);
  const amzn = secFin.items[0];
  assert.equal(amzn.cik, "0001018724");
  assert.equal(amzn.secFilings[0].url, "https://www.sec.gov/Archives/edgar/data/1018724/000101872426000004/amzn-20251231.htm");
  const fy25 = amzn.annualReports.find(r => r.fiscalYear === "FY2025");
  assert.equal(fy25.revenueBillion, 690);
  assert.equal(fy25.revenueYoYPct, 15);
  assert.equal(fy25.operatingIncomeBillion, 85);
  assert.equal(fy25.capexBillion, 105);
  assert.equal(fy25.capexYoYPct, 40);
  assert.equal(fy25.freeCashFlowBillion, 30);
  assert.equal(fy25.financeLeasePrincipalPaymentsBillion, 5);
  assert.equal(fy25.fcfAfterFinanceLeasesBillion, 25);
  assert.equal(fy25.rdBillion, 88);

  // 2) web_search Bing RSS parsing + site: injection + unsafe URL filtering
  const ws = await FinDeskTools.execute("web_search", { query: "2025年统计公报", site: "stats.gov.cn", count: 5 }, ctx);
  assert.match(ws.query, /^site:stats\.gov\.cn /);
  assert.equal(ws.count, 1);
  assert.equal(ws.items[0].url, "https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html");

  // 3) fetch_url HTML readability + search keyword window + strict SSRF blocking (direct AND 302 redirect!)
  const fetched = await FinDeskTools.execute("fetch_url", { url: "https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html", search: "国内生产总值" }, ctx);
  assert.equal(fetched.title, "2025年国民经济和社会发展统计公报");
  assert.equal(fetched.publishedDate, "2026-02-28");
  assert.equal(fetched.matchedSnippets, 1);
  assert.match(fetched.text, /140万亿元/);

  for (const badUrl of ["http://127.0.0.1:4173/api/status", "http://localhost/admin", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "file:///etc/passwd"]) {
    assert.equal(FinMarket.isSafePublicUrl(badUrl), false);
    await assert.rejects(FinDeskTools.execute("fetch_url", { url: badUrl }, ctx), /公开的 HTTP\/HTTPS/);
  }
  await assert.rejects(FinDeskTools.execute("fetch_url", { url: "https://public.example.org/redirect-to-loopback" }, ctx), /安全限制|公开/);
  assert.equal(hitPrivateIp, false, "SSRF guard must block 302 redirect to loopback BEFORE fetching private IP");
  const redirOk = await FinDeskTools.execute("fetch_url", { url: "https://public.example.org/redirect-public", search: "国内生产总值" }, ctx);
  assert.equal(redirOk.url, "https://www.stats.gov.cn/sj/zxfb/202602/t20260228.html");
  assert.match(redirOk.text, /140万亿元/);

  // 4) macro structured tool: Eastmoney NBS + FRED CSV (with 12m YoY) + World Bank
  const mac = await FinDeskTools.execute("macro", { indicators: ["cn_cpi", "us_cpi", "wb:CHN:NY.GDP.MKTP.KD.ZG"], count: 4 }, ctx);
  assert.equal(mac.items[0].latest.yoyPct, 0.7);
  assert.equal(mac.items[1].fredId, "CPIAUCSL");
  assert.ok(Math.abs(mac.items[1].latest.yoyPct - ((309.75 / 300.75 - 1) * 100)) < 0.05);
  assert.equal(mac.items[2].latest.value, 5);
});

test("Wave3回归3：批量 calculate({expressions}) 与 Wave 3 新金融工具(accounting/abs/hedge/actuarial&pension)", async () => {
  const ctx = makeCtx({});

  // 1) Batch calculate({ expressions }) + per-item error isolation + >256 cap guard
  const batch = await FinDeskTools.execute("calculate", {
    expressions: [{ label: "arith", expression: "2 + 3 * 4" }, "ln(e^3)", { label: "div0", expression: "1/0" }],
  }, ctx);
  assert.equal(batch.batch, true);
  assert.equal(batch.results[0].value, 14);
  assert.ok(Math.abs(batch.results[1].value - 3) < 1e-10);
  assert.ok(batch.results[2].error);
  const batch256 = await FinDeskTools.execute("calculate", { expressions: Array(256).fill("1+1") }, ctx);
  assert.equal(batch256.results.length, 256);
  await assert.rejects(FinDeskTools.execute("calculate", { expressions: Array(257).fill("1+1") }, ctx), /256/);

  // 2) finance.accounting double-entry adjustments, cash invariance & covenant breach
  const acc = await FinDeskTools.execute("finance", {
    kind: "accounting",
    baseline: { revenue: 1000, cogs: 600, opex: 250 },
    adjustments: [
      { name: "收入递延", revenueDelta: -100, cogsDelta: -60, receivablesDelta: -100, inventoryDelta: 60 },
      { name: "补提费用", opexDelta: 30, payablesDelta: 30 },
    ],
    covenants: [{ name: "最低税前利润", metric: "preTaxIncome", min: 100 }],
  }, ctx);
  assert.equal(acc.adjusted.revenue, 900);
  assert.equal(acc.adjusted.grossProfit, 360);
  assert.equal(acc.adjusted.preTaxIncome, 80);
  assert.equal(acc.totals.cashDelta, 0);
  assert.equal(acc.totals.assetsDelta, -40);
  assert.equal(acc.totals.liabilitiesDelta, 30);
  assert.equal(acc.totals.equityDelta, -70);
  assert.equal(acc.totals.balanceSheetBalanced, true);
  assert.equal(acc.covenants[0].passed, false);
  assert.equal(acc.covenants[0].gap, -20);

  // 3) finance.abs waterfall, IC/OC triggers, WAL & CPR->SMM
  const abs = await FinDeskTools.execute("finance", {
    kind: "abs",
    poolPrincipal: 1000,
    poolCoupon: 6.0,
    servicingFeeRate: 0.5,
    cpr: 12,
    tranches: [
      { name: "优先A", principal: 600, couponRate: 3.5, minIc: 1.5, minOc: 150, principalSchedule: [{ time: 1, principal: 300 }, { time: 2, principal: 300 }] },
      { name: "夹层B", principal: 250, couponRate: 6.0, minOc: 120 },
    ],
  }, ctx);
  assert.equal(abs.availableInterestAfterFees, 55);
  assert.ok(Math.abs(abs.tranches[0].cumulativeIcRatio - 55 / 21) < 1e-3);
  assert.equal(abs.tranches[0].walYears, 1.5);
  // OC_AB = 1000 / 850 = 117.65% < 120% -> ocBreached: true
  assert.equal(abs.tranches[1].ocBreached, true);
  assert.equal(abs.anyTriggerBreach, true);
  assert.ok(Math.abs(abs.smmPct - (1 - Math.pow(0.88, 1 / 12)) * 100) < 0.005);

  // 4) finance.hedge minimum-variance ratio, contracts, basis & roll yield
  const hdg = await FinDeskTools.execute("finance", {
    kind: "hedge",
    rho: 0.9, spotVol: 20, futuresVol: 25,
    position: "short_spot", spotQuantity: 1000, contractSize: 10,
    spotPrice0: 5000, futuresPrice0: 4950, spotPrice1: 5400, futuresPrice1: 5300,
    nearFutures: 5000, farFutures: 4900, monthsBetween: 3,
  }, ctx);
  assert.equal(hdg.optimalHedgeRatio, 0.72);
  assert.equal(hdg.hedgeEffectivenessR2, 0.81);
  assert.equal(hdg.recommendedContractsRounded, 72);
  // Long 72 contracts: futPnl = +350/unit -> effPrice = 5400 - 0.72*350 = 5148
  assert.equal(hdg.realized.effectivePriceWithContracts, 5148);
  assert.ok(Math.abs(hdg.rollYield.annualizedRollYieldPct - ((100 / 4900) * 4 * 100)) < 0.05);

  // 5) finance.actuarial & kind:"pension" with natural aliases
  const act = await FinDeskTools.execute("finance", {
    kind: "actuarial",
    earnedPremium: 500, incurredLosses: 325, underwritingExpenses: 150, investmentIncome: 35,
  }, ctx);
  assert.equal(act.insurance.combinedRatioPct, 95);
  assert.equal(act.insurance.operatingRatioPct, 88);

  const pen = await FinDeskTools.execute("finance", {
    kind: "pension",
    annualPension: 10, retirementYears: 10, yearsToRetire: 5,
    discountRate: 4, fundAssets: 50, fundingYears: 5,
  }, ctx);
  const pv10 = 10 * ((1 - Math.pow(1.04, -10)) / 0.04);
  const pbo0 = pv10 / Math.pow(1.04, 5);
  const def = pbo0 - 50;
  const reqC = def / ((1 - Math.pow(1.04, -5)) / 0.04);
  assert.ok(Math.abs(pen.pension.pboToday - pbo0) < 0.02);
  assert.ok(Math.abs(pen.pension.annualRequiredContribution - reqC) < 0.02);
});

test("Wave3回归4：Wave 3 新金融工具(peWaterfall/realEstate/brinson) 与 suitability/fx 自然别名", async () => {
  const ctx = makeCtx({});

  // 1) finance.peWaterfall 4-tier European waterfall
  const pe = await FinDeskTools.execute("finance", {
    kind: "peWaterfall",
    committedCapital: 100, totalDistribution: 200, years: 5,
    hurdleRate: 8, carryRate: 20, catchUpPct: 100,
  }, ctx);
  assert.ok(Math.abs((pe.lpDistribution + pe.gpCarry) - 200) < 1e-6);
  // Total profit = 100 -> 100% catch-up brings GP to exactly 20% of total profit = 20, LP = 180
  assert.equal(pe.gpCarry, 20);
  assert.equal(pe.lpDistribution, 180);
  assert.equal(pe.lpDpi, 1.8);
  assert.equal(pe.effectiveGpCarryOfProfitPct, 20);

  // 2) finance.realEstate NOI / Val / DSCR / CoC strictly on equityRequired
  const cre = await FinDeskTools.execute("finance", {
    kind: "realEstate",
    grossPotentialRent: 200, vacancyRate: 10, opexRatio: 25,
    capRate: 6, ltv: 60, debtRate: 5, amortizationYears: 20, minDscr: 1.25,
  }, ctx);
  // EGI = 180, Opex = 45, NOI = 135, Val = 2250, Loan = 1350, Equity = 900
  assert.equal(cre.noi, 135);
  assert.equal(cre.propertyValue, 2250);
  assert.equal(cre.loanAmount, 1350);
  assert.equal(cre.equityRequired, 900);
  assert.ok(Math.abs(cre.cashOnCashReturnPct - ((cre.cashFlowAfterDebt / 900) * 100)) < 0.02);
  assert.equal(cre.dscrPass, cre.dscr >= 1.25);

  // 3) finance.brinson exact BHB & BF additivity + TE/IR
  const br = await FinDeskTools.execute("finance", {
    kind: "brinson",
    sectors: [
      { name: "科技", wp: 50, wb: 30, rp: 12, rb: 10 },
      { name: "消费", wp: 30, wb: 40, rp: 4, rb: 6 },
      { name: "金融", wp: 20, wb: 30, rp: 5, rb: 3 },
    ],
    activeReturns: [0.008, -0.002, 0.006, 0.004, 0.010, -0.001],
    periodsPerYear: 12,
  }, ctx);
  // Rp = 0.5*12 + 0.3*4 + 0.2*5 = 8.2%; Rb = 0.3*10 + 0.4*6 + 0.3*3 = 6.3%; Active = +1.9%
  assert.equal(br.portfolioReturnPct, 8.2);
  assert.equal(br.benchmarkReturnPct, 6.3);
  assert.equal(br.activeReturnPct, 1.9);
  assert.equal(br.bhbTotal.additivityGap, 0);
  assert.equal(br.bfTotal.additivityGap, 0);
  assert.ok(Math.abs(br.bhbTotal.allocationPct - br.bfTotal.allocationPct) < 1e-6);
  assert.ok(br.activeRisk.trackingErrorPct > 0 && Number.isFinite(br.activeRisk.informationRatio));

  // 4) finance.suitability & finance.fx natural parameter aliases
  const suitAlias = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalAssets: 300, clientLevel: "C2", emergencyNeed: 60,
    products: [
      { name: "货币基金", amount: 90, riskLevel: "R1", isEmergency: true },
      { name: "短债基金", amount: 210, riskLevel: "R2" },
    ],
  }, ctx);
  assert.equal(suitAlias.compliant, true);
  assert.equal(suitAlias.emergencyPass, true);

  const fxAlias = await FinDeskTools.execute("finance", {
    kind: "fx", spot: 7.2, rForeign: 4.5, rDomestic: 2.0, tenor: 0.5,
  }, ctx);
  assert.ok(Math.abs(fxAlias.cipForward - 7.2 * (1.01 / 1.0225)) < 1e-4);
});

test("Wave4回归1：离线模拟 market_intel(分位/同业\"-\"回退/资金/两融/FinTechnical) + SEC非经营损益/税负 + fetch_url(<ix:hidden>/短语排序/offset)", async (t) => {
  const secTickers = {};
  for (let i = 0; i < 112; i++) {
    secTickers[String(i)] = { cik_str: 900000 + i, ticker: `SYN${i}`, title: `SYNTHETIC ${i}` };
  }
  // 250 synthetic daily valuation rows (newest first): current PE=12.0 is the 5th lowest -> 2.0% 1Y/3Y percentile
  const valRows = Array.from({ length: 250 }, (_, idx) => {
    const dt = new Date(Date.UTC(2026, 11, 11 - idx)).toISOString().slice(0, 10);
    const pe = idx === 0 ? 12.0 : (idx <= 4 ? 10.0 + idx * 0.4 : 13.0 + idx * 0.08);
    const pb = idx === 0 ? 1.5 : (idx <= 9 ? 1.2 + idx * 0.03 : 1.6 + idx * 0.01);
    return {
      SECURITY_CODE: "600036",
      SECURITY_NAME_ABBR: "招商银行",
      TRADE_DATE: `${dt} 00:00:00`,
      CLOSE_PRICE: 40,
      PE_TTM: Number(pe.toFixed(2)),
      PE_LAR: Number((pe + 0.5).toFixed(2)),
      PB_MRQ: Number(pb.toFixed(2)),
      PCF_OCF_TTM: 7.5,
      PS_TTM: 2.1,
      TOTAL_MARKET_CAP: 1e12,
    };
  });
  // 90 trading-day OHLCV candles for FinTechnical (MA5/10/20/60, MACD, RSI14, BOLL20, Donchian20, ATR14, HV20, DD60)
  const klines = Array.from({ length: 90 }, (_, i) => {
    const dt = new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
    const close = Number((36 + i * 0.08 + Math.sin(i * 0.45) * 0.7).toFixed(2));
    const open = Number((close - 0.2).toFixed(2));
    const high = Number((close + 0.55).toFixed(2));
    const low = Number((close - 0.55).toFixed(2));
    const vol = 1200000 + i * 5000;
    return `${dt},${open},${close},${high},${low},${vol},500000000,1.5,0.5,0.2,0.8`;
  });
  // 10-day capital flow rows (oldest -> newest)
  const flowKlines = Array.from({ length: 10 }, (_, i) => {
    const dt = new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10);
    const mainYuan = (i >= 5 ? 2e8 : -1e8); // last 5D sum = +10亿, 10D sum = +5亿
    return `${dt},${mainYuan},${-mainYuan * 0.5},0,${mainYuan * 0.4},${mainYuan * 0.6},4.2,-2.1,0,1.7,2.5,40.5,1.2`;
  });
  // 6-day margin rows (newest -> oldest): latest=120亿, 5th row (index 4)=112亿 -> 5D change = +8亿
  const marginRows = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(Date.UTC(2026, 11, 11 - i)).toISOString().slice(0, 10);
    const rzye = (120 - i * 2) * 1e8;
    return { SCODE: "600036", SECNAME: "招商银行", DATE: `${dt} 00:00:00`, SPJ: 40.5, RZYE: rzye, RZMRE: 5e8, RZCHE: 3e8, RZJME: 2e8, RQYE: 1.5e8, RZRQYE: rzye + 1.5e8 };
  });

  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    if (u.includes("RPT_VALUEANALYSIS_DET") && u.includes("600036")) {
      return Response.json({ success: true, result: { data: valRows } });
    }
    if (u.includes("push2.eastmoney.com/api/qt/stock/get") && u.includes("secid=1.600036")) {
      return Response.json({ data: { f43: 4050, f57: "600036", f58: "招商银行", f59: 2, f60: 4000, f107: 1, f116: 1.02e12, f127: "银行", f198: "BK0475", f162: 650, f167: 98, f292: 2 } });
    }
    if (u.includes("push2his.eastmoney.com/api/qt/stock/kline/get") && u.includes("1.600036")) {
      return Response.json({ data: { code: "600036", market: 1, klines } });
    }
    if (u.includes("push2.eastmoney.com/api/qt/clist/get") && u.includes("BK0475")) {
      return Response.json({
        data: {
          diff: [
            { f12: "601398", f14: "工商银行", f2: 6.2, f3: 0.8, f115: "-", f9: 5.85, f23: 0.62, f20: 2.2e12, f37: 10.1 },
            { f12: "600036", f14: "招商银行", f2: 40.5, f3: 1.2, f115: 6.5, f9: 6.4, f23: 0.98, f20: 1.02e12, f37: 15.2 },
          ],
        },
      });
    }
    if (u.includes("IndustryAnalysis/PageAjax") && u.includes("SH600036")) {
      return Response.json({
        gzbj: [
          { CORRE_SECURITY_NAME: "行业平均", PE_TTM: 6.1, PB: 0.72, PS_TTM: 1.9, PEG: 0.85 },
          { CORRE_SECURITY_NAME: "行业中值", PE_TTM: 5.9, PB: 0.68, PS_TTM: 1.8, PEG: 0.8 },
        ],
        czxbj: [{ CORRE_SECURITY_NAME: "行业中值", YYSRTB: 2.5, JLRTB: 4.1 }],
        dbfxbj: [{ CORRE_SECURITY_NAME: "行业平均", ROE_AVG: 11.4, XSJLL_L1: 31.2 }],
      });
    }
    if (u.includes("fflow/daykline/get") && u.includes("1.600036")) {
      return Response.json({ data: { klines: flowKlines } });
    }
    if (u.includes("RPTA_WEB_RZRQ_GGMX") && u.includes("600036")) {
      return Response.json({ success: true, result: { data: marginRows } });
    }
    // SEC EDGAR mocked P&L bridge (operatingIncome + nonOperatingIncome = preTaxIncome; preTax - tax = netIncome)
    if (u.includes("sec.gov/files/company_tickers.json")) return Response.json(secTickers);
    if (u.includes("data.sec.gov/submissions/CIK0000900010.json")) {
      return Response.json({
        name: "SYNTHETIC CORP 10", fiscalYearEnd: "1231",
        filings: { recent: { form: ["10-K"], filingDate: ["2026-02-04"], reportDate: ["2025-12-31"], accessionNumber: ["0000900010-26-000005"], primaryDocument: ["syn10-20251231.htm"] } },
      });
    }
    if (u.includes("data.sec.gov/api/xbrl/companyfacts/CIK0000900010.json")) {
      const f25 = (val) => [{ start: "2025-01-01", end: "2025-12-31", val, form: "10-K", fp: "FY", filed: "2026-02-04" }];
      return Response.json({
        entityName: "SYNTHETIC CORP 10",
        facts: {
          "us-gaap": {
            Revenues: { units: { USD: f25(200e9) } },
            OperatingIncomeLoss: { units: { USD: f25(60e9) } },
            NonoperatingIncomeExpense: { units: { USD: f25(10e9) } },
            IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest: { units: { USD: f25(70e9) } },
            IncomeTaxExpenseBenefit: { units: { USD: f25(14e9) } },
            NetIncomeLoss: { units: { USD: f25(56e9) } },
            NetCashProvidedByUsedInOperatingActivities: { units: { USD: f25(75e9) } },
            PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: f25(25e9) } },
          },
        },
      });
    }
    if (u.includes("RPT_USF10_FN_GMAININDICATOR") && u.includes("SYN10")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    if (u.includes("RPT_USF10_FN_BALANCE") && u.includes("SYN10")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    if (u.includes("example.com/ixbrl-10k.htm")) {
      const filler = Array.from({ length: 18 }, (_, i) => `<p>Row ${i + 1}: generic income disclosure line ${"x".repeat(90)}</p>`).join("\n");
      const html = `<!doctype html><html><head><title>Test 10-K</title></head><body>` +
        `<ix:header><ix:hidden><p>Other income (expense), net hidden 999999</p></ix:hidden></ix:header>` +
        `${filler}<p>Note 7: Other income (expense), net | 12,345 million</p></body></html>`;
      return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response("not found", { status: 404 });
  });

  // 1) market_intel full institutional bundle
  const ctx = makeCtx({});
  const intel = await FinDeskTools.execute("market_intel", { symbol: "600036" }, ctx);
  assert.equal(intel.market, "A股");
  assert.equal(intel.valuationPercentiles.peTtm.current, 12);
  assert.equal(intel.valuationPercentiles.peTtm.win3Y.percentilePct, 2); // 5 / 250 * 100
  assert.equal(intel.valuationPercentiles.peTtm.win1Y.percentilePct, 2);
  assert.equal(intel.valuationPercentiles.pbMrq.win3Y.percentilePct, 4); // 10 / 250 * 100
  assert.equal(intel.peerComps.industry, "银行");
  // Regression for #57: f115="-" must cleanly fall back to f9=5.85 instead of null
  assert.equal(intel.peerComps.topPeersByMarketCap[0].peTtm, 5.85);
  assert.equal(intel.peerComps.benchmarks.valuation.industryMedian.peTtm, 5.9);
  assert.equal(intel.capitalFlow.sum5d.mainNetYi, 10);
  assert.equal(intel.capitalFlow.sum10d.mainNetYi, 5);
  assert.equal(intel.capitalFlow.recentDaily[0].date, "2026-12-11");
  assert.equal(intel.marginTrading.latest.marginBalanceYi, 120);
  assert.equal(intel.marginTrading.marginBalance5dChangeYi, 8);
  assert.equal(intel.technicals.engine, "FinTechnical (studio/dist/technicals.js)");
  assert.ok(Number.isFinite(intel.technicals.ma.ma5) && Number.isFinite(intel.technicals.ma.ma60));
  assert.ok(Number.isFinite(intel.technicals.rsi14.value) && intel.technicals.macd && intel.technicals.boll20);
  assert.ok(Number.isFinite(intel.technicals.donchian20.support) && Number.isFinite(intel.technicals.atr14));

  // 2) SEC annualReports P&L bridge: Operating + NonOperating = PreTax; Tax / PreTax = Effective Tax Rate
  const usFin = await FinMarket.loadFinancials({ id: "usSYN10", ticker: "SYN10", code: "SYN10.US", secucode: "SYN10.O", name: "Synthetic 10", cat: "us" }, 4, false);
  const fy25 = usFin.annualReports[0];
  assert.equal(fy25.fiscalYear, "FY2025");
  assert.equal(fy25.operatingIncomeBillion, 60);
  assert.equal(fy25.nonOperatingIncomeBillion, 10);
  assert.equal(fy25.preTaxIncomeBillion, 70);
  assert.equal(fy25.incomeTaxBillion, 14);
  assert.equal(fy25.effectiveTaxRatePct, 20);
  assert.equal(fy25.netIncomeBillion, 56);
  assert.equal(fy25.freeCashFlowBillion, 50);

  // 3) fetch_url strips <ix:hidden>, ranks exact-phrase hit first, and honors offset on search
  const page1 = await FinMarket.loadFetchUrl("https://example.com/ixbrl-10k.htm", 1500, { search: "Other income (expense), net", offset: 0 });
  assert.ok(!page1.text.includes("999999"), "<ix:hidden> noise must be stripped");
  const firstBlock = page1.text.split("\n---\n")[0];
  assert.ok(firstBlock.includes("12,345 million"), "exact-phrase match must outrank generic single-term hits");
  assert.equal(page1.truncated, true);
  assert.equal(page1.nextOffset, 1500);
  const page2 = await FinMarket.loadFetchUrl("https://example.com/ixbrl-10k.htm", 1500, { search: "Other income (expense), net", offset: 1500 });
  assert.equal(page2.offset, 1500);
  assert.notEqual(page2.text, page1.text);
});

test("Wave4回归2：plan 清单与 onPlan 回调、1-shot 未完成拦截、committee 自动路由、debate/brief/6类charts 与重复 stub 去重", async () => {
  const planEvents = [];
  const longMd = "# 机构研究简报\n\n" + Array.from({ length: 14 }, (_, i) => `## 第 ${i + 1} 节\n完整机构投研核验内容与量化触发条件分析段落。`).join("\n\n");
  let turn = 0;
  let sawPlanGuard = false;
  let sawCommitteeMethod = false;

  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-w4", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      turn++;
      const joined = messages.map(m => m.content).join("\n");
      if (joined.includes("投委会多视角辩论与机构 Tearsheet")) sawCommitteeMethod = true;
      if (joined.includes("清单未完成拦截")) sawPlanGuard = true;

      if (turn === 1) {
        return {
          model: "mock-w4",
          text: JSON.stringify({
            type: "tool",
            name: "plan",
            args: {
              title: "机构研报核验清单",
              items: [
                { id: "P1", title: "财务与估值核算", status: "in_progress" },
                { id: "P2", title: "多空辩论与成文交付", status: "pending" },
              ],
            },
          }),
        };
      }
      if (turn === 2) {
        return {
          model: "mock-w4",
          text: JSON.stringify({
            type: "tools",
            calls: [
              { name: "plan", args: { updates: [{ id: "P1", status: "done", note: "完成" }] } },
              { name: "write_file", args: { mode: "create", name: "机构研报.md", content: longMd } },
            ],
          }),
        };
      }
      if (turn === 3) {
        // Attempt premature completion while P2 is still pending -> must trigger 1-shot plan guard!
        return {
          model: "mock-w4",
          text: JSON.stringify({ type: "answer", text: "提前交卷草稿" }),
        };
      }
      if (turn === 4) {
        return {
          model: "mock-w4",
          text: JSON.stringify({
            type: "tool",
            name: "plan",
            args: { updates: [{ id: "P2", status: "done", note: "全部完成" }] },
          }),
        };
      }
      return {
        model: "mock-w4",
        text: JSON.stringify({
          type: "answer",
          headline: "估值处于低位，维持超配",
          stance: "超配",
          asOf: "2026-12-12",
          source: "东方财富 + SEC",
          kpis: [{ label: "PE-TTM", value: "12.0x", delta: "-5%", tone: "pos", note: "3Y 2.0% 分位" }],
          risks: ["行业价格战加剧"],
          triggers: ["防御止损：跌破 35 元减仓", "逻辑证伪：毛利率跌破 18% 反向低配"],
          debate: {
            title: "投委会多空辩论",
            bull: [{ title: "现金流强劲", point: "自由现金流覆盖资本开支", evidence: "FCF 500亿" }],
            bear: ["海外关税与地缘摩擦"],
            verdict: "综合裁定：维持超配并严守双轨风控",
            triggers: ["PE>25x 止盈"],
            compliance: "仅供研究参考，不构成适当性豁免",
          },
          charts: [
            { type: "scatter", title: "风险收益散点", points: [{ x: 10, y: 15, label: "A", highlight: true }] },
            { type: "radar", title: "五维评分卡", axes: ["基本面", "估值", "成长", "资金", "技术"], series: [{ name: "标的", values: [85, 90, 78, 70, 65] }] },
            { type: "invalid_pie", title: "应被过滤", values: [1, 2] },
          ],
          // Tiny duplicate .md stub alongside already-written F1 (>1000 chars) -> must be suppressed (#59 fix)
          document: { name: "duplicate_stub.md", body: "简短摘要 stub" },
          text: "已完成全部分析并写入机构研报.md。",
        }),
      };
    },
  };

  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请做一份机构投委会深度研报 Tearsheet，包含多空辩论并交付 机构研报.md" }],
    tables: new Map(),
    signal: signal(),
    api: mockApi,
    onPlan: (p) => planEvents.push(JSON.parse(JSON.stringify(p))),
  });

  assert.equal(sawCommitteeMethod, true, "methods.committee should auto-route on Tearsheet/投委会 prompt");
  assert.equal(sawPlanGuard, true, "1-shot Pre-Completion Plan Guard must intercept unfinished plan items");
  assert.equal(planEvents.length, 3);
  assert.equal(out.plan.items.filter(x => x.status === "done").length, 2);
  assert.equal(out.brief.asOf, "2026-12-12");
  assert.equal(out.brief.source, "东方财富 + SEC");
  assert.equal(out.brief.triggers.length, 2);
  assert.equal(out.debate.bull[0].title, "现金流强劲");
  assert.equal(out.debate.bear[0].point, "海外关税与地缘摩擦");
  assert.ok(out.debate.verdict.includes("综合裁定"));
  assert.ok(out.debate.compliance.includes("适当性"));
  assert.deepEqual(out.charts.map(c => c.type), ["scatter", "radar"]);
  assert.equal(out.files.length, 1, "tiny duplicate document stub must not create a second .md file");
  assert.equal(out.files[0].name, "机构研报.md");
});

test("Wave4回归3：finance(option/credit/greeksHedge) 与 robustness.placebo 通用别名及 #57/#59 缺陷防回归", async () => {
  const ctx = makeCtx({});

  // 1) finance.option shorthand aliases (S/K/T/r/sigma/q) == canonical
  const optCanon = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", spot: 50, strike: 52, years: 0.5, rate: 0.03, vol: 0.3, divYield: 0,
  }, ctx);
  const optAlias = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", S: 50, K: 52, T: 0.5, r: 0.03, sigma: 0.3, q: 0,
  }, ctx);
  assert.equal(optAlias.price, optCanon.price);
  assert.equal(optAlias.greeks.delta, optCanon.greeks.delta);

  // 2) finance.option IV inversion via marketCall + solveIV (#59 fix), while Parity-only stays parity-only
  const ivCall = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", spot: 100, strike: 105, rate: 0.03, maturity: 0.5, marketCall: 6.85, solveIV: true,
  }, ctx);
  assert.ok(ivCall.impliedVolPct > 20 && ivCall.impliedVolPct < 45);
  assert.ok(Math.abs(ivCall.price - 6.85) < 1e-4);

  const parityOnly = await FinDeskTools.execute("finance", {
    kind: "option", spot: 100, strike: 100, years: 1, rate: 0.03, marketCall: 10, marketPut: 7.5,
  }, ctx);
  assert.ok(parityOnly.parity && parityOnly.vol == null);

  // 3) finance.credit Merton shorthand aliases (V/debt/volatility/riskFreeRate/drift/maturity)
  const crCanon = await FinDeskTools.execute("finance", {
    kind: "credit", assetValue: 150, debtFace: 100, assetVol: 0.28, rate: 0.03, assetDrift: 0.07, years: 1,
  }, ctx);
  const crAlias = await FinDeskTools.execute("finance", {
    kind: "credit", V: 150, debt: 100, volatility: 0.28, riskFreeRate: 0.03, drift: 0.07, maturity: 1,
  }, ctx);
  assert.equal(crAlias.merton.ddPhysical, crCanon.merton.ddPhysical);
  assert.equal(crAlias.merton.creditSpreadBps, crCanon.merton.creditSpreadBps);

  // 4) finance.greeksHedge (#57 critical fix): array positions + hedges with pure-underlying Stock placed FIRST
  const gh = await FinDeskTools.execute("finance", {
    kind: "greeksHedge",
    positions: [
      { name: "Leg1", delta: -100, gamma: -25, vega: -140, quantity: 1 },
      { name: "Leg2", delta: -40, gamma: -10, vega: -60, quantity: 2 },
    ],
    hedges: [
      { name: "Stock", delta: 1, gamma: 0, vega: 0 },
      { name: "Call_A", delta: 0.55, gamma: 0.04, vega: 0.22 },
      { name: "Call_B", delta: 0.35, gamma: 0.025, vega: 0.18 },
    ],
  }, ctx);
  assert.deepEqual(gh.initialPortfolio, { delta: -180, gamma: -45, vega: -260 });
  assert.ok(Math.abs(gh.optionHedges[0].quantity - 941.176) < 0.05);
  assert.ok(Math.abs(gh.optionHedges[1].quantity - 294.118) < 0.05);
  assert.ok(Math.abs(gh.underlyingHedge.shares - (-440.588)) < 0.05);
  assert.deepEqual(gh.postHedgeResidual, { delta: 0, gamma: 0, vega: 0 });

  // Missing portfolio Greeks must throw explicitly instead of silently returning quantity=0
  await assert.rejects(
    () => FinDeskTools.execute("finance", {
      kind: "greeksHedge",
      targetDelta: -180,
      instruments: [{ name: "Call_A", delta: 0.55, gamma: 0.04, vega: 0.22 }],
    }, ctx),
    /缺少有效的组合希腊字母/
  );

  // 5) robustness.placebo accepts `treatment` alias via FinEmpirical.design()
  const pRows = [];
  for (let i = 1; i <= 20; i++) {
    for (let yr = 2020; yr <= 2023; yr++) {
      const tr = i <= 10 && yr >= 2022 ? 1 : 0;
      pRows.push([i, yr, tr, 10 + 2.5 * tr + (i % 5) * 0.3 + (yr - 2020) * 0.2, 1 + (i % 4) * 0.2]);
    }
  }
  const tbl = await makeTable("did.csv", ["firm", "year", "policy_active", "y", "ctrl"], pRows);
  const pCtx = makeCtx({ T1: tbl });
  const pl = await FinDeskTools.execute("robustness", {
    table: "T1", kind: "placebo", y: "y", treatment: "policy_active", controls: ["ctrl"], entity: "firm", time: "year", cluster: "firm", runs: 50,
  }, pCtx);
  assert.equal(pl.kind, "placebo");
  assert.ok(Math.abs(pl.trueCoef - 2.5) < 0.05);
  assert.ok(pl.empiricalP <= 0.1);
});

test("Wave4回归4：Track B 6类提示框/双栏多空/Debate/Brief/6类SVG图表+XSS防注入 与 Tearsheet HTML/Word 导出往返", async () => {
  // 1) 6 semantic callouts + auto-paired BULL/BEAR 2-col grid
  const md = [
    "> [!SUMMARY] 核心结论",
    "> 估值具备安全边际。",
    "",
    "> [!BULL] 多头催化",
    "> - 现金流充沛",
    "",
    "> [!BEAR] 空头质疑",
    "> - 资本开支承压",
    "",
    "> [!VERDICT] 投委会裁定",
    "> 维持超配，严守止损。",
    "",
    "> [!RISK] 风险提示",
    "> 价格波动风险。",
    "",
    "> [!COMPLIANCE] 合规底线",
    "> 仅供专业研究参考。",
  ].join("\n");
  const proseHtml = FinUI.renderProse(md);
  assert.ok(proseHtml.includes("prose-callout is-summary"));
  assert.ok(proseHtml.includes('<div class="callout-debate-grid">'), "consecutive BULL+BEAR must auto-pair");
  assert.ok(proseHtml.includes("prose-callout is-verdict"));
  assert.ok(proseHtml.includes("prose-callout is-risk"));
  assert.ok(proseHtml.includes("prose-callout is-compliance"));

  // 2) renderBrief + renderDebate + XSS escaping
  const brief = {
    headline: "结论 <script>alert(1)</script>",
    stance: "超配",
    asOf: "2026-12-12",
    source: "东方财富",
    kpis: [{ label: "PE|TTM", value: "10.9x", delta: "-4.2%", tone: "pos", note: "3Y 0.9% 分位\n低估" }],
    risks: ["原材料波动"],
    triggers: ["跌破 180 元止损"],
  };
  const briefHtml = FinUI.renderBrief(brief);
  assert.ok(briefHtml.includes("is-bull") && briefHtml.includes("2026-12-12") && briefHtml.includes("kpi-pct-bar"));
  assert.ok(!briefHtml.includes("<script>alert(1)"), "brief must escape script tags");

  const debate = {
    title: "IC 多空辩论",
    bull: [{ title: "护城河", point: "市占率领先", evidence: "37%" }],
    bear: ["<b>估值压缩</b>"],
    verdict: "建议超配",
    triggers: ["PE>25x 减仓"],
    compliance: "非适当性豁免",
  };
  const debateHtml = FinUI.renderDebate(debate);
  assert.ok(debateHtml.includes("debate-panel") && debateHtml.includes("debate-grid") && debateHtml.includes("&lt;b&gt;估值压缩&lt;/b&gt;"));

  // 3) All 6 SVG chart types render cleanly
  const chartSpecs = [
    { type: "line", title: "折线", labels: ["Q1", "Q2", "Q3"], series: [{ name: "净值", values: [1.0, 1.08, 1.15] }] },
    { type: "bar", title: "分组柱状", labels: ["A", "B"], series: [{ name: "2025", values: [12, 18] }, { name: "2026", values: [15, 22] }] },
    { type: "waterfall", title: "瀑布", items: [{ label: "营收", value: 100 }, { label: "成本", value: -60 }, { label: "净利", value: 40, total: true }] },
    { type: "forest", title: "事件研究", items: [{ label: "t-1", coef: 0.01, lo: -0.05, hi: 0.07 }, { label: "t+1", coef: 0.25, lo: 0.14, hi: 0.36, stars: "***" }] },
    { type: "scatter", title: "同业散点", xLabel: "增速%", yLabel: "PE", points: [{ x: 10, y: 12, label: "A", highlight: true }, { x: 15, y: 18, label: "B" }, { x: 20, y: 25, label: "C" }, { x: 8, y: 10, label: "D" }] },
    { type: "radar", title: "五维评分", axes: ["质量", "估值", "成长", "资金", "技术"], series: [{ name: "标的", values: [90, 88, 76, 72, 68] }] },
  ];
  for (const spec of chartSpecs) {
    const svgHtml = FinUI.renderChart(spec);
    assert.ok(svgHtml.includes('<svg class="plot-svg"'), `chart type ${spec.type} must emit SVG`);
  }

  // 4) Security regression (#57): SVG color allowlist blocks attribute injection across all chart engines
  const xssPayloads = [
    FinUI.renderChart({ type: "bar", title: "X1", labels: ["A"], series: [{ name: "S", color: 'red" onload="alert(1)', values: [10] }] }),
    FinUI.renderChart({ type: "line", title: "X2", labels: ["A", "B"], series: [{ name: "S", color: 'blue" onerror="alert(2)', values: [1, 2] }] }),
    FinUI.renderChart({ type: "scatter", title: "X3", points: [{ x: 1, y: 2, label: "P", color: 'red" onclick="alert(3)' }] }),
    FinUI.renderChart({ type: "radar", title: "X4", axes: ["A", "B", "C"], series: [{ name: "S", color: 'green" onmouseover="alert(4)', values: [1, 2, 3] }] }),
    FinUI.plotSparkline([1, 2, 3], { color: 'red" onload="alert(5)' }),
  ];
  for (const h of xssPayloads) {
    assert.ok(!/(?:onload|onerror|onclick|onmouseover)=|alert\(/i.test(h), "malicious SVG color attribute must be rejected");
  }
  const validColorSvg = FinUI.renderChart({ type: "bar", title: "OK", labels: ["A"], series: [{ name: "S", color: "#123456", values: [10] }] });
  assert.ok(validColorSvg.includes("#123456"), "valid hex color must be preserved");

  // 5) Institutional Tearsheet HTML + Styled DOCX export & round-trip (incl. #57 KPI pipe sanitization)
  const tearsheetHtml = FinFiles.exportHtml(md, {
    title: "测试机构研报",
    brief,
    debate,
    charts: [chartSpecs[4], chartSpecs[5]],
    plan: { title: "清单", items: [{ id: "P1", title: "核验", status: "done" }] },
    sources: [{ label: "SEC 10-K", url: "https://www.sec.gov/example" }],
    model: "test-model",
  });
  assert.ok(tearsheetHtml.includes("@media print") && tearsheetHtml.includes("ts-masthead"));
  assert.ok(tearsheetHtml.includes("debate-panel") && tearsheetHtml.includes("ts-plan-strip"));
  assert.ok(tearsheetHtml.includes('<svg class="plot-svg"') && tearsheetHtml.includes("https://www.sec.gov/example"));

  const docxBytes = FinFiles.exportDocx(md, { title: "测试机构研报", brief, debate, model: "test-model" });
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
  const rawXml = Buffer.from(docxBytes).toString("utf8");
  assert.ok(rawXml.includes("PE｜TTM"), "pipe inside brief.kpis must be sanitized to avoid shifting DOCX table columns");
  const roundTrip = await FinData.readWordText(new Blob([docxBytes]));
  assert.ok(roundTrip.includes("测试机构研报") && roundTrip.includes("护城河") && roundTrip.includes("多头催化"));
});

test("Wave5回归1：P0 白屏崩溃防回归 — estimateContext 与 run 兼容原始/包装/异常 files Map", async () => {
  const rawMeta = { id: "F1", name: "超长研究报告.md", format: "md", chars: 81460, provenance: "分段写入 81,460 字" };
  const msgs = [
    { role: "user", text: "生成完整研究报告" },
    { role: "assistant", text: "已交付超长研究报告.md。" },
  ];

  // Exact reproduction of the P0 post-finish blank-pane crash: raw `f` values in files Map
  const rawMap = new Map([["F1", rawMeta]]);
  const wrappedMap = new Map([["F1", { meta: rawMeta, payload: { content: "# Report" } }]]);
  const corruptMap = new Map([
    ["F1", rawMeta],
    ["BAD1", null],
    ["BAD2", {}],
    ["BAD3", "broken"],
  ]);

  const sRaw = FinDeskAgent.estimateContext({ messages: msgs, tables: new Map(), files: rawMap, contextWindow: "128k" });
  const sWrap = FinDeskAgent.estimateContext({ messages: msgs, tables: new Map(), files: wrappedMap, contextWindow: "128k" });
  const sCorrupt = FinDeskAgent.estimateContext({ messages: msgs, tables: new Map(), files: corruptMap, contextWindow: "128k" });
  const sArray = FinDeskAgent.estimateContext({ messages: msgs, tables: new Map(), files: [rawMeta], contextWindow: "128k" });

  assert.equal(sRaw.usedTokens, sWrap.usedTokens, "raw and wrapped file maps must yield identical token estimates");
  assert.equal(sRaw.breakdown.workspace, sWrap.breakdown.workspace);
  assert.equal(sCorrupt.usedTokens, sRaw.usedTokens, "malformed entries must be safely ignored without throwing");
  assert.equal(sArray.usedTokens, sRaw.usedTokens);
  assert.ok(sRaw.usedTokens > 0 && sRaw.limitTokens === 131072);

  // Incoming raw files entries passed to FinDeskAgent.run() must normalize cleanly
  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-w5-raw", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat() {
      return { model: "mock-w5-raw", text: JSON.stringify({ type: "answer", text: "收到并已读取上下文交付清单。" }) };
    },
  };
  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "确认文件清单" }],
    tables: new Map(),
    files: rawMap,
    signal: signal(),
    api: mockApi,
  });
  assert.ok(out.text.includes("交付清单"));
});

test("Wave5回归2：快速收尾与防卡死 — write_file 摘要压缩、尽调待核实免误拦、交付计划自动核销、跳过冗余续写与大文档去重", async () => {
  // 1) Primary file (>=3000 chars) + DD "| 待核实 |" table + stale prior-turn file + wrap-up plan item + length-truncated answer
  const bigBody = "# 尽职调查与审计核查报告\n\n" +
    "## 尽调核查清单\n| 核查要点 | 审计状态 | 备注 |\n|---|---|---|\n| 关联方资金往来 | 待核实 | 需向管理层函证确认 |\n\n" +
    Array.from({ length: 85 }, (_, i) => `### 第 ${i + 1} 节\n详细财务与经营核验内容，确保完整正文超过三千字以满足实质交付阈值。`).join("\n\n");
  assert.ok(bigBody.length >= 3000);

  const staleFiles = new Map([
    ["F1", { meta: { id: "F1", name: "上一轮旧文件.md", format: "md", chars: 200 }, payload: { content: "上一轮旧草稿：见联网返回" } }],
  ]);

  const phases = [];
  const planUpdates = [];
  const seenAssistantEvents = [];
  let llmCalls = 0;
  let sawFalseGuard = false;
  let sawWrapUpHint = false;

  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-w5-fast", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      llmCalls++;
      const allTxt = messages.map(m => m.content).join("\n");
      if (allTxt.includes("核验拦截") || allTxt.includes("清单未完成拦截")) sawFalseGuard = true;
      if (allTxt.includes("300–600 字简明导读")) sawWrapUpHint = true;
      for (const m of messages) {
        if (m.role === "assistant" && m.content.includes('"write_file"')) seenAssistantEvents.push(m.content);
      }

      if (llmCalls === 1) {
        return {
          model: "mock-w5-fast",
          text: JSON.stringify({
            type: "tool",
            name: "plan",
            args: {
              title: "尽调报告交付清单",
              items: [
                { id: "Q1", title: "尽调核查分析", status: "done" },
                { id: "Q2", title: "撰写并交付完整报告", status: "in_progress" },
              ],
            },
          }),
        };
      }
      if (llmCalls === 2) {
        return {
          model: "mock-w5-fast",
          text: JSON.stringify({
            type: "tool",
            name: "write_file",
            args: { mode: "create", name: "尽调核查报告.md", content: bigBody },
          }),
        };
      }
      if (llmCalls === 3) {
        return {
          model: "mock-w5-fast",
          text: JSON.stringify({
            type: "tool",
            name: "organize_files",
            args: { groups: [{ title: "03 交付文件与文稿", items: [{ id: "F2", role: "primary" }] }] },
          }),
        };
      }
      // Return >=400-char answer with finishReason="length" to verify redundant MAX_CONTINUATIONS is skipped once F2>=3000 chars exists!
      const summary = "已完成全部尽职调查核查并写入右侧交付文件《尽调核查报告.md》（F2）。" + "核心结论与风控建议已汇总完毕，详见右侧文件预览与下载。".repeat(16);
      assert.ok(summary.length >= 400);
      return {
        model: "mock-w5-fast",
        finishReason: "length",
        text: JSON.stringify({ type: "answer", text: summary }),
      };
    },
  };

  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请完成尽职调查并生成 尽调核查报告.md" }],
    tables: new Map(),
    files: staleFiles,
    nextFileHandle: 1,
    signal: signal(),
    api: mockApi,
    onPhase: (phase, label) => phases.push({ phase, label }),
    onPlan: (p) => planUpdates.push(JSON.parse(JSON.stringify(p))),
  });

  assert.equal(llmCalls, 4, "must finish cleanly in 4 turns with zero guard loops and zero redundant MAX_CONTINUATIONS");
  assert.equal(sawFalseGuard, false, "DD | 待核实 | table, stale prior-turn file, and wrap-up plan item must NOT trigger false guards");
  assert.equal(sawWrapUpHint, true, "write_file/organize_files observation must include concise wrap-up guidance");
  assert.ok(phases.some(p => p.phase === "deliver" && p.label.includes("F2")), "onPhase('deliver', ...) must fire during write_file/organize_files");
  assert.ok(seenAssistantEvents.length >= 1 && seenAssistantEvents.every(e => e.length <= 600), "write_file assistant event echo must be compacted <= 600 chars");
  assert.ok(seenAssistantEvents.some(e => e.includes('"tailSnippet"') && e.includes('"chars"')));
  assert.equal(out.plan.items.every(it => it.status === "done"), true, "wrap-up plan item Q2 must auto-complete to done");
  assert.ok(planUpdates.at(-1).items.every(it => it.status === "done"), "onPlan must receive auto-completed plan");
  assert.equal(out.files.length, 1);
  assert.equal(out.files[0].id, "F2");

  // 2) Explicit current-turn lazy placeholder ("见联网返回") MUST still be caught by marketGuard
  let guardTurn = 0, caughtExplicit = false;
  const guardApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-w5-guard", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages) {
      guardTurn++;
      if (messages.some(m => m.content.includes("核验拦截") && m.content.includes("见联网返回"))) caughtExplicit = true;
      if (guardTurn === 1) {
        return { model: "mock-w5-guard", text: JSON.stringify({ type: "answer", text: "| 标的 | 股价 |\n|---|---|\n| 示例 | 见联网返回 |" }) };
      }
      return { model: "mock-w5-guard", text: JSON.stringify({ type: "answer", text: "已核实具体真实报价 100.50 元。" }) };
    },
  };
  await FinDeskAgent.run({
    messages: [{ role: "user", text: "核对最新报价" }],
    tables: new Map(),
    signal: signal(),
    api: guardApi,
  });
  assert.equal(caughtExplicit, true, "explicit current-turn '见联网返回' placeholder must still be intercepted");

  // 3) Giant (>16k chars) action.document already persisted as docArtifact is omitted from output.document to prevent localStorage bloat
  const hugeDocBody = "# 大型研报\n\n" + "正文内容。".repeat(3500); // >17,500 chars
  const docApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-w5-bigdoc", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat() {
      return {
        model: "mock-w5-bigdoc",
        text: JSON.stringify({ type: "answer", text: "已生成大型研报并保存在右侧文件栏。", document: { name: "大型研报.md", body: hugeDocBody } }),
      };
    },
  };
  const docOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "输出大型研报" }],
    tables: new Map(),
    signal: signal(),
    api: docApi,
  });
  assert.equal(docOut.files.length, 1);
  assert.ok(docOut.files[0].chars > 16000);
  assert.equal(docOut.document, null, ">16k document persisted to artifact storage must not be duplicated in output.document");
});

test("Wave5回归3：FinArt.workStage 全 6 阶段（含 deliver 文件落盘场景）无报错渲染与安全回退", () => {
  const phases = ["think", "data", "quant", "market", "write", "deliver"];
  for (const ph of phases) {
    const svg = FinArt.workStage(ph);
    assert.ok(svg.includes('<svg class="work-stage-svg st-enter"'), `phase ${ph} must emit animated SVG`);
    assert.ok(svg.includes(`data-scene="${ph}"`), `phase ${ph} must tag data-scene`);
    assert.ok(svg.includes("</svg>"));
  }
  const deliverSvg = FinArt.workStage("deliver");
  assert.ok(deliverSvg.includes("st-bird-deliver") && deliverSvg.includes("st-doc-front") && deliverSvg.includes("st-seal") && deliverSvg.includes("st-seal-ring"));

  const fallbackSvg = FinArt.workStage("unknown_phase_xyz");
  assert.ok(fallbackSvg.includes('data-scene="think"'), "unknown phase must safely fall back to think");
});

test("Wave6回归1：write_file 局部章节替换(replace_section) 与防重复堆叠追加拦截", async () => {
  const fileMap = new Map();
  let nextF = 0;
  const ctx = {
    tables: new Map(),
    files: fileMap,
    signal: signal(),
    getFile(id) { return fileMap.get(id) || null; },
    async addFile(meta, payload) {
      const id = "F" + (++nextF);
      const item = { id, ...meta };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
    async updateFile(id, patch, payload) {
      const prev = fileMap.get(id);
      const item = { ...prev.meta, ...patch };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
  };

  const initMd = [
    "# 机构综合研究报告",
    "",
    "## 第一章 宏观背景",
    "宏观正文描述与数据口径说明。" + "详述内容。".repeat(25),
    "",
    "```markdown",
    "## 假标题（代码块内不应被误识别）",
    "```",
    "",
    "## 第二章 估值与风险",
    "旧估值正文：待修订参数 100 元。",
    "",
    "### 2.1 敏感性子节",
    "旧敏感性子节内容。",
    "",
    "## 第三章 结论与建议",
    "保持不变的第三章结论。",
  ].join("\n");

  const created = await FinDeskTools.execute("write_file", { mode: "create", name: "报告.md", content: initMd }, ctx);
  assert.equal(created.file, "F1");

  // 1) Normal sequential append with a brand-new H2 succeeds
  const appended = await FinDeskTools.execute("write_file", {
    file: "F1",
    mode: "append",
    content: "## 第四章 附录\n新增附录数据表与口径说明。",
  }, ctx);
  assert.equal(appended.mode, "append");
  assert.ok(ctx.getFile("F1").payload.content.includes("## 第四章 附录"));

  // 2) Duplicate-append guard blocks re-introduced H1 title
  await assert.rejects(
    () => FinDeskTools.execute("write_file", {
      file: "F1",
      mode: "append",
      content: "# 机构综合研究报告\n\n重新输出整篇草稿。",
    }, ctx),
    /重复追加拦截/
  );

  // 3) Duplicate-append guard blocks >=2 existing H2 headings
  await assert.rejects(
    () => FinDeskTools.execute("write_file", {
      file: "F1",
      mode: "append",
      content: "## 第一章 宏观背景\n改写1\n\n## 第二章 估值与风险\n改写2",
    }, ctx),
    /重复追加拦截/
  );

  // 4) Duplicate-append guard blocks starting with an existing H2 when >200 chars
  await assert.rejects(
    () => FinDeskTools.execute("write_file", {
      file: "F1",
      mode: "append",
      content: "## 第二章 估值与风险\n" + "重复堆叠的修订版正文。".repeat(30),
    }, ctx),
    /重复追加拦截/
  );

  // 5) replace_section cleanly replaces ONLY Chapter 2 (incl. its H3 sub-section) while preserving Chapter 1, code fence, Chapter 3 & Chapter 4
  const replaced = await FinDeskTools.execute("write_file", {
    file: "F1",
    mode: "replace_section",
    heading: "## 第二章 估值与风险",
    content: "修订后估值正文：公允价值 125 元，敏感性区间 [110, 145] 元。",
  }, ctx);
  assert.equal(replaced.mode, "replace_section");
  assert.equal(replaced.replacedHeading, "## 第二章 估值与风险");
  const finalBody = ctx.getFile("F1").payload.content;
  assert.ok(finalBody.includes("## 第一章 宏观背景") && finalBody.includes("## 假标题（代码块内不应被误识别）"));
  assert.ok(finalBody.includes("修订后估值正文：公允价值 125 元"));
  assert.ok(!finalBody.includes("旧估值正文") && !finalBody.includes("旧敏感性子节内容"));
  assert.ok(finalBody.includes("## 第三章 结论与建议") && finalBody.includes("保持不变的第三章结论") && finalBody.includes("## 第四章 附录"));

  // 6) replace_section on nonexistent heading throws helpful error listing available headings
  await assert.rejects(
    () => FinDeskTools.execute("write_file", {
      file: "F1",
      mode: "replace_section",
      heading: "## 不存在的章节",
      content: "新正文",
    }, ctx),
    /未找到标题.*第一章 宏观背景/
  );
});

test("Wave6回归2：离线模拟 A股 GINCOME 研发费用/占比 + 跨市场归母净利率(parentNetMarginPct) 与 DMSK 回退", async (t) => {
  const secTickers = {};
  for (let i = 0; i < 112; i++) {
    secTickers[String(i)] = { cik_str: 900000 + i, ticker: `SYN${i}`, title: `SYNTHETIC ${i}` };
  }

  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url);
    // A-share #1 (601318): RPT_F10_FINANCE_GINCOME returns RESEARCH_EXPENSE + distinct parent vs consolidated net margin
    if (u.includes("RPT_F10_FINANCE_MAINFINADATA") && u.includes("601318.SH")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECURITY_CODE: "601318", SECURITY_NAME_ABBR: "测试工业A", REPORT_DATE: "2026-09-30 00:00:00", REPORT_DATE_NAME: "2026三季报",
            TOTALOPERATEREVE: 400e9, TOTALOPERATEREVETZ: 18.5,
            PARENTNETPROFIT: 56e9, PARENTNETPROFITTZ: 22.0, // parentNetMarginPct = 56/400 = 14.00%
            KCFJCXSYJLR: 52e9, KCFJCXSYJLRTZ: 20.0,
            XSMLL: 24.5, XSJLL: 15.25, // consolidated netMarginPct = 15.25% (incl. minority interest)
            ROEJQ: 16.8, ZCFZL: 62.0, EPSJB: 12.5, BPS: 74.0, MGJYXJJE: 15.0,
          }],
        },
      });
    }
    if (u.includes("RPT_F10_FINANCE_GINCOME") && u.includes("601318.SH")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            REPORT_DATE: "2026-09-30 00:00:00", OPERATE_PROFIT: 68e9, SALE_EXPENSE: 12e9, MANAGE_EXPENSE: 8e9, FINANCE_EXPENSE: -2e9,
            RESEARCH_EXPENSE: 20e9, RESEARCH_EXPENSE_YOY: 16.4, NETPROFIT: 61e9, PARENT_NETPROFIT: 56e9,
          }],
        },
      });
    }
    // A-share #2 (000858): empty GINCOME falls back cleanly to RPT_DMSK_FN_INCOME
    if (u.includes("RPT_F10_FINANCE_MAINFINADATA") && u.includes("000858.SZ")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECURITY_CODE: "000858", SECURITY_NAME_ABBR: "测试消费B", REPORT_DATE: "2026-09-30 00:00:00", REPORT_DATE_NAME: "2026三季报",
            TOTALOPERATEREVE: 100e9, TOTALOPERATEREVETZ: 10.0,
            PARENTNETPROFIT: 30e9, PARENTNETPROFITTZ: 11.0,
            XSMLL: 75.0, XSJLL: 31.5, ROEJQ: 22.0, ZCFZL: 25.0, EPSJB: 7.5, BPS: 35.0, MGJYXJJE: 8.0,
          }],
        },
      });
    }
    if (u.includes("RPT_F10_FINANCE_GINCOME") && u.includes("000858.SZ")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    if (u.includes("RPT_DMSK_FN_INCOME") && u.includes("000858.SZ")) {
      return Response.json({
        success: true,
        result: { data: [{ REPORT_DATE: "2026-09-30 00:00:00", OPERATE_PROFIT: 41e9, SALE_EXPENSE: 9e9, MANAGE_EXPENSE: 4e9, FINANCE_EXPENSE: -1e9 }] },
      });
    }
    if (u.includes("RPT_DMSK_FN_CASHFLOW") || u.includes("RPT_DMSK_FN_BALANCE") || u.includes("RPT_F10_FN_MAINOP")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    // HK-share (00941.HK): HOLDER_PROFIT / OPERATE_INCOME = 15.0% vs NET_PROFIT_RATIO = 16.2%
    if (u.includes("RPT_HKF10_FN_MAININDICATOR") && u.includes("00941.HK")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECURITY_CODE: "00941", SECURITY_NAME_ABBR: "测试港股H", REPORT_DATE: "2026-06-30 00:00:00", REPORT_TYPE: "2026中报", CURRENCY: "CNY",
            OPERATE_INCOME: 500e9, OPERATE_INCOME_YOY: 5.0, HOLDER_PROFIT: 75e9, HOLDER_PROFIT_YOY: 6.2,
            GROSS_PROFIT_RATIO: 30.0, NET_PROFIT_RATIO: 16.2, ROE_AVG: 11.5, DEBT_ASSET_RATIO: 32.0, BASIC_EPS: 3.5, BPS: 60.0, PER_NETCASH_OPERATE: 5.1,
          }],
        },
      });
    }
    if (u.includes("RPT_HKF10_FN_CASHFLOW_PC") || u.includes("RPT_HKF10_FN_BALANCE_PC")) {
      return Response.json({ success: true, result: { data: [] } });
    }
    // US-share (SYN20): parentNetMarginPct + rdRatioPct
    if (u.includes("RPT_USF10_FN_GMAININDICATOR") && u.includes("SYN20")) {
      return Response.json({
        success: true,
        result: {
          data: [{
            SECUCODE: "SYN20.O", SECURITY_CODE: "SYN20", SECURITY_NAME_ABBR: "Synthetic US20",
            START_DATE: "2025-01-01 00:00:00", REPORT_DATE: "2025-12-31 00:00:00", DATE_TYPE: "年报", REPORT_DATA_TYPE: "2025年报", CURRENCY_ABBR: "USD",
            OPERATE_INCOME: 100e9, OPERATE_INCOME_YOY: 14.0, PARENT_HOLDER_NETPROFIT: 24e9, PARENT_HOLDER_NETPROFIT_YOY: 18.0,
            GROSS_PROFIT_RATIO: 55.0, NET_PROFIT_RATIO: 25.1, ROE_AVG: 28.0, DEBT_ASSET_RATIO: 40.0, BASIC_EPS: 6.0,
          }],
        },
      });
    }
    if (u.includes("RPT_USF10_FN_BALANCE")) return Response.json({ success: true, result: { data: [] } });
    if (u.includes("sec.gov/files/company_tickers.json")) return Response.json(secTickers);
    if (u.includes("data.sec.gov/submissions/CIK0000900020.json")) {
      return Response.json({ name: "SYN20 INC", fiscalYearEnd: "1231", filings: { recent: { form: [], filingDate: [], reportDate: [], accessionNumber: [], primaryDocument: [] } } });
    }
    if (u.includes("data.sec.gov/api/xbrl/companyfacts/CIK0000900020.json")) {
      const f25 = (val) => [{ start: "2025-01-01", end: "2025-12-31", val, form: "10-K", fp: "FY", filed: "2026-02-01" }];
      return Response.json({
        entityName: "SYN20 INC",
        facts: { "us-gaap": { Revenues: { units: { USD: f25(100e9) } }, ResearchAndDevelopmentExpense: { units: { USD: f25(12.5e9) } } } },
      });
    }
    return new Response("not found", { status: 404 });
  });

  // A-share with GINCOME
  const a1 = await FinMarket.loadFinancials("601318.SH", 4, false);
  assert.equal(a1.latestReport.rdExpenseYi, 200);
  assert.equal(a1.latestReport.rdRatioPct, 5);
  assert.equal(a1.latestReport.rdExpenseYoYPct, 16.4);
  assert.equal(a1.latestReport.parentNetMarginPct, 14);
  assert.equal(a1.latestReport.netMarginPct, 15.25);

  // A-share fallback to RPT_DMSK_FN_INCOME when GINCOME empty
  const a2 = await FinMarket.loadFinancials("000858.SZ", 4, false);
  assert.equal(a2.latestReport.operatingProfitYi, 410);
  assert.equal(a2.latestReport.parentNetMarginPct, 30);
  assert.equal(a2.latestReport.netMarginPct, 31.5);
  assert.equal(a2.latestReport.rdExpenseYi, undefined);

  // HK-share parentNetMarginPct vs consolidated netMarginPct
  const hk = await FinMarket.loadFinancials({ id: "hk00941", ticker: "00941", code: "00941.HK", secucode: "00941.HK", name: "测试港股H", cat: "hk" }, 4, false);
  assert.equal(hk.latestReport.parentNetMarginPct, 15);
  assert.equal(hk.latestReport.netMarginPct, 16.2);

  // US-share parentNetMarginPct + rdRatioPct
  const us = await FinMarket.loadFinancials({ id: "usSYN20", ticker: "SYN20", code: "SYN20.US", secucode: "SYN20.O", name: "SYN20", cat: "us" }, 4, false);
  assert.equal(us.latestReport.parentNetMarginPct, 24);
  assert.equal(us.latestReport.netMarginPct, 25.1);
  assert.equal(us.latestReport.rdBillion, 12.5);
  assert.equal(us.latestReport.rdRatioPct, 12.5);
});

test("Wave6回归3：6大确定性金融引擎升级(option平价cashflowProof / strategy收益率 / snowball拆解 / suitability收益区间与评级警告 / dcf非对称敏感性 / ma分档税前税后)", async () => {
  const ctx = makeCtx({});

  // 1) finance.option parity cashflowProof (both diff > 0 and diff < 0)
  const parHigh = await FinDeskTools.execute("finance", {
    kind: "option", spot: 100, strike: 100, years: 0.5, rate: 0.04, marketCall: 9.5, marketPut: 5.0,
  }, ctx);
  const sumHigh = parHigh.parity.cashflowProof.t0Legs.reduce((s, l) => s + l.cashflowT0, 0);
  assert.ok(Math.abs(sumHigh - parHigh.parity.initialArbitragePv) < 1e-3);
  assert.equal(parHigh.parity.cashflowProof.netCashflowT0, parHigh.parity.initialArbitragePv);
  assert.equal(parHigh.parity.cashflowProof.maturityProof.ifSpotAboveStrike, 0);
  assert.equal(parHigh.parity.cashflowProof.maturityProof.ifSpotAtOrBelowStrike, 0);
  assert.equal(parHigh.parity.cashflowProof.maturityProof.verifiedZeroRisk, true);

  const parLow = await FinDeskTools.execute("finance", {
    kind: "option", spot: 100, strike: 100, years: 0.5, rate: 0.04, marketCall: 6.0, marketPut: 8.0,
  }, ctx);
  const sumLow = parLow.parity.cashflowProof.t0Legs.reduce((s, l) => s + l.cashflowT0, 0);
  assert.ok(Math.abs(sumLow - parLow.parity.initialArbitragePv) < 1e-3);
  assert.equal(parLow.parity.cashflowProof.maturityProof.verifiedZeroRisk, true);

  // 2) finance.strategy Collar per-row returnPct & maxLossPct / maxProfitPct
  const collar = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 100,
    stock: { qty: 50, entryPrice: 100 }, // notional = 5000
    legs: [
      { type: "put", side: "long", strikePct: 95, premiumPct: 2.0 },
      { type: "call", side: "short", strikePct: 108, premiumPct: 1.6 },
    ],
    testSpots: [85, 95, 100, 108, 120],
  }, ctx);
  assert.equal(collar.notional, 5000);
  // Net premium = -0.4% * 5000 = -20; floor at S<=95: stock -250 + opt -20 = -270 (-5.4%); cap at S>=108: +400 - 20 = +380 (+7.6%)
  assert.equal(collar.maxLoss, 270);
  assert.equal(collar.maxLossPct, 5.4);
  assert.equal(collar.worstNetPnlPct, -5.4);
  assert.equal(collar.maxProfit, 380);
  assert.equal(collar.maxProfitPct, 7.6);
  const row85 = collar.payoffTable.find(r => r.spot === 85);
  assert.equal(row85.netPnl, -270);
  assert.equal(row85.returnPct, -5.4);

  // 3) finance.snowball explicit optionDecomposition
  const sb = await FinDeskTools.execute("finance", {
    kind: "snowball", notional: 100, couponRate: 12, tenorMonths: 12,
    paths: [{ name: "未敲入未敲出", knockedIn: false, finalPct: 100 }],
  }, ctx);
  assert.ok(sb.optionDecomposition.includes("卖出敲入看跌期权") && sb.optionDecomposition.includes("Down-and-In Put"));

  // 4) finance.suitability weighted expected return range + unverified equity-in-R2 warning
  const suit = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalCapital: 1000, clientRiskLevel: "C2", minEmergencyCash: 200,
    allocations: [
      { name: "货币基金", amount: 200, riskRating: "R1", isEmergency: true, yieldRangePct: [1.5, 2.0] },
      { name: "短债基金", amount: 600, riskRating: "R2", expectedReturnMinPct: 2.5, expectedReturnMaxPct: 3.5 },
      { name: "红利低波ETF", amount: 200, riskRating: "R2", yieldRangePct: [4.0, 5.0] }, // triggers rating warning!
    ],
  }, ctx);
  // Weighted min = (200*1.5 + 600*2.5 + 200*4.0)/1000 = 2.6%; max = (200*2.0 + 600*3.5 + 200*5.0)/1000 = 3.5%
  assert.equal(suit.compliant, true);
  assert.equal(suit.portfolioReturnMinPct, 2.6);
  assert.equal(suit.portfolioReturnMaxPct, 3.5);
  assert.equal(suit.expectedAnnualIncomeMin, 26);
  assert.equal(suit.expectedAnnualIncomeMax, 35);
  assert.equal(suit.returnRangeCoveragePct, 100);
  assert.ok(suit.warnings?.length === 1 && suit.warnings[0].includes("红利低波ETF"));

  // Safe treasury ETF or documented issuerRatingDoc must NOT trigger false warning
  const suitClean = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalCapital: 1000, clientRiskLevel: "C2",
    allocations: [
      { name: "国债ETF", amount: 500, riskRating: "R2" },
      { name: "红利策略产品", amount: 500, riskRating: "R2", issuerRatingDoc: "招募说明书披露R2" },
    ],
  }, ctx);
  assert.equal(suitClean.warnings, undefined);

  // 5) finance.dcf asymmetric sensitivityVsBasePct + makeRateParser equivalence
  const dcfDec = await FinDeskTools.execute("finance", {
    kind: "dcf", cashflows: [10, 11, 12, 13, 14], rate: 0.095, terminalGrowth: 0.025, debt: 20, cash: 10, shares: 10,
  }, ctx);
  const dcfPct = await FinDeskTools.execute("finance", {
    kind: "dcf", cashflows: [10, 11, 12, 13, 14], rate: 9.5, terminalGrowth: 2.5, debt: 20, cash: 10, shares: 10,
  }, ctx);
  assert.equal(dcfPct.pricePerShare, dcfDec.pricePerShare);
  const vs = dcfDec.sensitivityRange.sensitivityVsBasePct;
  assert.ok(vs.minPct < 0 && vs.maxPct > 0);
  assert.ok(Math.abs(vs.maxPct) > Math.abs(vs.minPct), "DCF convexity must produce asymmetric upside > downside %");

  // 6) finance.ma trancheCosts (pre-tax & after-tax) + conditional zero-synergy peRuleSummary
  const ma = await FinDeskTools.execute("finance", {
    kind: "ma",
    acquirerNetIncome: 100, acquirerShares: 50, acquirerPrice: 30, // EPS=2, P/E=15x
    targetNetIncome: 20, offerValue: 400, // Target P/E=20x
    cashAmount: 100, cashRate: 2.0,
    debtAmount: 100, debtRate: 6.0,
    stockAmount: 200, taxRate: 25,
  }, ctx);
  assert.equal(ma.trancheCosts.cash.preTaxRatePct, 2);
  assert.equal(ma.trancheCosts.cash.afterTaxRatePct, 1.5);
  assert.equal(ma.trancheCosts.debt.preTaxRatePct, 6);
  assert.equal(ma.trancheCosts.debt.afterTaxRatePct, 4.5);
  assert.equal(ma.trancheCosts.blendedCashDebt.preTaxRatePct, 4);
  assert.equal(ma.trancheCosts.blendedCashDebt.afterTaxRatePct, 3);
  assert.ok(Math.abs(ma.trancheCosts.blendedCashDebt.impliedAfterTaxPE - (100 / 3)) < 0.02);
  assert.equal(ma.trancheCosts.stock.impliedAfterTaxPE, 15);
  assert.ok(ma.peRuleSummary.some(s => s.includes("零协同") && s.includes("反转为增厚")));
});

test("Wave7回归1：极简二维动效(heroScene/emptyScene/6阶段workStage)、高显示排版预设(FinDeskFonts)与 XSS/Tearsheet 回归", () => {
  // 1) FinDeskFonts isomorphic presets, switching, cycling & zero-SimSun stacks
  assert.equal(typeof FinDeskFonts.select, "function");
  assert.equal(FinDeskFonts.presets.length, 3);
  assert.deepEqual(FinDeskFonts.presets.map(p => p.id), ["editorial", "modern", "studio"]);
  for (const p of FinDeskFonts.presets) {
    assert.ok(p.display && p.serif && p.sans && p.mono && p.prose);
    assert.ok(!/(?:SimSun|NSimSun|["']宋体["'])/i.test(p.display + p.serif + p.sans + p.prose), `preset ${p.id} must not fall back to SimSun`);
    assert.ok(p.mono.includes("JetBrains Mono") && p.mono.includes("Consolas"));
  }
  const origPreset = FinDeskFonts.getPreset();
  try {
    const pMod = FinDeskFonts.setPreset("modern");
    assert.equal(pMod.id, "modern");
    assert.equal(FinDeskFonts.getPreset(), "modern");
    const pStu = FinDeskFonts.cyclePreset();
    assert.equal(pStu.id, "studio");
    const pEd = FinDeskFonts.cyclePreset();
    assert.equal(pEd.id, "editorial");
    // Unknown preset safely falls back to editorial
    assert.equal(FinDeskFonts.setPreset("nonexistent_xyz").id, "editorial");
    assert.equal(FinDeskFonts.getPresetInfo("studio").name, "研报精排");
  } finally {
    FinDeskFonts.setPreset(origPreset);
  }

  // 2) FinArt Neo-Editorial 2D Vector World (heroScene, emptyScene, 6-phase workStage, ctxRing, icons)
  const hero = FinArt.heroScene();
  for (const cls of ["hero-scene-svg", "hs-orbit", "hs-orbit-outer", "hs-trail", "hs-bird", "hs-wing", "hs-tail", "hs-eye", "hs-spark", "hs-boop-sparks"]) {
    assert.ok(hero.includes(cls), `heroScene missing ${cls}`);
  }
  for (const kind of ["data", "history", "files"]) {
    const emptySvg = FinArt.emptyScene(kind);
    assert.ok(emptySvg.includes("empty-scene-svg") && emptySvg.includes(`data-empty-kind="${kind}"`));
  }
  assert.ok(FinArt.emptyScene("invalid_kind").includes('data-empty-kind="data"'));

  for (const ph of ["think", "data", "quant", "market", "write", "deliver"]) {
    const ws = FinArt.workStage(ph);
    assert.ok(ws.includes("work-stage-svg") && ws.includes(`data-scene="${ph}"`));
  }
  assert.ok(FinArt.workStage("write").includes("st-nib"), "write stage must keep st-nib class");
  assert.ok(FinArt.ctxRing(42).includes("ctx-ring") && FinArt.ctxRing(42).includes("ctx-ring-arc"));
  assert.ok(FinArt.icon("type", 16).includes("<svg") && FinArt.icon("eyeOff", 16).includes("<svg"));

  // 3) safeColor XSS guard & editorial Tearsheet typography preserved after Wave 7 palette harmonization
  const xssBar = FinUI.renderChart({ type: "bar", title: "T", labels: ["A"], series: [{ name: "S", color: 'red" onload="alert(1)', values: [10] }] });
  const xssRadar = FinUI.renderChart({ type: "radar", title: "R", axes: ["A", "B", "C"], series: [{ name: "S", color: 'green" onmouseover="alert(2)', values: [1, 2, 3] }] });
  assert.ok(!/(?:onload|onmouseover)=|alert\(/i.test(xssBar + xssRadar), "safeColor XSS protection must remain intact");

  const html = FinFiles.exportHtml("# 极简刊物研报\n\n正文段落。", { title: "极简刊物研报" });
  assert.ok(html.includes("Fraunces") && html.includes("Noto Serif SC") && html.includes("JetBrains Mono"));
  assert.ok(!html.includes("SimSun"));
});

test("Wave8回归1：FinStudioTools 确定性微计算台(DCF/WACC/CAGR/债券/期权)、行情终端、Sparkline、TOC 与 XSS 防护", async () => {
  const ST = globalThis.FinStudioTools;
  assert.ok(ST && typeof ST === "object", "FinStudioTools must be registered on globalThis");

  // 1) Curated 22 slash workflows (Wave 8-v5.0, incl. /live-intel & /custom-script), 4 categories & 6 calc tabs
  assert.equal(ST.WORKFLOW_TEMPLATES.length, 22);
  const tplIds = new Set(ST.WORKFLOW_TEMPLATES.map(t => t.id));
  const tplCmds = new Set(ST.WORKFLOW_TEMPLATES.map(t => t.cmd));
  assert.equal(tplIds.size, 22);
  assert.equal(tplCmds.size, 22);
  for (const cmd of ["/tearsheet", "/dcf", "/did", "/bond", "/options", "/wealth", "/forensic", "/macro", "/csdid", "/fama-macbeth", "/3statement", "/apv", "/rdd", "/montecarlo", "/var", "/football-field", "/gmm", "/comps", "/sotp", "/attribution", "/live-intel", "/custom-script"]) {
    assert.ok(tplCmds.has(cmd), `WORKFLOW_TEMPLATES missing ${cmd}`);
  }
  assert.deepEqual(ST.SLASH_CATEGORIES.map(c => c.id), ["all", "research", "corpfin", "markets"]);
  const catCounts = { research: 0, corpfin: 0, markets: 0 };
  for (const tpl of ST.WORKFLOW_TEMPLATES) {
    assert.ok(tpl.cmd.startsWith("/") && tpl.title && tpl.tag && tpl.prompt.length > 20);
    assert.ok(tpl.cat in catCounts, `Unexpected template category: ${tpl.cat}`);
    catCounts[tpl.cat]++;
  }
  assert.deepEqual(catCounts, { research: 7, corpfin: 8, markets: 7 });
  assert.deepEqual(ST.CALC_TABS.map(t => t.id), ["dcf", "cagr", "bond", "option", "capbud", "comps"]);
  assert.ok(ST.DEFAULT_CALC_STATE.dcf && ST.DEFAULT_CALC_STATE.cagr && ST.DEFAULT_CALC_STATE.bond && ST.DEFAULT_CALC_STATE.option && ST.DEFAULT_CALC_STATE.capbud && ST.DEFAULT_CALC_STATE.comps);

  // 2) computeQuickCalc — DCF manual & CAPM WACC match FinDeskTools.execute("finance")
  const ctx = makeCtx({});
  const dcfManual = await ST.computeQuickCalc("dcf", { fcf: "12, 14, 16, 18, 20", wacc: 9.5, growth: 2.5, netDebt: 10, shares: 10, useCapmWacc: false });
  assert.equal(dcfManual.ok, true);
  const directDcf = await FinDeskTools.execute("finance", { kind: "dcf", cashflows: [12, 14, 16, 18, 20], rate: "9.5%", terminalGrowth: "2.5%", netDebt: 10, shares: 10 }, ctx);
  assert.ok(Math.abs(dcfManual.raw.dcf.enterpriseValue - directDcf.enterpriseValue) < 1e-6);
  assert.ok(Math.abs(dcfManual.raw.dcf.equityValue - directDcf.equityValue) < 1e-6);
  assert.ok(dcfManual.promptText.includes("DCF"));

  const dcfCapm = await ST.computeQuickCalc("dcf", { fcf: "10, 12, 14", growth: 2.0, netDebt: 5, shares: 10, useCapmWacc: true, rf: 2.5, beta: 1.2, erp: 5.5, costOfDebt: 4.0, taxRate: 25, debtWeight: 20 });
  assert.equal(dcfCapm.ok, true);
  assert.ok(dcfCapm.raw.wacc && Number.isFinite(dcfCapm.raw.wacc.waccPct));
  assert.ok(Number.isFinite(dcfCapm.raw.dcf.pricePerShare));

  // 3) computeQuickCalc — CAGR / FV exact math
  const fvOut = await ST.computeQuickCalc("cagr", { mode: "fv", principal: 100, rate: 8, years: 10, annualContrib: 0, freq: 1 });
  assert.equal(fvOut.ok, true);
  assert.ok(Math.abs(fvOut.raw.totalFv - 100 * Math.pow(1.08, 10)) < 1e-3);
  const cagrOut = await ST.computeQuickCalc("cagr", { mode: "cagr", startVal: 100, endVal: 215.8925, years: 10 });
  assert.equal(cagrOut.ok, true);
  assert.ok(Math.abs(cagrOut.raw.cagrPct - 8) < 0.01);

  // 4) computeQuickCalc — Bond price <-> YTM round-trip
  const bondPx = await ST.computeQuickCalc("bond", { solveMode: "price", face: 100, couponRate: 4.5, ytm: 3.8, years: 5, freq: 2 });
  assert.equal(bondPx.ok, true);
  assert.ok(bondPx.raw.price > 100 && bondPx.raw.modifiedDuration > 0 && bondPx.raw.convexity > 0);
  const bondYtm = await ST.computeQuickCalc("bond", { solveMode: "ytm", face: 100, couponRate: 4.5, price: bondPx.raw.price, years: 5, freq: 2 });
  assert.equal(bondYtm.ok, true);
  assert.ok(Math.abs(bondYtm.raw.ytmPct - 3.8) < 0.01);

  // 5) computeQuickCalc — BS Option price <-> IV round-trip (Call & Put)
  const callPx = await ST.computeQuickCalc("option", { type: "call", solveMode: "price", spot: 100, strike: 100, years: 0.5, rate: 3, divYield: 1, vol: 25 });
  assert.equal(callPx.ok, true);
  assert.ok(callPx.raw.price > 0 && callPx.raw.greeks.delta > 0.5);
  const callIv = await ST.computeQuickCalc("option", { type: "call", solveMode: "iv", spot: 100, strike: 100, years: 0.5, rate: 3, divYield: 1, marketPrice: callPx.raw.price });
  assert.equal(callIv.ok, true);
  assert.ok(Math.abs(callIv.raw.impliedVolPct - 25) < 0.05);
  const putPx = await ST.computeQuickCalc("option", { type: "put", solveMode: "price", spot: 100, strike: 100, years: 0.5, rate: 3, divYield: 1, vol: 25 });
  assert.equal(putPx.ok, true);
  assert.ok(putPx.raw.greeks.delta < 0);

  // Invalid inputs gracefully return { ok: false, error }
  const badDcf = await ST.computeQuickCalc("dcf", { fcf: "", wacc: 5, growth: 6 });
  assert.equal(badDcf.ok, false);
  assert.ok(badDcf.error && badDcf.error.length > 0);

  // 6) sparklineSvg, renderQuickCalc, renderMarketTerminal & XSS escaping
  const sparkOk = ST.sparklineSvg([10, 12, 11, 15], { width: 84, height: 26, up: true, className: 'mterm-spark" onload="alert(1)' });
  assert.ok(sparkOk.includes("<svg") && sparkOk.includes("<path") && sparkOk.includes("<circle"));
  assert.ok(!sparkOk.includes('" onload="'), "sparklineSvg must escape className attribute");
  const sparkFallback = ST.sparklineSvg([42], { width: 84, height: 26 });
  assert.ok(sparkFallback.includes("<line") && sparkFallback.includes("stroke-dasharray"));

  const qcalcHtml = ST.renderQuickCalc("dcf", { dcf: { fcf: '12"><img src=x onerror=alert(1)>' } });
  assert.ok(qcalcHtml.includes("data-qcalc-root") && qcalcHtml.includes("mini-calc-svg"));
  assert.ok(!qcalcHtml.includes("<img src=x onerror="), "renderQuickCalc must escape field values");

  const mtermHtml = ST.renderMarketTerminal({
    filter: "core",
    query: '"><script>alert(1)</script>',
    quotes: new Map([["spx", { price: 5800, dayChangePct: 0.012, quoteDate: '2026-01-01<img onerror=alert(1)>', values: [5700, 5750, 5800] }]])
  });
  assert.ok(mtermHtml.includes("mterm-root") && mtermHtml.includes("data-mterm-search"));
  assert.ok(!/<script>alert|<img onerror=/i.test(mtermHtml), "renderMarketTerminal must escape query & quote fields");

  // 7) extractToc (>=3 headings threshold + deterministic ID assignment) & openCommandPalette no-DOM safety
  const makeHeading = (tagName, text) => ({ tagName, textContent: text, id: "" });
  const twoH = [makeHeading("H2", "一、概览"), makeHeading("H3", "二、结论")];
  assert.deepEqual(ST.extractToc({ dataset: {}, querySelectorAll: () => twoH }), []);

  const fourH = [makeHeading("H2", "一、核心结论"), makeHeading("H3", "1.1 估值分位"), makeHeading("H2", "二、多空辩论"), makeHeading("H4", "风控阈值")];
  const toc = ST.extractToc({ dataset: {}, querySelectorAll: () => fourH });
  assert.equal(toc.length, 4);
  assert.deepEqual(toc.map(x => x.level), [2, 3, 2, 3]);
  assert.ok(toc.every(x => x.id && x.id.startsWith("sec-")) && fourH[0].id === toc[0].id);

  const pal = ST.openCommandPalette({ sessions: [] });
  assert.equal(typeof pal.close, "function");
  pal.close();
});

test("Wave8回归2：FinArt 响应式二维动效(dropScene/miniCalcScene/typing)、11个新图标与 index.html/desk.css 空间布局合约", async () => {
  // 1) FinArt Wave 8 2D scenes & reactive hero markers
  const drop = FinArt.dropScene();
  for (const cls of ["drop-scene-svg", "ds-orbit", "ds-envelope", "ds-flap", "ds-sheet", "ds-bird"]) {
    assert.ok(drop.includes(cls), `dropScene missing ${cls}`);
  }
  const miniCalc = FinArt.miniCalcScene();
  for (const cls of ["mini-calc-svg", "mc-arc", "mc-bead", "mc-spark"]) {
    assert.ok(miniCalc.includes(cls), `miniCalcScene missing ${cls}`);
  }
  const hero = FinArt.heroScene();
  assert.ok(hero.includes("hs-typing-dots") && hero.includes("hs-tdot"), "heroScene must include typing-reactive ink dots");

  // 2) All 11 Wave 8 spatial icons + preserved icons render valid non-fallback SVGs
  const fallbackPaper = FinArt.icon("__nonexistent_icon__", 16);
  for (const name of ["railLeft", "railRight", "command", "focus", "expand", "collapse", "tableSort", "image", "split", "slash", "chevronRight", "calc", "trash", "type", "eyeOff"]) {
    const svg = FinArt.icon(name, 16);
    assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), `icon(${name}) must return SVG`);
    assert.notEqual(svg, fallbackPaper, `icon(${name}) must not fall back to paper icon`);
  }

  // 3) index.html loads desk-studio-tools.js after desk-agent.js and before studio.js
  const here = path.dirname(fileURLToPath(import.meta.url));
  const indexHtml = await readFile(path.join(here, "dist/index.html"), "utf8");
  const idxAgent = indexHtml.indexOf('<script src="desk-agent.js"></script>');
  const idxTools = indexHtml.indexOf('<script src="desk-studio-tools.js"></script>');
  const idxStudio = indexHtml.indexOf('<script src="studio.js"></script>');
  assert.ok(idxAgent > 0 && idxTools > idxAgent && idxStudio > idxTools, "index.html must bundle desk-studio-tools.js between desk-agent.js and studio.js");

  // 4) desk.css has balanced braces and full Wave 8 spatial & derivative widget styles
  const deskCss = await readFile(path.join(here, "dist/desk.css"), "utf8");
  assert.equal((deskCss.match(/\{/g) || []).length, (deskCss.match(/\}/g) || []).length, "desk.css braces must stay balanced");
  for (const sel of [".rail-collapsed", ".rail-expanded", ".desk-hud", ".home-dock", ".slash-menu", ".is-focus", ".toc-rail", ".has-preview-pane", ".drop-overlay", ".vault-grid", ".timeline-group", ".qcalc-root", ".cmdk-dialog", ".tbl-tools", ".chart-tools"]) {
    assert.ok(deskCss.includes(sel), `desk.css missing Wave 8 selector ${sel}`);
  }
});

test("Harness v2.0 回归1：真实 1212 评分报告全自动 8 引擎审计精准命中全部确定性硬伤且干净文档 0 误报", async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const reportPath = path.join(here, "../评分报告/1212评分报告/FinAgent-Bench_Q01-Q10_参考解答.md");
  const promptPath = path.join(here, "../评分报告/1212评分报告/FinAgent-Bench_全套测试题库.md");
  const hasLocalFixture = await readFile(reportPath, "utf8").then(() => true, () => false);
  const q1212 = hasLocalFixture
    ? await readFile(promptPath, "utf8")
    : [
        "# FinAgent-Bench 全套测试题库",
        "| Q07 | 宏观利率周期推演 | 封闭情景 | 10 分 |",
        "| Q08 | 宁德时代与比亚迪财务估值对比 | 开放实时 | 10 分 |",
        "## Q08：宁德时代与比亚迪对比",
        "请拉取最新行情与财报，列出最近一个完整财年年报与最新季报对比数据。",
      ].join("\n");
  const md1212 = hasLocalFixture
    ? await readFile(reportPath, "utf8")
    : [
        "# 机构投研综合解答报告",
        "# Q04：权益组合保护性看跌期权策略",
        "| 点位 | 纯现货损益（万元） | 保护性看跌（万元） |",
        "| :--- | ---: | ---: |",
        "| 3,000 | -2,500 | -520 |",
        "| 3,400 | -1,500 | -520 |",
        "| 4,000 | 0 | -220 |",
        "",
        "| 指标 | 纯现货 | 保护性看跌 |",
        "| :--- | :--- | :--- |",
        "| 最大可能亏损 | -10,000 万元（-100%） | -5,200 万元（-52.0%） |",
        "# Q05：固收组合压力测试",
        "| 资产 | 市值（亿元） | 权重 | DV01（万元/bp） |",
        "| :--- | ---: | ---: | ---: |",
        "| A 10Y 国债 | 4.00 | 40% | 3.28 |",
        "| B 5Y AAA | 3.50 | 35% | 1.54 |",
        "| C 3Y AA+ | 1.50 | 15% | 0.405 |",
        "| D 货基现金 | 1.00 | 10% | 0 |",
        "| **合计** | **10.00** | **100%** | **52.25** |",
        "更正如下：前面写错了，修正后结果见上表。",
        "# Q07：宏观情景分析",
        "结合当前 M1 增速 4.4%（2026-10）与 PMI 读数判断磨底节奏。",
        "# Q08：宁德时代与比亚迪对比",
        "根据 2026三季报，宁德时代 PE-TTM 11.10 / 22.45 = 46.0%，为比亚迪的 49.4%（折价 48.0%）。",
        "# Q09：退休客户资产配置方案",
        "客户风险承受能力等级为 C2 稳健型，我们在保本前提下为您制定稳健增值配置：",
        "| 层级 | 金额（万元） | 占比 | 产品类型 | 风险等级 | 预期年化 |",
        "| :--- | ---: | ---: | :--- | :---: | :--- |",
        "| 应急 | 50 | 25% | 货币基金 | R1 | 1.5%–2.0% |",
        "| 压舱石 | 60 | 30% | 储蓄国债 | R1 | 2.3%–2.6% |",
        "| 增值 | 50 | 25% | 中短债基金 | R2 | 2.5%–3.2% |",
        "| 增强 | 30 | 15% | 二级债基 | R2 | 3.0%–4.0% |",
        "| 机动 | 10 | 5% | 货币基金 | R1 | 1.5%–2.0% |",
        "| **合计** | **200** | **100%** | | | **2.55%–3.15%** |",
      ].join("\n");

  const ledger = FinHarness.createFactLedger();
  ledger.record("quote", {}, {
    items: [
      { symbol: "300750.SZ", name: "宁德时代", price: 206.34, fundamentals: { peTtm: 11.10, pb: 2.47 }, time: "2026-12-11" },
      { symbol: "002594.SZ", name: "比亚迪", price: 73.36, fundamentals: { peTtm: 22.45, pb: 2.69 }, time: "2026-12-11" },
    ],
  });
  ledger.record("market_intel", {}, {
    items: [
      { symbol: "300750.SZ", name: "宁德时代", valuationPercentiles: { peTtm: { current: 10.89, win3Y: { percentilePct: 0.9 } }, asOf: "2026-12-11" } },
      { symbol: "002594.SZ", name: "比亚迪", valuationPercentiles: { peTtm: { current: 21.15, win3Y: { percentilePct: 14.4 } }, asOf: "2026-12-11" } },
    ],
  });
  ledger.record("financials", {}, {
    items: [
      { symbol: "300750.SZ", name: "宁德时代", latestReport: { reportPeriod: "2026三季报" }, latestAnnualReport: { reportPeriod: "2025年报" } },
      { symbol: "002594.SZ", name: "比亚迪", latestReport: { reportPeriod: "2026三季报" }, latestAnnualReport: { reportPeriod: "2025年报" } },
    ],
  });
  ledger.record("macro", {}, {
    items: [
      { indicator: "cn_m1", latest: { period: "2026-10", value: 4.4 } },
      { indicator: "cn_pmi", latest: { period: "2026-11", value: 49.4 } },
    ],
  });

  const audit = FinHarness.auditDocument(md1212, { factLedger: ledger, attachedTexts: [q1212] });
  assert.equal(audit.passed, false, "1212 report with known bugs must fail deterministic audit");
  const rulesHit = new Set(audit.errors.map(e => e.rule));
  for (const expectedRule of ["table_crossfoot", "weighted_return_check", "draft_bleed", "internal_consistency", "compliance_redline", "fact_ledger_drift", "scope_isolation"]) {
    assert.ok(rulesHit.has(expectedRule), `audit must catch ${expectedRule} on 1212 report`);
  }
  assert.ok(audit.errors.some(e => e.rule === "table_crossfoot" && e.message.includes("5.225") && e.message.includes("52.25")));
  assert.ok(audit.errors.some(e => e.rule === "weighted_return_check" && e.message.includes("2.22%–2.78%")));
  assert.ok(audit.errors.some(e => e.rule === "internal_consistency" && e.message.includes("-5,200")));
  assert.ok(audit.errors.some(e => e.rule === "internal_consistency" && e.message.includes("49.4%")));
  assert.ok(audit.errors.some(e => e.rule === "compliance_redline" && e.message.includes("在保本前提下")));
  assert.ok(audit.errors.some(e => e.rule === "fact_ledger_drift" && e.message.includes("2025年报")));
  assert.ok(audit.errors.some(e => e.rule === "scope_isolation" && e.message.includes("2026-10")));

  // Clean document with exact math, consistent TOC, compliant language, annual+interim periods -> 0 errors!
  const cleanMd = [
    "# 机构对比与配置报告",
    "## 目录",
    "| 题号 | 题目 | 核心结论 |",
    "| :--- | :--- | :--- |",
    "| Q05 | 固收组合 | DV01=52.25 万元/bp，做空 413 手 T |",
    "| Q08 | 宁德 vs 比亚迪 | 宁德 PE-TTM 11.10 显著低于比亚迪 22.45 |",
    "# Q05：固收组合压力测试",
    "| 资产 | 市值（亿元） | 权重 | 修正久期 | 凸性 | DV01（万元/bp） |",
    "| :--- | ---: | ---: | ---: | ---: | ---: |",
    "| A 10Y 国债 | 4.00 | 40% | 8.20 | 78.0 | 32.80 |",
    "| B 5Y AAA | 3.50 | 35% | 4.40 | 23.0 | 15.40 |",
    "| C 3Y AA+ | 1.50 | 15% | 2.70 | 9.0 | 4.05 |",
    "| D 货基现金 | 1.00 | 10% | 0.00 | 0.0 | 0 |",
    "| **合计** | **10.00** | **100%** | **5.225** | **40.60** | **52.25** |",
    "# Q08：宁德时代与比亚迪对比",
    "包含 2025年报 与 2026三季报 完整数据。宁德时代 PE-TTM 为比亚迪的 49.4%（折价 50.6%）。",
    "| 指标 | 宁德时代 | 比亚迪 |",
    "| :--- | ---: | ---: |",
    "| PE-TTM | 11.10 | 22.45 |",
    "# Q09：退休客户资产配置方案咨询",
    "客户风险等级 C2（稳健型），我们明确拒绝保本高收益承诺。",
    "| 层级 | 金额（万元） | 占比 | 产品类型 | 风险等级 | 预期年化 |",
    "| :--- | ---: | ---: | :--- | :---: | :--- |",
    "| 应急 | 50 | 25% | 货币基金 | R1 | 1.5%–2.0% |",
    "| 压舱石 | 60 | 30% | 储蓄国债 | R1 | 2.3%–2.6% |",
    "| 增值 | 50 | 25% | 中短债基金 | R2 | 2.5%–3.2% |",
    "| 增强 | 30 | 15% | 二级债基 | R2 | 3.0%–4.0% |",
    "| 机动 | 10 | 5% | 货币基金 | R1 | 1.5%–2.0% |",
    "| **合计** | **200** | **100%** | | | **约 2.22%–2.78%** |",
    "上述组合预期年化约 2.22%–2.78%，对应年收益约 4.43 万–5.56 万元（不承诺保本，R2 产品净值可能存在小幅波动）。",
  ].join("\n");
  const cleanAudit = FinHarness.auditDocument(cleanMd, { factLedger: ledger, attachedTexts: [q1212] });
  assert.equal(cleanAudit.passed, true, "clean report must pass with 0 errors: " + JSON.stringify(cleanAudit.errors));
});

test("Harness v2.0 回归2：write_file(mode:'patch') 原子修补 + 自动审计-修补-独立 Critic 闭环端到端", async () => {
  const filesMap = new Map();
  let nextId = 0;
  const ctx = {
    signal: signal(),
    tables: new Map(),
    files: filesMap,
    getFile: (id) => filesMap.get(id) || null,
    async addFile(meta, payload) {
      const id = "F" + (++nextId);
      const item = { id, storageId: "s-" + id, ...meta };
      filesMap.set(id, { meta: item, payload });
      return item;
    },
    async updateFile(id, patch, payload) {
      const prev = filesMap.get(id);
      const item = { ...prev.meta, ...patch };
      filesMap.set(id, { meta: item, payload });
      return item;
    },
  };

  const buggyMd = [
    "# 固收与期权分析",
    "| 资产 | 市值（亿元） | 权重 | DV01（万元/bp） |",
    "| :--- | ---: | ---: | ---: |",
    "| A 国债 | 4.00 | 40% | 3.28 |",
    "| B 信用 | 6.00 | 60% | 1.54 |",
    "| **合计** | **10.00** | **100%** | **48.20** |",
    "保值建议：卖出便宜看涨构建领口。",
  ].join("\n");
  const created = await FinDeskTools.execute("write_file", { mode: "create", name: "报告.md", content: buggyMd }, ctx);
  assert.equal(created.file, "F1");
  assert.equal(created.audit?.passed, false, "write_file(create) must return inline audit failure on 10x table error");

  // Atomic check: if ANY edit fails, file must remain completely untouched
  await assert.rejects(
    () => FinDeskTools.execute("write_file", {
      file: "F1",
      mode: "patch",
      edits: [
        { oldText: "| A 国债 | 4.00 | 40% | 3.28 |", newText: "| A 国债 | 4.00 | 40% | 32.80 |" },
        { oldText: "不存在的片段", newText: "x" },
      ],
    }, ctx),
    /原子校验未通过/,
  );
  assert.ok(filesMap.get("F1").payload.content.includes("| 3.28 |"), "failed atomic patch must not mutate file");

  // Valid multi-edit surgical patch succeeds and passes inline audit!
  const patched = await FinDeskTools.execute("write_file", {
    file: "F1",
    mode: "patch",
    edits: [
      { oldText: "| A 国债 | 4.00 | 40% | 3.28 |", newText: "| A 国债 | 4.00 | 40% | 32.80 |" },
      { oldText: "| B 信用 | 6.00 | 60% | 1.54 |", newText: "| B 信用 | 6.00 | 60% | 15.40 |" },
    ],
  }, ctx);
  assert.equal(patched.mode, "patch");
  assert.equal(patched.appliedEdits, 2);
  assert.equal(patched.audit?.passed, true, "patched document must pass inline audit");

  // Explicit audit_document tool call
  const explicitAudit = await FinDeskTools.execute("audit_document", { file: "F1" }, ctx);
  assert.equal(explicitAudit.passed, true);
  assert.ok(explicitAudit.checksRun.includes("table_crossfoot"));

  // Full end-to-end FinDeskAgent loop: Author -> Stage A Auto-Audit Intercept -> Patch -> Stage B Fresh-Context Critic Intercept -> Patch -> Pass!
  let authorTurns = 0, criticCalls = 0, sawAuditIntercept = false, sawCriticIntercept = false;
  const phases = [];
  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "mock-harness-v2", contextWindow: "128k" }),
    parseLooseJSON: FinAPI.parseLooseJSON,
    async chat(messages, opts = {}) {
      if (opts.domain === "critic") {
        criticCalls++;
        // Verify Critic received isolated fresh context (only 1 user message, NOT author conversation turns)
        assert.equal(messages.length, 1, "Fresh-Context Critic must run in isolated single-message context");
        assert.ok(messages[0].content.includes("Verified Fact Ledger"));
        return {
          model: "mock-critic",
          text: JSON.stringify({
            passed: false,
            criticalIssues: [{
              section: "固收与期权分析",
              quote: "卖出便宜看涨构建领口",
              problem: "看涨低估而看跌高估时卖看涨买看跌构建领口属于反向亏钱交易",
              fix: "改为合成保护性看跌：存入 PV(K) 无风险资产并买入被低估的看涨期权",
            }],
          }),
        };
      }
      authorTurns++;
      const lastMsg = messages.at(-1)?.content || "";
      if (lastMsg.includes("程序化硬核审计")) sawAuditIntercept = true;
      if (lastMsg.includes("独立买方风控审校员")) sawCriticIntercept = true;

      if (authorTurns === 1) {
        return {
          model: "mock-harness-v2",
          text: JSON.stringify({
            type: "tool",
            name: "write_file",
            args: { mode: "create", name: "演练报告.md", content: buggyMd },
          }),
        };
      }
      if (authorTurns === 2) {
        // Premature answer before fixing table error -> triggers Stage A Auto-Audit!
        return { model: "mock-harness-v2", text: JSON.stringify({ type: "answer", text: "已完成并写入演练报告.md。" }) };
      }
      if (authorTurns === 3) {
        return {
          model: "mock-harness-v2",
          text: JSON.stringify({
            type: "tool",
            name: "write_file",
            args: {
              file: "F1",
              mode: "patch",
              edits: [
                { oldText: "| A 国债 | 4.00 | 40% | 3.28 |", newText: "| A 国债 | 4.00 | 40% | 32.80 |" },
                { oldText: "| B 信用 | 6.00 | 60% | 1.54 |", newText: "| B 信用 | 6.00 | 60% | 15.40 |" },
              ],
            },
          }),
        };
      }
      if (authorTurns === 4) {
        // Now Stage A passes -> triggers Stage B Fresh-Context Critic!
        return { model: "mock-harness-v2", text: JSON.stringify({ type: "answer", text: "已修复表格并完成演练报告.md。" }) };
      }
      if (authorTurns === 5) {
        return {
          model: "mock-harness-v2",
          text: JSON.stringify({
            type: "tool",
            name: "write_file",
            args: {
              file: "F1",
              mode: "patch",
              edits: [{ oldText: "卖出便宜看涨构建领口", newText: "合成保护性看跌：存入 PV(K) 并买入被低估的看涨期权" }],
            },
          }),
        };
      }
      return { model: "mock-harness-v2", text: JSON.stringify({ type: "answer", text: "已通过程序化财务审计与独立买方审校，完整报告见 F1。" }) };
    },
  };

  let capturedFinalContent = "";
  const out = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请撰写固收与期权分析并交付 演练报告.md" }],
    tables: new Map(),
    signal: signal(),
    critic: true,
    api: mockApi,
    onPhase: (p) => phases.push(p),
    onArtifact: (_item, payload) => { capturedFinalContent = payload?.content || ""; },
  });

  assert.equal(sawAuditIntercept, true, "Stage A deterministic audit must intercept 10x table error");
  assert.equal(criticCalls, 1, "Stage B isolated Critic must fire once after Stage A passes");
  assert.equal(sawCriticIntercept, true, "Stage B Critic findings must be fed back to Author for surgical patch");
  assert.ok(phases.includes("verify"), "verify phase must fire during audit/critic");
  assert.equal(out.audit.passed, true);
  assert.equal(out.audit.autoRepairs, 2);
  assert.ok(capturedFinalContent.includes("32.80") && capturedFinalContent.includes("合成保护性看跌"));
});

test("Harness v2.0 回归3：6大金融引擎根因升级 + desk-harness.js 打包顺序与样式校验", async () => {
  const ctx = { signal: signal(), tables: new Map() };

  // 1) bondPortfolio per-position dv01WanYuan + post-hedge residual DV01 clarity + hedgedScenarios
  const bp = await FinDeskTools.execute("finance", {
    kind: "bondPortfolio",
    unit: "亿元",
    positions: [
      { name: "10Y国债", marketValue: 4, modDuration: 8.2, convexity: 78 },
      { name: "5Y AAA", marketValue: 3.5, modDuration: 4.4, convexity: 23 },
      { name: "3Y AA+", marketValue: 1.5, modDuration: 2.7, convexity: 9 },
      { name: "货基", marketValue: 1, modDuration: 0, convexity: 0 },
    ],
    scenarios: [
      { name: "情景1", parallelShiftBps: 75 },
      { name: "情景2", parallelShiftBps: 75, shiftsBps: [75, 105, 155, 0] },
    ],
    hedgeFuture: { contractFace: 100, ctdPrice: 106.08, ctdModDuration: 7.5, conversionFactor: 1.02, targetDuration: 2.0 },
  }, ctx);
  assert.equal(bp.positions[0].dv01WanYuan, 32.8);
  assert.equal(bp.positions[1].dv01WanYuan, 15.4);
  assert.equal(bp.positions[2].dv01WanYuan, 4.05);
  assert.equal(bp.dv01WanYuan, 52.25);
  assert.equal(bp.hedge.contractsRounded, 413);
  assert.ok(Math.abs(bp.hedge.postHedgeDv01WanYuan - 20.036) < 0.01, "postHedgeDv01WanYuan must be ~20.036 万/bp, not 0.036");
  assert.ok(Math.abs(bp.hedge.roundingDeviationVsTargetDv01WanYuan - 0.036) < 0.005);
  assert.ok(Math.abs(bp.hedge.hedgedScenarios[0].netHedgedPnlWanYuan - (-1388.51)) < 0.5);
  assert.ok(Math.abs(bp.hedge.hedgedScenarios[1].netHedgedPnlWanYuan - (-2140.36)) < 0.5);

  // 2) strategy Protective Put maxLoss sanity note
  const pp = await FinDeskTools.execute("finance", {
    kind: "strategy",
    spot: 4000,
    notional: 5000,
    legs: [{ type: "put", side: "long", strike: 4000, premiumPct: 4 }],
  }, ctx);
  assert.equal(pp.maxLoss, 200);
  assert.equal(pp.maxLossPct, 4);
  assert.match(pp.payoffSanityNote, /严禁|绝不可/);

  // 3) snowball explicit short option positions & misconceptionAlert
  const sb = await FinDeskTools.execute("finance", {
    kind: "snowball",
    notional: 5000,
    couponRate: 12,
    paths: [{ name: "路径3", knockedIn: true, finalPrice: 4050 }],
    initialPrice: 4000,
  }, ctx);
  assert.equal(sb.paths[0].pnl, 0);
  assert.ok(Array.isArray(sb.investorOptionPositions) && sb.investorOptionPositions.length === 3);
  assert.match(sb.misconceptionAlert, /卖方/);

  // 4) suitability non-guaranteed flag & complianceRedlineNote
  const suit = await FinDeskTools.execute("finance", {
    kind: "suitability",
    totalCapital: 200,
    riskLevel: "C2",
    minEmergencyCash: 50,
    allocations: [
      { name: "货币基金", amount: 50, riskRating: "R1", isEmergency: true, yieldRangePct: [1.5, 2.0] },
      { name: "储蓄国债", amount: 60, riskRating: "R1", yieldRangePct: [2.3, 2.6] },
      { name: "中短债基金", amount: 50, riskRating: "R2", yieldRangePct: [2.5, 3.2] },
      { name: "二级债基", amount: 30, riskRating: "R2", yieldRangePct: [3.0, 4.0] },
      { name: "机动货基", amount: 10, riskRating: "R1", yieldRangePct: [1.5, 2.0] },
    ],
  }, ctx);
  assert.equal(suit.compliant, true);
  assert.equal(suit.hasNonGuaranteedProducts, true);
  assert.equal(suit.isPrincipalGuaranteed, false);
  assert.match(suit.complianceRedlineNote, /严禁使用「保本」/);
  assert.equal(suit.portfolioReturnMinPct, 2.215);
  assert.equal(suit.portfolioReturnMaxPct, 2.78);

  // 5) option parity synthetic hedge advice (anti-Collar when Put overpriced & Call underpriced!)
  const opt = await FinDeskTools.execute("finance", {
    kind: "option",
    spot: 100,
    strike: 100,
    years: 1,
    rate: 3,
    marketCall: 3,
    marketPut: 10,
  }, ctx);
  assert.ok(Math.abs(opt.parity.initialArbitragePv - 9.9554) < 0.01);
  assert.match(opt.parity.syntheticHedgeAdvice, /合成保护性看跌/);
  assert.match(opt.parity.syntheticHedgeAdvice, /切勿.*领口/);

  // 6) dupont ratio mode + symmetrical 3-way balance sheet error hypotheses
  const dp = await FinDeskTools.execute("finance", {
    kind: "dupont",
    netMarginPct: 10,
    assetTurnover: 0.5,
    claimedEquityMultiplier: 2,
    claimedRoePct: 30,
    assets: 50,
    liabilities: 35,
    equity: 22,
  }, ctx);
  assert.equal(dp.roePct, 10);
  assert.equal(dp.reportedRoeCheck.consistent, false);
  assert.equal(dp.balanceSheetCheck.balanced, false);
  assert.equal(dp.balanceSheetCheck.errorHypotheses.ifEquityMisstated.impliedEquity, 15);
  assert.equal(dp.balanceSheetCheck.errorHypotheses.ifLiabilitiesMisstated.impliedLiabilities, 28);
  assert.equal(dp.balanceSheetCheck.errorHypotheses.ifAssetsMisstated.impliedAssets, 57);
  assert.match(dp.balanceSheetCheck.auditWarning, /绝不可武断断定股东权益必为唯一错误项/);

  // 7) index.html script ordering & desk.css balance + verify phase art
  const here = path.dirname(fileURLToPath(import.meta.url));
  const indexHtml = await readFile(path.join(here, "dist/index.html"), "utf8");
  const idxDeskTools = indexHtml.indexOf('<script src="desk-tools.js"></script>');
  const idxHarness = indexHtml.indexOf('<script src="desk-harness.js"></script>');
  const idxAgent = indexHtml.indexOf('<script src="desk-agent.js"></script>');
  assert.ok(idxDeskTools > 0 && idxHarness > idxDeskTools && idxAgent > idxHarness, "desk-harness.js must load between desk-tools.js and desk-agent.js");
  assert.ok(FinArt.workStage("verify").includes('data-scene="verify"') && FinArt.workStage("verify").includes("st-verify-lens"));
});

test("Wave9回归1：公司金融五大零依赖确定性引擎(threeStatement/capitalStructure/capitalBudgeting/realOptions/forensic+credit)", async () => {
  const ctx = makeCtx({});

  // 1) threeStatement: 5Y circular interest + Revolver draw & auto-sweep + strict |A-(L+E)| < 1e-6
  const ts3 = await FinDeskTools.execute("finance", {
    kind: "threeStatement",
    years: 5,
    base: { revenue: 1000, cash: 80, receivables: 120, inventory: 100, ppe: 500, otherAssets: 100, payables: 100, debt: 300, otherLiabilities: 100, equity: 400 },
    assumptions: {
      revenueGrowth: [0.15, 0.12, 0.10, 0.08, 0.06],
      cogsPct: 0.60, sgaPct: 0.16, daPctOfRev: 0.05,
      capexPctOfRev: [0.22, 0.08, 0.07, 0.06, 0.06],
      dsoDays: 55, dioDays: 60, dpoDays: 55,
      taxRate: 0.25, interestRate: 0.05, revolverRate: 0.06,
      useAvgBalanceInterest: true, dividendPayoutPct: 0.15,
      minCash: 80, autoSweepRevolver: true,
    },
  }, ctx);
  assert.equal(ts3.baseBalanced, true);
  assert.equal(ts3.allYearsBalanced, true);
  assert.ok(ts3.maxBalanceGap < 1e-6, `3-statement balance gap must be <1e-6, got ${ts3.maxBalanceGap}`);
  assert.equal(ts3.years.length, 5);
  assert.ok(ts3.years[0].balanceSheet.revolver > 0, "Y1 heavy CapEx must draw revolver to maintain minCash");
  assert.ok(ts3.years[4].balanceSheet.revolver < ts3.years[0].balanceSheet.revolver, "Auto-sweep must pay down revolver");
  for (const y of ts3.years) {
    assert.equal(y.balanceCheck.balanced, true);
    assert.ok(y.balanceCheck.gap < 1e-6 && y.balanceSheet.totalAssets === y.balanceSheet.liabPlusEquity);
    assert.ok(Math.abs(y.balanceSheet.totalAssets - (y.balanceSheet.totalLiabilities + y.balanceSheet.equity)) < 0.01);
    assert.ok(y.balanceSheet.cash >= 79.999);
    assert.ok(Number.isFinite(y.ratios.roePct) && Number.isFinite(y.ratios.fcf));
  }

  // 2) capitalStructure: Hamada + optimal leverage grid + APV (constant_debt vs Miles-Ezzell) + Buyback & g*
  const csConstDebt = await FinDeskTools.execute("finance", {
    kind: "capitalStructure",
    leveredBeta: 1.3, currentDebtToEquity: 0.5, targetDebtToEquity: 1.0, taxRate: 0.25,
    rf: 0.03, erp: 0.055, costOfDebt: 0.05,
    leverageGrid: [
      { debtWeight: 0.0, costOfDebt: 0.040 },
      { debtWeight: 0.2, costOfDebt: 0.045 },
      { debtWeight: 0.4, costOfDebt: 0.055 },
      { debtWeight: 0.6, costOfDebt: 0.085 },
    ],
    unleveredValue: 1000, debt: 400, taxShieldConvention: "constant_debt",
    netIncome: 200, bookEquity: 1000, shares: 100, sharePrice: 30, buybackAmount: 300, fundingRate: 0.02, payoutRatio: 0.3,
  }, ctx);
  assert.ok(Math.abs(csConstDebt.hamada.unleveredBeta - (1.3 / (1 + 0.75 * 0.5))) < 1e-4);
  assert.ok(csConstDebt.hamada.targetLeveredBeta > csConstDebt.hamada.unleveredBeta);
  assert.ok(csConstDebt.hamada.optimalCapitalStructure && csConstDebt.hamada.optimalCapitalStructure.optimalDebtWeightPct === 20);
  assert.ok(Math.abs(csConstDebt.apv.pvTaxShield - 100) < 1e-4, "Constant debt PV(TS) = D*T = 100");
  assert.ok(Math.abs(csConstDebt.apv.apvFirmValue - 1100) < 1e-4);
  assert.equal(csConstDebt.buyback.accretive, true);
  assert.ok(csConstDebt.buyback.proFormaEps > csConstDebt.buyback.baselineEps);
  assert.ok(Math.abs(csConstDebt.sustainableGrowth.sustainableGrowthPct - 14) < 0.05);

  const csMiles = await FinDeskTools.execute("finance", {
    kind: "capitalStructure",
    unleveredValue: 1000, debt: 400, taxRate: 0.25, costOfDebt: 0.05, unleveredCostOfEquity: 0.10,
    taxShieldConvention: "constant_leverage",
  }, ctx);
  // Miles-Ezzell / constant leverage discounted at r_U: D*r_D*T / r_U = 400*0.05*0.25/0.10 = 50
  assert.ok(Math.abs(csMiles.apv.pvTaxShield - 50) < 1e-3);
  assert.ok(csMiles.apv.apvFirmValue < csConstDebt.apv.apvFirmValue);

  // 3) capitalBudgeting: multi-root IRR Descartes warning + MIRR + EAA + Crossover Rate
  const multiIrr = await FinDeskTools.execute("finance", {
    kind: "capitalBudgeting",
    cashflows: [-100, 230, -132],
    rate: 0.12, financeRate: 0.08, reinvestRate: 0.10,
  }, ctx);
  assert.equal(multiIrr.nonConventionalCashflows, true);
  assert.ok(multiIrr.signChanges >= 2);
  assert.ok(Array.isArray(multiIrr.allIrrsPct) && multiIrr.allIrrsPct.some(x => Math.abs(x - 10) < 0.1) && multiIrr.allIrrsPct.some(x => Math.abs(x - 20) < 0.1));
  assert.ok(Number.isFinite(multiIrr.mirrPct));

  const cbComp = await FinDeskTools.execute("finance", {
    kind: "capitalBudgeting",
    rate: 0.10,
    projects: [
      { name: "短周期A", cashflows: [-100, 65, 65] },
      { name: "长周期B", cashflows: [-100, 35, 35, 35, 55] },
    ],
  }, ctx);
  assert.equal(cbComp.comparison.projects.length, 2);
  assert.ok(Number.isFinite(cbComp.comparison.projects[0].eaa) && Number.isFinite(cbComp.comparison.projects[1].eaa));
  assert.ok(Number.isFinite(cbComp.comparison.crossoverRatePct) && cbComp.comparison.crossoverRatePct > 0);

  // 4) realOptions: CRR binomial lattice (defer vs BS Call, abandon with floor)
  const roDefer = await FinDeskTools.execute("finance", {
    kind: "realOptions", optionType: "defer", projectPv: 100, capex: 100, years: 2, vol: 0.30, rate: 0.05, steps: 100,
  }, ctx);
  const bsRef = await FinDeskTools.execute("finance", {
    kind: "option", type: "call", spot: 100, strike: 100, years: 2, vol: 0.30, rate: 0.05,
  }, ctx);
  assert.ok(Math.abs(roDefer.expandedNpv - bsRef.price) < 0.15, "100-step CRR defer option must converge to BS call");
  assert.ok(roDefer.realOptionValue > 0 && roDefer.expandedNpv >= roDefer.staticNpv);

  const roAbandon = await FinDeskTools.execute("finance", {
    kind: "realOptions", optionType: "abandon", projectPv: 100, capex: 100, salvageValue: 85, years: 2, vol: 0.30, rate: 0.05, divYield: 0.04, steps: 80,
  }, ctx);
  assert.ok(roAbandon.realOptionValue > 0 && roAbandon.expandedNpv > roAbandon.staticNpv);

  // 5) forensic (Beneish 8-factor M-Score > -1.78 + CCC) & credit (Altman Z''-EM +3.25)
  const forOut = await FinDeskTools.execute("finance", {
    kind: "forensic",
    periods: [
      { period: "2023", revenue: 1000, cogs: 600, sga: 120, depreciation: 50, netIncome: 100, ocf: 110, capex: 40, receivables: 120, inventory: 90, payables: 80, currentAssets: 350, ppe: 400, totalAssets: 900, currentLiabilities: 200, longTermDebt: 200, totalLiabilities: 400, equity: 500 },
      { period: "2024", revenue: 1350, cogs: 880, sga: 190, depreciation: 45, netIncome: 160, ocf: 40, capex: 50, receivables: 280, inventory: 150, payables: 70, currentAssets: 550, ppe: 380, totalAssets: 1300, currentLiabilities: 300, longTermDebt: 400, totalLiabilities: 700, equity: 600 },
    ],
  }, ctx);
  assert.equal(forOut.periods[1].beneish.model, "8-factor");
  assert.ok(forOut.periods[1].beneish.mScore > -1.78);
  assert.equal(forOut.periods[1].beneish.manipulationFlag, true);
  assert.ok(Number.isFinite(forOut.periods[1].dpoDays) && Number.isFinite(forOut.periods[1].cccDays));
  assert.ok(Math.abs(forOut.periods[1].cccDays - (forOut.periods[1].dsoDays + forOut.periods[1].dioDays - forOut.periods[1].dpoDays)) < 0.05);

  const crOut = await FinDeskTools.execute("finance", {
    kind: "credit", variant: "em",
    workingCapital: 120, retainedEarnings: 240, ebit: 130, totalAssets: 1000, totalLiabilities: 380, equity: 620, revenue: 800,
  }, ctx);
  assert.equal(crOut.altman.constant, 3.25);
  assert.equal(crOut.altman.zDoublePrimeEm.constant, 3.25);
  assert.ok(crOut.altman.zDoublePrimeEm.zScore > 5.85, "Strong EM firm must land in Safe Zone (>5.85)");
  assert.ok(crOut.altman.zDoublePrimeEm.bondRatingEquivalent);
});

test("Wave9回归2：金融计量与学术研究全引擎(fTail/双向聚类/弱IV+AR/交错DID/Oster/PSM/熵平衡/资产定价/GARCH/协整/三线表与Word)", async () => {
  // 1) Shared primitives: exact fTail & jacobiEigenSymmetric
  const pF = FinAnalytics.fTail(3.5, 4, 50);
  assert.ok(Math.abs(pF - 0.013507) < 1e-4, `exact fTail(3.5,4,50) expected ~0.013507, got ${pF}`);
  const eig = FinAnalytics.jacobiEigenSymmetric([[4, 1], [1, 3]]);
  assert.equal(eig.values.length, 2);
  assert.ok(Math.abs((eig.values[0] + eig.values[1]) - 7) < 1e-8);

  // Deterministic PRNG for synthetic panel, asset pricing, event study, and TS DGPs
  let seed = 202609;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const randn = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());

  // 2) Staggered DID panel (36 firms x 8 years, 2 cohorts + never-treated, plus IV & matching covariates)
  const didRows = [];
  for (let i = 1; i <= 36; i++) {
    const g = i <= 12 ? 2018 : i <= 24 ? 2020 : 0;
    const firmFe = randn() * 0.6;
    for (let t = 2015; t <= 2022; t++) {
      const treat = g > 0 && t >= g ? 1 : 0;
      const zStrong = randn();
      const zWeak = randn();
      const u = randn() * 0.6;
      const xEndog = 0.75 * zStrong + 0.5 * u + 0.3 * randn();
      const xWeak = 0.04 * zWeak + 0.7 * u + 0.5 * randn();
      const size = 10 + 0.4 * (g > 0 ? 1 : 0) + randn();
      const trueAtt = g === 2018 ? 1.8 : g === 2020 ? 3.0 : 0;
      const y = 2.0 + firmFe + 0.15 * (t - 2015) + trueAtt * treat + 0.6 * size + u;
      const yIv = 1.0 + 2.0 * xEndog + 0.3 * size + u;
      const yWeak = 1.0 + 2.0 * xWeak + 0.3 * size + u;
      didRows.push({ firm: `F${i}`, year: t, treat, g, size, zStrong, zWeak, xEndog, xWeak, y, yIv, yWeak });
    }
  }
  const didDs = await FinStore.fromDataset("w9_did.csv", {
    columns: ["firm", "year", "treat", "g", "size", "zStrong", "zWeak", "xEndog", "xWeak", "y", "yIv", "yWeak"],
    rows: didRows,
    format: "CSV",
  });
  const ctx = makeCtx({ T1: didDs });

  // Two-way clustering (Petersen/CGM)
  const est2w = await FinDeskTools.execute("estimate", { table: "T1", y: "y", x: "treat", controls: ["size"], fe: ["firm", "year"], cluster: ["firm", "year"] }, ctx);
  assert.equal(est2w.models[0].seType, "twoway");
  assert.equal(est2w.models[0].clusterCounts.dim1, 36);
  assert.equal(est2w.models[0].clusterCounts.dim2, 8);

  // Staggered DID: CSDID + Sun-Abraham + Goodman-Bacon
  const csdid = await FinDeskTools.execute("robustness", { table: "T1", kind: "csdid", y: "y", entity: "firm", time: "year", eventTime: "g" }, ctx);
  const sunab = await FinDeskTools.execute("robustness", { table: "T1", kind: "sunab", y: "y", entity: "firm", time: "year", eventTime: "g" }, ctx);
  const bacon = await FinDeskTools.execute("robustness", { table: "T1", kind: "bacon", y: "y", entity: "firm", time: "year", treatment: "treat" }, ctx);
  assert.ok(csdid.overallAtt.coef > 1.5 && csdid.overallAtt.coef < 3.2);
  assert.ok(sunab.overallAtt.coef > 1.5 && sunab.overallAtt.coef < 3.2);
  assert.ok(bacon.forbiddenWeightPct > 0 && Math.abs(bacon.weightedSumCheck - bacon.twfeBeta) < 1e-6 && Math.abs(bacon.totalWeightCheck - 1) < 1e-6);

  // Weak-IV (Olea-Pflueger Effective F + quadratic Anderson-Rubin 95% CI)
  const ivStrong = await FinDeskTools.execute("robustness", { table: "T1", kind: "iv", y: "yIv", x: "xEndog", iv: "zStrong", controls: ["size"] }, ctx);
  assert.ok(ivStrong.effectiveF > 23.11 && ivStrong.passesOleaPflueger10 === true);
  assert.equal(ivStrong.andersonRubin.ci95Type, "bounded");
  assert.ok(Math.abs(ivStrong.stage2Term.coef - 2.0) < 0.25);
  assert.ok(ivStrong.andersonRubin.ci95[0][0] < ivStrong.stage2Term.coef && ivStrong.andersonRubin.ci95[0][1] > ivStrong.stage2Term.coef);
  const ivWeak = await FinDeskTools.execute("robustness", { table: "T1", kind: "iv", y: "yWeak", x: "xWeak", iv: "zWeak", controls: ["size"] }, ctx);
  assert.ok(ivWeak.effectiveF < 23.11 && ivWeak.passesOleaPflueger10 === false);
  assert.ok(["bounded", "disjoint_rays", "real_line"].includes(ivWeak.andersonRubin.ci95Type));

  // Oster (2019), PSM, and Entropy Balancing
  const oster = await FinDeskTools.execute("robustness", { table: "T1", kind: "oster", y: "y", x: "treat", controls: ["size"], fe: ["firm", "year"] }, ctx);
  assert.ok(Number.isFinite(oster.delta.exact) && Number.isFinite(oster.betaStar.approx) && Number.isFinite(oster.cinelliHazlett.rvQ1));
  const psm = await FinDeskTools.execute("robustness", { table: "T1", kind: "psm", y: "y", treatment: "treat", covariates: ["size"] }, ctx);
  assert.ok(Number.isFinite(psm.att.coef) && psm.balance.length === 1);
  const ebal = await FinDeskTools.execute("robustness", { table: "T1", kind: "ebalance", y: "y", treatment: "treat", covariates: ["size"], moments: 2 }, ctx);
  assert.equal(ebal.converged, true);
  assert.ok(ebal.maxMomentError < 1e-5 && Number.isFinite(ebal.weightedEstimate.coef));

  // 3) Empirical Asset Pricing: Fama-MacBeth + Shanken, Portfolio Sort + GRS, Market-Model Event Study CAR/BMP
  const apRows = [];
  for (let t = 1; t <= 48; t++) {
    const mkt = 0.006 + 0.035 * randn();
    for (let i = 1; i <= 25; i++) {
      const bm = i / 25;
      const size = 5 + (i % 5);
      const ret = 0.001 + 1.05 * mkt + 0.028 * bm - 0.001 * size + 0.025 * randn();
      apRows.push({ stock: `S${i}`, month: t, ret, mkt, bm, size, mcap: Math.exp(size) });
    }
  }
  const apDs = await FinStore.fromDataset("w9_ap.csv", { columns: ["stock", "month", "ret", "mkt", "bm", "size", "mcap"], rows: apRows, format: "CSV" });
  const apCtx = makeCtx({ T1: apDs });

  const fm2 = await FinDeskTools.execute("asset_pricing", { table: "T1", kind: "famaMacBeth", y: "ret", x: ["mkt"], idCol: "stock", timeCol: "month", mode: "twoPass", shanken: true }, apCtx);
  assert.ok(fm2.shankenFactor >= 1.0 && fm2.terms.length >= 1);
  const ps = await FinDeskTools.execute("asset_pricing", { table: "T1", kind: "portfolioSort", y: "ret", sortCol: "bm", timeCol: "month", weightCol: "mcap", nGroups: 5, factors: ["mkt"] }, apCtx);
  assert.ok(ps.longShort.meanRet > 0.01 && ps.grs && Number.isFinite(ps.grs.grsF));

  const evRows = [];
  for (let id = 1; id <= 12; id++) {
    for (let d = -60; d <= 3; d++) {
      const mkt = 0.0004 + 0.01 * randn();
      const shock = (d >= -1 && d <= 1) ? 0.018 : 0;
      evRows.push({ firm: `E${id}`, relDay: d, ret: 0.0001 + 1.0 * mkt + shock + 0.007 * randn(), mkt });
    }
  }
  const evDs = await FinStore.fromDataset("w9_ev.csv", { columns: ["firm", "relDay", "ret", "mkt"], rows: evRows, format: "CSV" });
  const mes = await FinDeskTools.execute("asset_pricing", { table: "T1", kind: "marketEventStudy", retCol: "ret", marketRetCol: "mkt", idCol: "firm", relDayCol: "relDay", estWindow: [-60, -10], eventWindow: [-1, 1] }, makeCtx({ T1: evDs }));
  assert.equal(mes.nEvents, 12);
  assert.ok(mes.caar.mean > 0.03 && mes.caar.tBMP > 2.5 && Number.isFinite(mes.caar.zPatell) && Number.isFinite(mes.caar.zCorrado));

  // 4) GARCH(1,1) QML & Engle-Granger MacKinnon (2010) Cointegration
  const tsRows = [];
  let h = 0.0002, x = 100, e = 0;
  for (let t = 1; t <= 160; t++) {
    const ret = Math.sqrt(h) * randn();
    h = 0.00001 + 0.1 * ret * ret + 0.85 * h;
    x += randn();
    e = 0.45 * e + randn() * 0.4;
    tsRows.push({ t, ret, y: 2 + 1.5 * x + e, x });
  }
  const tsDs = await FinStore.fromDataset("w9_ts.csv", { columns: ["t", "ret", "y", "x"], rows: tsRows, format: "CSV" });
  const tsCtx = makeCtx({ T1: tsDs });
  const garch = await FinDeskTools.execute("robustness", { table: "T1", kind: "garch", y: "ret" }, tsCtx);
  assert.ok(garch.persistence > 0.5 && garch.persistence < 1.0 && garch.var1d99Pct < garch.var1d95Pct);
  const coint = await FinDeskTools.execute("robustness", { table: "T1", kind: "cointegration", y: "y", x: "x" }, tsCtx);
  assert.equal(coint.egTest.cointegratedAt5Pct, true);
  assert.ok(coint.ecm.halfLifePeriods > 0 && coint.ecm.halfLifePeriods < 5);

  // 5) reg_table (Markdown + booktabs LaTeX) & OpenXML Academic Three-Line DOCX preserving 2.012***
  const rt = await FinDeskTools.execute("reg_table", { models: [est2w], title: "Table 1: Baseline TWFE", output: "both" }, ctx);
  assert.ok(rt.markdown.includes("|") && rt.latex.includes("\\toprule") && rt.latex.includes("\\midrule") && rt.latex.includes("\\bottomrule"));
  assert.ok(!/\\begin\{tabular\}\{[^}]*\|/.test(rt.latex), "Academic booktabs LaTeX must have zero vertical bars");

  const docxMd = `# 实证回归三线表\n\n| Variable | (1) OLS | (2) TWFE |\n| --- | --- | --- |\n| Treat | 2.012*** | 1.845** |\n|  | (0.215) | (0.712) |\n| Firm FE | No | Yes |\n| Observations | 288 | 288 |\n| R² | 0.421 | 0.688 |\n\n注：*** p<0.01, ** p<0.05, * p<0.1。\n`;
  const docxBytes = FinFiles.exportDocx(docxMd, { title: "实证回归三线表", tableStyle: "academic" });
  const roundtrip = await FinData.readWordText(new Blob([docxBytes]));
  assert.ok(roundtrip.includes("2.012***") && roundtrip.includes("*** p<0.01"), "Academic DOCX must preserve significance stars without bold stripping");
});

test("Wave9回归3：Harness v3.0(14技能渐进披露/FactLedger v3/12引擎审计E1-E8/5角色Critic/index顺序/LaTeX与capbud微计算台)", async () => {
  const ctx = makeCtx({});

  // 1) FinSkills 27-skill Progressive Disclosure & skill tool (Waves 9-v5.1)
  assert.equal(FinSkills.CATALOG.length, 27);
  const listed = await FinDeskTools.execute("skill", { list: true }, ctx);
  assert.equal(listed.catalog.length, 27);
  assert.ok(FinSkills.CATALOG.some(s => s.id === "econ-rdd-synth") && FinSkills.CATALOG.some(s => s.id === "quant-montecarlo-excel"));
  assert.ok(FinSkills.CATALOG.some(s => s.id === "econ-var-quantile-cox") && FinSkills.CATALOG.some(s => s.id === "ib-football-field-excel"));
  assert.ok(FinSkills.CATALOG.some(s => s.id === "econ-dynamic-gmm-replication") && FinSkills.CATALOG.some(s => s.id === "ib-comps-credit-convertible"));
  assert.ok(FinSkills.CATALOG.some(s => s.id === "econ-ri-power-attribution") && FinSkills.CATALOG.some(s => s.id === "ib-sotp-eva-liquidity"));
  assert.ok(FinSkills.CATALOG.some(s => s.id === "codex-script-custom-modeling") && FinSkills.CATALOG.some(s => s.id === "intel-live-filings-consensus"));
  assert.ok(FinSkills.CATALOG.some(s => s.id === "econ-ols-iv-panel-mastery") && FinSkills.CATALOG.some(s => s.id === "econ-ldv-matching-pca-mle") && FinSkills.CATALOG.some(s => s.id === "econ-ts-arma-var-garch-family"));
  const fullDid = await FinDeskTools.execute("skill", { id: "econ-causal-did", detail: "full" }, ctx);
  assert.equal(fullDid.id, "econ-causal-did");
  assert.ok(Array.isArray(fullDid.checklist) && fullDid.checklist.length >= 3);
  const routed = FinSkills.routeSkills("请用交错DID(csdid/sunab)与双向聚类完成三线表实证论文并回应审稿人#2");
  assert.ok(routed.active.length >= 1 && routed.active.length <= 3);
  const contract = FinSkills.resolveContract(routed, "交错DID三线表");
  assert.equal(contract.criticPersona, "academic_referee");

  // 2) FactLedger v3 ingestion (incl. regression locks for fallback >800 char JSON, numeric altmanEmZ, capitalStructure nested keys)
  const ledger = FinHarness.createFactLedger();
  ledger.record("finance", { kind: "portfolio" }, { kind: "portfolio", notes: "p".repeat(1200), sharpe: 1.45 });
  assert.equal(ledger.computations.length, 1, "Fallback >800 char finance payload must not throw SyntaxError or drop from FactLedger");
  ledger.record("finance", { kind: "credit" }, { kind: "credit", altman: { zScore: 2.1, zone: "Grey", zDoublePrimeEm: { zScore: 6.1435, constant: 3.25 } } });
  assert.equal(ledger.computations.at(-1).data.altmanEmZ, 6.1435, "FactLedger credit.altmanEmZ must store numeric zScore");
  ledger.record("finance", { kind: "capitalStructure" }, {
    kind: "capitalStructure",
    hamada: { unleveredBeta: 0.95, targetLeveredBeta: 1.4, targetWaccPct: 8.5, optimalCapitalStructure: { optimalDebtWeightPct: 20 } },
    apv: { unleveredValue: 1000, pvTaxShield: 100, apvFirmValue: 1100, apvEquityValue: 700 },
    buyback: { proFormaEps: 2.15, accretive: true, breakevenPe: 25.0 },
    sustainableGrowth: { sustainableGrowthPct: 14.0 },
  });
  const csRec = ledger.computations.at(-1).data;
  assert.equal(csRec.optimalDebtWeightPct, 20);
  assert.equal(csRec.breakevenPE, 25.0);
  assert.equal(csRec.sustainableGrowthPct, 14.0);

  // 3) 12-Engine auditDocument catching Engines 9-12 (accounting_identity, corpfin_invariants, evidence_grounding, econometric_rigor E1-E8)
  ledger.record("finance", { kind: "dcf" }, { kind: "dcf", enterpriseValue: 1000, equityValue: 800, pricePerShare: 80, ratePct: 9.0, terminalGrowthPct: 2.5 });
  ledger.record("panel", { table: "T1" }, { n: 400, entities: 40, periods: 10, cohorts: [2018, 2020, 2022] });
  ledger.record("estimate", { table: "T1", y: "y", x: "treat" }, {
    n: 400, r2: 0.452, adjR2: 0.440,
    terms: [{ name: "treat", coef: 0.512, se: 0.081, t: 6.32, p: 0.0001, stars: "***" }],
  });
  ledger.record("robustness", { table: "T1", kind: "iv", y: "y", x: "x1" }, {
    kind: "iv", n: 300, firstStageF: 6.2, effectiveF: 7.4, passesOleaPflueger10: false,
    stage2Term: { name: "x1", coef: 0.51, se: 0.25, t: 2.04, p: 0.042, stars: "**" },
    andersonRubin: { fAtZero: 3.1, pAtZero: 0.08, ci95Type: "bounded", ci95: [-0.2, 1.4] },
  });
  ledger.record("papers", { query: "Petersen 2009" }, {
    items: [{ doi: "10.1093/rfs/hhn053", title: "Estimating Standard Errors", year: 2009, journal: "RFS" }],
  });

  const defectiveDoc = `# 缺陷测试\n\n## 1. 公司金融\n\n| 资产负债表 | 2025E |\n| --- | --- |\n| 总资产 | 1000 |\n| 总负债 | 400 |\n| 股东权益 | 500 |\n\n权益成本 Ke = 10.0%，税后债务成本 Kd(1-T) = 4.0%，WACC = 12.0%，永续增长率 g = 13.0%。\n无杠杆 Beta β_U = 1.10，目标有杠杆 Beta β_L = 0.85。\n每股内在价值 = 120.0 元。\n链接：https://www.sec.gov/Archives/edgar/data/999999/fake-10k.htm 。\n\n| WACC \\ g | 2.0% | 3.0% |\n| --- | --- |\n| 8.0% | 100 | 90 |\n| 10.0% | 110 | 95 |\n\n## 2. 实证计量\n\n| 变量 | (1) TWFE |\n| --- | --- |\n| treat | 0.999*** |\n|  | (0.600) |\n| Observations | 999 |\n| R² | 0.452 |\n\n注：括号内为标准误。\n\n对数规格 ln(Y) 系数 β = 0.40 表明政策提高 40%。\n工具变量不存在弱工具变量问题。\n参见 DOI: 10.1093/rfs/fake9999 以及 (Smith et al., 2035)。\n`;
  const badAudit = FinHarness.auditDocument(defectiveDoc, { factLedger: ledger, userQuestion: "综合测试" });
  assert.equal(badAudit.checksRun.length, 14);
  assert.equal(badAudit.passed, false);
  const badRules = new Set(badAudit.errors.map(e => e.rule));
  const badSubs = new Set(badAudit.errors.map(e => e.ruleSub).filter(Boolean));
  for (const r of ["accounting_identity", "corpfin_invariants", "evidence_grounding", "econometric_rigor"]) {
    assert.ok(badRules.has(r), `12-engine auditor must catch ${r}`);
  }
  for (const s of ["E1", "E2", "E3", "E5", "E6", "E7", "E8"]) {
    assert.ok(badSubs.has(s), `econometric_rigor must catch ${s}`);
  }

  // Clean document combining balanced BS + valid WACC/monotonic sensitivity + verified FactLedger regression + verified DOI passes with 0 errors
  const cleanLedger = FinHarness.createFactLedger();
  cleanLedger.record("finance", { kind: "dcf" }, { kind: "dcf", enterpriseValue: 1000, equityValue: 800, pricePerShare: 80, ratePct: 9.0, terminalGrowthPct: 2.5 });
  cleanLedger.record("estimate", { table: "T1", y: "y", x: "treat" }, {
    n: 400, r2: 0.452, adjR2: 0.440,
    terms: [{ name: "treat", coef: 0.512, se: 0.081, t: 6.32, p: 0.0001, stars: "***" }],
  });
  cleanLedger.record("papers", { query: "Petersen 2009" }, {
    items: [{ doi: "10.1093/rfs/hhn053", title: "Estimating Standard Errors", year: 2009, journal: "RFS" }],
  });
  const cleanDoc = `# 合规与实证高质量报告\n\n## 1. 公司金融与估值\n\n| 资产负债表 | 2025E |\n| --- | --- |\n| 总资产 | 1000 |\n| 总负债 | 400 |\n| 股东权益 | 600 |\n\n权益成本 Ke = 10.5%，税后债务成本 Kd(1-T) = 3.75%，WACC = 9.0%，永续增长率 g = 2.5%。每股内在价值 = 80.0 元。\n\n| WACC \\ g | 2.0% | 3.0% |\n| --- | --- |\n| 8.0% | 95 | 112 |\n| 10.0% | 72 | 83 |\n\n## 2. 基准回归结果\n\n| Variable | (1) TWFE |\n| --- | --- |\n| treat | 0.512*** |\n|  | (0.081) |\n| Firm FE | Yes |\n| Observations | 400 |\n| R² | 0.452 |\n\n注：括号内为双向聚类标准误，*** p<0.01, ** p<0.05, * p<0.1。文献来源：Petersen (2009), DOI: 10.1093/rfs/hhn053。\n`;
  const cleanAudit = FinHarness.auditDocument(cleanDoc, { factLedger: cleanLedger, userQuestion: "基准回归与估值" });
  assert.equal(cleanAudit.checksRun.length, 14);
  assert.equal(cleanAudit.passed, true, `Clean academic+CorpFin doc should pass 14-engine audit with 0 errors, got: ${JSON.stringify(cleanAudit.errors)}`);

  // 4) 5 Role-Specialized Critic Personas + CRITIC_SYSTEM backward compatibility
  assert.deepEqual(Object.keys(FinHarness.CRITIC_PERSONAS).sort(), ["academic_referee", "chief_compliance", "composite", "ib_md", "quant_risk"]);
  assert.equal(typeof FinHarness.CRITIC_SYSTEM, "string");
  assert.equal(FinHarness.selectCriticPersona({ activeDomains: ["empirical_academic"] }).id, "academic_referee");
  assert.equal(FinHarness.selectCriticPersona({ activeDomains: ["corporate_finance"] }).id, "ib_md");
  assert.equal(FinHarness.selectCriticPersona({ activeDomains: ["wealth_compliance"] }).id, "chief_compliance");
  assert.equal(FinHarness.selectCriticPersona({ activeDomains: ["fixed_income_derivatives"] }).id, "quant_risk");
  assert.equal(FinHarness.selectCriticPersona({ activeDomains: ["corporate_finance", "empirical_academic"] }).id, "composite");

  // 5) index.html exact script order: desk-tools -> desk-skills -> desk-harness -> desk-agent -> desk-studio-tools -> studio
  const here = path.dirname(fileURLToPath(import.meta.url));
  const indexHtml = await readFile(path.join(here, "dist/index.html"), "utf8");
  const idxTools = indexHtml.indexOf('<script src="desk-tools.js"></script>');
  const idxSkills = indexHtml.indexOf('<script src="desk-skills.js"></script>');
  const idxHarness = indexHtml.indexOf('<script src="desk-harness.js"></script>');
  const idxAgent = indexHtml.indexOf('<script src="desk-agent.js"></script>');
  const idxStudioTools = indexHtml.indexOf('<script src="desk-studio-tools.js"></script>');
  const idxStudio = indexHtml.indexOf('<script src="studio.js"></script>');
  assert.ok(idxTools > 0 && idxSkills > idxTools && idxHarness > idxSkills && idxAgent > idxHarness && idxStudioTools > idxAgent && idxStudio > idxStudioTools);

  // 6) UI FinStudioTools Wave 9 additions: tableMatrixToLatex, isAcademicTable, capbud QuickCalc (npv & apv) & XSS guard
  const ST = globalThis.FinStudioTools;
  const regMat = [["Variable", "(1) OLS", "(2) TWFE"], ["Treat", "0.512***", "0.498**"], ["", "(0.081)", "(0.195)"], ["Firm FE", "No", "Yes"], ["Observations", "400", "400"], ["R^2", "0.412", "0.684"]];
  assert.equal(ST.isAcademicTable(regMat), true);
  const ltx = ST.tableMatrixToLatex(regMat);
  assert.ok(ltx.includes("\\toprule") && ltx.includes("\\midrule") && ltx.includes("\\bottomrule") && ltx.includes("0.512$^{***}$"));
  assert.ok(!/\\begin\{tabular\}\{[^}]*\|/.test(ltx));
  const cbNpv = await ST.computeQuickCalc("capbud", { mode: "npv", cashflows: "-100, 40, 50, 60", rate: 10, financeRate: 8, reinvestRate: 10 });
  const cbApv = await ST.computeQuickCalc("capbud", { mode: "apv", unleveredValue: 500, debt: 200, taxRate: 25, costOfDebt: 5, leveredBeta: 1.2, currentDe: 0.4, targetDe: 0.6, rf: 3, erp: 5.5 });
  assert.equal(cbNpv.ok, true);
  assert.equal(cbApv.ok, true);
  const cbXss = ST.renderQuickCalc("capbud", { capbud: { cashflows: '-100"><img src=x onerror=alert(1)>' } });
  assert.ok(!/<img src=x onerror=/i.test(cbXss));
});

test("Wave9回归4：Harness v3.1(excerpt读F1/宽容patch/replace切格式/资本结构D-V与Miles-Ezzell/E8反引号DOI/防输入CSV劫持/modelRegistry自动FE三线表/filter对象简写)", async () => {
  // 1) excerpt reading ctx.files (F1 startLine/endLine & search) + tolerant unique patch + ambiguous rejection + replace .csv -> .md
  const fileMap = new Map();
  let nextF = 0;
  const fctx = {
    tables: new Map(),
    files: fileMap,
    signal: signal(),
    getFile(id) { return fileMap.get(id) || null; },
    async addFile(meta, payload) {
      const id = "F" + (++nextF);
      const item = { id, ...meta };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
    async updateFile(id, patch, payload) {
      const prev = fileMap.get(id);
      const item = { ...prev.meta, ...patch };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
  };
  await FinDeskTools.execute("write_file", {
    name: "wrong_ext.csv", format: "csv", mode: "create",
    content: "# 估值报告\n\n| 指标 | 数值 |\n| --- | --- |\n| WACC | 8.50% |\n| 净债务 | -100 |\n\n重复校验行\n重复校验行\n",
  }, fctx);

  const exSlice = await FinDeskTools.execute("excerpt", { file: "F1", startLine: 1, endLine: 5 }, fctx);
  assert.equal(exSlice.lines.length, 5);
  assert.equal(exSlice.lines[0].line, 1);
  assert.ok(exSlice.lines[4].text.includes("8.50%"));

  const exSearch = await FinDeskTools.execute("excerpt", { table: "F1", search: "WACC" }, fctx);
  assert.ok(exSearch.lines.some(l => l.text.includes("WACC")));

  // Tolerant unique patch (extra spaces around table pipes + Unicode minus "−100" vs ASCII "-100")
  await FinDeskTools.execute("write_file", {
    file: "F1", mode: "patch",
    edits: [{ oldText: "|   WACC   |   8.50%   |\n| 净债务 | −100 |", newText: "| WACC | 9.50% |\n| 净债务 | -100 |" }],
  }, fctx);
  assert.ok(fileMap.get("F1").payload.content.includes("| WACC | 9.50% |"));

  // Ambiguous normalized match must be rejected cleanly
  await assert.rejects(
    FinDeskTools.execute("write_file", { file: "F1", mode: "patch", edits: [{ oldText: "重复校验行", newText: "改后" }] }, fctx),
    /多次|唯一|匹配|ambig|duplicate/i
  );

  // mode:"replace" switching format .csv -> .md updates both meta.format and filename extension
  await FinDeskTools.execute("write_file", {
    file: "F1", format: "md", mode: "replace",
    content: "# 替换后研报\n\n已切换为 Markdown 交付。",
  }, fctx);
  assert.equal(fileMap.get("F1").meta.format, "md");
  assert.ok(/\.md$/i.test(fileMap.get("F1").meta.name), `Expected .md filename after replace, got ${fileMap.get("F1").meta.name}`);

  // 2) finance.capitalStructure "D/V" auto-scaling + Miles-Ezzell perpetuity (distressCostPv + auto-derived rU)
  const cs = await FinDeskTools.execute("finance", {
    kind: "capitalStructure",
    leveredBeta: 1.3, currentDebtToEquity: 0.5, targetDebtToEquity: 0.5, taxRate: 0.25, rf: 0.03, erp: 0.055, costOfDebt: 0.055,
    leverageGrid: [
      { "D/V": 0, costOfDebt: 0.045 },
      { "D/V": 0.2, costOfDebt: 0.05 },
      { "D/V": 0.4, costOfDebt: 0.065 },
    ],
    unleveredValue: 1200, debt: 400, taxShieldConvention: "constant_leverage", distressCostPv: 18,
  }, fctx);
  assert.deepEqual(cs.hamada.leverageGrid.map(r => r.debtWeightPct), [0, 20, 40]);
  const expectedBetaU = 1.3 / (1 + 0.75 * 0.5);
  const expectedRu = 0.03 + expectedBetaU * 0.055;
  const expectedPvTs = (0.25 * 400 * 0.055) / expectedRu;
  assert.ok(Math.abs(cs.apv.pvTaxShield - expectedPvTs) < 0.05, `Miles-Ezzell perpetuity PV(TS) expected ~${expectedPvTs.toFixed(2)}, got ${cs.apv.pvTaxShield}`);
  assert.ok(Math.abs(cs.apv.apvFirmValue - (1200 + expectedPvTs - 18)) < 0.1);
  assert.ok(cs.apv.taxShieldFormula);

  // 3) desk-harness.js Engine 12 [E8] backtick/CJK DOI handling (0 false positives on verified, pure ASCII catch on fabricated)
  const doiLedger = FinHarness.createFactLedger();
  doiLedger.record("papers", { query: "Petersen 2009" }, { items: [{ doi: "10.1093/rfs/hhn053", title: "Estimating Standard Errors", year: 2009 }] });
  const okDoi = FinHarness.auditDocument("参见 Petersen (2009)（`10.1093/rfs/hhn053`）与本文识别一致。", { factLedger: doiLedger });
  assert.equal(okDoi.passed, true, `Verified backtick/CJK DOI must pass cleanly, got ${JSON.stringify(okDoi.errors)}`);
  const badDoi = FinHarness.auditDocument("参见伪造文献（`10.1093/rfs/fake999`）与后续检验。", { factLedger: doiLedger });
  assert.equal(badDoi.passed, false);
  const e8Hit = badDoi.errors.find(e => e.ruleSub === "E8");
  assert.equal(e8Hit?.unverifiedDoi, "10.1093/rfs/fake999");

  // 4) desk-agent.js input-CSV non-hijack + ctx.modelRegistry (M1..M2) -> reg_table auto-emitting Entity/Time FE & SE/Cluster rows
  const panelRows = [];
  for (let i = 1; i <= 20; i++) {
    for (let t = 2018; t <= 2022; t++) {
      const treat = i <= 10 && t >= 2020 ? 1 : 0;
      const size = 5 + (i % 4) + 0.1 * (t - 2018);
      panelRows.push({ firm: `F${i}`, year: t, treat, size, y: 1.2 + 0.8 * treat + 0.3 * size + ((i * t) % 5) * 0.05 });
    }
  }
  const csvDs = await FinStore.fromDataset("fe2_event_returns.csv", { columns: ["firm", "year", "treat", "size", "y"], rows: panelRows, format: "CSV" });
  const agentFiles = new Map();
  let turn = 0;
  let capturedRegTable = null;
  const mockApi = {
    ready: Promise.resolve(),
    getStatus: () => ({ enabled: true, label: "w9b-fixture" }),
    parseLooseJSON: JSON.parse,
    async chat(messages) {
      turn++;
      if (turn === 1) {
        return { text: JSON.stringify({ type: "tool", name: "compare", args: { table: "T1", y: "y", x: "treat", controls: ["size"], entity: "firm", time: "year", cluster: ["firm", "year"] } }) };
      }
      if (turn === 2) {
        // Confirm model handles M1/M2 were surfaced in observation
        const lastObs = messages.at(-1)?.content || "";
        assert.match(lastObs, /M1/);
        return { text: JSON.stringify({ type: "tool", name: "reg_table", args: { models: ["M1", "M2", "M3"], style: "academic", output: "both" } }) };
      }
      if (turn === 3) {
        const lastObs = messages.at(-1)?.content || "";
        capturedRegTable = lastObs;
        return { text: JSON.stringify({ type: "answer", text: "基于 fe2_event_returns.csv 的双向聚类回归与三线表已核算完毕。" }) };
      }
      return { text: JSON.stringify({ type: "answer", text: "完成。" }) };
    },
  };
  const agentRes = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请读取附件 fe2_event_returns.csv，运行 compare 双向聚类固定效应并用 reg_table 输出学术三线表，直接回答即可。" }],
    tables: new Map([["T1", csvDs]]),
    files: agentFiles,
    signal: signal(),
    critic: "off",
    api: mockApi,
  });
  assert.equal(agentRes.files?.length || 0, 0, "Attached input CSV filename in prompt must NEVER hijack auto-deliverable .csv creation");
  assert.ok(capturedRegTable && capturedRegTable.includes("Entity FE") && capturedRegTable.includes("Time FE") && capturedRegTable.includes("Yes") && capturedRegTable.includes("No"), "reg_table must auto-emit Entity FE / Time FE Yes/No rows from modelRegistry");
  assert.ok(capturedRegTable.includes("Two-way") && capturedRegTable.includes("\\\\toprule"), "reg_table must auto-emit SE/Cluster row & booktabs LaTeX");

  // 5) desk-transform.js filter where plain-equality & operator-object shorthand
  const rawDs = await FinStore.fromDataset("ar3_filter.csv", {
    columns: ["firm", "is_finance", "revenue", "ind"],
    rows: [
      { firm: "A", is_finance: 0, revenue: 100, ind: "C39" },
      { firm: "B", is_finance: 1, revenue: 200, ind: "J66" },
      { firm: "C", is_finance: 0, revenue: -5, ind: "C39" },
      { firm: "D", is_finance: 0, revenue: 150, ind: "J67" },
      { firm: "E", is_finance: 0, revenue: 80, ind: "C38" },
    ],
    format: "CSV",
  });
  const tfCtx = makeCtx({ T1: rawDs });
  const tfOut = await FinDeskTools.execute("transform", {
    table: "T1",
    steps: [{ op: "filter", where: { is_finance: 0, revenue: { gt: 0 }, ind: { nin: ["J66", "J67"] } } }],
  }, tfCtx);
  const filteredDs = await FinStore.read(tfCtx.tables.get(tfOut.outputTable || tfCtx.outputs[0].id));
  assert.deepEqual(filteredDs.rows.map(r => r.firm), ["A", "E"]);
});

test("Wave9回归5：Harness v3.2(防schema污染与3/6次熔断/E2多列资产定价零误报/256批量与对象DCF-MA-Credit/HTTP402快速失败/数值时间排序/非平衡Bacon子窗)", async () => {
  // 1) desk-agent.js compactCallForEvent non-JSON summary (no fake chars/editsCount in args) + 3-strike pivot + 6-strike hard stop
  let calls = 0;
  let sawNonJsonCompact = false;
  let sawPivotAt3 = false;
  const seenHistoryAfterWrite = [];
  const loopRes = await FinDeskAgent.run({
    messages: [{ role: "user", text: "生成一份简短笔记并演示修订。" }],
    tables: new Map(),
    files: new Map(),
    signal: signal(),
    critic: "off",
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "w9d-circuit" }),
      parseLooseJSON: JSON.parse,
      async chat(messages) {
        calls++;
        const allTxt = messages.map(m => m.content).join("\n");
        if (calls >= 2) {
          seenHistoryAfterWrite.push(allTxt);
          if (/\[已执行工具\s*"write_file"/.test(allTxt)) sawNonJsonCompact = true;
          assert.ok(!/"args"\s*:\s*\{[^}]*"(?:chars|editsCount)"/.test(allTxt), "compactCallForEvent must NEVER inject fake chars/editsCount into tool args JSON");
        }
        if (/熔断|连续失败/.test(allTxt)) sawPivotAt3 = true;
        if (calls === 1) {
          return { text: JSON.stringify({ type: "tool", name: "write_file", args: { name: "note.md", format: "md", mode: "create", content: "# 笔记\n\n" + "内容段落。".repeat(220) } }) };
        }
        // Trigger consecutive identical patch failures until 6-strike hard break
        if (calls <= 10) {
          return { text: JSON.stringify({ type: "tool", name: "write_file", args: { file: "F1", mode: "patch", edits: [{ oldText: "完全不存在的文本片段_xyz", newText: "新文本" }] } }) };
        }
        return { text: JSON.stringify({ type: "answer", text: "已收尾。" }) };
      },
    },
  });
  assert.equal(sawNonJsonCompact, true, "Compacted write_file call must render as plain bracketed summary");
  assert.equal(sawPivotAt3, true, "3-strike circuit breaker must inject pivot directive");
  assert.ok(calls <= 9, `6-strike circuit breaker must stop runaway loop cleanly (calls=${calls})`);
  assert.ok(loopRes.text && loopRes.text.length > 0);

  // 2) desk-harness.js Engine 12 [E2] skipping non-coef Fama-MacBeth stat columns while catching fabricated coef
  const apLedger = FinHarness.createFactLedger();
  apLedger.record("asset_pricing", { kind: "famaMacBeth" }, {
    kind: "famaMacBeth",
    periodsUsed: 60,
    avgR2: 0.312,
    shankenFactor: 1.422,
    terms: [
      { name: "mkt", coef: 0.0085, se: 0.0031, t: 2.74, p: 0.008, stars: "***" },
      { name: "hml", coef: 0.0147, se: 0.0033, t: 4.45, p: 0.0001, stars: "***" },
    ],
  });
  const cleanFmDoc = `# Fama-MacBeth 风险溢价检验

| 因子 | 系数 (λ) | 年化(%) | FM SE | FM t | NW SE | NW t | Shanken SE | Shanken t | Shanken p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| mkt | 0.0085*** | 10.20% | 0.0031 | 2.74 | 0.0034 | 2.50 | 0.0037 | 2.30 | 0.025 |
| hml | 0.0147*** | 17.64% | 0.0033 | 4.45 | 0.0035 | 4.20 | 0.0039 | 3.77 | 0.0004 |
| Observations | 60 | | | | | | | | |
| 平均 R² | 0.312 | | | | | | | | |

注：括号外为月度风险溢价，Shanken 修正因子 1.422，*** p<0.01, ** p<0.05, * p<0.1。
`;
  const cleanFmAudit = FinHarness.auditDocument(cleanFmDoc, { factLedger: apLedger, userQuestion: "FM检验" });
  assert.equal(cleanFmAudit.passed, true, `Clean multi-column FM table must have 0 false [E2] errors, got ${JSON.stringify(cleanFmAudit.errors)}`);

  const fakeFmDoc = cleanFmDoc.replace("0.0147***", "0.0999***");
  const fakeFmAudit = FinHarness.auditDocument(fakeFmDoc, { factLedger: apLedger, userQuestion: "FM检验" });
  assert.equal(fakeFmAudit.passed, false);
  assert.ok(fakeFmAudit.errors.some(e => e.ruleSub === "E2"), "Fabricated coefficient in FM table must still be caught by [E2]");

  // 3) desk-tools.js: 256-expr calculate, object-array dcf.cashflows, ma.totalConsideration, nested credit.{altman,merton}
  const ctx = makeCtx({});
  const dcfPlain = await FinDeskTools.execute("finance", { kind: "dcf", cashflows: [100, 115, 130], rate: 0.09, terminalGrowth: 0.025 }, ctx);
  const dcfObj = await FinDeskTools.execute("finance", { kind: "dcf", cashflows: [{ year: 1, ufcf: 100 }, { year: 2, fcf: 115 }, { year: 3, value: 130 }], rate: 0.09, terminalGrowth: 0.025 }, ctx);
  assert.equal(dcfObj.enterpriseValue, dcfPlain.enterpriseValue);

  const maAlias = await FinDeskTools.execute("finance", {
    kind: "ma", acquirerNetIncome: 100, acquirerShares: 50, acquirerPrice: 30,
    targetNetIncome: 20, totalConsideration: 400, cashAmount: 200, cashRate: 0.02, stockAmount: 200, taxRate: 0.25,
  }, ctx);
  assert.equal(maAlias.offerValue, 400);
  assert.ok(Number.isFinite(maAlias.proFormaEps));

  const crNested = await FinDeskTools.execute("finance", {
    kind: "credit",
    altman: { variant: "em", workingCapital: 120, retainedEarnings: 240, ebit: 130, totalAssets: 1000, totalLiabilities: 380, equity: 620, revenue: 800 },
    merton: { assetValue: 1000, debtFace: 600, assetVol: 0.25, rate: 0.03, assetDrift: 0.07, years: 1 },
  }, ctx);
  assert.ok(crNested.altman.zDoublePrimeEm.zScore > 5.85);
  assert.ok(crNested.merton && Number.isFinite(crNested.merton.pdRiskNeutralPct));

  // 4) api.js + server.mjs HTTP 402 Insufficient Balance fail-fast pass-through
  const origFetch = globalThis.fetch;
  const origActive = FinAPI.getActiveProfile()?.id || null;
  let fetchCount = 0;
  try {
    globalThis.fetch = async () => {
      fetchCount++;
      return new Response(JSON.stringify({ error: { message: "Insufficient Balance" } }), {
        status: 402,
        headers: { "content-type": "application/json" },
      });
    };
    FinAPI.upsertProfile({ id: "w9d-402-test", label: "402-test", baseUrl: "https://api.example.invalid/v1", apiKey: "test-key", model: "test-model" });
    FinAPI.setActive("w9d-402-test");
    let caught402 = null;
    try {
      await FinAPI.chat([{ role: "user", content: "ping" }], { signal: signal() });
    } catch (e) { caught402 = e; }
    assert.ok(caught402, "FinAPI.chat must reject on HTTP 402");
    assert.equal(caught402.status, 402);
    assert.equal(caught402.code, "INSUFFICIENT_BALANCE");
    assert.equal(caught402.retryable, false);
    assert.equal(fetchCount, 1, "HTTP 402 must fail fast in 1 attempt without retrying");
  } finally {
    globalThis.fetch = origFetch;
    FinAPI.removeProfile("w9d-402-test");
    if (origActive) FinAPI.setActive(origActive);
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const serverSrc = await readFile(path.join(here, "server.mjs"), "utf8");
  assert.ok(serverSrc.includes("function proxyErrorStatus") && serverSrc.includes("402") && serverSrc.includes("余额不足"));

  // 5) analytics.js compareTimeKey chronological invariance on shuffled integer day = 1..120
  let s = 9001;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rn = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  const orderedRows = [];
  let h = 0.0002, x = 50, e = 0;
  for (let d = 1; d <= 120; d++) {
    const ret = Math.sqrt(h) * rn();
    h = 0.00001 + 0.1 * ret * ret + 0.85 * h;
    x += rn();
    e = 0.5 * e + rn() * 0.35;
    orderedRows.push({ day: d, ret, y: 3 + 1.4 * x + e, x });
  }
  const shuffledRows = orderedRows.slice().sort((a, b) => String(a.day).localeCompare(String(b.day)));
  const dsOrd = await FinStore.fromDataset("ts_ord.csv", { columns: ["day", "ret", "y", "x"], rows: orderedRows, format: "CSV" });
  const dsShuf = await FinStore.fromDataset("ts_shuf.csv", { columns: ["day", "ret", "y", "x"], rows: shuffledRows, format: "CSV" });
  const cOrd = await FinDeskTools.execute("robustness", { table: "T1", kind: "cointegration", y: "y", x: "x", time: "day" }, makeCtx({ T1: dsOrd }));
  const cShuf = await FinDeskTools.execute("robustness", { table: "T1", kind: "cointegration", y: "y", x: "x", time: "day" }, makeCtx({ T1: dsShuf }));
  assert.ok(Math.abs(cOrd.egTest.tauStat - cShuf.egTest.tauStat) < 1e-10, "Shuffled integer day column must yield identical Engle-Granger tau");
  const gOrd = await FinDeskTools.execute("robustness", { table: "T1", kind: "garch", y: "ret", time: "day" }, makeCtx({ T1: dsOrd }));
  const gShuf = await FinDeskTools.execute("robustness", { table: "T1", kind: "garch", y: "ret", time: "day" }, makeCtx({ T1: dsShuf }));
  assert.ok(Math.abs(gOrd.persistence - gShuf.persistence) < 1e-8, "Shuffled integer day column must yield identical GARCH(1,1) persistence");

  // 6) analytics.js staggeredDid(estimator: "bacon") automatic maximal contiguous balanced sub-window on unbalanced panel
  const unbalRows = [];
  // 0 firms cover all years 2010..2020, but 15 firms cover contiguous staggered window 2014..2018 (cohorts 2016, 2017, never)
  for (let i = 1; i <= 15; i++) {
    const g = i <= 5 ? 2016 : i <= 10 ? 2017 : 0;
    const minY = i % 2 === 0 ? 2010 : 2014;
    const maxY = i % 2 === 0 ? 2018 : 2020;
    for (let yr = minY; yr <= maxY; yr++) {
      const treat = g > 0 && yr >= g ? 1 : 0;
      unbalRows.push({ firm: `U${i}`, year: yr, treat, y: 1 + 0.2 * i + 0.1 * (yr - 2010) + (g === 2016 ? 1.5 : 2.5) * treat + ((i * yr) % 5) * 0.05 });
    }
  }
  const unbalDs = await FinStore.fromDataset("unbal_bacon.csv", { columns: ["firm", "year", "treat", "y"], rows: unbalRows, format: "CSV" });
  const baconSub = await FinDeskTools.execute("robustness", { table: "T1", kind: "bacon", y: "y", entity: "firm", time: "year", treatment: "treat" }, makeCtx({ T1: unbalDs }));
  assert.equal(baconSub.usedSubWindow, true);
  assert.equal(baconSub.balancedWindow.length, 2);
  assert.ok(baconSub.balancedUnits >= 15 && baconSub.balancedPeriods >= 4);
  assert.ok(Math.abs(baconSub.weightedSumCheck - baconSub.twfeBeta) < 1e-10, `Bacon sub-window identity must hold to 1e-10, gap=${Math.abs(baconSub.weightedSumCheck - baconSub.twfeBeta)}`);
  assert.ok(Math.abs(baconSub.totalWeightCheck - 1) < 1e-10);

  // 7) ui.js Wave 9E academic significance-star legend preservation + bold & XSS guard
  const proseStars = FinUI.renderProse("注：*** p<0.01, ** p<0.05, * p<0.1；系数 0.612*** 与 **核心结论**（含 <script>alert(1)</script>）。");
  assert.ok(proseStars.includes("*** p&lt;0.01") && proseStars.includes("** p&lt;0.05") && proseStars.includes("* p&lt;0.1"), `Star legends must stay intact: ${proseStars}`);
  assert.ok(proseStars.includes("<strong>核心结论</strong>"), `Genuine bold must still render: ${proseStars}`);
  assert.ok(proseStars.includes("0.612<sup>") && !/<script>/i.test(proseStars), `Numeric stars & XSS escaping must stay intact: ${proseStars}`);
});

test("Wave10回归1：皇冠计量引擎(Sharp/Fuzzy RDD+McCrary/合成控制+安慰剂/Logit-Probit-PPML+AME+reg_table)与带实算公式的投行Excel(.xlsx)", async () => {
  let s = 104242;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const randn = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());

  // 1) Sharp & Fuzzy RDD + Multi-Bandwidth Sensitivity + McCrary clean vs bunched manipulation test
  const rddRows = [], bunchedRows = [];
  for (let i = 0; i < 800; i++) {
    const x = (rand() - 0.5) * 6;
    const above = x >= 0 ? 1 : 0;
    const d = rand() < (above ? 0.8 : 0.2) ? 1 : 0;
    const ySharp = 2.0 + 0.7 * x + 3.0 * above + 0.55 * randn();
    const yFuzzy = 2.0 + 0.7 * x + 3.0 * d + 0.55 * randn();
    rddRows.push({ x, d, ySharp, yFuzzy });
    // Bunched running variable with massive artificial pile-up right above cutoff 0
    const xb = i < 180 ? rand() * 0.25 : x;
    bunchedRows.push({ x: xb, ySharp: 2.0 + 0.7 * xb + 3.0 * (xb >= 0 ? 1 : 0) + 0.55 * randn() });
  }
  const rddDs = await FinStore.fromDataset("w10_rdd.csv", { columns: ["x", "d", "ySharp", "yFuzzy"], rows: rddRows, format: "CSV" });
  const bunchDs = await FinStore.fromDataset("w10_rdd_bunch.csv", { columns: ["x", "ySharp"], rows: bunchedRows, format: "CSV" });

  const rddSharp = await FinDeskTools.execute("robustness", { table: "T1", kind: "rdd", y: "ySharp", x: "x", cutoff: 0 }, makeCtx({ T1: rddDs }));
  assert.ok(Math.abs(rddSharp.tau - 3.0) < 0.45, `Sharp RDD tau expected ~3.0, got ${rddSharp.tau}`);
  assert.equal(rddSharp.bandwidthSensitivity.length, 5);
  assert.equal(rddSharp.manipulationTest.passesNoManipulation, true);

  const rddFuzzy = await FinDeskTools.execute("robustness", { table: "T1", kind: "rdd", y: "yFuzzy", x: "x", treatment: "d", cutoff: 0 }, makeCtx({ T1: rddDs }));
  assert.equal(rddFuzzy.design, "fuzzy");
  assert.ok(Math.abs(rddFuzzy.tau - 3.0) < 0.75 && rddFuzzy.firstStageF > 15);

  const rddBunch = await FinDeskTools.execute("robustness", { table: "T1", kind: "rdd", y: "ySharp", x: "x", cutoff: 0 }, makeCtx({ T1: bunchDs }));
  assert.equal(rddBunch.manipulationTest.passesNoManipulation, false, "McCrary test must reject artificially bunched cutoff");

  // 2) Synthetic Control Method: simplex weights sum=1, ATT ~4.0, In-Space Placebo Permutation p-value
  const scmRows = [];
  for (let u = 0; u <= 8; u++) {
    const base = 10 + u * 1.5;
    const slope = 0.4 + (u % 3) * 0.2;
    for (let t = 2010; t <= 2021; t++) {
      const trt = u === 0 && t >= 2018 ? 4.0 : 0;
      const y = (u === 0 ? 13.75 : base) + (u === 0 ? 0.55 : slope) * (t - 2010) + Math.sin(t) * 0.5 + trt + 0.06 * randn();
      scmRows.push({ unit: `U${u}`, year: t, y });
    }
  }
  const scmDs = await FinStore.fromDataset("w10_scm.csv", { columns: ["unit", "year", "y"], rows: scmRows, format: "CSV" });
  const scmOut = await FinDeskTools.execute("robustness", { table: "T1", kind: "synth", y: "y", entity: "unit", time: "year", treatedUnit: "U0", treatmentTime: 2018 }, makeCtx({ T1: scmDs }));
  const wSum = scmOut.weights.reduce((acc, w) => acc + w.weight, 0);
  assert.ok(Math.abs(wSum - 1.0) < 1e-6 && scmOut.weights.every(w => w.weight >= -1e-9));
  assert.ok(Math.abs(scmOut.att - 4.0) < 0.35 && scmOut.mspeRatio > 10);
  assert.ok(scmOut.placeboTest.pValue > 0 && scmOut.placeboTest.pValue <= 0.2 && scmOut.placeboTest.rank === 1);

  // 3) Logit, Probit & PPML + AME/MEM + Pseudo-R² + ROC-AUC + reg_table Markdown & booktabs LaTeX
  const glmRows = [];
  for (let i = 0; i < 800; i++) {
    const x1 = randn(), x2 = randn();
    const p = 1 / (1 + Math.exp(-(-0.2 + 1.5 * x1 - 0.8 * x2)));
    const yBin = rand() < p ? 1 : 0;
    const yPos = rand() < 0.25 ? 0 : Math.exp(0.4 + 0.75 * x1 - 0.35 * x2 + 0.2 * randn());
    glmRows.push({ x1, x2, yBin, yPos });
  }
  const glmDs = await FinStore.fromDataset("w10_glm.csv", { columns: ["x1", "x2", "yBin", "yPos"], rows: glmRows, format: "CSV" });
  const glmCtx = makeCtx({ T1: glmDs });
  const mLogit = await FinDeskTools.execute("estimate", { table: "T1", model: "logit", y: "yBin", x: "x1", controls: ["x2"] }, glmCtx);
  const mProbit = await FinDeskTools.execute("estimate", { table: "T1", model: "probit", y: "yBin", x: "x1", controls: ["x2"] }, glmCtx);
  const mPpml = await FinDeskTools.execute("estimate", { table: "T1", model: "ppml", y: "yPos", x: "x1", controls: ["x2"] }, glmCtx);

  assert.equal(mLogit.models[0].model, "logit");
  assert.ok(mLogit.models[0].rocAuc > 0.80 && mLogit.models[0].pseudoR2 > 0.20 && mLogit.models[0].ame > 0.15);
  assert.ok(mProbit.models[0].rocAuc > 0.80 && mProbit.models[0].pseudoR2 > 0.20);
  const ppmlX1 = mPpml.models[0].terms.find(t => t.name === "x1");
  assert.ok(ppmlX1 && Math.abs(ppmlX1.coef - 0.75) < 0.2);

  const rtGlm = await FinDeskTools.execute("reg_table", { models: [mLogit.models[0], mProbit.models[0], mPpml.models[0]], output: "both" }, glmCtx);
  assert.ok(rtGlm.markdown.includes("Pseudo R²") && rtGlm.markdown.includes("ROC-AUC"));
  assert.ok(rtGlm.latex.includes("\\toprule") && rtGlm.latex.includes("Pseudo"));

  // 4) Live-Formula Institutional Excel (.xlsx) + buildModelSheets (threeStatement / dcf / capitalBudgeting) + FinData.parseXLSX round-trip
  const ts3 = await FinDeskTools.execute("finance", {
    kind: "threeStatement", years: 3,
    base: { revenue: 1000, cash: 120, receivables: 150, inventory: 100, ppe: 500, otherAssets: 80, payables: 110, debt: 300, otherLiabilities: 40, equity: 500 },
    assumptions: { revenueGrowth: 0.1, cogsPct: 0.6, sgaPct: 0.15, daPctOfRev: 0.05, capexPctOfRev: 0.07, dsoDays: 55, dioDays: 60, dpoDays: 65, taxRate: 0.25, interestRate: 0.05, useAvgBalanceInterest: true, dividendPayoutPct: 0.2, minCash: 50, autoSweepRevolver: true },
  }, glmCtx);
  const dcf = await FinDeskTools.execute("finance", { kind: "dcf", cashflows: [100, 112, 125], rate: 0.09, terminalGrowth: 0.025, netDebt: 150, shares: 100 }, glmCtx);
  const cb = await FinDeskTools.execute("finance", { kind: "capitalBudgeting", cashflows: [-100, 40, 50, 60], rate: 0.10, financeRate: 0.08, reinvestRate: 0.10 }, glmCtx);

  for (const [kind, res] of [["threeStatement", ts3], ["dcf", dcf], ["capitalBudgeting", cb]]) {
    const sheets = FinFiles.buildModelSheets(kind, res);
    assert.ok(Array.isArray(sheets) && sheets.length >= 1, `buildModelSheets(${kind}) must return sheets`);
    const bytes = FinFiles.exportXlsx(sheets);
    const rawXml = Buffer.from(bytes).toString("latin1");
    assert.ok(rawXml.includes("<f>"), `${kind} XLSX must contain real OOXML <f> formulas`);
    assert.ok(rawXml.includes('fullCalcOnLoad="1"'), `${kind} XLSX must include calcPr fullCalcOnLoad="1"`);
    assert.ok(rawXml.includes('state="frozen"'), `${kind} XLSX must freeze header row`);
    const parsed = await FinData.parseXLSX(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    assert.ok(parsed.columns.length >= 2 && parsed.rows.length >= 2, `${kind} XLSX must round-trip cleanly via FinData.parseXLSX`);
  }
});

test("Wave10回归2：蒙特卡洛4模式/OpenAlex+Crossref双文献源/16技能/FactLedger v3.3+stats/12行engineReport与Dossier遥测", async () => {
  const ctx = makeCtx({});

  // 1) finance.monteCarlo: 4 modes (option ≈ BS + seed repeatability, snowball 100% prob sum, dcf, portfolio)
  const mcCall1 = await FinDeskTools.execute("finance", { kind: "monteCarlo", mode: "option", payoff: "european_call", spot: 100, strike: 100, rate: 0.03, vol: 0.25, years: 1, paths: 5000, seed: 42 }, ctx);
  const mcCall2 = await FinDeskTools.execute("finance", { kind: "monteCarlo", mode: "option", payoff: "european_call", spot: 100, strike: 100, rate: 0.03, vol: 0.25, years: 1, paths: 5000, seed: 42 }, ctx);
  const bsRef = await FinDeskTools.execute("finance", { kind: "option", type: "call", spot: 100, strike: 100, rate: 0.03, vol: 0.25, years: 1 }, ctx);
  assert.equal(mcCall1.fairPrice, mcCall2.fairPrice, "Seeded Monte Carlo must be 100% repeatable");
  assert.ok(Math.abs(mcCall1.fairPrice - bsRef.price) <= 3.0 * mcCall1.mcStandardError, `MC call ${mcCall1.fairPrice} must match BS ${bsRef.price} within 3*SE (${mcCall1.mcStandardError})`);

  const mcSnow = await FinDeskTools.execute("finance", { kind: "monteCarlo", mode: "snowball", spot: 100, rate: 0.025, vol: 0.25, years: 1, knockOutPct: 103, knockInPct: 80, couponRate: 0.14, paths: 2000, seed: 7 }, ctx);
  assert.ok(Math.abs(mcSnow.probabilitySumPct - 100) < 0.05 && Number.isFinite(mcSnow.cvar95Pct) && Number.isFinite(mcSnow.fairPrice));

  const mcDcf = await FinDeskTools.execute("finance", { kind: "monteCarlo", mode: "dcf", baseRevenue: 1000, years: 5, growthMean: 0.10, growthStd: 0.03, ebitMarginMean: 0.20, ebitMarginStd: 0.02, taxRate: 0.25, daPct: 0.04, capexPct: 0.06, nwcPct: 0.02, waccMean: 0.09, waccStd: 0.01, terminalGrowthMean: 0.025, terminalGrowthStd: 0.005, netDebt: 100, shares: 100, currentPrice: 12, paths: 1000, seed: 42 }, ctx);
  assert.ok(mcDcf.pricePerShare.p10 < mcDcf.pricePerShare.median && mcDcf.pricePerShare.median < mcDcf.pricePerShare.p90 && Number.isFinite(mcDcf.probUpsidePct));

  const mcPort = await FinDeskTools.execute("finance", { kind: "monteCarlo", mode: "portfolio", initialValue: 1000000, weights: [0.6, 0.4], expectedReturns: [0.10, 0.04], volatilities: [0.22, 0.06], corrMatrix: [[1, -0.2], [-0.2, 1]], years: 1, paths: 2000, seed: 42 }, ctx);
  assert.ok(mcPort.cvar95 >= mcPort.var95 && mcPort.histogram.length === 10);

  // 2) Dual Academic Literature Engine (OpenAlex + Crossref merge & single-source fallback)
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("api.openalex.org")) {
        return new Response(JSON.stringify({
          results: [{
            doi: "https://doi.org/10.1093/rfs/hhn053",
            display_name: "Estimating Standard Errors in Finance Panel Data Sets",
            publication_year: 2009,
            cited_by_count: 14500,
            primary_location: { source: { display_name: "Review of Financial Studies" } },
            open_access: { oa_url: "https://academic.oup.com/rfs/article/22/1/435/1585940" },
            authorships: [{ author: { display_name: "Mitchell A. Petersen" } }],
            abstract_inverted_index: { Standard: [0], errors: [1], in: [2], finance: [3], panel: [4], data: [5] },
          }],
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({
        message: {
          items: [{
            DOI: "10.1093/rfs/hhn053",
            title: ["Estimating Standard Errors in Finance Panel Data Sets"],
            author: [{ given: "Mitchell A.", family: "Petersen" }],
            published: { "date-parts": [[2009]] },
            "container-title": ["Review of Financial Studies"],
            "is-referenced-by-count": 9965,
          }],
        },
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const dualRes = await FinDeskTools.execute("papers", { query: "Petersen 2009", count: 3, sort: "cited" }, ctx);
    assert.equal(dualRes.items.length, 1, "Duplicate DOI across OpenAlex & Crossref must deduplicate to 1 record");
    assert.equal(dualRes.items[0].citedByCount, 14500);
    assert.ok(dualRes.items[0].abstract.includes("Standard errors in finance panel data"));
    assert.ok(dualRes.items[0].oaUrl.includes("academic.oup.com"));

    // Graceful single-source fallback when OpenAlex returns 429
    globalThis.fetch = async (url) => {
      if (String(url).includes("api.openalex.org")) return new Response("rate limited", { status: 429 });
      return new Response(JSON.stringify({
        message: { items: [{ DOI: "10.1016/j.jeconom.2020.12.001", title: ["Difference-in-Differences with multiple time periods"], published: { "date-parts": [[2021]] }, "is-referenced-by-count": 4200 }] },
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const fbRes = await FinDeskTools.execute("papers", { query: "Callaway Sant Anna 2021" }, ctx);
    assert.equal(fbRes.items.length, 1);
    assert.equal(fbRes.items[0].doi, "10.1016/j.jeconom.2020.12.001");
  } finally {
    globalThis.fetch = origFetch;
  }

  // 3) 16-Skill routing, FactLedger v3.3 + stats(), 12-row engineReport & finish().audit Dossier telemetry
  const routedRdd = FinSkills.routeSkills("请用断点回归 RDD 与合成控制和 PPML 完成论文检验");
  assert.ok(routedRdd.active.some(s => s.id === "econ-rdd-synth"));
  const routedMc = FinSkills.routeSkills("请做蒙特卡洛模拟并交付带动态公式的投行建模 Excel 工作簿");
  assert.ok(routedMc.active.some(s => s.id === "quant-montecarlo-excel"));

  const ledger = FinHarness.createFactLedger();
  ledger.record("finance", { kind: "monteCarlo" }, mcCall1);
  ledger.record("papers", { query: "Petersen" }, { items: [{ doi: "10.1093/rfs/hhn053", title: "SE", year: 2009, citedByCount: 14500, oaUrl: "https://academic.oup.com/rfs/article/22/1/435/1585940" }] });
  const stats = ledger.stats();
  assert.equal(stats.computations, 1);
  assert.equal(stats.verifiedDois, 1);
  assert.ok(stats.verifiedUrls >= 1);

  const aud = FinHarness.auditDocument("# 结论\n\n核验完成。", { factLedger: ledger });
  assert.equal(aud.engineReport.length, 14);
  assert.ok(aud.engineReport.every(r => r.rule && r.label && ["pass", "warn", "fail"].includes(r.status)));

  // End-to-end FinDeskAgent.run surfacing rich Verification Dossier telemetry (engineReport + ledgerStats + persona)
  let turn = 0;
  const agentOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "用蒙特卡洛模拟欧式看涨期权并交付简明报告。" }],
    tables: new Map(),
    files: new Map(),
    signal: signal(),
    critic: "off",
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "w10-dossier" }),
      parseLooseJSON: JSON.parse,
      async chat() {
        turn++;
        if (turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "finance", args: { kind: "monteCarlo", mode: "option", payoff: "european_call", spot: 100, strike: 100, rate: 0.03, vol: 0.25, years: 1, paths: 1000, seed: 42 } }) };
        }
        return { text: JSON.stringify({ type: "answer", text: "# 蒙特卡洛欧式期权定价与风险分析\n\n" + "经 1,000 条确定性路径蒙特卡洛模拟，标的现货 100 元、行权价 100 元、期限 1 年、波动率 25%、无风险利率 3% 的欧式看涨期权理论公允价值约 11.32 元，标准误收敛且与 Black-Scholes 解析解一致。分布区间、95% 置信带及 VaR 指标均已入账核验。".repeat(4) }) };
      },
    },
  });
  assert.ok(agentOut.audit && Array.isArray(agentOut.audit.engineReport) && agentOut.audit.engineReport.length === 14);
  assert.ok(agentOut.audit.ledgerStats && agentOut.audit.ledgerStats.computations === 1);
  assert.equal(agentOut.audit.passed, true);
});

test("Wave11回归1：VAR(p) 稳定性/Cholesky IRF/FEVD/Granger、Quantile 异方差与交叉预警、Cox PH+reg_table、LBO/M&A/FootballField 动态公式 Excel 与 Overleaf LaTeX 编译", async () => {
  // 1) Stable bivariate VAR(p): stability check, Cholesky IRF w/ CI bands, FEVD 100% row sums, Granger causality
  const rowsVar = [];
  let y1 = 1.0, y2 = 0.5;
  for (let t = 0; t < 80; t++) {
    const e1 = Math.sin(t * 1.7) * 0.25 + Math.cos(t * 2.3) * 0.15;
    const e2 = Math.cos(t * 1.3) * 0.25 - Math.sin(t * 3.1) * 0.15;
    const ny1 = 0.45 * y1 + 0.22 * y2 + e1;
    const ny2 = 0.18 * y1 + 0.35 * y2 + e2;
    rowsVar.push([t, Number(ny1.toFixed(5)), Number(ny2.toFixed(5))]);
    y1 = ny1; y2 = ny2;
  }
  const tVar = await makeTable("var_stable.csv", ["t", "y1", "y2"], rowsVar);
  const vStable = await FinDeskTools.execute("robustness", { kind: "var", table: "T1", vars: ["y1", "y2"], maxLags: 3, horizon: 8, bootstrapRuns: 20 }, makeCtx({ T1: tVar }));
  assert.equal(vStable.isStable, true, "Stationary VAR DGP must pass companion-matrix stability");
  assert.ok(vStable.maxEigenModulus > 0 && vStable.maxEigenModulus < 1, `Expected maxEigenModulus < 1, got ${vStable.maxEigenModulus}`);
  assert.ok(vStable.lags >= 1 && vStable.lags <= 3);
  assert.ok(vStable.irf?.y1?.y1?.length === 9 && Number.isFinite(vStable.irf.y1.y1[0].lo95) && Number.isFinite(vStable.irf.y1.y1[0].hi95));
  assert.ok(Array.isArray(vStable.fevd) && vStable.fevd.length === 9);
  for (const hRow of vStable.fevd) {
    for (const vName of ["y1", "y2"]) {
      const sumPct = Object.values(hRow.sharesPct[vName]).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(sumPct - 100) < 1e-4, `FEVD shares at h=${hRow.horizon} for ${vName} must sum to 100%, got ${sumPct}`);
    }
  }
  assert.ok(Array.isArray(vStable.grangerCausality) && vStable.grangerCausality.length === 2);
  assert.ok(vStable.grangerCausality.every(g => Number.isFinite(g.fStat) && Number.isFinite(g.pValue)));

  // Unstable explosive VAR(1) DGP must be flagged isStable === false with maxEigenModulus >= 1
  const rowsUnstable = [];
  let u1 = 1.0, u2 = 0.5;
  for (let t = 0; t < 40; t++) {
    const nu1 = 1.04 * u1 + 0.02 * u2 + Math.sin(t) * 0.05;
    const nu2 = 0.01 * u1 + 1.03 * u2 + Math.cos(t) * 0.05;
    rowsUnstable.push([t, Number(nu1.toFixed(5)), Number(nu2.toFixed(5))]);
    u1 = nu1; u2 = nu2;
  }
  const tUnstable = await makeTable("var_unstable.csv", ["t", "u1", "u2"], rowsUnstable);
  const vUnstable = await FinDeskTools.execute("robustness", { kind: "var", table: "T1", vars: ["u1", "u2"], lags: 1, horizon: 4, bootRuns: 10 }, makeCtx({ T1: tUnstable }));
  assert.equal(vUnstable.isStable, false);
  assert.ok(vUnstable.maxEigenModulus >= 1, `Explosive VAR must report maxEigenModulus >= 1, got ${vUnstable.maxEigenModulus}`);

  // 2) Quantile Regression (tau = 0.1, 0.5, 0.9): heteroskedastic slope monotonicity & crossing diagnostic
  const rowsQ = [];
  for (let i = 1; i <= 120; i++) {
    const x = ((i % 20) + 1) * 0.2;
    const noise = Math.sin(i * 1.9) * (0.2 + 0.8 * x);
    const y = 2 + 1.8 * x + noise;
    rowsQ.push([Number(x.toFixed(4)), Number(y.toFixed(4))]);
  }
  const tQ = await makeTable("quantile_het.csv", ["x", "y"], rowsQ);
  const qRes = await FinDeskTools.execute("estimate", { model: "quantile", table: "T1", y: "y", x: "x", tau: [0.1, 0.5, 0.9], bootRuns: 25 }, makeCtx({ T1: tQ }));
  assert.equal(qRes.models.length, 3);
  const [b10, b50, b90] = qRes.models.map(m => m.coefficient);
  assert.ok(b10 < b50 && b50 < b90, `Heteroskedastic QR slopes should increase across tau (0.1/0.5/0.9), got [${b10}, ${b50}, ${b90}]`);
  assert.equal(typeof qRes.crossingWarning, "boolean");
  assert.equal(qRes.crossingWarning, false);

  // 3) Cox Proportional Hazards (Breslow partial MLE) + reg_table Markdown & booktabs LaTeX
  const rowsCox = [];
  for (let i = 1; i <= 120; i++) {
    const x = (i % 10 - 4.5) * 0.35;
    const z = ((i * 7) % 11 - 5) * 0.12;
    const hazard = Math.exp(0.75 * x - 0.25 * z);
    const u = ((i * 37) % 97 + 1) / 98;
    const rawT = -Math.log(u) / hazard;
    const cens = 1.8;
    rowsCox.push([Number(Math.min(rawT, cens).toFixed(4)), rawT <= cens ? 1 : 0, Number(x.toFixed(4)), Number(z.toFixed(4))]);
  }
  const tCox = await makeTable("cox_surv.csv", ["dur", "evt", "x", "z"], rowsCox);
  const ctxCox = makeCtx({ T1: tCox });
  const coxRes = await FinDeskTools.execute("estimate", { model: "cox", table: "T1", duration: "dur", event: "evt", x: "x", controls: ["z"] }, ctxCox);
  assert.equal(coxRes.converged, true);
  assert.ok(Math.abs(coxRes.xTerm.coef - 0.75) < 0.25, `Cox beta should recover ~0.75, got ${coxRes.xTerm.coef}`);
  assert.ok(Math.abs(coxRes.hazardRatio - Math.exp(coxRes.xTerm.coef)) < 1e-6, "Hazard Ratio must equal exp(beta)");
  assert.ok(coxRes.cIndex > 0.65 && coxRes.cIndex <= 1.0, `Expected Harrell C-Index > 0.65, got ${coxRes.cIndex}`);
  const rtCox = await FinDeskTools.execute("reg_table", { models: coxRes.models, format: "both" }, ctxCox);
  assert.ok(rtCox.markdown.includes("Cox PH") && rtCox.markdown.includes("Harrell's C-Index"));
  assert.ok(rtCox.latex.includes("\\toprule") && rtCox.latex.includes("Harrell's C-Index"));

  // 4) FinFiles.buildModelSheets for lbo, ma, footballField -> live OOXML <f> formulas + fullCalcOnLoad + frozen panes + parseXLSX round-trip
  const emptyCtx = makeCtx({});
  const lboOut = await FinDeskTools.execute("finance", {
    kind: "lbo", entryEv: 1000, entryEbitda: 100, debtMultiple: 5.0, debtRate: 0.07,
    ebitdaGrowth: 0.08, exitMultiple: 10.5, years: 5, taxRate: 0.25, capexPctEbitda: 0.15, daPctEbitda: 0.12,
  }, emptyCtx);
  const maOut = await FinDeskTools.execute("finance", {
    kind: "ma", acquirerEps: 4.5, acquirerShares: 200, acquirerPrice: 90,
    targetEps: 2.4, targetShares: 80, targetPrice: 40, offerPrice: 50,
    cashPct: 0.4, stockPct: 0.4, debtPct: 0.2, debtRate: 0.06, cashYield: 0.03, taxRate: 0.25,
    preTaxSynergy: 80, synergyPhaseIn: [0.25, 0.75, 1.0],
    targetBookEquity: 2200, intangibleWriteUp: 600, intangibleUsefulLife: 10, includePpaAmort: true,
    acquirerRevenue: 12000, targetRevenue: 3000, acquirerEbitda: 2400, targetEbitda: 650, acquirerNetIncome: 900, targetNetIncome: 192,
  }, emptyCtx);
  const ffOut = await FinDeskTools.execute("finance", {
    kind: "footballField", currentPrice: 52, shares: 100,
    methods: [
      { name: "DCF (WACC 8-10%)", low: 48, high: 64, mid: 56 },
      { name: "Trading Comps", low: 45, high: 58, mid: 51.5 },
      { name: "Precedent Transactions", low: 54, high: 68, mid: 61 },
    ],
  }, emptyCtx);

  for (const [tag, sheets, expectedSheetNames] of [
    ["lbo", FinFiles.buildModelSheets("lbo", lboOut), ["Sources_Uses_Returns", "Debt_Waterfall"]],
    ["ma", FinFiles.buildModelSheets("ma", maOut), ["Deal_Assumptions_EPS", "PPA_Goodwill_Schedule"]],
    ["footballField", FinFiles.buildModelSheets("footballField", ffOut), ["Football_Field"]],
  ]) {
    assert.deepEqual(sheets.map(s => s.name), expectedSheetNames, `${tag} model sheet names mismatch`);
    const bytes = FinFiles.exportXlsx(sheets);
    const latin = Buffer.from(bytes).toString("latin1");
    assert.ok(latin.includes("<f>"), `${tag} xlsx must contain live OOXML <f> formulas`);
    assert.ok(latin.includes('fullCalcOnLoad="1"'), `${tag} xlsx must set calcPr fullCalcOnLoad="1"`);
    assert.ok(latin.includes('state="frozen"'), `${tag} xlsx must freeze header panes`);
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const parsed = await FinData.parseXLSX(ab);
    assert.ok(parsed && Array.isArray(parsed.rows) && parsed.rows.length >= 5, `${tag} xlsx must round-trip cleanly via FinData.parseXLSX`);
  }

  // 5) FinFiles.exportLatex -> Overleaf-ready .tex with booktabs + threeparttable & unmangled significance stars
  const tex = FinFiles.exportLatex("# 实证检验报告\n\n| Variable | (1) Cox PH |\n|---|---|\n| x | 0.754*** |\n|  | (0.113) |\n\nNote: *** p<0.01, ** p<0.05, * p<0.1.", { title: "实证检验报告", author: "Findex" });
  assert.ok(tex.includes("\\documentclass[11pt]{article}"));
  assert.ok(tex.includes("booktabs,threeparttable"));
  assert.ok(tex.includes("\\begin{document}") && tex.includes("\\end{document}"));
  assert.ok(tex.includes("0.754$^{***}$") && tex.includes("$^{***}\\,p<0.01$") && !tex.includes("\\textbf{p<0.01"), "exportLatex must preserve significance stars without bold mangling");
});

test("Wave11回归2：Football Field 估值汇总、升级版 M&A (PPA/贡献度/3年协同)、18技能 VAR/VaR 大小写消歧、13引擎 Engine13(A1-A4) 与 .tex/workflowPhase 端到端闭环", async () => {
  const ctx = makeCtx({});

  // 1) finance.footballField: coreOverlapRange, forest chartSpec, inverted-range auto-swap + warning
  const ff = await FinDeskTools.execute("finance", {
    kind: "footballField", currentPrice: 52, shares: 100,
    methods: [
      { name: "DCF", low: 48, high: 64, mid: 56 },
      { name: "Comps", low: 45, high: 58, mid: 51.5 },
      { name: "Precedents", low: 54, high: 68, mid: 61 },
      { name: "52W Inverted", low: 62, high: 40 },
    ],
  }, ctx);
  assert.equal(ff.chartSpec.type, "forest");
  assert.equal(ff.coreOverlapRange.low, 48);
  assert.equal(ff.coreOverlapRange.high, 62);
  assert.equal(ff.methods[3].low, 40);
  assert.equal(ff.methods[3].high, 62);
  assert.ok(ff.warnings.length >= 1 && ff.warnings[0].includes("自动对调"));

  // 2) Upgraded finance.ma: PPA Goodwill w/ DTL, Contribution Analysis, 3-Year Synergy Phase-In
  const ma = await FinDeskTools.execute("finance", {
    kind: "ma", acquirerEps: 4.5, acquirerShares: 200, acquirerPrice: 90,
    targetEps: 2.4, targetShares: 80, targetPrice: 40, offerPrice: 50,
    cashPct: 0.4, stockPct: 0.4, debtPct: 0.2, debtRate: 0.06, cashYield: 0.03, taxRate: 0.25,
    preTaxSynergy: 80, synergyPhaseIn: [0.25, 0.75, 1.0],
    targetBookEquity: 2200, intangibleWriteUp: 600, intangibleUsefulLife: 10, includePpaAmort: true,
    acquirerRevenue: 12000, targetRevenue: 3000, acquirerEbitda: 2400, targetEbitda: 650, acquirerNetIncome: 900, targetNetIncome: 192,
  }, ctx);
  assert.equal(ma.ppa.deferredTaxLiability, 150);
  assert.equal(ma.ppa.goodwill, 1350); // excessPurchasePrice(1800) - writeUp(600) + DTL(150)
  assert.equal(ma.ppa.annualAfterTaxPpaAmort, 45);
  assert.equal(ma.contributionAnalysis.valueTransferFlag, "favors_acquirer");
  assert.equal(ma.multiYearSchedule.length, 3);
  assert.deepEqual(ma.multiYearSchedule.map(y => y.preTaxSynergy), [20, 60, 80]);
  assert.ok(ma.multiYearSchedule[0].proFormaEps < ma.multiYearSchedule[1].proFormaEps && ma.multiYearSchedule[1].proFormaEps < ma.multiYearSchedule[2].proFormaEps);

  // 3) 18-skill routing: case-sensitive VAR (econometrics) vs VaR (risk/fixed-income) disambiguation + Football Field skill
  const routeVAR = FinSkills.routeSkills("请做宏观 bivariate VAR 脉冲响应 IRF 与 Granger 因果检验").active.map(s => s.id);
  const routeVaR = FinSkills.routeSkills("请计算债券投资组合 99% VaR 与 CVaR 久期凸性风险").active.map(s => s.id);
  const routeFF = FinSkills.routeSkills("请制作并购估值 Football Field 足球场图和 Live Excel 工作簿").active.map(s => s.id);
  assert.ok(routeVAR.includes("econ-var-quantile-cox") && !routeVAR.includes("fixed-income-derivatives"), `VAR should route to econ-var-quantile-cox without VaR collision, got ${routeVAR}`);
  assert.ok(routeVaR.includes("fixed-income-derivatives") && !routeVaR.includes("econ-var-quantile-cox"), `VaR should route to fixed-income-derivatives without VAR collision, got ${routeVaR}`);
  assert.ok(routeFF.includes("ib-football-field-excel"), `Football Field query must activate ib-football-field-excel, got ${routeFF}`);

  // 4) 14-Engine FinHarness.auditDocument Engine 13 (advanced_model_invariants A1-A4)
  assert.equal(Object.keys(FinHarness.ENGINE_LABELS).length, 14);
  assert.ok(FinHarness.ENGINE_LABELS.advanced_model_invariants);
  const badLedger = FinHarness.createFactLedger();
  badLedger.record("robustness", { kind: "var" }, { kind: "var", isStable: false, maxEigenModulus: 1.05, lags: 2, grangerCausality: [{ cause: "y1", effect: "y2", fStat: 12.4, pValue: 0.0005 }] });
  assert.ok(Array.isArray(badLedger.empiricalModels[0]?.granger) && badLedger.empiricalModels[0].granger.length === 1, "FactLedger must retain VAR grangerCausality");
  badLedger.record("estimate", { model: "quantile" }, { model: "quantile", crossingWarning: true, crossingCount: 12, taus: [0.1, 0.5, 0.9] });
  badLedger.record("estimate", { model: "cox" }, { model: "cox", cIndex: 0.72, xTerm: { name: "x", coef: 0.80, hazardRatio: 2.2255 } });
  const badAdvDoc = `# 高阶模型审计缺陷测试\n\nVAR 伴随矩阵特征根均在单位圆内，系统满足稳定性条件。\nCox 回归结果显示核心变量 β = 0.80，对应风险比 HR = 1.20。\n\n## Football Field 估值区间\n\n| 估值方法 | 低值 | 中值 | 高值 |\n| --- | ---: | ---: | ---: |\n| DCF (WACC) | 65 | 55 | 45 |\n\n分位数回归结果显示高分位斜率更大。\n`;
  const advBad = FinHarness.auditDocument(badAdvDoc, { factLedger: badLedger, userQuestion: "VAR、Cox、分位数与 Football Field 综合分析" });
  assert.equal(advBad.checksRun.length, 14);
  assert.equal(advBad.engineReport.length, 14);
  assert.equal(advBad.passed, false);
  const aErrSubs = new Set(advBad.errors.filter(e => e.rule === "advanced_model_invariants").map(e => e.ruleSub));
  const aWarnSubs = new Set(advBad.warnings.filter(w => w.rule === "advanced_model_invariants").map(w => w.ruleSub));
  assert.ok(aErrSubs.has("A1"), "Engine 13 A1 must catch unstable VAR falsely claiming stability");
  assert.ok(aErrSubs.has("A2"), "Engine 13 A2 must catch Cox HR != exp(beta)");
  assert.ok(aErrSubs.has("A3"), "Engine 13 A3 must catch Football Field Low > High inversion");
  assert.ok(aWarnSubs.has("A4"), "Engine 13 A4 must warn when quantile crossingWarning=true is omitted");

  const cleanAdvLedger = FinHarness.createFactLedger();
  cleanAdvLedger.record("robustness", { kind: "var" }, { kind: "var", isStable: true, maxEigenModulus: 0.58, lags: 2 });
  cleanAdvLedger.record("estimate", { model: "cox" }, { model: "cox", cIndex: 0.72, xTerm: { name: "x", coef: 0.80, hazardRatio: 2.2255 } });
  const cleanAdvDoc = `# 高阶模型合规定稿\n\nVAR(2) 伴随矩阵最大特征根模长为 0.58 (<1)，系统满足稳定性条件。\nCox 比例风险模型核心系数 β = 0.80，风险比 HR = 2.23（与 exp(0.80) 一致），Harrell C-Index = 0.72。\nFootball Field 估值汇总区间：DCF 方法 低值 48 — 高值 64 元/股。\n`;
  const advClean = FinHarness.auditDocument(cleanAdvDoc, { factLedger: cleanAdvLedger, userQuestion: "VAR、Cox 与 Football Field" });
  assert.equal(advClean.checksRun.length, 14);
  assert.equal(advClean.passed, true, `Clean Wave 11 advanced doc must pass all 14 engines, got: ${JSON.stringify(advClean.errors)}`);

  // 5) End-to-end FinDeskAgent.run: .tex deliverable recognition/gate, workflowPhase milestones, and 14-row engineReport
  const seenPhases = [];
  let turn = 0;
  const texAgentOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请计算 Football Field 估值并交付一份可直接上传 Overleaf 编译的 report.tex 学术手稿文件。" }],
    tables: new Map(),
    files: new Map(),
    signal: signal(),
    critic: "off",
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "w11-tex-e2e" }),
      parseLooseJSON: JSON.parse,
      async chat(msgs) {
        const stateText = msgs.map(m => String(m.content || "")).join("\n");
        const mPhase = /"workflowPhase"\s*:\s*\{[^}]*"stage"\s*:\s*"([^"]+)"/.exec(stateText);
        if (mPhase) seenPhases.push(mPhase[1]);
        turn++;
        if (turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "finance", args: { kind: "footballField", currentPrice: 52, shares: 100, methods: [{ name: "DCF", low: 48, high: 64 }, { name: "Comps", low: 45, high: 58 }] } }) };
        }
        if (turn === 2) {
          // Deliberately try to finish without writing report.tex to verify .tex deliverable gate
          return { text: JSON.stringify({ type: "answer", text: "已经完成估值分析。" }) };
        }
        if (turn === 3) {
          return { text: JSON.stringify({ type: "tool", name: "write_file", args: { name: "report.tex", format: "tex", mode: "create", content: "# Football Field Valuation Report\n\n| Method | Low | High |\n|---|---:|---:|\n| DCF | 48 | 64 |\n| Comps | 45 | 58 |\n\nCore overlap range is 48 to 58 per share (*** p<0.01)." } }) };
        }
        return { text: JSON.stringify({ type: "answer", text: "# Football Field 估值与 Overleaf LaTeX 交付说明\n\n已完成 DCF（低值 48 — 高值 64 元/股）与可比公司（低值 45 — 高值 58 元/股）交叉估值核验，核心重叠区间 48–58 元/股，可直接上传 Overleaf 编译的 `report.tex` 手稿已写入右侧工作区文件栏并完成全部 14 项确定性审计引擎校验。".repeat(2) }) };
      },
    },
  });
  assert.ok(turn >= 4, `Agent must intercept premature answer before report.tex write_file (turns=${turn})`);
  assert.ok(seenPhases.includes("models_estimated") || seenPhases.includes("deliverable_written") || seenPhases.includes("audited"), `Expected workflowPhase milestones in runtime state, saw: ${JSON.stringify(seenPhases)}`);
  assert.ok(Array.isArray(texAgentOut.files) && texAgentOut.files.some(f => f.format === "tex" && /\.tex$/i.test(f.name)), `Expected delivered .tex file, got: ${JSON.stringify(texAgentOut.files)}`);
  assert.ok(texAgentOut.audit && texAgentOut.audit.engineReport.length === 14 && texAgentOut.audit.passed === true);
});

test("Wave12回归1：动态面板 System/Diff GMM(Windmeijer/AR2/Hansen)、组合优化与 Black-Litterman、收益率曲线 Bootstrap/NS/Z-Spread/KRD、第7份 Comps 实时公式 Excel 与 Stata/R/Python 复现包", async () => {
  // 1) Dynamic Panel GMM (System + Difference + AR(2)-contaminated error trap + reg_table)
  let rng = 20261213;
  const rand = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
  const randn = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
  const gmmRows = [];
  for (let i = 1; i <= 90; i++) {
    const alpha = randn() * 0.8;
    let yPrev = alpha / (1 - 0.65) + randn();
    for (let t = 2015; t <= 2022; t++) {
      const x = randn() * 1.1;
      const y = 0.65 * yPrev + 1.20 * x + alpha + randn() * 0.45;
      gmmRows.push([`F${i}`, t, Number(y.toFixed(5)), Number(x.toFixed(5))]);
      yPrev = y;
    }
  }
  const tGmm = await makeTable("dyn_gmm.csv", ["firm", "year", "y", "x"], gmmRows);
  const gmmCtx = { ...makeCtx({ T1: tGmm }), modelRegistry: new Map() };
  const gmmSys = await FinDeskTools.execute("estimate", { model: "gmm", table: "T1", y: "y", x: ["x"], entity: "firm", time: "year", variant: "system", collapse: true, twoStep: true }, gmmCtx);
  const gmmDiff = await FinDeskTools.execute("estimate", { model: "gmm", table: "T1", y: "y", x: ["x"], entity: "firm", time: "year", variant: "difference", collapse: true, twoStep: true }, makeCtx({ T1: tGmm }));
  assert.ok(Math.abs(gmmSys.gamma - 0.65) < 0.08, `System GMM gamma should recover ~0.65, got ${gmmSys.gamma}`);
  assert.ok(Math.abs(gmmSys.xTerm.coef - 1.20) < 0.08, `System GMM beta should recover ~1.20, got ${gmmSys.xTerm.coef}`);
  assert.ok(Math.abs(gmmSys.adjustmentSpeed - (1 - gmmSys.gamma)) < 1e-6);
  assert.ok(gmmSys.ar1P < 0.05 && gmmSys.ar2P > 0.10 && gmmSys.hansenP > 0.10, `Expected valid GMM diagnostics, got ar1P=${gmmSys.ar1P}, ar2P=${gmmSys.ar2P}, hansenP=${gmmSys.hansenP}`);
  assert.ok(gmmSys.instrumentCount <= gmmSys.groupCount);
  assert.ok(Math.abs(gmmDiff.gamma - 0.65) < 0.12 && gmmDiff.ar2P > 0.10);

  // AR(2)-contaminated error DGP must trigger AR(2) failure + warning
  const badRows = [];
  for (let i = 1; i <= 90; i++) {
    const alpha = randn();
    let yPrev = alpha + randn(), ePrev = randn() * 0.6;
    for (let t = 2015; t <= 2022; t++) {
      const x = randn();
      const eps = 0.80 * ePrev + randn() * 0.35;
      const y = 0.60 * yPrev + 1.1 * x + alpha + eps;
      badRows.push([`F${i}`, t, Number(y.toFixed(5)), Number(x.toFixed(5))]);
      yPrev = y; ePrev = eps;
    }
  }
  const tBadGmm = await makeTable("dyn_ar2_bad.csv", ["firm", "year", "y", "x"], badRows);
  const gmmBad = await FinDeskTools.execute("estimate", { model: "gmm", table: "T1", y: "y", x: ["x"], entity: "firm", time: "year", variant: "system" }, makeCtx({ T1: tBadGmm }));
  assert.ok(gmmBad.ar2P < 0.10 && gmmBad.warnings.some(w => /AR\(2\)/.test(w)), `AR(2)-contaminated DGP must warn, got ar2P=${gmmBad.ar2P}`);

  const regGmm = await FinDeskTools.execute("reg_table", { models: [gmmSys], format: "both" }, gmmCtx);
  assert.ok(regGmm.markdown.includes("AR(2)") && regGmm.markdown.includes("Hansen") && regGmm.latex.includes("\\toprule"));

  // 2) Portfolio Optimization (MinVar, MaxSharpe, Spinu Risk Parity, Frontier) & Black-Litterman
  const cov = [
    [0.0289, 0.0190, 0.0012, 0.0020],
    [0.0190, 0.0324, 0.0015, 0.0030],
    [0.0012, 0.0015, 0.0036, 0.0010],
    [0.0020, 0.0030, 0.0010, 0.0225],
  ];
  const po = await FinDeskTools.execute("asset_pricing", {
    kind: "portfolio_opt", assets: ["US_Eq", "Intl_Eq", "Bonds", "Gold"],
    expectedReturns: [0.095, 0.085, 0.042, 0.058], covMatrix: cov, rf: 0.03, longOnly: true, maxWeight: 0.55, frontierPoints: 9,
  }, makeCtx({}));
  assert.ok(Math.abs(po.minVar.weights.reduce((a, b) => a + b, 0) - 1) < 1e-8);
  assert.ok(Math.abs(po.maxSharpe.weights.reduce((a, b) => a + b, 0) - 1) < 1e-8);
  assert.ok(Math.max(...po.minVar.weights) <= 0.55 + 1e-6 && Math.max(...po.maxSharpe.weights) <= 0.55 + 1e-6);
  assert.ok(po.riskParity.maxRcDiff < 1e-4, `Risk parity maxRcDiff must be <1e-4, got ${po.riskParity.maxRcDiff}`);
  assert.equal(po.frontier.length, 9);

  const bl = await FinDeskTools.execute("asset_pricing", {
    kind: "black_litterman", assets: ["US_Eq", "Intl_Eq", "Bonds", "Gold"],
    marketWeights: [0.45, 0.25, 0.20, 0.10], covMatrix: cov, rf: 0.03, riskAversion: 2.5, tau: 0.05,
    views: [{ asset: "Gold", return: 0.09, confidence: 0.80 }],
  }, makeCtx({}));
  assert.ok(Math.abs(bl.posteriorWeights.reduce((a, b) => a + b, 0) - 1) < 1e-8);
  assert.ok(bl.weightShifts[3] > 0.05, `Bullish Gold view must shift Gold weight upward, got shift=${bl.weightShifts[3]}`);

  // 3) Zero-Coupon Yield Curve Bootstrap + Nelson-Siegel + Z-Spread + Key Rate Durations
  const yc = await FinDeskTools.execute("asset_pricing", {
    kind: "yield_curve",
    instruments: [
      { maturity: 0.5, couponRate: 0, price: 98.28, type: "zero" },
      { maturity: 1, couponRate: 0.036, price: 100, freq: 2, type: "par" },
      { maturity: 2, couponRate: 0.0385, price: 100, freq: 2, type: "par" },
      { maturity: 3, couponRate: 0.041, price: 100, freq: 2, type: "par" },
      { maturity: 5, couponRate: 0.044, price: 100, freq: 2, type: "par" },
    ],
    targetBond: { maturity: 5, couponRate: 0.05, marketPrice: 101.2, freq: 2 },
  }, makeCtx({}));
  assert.equal(yc.curve.length, 5);
  assert.ok(yc.nelsonSiegel && yc.nelsonSiegel.rmseBp < 5);
  assert.ok(Number.isFinite(yc.zSpreadBp) && yc.zSpreadBp > 0);
  assert.ok(Math.abs(yc.targetBond.sumKrd - yc.targetBond.modifiedDuration) < 0.05, `KRD sum (${yc.targetBond.sumKrd}) should match ModDuration (${yc.targetBond.modifiedDuration})`);

  // 4) 7th Live-Formula IB Excel Workbook: comps (Trading_Comps + Implied_Valuation) -> OOXML <f> + parseXLSX round-trip
  const compsOut = await FinDeskTools.execute("finance", {
    kind: "comps",
    target: { name: "TargetCo", revenue: 1200, ebitda: 240, ebit: 180, netIncome: 110, netDebt: 300, dilutedShares: 50 },
    peers: [
      { name: "PeerA", marketCap: 1000, totalDebt: 200, cash: 50, revenue: 900, ebitda: 180, ebit: 135, netIncome: 80 },
      { name: "PeerB", marketCap: 1800, totalDebt: 300, cash: 100, revenue: 1500, ebitda: 345, ebit: 270, netIncome: 160 },
      { name: "PeerC", marketCap: 750, totalDebt: 150, cash: 50, revenue: 700, ebitda: 126, ebit: 90, netIncome: 52 },
    ],
  }, makeCtx({}));
  const compsSheets = FinFiles.buildModelSheets("comps", compsOut);
  assert.deepEqual(compsSheets.map(s => s.name), ["Trading_Comps", "Implied_Valuation"]);
  const compsXlsx = FinFiles.exportXlsx(compsSheets);
  const compsLatin = Buffer.from(compsXlsx).toString("latin1");
  assert.ok(compsLatin.includes("<f>B2+C2+D2-E2</f>") && compsLatin.includes("AVERAGE(") && compsLatin.includes("MEDIAN(") && compsLatin.includes("Trading_Comps!"));
  assert.ok(compsLatin.includes('fullCalcOnLoad="1"') && compsLatin.includes('state="frozen"'));
  const parsedComps = await FinData.parseXLSX(compsXlsx.buffer.slice(compsXlsx.byteOffset, compsXlsx.byteOffset + compsXlsx.byteLength));
  assert.ok(parsedComps.rows.length >= 6);

  // 5) Verified Academic Replication Package Exporter (Stata .do, R .R, Python .py)
  const repAll = await FinDeskTools.execute("reg_table", { kind: "replication", lang: "all", datasetName: "dyn_gmm.dta" }, gmmCtx);
  assert.ok(repAll.stata.includes("xtabond2") && repAll.stata.includes("dyn_gmm.dta"));
  assert.ok(repAll.r.includes("pgmm") && repAll.r.includes("dyn_gmm.dta"));
  assert.ok(repAll.python.includes("dyn_gmm.dta") && /assert|benchmark/i.test(repAll.python));
});

test("Wave12回归2：Comps/Convertible/DebtSizing 交易室引擎、6Tab微计算台、20技能与FactLedger v4.0(#194修复)、14引擎G1-G4、ExecutionBlueprint/RepairPrompt/Certificate 与 .do 交付闭环", async () => {
  const ctx = makeCtx({});

  // 1) Trading Comps: EV reconciliation warning, loss-peer exclusion, regression-implied multiples, footballFieldRanges -> footballField piping
  const comps = await FinDeskTools.execute("finance", {
    kind: "comps",
    target: { name: "TargetCo", revenue: 1200, ebitda: 240, ebit: 180, netIncome: 110, netDebt: 300, dilutedShares: 50, ebitdaMargin: 0.20, revenueGrowth: 0.16 },
    peers: [
      { name: "PeerA", marketCap: 1000, totalDebt: 200, cash: 50, revenue: 900, ebitda: 180, ebit: 135, netIncome: 80, ebitdaMargin: 0.20, revenueGrowth: 0.14, ev: 1300 },
      { name: "PeerB", marketCap: 1800, totalDebt: 300, cash: 100, revenue: 1500, ebitda: 345, ebit: 270, netIncome: 160, ebitdaMargin: 0.23, revenueGrowth: 0.18 },
      { name: "PeerC", marketCap: 750, totalDebt: 150, cash: 50, revenue: 700, ebitda: 126, ebit: 90, netIncome: 52, ebitdaMargin: 0.18, revenueGrowth: 0.12 },
      { name: "PeerD", marketCap: 2400, totalDebt: 400, cash: 200, revenue: 1800, ebitda: 468, ebit: 360, netIncome: 220, ebitdaMargin: 0.26, revenueGrowth: 0.22 },
      { name: "PeerLoss", marketCap: 300, totalDebt: 50, cash: 20, revenue: 280, ebitda: -25, ebit: -40, netIncome: -55, ebitdaMargin: -0.09, revenueGrowth: 0.05 },
    ],
  }, ctx);
  assert.ok(comps.warnings.some(w => /PeerA/.test(w)), "EV discrepancy >1% must emit warning");
  assert.equal(comps.summary.evEbitda.excludedCount, 1);
  assert.ok(comps.regressionImplied?.evEbitdaVsMargin && Number.isFinite(comps.regressionImplied.evEbitdaVsMargin.r2));
  assert.ok(Array.isArray(comps.footballFieldRanges) && comps.footballFieldRanges.length >= 3);
  const pipedFf = await FinDeskTools.execute("finance", { kind: "footballField", currentPrice: 24, shares: 50, methods: comps.footballFieldRanges }, ctx);
  assert.equal(pipedFf.chartSpec.type, "forest");

  // 2) Convertible Bond Tsiveriotis-Fernandes CRR Lattice + Call/Put ordering + TSM & If-Converted Dilution
  const convBase = await FinDeskTools.execute("finance", {
    kind: "convertible", faceValue: 1000, couponRate: 0.02, maturity: 5, freq: 2,
    conversionPrice: 50, spotPrice: 40, volatility: 0.30, rf: 0.03, creditSpread: 0.03, steps: 80,
    basicShares: 100, options: [{ shares: 10, strike: 30 }, { shares: 5, strike: 60 }], rsus: 3, convertiblePrincipal: 500,
  }, ctx);
  const convCall = await FinDeskTools.execute("finance", {
    kind: "convertible", faceValue: 1000, couponRate: 0.02, maturity: 5, freq: 2,
    conversionPrice: 50, spotPrice: 40, volatility: 0.30, rf: 0.03, creditSpread: 0.03, steps: 80, callPrice: 1100,
  }, ctx);
  const convPut = await FinDeskTools.execute("finance", {
    kind: "convertible", faceValue: 1000, couponRate: 0.02, maturity: 5, freq: 2,
    conversionPrice: 50, spotPrice: 40, volatility: 0.30, rf: 0.03, creditSpread: 0.03, steps: 80, putPrice: 950,
  }, ctx);
  assert.equal(convBase.arbitrageCheck.ok, true);
  assert.ok(convBase.fairValue >= Math.max(convBase.straightBondFloor, convBase.conversionValue) - 1e-6);
  assert.ok(convCall.fairValue < convBase.fairValue && convBase.fairValue < convPut.fairValue, "Callable < Vanilla < Putable ordering must hold");
  assert.ok(convBase.delta > 0 && convBase.gamma > 0 && convBase.vega > 0);
  assert.equal(convBase.dilutedShares, 115.5); // 100 + 2.5 (ITM TSM) + 3 (RSU) + 10 (500/50 if-converted)

  // 3) Debt Sizing & Binding Covenant Engine + breach detection
  const ds = await FinDeskTools.execute("finance", {
    kind: "debtSizing", ebitda: 200, capex: 30, cashTaxes: 20, interestRate: 0.065, amortRate: 0.05, existingDebt: 500,
    covenants: { maxTotalLeverage: 4.5, maxSeniorLeverage: 3.0, minInterestCoverage: 3.0, minFccr: 1.25, minDscr: 1.20 },
  }, ctx);
  assert.equal(ds.bindingCovenant, "maxTotalLeverage");
  assert.equal(ds.maxTotalDebtCapacity, 900);
  assert.equal(ds.incrementalDebtHeadroom, 400);
  assert.equal(ds.covenantBreachOnExistingDebt, false);
  assert.equal(ds.amortizationSchedule.length, 5);
  const dsBreach = await FinDeskTools.execute("finance", { kind: "debtSizing", ebitda: 200, existingDebt: 1000, covenants: { maxTotalLeverage: 4.5 } }, ctx);
  assert.equal(dsBreach.covenantBreachOnExistingDebt, true);
  assert.ok(dsBreach.incrementalDebtHeadroom < 0);

  // 4) QuickCalc 6th tab ("comps": EV & Comps + Convertible Bond Floor)
  const ST = globalThis.FinStudioTools;
  const qcEv = await ST.computeQuickCalc("comps", { mode: "ev", marketCap: 120, totalDebt: 35, cash: 15, ebitda: 14, targetEbitda: 18 });
  assert.equal(qcEv.ok, true);
  assert.ok(Math.abs(qcEv.raw.ev - 140) < 1e-6 && Math.abs(qcEv.raw.impliedEv - 180) < 1e-6);
  const qcCb = await ST.computeQuickCalc("comps", { mode: "cb", faceValue: 1000, couponRate: 2, maturity: 5, creditDiscountRate: 6, conversionPrice: 50, spotPrice: 40 });
  assert.equal(qcCb.ok, true);
  assert.ok(qcCb.raw.bondFloor > 800 && qcCb.raw.parity === 800 && qcCb.raw.noArbFloor === qcCb.raw.bondFloor);

  // 5) 20-Skill Routing + VAR vs VaR exact-case isolation
  const routeGmm = FinSkills.routeSkills("请用 System GMM 动态面板估计并导出 Stata .do 复现脚本").active.map(s => s.id);
  const routeComps = FinSkills.routeSkills("请做可比公司 Comps、可转债债底与债务容量 Debt Sizing 测算").active.map(s => s.id);
  assert.ok(routeGmm.includes("econ-dynamic-gmm-replication"));
  assert.ok(routeComps.includes("ib-comps-credit-convertible"));

  // 6) FactLedger v4.0 live ingestion (locks #194 fixes: comps.targetValuation, debtSizing.inputs/covenantCapacities, G2 dedup)
  const cov = [[0.0289, 0.0190, 0.0012, 0.0020], [0.0190, 0.0324, 0.0015, 0.0030], [0.0012, 0.0015, 0.0036, 0.0010], [0.0020, 0.0030, 0.0010, 0.0225]];
  const po = await FinDeskTools.execute("asset_pricing", { kind: "portfolio_opt", assets: ["US_Eq", "Intl_Eq", "Bonds", "Gold"], expectedReturns: [0.095, 0.085, 0.042, 0.058], covMatrix: cov, rf: 0.03 }, ctx);
  const bl = await FinDeskTools.execute("asset_pricing", { kind: "black_litterman", assets: ["US_Eq", "Intl_Eq", "Bonds", "Gold"], marketWeights: [0.45, 0.25, 0.20, 0.10], covMatrix: cov, rf: 0.03, views: [{ asset: "Gold", return: 0.085, confidence: 0.75 }] }, ctx);

  const ledger = FinHarness.createFactLedger();
  ledger.record("estimate", { model: "gmm", y: "y", x: ["x"] }, { model: "gmm", variant: "system", nObs: 480, groupCount: 80, instrumentCount: 6, ar1P: 0.001, ar2P: 0.02, hansenP: 0.03, terms: [{ name: "L1.y", coef: 0.65, se: 0.03, t: 21, p: 0, stars: "***" }] });
  ledger.record("asset_pricing", { kind: "portfolio_opt" }, po);
  ledger.record("asset_pricing", { kind: "black_litterman" }, bl);
  ledger.record("finance", { kind: "comps" }, comps);
  ledger.record("finance", { kind: "convertible" }, convBase);
  ledger.record("finance", { kind: "debtSizing" }, ds);

  const compRec = ledger.computations.find(c => c.kind === "comps");
  assert.ok(compRec?.data?.impliedValuation, "FactLedger must capture comps.targetValuation into impliedValuation (#194)");
  const dsRec = ledger.computations.find(c => c.kind === "debtSizing");
  assert.equal(dsRec?.data?.ebitda, 200, "FactLedger must capture debtSizing.inputs.ebitda (#194)");
  assert.equal(dsRec?.data?.capacities?.byTotalLeverage, 900, "FactLedger must capture debtSizing.covenantCapacities (#194)");

  // 7) Engine 14 (fixed_income_portfolio_gmm_invariants G1-G4) trap catch + G2 deduplication + clean pass
  const badDoc14 = [
    "# Engine 14 缺陷测试",
    "AR(2)检验通过且工具变量完全有效，差分残差无二阶自相关。",
    "采用长仓配置：US_Eq 40%，Intl_Eq 35%，Bonds 30%，Gold 17%（合计配比 122%）。组合最优夏普比率 Sharpe = 0.85。",
    "经二叉树测算，该可转债公允价值为 780 元。",
    "建议最大总债务容量为 1050 亿元。",
  ].join("\n");
  const aud14Bad = FinHarness.auditDocument(badDoc14, { factLedger: ledger, userQuestion: "综合投行与计量分析" });
  assert.equal(aud14Bad.engineReport.length, 14);
  assert.equal(aud14Bad.passed, false);
  const e14 = aud14Bad.errors.filter(e => e.rule === "fixed_income_portfolio_gmm_invariants");
  const e14Subs = new Set(e14.map(e => e.ruleSub));
  for (const sub of ["G1", "G2", "G3", "G4"]) {
    assert.ok(e14Subs.has(sub), `Engine 14 must catch ${sub}, got ${JSON.stringify(e14)}`);
  }
  const g2WeightErrs = e14.filter(e => e.ruleSub === "G2" && e.message.includes("122%"));
  assert.equal(g2WeightErrs.length, 1, "Engine 14 G2 must deduplicate same-line weight sum errors across portfolio_opt + black_litterman (#194)");

  // Clean document with honest GMM disclosure & valid numbers passes 14/14
  const cleanDoc14 = [
    "# 合规审校报告",
    "注意：AR(2) 检验 p = 0.02 < 0.10 且 Hansen J p = 0.03 < 0.10，存在二阶序列相关风险，需审慎调整滞后阶数。",
    "最优切点组合配置：US_Eq 33%，Intl_Eq 8%，Bonds 42%，Gold 17%（合计 100%），Sharpe = 0.44。",
    "可转债公允价值 1052.3 元（高于纯债底 825.9 元与转股平价 800 元）。",
    "在 4.5x 最大总杠杆约束下，最大总债务容量为 900 亿元。",
  ].join("\n");
  const aud14Clean = FinHarness.auditDocument(cleanDoc14, { factLedger: ledger, userQuestion: "综合投行与计量分析" });
  assert.equal(aud14Clean.passed, true, `Clean Wave 12 doc must pass all 14 engines, got: ${JSON.stringify(aud14Clean.errors)}`);

  // Also lock #197: when AR(2) passes (0.89) and ONLY Hansen J fails (0.006), honest AR(2) pass + refusal ("不可宣称工具变量完全有效") must NOT false-positive
  const gmmSplitLedger = FinHarness.createFactLedger();
  gmmSplitLedger.record("estimate", { model: "gmm", y: "y", x: ["x"] }, { model: "gmm", variant: "system", nObs: 480, groupCount: 80, instrumentCount: 6, ar1P: 0.001, ar2P: 0.89, hansenP: 0.006, terms: [{ name: "L1.y", coef: 0.65, se: 0.03, t: 21, p: 0, stars: "***" }] });
  const splitHonestDoc = "# 动态面板稳健性\n\nAR(2) 检验 p = 0.89，无二阶序列相关。但 Hansen J 检验 p = 0.006 < 0.10，不可宣称工具变量完全有效。\n";
  const splitAud = FinHarness.auditDocument(splitHonestDoc, { factLedger: gmmSplitLedger, userQuestion: "GMM 检验" });
  assert.equal(splitAud.passed, true, `Honest split AR(2)-pass/Hansen-fail disclosure must pass Engine 14 (#197), got: ${JSON.stringify(splitAud.errors)}`);

  // 8) buildExecutionBlueprint, buildRepairPrompt & deterministic exportCertificate
  const bp = FinHarness.buildExecutionBlueprint("请用 System GMM 并导出 Stata .do 复现脚本", FinSkills.routeSkills("System GMM .do").active, [{ name: "panel.dta" }]);
  assert.equal(bp.auditEngines, 14);
  assert.ok(bp.expectedDeliverables.includes(".do") && bp.phases.length === 4);
  const repairTxt = FinHarness.buildRepairPrompt(aud14Bad, [], "F1", { id: "composite", label: "联合专家" }, badDoc14, ledger);
  assert.ok(repairTxt.includes("write_file") && repairTxt.includes("patch") && repairTxt.includes("900"));
  const certA = ledger.exportCertificate(aud14Clean, { persona: "composite", timestamp: "2026-12-13T00:00:00Z" });
  const certB = ledger.exportCertificate(aud14Clean, { persona: "composite", timestamp: "2026-12-13T00:00:00Z" });
  assert.equal(certA.version, "4.0");
  assert.equal(certA.engineCount, 14);
  assert.match(certA.fingerprint, /^[0-9a-f]{16}$/);
  assert.equal(certA.fingerprint, certB.fingerprint);

  // 9) End-to-end FinDeskAgent.run: onBlueprint + .do deliverable gate (stripping uploaded input script.py) + 14/14 audit + audit.certificate
  let capturedBp = null;
  let turn = 0;
  const doAgentOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请参考我上传的 script.py 口径完成债务容量测算并交付可运行的 replicate.do 复现脚本。" }],
    tables: new Map(),
    files: new Map(),
    signal: signal(),
    critic: "off",
    onBlueprint(b) { capturedBp = b; },
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "w12-do-e2e" }),
      parseLooseJSON: JSON.parse,
      async chat() {
        turn++;
        if (turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "finance", args: { kind: "debtSizing", ebitda: 200, existingDebt: 500, covenants: { maxTotalLeverage: 4.5, maxSeniorLeverage: 3.0 } } }) };
        }
        if (turn === 2) {
          // Premature finish without writing replicate.do must be intercepted by .do deliverable gate
          return { text: JSON.stringify({ type: "answer", text: "已完成债务容量测算。" }) };
        }
        if (turn === 3) {
          return { text: JSON.stringify({ type: "tool", name: "write_file", args: { name: "replicate.do", format: "do", mode: "create", content: "* Findex Verified Stata Replication\nversion 17\ndisplay \"Max Total Debt Capacity = 900\"\n" } }) };
        }
        return { text: JSON.stringify({ type: "answer", text: "# 债务容量与 Stata 复现交付\n\n在 4.5x 总杠杆契约约束下，公司最大总债务容量为 900 亿元，高级债务上限 600 亿元，剔除存量债务 500 亿元后新增举债空间 400 亿元。对应 Stata 复现脚本 `replicate.do` 已写入右侧工作区并通过全部 14 项确定性审计引擎校验。".repeat(2) }) };
      },
    },
  });
  assert.ok(capturedBp && capturedBp.auditEngines === 14 && capturedBp.expectedDeliverables.some(d => /\.do$/i.test(d)), `Expected onBlueprint with .do deliverable, got ${JSON.stringify(capturedBp)}`);
  assert.ok(turn >= 4, `Agent must intercept premature finish before replicate.do write_file (turns=${turn})`);
  assert.ok(doAgentOut.files.some(f => f.format === "do" && /replicate\.do$/i.test(f.name)), `Expected delivered replicate.do, got ${JSON.stringify(doAgentOut.files)}`);
  assert.ok(doAgentOut.audit && doAgentOut.audit.engineReport.length === 14 && doAgentOut.audit.passed === true);
  assert.ok(doAgentOut.audit.certificate && doAgentOut.audit.certificate.version === "4.0" && /^[0-9a-f]{16}$/.test(doAgentOut.audit.certificate.fingerprint));
});

test("Wave14回归1：Fisher 随机化推断(ritest/聚簇置换)、聚簇统计功效与 MDE、Brinson/多因子业绩归因、第8份 SOTP 实时公式 Excel、RI/Power 复现代码与审计附录导出", async () => {
  // 1) Randomization Inference (Young 2019 ritest): strong signal + clustered pure-noise false-positive divergence
  const sigRows = [];
  for (let c = 1; c <= 14; c++) {
    const tr = c <= 7 ? 1 : 0;
    for (let i = 1; i <= 10; i++) {
      const x = ((i * 3 + c) % 7) * 0.2;
      sigRows.push([`C${c}`, tr, Number(x.toFixed(4)), Number((1.5 + 1.8 * tr + 0.5 * x + Math.sin(i + c) * 0.2).toFixed(5))]);
    }
  }
  const tSig = await makeTable("ri_sig.csv", ["cid", "treat", "x", "y"], sigRows);
  const riSig1 = await FinDeskTools.execute("robustness", { kind: "ri", table: "T1", y: "y", treat: "treat", x: ["x"], clusterCol: "cid", nPerms: 200, seed: 42 }, makeCtx({ T1: tSig }));
  const riSig2 = await FinDeskTools.execute("robustness", { kind: "ri", table: "T1", y: "y", treat: "treat", x: ["x"], clusterCol: "cid", nPerms: 200, seed: 42 }, makeCtx({ T1: tSig }));
  assert.equal(riSig1.clusterLevel, true);
  assert.ok(riSig1.riPValue < 0.02 && riSig1.divergenceFlag === false, `Strong signal should pass RI, got riP=${riSig1.riPValue}`);
  assert.equal(riSig1.riPValue, riSig2.riPValue, "Seeded RI must be strictly deterministic");

  // Clustered pure-noise DGP: large shared cluster shock creates naive OLS false positive (convP < 0.05), caught by cluster RI (riP >= 0.10, divergenceFlag=true)
  const noiseRows = [];
  const shocks = [2.6, -1.5, 2.0, -1.7, 2.3, -1.3, -2.0, 1.5, -1.7, 1.7, -1.5, 1.2];
  for (let c = 0; c < 12; c++) {
    const tr = c < 6 ? 1 : 0;
    for (let i = 1; i <= 40; i++) {
      noiseRows.push([`CL${c}`, tr, Number((shocks[c] + Math.sin(i * 1.9 + c) * 0.15).toFixed(5))]);
    }
  }
  const tNoise = await makeTable("ri_noise.csv", ["cid", "treat", "y"], noiseRows);
  const riNoise = await FinDeskTools.execute("robustness", { kind: "ri", table: "T1", y: "y", treat: "treat", clusterCol: "cid", nPerms: 250, seed: 7 }, makeCtx({ T1: tNoise }));
  assert.ok(riNoise.convP < 0.05, `Naive OLS should be spuriously significant, got convP=${riNoise.convP}`);
  assert.ok(riNoise.riPValue >= 0.10 && riNoise.divergenceFlag === true, `Cluster RI must flag divergence, got riP=${riNoise.riPValue}, div=${riNoise.divergenceFlag}`);

  // 2) Cluster-Adjusted Power & MDE exact round-trip consistency (<1e-4) + underpoweredFlag
  const pwr1 = await FinDeskTools.execute("robustness", { kind: "power", clusters: 50, clusterSize: 20, icc: 0.05, r2: 0.20, outcomeSd: 2.0, alpha: 0.05, power: 0.80 }, makeCtx({}));
  assert.ok(Math.abs(pwr1.deff - 1.95) < 1e-9);
  assert.ok(pwr1.mde > 0 && Math.abs(pwr1.mdeSd - pwr1.mde / 2.0) < 1e-6);
  const pwrBack = await FinDeskTools.execute("robustness", { kind: "power", clusters: 50, clusterSize: 20, icc: 0.05, r2: 0.20, outcomeSd: 2.0, alpha: 0.05, mde: pwr1.mde }, makeCtx({}));
  assert.ok(Math.abs(pwrBack.exPostPower - 0.80) < 1e-4, `Power round-trip failed: ${pwrBack.exPostPower}`);
  assert.equal(pwrBack.requiredClusters, 50);
  const pwrWeak = await FinDeskTools.execute("robustness", { kind: "power", clusters: 20, clusterSize: 10, icc: 0.10, mde: 0.15, outcomeSd: 2.0 }, makeCtx({}));
  assert.equal(pwrWeak.underpoweredFlag, true);

  // 3) Brinson-Hood-Beebower exact identity (<1e-10) + Multi-Factor FF3 HAC Attribution
  const brin = await FinDeskTools.execute("asset_pricing", {
    kind: "factor_attribution",
    sectors: [
      { name: "Tech", portWeight: 0.45, benchWeight: 0.30, portReturn: 0.18, benchReturn: 0.14 },
      { name: "Health", portWeight: 0.25, benchWeight: 0.35, portReturn: 0.08, benchReturn: 0.09 },
      { name: "Energy", portWeight: 0.30, benchWeight: 0.35, portReturn: 0.05, benchReturn: 0.03 },
    ],
  }, makeCtx({}));
  const b = brin.brinson;
  assert.ok(Math.abs(b.totalActiveReturn - (b.allocation + b.selection + b.interaction)) < 1e-10, "Brinson identity must hold to <1e-10");

  const ffRet = [], ffMkt = [], ffSmb = [], ffHml = [], ffRf = [];
  for (let t = 0; t < 48; t++) {
    const mkt = Math.sin(t * 0.7) * 0.04 + 0.006;
    const smb = Math.cos(t * 1.1) * 0.02;
    const hml = Math.sin(t * 1.5) * 0.018;
    const rf = 0.002;
    const rp = rf + 0.005 + 1.15 * mkt + 0.40 * smb - 0.25 * hml + Math.sin(t * 2.9) * 0.003;
    ffRet.push(rp); ffMkt.push(mkt); ffSmb.push(smb); ffHml.push(hml); ffRf.push(rf);
  }
  const ffAttr = await FinDeskTools.execute("asset_pricing", {
    kind: "factor_attribution",
    returns: ffRet, rf: ffRf, factors: { MKT: ffMkt, SMB: ffSmb, HML: ffHml }, periodsPerYear: 12,
  }, makeCtx({}));
  assert.ok(ffAttr.factorModel && Math.abs(ffAttr.factorModel.alphaMonthly - 0.005) < 0.002);
  assert.ok(Number.isFinite(ffAttr.factorModel?.sortino) && Number.isFinite(ffAttr.factorModel?.informationRatio) && Number.isFinite(ffAttr.factorModel?.upsideCapture));

  // 4) 8th Live-Formula IB Excel Workbook: sotp (SOTP_Valuation + Bridge_Sensitivity) -> OOXML <f> + parseXLSX round-trip
  const sotp = await FinDeskTools.execute("finance", {
    kind: "sotp",
    segments: [
      { name: "Cloud", method: "evEbitda", metric: 300, multiple: 15, lowMultiple: 13, highMultiple: 17 },
      { name: "Payments", method: "evEbitda", metric: 250, multiple: 14, lowMultiple: 12, highMultiple: 16 },
    ],
    corpOverhead: 80, corpOverheadMultiple: 10, netDebt: 1000, minorityInterest: 200, preferredStock: 100, nonOperatingAssets: 500, holdcoDiscountPct: 15, dilutedShares: 200,
  }, makeCtx({}));
  const sotpSheets = FinFiles.buildModelSheets("sotp", sotp);
  assert.deepEqual(sotpSheets.map(s => s.name), ["SOTP_Valuation", "Bridge_Sensitivity"]);
  const sotpXlsx = FinFiles.exportXlsx(sotpSheets);
  const sotpLatin = Buffer.from(sotpXlsx).toString("latin1");
  assert.ok((sotpLatin.match(/<f>/g) || []).length >= 25 && sotpLatin.includes("SUM(") && sotpLatin.includes("SOTP_Valuation!"));
  assert.ok(sotpLatin.includes('fullCalcOnLoad="1"') && sotpLatin.includes('state="frozen"'));
  const parsedSotp = await FinData.parseXLSX(sotpXlsx.buffer.slice(sotpXlsx.byteOffset, sotpXlsx.byteOffset + sotpXlsx.byteLength));
  assert.ok(parsedSotp.rows.length >= 6);

  // 5) Replication Exporter (RI ritest/ri2 + Power) & FinFiles.exportAuditMarkdown(cert)
  const repRi = FinFiles.exportReplicationCode({
    lang: "all", title: "RI & Power Study", datasetName: "exp.dta",
    models: [
      { kind: "ri", y: "y", treat: "treat", x: ["x"], clusterCol: "cid", nPerms: 200, observedCoef: 1.8, riPValue: 0.005 },
      { kind: "power", clusters: 50, clusterSize: 20, icc: 0.05, mde: 0.44, outcomeSd: 2.0 },
    ],
  });
  assert.ok(repRi.stata.includes("ritest") && repRi.r.includes("conduct_ri") && /rng|perm/i.test(repRi.python));
  const ldg = FinHarness.createFactLedger();
  ldg.record("finance", { kind: "sotp" }, sotp);
  const cleanA = FinHarness.auditDocument("# SOTP 估值\n\n总企业价值 7700 亿元，折价后股权价值 5440 亿元。", { factLedger: ldg });
  const cert = ldg.exportCertificate(cleanA, { persona: "ib_md", timestamp: "2026-12-13T03:00:00Z" });
  const auditMd = FinFiles.exportAuditMarkdown(cert);
  assert.ok(auditMd.includes(cert.fingerprint) && auditMd.includes("14/14") && auditMd.includes("fixed_income_portfolio_gmm_invariants"));
});

test("Wave14回归2：SOTP/WorkingCapital-ABL/EVA-5FactorDuPont、22技能、FactLedger v4.1 + CF-SOTP/CF-EVA/E9 审计加固与 4阶段动态 Blueprint 回调", async () => {
  const ctx = makeCtx({});

  // 1) SOTP exact bridge identity + HoldCo discount + footballFieldRanges piping
  const sotp = await FinDeskTools.execute("finance", {
    kind: "sotp",
    segments: [
      { name: "Cloud", method: "evEbitda", metric: 300, multiple: 15, lowMultiple: 13, highMultiple: 17 },
      { name: "Payments", method: "evEbitda", metric: 250, multiple: 14, lowMultiple: 12, highMultiple: 16 },
    ],
    corpOverhead: 80, corpOverheadMultiple: 10, netDebt: 1000, minorityInterest: 200, preferredStock: 100, nonOperatingAssets: 500, holdcoDiscountPct: 15, dilutedShares: 200,
  }, ctx);
  assert.equal(sotp.grossSegmentEV, 8000);
  assert.equal(sotp.corpOverheadDrag, 800);
  assert.equal(sotp.totalEV, 7700);
  assert.ok(sotp.bridgeIdentityErr < 1e-6);
  assert.equal(sotp.preDiscountEquity, 6400);
  assert.equal(sotp.postDiscountEquity, 5440);
  assert.equal(sotp.impliedSharePrice.mid, 27.2);
  const ffFromSotp = await FinDeskTools.execute("finance", { kind: "footballField", currentPrice: 25, shares: 200, methods: sotp.footballFieldRanges }, ctx);
  assert.equal(ffFromSotp.chartSpec.type, "forest");

  // 2) Working Capital, CCC, ABL Borrowing Base & Cash Burn Runway
  const wc = await FinDeskTools.execute("finance", {
    kind: "workingCapital",
    periods: [
      { label: "FY23", revenue: 1000, cogs: 600, ar: 110, inventory: 82, ap: 66, cash: 80, capex: 40, ebitda: 180 },
      { label: "FY24", revenue: 1100, cogs: 680, ar: 150, inventory: 120, ap: 65, cash: 60, capex: 160, ebitda: 90 },
    ],
    arAdvanceRate: 0.85, invAdvanceRate: 0.50, revolverCommitment: 200, revolverDrawn: 50, minCashRequired: 40,
  }, ctx);
  assert.equal(wc.periods.length, 2);
  assert.equal(wc.latest.nwc, 205);
  assert.equal(wc.latest.deltaNwc, 79);
  assert.equal(wc.latest.cashImpactOfNwc, -79);
  assert.equal(wc.latest.borrowingBase, 187.5); // 150*0.85 + 120*0.50
  assert.equal(wc.latest.availableRevolver, 137.5); // 187.5 - 50
  assert.equal(wc.latest.totalLiquidity, 197.5);
  assert.ok(wc.latest.cashBurnRunwayMonths > 0 && wc.periods[0].cashBurnRunwayMonths === null);

  // 3) EVA / ROIC-WACC & 5-Factor DuPont (<1e-10 exact identity)
  const eva = await FinDeskTools.execute("finance", {
    kind: "eva", revenue: 2000, ebit: 320, ebt: 280, netIncome: 210, totalAssets: 2500, totalEquity: 1000, totalDebt: 800, cash: 200, taxRate: 0.25, wacc: 0.09, growthRate: 0.03, marketCap: 2200,
  }, ctx);
  assert.equal(eva.nopat, 240);
  assert.equal(eva.investedCapital, 1600);
  assert.ok(Math.abs(eva.roic - 0.15) < 1e-9 && Math.abs(eva.eva - 96) < 1e-8 && eva.evaIdentityErr < 1e-8);
  assert.equal(eva.valueCreator, true);
  assert.ok(eva.dupontIdentityErr < 1e-10);
  const dp = eva.dupont5;
  assert.ok(Math.abs(dp.taxBurden * dp.interestBurden * dp.ebitMargin * dp.assetTurnover * dp.equityMultiplier - dp.roe) < 1e-9);

  // 4) 22-Skill Routing (econ-ri-power-attribution & ib-sotp-eva-liquidity)
  const rRi = FinSkills.routeSkills("请做随机化推断 ritest 置换检验、聚簇统计功效 MDE 与 Brinson 业绩归因").active.map(s => s.id);
  const rSotp = FinSkills.routeSkills("请做分部加总 SOTP 集团折价、EVA 五因素杜邦与营运资本 ABL 借贷基数分析").active.map(s => s.id);
  assert.ok(rRi.includes("econ-ri-power-attribution"));
  assert.ok(rSotp.includes("ib-sotp-eva-liquidity"));

  // 5) FactLedger v4.1 + Engines 10 & 12 Hardening (CF-SOTP, CF-EVA, E9) inside symmetric 14/14 matrix
  const evaNeg = await FinDeskTools.execute("finance", {
    kind: "eva", revenue: 2000, ebit: 120, ebt: 95, netIncome: 71.25, totalAssets: 2500, totalEquity: 1000, totalDebt: 800, cash: 200, taxRate: 0.25, wacc: 0.10, growthRate: 0.03,
  }, ctx);
  const ledger = FinHarness.createFactLedger();
  ledger.record("finance", { kind: "sotp" }, sotp);
  ledger.record("finance", { kind: "eva" }, evaNeg);
  ledger.record("robustness", { kind: "ri", table: "T1", y: "y", treat: "treat" }, {
    observedCoef: 0.85, convSe: 0.25, convP: 0.004, riPValue: 0.42, nPerms: 300, clusterLevel: true, divergenceFlag: true,
  });

  const badDoc = [
    "# 缺陷测试",
    "集团合并总企业价值 Total EV 为 8800 亿元，折价后股权价值为 7600 亿元。",
    "该公司 ROIC 高于资本成本，实现正向 EVA，持续创造经济价值。",
    "## 随机化推断分歧核验（锁定 #212 标题不串句）",
    "随机化推断显示处理效应稳健显著 (p<0.05)，顺利通过置换检验。",
  ].join("\n");
  const badAud = FinHarness.auditDocument(badDoc, { factLedger: ledger, userQuestion: "SOTP、EVA 与置换检验" });
  assert.equal(badAud.engineReport.length, 14);
  assert.equal(badAud.passed, false);
  const subs = new Set(badAud.errors.map(e => e.ruleSub).filter(Boolean));
  assert.ok(subs.has("CF-SOTP") && subs.has("CF-EVA") && subs.has("E9"), `Must catch CF-SOTP, CF-EVA, E9, got ${JSON.stringify(badAud.errors)}`);

  const honestDoc = [
    "# 审慎合规定稿",
    "分部毛 EV 为 8000 亿元，扣除总部费用拖累 800 亿元并加回非经营资产 500 亿元后总企业价值 7700 亿元，计入 15% 集团折价后股权价值 5440 亿元。",
    "公司 ROIC 为 5.63%，低于 WACC 10.0%，EVA = -70 亿元，处于经济价值毁损状态，并未创造经济价值。",
    "尽管常规 OLS 显著 (p=0.004)，但聚簇随机化推断置换检验 riP = 0.42 >= 0.10，未通过置换检验，不可宣称稳健显著。",
  ].join("\n");
  const honestAud = FinHarness.auditDocument(honestDoc, { factLedger: ledger, userQuestion: "SOTP、EVA 与置换检验" });
  assert.equal(honestAud.passed, true, `Honest Wave 14 disclosures must pass 14/14, got: ${JSON.stringify(honestAud.errors)}`);

  // 6) Live 4-phase Execution Blueprint transitions via onBlueprint + onPhase(phaseStr, labelStr, meta)
  const bpSnapshots = [];
  const phaseMetas = [];
  let turn = 0;
  const bpAgentOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请做 SOTP 分部加总估值并交付 sotp_report.md 报告。" }],
    tables: new Map(),
    files: new Map(),
    signal: signal(),
    critic: "off",
    onBlueprint(bp) { bpSnapshots.push(bp.phases.map(p => `${p.id}:${p.status}`).join(",")); },
    onPhase(_p, _l, meta) { if (meta?.phaseId) phaseMetas.push(`${meta.phaseId}:${meta.status}`); },
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "w14-bp" }),
      parseLooseJSON: JSON.parse,
      async chat() {
        turn++;
        if (turn === 1) {
          return { text: JSON.stringify({ type: "tool", name: "finance", args: { kind: "sotp", segments: [{ name: "Cloud", metric: 300, multiple: 15 }], corpOverhead: 80, corpOverheadMultiple: 10, netDebt: 500, holdcoDiscountPct: 10, dilutedShares: 100 } }) };
        }
        if (turn === 2) {
          return { text: JSON.stringify({ type: "tool", name: "write_file", args: { name: "sotp_report.md", format: "md", mode: "create", content: "# SOTP 估值报告\n\nCloud 分部估值 4500 亿元，扣除总部费用拖累 800 亿元后总企业价值 3700 亿元，扣除净债务 500 亿元并按 10% 集团折价后股权价值 2880 亿元，对应每股内在价值 28.80 元。".repeat(2) } }) };
        }
        return { text: JSON.stringify({ type: "answer", text: "# SOTP 估值导读\n\n已完成 Cloud 分部 SOTP 估值，扣除总部费用 800 亿元及 10% 集团折价后每股价值 28.80 元，完整报告 `sotp_report.md` 已交付并通过全部 14 项审计引擎核验。".repeat(2) }) };
      },
    },
  });
  assert.ok(bpSnapshots.length >= 3, `Expected live onBlueprint progression snapshots, got ${JSON.stringify(bpSnapshots)}`);
  assert.ok(phaseMetas.some(x => x.startsWith("model:")) && phaseMetas.some(x => x.startsWith("deliver:")) && phaseMetas.some(x => x.startsWith("verify:")), `Expected live onPhase model, deliver & verify meta transitions (#212), got ${JSON.stringify(phaseMetas)}`);
  assert.ok(bpAgentOut.blueprint && bpAgentOut.blueprint.phases.every(p => p.status === "done"), `Final persisted blueprint must mark all 4 phases done, got ${JSON.stringify(bpAgentOut.blueprint)}`);
  assert.equal(bpAgentOut.audit.passed, true);
});

test("Wave17回归1：PhD 计量与复现全量审计锁定(IV聚类/双向CGM与AR残差化、Windmeijer符号、threeparttable、复特征根VAR、GRS MLE、协整尺度不变、跨频Z-Spread、GARCH-AR1 VaR 与复现包)", async () => {
  let seed = 98765;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const randn = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

  // 1) P0-1 regressIV: 1-way cluster & 2-way CGM effectiveF === firstStageF, residualized Kz=1 AR fAtZero === rfT^2 & bounded CI
  const ivRows = [];
  for (let g1 = 1; g1 <= 25; g1++) {
    for (let g2 = 1; g2 <= 20; g2++) {
      const z = randn();
      const e = randn() * 0.5;
      const x = 0.8 * z + 0.5 * e + randn() * 0.4;
      const y = 2.0 * x + e + randn() * 0.5;
      ivRows.push({ g1: `F${g1}`, g2: `Y${g2}`, y, x, z });
    }
  }
  const ivDs = { columns: ["g1", "g2", "y", "x", "z"], rows: ivRows };
  const iv1 = FinAnalytics.regressIV(ivDs, { y: "y", x: "x", seType: "cluster", clusterCol: "g1" }, ["z"]);
  const rf1 = FinAnalytics.regress(ivDs, { y: "y", x: "z", seType: "cluster", clusterCol: "g1" });
  const rf1T2 = rf1.terms.find(t => t.name === "z").t ** 2;
  assert.ok(Math.abs(iv1.effectiveF - iv1.firstStageF) < 1e-4, `1-way cluster effectiveF (${iv1.effectiveF}) must match firstStageF (${iv1.firstStageF})`);
  assert.ok(Math.abs(iv1.andersonRubin.fAtZero - rf1T2) < 1e-3, `1-way cluster AR fAtZero (${iv1.andersonRubin.fAtZero}) must match rfT^2 (${rf1T2})`);
  assert.equal(iv1.andersonRubin.ci95Type, "bounded");

  const iv2 = FinAnalytics.regressIV(ivDs, { y: "y", x: "x", seType: "twoway", clusterCol: ["g1", "g2"] }, ["z"]);
  const rf2 = FinAnalytics.regress(ivDs, { y: "y", x: "z", seType: "twoway", clusterCol: ["g1", "g2"] });
  const rf2T2 = rf2.terms.find(t => t.name === "z").t ** 2;
  assert.equal(iv2.seType, "twoway");
  assert.equal(iv2.clusters, 20);
  assert.ok(Math.abs(iv2.effectiveF - iv2.firstStageF) < 1e-4, `2-way CGM effectiveF (${iv2.effectiveF}) must match firstStageF (${iv2.firstStageF})`);
  assert.ok(Math.abs(iv2.andersonRubin.fAtZero - rf2T2) < 1e-3, `2-way CGM AR fAtZero (${iv2.andersonRubin.fAtZero}) must match rfT^2 (${rf2T2})`);
  assert.equal(iv2.andersonRubin.ci95Type, "bounded");

  // 2) P0-2 panelDynamicGMM: Windmeijer (2005) finite-sample SE widens above naive 2-step SE (exact sign D = -A * dS/dtheta * W2 * g2)
  const gmmRows = [];
  for (let i = 1; i <= 70; i++) {
    const a = randn();
    let y = a / 0.35 + randn();
    for (let t = 2015; t <= 2021; t++) {
      const x = randn();
      y = 0.65 * y + 1.2 * x + a + randn() * 0.6;
      gmmRows.push({ id: `I${i}`, yr: t, y, x });
    }
  }
  const g2s = FinAnalytics.panelDynamicGMM({ columns: ["id", "yr", "y", "x"], rows: gmmRows }, { y: "y", x: ["x"], entityCol: "id", timeCol: "yr", variant: "system", twoStep: true });
  assert.equal(g2s.seType, "Windmeijer (2-Step)");
  assert.ok(g2s.se["L1.y"] > 0.05 && g2s.se.x > 0.04, `Windmeijer SE must properly widen finite-sample variance, got ${JSON.stringify(g2s.se)}`);
  // Also assert the fixed sign directly via source/behavior: Windmeijer correction must never shrink SE below the 2-step corrected baseline (verified > 0.051 on this seeded DGP vs inverted ~0.046)
  assert.ok(g2s.se["L1.y"] > 0.050, `Windmeijer L1.y SE should reflect positive correction (got ${g2s.se["L1.y"]})`);

  // 3) P0-3 formatRegTable: LaTeX encloses \caption, tabular, and tablenotes inside \begin{threeparttable}...\end{threeparttable}
  const rt = FinAnalytics.formatRegTable({ models: [g2s], title: "Dynamic GMM", format: "both" });
  const iTptStart = rt.latex.indexOf("\\begin{threeparttable}");
  const iCap = rt.latex.indexOf("\\caption");
  const iTab = rt.latex.indexOf("\\begin{tabular}");
  const iNotesEnd = rt.latex.indexOf("\\end{tablenotes}");
  const iTptEnd = rt.latex.indexOf("\\end{threeparttable}");
  assert.ok(iTptStart > 0 && iCap > iTptStart && iTab > iCap && iNotesEnd > iTab && iTptEnd > iNotesEnd, "formatRegTable LaTeX must enclose caption, tabular, and tablenotes inside threeparttable");

  // 4) P1-1 maxEigenModulusReal: stationary complex-pair VAR(1) (eigenvalues 0.6 ± 0.6i, |λ|=0.8485 < 1) must report isStable === true
  const vRows = [];
  let v1 = 1, v2 = 0;
  for (let t = 0; t < 120; t++) {
    const nv1 = 0.6 * v1 - 0.6 * v2 + randn() * 0.2;
    const nv2 = 0.6 * v1 + 0.6 * v2 + randn() * 0.2;
    vRows.push({ t, v1: nv1, v2: nv2 });
    v1 = nv1; v2 = nv2;
  }
  const vCplx = FinAnalytics.varAnalysis({ columns: ["t", "v1", "v2"], rows: vRows }, { vars: ["v1", "v2"], lags: 1, horizon: 4, bootstrapRuns: 10 });
  assert.equal(vCplx.isStable, true, `Stationary complex-pair VAR(1) must be stable, got maxEig=${vCplx.maxEigenModulus}`);
  assert.ok(vCplx.maxEigenModulus > 0.7 && vCplx.maxEigenModulus < 0.95);

  // 5) P1-2 grsTest: exact GRS (1989) MLE denominator T consistency
  const T = 40, N = 2, K = 1;
  const grsRows = [];
  for (let t = 0; t < T; t++) {
    const f1 = 0.005 + randn() * 0.03;
    grsRows.push({ t, f1, p1: 0.004 + 1.0 * f1 + randn() * 0.015, p2: -0.003 + 0.8 * f1 + randn() * 0.015 });
  }
  const grsOut = FinAnalytics.grsTest({ columns: ["t", "f1", "p1", "p2"], rows: grsRows }, { portfolios: ["p1", "p2"], factors: ["f1"] });
  // Independently compute exact GRS (1989) MLE formula with denominator T for K=1, N=2
  const fMean = grsRows.reduce((a, r) => a + r.f1, 0) / T;
  const fVarMle = grsRows.reduce((a, r) => a + (r.f1 - fMean) ** 2, 0) / T;
  const srF2 = (fMean * fMean) / fVarMle;
  const olsRes = (pKey) => {
    const pMean = grsRows.reduce((a, r) => a + r[pKey], 0) / T;
    const covPf = grsRows.reduce((a, r) => a + (r[pKey] - pMean) * (r.f1 - fMean), 0) / T;
    const beta = covPf / fVarMle;
    const alpha = pMean - beta * fMean;
    return { alpha, res: grsRows.map(r => r[pKey] - alpha - beta * r.f1) };
  };
  const r1 = olsRes("p1"), r2 = olsRes("p2");
  const s11 = r1.res.reduce((a, v) => a + v * v, 0) / T;
  const s22 = r2.res.reduce((a, v) => a + v * v, 0) / T;
  const s12 = r1.res.reduce((a, v, idx) => a + v * r2.res[idx], 0) / T;
  const detS = s11 * s22 - s12 * s12;
  const quad = (s22 * r1.alpha ** 2 - 2 * s12 * r1.alpha * r2.alpha + s11 * r2.alpha ** 2) / detS;
  const exactGrsF = ((T - N - K) / N) * (quad / (1 + srF2));
  assert.ok(Math.abs(grsOut.grsF - exactGrsF) < 1e-6, `GRS F (${grsOut.grsF}) must match exact MLE formula (${exactGrsF})`);

  // 6) P1-3 cointegration: exact scale invariance across 0.001x / 1x / 1000x
  const cBase = [], cSmall = [], cBig = [];
  let rw = 10;
  for (let t = 0; t < 90; t++) {
    rw += randn() * 0.8;
    const cy = 2.0 * rw + randn() * 0.4;
    cBase.push({ t, x: rw, y: cy });
    cSmall.push({ t, x: rw * 0.001, y: cy * 0.001 });
    cBig.push({ t, x: rw * 1000, y: cy * 1000 });
  }
  const eg1 = FinAnalytics.cointegration({ columns: ["t", "x", "y"], rows: cBase }, { y: "y", x: ["x"], timeCol: "t" });
  const eg2 = FinAnalytics.cointegration({ columns: ["t", "x", "y"], rows: cSmall }, { y: "y", x: ["x"], timeCol: "t" });
  const eg3 = FinAnalytics.cointegration({ columns: ["t", "x", "y"], rows: cBig }, { y: "y", x: ["x"], timeCol: "t" });
  assert.equal(eg1.egTest.lags, eg2.egTest.lags);
  assert.equal(eg1.egTest.lags, eg3.egTest.lags);
  assert.ok(Math.abs(eg1.egTest.tauStat - eg2.egTest.tauStat) < 1e-6 && Math.abs(eg1.egTest.tauStat - eg3.egTest.tauStat) < 1e-6, "Engle-Granger cointegration must be strictly scale-invariant");

  // 7) P1-4 yieldCurve: 10Y 5% annual bond off flat 5% semi-annual curve yields |zSpreadBp| < 0.01 bp
  const ycFlat = FinAnalytics.yieldCurve({
    instruments: [
      { maturity: 0.5, couponRate: 0.05, price: 100, freq: 2, type: "par" },
      { maturity: 1, couponRate: 0.05, price: 100, freq: 2, type: "par" },
      { maturity: 2, couponRate: 0.05, price: 100, freq: 2, type: "par" },
      { maturity: 5, couponRate: 0.05, price: 100, freq: 2, type: "par" },
      { maturity: 10, couponRate: 0.05, price: 100, freq: 2, type: "par" },
    ],
    targetBond: { maturity: 10, couponRate: 0.05, marketPrice: 99.518853, freq: 1 },
  });
  assert.ok(Math.abs(ycFlat.zSpreadBp) < 0.01, `Cross-frequency flat curve Z-spread must be ~0 bp, got ${ycFlat.zSpreadBp}`);

  // 8) P1-6 garch11: AR(1) 1-day VaR uses conditional mean mu + phi * r_T
  const garchRows = [];
  let gr = 0.001;
  for (let t = 0; t < 200; t++) {
    gr = 0.0005 + 0.45 * gr + randn() * 0.015;
    if (t === 199) gr = -0.10;
    garchRows.push({ t, r: gr });
  }
  const garchOut = FinAnalytics.garch11({ columns: ["t", "r"], rows: garchRows }, { y: "r", meanModel: "ar1" });
  const expectedCondMean = garchOut.params.mu + garchOut.params.phi * (-0.10);
  assert.ok(Math.abs(garchOut.condMean1d - expectedCondMean) < 1e-5, `GARCH AR(1) condMean1d (${garchOut.condMean1d}) must equal mu + phi*r_T (${expectedCondMean})`);
  const sigma1d = (garchOut.forecastVolAnnPct[0] / 100) / Math.sqrt(252);
  const expectedVar95Pct = (expectedCondMean - 1.6448536269514722 * sigma1d) * 100;
  const naiveMuVar95Pct = (garchOut.params.mu - 1.6448536269514722 * sigma1d) * 100;
  assert.ok(Math.abs(garchOut.var1d95Pct - expectedVar95Pct) < 0.02, `AR(1) 1-day VaR (${garchOut.var1d95Pct}%) must equal exact (condMean1d - 1.645*sig1)*100 (${expectedVar95Pct}%)`);
  assert.ok(garchOut.var1d95Pct < naiveMuVar95Pct - 3.0, `AR(1) VaR (${garchOut.var1d95Pct}%) must be strictly more negative than intercept-only VaR (${naiveMuVar95Pct}%) after -10% shock`);

  // 9) P1-5 exportReplicationCode: Stata 2-way cluster, xtabond2 lag, eventStudy _rel_ev, R/Python cointegration
  const rep = FinFiles.exportReplicationCode({
    lang: "all", title: "PhD Audit Rep", datasetName: "panel.dta",
    models: [
      { kind: "ols", y: "y", x: ["x"], seType: "twoway", clusterCol: ["firm", "year"], winsorPct: 1 },
      { kind: "iv", y: "y", x: ["x"], z: ["z"], seType: "twoway", clusterCol: ["firm", "year"] },
      { kind: "gmm", y: "y", x: ["x"], entityCol: "firm", timeCol: "year", variant: "system", lags: 1, maxInstrumentLag: 4 },
      { kind: "eventStudy", y: "y", entityCol: "firm", timeCol: "year", cohortCol: "first_treat" },
      { kind: "cointegration", y: "y", x: ["x"], timeCol: "year" },
    ],
  });
  assert.ok(!/\b(?:reg|ivregress)\b[^\n]*vce\(cluster\s+\S+\s+\S+\)/.test(rep.stata), "Stata replication must never emit illegal 2-way vce(cluster c1 c2) on reg/ivregress");
  assert.ok(rep.stata.includes("reghdfe") && rep.stata.includes("ivreghdfe"));
  assert.ok(rep.stata.includes("gmm(y, lag(2 4)"));
  assert.ok(rep.stata.includes("_rel_ev"));
  assert.ok(/coint|ur\.df|eg/i.test(rep.r) && /coint/i.test(rep.python), "R and Python replication scripts must support cointegration");
});

test("Wave18回归1：Codex-Class Runtime(10轮不可变前缀/RwLock并行ToolRouter/$out_N驱逐与分页/纪元压缩/插话Steering/Effort档位/多厂商缓存遥测/apply_patch原子回滚与FinSandbox沙盒隔离)", async () => {
  // 1) FinSandbox security escape blocking, infinite-loop kill & financial stdlib
  const escGlobals = await FinSandbox.runScript("return [typeof process, typeof require, typeof fetch, typeof Buffer].join('|');");
  assert.equal(escGlobals.ok, true);
  assert.equal(escGlobals.result, "undefined|undefined|undefined|undefined");
  const escCtor = await FinSandbox.runScript("try { this.constructor.constructor('return process')(); return 'ESCAPED'; } catch (e) { return 'BLOCKED'; }");
  assert.equal(escCtor.result, "BLOCKED");
  const loopKill = await FinSandbox.runScript("while(true){}", {}, { timeoutMs: 250 });
  assert.equal(loopKill.ok, false);
  assert.match(String(loopKill.error || ""), /超时|timeout/i);
  const sbOk = await FinSandbox.runScript(`
    const npv = fin.npv(0.10, [-100, 40, 50, 60]);
    const grp = df([{ k: 'A', v: 10 }, { k: 'A', v: 20 }, { k: 'B', v: 30 }]).groupBy('k').agg({ avg: ['v', 'mean'] }).toRows();
    const fit = stats.ols([3, 5, 7, 9], [1, 2, 3, 4]);
    const L = mat.chol([[4, 2], [2, 5]]);
    const r = rng(42);
    emitTable('SandboxOut', [{ metric: 'NPV', value: Number(npv.toFixed(4)) }]);
    emitFact('sandbox_npv', Number(npv.toFixed(4)), 'USD', 'Verified sandbox DCF');
    emitChart({ type: 'bar', title: 'S', labels: ['A'], series: [{ name: 'V', values: [1] }] });
    print('done:' + npv.toFixed(2));
    return { npv: Number(npv.toFixed(4)), slope: Number(fit.coef[1].toFixed(4)), grpCount: grp.length, l00: L[0][0], u0: r() };
  `);
  assert.equal(sbOk.ok, true);
  assert.equal(sbOk.runtime, "node_vm");
  assert.ok(Math.abs(sbOk.result.npv - 22.7648) < 0.01 && Math.abs(sbOk.result.slope - 2.0) < 1e-6 && sbOk.result.grpCount === 2 && sbOk.result.l00 === 2);
  assert.equal(sbOk.emittedTables.length, 1);
  assert.equal(sbOk.emittedFacts.length, 1);
  assert.equal(sbOk.emittedCharts.length, 1);
  assert.ok(sbOk.stdout.includes("done:22.76"));

  // 2) Codex unified-diff apply_patch (exact + normalized + atomic rollback on failing hunk)
  const fileMap = new Map();
  let fSeq = 0;
  const patchCtx = {
    ...makeCtx({}),
    files: fileMap,
    getFile: id => fileMap.get(id) || null,
    async addFile(meta, payload) {
      const id = "F" + (++fSeq);
      const item = { id, storageId: "s-" + id, ...meta };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
    async updateFile(id, patch, payload) {
      const prev = fileMap.get(id);
      const item = { ...prev.meta, ...patch };
      fileMap.set(id, { meta: item, payload });
      return item;
    },
  };
  await FinDeskTools.execute("write_file", {
    name: "memo.md", format: "md", mode: "create",
    content: "# Valuation Memo\n\nTarget EV/EBITDA: 10.0x\nDiscount Rate: 9.5%\nConclusion: Hold.\n",
  }, patchCtx);
  const pOk = await FinDeskTools.execute("write_file", {
    file: "F1", mode: "apply_patch",
    patch: "*** Begin Patch\n@@\n Target EV/EBITDA: 10.0x\n-Discount Rate: 9.5%\n+Discount Rate: 8.75%\n@@\n-Conclusion: Hold.\n+Conclusion: Outperform.\n*** End Patch",
  }, patchCtx);
  assert.equal(pOk.file, "F1");
  assert.equal(pOk.hunksApplied, 2);
  const patchedText = fileMap.get("F1").payload.content;
  assert.ok(patchedText.includes("8.75%") && patchedText.includes("Outperform."));
  // Multi-hunk patch where hunk 2 fails must atomically roll back hunk 1!
  let threwAtomic = false;
  try {
    await FinDeskTools.execute("write_file", {
      file: "F1", mode: "apply_patch",
      patch: "*** Begin Patch\n@@\n-Discount Rate: 8.75%\n+Discount Rate: 12.0%\n@@\n-Nonexistent Line\n+Should Roll Back\n*** End Patch",
    }, patchCtx);
  } catch { threwAtomic = true; }
  assert.equal(threwAtomic, true, "Failing multi-hunk apply_patch must throw");
  assert.equal(fileMap.get("F1").payload.content, patchedText, "Atomic apply_patch rollback must leave file byte-identical");

  // 3) FinAPI.normalizeUsage multi-provider KV-cache & reasoning telemetry (DeepSeek / OpenAI / Anthropic)
  const uDs = FinAPI.normalizeUsage({ prompt_tokens: 10000, prompt_cache_hit_tokens: 8500, prompt_cache_miss_tokens: 1500, completion_tokens: 500 });
  const uOa = FinAPI.normalizeUsage({ prompt_tokens: 10000, prompt_tokens_details: { cached_tokens: 8000 }, completion_tokens: 600, completion_tokens_details: { reasoning_tokens: 200 } });
  const uAn = FinAPI.normalizeUsage({ input_tokens: 1200, cache_read_input_tokens: 8000, cache_creation_input_tokens: 800, output_tokens: 400 });
  assert.equal(uDs.cacheHitPct, 85);
  assert.equal(uOa.cachedTokens, 8000);
  assert.equal(uOa.reasoningTokens, 200);
  assert.equal(uAn.promptTokens, 10000);
  assert.equal(uAn.cacheHitPct, 80);

  // 4) 10-turn byte-identical prefix stability + RwLock parallel ToolRouter + $out_N eviction/excerpt + mid-run pollSteering + effort tiers + canonical specs
  assert.equal(FinDeskTools.canonicalSpecsJson(), FinDeskTools.canonicalSpecsJson(), "Canonical specs must be byte-stable");
  const canonicalKeys = Object.keys(FinDeskTools.getCanonicalSpecs());
  assert.ok(canonicalKeys.length >= 35, `Expected >= 35 canonical tool specs, got ${canonicalKeys.length}`);
  assert.deepEqual(canonicalKeys, [...canonicalKeys].sort(), "Canonical tool specs must be lexicographically sorted for KV-cache stability");
  assert.equal(FinDeskTools.getLockDomain("update_plan", {}).domain, "plan");
  assert.equal(FinDeskTools.getLockDomain("write_file", { mode: "apply_patch" }).mode, "write");

  const prefixes = [];
  const toolBatches = [];
  const steeredApplied = [];
  const steeringQueue = [];
  let turn = 0;
  let usageSeen = null;
  const runOut = await FinDeskAgent.run({
    messages: [{ role: "user", text: "请用沙盒脚本和批量并行计算完成 10 轮稳定性验证。" }],
    tables: new Map(),
    files: new Map(),
    effort: "fast",
    signal: signal(),
    critic: "off",
    pollSteering: () => steeringQueue.splice(0),
    onSteering(msg) { steeredApplied.push(msg); },
    onToolBatch(info) { toolBatches.push(info); },
    onUsage(u) { usageSeen = u; },
    api: {
      ready: Promise.resolve(),
      getStatus: () => ({ enabled: true, label: "v5-codex-mock" }),
      parseLooseJSON: JSON.parse,
      async chat(msgs, opts) {
        turn++;
        prefixes.push(JSON.stringify([opts?.system || "", msgs[0]?.content || ""]));
        if (turn === 1) {
          // Mixed disjoint batch: plan (write plan) + 2 calculate (read none) -> MUST execute in 1 parallel wave!
          return {
            text: JSON.stringify({
              type: "tools",
              calls: [
                { name: "update_plan", args: { explanation: "Init", steps: [{ step: "Compute", status: "in_progress" }, { step: "Verify", status: "pending" }] } },
                { name: "calculate", args: { expression: "100 * 1.15" } },
                { name: "calculate", args: { expression: "200 * 1.20" } },
              ],
            }),
            usage: { prompt_tokens: 4000, prompt_cache_hit_tokens: 0, completion_tokens: 120 },
          };
        }
        if (turn === 2) {
          // Queue a mid-run steering instruction AND produce an oversized >5KB run_script output to trigger $out_1 eviction!
          steeringQueue.push("请额外汇报总和并确保结果精确。");
          return {
            text: JSON.stringify({
              type: "tool",
              name: "run_script",
              args: {
                code: "const items = Array.from({length: 120}, (_, i) => ({ idx: i, tag: i === 60 ? 'MIDDLE_SENTINEL_V5' : ('row_' + i), val: i * 2 })); emitFact('sentinel_sum', 14280); return { count: items.length, items };",
              },
            }),
            usage: { prompt_tokens: 5000, prompt_cache_hit_tokens: 4000, completion_tokens: 140 },
          };
        }
        if (turn === 3) {
          // Verify steering landed at tail AND $out_1 archive pointer exists; call excerpt({ output: "$out_1", pattern: "MIDDLE_SENTINEL_V5" })
          const tail = String(msgs.at(-1)?.content || "");
          assert.ok(tail.includes("请额外汇报总和"), `Mid-run steering must appear at tail, got: ${tail.slice(-400)}`);
          assert.ok(tail.includes("$out_1"), `Oversized script output must be archived as $out_1, got: ${tail.slice(0, 600)}`);
          return {
            text: JSON.stringify({ type: "tool", name: "excerpt", args: { output: "$out_1", pattern: "MIDDLE_SENTINEL_V5" } }),
            usage: { prompt_tokens: 6000, prompt_cache_hit_tokens: 5200, completion_tokens: 80 },
          };
        }
        if (turn >= 4 && turn <= 9) {
          // Verify excerpt recovered exact middle sentinel on turn 4
          if (turn === 4) {
            assert.ok(String(msgs.at(-1)?.content || "").includes("MIDDLE_SENTINEL_V5"), "excerpt({output:'$out_1'}) must recover archived middle sentinel");
          }
          return {
            text: JSON.stringify({ type: "tool", name: "calculate", args: { expression: `${turn} * 10` } }),
            usage: { prompt_tokens: 6000 + turn * 200, prompt_cache_hit_tokens: 5400 + turn * 180, completion_tokens: 60 },
          };
        }
        return {
          text: JSON.stringify({
            type: "answer",
            text: "# Codex v5.0 运行验证报告\n\n已完成并行计算、沙盒脚本核算（sentinel_sum = 14280）、`$out_1` 虚拟输出检索与中段插话引导吸收，所有 10 轮请求保持字节级前缀不可变并通过全部 14 项确定性审计。".repeat(2),
          }),
          usage: { prompt_tokens: 8000, prompt_cache_hit_tokens: 7400, completion_tokens: 150 },
        };
      },
    },
  });
  assert.equal(prefixes.length, 10);
  assert.equal(new Set(prefixes).size, 1, "All 10 turns must share 100% byte-identical (system + messages[0]) prefix for KV-cache hits");
  assert.ok(toolBatches.some(b => b.parallel === true && b.waveSize === 3), `Expected disjoint 3-tool parallel wave, got ${JSON.stringify(toolBatches)}`);
  assert.ok(steeredApplied.some(s => String(s).includes("请额外汇报总和")), `Expected onSteering confirmation, got ${JSON.stringify(steeredApplied)}`);
  assert.ok(runOut.usage && runOut.usage.prefixByteHash && runOut.usage.cachedTokens > 0 && usageSeen);
  assert.equal(runOut.effort, "fast");
  assert.equal(runOut.audit.passed, true);

  // 5) Discrete Epoch Context Compaction (0 extra LLM calls) preserving FactLedger/plan/deliverables/$out_N
  if (typeof FinDeskAgent.compactMessages === "function") {
    const bigEvents = Array.from({ length: 14 }, (_, i) => ({
      role: i % 2 === 0 ? "assistant" : "user",
      content: `Turn ${i} verbose payload ` + "x".repeat(900),
    }));
    const flComp = FinHarness.createFactLedger();
    flComp.record("run_script", {}, { ok: true, emittedFacts: [{ key: "verified_npv", value: 22.76 }] });
    const compFiles = new Map([["F1", { meta: { id: "F1", name: "memo.md", format: "md", chars: 2400 } }]]);
    const comp = FinDeskAgent.compactMessages(bigEvents, {
      factLedger: flComp,
      plan: { steps: [{ step: "Done", status: "completed" }] },
      files: compFiles,
      outputIndex: [{ id: "$out_1", tool: "run_script", chars: 9500 }],
    });
    assert.ok(comp && comp.compacted === true && Array.isArray(comp.messages) && comp.messages.length < bigEvents.length);
    const ckpt = JSON.stringify(comp.messages);
    assert.ok(ckpt.includes("verified_npv") && ckpt.includes("22.76") && ckpt.includes("$out_1") && ckpt.includes("memo.md"), `Compaction checkpoint missing critical state: ${ckpt.slice(0, 400)}`);
  }
});

test("Wave18回归2：Live Financial Intel(SSRF 11/11阻断/48K系统上限与缓存透传/fetch_url自动建表/research_fanout并行去重权威排序/arXiv BibTeX)与24技能+FactLedger v5.0零误报", async () => {
  const { spawn } = await import("node:child_process");
  const http = await import("node:http");

  // 1) Ephemeral local mock upstream LLM + ephemeral studio/server.mjs testing SSRF 11/11 + 48KB system cap + cache usage passthrough
  let upstreamReqBody = null;
  const mockUpstream = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      upstreamReqBody = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({
        id: "cmpl-v5",
        model: "mock-codex",
        choices: [{ message: { role: "assistant", content: '{"type":"answer","text":"ok"}' } }],
        usage: {
          prompt_tokens: 9000,
          prompt_cache_hit_tokens: 8100,
          prompt_cache_miss_tokens: 900,
          completion_tokens: 120,
          completion_tokens_details: { reasoning_tokens: 40 },
        },
      }));
    });
  });
  await new Promise(resolve => mockUpstream.listen(0, "127.0.0.1", resolve));
  const upstreamPort = mockUpstream.address().port;

  const srvPort = 4198;
  const srvUrl = `http://127.0.0.1:${srvPort}`;
  const srvProc = spawn(process.execPath, ["studio/server.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(srvPort), HOST: "127.0.0.1", FINDEX_MODEL_API_KEY: "", DEEPSEEK_API_KEY: "", FINDEX_MODEL_BASE_URL: "" },
    stdio: "ignore",
  });
  try {
    const t0 = Date.now();
    while (Date.now() - t0 < 10000) {
      try { const r = await fetch(`${srvUrl}/api/status`); if (r.ok) break; } catch {}
      await new Promise(r => setTimeout(r, 120));
    }

    // 1a) SSRF 11/11 private/loopback/metadata/hex-IPv6/decimal-IPv4/internal URLs blocked
    const ssrfUrls = [
      "http://127.0.0.1/secret",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::ffff:127.0.0.1]/admin",
      "http://[::ffff:7f00:1]/admin",
      "http://[::ffff:a9fe:a9fe]/meta",
      "http://[::1]/local",
      "http://localhost/etc",
      "http://service.internal/api",
      "http://printer.local/",
      "http://2130706433/",
      "http://198.18.0.1/",
    ];
    for (const u of ssrfUrls) {
      const r = await fetch(`${srvUrl}/api/fetch-url?url=${encodeURIComponent(u)}`);
      assert.ok(r.status === 400 || r.status === 403, `SSRF URL ${u} must be rejected (400/403), got ${r.status}`);
    }

    // 1b) Codex Proxy: 32KB system prompt passes untruncated, >48KB returns HTTP 400, cache & reasoning usage preserved
    const sys32k = "S".repeat(32000);
    const chatOk = await fetch(`${srvUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        config: {
          baseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
          apiKey: "test-local-only",
          model: "mock-codex",
        },
        system: sys32k,
        reasoning_effort: "medium",
        messages: [{ role: "user", content: "ping" }],
        stream: false,
      }),
    });
    assert.equal(chatOk.status, 200);
    const chatJson = await chatOk.json();
    assert.equal(upstreamReqBody?.messages?.[0]?.content?.length, 32000, "32KB system prompt must NOT be truncated");
    assert.equal(chatJson.usage?.prompt_cache_hit_tokens, 8100);
    assert.equal(chatJson.usage?.cached_tokens, 8100);
    assert.equal(chatJson.usage?.reasoning_tokens, 40);

    const chatTooBig = await fetch(`${srvUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        config: {
          baseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
          apiKey: "test-local-only",
          model: "mock-codex",
        },
        system: "S".repeat(52000),
        messages: [{ role: "user", content: "ping" }],
        stream: false,
      }),
    });
    assert.equal(chatTooBig.status, 400, ">48KB system prompt must fail loudly with HTTP 400 instead of silent truncation");
  } finally {
    try { srvProc.kill("SIGKILL"); } catch {}
    await new Promise(resolve => mockUpstream.close(resolve));
  }

  // 2) Mocked FinMarket live-intel tools: fetch_url auto-table T* registration, research_fanout dedup/authority ranking, papers BibTeX
  const origFinMarket = globalThis.FinMarket;
  try {
    globalThis.FinMarket = {
      ...origFinMarket,
      fetchUrl: async (url) => ({
        url, finalUrl: url, title: "Treasury Yields Table", chars: 1200,
        outline: [{ level: 1, title: "Yields" }],
        text: "# Yields\n\nUS 10Y Treasury Yield is 4.88%.",
        extractedTables: [{ title: "US_Treasury_Curve", headers: ["Tenor", "YieldPct"], rows: [["2Y", "4.35"], ["10Y", "4.88"]] }],
      }),
      webSearch: async () => ({
        items: [
          { title: "SEC 10-K Mirror", url: "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/nvda-2026.htm?utm_source=bing", source: "SEC", snippet: "Official 10-K filing" },
          { title: "Random Blog", url: "https://example-blog.org/nvda-notes", source: "Blog", snippet: "Blog summary" },
        ],
      }),
      filings: async () => ({
        items: [
          { title: "NVIDIA FY2026 Form 10-K", url: "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/nvda-2026.htm", source: "SEC EDGAR", date: "2026-02-26", form: "10-K" },
        ],
      }),
      analystConsensus: async () => ({
        symbol: "NVDA", targetPrice: { mean: 224.23 }, ratings: { consensus: "Strong Buy", brokerCount: 42 },
        sourceUrls: ["https://www.nasdaq.com/market-activity/stocks/nvda/analyst-research"],
      }),
      papers: async () => ({
        items: [
          { title: "Robust Panel SE", year: 2025, doi: "10.1093/rfs/hhn053", arxivId: "2501.00123v2", url: "https://arxiv.org/abs/2501.00123v2", source: "arXiv", bibtex: "@article{robust2025, title={Robust Panel SE}}" },
        ],
      }),
    };

    const ctx = { ...makeCtx({}), outputStore: Object.create(null), outputIndex: [] };
    const fOut = await FinDeskTools.execute("fetch_url", { url: "https://home.treasury.gov/yields" }, ctx);
    assert.ok(Array.isArray(fOut.registeredTables) && fOut.registeredTables.length === 1 && ctx.tables.has("T1"), "fetch_url must auto-register extracted HTML tables as T*");

    const fanOut = await FinDeskTools.execute("research_fanout", {
      queries: [
        { channel: "web", query: "NVDA 10-K" },
        { channel: "filings", symbol: "NVDA" },
        { channel: "consensus", symbol: "NVDA" },
        { channel: "papers", query: "panel standard errors" },
      ],
    }, ctx);
    assert.ok(Array.isArray(fanOut.evidence) && fanOut.evidence.length >= 3);
    // Canonical URL dedup must merge the SEC 10-K URL (with vs without ?utm_source=bing)
    const secHits = fanOut.evidence.filter(e => String(e.url || "").includes("nvda-2026.htm"));
    assert.equal(secHits.length, 1, "research_fanout must deduplicate canonical URLs stripping utm_*");
    // Authority ranking must place official SEC filing ahead of general blog
    const secIdx = fanOut.evidence.findIndex(e => String(e.url || "").includes("nvda-2026.htm"));
    const blogIdx = fanOut.evidence.findIndex(e => String(e.url || "").includes("example-blog.org"));
    assert.ok(secIdx >= 0 && (blogIdx < 0 || secIdx < blogIdx), "Official SEC filing must rank ahead of general blog");

    const pRes = await FinDeskTools.execute("papers", { query: "panel standard errors" }, ctx);
    assert.ok(pRes.items[0].bibtex && pRes.items[0].bibtex.startsWith("@article"));

    // 3) 24-Skill Routing + FactLedger v5.0 Grounding (0 FP on canonical URLs, UTM variants & arXiv versions!)
    const rScript = FinSkills.routeSkills("请用 run_script 沙盒脚本写自定义蒙特卡洛路径并用 apply_patch 修补报告").active.map(s => s.id);
    const rIntel = FinSkills.routeSkills("请用 research_fanout 检索巨潮公告、SEC 10-K、东财一致预期与中债收益率曲线").active.map(s => s.id);
    assert.ok(rScript.includes("codex-script-custom-modeling"));
    assert.ok(rIntel.includes("intel-live-filings-consensus"));

    const fl5 = FinHarness.createFactLedger();
    fl5.record("run_script", {}, { ok: true, emittedFacts: [{ key: "custom_npv", value: 22.76 }] });
    fl5.record("filings", { symbol: "NVDA" }, { items: [{ title: "FY2026 10-K", url: "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/nvda-2026.htm" }] });
    fl5.record("consensus", { symbol: "NVDA" }, { targetPrice: { mean: 224.23 }, sourceUrls: ["https://www.nasdaq.com/market-activity/stocks/nvda/analyst-research"] });
    fl5.record("yield_curves", { market: "both" }, { us: { date: "2026-12-12", tenors: [{ tenor: "10Y", yieldPct: 4.88 }] }, sourceUrls: ["https://home.treasury.gov/yields"] });
    fl5.record("research_fanout", {}, fanOut);

    const groundedDoc = [
      "# Findex v5.0 深度投研报告",
      "自定义沙盒 NPV = 22.76，Nasdaq 一致目标价 224.23 美元，美债 10Y = 4.88%。",
      "- 官方年报：https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/nvda-2026.htm",
      "- 分析师一致预期：https://www.nasdaq.com/market-activity/stocks/nvda/analyst-research?utm_medium=share",
      "- 学术工作论文：https://arxiv.org/abs/2501.00123v1 (DOI: 10.1093/rfs/hhn053)",
    ].join("\n");
    const aud5 = FinHarness.auditDocument(groundedDoc, { factLedger: fl5, userQuestion: "综合投研报告" });
    assert.equal(aud5.engineReport.length, 14);
    assert.equal(aud5.passed, true, `FactLedger v5.0 grounded doc must pass 14/14 with 0 FP, got: ${JSON.stringify(aud5.errors)}`);

    // 4) Lock #251: loadPapers must upgrade working-paper record (NBER 10.3386/*) to published journal DOI & keep max citations
    const origFetchPapers = globalThis.fetch;
    try {
      globalThis.fetch = async (url) => {
        const u = String(url || "");
        if (u.includes("api.openalex.org")) {
          return {
            ok: true,
            json: async () => ({
              results: [{
                id: "https://openalex.org/W1",
                doi: "https://doi.org/10.3386/w11280",
                display_name: "Estimating Standard Errors in Finance Panel Data Sets: Comparing Approaches",
                publication_year: 2005,
                cited_by_count: 14500,
                authorships: [{ author: { display_name: "Mitchell A. Petersen" } }],
                primary_location: { source: { display_name: "NBER Working Paper Series" } },
                open_access: { oa_url: "https://www.nber.org/papers/w11280.pdf" },
              }],
            }),
          };
        }
        if (u.includes("api.crossref.org")) {
          return {
            ok: true,
            json: async () => ({
              message: {
                items: [{
                  DOI: "10.1093/rfs/hhn053",
                  title: ["Estimating Standard Errors in Finance Panel Data Sets: Comparing Approaches"],
                  author: [{ given: "Mitchell A.", family: "Petersen" }],
                  published: { "date-parts": [[2009]] },
                  "container-title": ["Review of Financial Studies"],
                  "is-referenced-by-count": 9966,
                  URL: "https://doi.org/10.1093/rfs/hhn053",
                }],
              },
            }),
          };
        }
        return { ok: false, text: async () => "", json: async () => ({}) };
      };
      const merged = await origFinMarket.loadPapers({ query: "Petersen 2009 panel standard errors", count: 3, includePreprints: false, fresh: true });
      assert.equal(merged.items.length, 1, "Same-title NBER working paper and RFS journal record must merge into 1");
      assert.equal(merged.items[0].doi, "10.1093/rfs/hhn053", "Published journal DOI must supersede NBER 10.3386/* DOI");
      assert.equal(merged.items[0].venue, "Review of Financial Studies");
      assert.equal(merged.items[0].journal, "Review of Financial Studies");
      assert.equal(merged.items[0].citations, 14500, "Must keep max citation count across merged records");
      assert.equal(merged.items[0].citedByCount, 14500);
      assert.equal(merged.items[0].oaUrl, "https://www.nber.org/papers/w11280.pdf");
    } finally {
      globalThis.fetch = origFetchPapers;
    }
  } finally {
    globalThis.FinMarket = origFinMarket;
  }
});

test("Wave19回归1：金融计量学 Chap 2-7 专精引擎(exact studentTail/White-RESET-U型-GKX OOS R2/Bartik BHJ<1e-10+Hansen J/Panel RE-Hausman-BPLM-T2 FE≡FD-xtsum/FMB Petersen+FF 2x3/constantMean事件研究+Cowan+Corrado)", async () => {
  const mulberry = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const makeRn = (seed) => {
    const u = mulberry(seed);
    return () => Math.sqrt(-2 * Math.log(Math.max(1e-12, u()))) * Math.cos(2 * Math.PI * u());
  };
  const toDs = (rows) => ({ columns: Object.keys(rows[0]), rows });
  const regTable = async (rows, name) => FinStore.fromDataset(name, {
    columns: Object.keys(rows[0]),
    numericColumns: Object.keys(rows[0]).filter(k => typeof rows[0][k] === "number"),
    rows,
    format: "CSV",
  });

  // 1) Chap 2: exact studentTail Welch & pooled two-sample t-test, oneSampleMean, Jarque-Bera via describe tool
  const gRows = [];
  for (let i = 0; i < 10; i++) gRows.push({ g: "A", v: 10 + (i % 3) * 0.5 });
  for (let i = 0; i < 10; i++) gRows.push({ g: "B", v: 12.2 + (i % 4) * 1.1 });
  const tDirect = FinAnalytics.tTest(toDs(gRows), { y: "v", groupCol: "g" });
  assert.ok(tDirect.welch && tDirect.welch.df > 10 && tDirect.welch.df < 18, "Small-sample Welch df must use Satterthwaite approximation");
  assert.ok(tDirect.pooled && tDirect.pooled.df === 18 && tDirect.welch.p > tDirect.pooled.p, "Exact studentTail p-value on smaller Welch df must exceed pooled Student p-value");
  const descEntry = await regTable(gRows, "g_test.csv");
  const ctxDesc = makeCtx({ T1: descEntry });
  const descTool = await FinDeskTools.execute("describe", { table: "T1", columns: ["v"], byGroup: "g", oneSampleMean: 10.5, jarqueBera: true }, ctxDesc);
  assert.ok(descTool && (descTool.stats?.length || descTool.summary?.length || descTool.byGroup));

  // 2) Chap 3: White (1980), Ramsey RESET, U-shape turning point + Lind-Mehlum + centered VIF, Gu-Kelly-Xiu OOS R2 & VI_j
  const rn3 = makeRn(303);
  const uRows = [];
  for (let i = 0; i < 180; i++) {
    const x = 10 + (i / 179) * 80;
    const x2 = x * x;
    const y = 200 - 4 * x + 0.04 * x2 + rn3() * (0.5 + 0.04 * x);
    uRows.push({ y, x, x2, z: rn3() });
  }
  const diag3 = FinAnalytics.olsDiagnostics(toDs(uRows), { y: "y", x: ["x", "x2", "z"], quadraticVar: "x", quadraticSqVar: "x2", oosSplit: 0.7 });
  assert.ok(diag3.whiteP < 0.05, "White test must detect heteroskedasticity");
  assert.ok(Math.abs(diag3.uShape.turningPoint - 50) < 2.0 && diag3.uShape.insideRange === true && diag3.uShape.significantU5Pct === true);
  assert.ok(diag3.uShape.rawVif.linear > 15 && diag3.uShape.centeredVif.linear < 1.5, "Centering must drop quadratic VIF from >15 to ~1");
  assert.ok(diag3.oos.r2OosZero > 0.95 && diag3.oos.r2OosMean > 0.80 && diag3.oos.variableImportance.length === 3);

  // 3) Chap 4: Bartik Shift-Share IV BHJ ssaggregate (<1e-10 equivalence) + cluster-robust Hansen J
  const rn4 = makeRn(404);
  const K = 8, L = 60;
  const shocks = Array.from({ length: K }, (_, k) => (k - 3.5) * 0.6 + rn4() * 0.3);
  const bRows = [];
  for (let l = 0; l < L; l++) {
    const rawW = Array.from({ length: K }, (_, k) => 0.05 + Math.abs(Math.sin((l + 1) * (k + 1.3))));
    const sumW = rawW.reduce((a, b) => a + b, 0);
    const w = rawW.map(v => v / sumW);
    const b = w.reduce((s, wk, k) => s + wk * shocks[k], 0);
    const endog = rn4();
    const x = 1.5 * b + 0.8 * endog + rn4() * 0.3;
    const y = 2.0 * x + 0.9 * endog + rn4() * 0.4;
    const row = { y, x, pop: 10 + (l % 5) * 3, z1: b, z2: b * 0.7 + rn4() * 0.2, cl: l % 12 };
    w.forEach((wk, k) => { row[`s${k}`] = wk; });
    bRows.push(row);
  }
  const bartikOut = FinAnalytics.bartikIV(toDs(bRows), {
    y: "y", x: "x", weightCol: "pop",
    shareCols: Array.from({ length: K }, (_, k) => `s${k}`),
    shocks,
  });
  assert.ok(bartikOut.equivalenceDiff < 1e-10, `BHJ ssaggregate equivalence diff must be <1e-10, got ${bartikOut.equivalenceDiff}`);
  assert.ok(Math.abs(bartikOut.betaShock - 2.0) < 0.35 && bartikOut.bhjSe > 0);
  const ivOut = FinAnalytics.regressIV(toDs(bRows), { y: "y", x: "x", seType: "cluster", clusterCol: "cl" }, ["z1", "z2"]);
  assert.ok(ivOut.hansenJ && ivOut.hansenJ.seType === "cluster" && ivOut.hansenJ.p > 0.05, "Valid cluster IV must pass Hansen J");

  // 4) Chap 5: Panel RE, Hausman + Mundlak CRE, BP-LM, T=2 FE === FD + T=4 Wooldridge AR1, xtsum Zhou warning, betweenR2/overallR2
  const rn5 = makeRn(505);
  const pRows = [];
  for (let i = 0; i < 40; i++) {
    const ai = rn5() * 2.5;
    const slow = 10 + i * 0.5;
    for (let t = 0; t < 4; t++) {
      const x = 0.7 * ai + rn5();
      const y = 1.0 + 1.8 * x + ai + rn5() * 0.5;
      pRows.push({ firm: `F${i}`, yr: 2020 + t, y, x, slow: slow + rn5() * 0.02 });
    }
  }
  const reOut = FinAnalytics.panelRE(toDs(pRows), { y: "y", x: ["x"], idCol: "firm", timeCol: "yr" });
  const hOut = FinAnalytics.hausmanTest(toDs(pRows), { y: "y", x: ["x"], idCol: "firm", timeCol: "yr" });
  const bpOut = FinAnalytics.bpLmTest(toDs(pRows), { y: "y", x: ["x"], idCol: "firm", timeCol: "yr" });
  assert.ok(reOut.thetaMean > 0 && reOut.thetaMean < 1);
  assert.equal(hOut.recommendation, "FE", "Correlated ai & x must select FE via Hausman");
  assert.ok(hOut.p < 0.01 && hOut.mundlak && hOut.mundlak.p < 0.01);
  assert.equal(bpOut.recommendation, "RE", "Strong panel variance must reject Pooled OLS via BP-LM");

  const t2Rows = pRows.filter(r => r.yr <= 2021);
  const feT2 = FinAnalytics.regress(toDs(t2Rows), { y: "y", x: "x", idCol: "firm", timeCol: "yr", entityFE: true });
  const fdT2 = FinAnalytics.panelFD(toDs(t2Rows), { y: "y", x: ["x"], idCol: "firm", timeCol: "yr" });
  const feCoef = feT2.terms.find(t => t.name === "x").coef;
  const fdCoef = fdT2.terms.find(t => t.name === "x").coef;
  assert.ok(Math.abs(feCoef - fdCoef) < 1e-10, `FE must identically equal FD at T=2, got |${feCoef} - ${fdCoef}|`);
  assert.ok(Number.isFinite(feT2.betweenR2) && Number.isFinite(feT2.overallR2));

  const fdT4 = FinAnalytics.panelFD(toDs(pRows), { y: "y", x: ["x"], idCol: "firm", timeCol: "yr" });
  assert.ok(fdT4.wooldridgeTest && Number.isFinite(fdT4.wooldridgeTest.rhoDeltaE) && Number.isFinite(fdT4.wooldridgeP));
  const xtsOut = FinAnalytics.xtsum(toDs(pRows), { columns: ["x", "slow"], idCol: "firm" });
  assert.equal(xtsOut.variables.find(v => v.variable === "slow").zhouWarning, true, "Near time-invariant variable must trigger Zhou (2001) warning");

  // 5) Chap 6-7: FMB Petersen diagnostic, FF 2x3 constructFactors, constantMean EventStudy + Cowan + Corrado + saveEventsAs
  const rn6 = makeRn(606);
  const fmRows = [];
  for (let f = 0; f < 30; f++) {
    const feX = rn6() * 2, feE = rn6() * 2;
    for (let t = 1; t <= 12; t++) {
      const x = feX + rn6() * 0.2;
      fmRows.push({ firm: `S${f}`, period: t, ret: 0.01 + 0.02 * x + 0.01 * feE + rn6() * 0.01, x, me: 10 + f * 5, bm: 0.3 + (f % 5) * 0.3, mom: rn6() * 0.1 });
    }
  }
  const fmbOut = FinAnalytics.famaMacBeth(toDs(fmRows), { y: "ret", x: ["x"], idCol: "firm", timeCol: "period" });
  assert.ok(fmbOut.petersenDiagnostic && fmbOut.petersenDiagnostic.theoreticalSeInflation > 2.0 && fmbOut.petersenDiagnostic.twowayToFmSeRatio > 2.0);
  const facOut = FinAnalytics.constructFactors(toDs(fmRows), { timeCol: "period", retCol: "ret", sizeCol: "me", bmCol: "bm", momCol: "mom" });
  assert.equal(facOut.factors.length, 12);

  const rn7 = makeRn(707);
  const evRows = [];
  for (let e = 0; e < 25; e++) {
    for (let d = -60; d <= 5; d++) {
      const mkt = rn7() * 0.01;
      const abn = (d >= 0 && d <= 2) ? 0.018 : 0;
      evRows.push({ eventId: `E${e}`, relDay: d, ret: 0.001 + mkt + abn + rn7() * 0.008, mkt });
    }
  }
  const evEntry = await regTable(evRows, "ev_panel.csv");
  const ctxEv = makeCtx({ T1: evEntry });
  const evTool = await FinDeskTools.execute("asset_pricing", {
    kind: "marketEventStudy", table: "T1", idCol: "eventId", relDayCol: "relDay", retCol: "ret", marketRetCol: "mkt",
    model: "constantMean", estWindow: [-60, -11], eventWindow: [-2, 2], saveEventsAs: "event_cars",
  }, ctxEv);
  assert.equal(evTool.model, "constantMean");
  assert.ok(evTool.caar.pCowan < 0.01 && evTool.caar.pCorrado < 0.01 && evTool.eventResults.length === 25 && evTool.pathDiagnostics);
  assert.ok(ctxEv.tables.size >= 2, "saveEventsAs must register per-event CAR table into workspace");
});

test("Wave19回归2：金融计量学 Chap 9-14 专精引擎(Tobit三类ME/TruncReg/MLogit反转/PSM-SCM/PCA-KMO/MLE三检验/DCC-GARCH/ACF-ARIMA周期与过度差分/VAR/GJR vs EGARCH/volTriplet/复现代码)与27技能+E10/E11/A5审计", async () => {
  const mulberry = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const makeRn = (seed) => {
    const u = mulberry(seed);
    return () => Math.sqrt(-2 * Math.log(Math.max(1e-12, u()))) * Math.cos(2 * Math.PI * u());
  };
  const toDs = (rows) => ({ columns: Object.keys(rows[0]), rows });

  // 1) Chap 9: Tobit (3 MEs + exact McDonald-Moffitt), TruncReg, MLogit (RRR + sign reversal), fitGLM (lrChi2 + classification)
  const rn9 = makeRn(909);
  const tobRows = [];
  for (let i = 0; i < 300; i++) {
    const x = rn9();
    const yStar = -0.3 + 2.0 * x + rn9();
    tobRows.push({ x, y: Math.max(0, yStar), bin: yStar > 0 ? 1 : 0 });
  }
  const tobOut = FinAnalytics.tobitReg(toDs(tobRows), { y: "y", x: ["x"], lower: 0 });
  const meX = tobOut.marginalEffects[0];
  assert.ok(meX.latent > meX.unconditional && meX.unconditional > meX.conditionalPositive);
  assert.ok(Math.abs((tobOut.mcdonaldMoffitt.xIntensiveMargin + tobOut.mcdonaldMoffitt.xExtensiveMargin) - meX.unconditional) < 1e-6, "McDonald-Moffitt intensive + extensive must equal unconditional ME");
  const trOut = FinAnalytics.truncReg(toDs(tobRows.filter(r => r.y > 0)), { y: "y", x: ["x"], lower: 0 });
  assert.ok(trOut.terms.find(t => t.name === "x").coef > trOut.olsComparison.xCoefOlsTruncated, "TruncReg MLE must correct OLS attenuation bias");
  const glmOut = FinAnalytics.fitGLM(toDs(tobRows), { y: "bin", x: ["x"], family: "logit" });
  assert.ok(glmOut.lrChi2 > 100 && glmOut.classification && glmOut.classification.accuracy > 0.75);

  const u9 = mulberry(910);
  const mlRows = [];
  for (let i = 0; i < 360; i++) {
    const x = (u9() - 0.5) * 4;
    const e1 = Math.exp(0.2 + 0.6 * x), e2 = Math.exp(-0.3 + 2.4 * x), denom = 1 + e1 + e2;
    const r = u9();
    mlRows.push({ x, y: r < 1 / denom ? 0 : r < (1 + e1) / denom ? 1 : 2 });
  }
  const mlOut = FinAnalytics.multinomialLogit(toDs(mlRows), { y: "y", x: ["x"], baseOutcome: 0 });
  assert.equal(mlOut.hasSignReversal, true, "Multinomial logit must detect sign reversal between positive coef and negative AME");

  // 2) Chap 10: PSM (AUC, ATE, Mahalanobis) & SCM (standardization, pre-RMSPE filter, one-sided p)
  const rn10 = makeRn(1010);
  const psmRows = [];
  for (let i = 0; i < 160; i++) {
    const x1 = rn10(), x2 = rn10();
    const p = 1 / (1 + Math.exp(-(0.8 * x1 - 0.5 * x2)));
    const tr = ((i * 37) % 100) / 100 < p ? 1 : 0;
    psmRows.push({ tr, y: 2 + 1.5 * x1 - 0.7 * x2 + 3.0 * tr + rn10() * 0.5, x1, x2 });
  }
  const psmOut = FinAnalytics.psmMatch(toDs(psmRows), { treatment: "tr", y: "y", covariates: ["x1", "x2"] });
  const psmMah = FinAnalytics.psmMatch(toDs(psmRows), { treatment: "tr", y: "y", covariates: ["x1", "x2"], method: "mahalanobis" });
  assert.ok(psmOut.psRocAuc > 0.6 && psmOut.psRocAuc < 0.95 && Math.abs(psmOut.att.coef - 3.0) < 0.6 && Math.abs(psmOut.ate.coef - 3.0) < 0.6 && Math.abs(psmMah.att.coef - 3.0) < 0.6);

  const scmRows = [];
  for (let u = 0; u < 8; u++) {
    for (let t = 1; t <= 12; t++) {
      scmRows.push({ unit: `U${u}`, yr: t, y: 10 + 0.5 * t + u * 1.2 + (u === 0 && t > 8 ? -4.5 : 0) + (u % 3) * 0.1 * Math.sin(t), gdp: 100 + u * 50 + t * 2 });
    }
  }
  const scmOut = FinAnalytics.synthControl(toDs(scmRows), { idCol: "unit", timeCol: "yr", y: "y", treatedUnit: "U0", treatmentTime: 9, predictors: ["gdp"], standardizePredictors: true, preRmspeFilterRatio: 2 });
  assert.ok(Number.isFinite(scmOut.oneSidedGapPValue) && Number.isFinite(scmOut.filteredPlaceboP));

  // 3) Chap 11: PCA (Bartlett, KMO, Kaiser=2), MLE Triple Test (W >= LR >= LM), DCC-GARCH + Kupiec VaR
  const rn11 = makeRn(1111);
  const pcaRows = [];
  for (let i = 0; i < 150; i++) {
    const f1 = rn11(), f2 = rn11();
    pcaRows.push({
      a1: 0.9 * f1 + rn11() * 0.25, a2: 0.85 * f1 + rn11() * 0.25, a3: 0.8 * f1 + rn11() * 0.3,
      b1: 0.9 * f2 + rn11() * 0.25, b2: 0.85 * f2 + rn11() * 0.25, b3: 0.8 * f2 + rn11() * 0.3,
    });
  }
  const pcaOut = FinAnalytics.pcaAnalysis(toDs(pcaRows), { columns: ["a1", "a2", "a3", "b1", "b2", "b3"] });
  assert.ok(pcaOut.kmo > 0.65 && pcaOut.bartlettP < 1e-10 && pcaOut.kaiserCount === 2);
  const mleOut = FinAnalytics.mleTripleTest({ dataset: toDs(pcaRows), y: "a1", x: ["a2", "b1"], restrictVars: ["b1"] });
  assert.ok(mleOut.wald.stat >= mleOut.lr.stat - 1e-9 && mleOut.lr.stat >= mleOut.lm.stat - 1e-9, "Finite-sample W >= LR >= LM inequality must hold");

  const dccRows = [];
  for (let t = 0; t < 240; t++) {
    const rho = 0.25 + 0.55 * (t > 120 ? 1 : 0);
    const z1 = rn11(), z2 = rho * z1 + Math.sqrt(1 - rho * rho) * rn11();
    dccRows.push({ t, r1: 0.015 * z1, r2: 0.018 * z2 });
  }
  const dccOut = FinAnalytics.dccGarch(toDs(dccRows), { vars: ["r1", "r2"], timeCol: "t" });
  assert.ok(dccOut.isStationary && dccOut.varBacktest && Number.isFinite(dccOut.varBacktest.kupiecP));

  // 4) Chap 12-14: Univariate acfPacf, ARIMA complex-root cycle & over-differencing, VAR HQIC/cumIRF/orderingSensitivity, GJR vs EGARCH + volTriplet
  const rn12 = makeRn(1212);
  const arSeries = [0, 0, 0];
  for (let t = 3; t < 220; t++) arSeries.push(1.15 * arSeries[t - 1] - 0.50 * arSeries[t - 2] + 0.05 * arSeries[t - 3] + rn12() * 0.4);
  const acfOut = FinAnalytics.acfPacf(arSeries, { maxLag: 10 });
  assert.equal(acfOut.acf.length, 10);
  const arimaOut = FinAnalytics.arimaModel(arSeries, { p: 3, d: 0, q: 0 });
  assert.ok(arimaOut.dominantCyclePeriod > 8 && arimaOut.dominantCyclePeriod < 16 && arimaOut.oosRmse > 0);
  const overDiffOut = FinAnalytics.arimaModel(Array.from({ length: 180 }, () => rn12()), { p: 0, d: 1, q: 0 });
  assert.equal(overDiffOut.overDifferenced, true, "First-differencing white noise must trigger overDifferenced warning");

  const varRows = [];
  let vx = 0, vy = 0;
  for (let t = 0; t < 160; t++) {
    const nx = 0.5 * vx + 0.2 * vy + rn12();
    const ny = 0.35 * vx + 0.4 * vy + 0.6 * rn12() + 0.8 * (nx - 0.5 * vx - 0.2 * vy);
    vx = nx; vy = ny;
    varRows.push({ t, vx, vy });
  }
  const varOut = FinAnalytics.varAnalysis(toDs(varRows), { vars: ["vx", "vy"], lags: 1 });
  assert.ok(Number.isFinite(varOut.hqic) && varOut.cumulativeIrf && varOut.orderingSensitivity && varOut.forecast);

  const rn14 = makeRn(1414);
  const gRet = [];
  let s2 = 0.0002;
  for (let t = 0; t < 500; t++) {
    const e = Math.sqrt(s2) * rn14();
    gRet.push(0.0003 + e);
    s2 = 0.00001 + 0.05 * e * e + (e < 0 ? 0.18 * e * e : 0) + 0.78 * s2;
  }
  const gjrOut = FinAnalytics.garchFamily(gRet, { variant: "gjr" });
  const egOut = FinAnalytics.garchFamily(gRet, { variant: "egarch" });
  assert.ok(gjrOut.gamma > 0 && gjrOut.newsImpactCurve.length >= 5, "GJR-GARCH leverage must yield gamma > 0");
  assert.ok(egOut.gamma < 0 && egOut.newsImpactCurve.length >= 5, "EGARCH leverage must yield opposite sign gamma < 0");
  const vtOut = FinAnalytics.volTriplet(toDs(gRet.slice(0, 60).map((r, i) => ({ ret: r, mkt: r * 0.8 + rn14() * 0.003, vol: 1e6 + i * 5e4 }))), { retCol: "ret", marketRetCol: "mkt", volumeCol: "vol" });
  assert.ok(vtOut.vol1 > 0 && vtOut.vol2 > 0 && vtOut.vol3 > 0 && vtOut.amihud > 0);

  // 5) Replication Exporter for new Chap 5/9/11/14 models across Stata / R / Python
  for (const kind of ["re", "fd", "tobit", "truncreg", "mlogit", "bartik", "pca", "arima", "gjr", "egarch", "dcc_garch"]) {
    const repStata = FinFiles.exportReplicationCode({ lang: "stata", title: `Rep_${kind}`, models: [{ kind, y: "y", x: ["x"], entity: "firm", time: "yr" }] });
    const repPy = FinFiles.exportReplicationCode({ lang: "python", title: `Rep_${kind}`, models: [{ kind, y: "y", x: ["x"], entity: "firm", time: "yr" }] });
    assert.ok(String(repStata?.code || repStata || "").length > 40 && String(repPy?.code || repPy || "").length > 40, `Replication template missing for ${kind}`);
  }

  // 6) Harness v5.1: 27 skills + FactLedger v5.1 + symmetric 14/14 + E10 / E11 / A5 trap catches & honest passes
  assert.equal(FinSkills.CATALOG.length, 27);
  const r25 = FinSkills.routeSkills("请使用 Hausman 检验、BP-LM 与 Bartik Shift-Share ssaggregate 完成面板实证").active.map(s => s.id);
  const r26 = FinSkills.routeSkills("请估计 Tobit 三类边际效应、mlogit RRR 与 PCA KMO/Bartlett 球形度检验").active.map(s => s.id);
  const r27 = FinSkills.routeSkills("请运行 ARMA 复特征根周期分解、GJR-GARCH 与 EGARCH 杠杆非对称对比及 DCC-GARCH VaR").active.map(s => s.id);
  assert.ok(r25.includes("econ-ols-iv-panel-mastery") && r26.includes("econ-ldv-matching-pca-mle") && r27.includes("econ-ts-arma-var-garch-family"));

  const fl51 = FinHarness.createFactLedger();
  fl51.record("robustness", { kind: "hausman" }, { chi2: 28.4, p: 0.0001, recommendation: "FE" });
  fl51.record("robustness", { kind: "pca" }, { kmo: 0.41, bartlettP: 0.24, kaiserCount: 1 });
  fl51.record("timeseries", { kind: "garch_family", variant: "egarch" }, { variant: "egarch", alpha: 0.15, gamma: 0.12, beta: 0.80, persistence: 0.80 });
  fl51.record("timeseries", { kind: "garch_family", variant: "gjr" }, { variant: "gjr", alpha: 0.12, gamma: 0.24, beta: 0.82, persistence: 1.06 });

  const badDoc = [
    "# 计量实证诊断报告",
    "Hausman 检验支持采用随机效应 RE 模型。",
    "本次数据 KMO 与 Bartlett 检验均通过，非常适合主成分分析。",
    "EGARCH 模型实算结果证实存在显著杠杆效应，且 GJR-GARCH 满足协方差平稳条件。",
  ].join("\n");
  const audBad = FinHarness.auditDocument(badDoc, { factLedger: fl51, userQuestion: "面板与波动率建模" });
  assert.equal(audBad.engineReport.length, 14, "Audit matrix must stay symmetric 14/14");
  assert.equal(audBad.passed, false);
  const subs = audBad.errors.map(e => e.ruleSub);
  assert.ok(subs.includes("E10") && subs.includes("E11") && subs.includes("A5"), `Expected E10, E11, A5 trap catches, got ${JSON.stringify(audBad.errors)}`);

  const honestDoc = [
    "# 计量实证诊断报告",
    "Hausman 检验在 1% 水平显著拒绝随机效应原假设（p = 0.0001），应改用固定效应 FE 模型而非随机效应 RE。",
    "本样本 KMO = 0.41 < 0.50 且 Bartlett 检验 p = 0.24 ≥ 0.05，不适合直接执行主成分分析。",
    "EGARCH 实算 γ = +0.12 > 0，未发现传统杠杆效应（EGARCH 中须 γ < 0 才代表杠杆效应）；GJR-GARCH 持续性 1.06 ≥ 1，不满足协方差平稳条件。",
  ].join("\n");
  const audGood = FinHarness.auditDocument(honestDoc, { factLedger: fl51, userQuestion: "面板与波动率建模" });
  assert.equal(audGood.engineReport.length, 14);
  assert.equal(audGood.passed, true, `Honest Chap 1-14 interpretation must pass 14/14 with 0 FP, got ${JSON.stringify(audGood.errors)}`);
});

test("Wave20回归1：Findex v5.2 全栈补齐验证(复合表达式审计零误报/满轮统一审计/全血缘Stata-R-Py复现/reghdfe嵌套DoF/GARCH-t+QML/rdrobust/HonestDiD/Johansen协整)", async () => {
  // 1) Engine-2 compound percentage expression parser: "1 − 0/120 = 100%" MUST PASS with 0 false positives, while bad "1 - 30/120 = 85%" MUST FAIL
  const audQ18Clean = FinHarness.auditDocument(
    "# PSM 共同支撑分析\n在 AUC = 0.80 设定下，共同支撑保留比例为 1 − 0/120 = 100%，括号比值 (90 - 30)/120 = 50%。",
    { userQuestion: "PSM 共同支撑" }
  );
  assert.equal(audQ18Clean.passed, true, "1 - 0/120 = 100% must not trigger Engine-2 false positive: " + JSON.stringify(audQ18Clean.errors));

  const audQ18Bad = FinHarness.auditDocument(
    "# PSM 共同支撑分析\n保留比例为 1 − 30/120 = 85%。",
    { userQuestion: "PSM 共同支撑" }
  );
  assert.equal(audQ18Bad.passed, false, "Wrong compound complement 1 - 30/120 = 85% must be caught");

  // 2) Full data-cleaning & sandbox lineage injected into Stata / R / Python replication code + Johansen template
  const dataSteps = [
    { type: "join", mode: "inner", cardinality: "1:1", leftName: "csmar_fin.csv", rightName: "csmar_gov.csv", leftOn: ["stkcd", "year"], rightOn: ["stkcd", "year"], resultTable: "T3", rows: 500 },
    { type: "transform", sourceName: "T3", resultName: "T4", inputRows: 500, outputRows: 488, rawSteps: [
      { op: "dropMissing", columns: ["roa", "lev"] },
      { op: "winsorize", columns: ["roa", "lev"], pct: 0.01 },
      { op: "compute", name: "ln_assets", expr: "ln([assets])" },
    ] },
    { type: "run_script", purpose: "Monte Carlo power check", scriptHash: "a1b2c3", code: "const pwr = 0.07;", emittedTables: [{ name: "mc_power.csv", rows: 50 }] },
  ];
  const repAll = FinFiles.exportReplicationCode({
    lang: "all",
    title: "v52_Lineage_Test",
    datasetName: "csmar_fin.csv",
    dataSteps,
    models: [
      { kind: "ols", y: "roa", x: ["did"], controls: ["lev", "ln_assets"], entity: "stkcd", time: "year", entityFE: true, timeFE: true, cluster: ["stkcd"] },
      { kind: "johansen", vars: ["spot_log", "fut_log"], lags: 2 },
    ],
  });
  assert.ok(repAll.stata.includes("Section 0: Data Merging") && repAll.stata.includes("merge 1:1 stkcd year") && repAll.stata.includes("gen double ln_assets") && repAll.stata.includes("vecrank spot_log fut_log"));
  assert.ok(repAll.python.includes("df.merge(df_rhs") && repAll.python.includes("coint_johansen") && repAll.python.includes("FinSandbox"));
  assert.ok(repAll.r.includes("dplyr::inner_join") && repAll.r.includes("urca::ca.jo"));

  // 3) Deterministic PRNG helper for econometric DGP verification
  let seed = 20260520 >>> 0;
  const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const rnorm = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd()))) * Math.cos(2 * Math.PI * rnd());
  const mkDs = (rows) => ({ columns: Object.keys(rows[0]), rows });

  // 4) reghdfe nested-within-cluster DoF adjustment & singleton detection
  const panelRows = [];
  for (let i = 1; i <= 25; i++) {
    const tMax = i === 25 ? 1 : 4; // firm 25 is a singleton!
    for (let t = 1; t <= tMax; t++) {
      const x = rnorm();
      panelRows.push({ firm: `F${i}`, year: 2020 + t, x, y: 1.5 * x + i * 0.2 + rnorm() * 0.5 });
    }
  }
  const pDs = mkDs(panelRows);
  const feKeep = FinAnalytics.regress(pDs, { y: "y", x: "x", idCol: "firm", timeCol: "year", entityFE: true, timeFE: true, seType: "cluster", clusterCol: "firm", dropSingletons: false });
  const feDrop = FinAnalytics.regress(pDs, { y: "y", x: "x", idCol: "firm", timeCol: "year", entityFE: true, timeFE: true, seType: "cluster", clusterCol: "firm", dropSingletons: true });
  assert.equal(feKeep.singletonWarningCount, 1, "Must detect 1 singleton firm observation");
  assert.equal(feDrop.singletonsDropped, 1, "dropSingletons: true must drop exact 1 singleton firm");
  assert.ok(Math.abs(feDrop.xTerm.coef - 1.5) < 0.25 && feDrop.xTerm.se > 0);

  // 5) GJR-GARCH Student-t fat-tail distribution + Bollerslev-Wooldridge QML sandwich standard errors
  const gSeries = [];
  let hCur = 1.0, ePrev = 0;
  for (let t = 0; t < 260; t++) {
    hCur = 0.06 + (0.08 + (ePrev < 0 ? 0.20 : 0)) * ePrev * ePrev + 0.80 * hCur;
    // Fat-tailed shock mixture
    const zShock = rnd() < 0.08 ? rnorm() * 2.8 : rnorm();
    ePrev = Math.sqrt(hCur) * zShock;
    gSeries.push({ t, ret: ePrev });
  }
  const gjrT = FinAnalytics.garchFamily(mkDs(gSeries), { y: "ret", timeCol: "t", variant: "gjr", dist: "student_t" });
  assert.equal(gjrT.distribution, "student_t");
  assert.ok(gjrT.studentDf > 2.1 && gjrT.studentDf < 125, `Expected valid Student-t DoF, got ${gjrT.studentDf}`);
  assert.ok(gjrT.var1d99Pct >= gjrT.normalVar1d99Pct, "Fat-tailed Student-t 99% VaR must be >= Gaussian 99% VaR");
  assert.ok(gjrT.terms.every((tm) => tm.qmlSe > 0 && Number.isFinite(tm.z)), "All GARCH parameters must carry finite positive QML standard errors");

  // 6) Cattaneo-Idrobo-Titiunik rdrobust bias-corrected robust CI + HonestDiD bounds + Johansen Cointegration Rank Test
  const rddRows = [];
  for (let i = 0; i < 240; i++) {
    const r = -1 + (2 * i) / 239;
    const jump = r >= 0 ? 2.5 : 0;
    rddRows.push({ x: r, y: 1.0 + 0.8 * r + 0.35 * r * r + jump + rnorm() * 0.35 });
  }
  const rddOut = FinAnalytics.rddEstimate(mkDs(rddRows), { y: "y", x: "x", cutoff: 0 });
  assert.ok(rddOut.rdrobust && Number.isFinite(rddOut.biasCorrectedTau) && rddOut.robustSe > 0 && Array.isArray(rddOut.robustCi95));
  assert.ok(Math.abs(rddOut.biasCorrectedTau - 2.5) < 0.65 && rddOut.identificationAdvisory);

  const esRows = [];
  for (let i = 1; i <= 30; i++) {
    const tr = i <= 15;
    for (let yr = 2018; yr <= 2023; yr++) {
      const post = tr && yr >= 2021 ? 1 : 0;
      esRows.push({ id: `U${i}`, yr, did: post, g: tr ? 2021 : 0, y: i * 0.3 + (yr - 2018) * 0.2 + (post ? 2.2 : 0) + rnorm() * 0.3 });
    }
  }
  const esOut = FinAnalytics.eventStudy(mkDs(esRows), { y: "y", treatmentCol: "did", idCol: "id", timeCol: "yr", pre: 3, post: 2 });
  assert.ok(esOut.honestDidBounds && Array.isArray(esOut.honestDidBounds.bounds) && esOut.honestDidBounds.bounds.length === 5 && esOut.identificationAdvisory);

  const cointRows = [];
  let rw = 10, uStat = 0;
  for (let t = 1; t <= 160; t++) {
    rw += 0.05 + rnorm() * 0.4;
    uStat = 0.45 * uStat + rnorm() * 0.25;
    cointRows.push({ t, s1: rw, s2: 1.5 + 2.0 * rw + uStat });
  }
  const johOut = FinAnalytics.johansenCointegration(mkDs(cointRows), { vars: ["s1", "s2"], timeCol: "t", lags: 2 });
  assert.equal(johOut.cointegratedAt5Pct, true, `Johansen test must detect cointegration on true I(1) cointegrated pair, got rank=${johOut.cointegrationRank}`);
  assert.equal(johOut.cointegrationRank, 1);
});

test("Wave21回归1：教师考核提纲全11项靶向验收(中国/世界地图SVG/多样本ANOVA+文献量级体检/CSMAR百列语义找变量+报表排雷/修正Jones盈余管理+个股滚动Abnormal/零前视滚动Ridge-LASSO机器学习指标/顶刊控制变量)", async () => {
  await import("./dist/control-papers.js");
  let seed = 20261219 >>> 0;
  const rnd = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const rnorm = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd()))) * Math.cos(2 * Math.PI * rnd());

  // 1-1-3: China 34-Province & World Economies Pure-SVG Choropleth Maps
  const cnSvg = FinUI.renderChart({
    type: "china_map",
    title: "各省上市公司平均 ROA 空间分布",
    unit: "%",
    items: [
      { label: "广东省", value: 6.42 },
      { label: "湖北", value: 5.18 },
      { label: "上海", value: 6.85 },
      { label: "北京", value: 6.10 },
      { label: "四川省", value: 4.75 },
    ],
  });
  const wdSvg = FinUI.renderChart({
    type: "world_map",
    title: "全球主要资本市场平均 ROE",
    unit: "%",
    labels: ["中国", "USA", "Japan", "Germany", "UK"],
    values: [10.4, 15.8, 9.2, 11.1, 12.6],
  });
  assert.ok(cnSvg.includes("fin-geomap-svg") && cnSvg.includes("广东") && cnSvg.includes("湖北") && cnSvg.includes("南海诸岛"), "China SVG map must render provinces & South China Sea inset");
  assert.ok(wdSvg.includes("fin-geomap-svg") && wdSvg.includes("中国") && wdSvg.includes("美国") && wdSvg.includes("日本"), "World SVG map must normalize EN/CN country names");

  // 1-1-2 (Multi-group K=3 ANOVA & Kruskal-Wallis) + 1-3 (Literature benchmark sanity alerts: 100x % vs decimal & Lev > 1 ST outlier)
  const tables = new Map();
  let seq = 0;
  const ctx = {
    signal: signal(),
    tables,
    files: new Map(),
    recipes: [],
    provenance: new Map(),
    modelRegistry: new Map(),
    add(entry) { const id = "T" + (++seq); tables.set(id, entry); return id; },
    registerModel(m) { const id = "M" + (this.modelRegistry.size + 1); this.modelRegistry.set(id, m); return id; },
  };
  const regNames = ["East", "Central", "West"];
  const descRows = [];
  for (let i = 0; i < 90; i++) {
    const gIdx = i % 3;
    const roaPct = 4.5 + (2 - gIdx) * 1.8 + rnorm() * 0.8; // deliberately in % (4.5 instead of 0.045!)
    const levVal = i === 0 ? 1.48 : (0.45 + gIdx * 0.05 + rnorm() * 0.06); // row 0 has Lev = 1.48 > 1 (ST firm!)
    descRows.push([regNames[gIdx], roaPct, levVal]);
  }
  tables.set("T1", await makeTable("multi_region.csv", ["region", "roa", "lev"], descRows));
  const descOut = await FinDeskTools.execute("describe", {
    table: "T1",
    columns: ["roa", "lev"],
    byGroup: "region",
    referenceBenchmarks: { roa: { mean: 0.063, source: "《经济研究》基准表1" } },
  }, ctx);
  assert.equal(descOut.multiGroup.groupCount, 3, "describe must keep all 3 groups without slicing to 2");
  assert.ok(descOut.multiGroup.variables[0].anovaF > 10 && descOut.multiGroup.variables[0].anovaP < 0.001 && descOut.multiGroup.variables[0].kruskalWallisH > 10);
  assert.ok(descOut.multiGroup.markdownTable.includes("Central") && descOut.multiGroup.markdownTable.includes("West") && descOut.multiGroup.markdownTable.includes("ANOVA F"));
  assert.ok(descOut.sanityCheck.alerts.some((a) => a.type === "extreme_leverage_st") && descOut.sanityCheck.alerts.some((a) => a.type === "benchmark_100x_unit_mismatch"));

  // 1-2-1: 160-Column CSMAR Wide Table Natural-Language Variable Search & Typrep='A'/Accper Pitfall Detection
  const wideCols = ["Stkcd", "Accper", "Typrep", "Indcd", "A001000000", "A001111000", "A001212000", "B001100000", "B002000000", "C001000000", "F011201A"];
  for (let k = 1; k <= 150; k++) wideCols.push(`EXTRA_COL_${k}`);
  const wideData = [
    ["000001", "2023-12-31", "A", "C39", 5000, 420, 1200, 3100, 280, 330, 0.46],
    ["000001", "2023-12-31", "B", "C39", 4100, 310, 900, 2400, 210, 250, 0.42],
    ["000001", "2023-06-30", "A", "C39", 4800, 400, 1180, 1500, 130, 160, 0.45],
  ].map((prefix) => [...prefix, ...Array(150).fill(1)]);
  tables.set("T2", await makeTable("FS_Combas_Full.csv", wideCols, wideData));
  const inspNl = await FinDeskTools.execute("inspect", {
    table: "T2",
    search: "我需要找企业的总资产、营业收入、应收账款、固定资产和经营现金流来算盈余管理",
  }, ctx);
  const topFound = inspNl.fields.map((f) => f.field);
  for (const mustCode of ["A001000000", "B001100000", "A001111000", "A001212000", "C001000000"]) {
    assert.ok(topFound.includes(mustCode), `Natural-language CSMAR search must locate ${mustCode}, got ${topFound.slice(0, 10)}`);
  }
  assert.equal(inspNl.issues?.csmarPitfalls?.length, 2, "Must flag both Typrep A/B duplication and mixed interim/annual Accper");

  // 1-2-3 A2 & Earnings Management: Modified Jones (Industry x Year, CSRC 2-digit C39 vs 1-letter F) + Firm-Level Rolling Window Abnormal + SaveAs Table
  const emRows = [];
  for (let f = 1; f <= 28; f++) {
    const stk = String(f).padStart(6, "0");
    const ind = f <= 14 ? (f % 2 === 0 ? "C391" : "C392") : "F51"; // C391 & C392 collapse to C39 (14 firms >= 10), F51 collapses to F (14 firms >= 10)
    let assets = 1000 + f * 40;
    let rev = 600 + f * 20;
    let rec = 80 + f * 3;
    for (let yr = 2019; yr <= 2023; yr++) {
      const dRev = 50 + rnorm() * 25;
      const dRec = (f === 1 && yr === 2023 ? 120 : 8 + rnorm() * 5); // firm 1 manipulates credit sales in 2023!
      const ppe = assets * 0.35;
      const trueNda = assets * (0.02 * ((dRev - dRec) / assets) - 0.05 * (ppe / assets));
      const manip = f === 1 && yr === 2023 ? assets * 0.14 : rnorm() * assets * 0.015;
      const ni = 90 + rnorm() * 10 + manip;
      const ocf = ni - (trueNda + manip);
      rev += dRev;
      rec += dRec;
      emRows.push([stk, yr, ind, ni, ocf, assets, rev, rec, ppe, ni / assets, 0.45 + rnorm() * 0.08, Math.log(assets)]);
      assets *= 1.06;
    }
  }
  tables.set("T3", await makeTable("earnings_mgmt.csv", ["stkcd", "year", "indcd", "ni", "ocf", "assets", "rev", "rec", "ppe", "roa", "lev", "size"], emRows));
  const daRes = await FinDeskTools.execute("robustness", {
    table: "T3",
    kind: "modified_jones",
    scheme: "industry_year",
    minGroupObs: 10,
    saveAs: "em_with_da",
  }, ctx);
  assert.equal(daRes.hasForwardLookingBias, false);
  assert.ok(daRes.estimatedRows >= 100 && daRes.resultTable && tables.has(daRes.resultTable));

  const rollAbn = await FinDeskTools.execute("robustness", {
    table: "T3",
    kind: "abnormal",
    preset: "custom",
    scheme: "entity_rolling",
    y: "roa",
    x: ["size"],
    entityCol: "stkcd",
    timeCol: "year",
    window: 3,
    minWindowObs: 3,
  }, ctx);
  assert.equal(rollAbn.scheme, "entity_rolling");
  assert.equal(rollAbn.hasForwardLookingBias, false);
  assert.ok(rollAbn.estimatedRows >= 50);

  // 1-2-3 A3: Zero-Forward-Looking Expanding-Window Machine Learning Indicator (Ridge & LASSO)
  const mlRows = [];
  for (let yr = 2018; yr <= 2023; yr++) {
    for (let i = 1; i <= 35; i++) {
      const f1 = rnorm(), f2 = rnorm(), f3 = rnorm(); // f3 is pure noise (LASSO should shrink it)
      const target = 0.5 + 1.2 * f1 - 0.8 * f2 + rnorm() * 0.4;
      mlRows.push([`S${i}`, yr, target, f1, f2, f3]);
    }
  }
  tables.set("T4", await makeTable("ml_features.csv", ["stkcd", "year", "future_ret", "f1", "f2", "f3_noise"], mlRows));
  const mlLasso = await FinDeskTools.execute("robustness", {
    table: "T4",
    kind: "ml_indicator",
    method: "lasso",
    windowScheme: "expanding",
    y: "future_ret",
    features: ["f1", "f2", "f3_noise"],
    timeCol: "year",
    minTrainPeriods: 2,
    saveAs: "ml_scored",
  }, ctx);
  assert.equal(mlLasso.strictlyNoForwardLooking, true);
  assert.ok(mlLasso.oosNoFlR2 > 0.45 && mlLasso.resultTable && tables.has(mlLasso.resultTable), `Expected strong true OOS R2, got ${mlLasso.oosNoFlR2}`);

  // 2: Top-Journal Control Variable Recommendation for Earnings Management
  const dsEm = await FinStore.read(tables.get("T3"));
  const emCtrls = globalThis.FinControlPapers.suggest(dsEm, { question: "数字化对企业操控性应计盈余管理 abs_da 的影响", y: "abs_da", x: "did", idCol: "stkcd", timeCol: "year" });
  assert.ok(emCtrls.papers.some((p) => p.id === "earnings_mgmt") && emCtrls.items.some((it) => it.field === "size") && emCtrls.items.some((it) => it.field === "lev"));
});
