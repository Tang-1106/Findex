(() => {
  "use strict";

  // =========================================================================
  // Findex Harness v3.0 — 3-Tier Progressive-Disclosure Institutional Skill Library
  // Tier 0: Compact Catalog (~25 tok/skill) always visible to router/planner
  // Tier 1: Auto-routed Procedural Playbooks (max 1–2 active, or 3 on mega-docs)
  // Tier 2: On-demand Deep Parameter Recipes & Reference Cards (via getSkill)
  // Zero external npm dependencies · Browser + Node >= 20 + offline Findex.html
  // =========================================================================

  const SKILLS_LIST = [
    // =======================================================================
    // Pillar 1: Corporate Finance (公司金融)
    // =======================================================================
    {
      id: "corpfin-3statement",
      name: "三表联动建模",
      shortName: "三表建模",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "anthropics/financial-services + FinRobot",
      summary: "N年IS→CF→BS三表联动、循环利息收敛、自动Revolver/Cash配平与严格A=L+E检验",
      triggers: /三表|3表|3-?statement|threeStatement|利润表.*资产负债表|现金流量表.*配平|循环利息|循环信用|Revolver|财务预测模型|资产负债表配平/i,
      tools: ["finance(threeStatement)", "finance(accounting)", "calculate"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 基期校验：先验基期 A = L + E（|gap| ≤ 1e-4），严禁篡改基期权益强行配平。",
        "2. 营运资本与PPE滚存：按 DSO/DIO/DPO 计算 AR/Inv/AP 与 ΔNWC；PPE_t = PPE_{t-1} + CapEx_t - D&A_t。",
        "3. 循环利息与Revolver配平：调用 finance({kind:'threeStatement'}) 完成固定点迭代，低于 minCash 自动动用循环信贷，超额现金自动偿还。",
        "4. 三表勾稽铁律：逐年核验 |Assets - (Liab + Equity)| < 1e-6、EndCash = BegCash + OCF + ICF + CFF、EndEq = BegEq + NI - Div。"
      ],
      antiPatterns: [
        "严禁心算多期循环利息或放任期末现金为负",
        "严禁通过倒轧股东权益掩盖资产负债表不平"
      ],
      exitGate: "逐年 balanceCheck.balanced === true 且现金桥、权益桥与关键比率（毛利率/ROE/ROIC/NetDebt/EBITDA/CCC）完整呈现。",
      recipes: {
        threeStatement: {
          kind: "threeStatement",
          years: 3,
          base: { revenue: 1000, cash: 120, receivables: 150, inventory: 100, ppe: 500, otherAssets: 80, payables: 110, debt: 300, otherLiabilities: 40, equity: 500 },
          assumptions: { revenueGrowth: 0.1, cogsPct: 0.6, sgaPct: 0.15, daPctOfRev: 0.05, capexPctOfRev: 0.07, dsoDays: 55, dioDays: 60, dpoDays: 65, taxRate: 0.25, interestRate: 0.05, useAvgBalanceInterest: true, dividendPayoutPct: 0.2, minCash: 50, autoSweepRevolver: true }
        }
      }
    },
    {
      id: "corpfin-dcf-comps",
      name: "DCF与可比估值",
      shortName: "DCF估值",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "anthropics/financial-services (IB/ER)",
      summary: "WACC边界、两阶段DCF、EV→股权桥、单调WACC×g敏感性矩阵与退出倍数/同业交叉验证",
      triggers: /\bDCF\b|自由现金流折现|\bWACC\b|永续增长|终值|股权价值桥|敏感性矩阵|退出倍数|可比公司|EV\/EBITDA|估值倍数|multiples|内在价值/i,
      tools: ["finance(wacc)", "finance(dcf)", "finance(multiples)", "market_intel"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. WACC口径与边界：用 finance({kind:'wacc'}) 实算，严格验证 Kd*(1-T) ≤ WACC ≤ Ke 且 WACC > g。",
        "2. 无杠杆现金流匹配：FCFF 必须用 WACC 折现（严禁将 FCFE 与 WACC 混配），终值占比 >85% 时必须加做退出倍数交叉验证。",
        "3. 完整股权价值桥：Equity = EV - NetDebt - MinorityInterest - PreferredStock + NonOpAssets，并在敏感性矩阵所有格一致应用。",
        "4. 敏感性单调性与可比对标：WACC×g 矩阵满足 WACC↑→估值↓、g↑→估值↑；用 finance({kind:'multiples'}) 严守 EV 倍数配 EV、P/E·P/S 配股权。"
      ],
      antiPatterns: [
        "严禁将杠杆后现金流 FCFE 用 WACC 折现或漏扣净债务/少数股东权益",
        "严禁心算多格敏感性矩阵导致单调性反转或股权桥口径不一致"
      ],
      exitGate: "Kd(1-T) ≤ WACC ≤ Ke、WACC > g、敏感性矩阵严格单调且给出 Gordon vs Exit Multiple 双口径交叉验证。",
      recipes: {
        wacc: { kind: "wacc", equity: 70, debt: 30, rf: 0.03, beta: 1.15, erp: 0.055, costOfDebt: 0.045, taxRate: 0.25 },
        dcf: { kind: "dcf", cashflows: [100, 112, 125, 138, 150], rate: 0.09, terminalGrowth: 0.025, netDebt: 200, minorityInterest: 0, shares: 100, rateGrid: [0.08, 0.09, 0.1], growthGrid: [0.02, 0.025, 0.03], exitMultiple: 10, terminalMetric: 220 },
        multiples: { kind: "multiples", multipleType: "ev_ebitda", metric: 220, peerMultiples: [8.5, 9.5, 10.5, 11.5], netDebt: 200, shares: 100 }
      }
    },
    {
      id: "corpfin-ma-lbo",
      name: "并购与LBO建模",
      shortName: "并购/LBO",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "anthropics/financial-services (IB/PE)",
      summary: "M&A增厚/摊薄、分档税前税后融资成本、总/增量保本协同、LBO现金清扫与三驱动价值桥",
      triggers: /并购|M&A|增厚|摊薄|协同效应|\bLBO\b|杠杆收购|现金清扫|cash\s*sweep|MOIC|\bMoM\b|私募瀑布|peWaterfall|欧式瀑布|Carry/i,
      tools: ["finance(ma)", "finance(lbo)", "finance(peWaterfall)"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. M&A分档成本与零协同前提：用 finance({kind:'ma'}) 分别披露现金机会成本、债务利率（税前/税后）及混融税后隐含P/E，注明高/低P/E规则仅在零协同下成立。",
        "2. 保本协同拆分：严格区分总保本税前协同（totalBreakevenPreTaxSynergy）与扣除已假设协同后的增量缺口（incrementalPreTaxSynergyNeeded）。",
        "3. LBO清扫与价值桥：用 finance({kind:'lbo'}) 实算逐年利息、税盾、现金清扫去杠杆、MoM/IRR，并验算 业绩增长+倍数扩张+去杠杆 = 总股权增值。",
        "4. PE瀑布分红：涉及基金LP/GP分配时用 finance({kind:'peWaterfall'}) 核验本金返还→优先回报→追赶→Carry四层且 LP+GP = 总分配。"
      ],
      antiPatterns: [
        "严禁混淆税前与税后协同或漏计增发新股导致的备考股本稀释",
        "严禁在LBO中忽略债务利息税盾或价值桥三项加总不平"
      ],
      exitGate: "备考EPS、增厚/摊薄%、保本协同或LBO三驱动桥严格与工具一致。",
      recipes: {
        ma: { kind: "ma", acquirerNetIncome: 100, acquirerShares: 50, acquirerPrice: 30, targetNetIncome: 20, offerValue: 400, cashAmount: 100, cashRate: 0.02, debtAmount: 100, debtRate: 0.06, stockAmount: 200, taxRate: 0.25, preTaxSynergy: 10 },
        lbo: { kind: "lbo", years: 5, entryEbitda: 50, entryMultiple: 8, exitMultiple: 9, debtMultiple: 4.5, debtRate: 0.065, taxRate: 0.25, ebitdaGrowth: [0.06, 0.06, 0.05, 0.05, 0.04], da: 10, capex: 8, deltaNwc: 2, cashSweepPct: 100 },
        peWaterfall: { kind: "peWaterfall", committedCapital: 100, totalDistribution: 200, years: 5, hurdleRate: 0.08, carryRate: 0.2, catchUpPct: 100 }
      }
    },
    {
      id: "corpfin-capital-structure",
      name: "资本结构与APV",
      shortName: "资本结构/APV",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "Corporate Finance Frontier (Hamada/APV/CRR)",
      summary: "Hamada去/加杠杆Beta、最优杠杆WACC曲线、APV(Miles-Ezzell/定额债)、回购增厚、MIRR/EAA与CRR实物期权",
      triggers: /资本结构|Hamada|无杠杆贝塔|β_?U|APV|调整现值|Miles-?Ezzell|税盾|最优杠杆|回购|buyback|股利政策|可持续增长|资本预算|\bNPV\b|\bIRR\b|\bMIRR\b|\bEAA\b|等额年金|交叉折现率|实物期权|realOptions|二叉树|\bCRR\b|延迟期权|放弃期权|扩张期权/i,
      tools: ["finance(capitalStructure)", "finance(capitalBudgeting)", "finance(realOptions)", "finance(wacc)"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. Hamada与最优资本结构：调用 finance({kind:'capitalStructure'}) 计算 β_U = β_L/[1+(1-T)(D/E)] 与目标 β_L（D>0 时必有 β_L ≥ β_U）；leverageGrid 每档严格传 { debtWeightPct, costOfDebt }（支持 D/V 别名）以找出最优 WACC 杠杆。",
        "2. APV估值加性与永续税盾铁律：务必提供 unleveredCostOfEquity (rU) 或 Hamada 参数（rf/erp/unleveredBeta），困境成本传 pvDistressCost/distressCostPv。永续定额债务（constant_debt）税盾 PV(TS) = T × D；永续固定杠杆/Miles-Ezzell（constant_leverage）税盾为永续公式 PV(TS) = T × D × r_D / r_U（严禁误用单年 T×D×r_D/(1+r_U)！）。",
        "3. 回购vs分红与可持续增长：核验盈利收益率 (1/PE_0) > 税后融资成本 r_fund(1-T) ⇔ 回购增厚 EPS；核算 g* = ROE*(1-payout)。",
        "4. 资本预算与实物期权：非常规现金流多次变号必报 MIRR（非单一 IRR），不等寿命互斥项目必用 EAA 与交叉折现率；用 finance({kind:'realOptions'}) 分解静态 NPV + 期权价值 = 扩展 NPV。"
      ],
      antiPatterns: [
        "严禁在 D/E > 0 时得出 β_L < β_U 或把永续 Miles-Ezzell 税盾 T×D×r_D/r_U 误算为单年 T×D×r_D/(1+r_U)",
        "严禁对不等寿命可重复互斥项目仅按总 NPV 排序而漏算 EAA"
      ],
      exitGate: "Hamada符号、APV加总（constant_debt vs Miles-Ezzell永续公式）、回购增厚判定、MIRR/EAA/交叉率与CRR扩展NPV全项自洽。",
      recipes: {
        capitalStructure: { kind: "capitalStructure", leveredBeta: 1.25, currentDebt: 200, currentEquity: 800, targetDebtWeight: 0.35, rf: 0.03, erp: 0.055, costOfDebt: 0.05, taxRate: 0.25, leverageGrid: [{ debtWeightPct: 0, costOfDebt: 0.04 }, { debtWeightPct: 20, costOfDebt: 0.045 }, { debtWeightPct: 40, costOfDebt: 0.06 }], unleveredValue: 1200, debt: 400, unleveredCostOfEquity: 0.082, taxShieldConvention: "constant_leverage", pvDistressCost: 18 },
        capitalBudgeting: { kind: "capitalBudgeting", cashflows: [-1000, 350, 400, 450, 300], discountRate: 0.1, financeRate: 0.08, reinvestRate: 0.1 },
        realOptions: { kind: "realOptions", optionType: "defer", projectPv: 100, capex: 110, vol: 0.3, rate: 0.04, years: 2, steps: 50, american: true }
      }
    },
    {
      id: "corpfin-forensic-credit",
      name: "财报排雷与信用",
      shortName: "财报排雷",
      domain: "forensic_audit",
      persona: "ib_md",
      source: "virattt/dexter + anthropics/financial-services (/debug-model)",
      summary: "OCF/NI、FCF_ex_SBC、Beneish 8因子M-Score、Sloan应计、CCC、杜邦三向不平假设与Altman Z''/Merton",
      triggers: /财报排雷|财务造假|盈余操纵|Beneish|M-?Score|斯隆应计|Sloan|现金循环周期|\bCCC\b|\bDSO\b|\bDIO\b|\bDPO\b|\bSBC\b|股权激励|商誉|坏账|杜邦|资产负债表不平|Altman|Z-?Score|Z''|Merton|违约距离|信用风险|会计调整|年末结账|授信契约|核验|审计|排雷|造假/i,
      tools: ["finance(forensic)", "finance(dupont)", "finance(accounting)", "finance(credit)"],
      legacyMethods: ["evidence", "modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 多期现金流与盈余质量：调用 finance({kind:'forensic'}) 实算 OCF/NI、FCF、FCF_ex_SBC（严禁对GAAP净利二次扣减SBC或将回购混入FCF）、DSO/DIO/DPO/CCC、平均总资产口径Sloan应计与 Beneish M-Score（>-1.78预警）。",
        "2. 账目恒等式与不平假设：调用 finance({kind:'dupont'}) 传 liabilities 验 A=L+E；遇报表不平绝不可武断断定权益必错，须并列资产/负债/权益三向错报假设及对应条件ROE。",
        "3. 复式结账与契约核验：期末调整用 finance({kind:'accounting'}) 校验 ΔA=ΔL+ΔE、现金不变性与授信契约触发状态。",
        "4. 信用违约双框架：用 finance({kind:'credit'}) 区分 Altman Z/Z'/EM Z''(+3.25) 与 Merton 物理违约概率 vs 风险中性违约概率及信用利差。"
      ],
      antiPatterns: [
        "严禁对已扣除SBC的GAAP净利润二次扣减SBC，或在OCF中重复加回SBC",
        "严禁对存在报表差额的原始数据武断认定单一科目错误"
      ],
      exitGate: "Beneish M-Score、Sloan应计、CCC、三向不平条件假设与信用指标全部工具实算落地。",
      recipes: {
        forensic: { kind: "forensic", unit: "亿元", periods: [{ year: "2024", revenue: 100, cogs: 60, sga: 15, depreciation: 5, ppe: 50, currentAssets: 45, totalAssets: 120, currentLiabilities: 30, longTermDebt: 20, ar: 20, inventory: 12, ap: 14, netIncome: 12, ocf: 14, capex: 5, sbc: 2 }, { year: "2025", revenue: 130, cogs: 82, sga: 22, depreciation: 5, ppe: 55, currentAssets: 60, totalAssets: 150, currentLiabilities: 40, longTermDebt: 30, ar: 38, inventory: 20, ap: 15, netIncome: 18, ocf: 9, capex: 6, sbc: 4 }] },
        credit: { kind: "credit", variant: "emerging", totalAssets: 100, workingCapital: 15, retainedEarnings: 20, ebit: 12, marketValueEquity: 80, totalLiabilities: 60, sales: 90, assetValue: 150, debtFace: 100, assetVol: 0.25, years: 2, rate: 0.03, assetDrift: 0.07, lgd: 0.45 }
      }
    },
    {
      id: "ib-tearsheet-committee",
      name: "投委会深度研报",
      shortName: "买方投研",
      domain: "equity_research",
      persona: "ib_md",
      source: "TradingAgents + AlphaAgents + anthropics/financial-services (ER)",
      summary: "实时行情+SEC/A/HK财报+3Y分位/同业/资金/技术面+归母净利率口径+多空辩论与双轨触发阈值",
      triggers: /研报|Tearsheet|深度分析|投委会|多空|辩论|投资建议|配置策略|估值分位|同业对比|同行对比|主力资金|两融|技术面|目标价|评级|买方|卖方|季报|年报|10-K|SEC|对比.*(?:市值|估值|业绩|财务)|行情|宏观配置/i,
      tools: ["quote", "financials", "market_intel", "macro", "web_search", "fetch_url"],
      legacyMethods: ["markets", "committee"],
      mandatoryTools: ["quote", "financials", "market_intel"],
      checklist: [
        "1. 并行联网底座：个股 Tearsheet 一次并行调用 quote + financials + market_intel（宏观叠加 macro）；严禁填「见联网返回」或手估估值分位/技术指标。",
        "2. 口径统一铁律：若 quote 与 market_intel 的 PE-TTM 偏差 >1%，全文目录与正文必须统一单一权威口径并加注说明；要求年报时必须同时完整呈现最近完整财年年报与最新季报。",
        "3. 指标精度纪律：严格区分归母净利率 parentNetMarginPct 与含少数股东销售净利率 netMarginPct；严禁将「境外收入占比」等同于「海外销量/装机占比」。",
        "4. 投委会多空交付：正文用连续 `> [!BULL]` 与 `> [!BEAR]` 加 `> [!VERDICT]`，并在 answer 顶层填充 debate / brief / charts，双轨量化触发器区分防御止损与逻辑证伪反向调仓。"
      ],
      antiPatterns: [
        "严禁目录与正文引用两套不同 PE-TTM 或遗漏最近完整年报",
        "严禁擅自替换用户指定的资产池标的或编造未检索的SEC/官方链接"
      ],
      exitGate: "全表真实联网数值落地、口径自洽、多空辩论与双轨量化触发阈值完备。",
      recipes: {
        quote: { symbols: ["300750.SZ", "MSFT"], months: 12 },
        financials: { symbols: ["300750.SZ", "MSFT"], periods: 5, includeAnnouncements: true },
        market_intel: { symbols: ["300750.SZ"], include: ["valuation", "peers", "flow", "margin", "technicals"] }
      }
    },

    // =======================================================================
    // Pillar 2: Financial Academic Research & Financial Econometrics (金融科研与计量)
    // =======================================================================
    {
      id: "econ-causal-did",
      name: "交错DID因果识别",
      shortName: "交错DID",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (50-brycewang-aer-skills + StatsPAI + did/fixest)",
      summary: "panel核查批次→三步compare/双向聚类→交错DID必做CS-DID/Sun-Abraham/Bacon→平行趋势联合F与安慰剂",
      triggers: /\bDID\b|双重差分|交错|分批(?:实施|试点|处理)|平行趋势|事件研究|eventStudy|CS-?DID|csdid|Callaway|Sun-?Abraham|sunab|Goodman-?Bacon|bacon|安慰剂|placebo|因果识别|政策冲击|处理效应/i,
      tools: ["panel", "compare", "estimate", "robustness(eventStudy|csdid|sunab|bacon|placebo|heterogeneity|oster)", "reg_table"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["panel", "compare", "robustness"],
      checklist: [
        "1. 面板体检先行：先调 panel(id, time, treatment) 查重复键、处理逆转、始终处理组与进入批次数（cohorts）。",
        "2. 渐进规格与聚类：调 compare（Pooled → +Controls → TWFE/HDFE），按处理分配层级或 Petersen 双向聚类 cluster:[id, time]。",
        "3. 交错DID铁律：若 cohorts > 1（交错冲击），严禁仅报告静态 TWFE 宣称因果！必须运行 robustness(kind:'bacon') + robustness(kind:'csdid' 或 'sunab') 对比异质性处理效应。",
        "4. 平行趋势与诚实口径：eventStudy/csdid 必须报告个体事前系数与联合前趋 F/p（ref=-1）；若事前显著或联合 p<0.05，严禁宣称通过平行趋势检验！补做 placebo 与 heterogeneity。"
      ],
      antiPatterns: [
        "严禁在交错处理面板上仅用 TWFE 就下无偏因果结论而不检验负权重/CS-DID/Sun-Abraham",
        "严禁把静态分组列 treat 误传给 eventStudy 的 treatment 参数",
        "严禁在联合前趋检验 p<0.05 时仍宣称满足平行趋势假设"
      ],
      exitGate: "面板无未解逆转、交错面板含现代稳健估计量对比、联合前趋F/p诚实披露且聚类层级匹配。",
      recipes: {
        panel: { table: "T1", id: "firm_id", time: "year", treatment: "did" },
        compare: { table: "T1", y: "y", x: "did", controls: ["Size", "Lev", "ROA"], entity: "firm_id", time: "year", cluster: ["firm_id", "year"] },
        csdid: { table: "T1", kind: "csdid", y: "y", treatment: "did", id: "firm_id", time: "year", controlGroup: "nevertreated", method: "dr", pre: 4, post: 4 },
        sunab: { table: "T1", kind: "sunab", y: "y", treatment: "did", id: "firm_id", time: "year", controls: ["Size", "Lev"], pre: 4, post: 4 },
        bacon: { table: "T1", kind: "bacon", y: "y", treatment: "did", id: "firm_id", time: "year" }
      }
    },
    {
      id: "econ-iv-endogeneity",
      name: "工具变量与内生性",
      shortName: "IV与内生性",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (50-brycewang-aer-skills + Olea-Pflueger/Oster/Hainmueller)",
      summary: "2SLS/OLS同样本对照、Olea-Pflueger有效F、Anderson-Rubin弱IV置信集、Oster OVB边界与PSM/熵平衡",
      triggers: /工具变量|2SLS|\bIV\b|内生性|弱工具|Olea-?Pflueger|Anderson-?Rubin|\bDWH\b|Sargan|Oster|遗漏变量|\bOVB\b|Cinelli|\bPSM\b|倾向得分|匹配|熵平衡|ebalance|entropy/i,
      tools: ["robustness(iv|oster|psm|ebalance)", "compare", "reg_table"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["robustness"],
      checklist: [
        "1. 排他性约束先行：用一句清晰制度逻辑陈述工具变量排他性约束与潜在违背路径。",
        "2. 完整2SLS诊断：调 robustness(kind:'iv') 报告同样本 OLS vs 2SLS、一阶段系数与 Olea-Pflueger Effective F（10%阈值 23.11）、简约式 Wald 比值、DWH 内生性检验与 Sargan J（过度识别）。",
        "3. 弱工具变量红线：若 F < 10 或 Effective F < 16.38 严禁宣称强工具变量；凡 Effective F < 23.11 必须将 Anderson-Rubin 95% 置信区间作为主推断！",
        "4. 匹配与OVB边界：PSM/熵平衡（robustness(kind:'psm'|'ebalance')）必先报告匹配前后 SMD（目标 <10%）与 Rubin B/R 再报 ATT；OVB 敏度必用 robustness(kind:'oster') 报告 δ、β*(1,1.3R̃) 与 Cinelli-Hazlett RV。"
      ],
      antiPatterns: [
        "严禁在第一阶段 F < 10 或有效 F < 16.38 时宣称「不存在弱工具变量」",
        "严禁跳过协变量平衡检验直接汇报 PSM 回归结果"
      ],
      exitGate: "排他性阐述清晰、Effective F 与 Anderson-Rubin CI 齐备、PSM/EB 平衡达标或 Oster δ/RV 完整。",
      recipes: {
        iv: { table: "T1", kind: "iv", y: "y", x: "x_endog", iv: "z1", controls: ["Size", "Lev"], entity: "firm_id", time: "year", cluster: "firm_id" },
        oster: { table: "T1", kind: "oster", y: "y", x: "did", controls: ["Size", "Lev", "ROA"], entity: "firm_id", time: "year", rMaxMultiplier: 1.3 },
        psm: { table: "T1", kind: "psm", y: "y", treatment: "treat", covariates: ["Size", "Lev", "ROA"], k: 1, commonSupport: true },
        ebalance: { table: "T1", kind: "ebalance", y: "y", treatment: "treat", covariates: ["Size", "Lev", "ROA"], moments: 2 }
      }
    },
    {
      id: "econ-asset-pricing",
      name: "实证资产定价",
      shortName: "资产定价",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS + Fama-MacBeth/GRS/BMP/Bollerslev/Engle-Granger",
      summary: "Fama-MacBeth+Shanken EIV、1D/2D组合排序与GRS精确F、市场模型CAR/BHAR/BMP/Corrado、GARCH(1,1)与协整ECM",
      triggers: /资产定价|Fama-?MacBeth|FM回归|Shanken|投资组合排序|十分位|五分位|portfolioSort|\bGRS\b|市场模型|CAR|BHAR|\bBMP\b|Patell|Corrado|GARCH|协整|cointegration|Engle-?Granger|\bECM\b|三因子|五因子|CAPM|\bHAC\b|Newey-?West|单位根|\bADF\b|Granger|Alpha|信息比率/i,
      tools: ["asset_pricing", "timeseries", "robustness(garch|cointegration)", "reg_table"],
      legacyMethods: ["specifications"],
      mandatoryTools: ["timeseries"],
      checklist: [
        "1. 横截面定价三件套：组合排序（EW/VW十分位或五分位、HML多空差、因子Alpha、Spearman单调性）+ GRS 精确 F(N, T-N-K) 检验（验证 T>N+K+1）+ Fama-MacBeth（两步法必同时报告 FM、Newey-West HAC 与 Shanken EIV 修正 t 值）。",
        "2. 金融事件研究：严格隔离估计窗（如 [-250,-30]）与事件窗（[-1,1]/[-5,5]），同时披露 CAAR、BHAR、Patell Z、抗事件诱发方差 BMP t（日期聚集加 Kolari-Pynnonen Adj-BMP）与 Corrado 秩检验。",
        "3. 时间序列与波动率/协整：timeseries 同报 OLS/HC1/NW-HAC、DW、Ljung-Box Q、ARCH-LM、ADF、Granger；若 ARCH-LM p<0.05 补跑 GARCH(1,1) QML（验证 α+β<1 且标准化残差聚集已吸收）；I(1) 非平稳水平序列必用 Engle-Granger（MacKinnon 2010 临界值）+ ECM（验证 -1 < α_EC < 0）。"
      ],
      antiPatterns: [
        "严禁在两步 Fama-MacBeth 因子风险溢价回归中遗漏 Shanken EIV 修正或 HAC 滞后阶说明",
        "严禁在非平稳 I(1) 水平序列上直接做 OLS 回归造成伪回归"
      ],
      exitGate: "HAC滞后阶、Shanken修正、GRS精确df、BMP/Corrado稳健检验与平稳性/ARCH诊断完整。",
      recipes: {
        famaMacBeth: { table: "T1", kind: "famaMacBeth", y: "ret_ex", id: "asset_id", time: "month", x: ["beta_mkt", "size", "bm"], mode: "twoPass", shanken: true },
        sort: { table: "T1", kind: "sort", retCol: "ret_ex", timeCol: "month", sortCol: "bm", weightCol: "me", nGroups: 5, factors: ["mkt_rf", "smb", "hml"] },
        grs: { table: "T1", kind: "grs", portfolios: ["p1", "p2", "p3", "p4", "p5"], factors: ["mkt_rf", "smb", "hml"] },
        marketEventStudy: { table: "T1", kind: "marketEventStudy", idCol: "firm", dateCol: "date", retCol: "ret", marketRetCol: "mkt_ret", eventDateCol: "event_date", estWindow: [-120, -20], eventWindow: [-5, 5] },
        timeseries: { table: "T1", y: "port_ex", x: ["mkt_rf", "smb", "hml"], time: "month", periodsPerYear: 12, includeAdf: true }
      }
    },
    {
      id: "econ-china-cf",
      name: "中国公司金融实证",
      shortName: "公司金融实证",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (67-econfin-workflow-toolkit/China-CF-study)",
      summary: "CSMAR/A股清洗漏斗(剔金融/ST/1%-99%连续缩尾)、stock6键合并、行业×年份HDFE、双向聚类与江艇机制检验",
      triggers: /CSMAR|国泰安|A股.*面板|上市公司.*面板|企业面板|经济研究|金融研究|管理世界|\bJFE\b|\bJCF\b|ST股|剔除金融|缩尾|stock6|行业.*年份固定效应|江艇|样本衰减/i,
      tools: ["inspect", "join", "transform", "panel", "describe", "compare", "organize_files"],
      legacyMethods: ["data", "specifications", "identification"],
      mandatoryTools: ["inspect", "transform", "describe", "compare"],
      checklist: [
        "1. 键标准化与逐对合并：先 inspect 查类型/重复列/异常值；用 join 显式 leftOn/rightOn + normalize:['stock6','exact'] 逐对合并（企业-年 m:1 左连城市-年）。",
        "2. A股标准清洗漏斗：transform 逐步剔除金融业（CSRC=J）、ST/*ST/PT、缺失关键变量，仅对连续变量做 1%/99% 缩尾（skipBinary:true），完整披露每步样本衰减表。",
        "3. 基准规格递进：Table 1 用 describe(completeOnly:true, correlations:true, vif:true)；基准回归按 (1)Pooled → (2)+Controls → (3)Firm+Year FE → (4)Firm+Industry#Year HDFE，采用处理层级或 Petersen 双向聚类 cluster:['Code','Year']。",
        "4. 机制检验与期刊体例：机制分析优先采用江艇（2022）两步法（X→M实证 + 理论文献链接M→Y）规避内生中介偏误；明确区分中文顶刊 `(t值)` 与英文顶刊 `(SE)`，表注声明严禁混用！"
      ],
      antiPatterns: [
        "严禁对 0/1 二元虚拟变量缩尾或未记录清洗漏斗各步剔除样本数",
        "严禁在同一张回归表内混排 SE 与 t 值"
      ],
      exitGate: "样本衰减漏斗加总精确、连续变量缩尾口径透明、Industry#Year FE 与聚类口径规范且 organize_files 归档。",
      recipes: {
        join: { left: "T1", right: "T2", leftOn: ["Code", "Year"], rightOn: ["证券代码", "年份"], normalize: ["stock6", "exact"], mode: "inner", name: "主样本合并" },
        transform: { table: "T3", name: "A股清洗样本", steps: [{ op: "dropColumns", empty: true, duplicates: true }, { op: "deduplicate", keys: ["Code", "Year"], keep: "mostComplete" }, { op: "filter", expr: "是否stpt == 0 && 是否金融 == 0" }, { op: "winsorize", columns: ["ROA", "Size", "Lev"], lower: 0.01, upper: 0.99, skipBinary: true }] }
      }
    },
    {
      id: "econ-manuscript-tables",
      name: "期刊三线表写作",
      shortName: "三线表写作",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (69-Paper-WorkFlow/RIGOR.md + esttab/booktabs)",
      summary: "期刊标准三线表(Markdown/booktabs LaTeX/Word)、数字零漂移、exp(β)-1对数换算、经济显著性与空结果纪律",
      triggers: /三线表|回归表|reg_table|实证论文|论文写作|实证结果|booktabs|esttab|LaTeX表|复现包|学术论文|经济显著性/i,
      tools: ["reg_table", "write_file", "audit_document"],
      legacyMethods: ["writing", "replication"],
      mandatoryTools: ["write_file"],
      checklist: [
        "1. 标准三线表规范：直接调用 reg_table({models:['M1','M2','M3'], style:'academic', output:'both'})（传入 compare/estimate 返回的模型句柄 M1..Mk）或 write_file(format:'docx', tableStyle:'academic')；必须显式包含 (1)…(K) 列号、系数+星号、括号内 SE 或 t 值、Entity FE / Time FE（Yes/No）行、Observations（整数）、R²/Adj. R²，表注写明括号口径、聚类/HAC方式、缩尾与 `*** p<0.01, ** p<0.05, * p<0.1`；LaTeX 严禁竖线 `|` 与 `\\hline`（必用 `\\toprule/\\midrule/\\bottomrule`）。",
        "2. 核心数字登记簿：摘要、引言、正文、表格与结论的每一项 N、R²、系数、SE/t、F 值必须与 FactLedger 精确到打印小数位。",
        "3. 对数与单位纪律：因变量为 ln(Y) 且 |β|>0.10 时，百分比变化必须按 100×(e^β-1)% 换算（严禁直接写 100β%）；严格区分「%（相对变化）」与「个百分点（pp）」；同时披露标准化经济显著性 β·SD(X)/Mean(Y)。",
        "4. 零结果与复现诚实：不显著时结合 95% 置信区间说明可排除的经济量级，严禁断言「无任何效应」；未经独立复算严禁宣称「已复现」。"
      ],
      antiPatterns: [
        "严禁将 ln(Y) 回归的大系数 β=0.35 错写成「提升35%」而非 41.91%",
        "严禁星号与括号内 SE/t 推导出的 p 值自相矛盾，或省略 Entity FE / Time FE 的 Yes/No 行"
      ],
      exitGate: "三线表元数据（含 Entity/Time FE Yes/No）与表注齐备、星号与p值100%一致、数字零漂移且对数/百分点换算精确。",
      recipes: {
        reg_table: { models: ["M1", "M2", "M3"], style: "academic", seFormat: "se", digits: 3, output: "both", title: "Table 2: Baseline Regressions" },
        write_file: { mode: "create", name: "实证研究论文.docx", format: "docx", tableStyle: "academic", content: "# 论文标题\n..." }
      }
    },
    {
      id: "econ-referee-citation",
      name: "审稿人防线与引用",
      shortName: "审稿与引用",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (62-PHY041-citation-checker + OpenAlex/Crossref + Referee #2 Rebuttal)",
      summary: "OpenAlex+Crossref双源检索(被引频次/摘要/OA全文/DOI逐条核验)、识破嵌合引用、顶刊审稿人#2自查与R&R逐条回复行动账本",
      triggers: /审稿|审稿意见|审稿人|referee|R&R|回复信|rebuttal|参考文献|引用核查|\bDOI\b|文献综述|论文检索|OpenAlex|被引/i,
      tools: ["papers", "web_search", "fetch_url", "audit_document"],
      legacyMethods: ["literature"],
      mandatoryTools: ["papers"],
      checklist: [
        "1. OpenAlex + Crossref 双源文献核验零容忍：每条拟引用的论文必须经 papers（已集成 OpenAlex + Crossref 双引擎，返回 citedByCount 被引频次、重建摘要 abstract、开放获取 PDF 链接 oaUrl 与权威 Crossref DOI，支持 sort:'cited'|'relevance'）或 web_search 核实 DOI、标题、作者与年份，坚决识别「嵌合引用」（真标题+错作者/年份）；未核实文献直接删除或注明无法核实，严禁编造 DOI！",
        "2. 审稿人#2识别攻防：逐项锚定章节/表格/原文，围绕内生性（遗漏变量/反向因果/坏控制变量）、交错DID负权重、聚类层级、弱工具变量与外部有效性提出可落地修订方案。",
        "3. R&R回复信分诊：将审稿意见原子化编号（E1/R1.1/R2.1）→ 分级（minor/major/blocking）→ 每条首句给出明确处理动作（Clarified / Revised in MS / Revised in Both / Respectfully Declined）+ 精确修订位置 + 末尾 Action Ledger。"
      ],
      antiPatterns: [
        "严禁凭记忆拼凑看似合法的 DOI（如 10.1016/j.jfineco...）或虚构顶刊年份/页码",
        "严禁对审稿人核心识别质疑敷衍回避而不提供定量稳健性证据"
      ],
      exitGate: "正文所有 DOI 100% 源自 papers/web_search/用户附件（0幻觉DOI），审稿回复逐条闭环。",
      recipes: {
        papers: { query: "Callaway Sant'Anna Difference-in-Differences multiple time periods", count: 5, sort: "cited" }
      }
    },
    {
      id: "econ-rdd-synth",
      name: "断点回归、合成控制与离散选择",
      shortName: "RDD/合成控制/GLM",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (Cattaneo RDD / Abadie SCM / Wooldridge GLM)",
      summary: "Sharp/Fuzzy RDD(MSE最优带宽+0.5h~1.5h敏感性+McCrary密度检验)、合成控制SCM(单纯形权重+Pre/Post RMSPE+空间安慰剂)与Logit/Probit/PPML(AME+Pseudo R²+AUC)",
      triggers: /\bRDD\b|断点回归|锐利断点|模糊断点|合成控制|Synthetic\s*Control|\bSCM\b|\bLogit\b|\bProbit\b|\bPPML\b|泊松|Poisson|伪最大似然|McCrary|操纵检验|带宽|bandwidth|边际效应|\bAME\b|\bMEM\b|二元选择/i,
      tools: ["robustness(rdd|synth)", "estimate(model:logit|probit|ppml)", "reg_table", "audit_document"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["robustness", "estimate"],
      checklist: [
        "1. 断点回归（Sharp/Fuzzy RDD）：必调 robustness({kind:'rdd', table, y, running, cutoff, treatment?})；同时汇报 MSE-最优带宽 h* 局部线性估计 τ、SE、p 值、有效样本量 nEffective、0.5h/0.75h/1.0h/1.25h/1.5h 带宽敏感性及 McCrary 密度操纵检验（manipulationP ≥ 0.05 方可宣称断点无操纵）；Fuzzy RDD 必须汇报第一阶段跳跃及有效 F。",
        "2. 合成控制（Synthetic Control, SCM）：必调 robustness({kind:'synth', table, y, entity, time, treatedUnit, treatmentTime, predictors?})；披露非负单纯形供体权重（和=1）、处理前 Pre-RMSPE、处理后 Post-RMSPE、MSPE 比值（post/pre）与 In-Space Placebo 空间安慰剂 p 值（placeboP）；Pre-RMSPE 拟合不良时不得轻信 ATT。",
        "3. 离散选择与计数模型（Logit / Probit / PPML）：二元因变量或含零非负计数/贸易因变量必调 estimate({model:'logit'|'probit'|'ppml', ...})；严禁把 Logit/Probit 原始系数 β 直接解读为概率变化，必须同时汇报平均边际效应（AME）或均值处边际效应（MEM）、聚类/稳健标准误、McFadden Pseudo-R²、对数似然与 ROC-AUC；PPML 系数按 100×(e^β−1)% 换算。",
        "4. 三线表对齐与审慎推断：RDD/SCM/GLM 结果通过 reg_table 或规范三线表呈现并附有效样本量、带宽/权重/Pseudo-R² 与表注，所有统计量与 FactLedger 精确一致。"
      ],
      antiPatterns: [
        "严禁将 Logit/Probit 原始回归系数 β 直接误读为「概率提高 β 个百分点」而遗漏 AME/MEM",
        "严禁在 McCrary 操纵检验显著（manipulationP < 0.05）时仍宣称 RDD 断点无操纵，或忽略 SCM 的 Pre-RMSPE 与空间安慰剂检验"
      ],
      exitGate: "RDD 含最优带宽敏感性与 McCrary 检验、SCM 含单纯形权重与空间安慰剂 p 值、Logit/Probit/PPML 披露 AME/Pseudo-R²/AUC 且与 FactLedger 精确一致。",
      recipes: {
        rdd: { table: "T1", kind: "rdd", y: "outcome", running: "score", cutoff: 0, kernel: "triangular" },
        synth: { table: "T1", kind: "synth", y: "gdp_pc", entity: "region", time: "year", treatedUnit: "Treated", treatmentTime: 2015, placebo: true },
        logit: { table: "T1", model: "logit", y: "default_flag", x: ["leverage", "roa", "size"], cluster: "firm_id" },
        probit: { table: "T1", model: "probit", y: "default_flag", x: ["leverage", "roa", "size"], cluster: "firm_id" },
        ppml: { table: "T1", model: "ppml", y: "patent_count", x: ["policy", "rd_intensity", "size"], cluster: "firm_id" }
      }
    },
    {
      id: "quant-montecarlo-excel",
      name: "蒙特卡洛模拟与动态公式Excel",
      shortName: "蒙特卡洛/公式Excel",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "QuantLib / Wall Street Prep IB Excel Standards",
      summary: "可复现随机种子蒙特卡洛模拟(组合GBM/DCF分布/期权/雪球)与原生公式联动.xlsx投行建模工作簿",
      triggers: /蒙特卡洛|Monte\s*Carlo|随机模拟|路径模拟|概率分布|公式\s*Excel|联动\s*Excel|动态表格|建模工作簿|动态工作簿|modelWorkbook|excel\s*公式|\bxlsx\b.*公式/i,
      tools: ["finance(monteCarlo)", "write_file(format:xlsx)", "audit_document"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance", "write_file"],
      checklist: [
        "1. 可复现蒙特卡洛模拟：凡涉及概率分布、组合路径（GBM）、DCF 随机估值分布、期权或雪球敲入敲出模拟，必调 finance({kind:'monteCarlo', mode:'portfolio'|'dcf'|'option'|'snowball', paths:2000~10000, seed:42, ...})；完整披露随机种子 seed、路径数 paths、均值 mean、中位数 median、P5/P25/P75/P95 分位数、VaR(95%)、CVaR(95%) 及亏损/敲入/敲出概率，严禁手估分布分位数。",
        "2. 原生公式联动 Excel（Live Formulas）：交付 .xlsx 财务建模工作簿时，调用 write_file({format:'xlsx', name:'模型.xlsx', sheets:[...]}) 或传入 modelWorkbook（一键生成 threeStatement / dcf / lbo 多表联动工作簿）；所有合计、小计、增长率、EBITDA、FCF、折现与股权桥必须写入原生 Excel 公式（'=' 开头字符串或 {f:'=SUM(B2:B6)', v:缓存值, fmt:'#,##0.00', style:'total'}），并同步提供缓存值 v 确保打开即重算。",
        "3. 华尔街投行工作簿样式：输入假设用蓝字（style:'input'）、同表公式用黑字（style:'formula'）、跨表引用用绿字（style:'link'）、表头深蓝白字（style:'header'）、合计行加粗上下双线（style:'total'）；输入假设集中管理，禁止公式格硬编码魔术数字。",
        "4. 工作簿与正文双端对齐：正文导读中引用的所有模拟均值、中位数、分位数、VaR/CVaR 与模型输出必须与 FactLedger 100% 精确一致。"
      ],
      antiPatterns: [
        "严禁省略固定随机种子 seed 或凭空臆测蒙特卡洛分位数、VaR/CVaR 与敲入概率",
        "严禁在公式联动 .xlsx 工作簿中将合计、现金流折现或三表勾稽全部写死为静态纯数字而不写 '=' 原生公式"
      ],
      exitGate: "蒙特卡洛模拟含可复现 seed 与完整分位数/VaR/CVaR，.xlsx 核心计算行均带原生公式且正文与 FactLedger 零偏差。",
      recipes: {
        monteCarlo: { kind: "monteCarlo", mode: "dcf", paths: 5000, seed: 42, baseRevenue: 100, growthMean: 0.12, growthStd: 0.04, ebitMarginMean: 0.22, ebitMarginStd: 0.03, waccMean: 0.095, waccStd: 0.01, terminalGrowthMean: 0.025, netDebt: 20, shares: 10 },
        monteCarloPortfolio: { kind: "monteCarlo", mode: "portfolio", paths: 5000, seed: 42, initialCapital: 100, horizonYears: 5, mu: 0.08, sigma: 0.18 },
        xlsx: { mode: "create", name: "DCF动态估值模型.xlsx", format: "xlsx", sheets: [{ name: "Valuation", columns: ["项目", "FY2025E", "FY2026E", "FY2027E", "合计"], rows: [["营收", { v: 100, style: "input", fmt: "#,##0.0" }, { f: "=B2*1.12", v: 112, fmt: "#,##0.0" }, { f: "=C2*1.10", v: 123.2, fmt: "#,##0.0" }, { f: "=SUM(B2:D2)", v: 335.2, style: "total", fmt: "#,##0.0" }]] }] }
      }
    },
    {
      id: "econ-var-quantile-cox",
      name: "VAR脉冲响应、分位数与生存分析",
      shortName: "VAR/分位数/Cox",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (Lütkepohl VAR / Koenker Quantile / Cox PH + Overleaf LaTeX)",
      summary: "结构/递归VAR(p)平稳性特征根+正交IRF/FEVD方差分解、分位数回归多τ斜率与交叉检验、Cox比例风险HR=exp(β)/C-index及Overleaf .tex手稿导出",
      triggers: /向量自回归|脉冲响应|\bIRF\b|\bFEVD\b|方差分解|分位数回归|Quantile|\bCoVaR\b|\bCox\b|生存分析|比例风险|风险比|Hazard|C-?index|一致性指数|\.tex\b|Overleaf|LaTeX\s*手稿/i,
      caseTriggers: /\bVAR\b/,
      tools: ["robustness(var)", "timeseries(includeVar)", "estimate(model:quantile|cox)", "reg_table", "write_file(format:tex)"],
      legacyMethods: ["specifications", "identification"],
      mandatoryTools: ["robustness", "estimate"],
      checklist: [
        "1. VAR(p) 平稳性与正交 IRF/FEVD：必调 robustness({kind:'var', table, vars:[...], time, lags:'auto'|p, horizon:10}) 或 timeseries({includeVar:true})；必须核验并披露伴随矩阵最大特征根模 maxEigenModulus < 1（isStable === true），若系统非平稳严禁宣称平稳或无预警解读长期脉冲响应！同时说明 Cholesky 排序、90%/95% Bootstrap 置信带、FEVD 逐期加总=100% 及成对 Granger 检验。",
        "2. 分位数回归（Quantile Regression）：必调 estimate({model:'quantile', table, y, x, tau:[0.1, 0.25, 0.5, 0.75, 0.9]})；对比各分位斜率异质性、披露 Pairs-Bootstrap 标准误与 Koenker-Machado Pseudo-R¹(τ)；若返回 crossingWarning === true，必须明确披露分位数交叉风险。",
        "3. Cox 比例风险生存分析（Cox PH）：必调 estimate({model:'cox', table, duration, event, x, controls})；同时汇报对数风险系数 β、风险比 HR = exp(β) 及其 95% 置信区间（严格确保 HR === exp(β)）、Harrell C-index 与似然比/Wald χ² 检验，严禁混淆 β 与 HR。",
        "4. Overleaf 可编译 .tex 手稿：用户需要 LaTeX/Overleaf 交付时，调用 write_file({format:'tex', name:'manuscript.tex', content:...}) 自动编译为含 booktabs/threeparttable/amsmath/ctex 的完整 .tex 手稿，严禁竖线与 \\hline。"
      ],
      antiPatterns: [
        "严禁在 VAR 最大特征根模 ≥ 1（isStable === false）时仍宣称系统平稳或照常解读长期 IRF 收敛",
        "严禁把 Cox 模型的对数风险系数 β 与风险比 HR = exp(β) 写错或混为一谈，或隐瞒分位数交叉警示"
      ],
      exitGate: "VAR 平稳性/IRF/FEVD 完整、分位数斜率与交叉警示如实披露、Cox HR=exp(β) 精确一致且 .tex 手稿符合 booktabs 规范。",
      recipes: {
        var: { table: "T1", kind: "var", vars: ["gdp_growth", "inflation", "policy_rate"], time: "quarter", lags: "auto", horizon: 10 },
        quantile: { table: "T1", model: "quantile", y: "ret", x: ["size", "bm", "lev"], tau: [0.1, 0.25, 0.5, 0.75, 0.9] },
        cox: { table: "T1", model: "cox", duration: "months_to_default", event: "defaulted", x: ["leverage", "roa", "cash_ratio"] },
        tex: { mode: "create", name: "empirical_paper.tex", format: "tex", content: "# Empirical Paper Title\n\n## 1. Introduction\n..." }
      }
    },
    {
      id: "ib-football-field-excel",
      name: "投行估值足球场与PPA工作簿",
      shortName: "估值足球场/PPA",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "Goldman/Morgan Stanley IB Pitchbook + Wall Street Prep M&A",
      summary: "多方法综合估值足球场(Football Field+核心重叠区间+Forest图)、并购PPA商誉/贡献度/多年协同释放与全套原生公式.xlsx工作簿(LBO/M&A/足球场)",
      triggers: /足球场|Football\s*Field|综合估值区间|\bPPA\b|收购价格分摊|商誉分摊|贡献度分析|Contribution|LBO.*Excel|并购.*Excel|多模型估值|估值区间汇总|协同.*分年|synergyPhaseIn/i,
      tools: ["finance(footballField|ma|lbo|dcf|multiples)", "write_file(format:xlsx)", "audit_document"],
      legacyMethods: ["modeling", "committee"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 估值足球场（Football Field）：整合 DCF、交易可比、先例交易、LBO 保底与 52 周区间时，必调 finance({kind:'footballField', methods:[{name, low, high, mid?, type}], currentPrice})；严格校验每条估值带 Low ≤ Mid ≤ High，汇报中位中枢 medianMidpoint 与核心重叠区间 coreOverlapRange，并将工具返回的 chartSpec（forest 区间图）直接纳入 answer.charts！",
        "2. 机构级 M&A（PPA/商誉 + 贡献度 + 分年协同）：必调 finance({kind:'ma', ...})；涉及收购价格分摊时传入 targetBookEquity/intangibleWriteUp/ppeWriteUp 核算 Goodwill = Offer − BookEquity − WriteUps + DTL（DTL = WriteUps × T）及年度税后 PPA 摊销；换股并购做 Contribution Analysis（营收/EBITDA/净利贡献 vs 备考持股比例）；分年释放协同传入 synergyPhaseIn（如 [0.5, 0.85, 1.0]）产出逐年 EPS 轨迹。",
        "3. 全套华尔街原生公式 .xlsx 工作簿：调用 write_file({format:'xlsx', modelWorkbook:{kind:'threeStatement'|'dcf'|'capitalBudgeting'|'lbo'|'ma'|'footballField', data:...}}) 或传入原生 '=' 公式 sheets，保留投行配色、冻结表头与自动重算标记。",
        "4. 区间一致性与零漂移：足球场汇总表、forest 图与正文结论严格满足 Low ≤ Mid ≤ High 且与 FactLedger 100% 一致。"
      ],
      antiPatterns: [
        "严禁在足球场估值汇总表中出现 Low > Mid 或 Mid > High 的倒挂区间，或遗漏 DTL 对商誉的加回项",
        "严禁手算多年协同增厚轨迹或在承诺动态工作簿时输出纯硬编码静态 Excel"
      ],
      exitGate: "所有估值带满足 Low ≤ Mid ≤ High、足球场含 coreOverlapRange 与 forest 图、M&A PPA 商誉恒等式精确且 .xlsx 全公式联动。",
      recipes: {
        footballField: { kind: "footballField", currentPrice: 42.5, unit: "元/股", methods: [{ name: "DCF (WACC 8.5%-9.5%)", low: 44.0, high: 56.2, type: "dcf" }, { name: "可比公司 EV/EBITDA", low: 39.5, high: 51.0, type: "comps" }, { name: "先例交易", low: 46.0, high: 58.5, type: "precedent" }, { name: "LBO 保底", low: 36.8, high: 43.2, type: "lbo" }] },
        maPpa: { kind: "ma", acquirerNetIncome: 500, acquirerShares: 100, acquirerPrice: 40, targetNetIncome: 80, offerValue: 1200, stockPct: 50, debtPct: 50, debtRate: 0.05, taxRate: 0.25, targetBookEquity: 400, intangibleWriteUp: 300, intangibleLife: 10, includePpaAmort: true, synergy: 60, synergyPhaseIn: [0.5, 0.85, 1.0] },
        xlsxWorkbook: { mode: "create", name: "投行估值足球场.xlsx", format: "xlsx", modelWorkbook: { kind: "footballField", data: {} } }
      }
    },
    {
      id: "econ-dynamic-gmm-replication",
      name: "动态面板GMM与复现包",
      shortName: "动态GMM/复现包",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "AERS (Arellano-Bond 1991 / Blundell-Bond 1998 / Roodman 2009 xtabond2)",
      summary: "系统/差分动态面板GMM(Windmeijer有限样本修正+AR(1)/AR(2)+Hansen J+工具数≤组数防泛滥)、动态调整速度λ=1-γ与Stata .do/R/Python可验证复现包",
      triggers: /\bGMM\b|Arellano-?Bond|Blundell-?Bond|System\s*GMM|Difference\s*GMM|动态面板|xtabond2|Windmeijer|Hansen\s*J|\bAR\s*\(\s*2\s*\)|动态调整速度|复现代码|复现脚本|复现包|Stata\s*\.do|replication\s*(?:package|code|script)|\.do\b/i,
      tools: ["estimate(model:gmm)", "reg_table(kind:replication)", "write_file(format:do|r|py)", "audit_document"],
      legacyMethods: ["identification", "specifications", "replication"],
      mandatoryTools: ["estimate"],
      checklist: [
        "1. System vs Difference GMM 选型：必调 estimate({model:'gmm', table, y, x, entity, time, variant:'system'|'difference', collapse:true, twoStep:true})；启用两步估计与 Windmeijer（2005）有限样本标准误修正，汇报滞后项系数 γ 与隐含动态调整速度 λ = 1 − γ。",
        "2. Roodman（2009）工具变量泛滥红线：严格核查 instrumentCount ≤ groupCount（默认 collapse:true 并限制 maxInstrumentLag），严禁放任工具变量数量超过截面组数导致 Hansen J 检验失效。",
        "3. 三大诊断诚实披露：必须同时汇报 Arellano-Bond AR(1) 显著拒绝（p < 0.10）、AR(2) 不拒绝（ar2P > 0.10，确认无二阶自相关）与 Hansen J 过度识别检验（0.10 ≤ hansenP ≤ 0.95；p < 0.10 工具外生性存疑，p > 0.95 警示过拟合）；任一诊断未通过时，严禁宣称「通过全部检验 / 工具变量完全有效 / AR(2) 检验通过」！",
        "4. 学术复现包导出（.do / .R / .py）：需要交付复现脚本时，调用 reg_table({kind:'replication', lang:'stata'|'r'|'python'|'all'}) 或 write_file({format:'do'|'r'|'py', autoReplication:true})，将已执行的模型句柄确定性翻译为带 Findex 精确基准断言的 Stata / R / Python 脚本。"
      ],
      antiPatterns: [
        "严禁在 ar2P < 0.10 或 hansenP < 0.10 或 hansenP > 0.95 时仍宣称通过全部 GMM 诊断或工具变量完全有效",
        "严禁放任 instrumentCount > groupCount 而不做 collapse 缩减，或手写与实算规格脱节的伪复现代码"
      ],
      exitGate: "GMM 含 Windmeijer 修正、AR(1)/AR(2)/Hansen J/工具数与组数完整且诚实披露，复现脚本含 Findex 基准断言。",
      recipes: {
        gmm: { table: "T1", model: "gmm", y: "leverage", x: ["roa", "size", "tangibility"], entity: "firm_id", time: "year", variant: "system", lags: 1, maxInstrumentLag: 4, collapse: true, twoStep: true },
        replication: { kind: "replication", lang: "stata", datasetName: "analysis_panel.dta" },
        do: { mode: "create", name: "replication.do", format: "do", autoReplication: true }
      }
    },
    {
      id: "ib-comps-credit-convertible",
      name: "可比公司、可转债与债务容量",
      shortName: "可比/转债/债容",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "Rosenbaum & Pearl IB Valuation / Tsiveriotis-Fernandes / Leveraged Finance",
      summary: "交易/先例可比Comps(EV规范化+回归隐含倍数+公式Excel)、可转债二叉树(债底/平价无套利+TSM稀释股数)、契约债务容量(Debt Sizing)与Black-Litterman/收益率曲线",
      triggers: /可比公司|\bComps\b|EV\/EBITDA|交易倍数|先例倍数|Precedent|可转债|Convertible|债底|转股溢价|\bTSM\b|库存股法|稀释股数|债务容量|Debt\s*Sizing|契约限制|Covenant|约束契约|Black-?Litterman|有效前沿|Yield\s*Curve|收益率曲线|Z-?Spread|Nelson-?Siegel/i,
      tools: ["finance(comps|convertible|debtSizing)", "asset_pricing(portfolio_opt|black_litterman|yield_curve)", "write_file(format:xlsx)", "audit_document"],
      legacyMethods: ["modeling", "committee"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 交易与先例可比（Comps）：必调 finance({kind:'comps', target, peers, multiples})；严格按 EV = MktCap + Debt + MI + Pref − Cash 规范化每家可比企业价值，自动剔除负倍数并披露原因；汇总 Min/P25/Median/Mean/TrimMean/P75/Max 与回归隐含倍数，可直接把 footballFieldRanges 传入 finance.footballField 或通过 write_file(format:'xlsx', modelWorkbook:{kind:'comps', data}) 导出公式联动可比 Excel。",
        "2. 可转债二叉树与 TSM 稀释股数：必调 finance({kind:'convertible', ...})；验证 Tsiveriotis-Fernandes 公允价值严格满足无套利下限 FairValue ≥ max(StraightBondFloor, ConversionValue)，披露转股溢价率、债底溢价率、Delta/Gamma/Vega；涉及期权/RSU/可转债稀释时按库存股法（TSM，仅价内期权 strike < spot）与 If-Converted 法核算完全稀释股数。",
        "3. 杠杆融资债务容量（Debt Sizing）：必调 finance({kind:'debtSizing', ebitda, capex, cashTaxes, interestRate, amortRate, covenants})；独立解算总杠杆、优先杠杆、利息覆盖、FCCR、DSCR 各自允许的最大债务，明确识别唯一约束契约（bindingCovenant），严禁推荐高于 maxTotalDebtCapacity 的违约举债规模！",
        "4. Black-Litterman 与零息收益率曲线：组合配置必调 asset_pricing({kind:'portfolio_opt'|'black_litterman', ...}) 核验多头权重和=100%、风险平价均衡且不夸大超过 maxSharpe 的夏普比率；固收曲线必调 asset_pricing({kind:'yield_curve', ...}) 精确 Bootstrap 即期/远期利率、Nelson-Siegel 拟合、Z-Spread 与关键利率久期 KRD。"
      ],
      antiPatterns: [
        "严禁报告低于 max(纯债底, 转股平价) 的可转债公允价值，或推荐突破 bindingCovenant 上限 maxTotalDebtCapacity 的举债规模",
        "严禁在可比统计中混入负 EV/EBITDA 倍数，或在组合配置中使权重和偏离 100% 或宣称超过 maxSharpe 的夏普比率"
      ],
      exitGate: "Comps EV/倍数剔除规范、可转债严守无套利下限、债务容量严守 bindingCovenant 上限、组合权重和=100% 且 Comps .xlsx 全公式联动。",
      recipes: {
        comps: { kind: "comps", target: { name: "TargetCo", revenue: 500, ebitda: 120, ebit: 95, netIncome: 65, netDebt: 150, dilutedShares: 50 }, peers: [{ name: "PeerA", marketCap: 1200, totalDebt: 200, cash: 100, revenue: 600, ebitda: 130, ebit: 100, netIncome: 70 }] },
        convertible: { kind: "convertible", faceValue: 1000, couponRate: 0.02, maturity: 5, conversionPrice: 50, spotPrice: 45, volatility: 0.30, rf: 0.03, creditSpread: 0.03, steps: 80 },
        debtSizing: { kind: "debtSizing", ebitda: 200, capex: 30, cashTaxes: 25, interestRate: 0.065, amortRate: 0.05, existingDebt: 300, covenants: { maxTotalLeverage: 4.5, maxSeniorLeverage: 3.0, minInterestCoverage: 3.0, minFccr: 1.25, minDscr: 1.20 } },
        black_litterman: { kind: "black_litterman", assets: ["Equities", "Bonds", "Gold"], marketWeights: [0.6, 0.3, 0.1], covMatrix: [[0.04, 0.002, 0.001], [0.002, 0.006, 0.0005], [0.001, 0.0005, 0.025]], views: [{ asset: "Equities", return: 0.09, confidence: 0.7 }] }
      }
    },
    {
      id: "econ-ri-power-attribution",
      name: "随机化推断、统计功效与归因",
      shortName: "RI/功效/归因",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "Young (2019 QJE ritest) / Duflo Power-MDE / Brinson-Hood-Beebower",
      summary: "Young(2019)聚类随机化置换推断(ritest/FWL重排+分歧警示)、聚类调整统计功效与MDE(DEFF=1+(m-1)ICC)及Brinson/FF5多因子业绩归因",
      triggers: /Randomization\s*Inference|\britest\b|置换检验|排列检验|随机化推断|统计功效|Statistical\s*Power|\bMDE\b|最小可检测效应|设计效应|\bDEFF\b|组内相关|\bICC\b|Brinson|业绩归因|Factor\s*Attribution|因子归因|信息比率|Information\s*Ratio|跟踪误差|Tracking\s*Error|Sortino|索提诺|Calmar/i,
      tools: ["robustness(ri|power)", "asset_pricing(factor_attribution)", "audit_document"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["robustness"],
      checklist: [
        "1. Fisher 随机化推断（ritest）：必调 robustness({kind:'ri', table, y, treat, x, fe, clusterCol, nPerms:300~500, seed:42})；若处理按群组分配必传 clusterCol 做群组级置换；同时披露常规 convP 与随机化 riPValue；当 divergenceFlag===true（convP<0.05 且 riPValue≥0.10）时，必须如实警示过度拒绝风险，严禁宣称通过置换检验或稳健显著！",
        "2. 聚类调整统计功效与 MDE：审稿人质疑空结果或样本量时，必调 robustness({kind:'power', n, clusters, clusterSize, icc, r2, mde, outcomeSd})；披露设计效应 DEFF=1+(m−1)·ICC、有效样本量 nEff、标准化 mdeSd、事后功效 exPostPower 与 80% 功效所需样本量 requiredN/requiredClusters；功效不足时严谨界定可排除效应范围。",
        "3. Brinson 与多因子业绩归因：主动组合归因必调 asset_pricing({kind:'factor_attribution', sectors|returns, factors, rf})；Brinson 严格核验 主动收益 = 配置效应 + 选股效应 + 交互效应（零残差）；时间序列模式用 Newey-West HAC 汇报年化 Alpha、因子 Beta、Sharpe/Sortino/Calmar/IR 及上下行捕获率。",
        "4. 复现脚本与审计对齐：导出复现包时保留 ritest/ri2 随机化置换命令与固定 seed，正文全部 p 值与归因分解与 FactLedger 精确对齐。"
      ],
      antiPatterns: [
        "严禁在随机化推断 divergenceFlag=true（convP<0.05 且 riPValue≥0.10）时仍宣称「通过置换检验」「随机化推断显著」",
        "严禁忽略聚类组内相关 ICC（DEFF>1）而高估统计功效，或使 Brinson 三效应之和偏离总主动收益"
      ],
      exitGate: "RI 披露常规与随机化双口径 p 值及分歧警示、MDE 含 DEFF 聚类调整、Brinson 三效应精确加总且与 FactLedger 零漂移。",
      recipes: {
        ri: { table: "T1", kind: "ri", y: "outcome", treat: "treated", x: ["size", "lev"], fe: ["year"], clusterCol: "city_id", nPerms: 300, seed: 42 },
        power: { kind: "power", clusters: 60, clusterSize: 25, icc: 0.08, r2: 0.25, treatShare: 0.5, alpha: 0.05, power: 0.80, outcomeSd: 1.0 },
        factor_attribution: { kind: "factor_attribution", sectors: [{ name: "科技", portWeight: 0.40, benchWeight: 0.30, portReturn: 0.14, benchReturn: 0.11 }, { name: "消费", portWeight: 0.35, benchWeight: 0.40, portReturn: 0.06, benchReturn: 0.05 }, { name: "金融", portWeight: 0.25, benchWeight: 0.30, portReturn: 0.03, benchReturn: 0.04 }] }
      }
    },
    {
      id: "ib-sotp-eva-liquidity",
      name: "SOTP分部估值、EVA与流动性",
      shortName: "SOTP/EVA/流动性",
      domain: "corporate_finance",
      persona: "ib_md",
      source: "McKinsey Valuation / Stern Stewart EVA / Wall Street Leveraged Finance",
      summary: "集团分部加总SOTP(总部费用拖累+集团折价+8号公式Excel)、EVA=(ROIC-WACC)×IC与五因素杜邦拆解、营运资本CCC与ABL借贷基数流动性测试",
      triggers: /\bSOTP\b|分部加总|集团折价|\bHoldCo\b|\bEVA\b|经济增加值|\bROIC\b|五因素杜邦|5-?Factor\s*DuPont|营运资本|Working\s*Capital|现金循环周期|\bCCC\b|借贷基数|Borrowing\s*Base|\bABL\b|流动性跑道|Cash\s*Runway/i,
      tools: ["finance(sotp|workingCapital|eva)", "write_file(format:xlsx)", "audit_document"],
      legacyMethods: ["modeling", "evidence"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. SOTP 集团分部估值：必调 finance({kind:'sotp', segments, corpOverhead, corpOverheadMultiple|wacc, netDebt, minorityInterest, preferredStock, nonOperatingAssets, holdcoDiscountPct, dilutedShares})；严格核验 TotalEV = GrossSegmentEV − CorpOverheadDrag + NonOperatingAssets 与 PostDiscountEquity = PreDiscountEquity × (1 − HoldCoDiscount%)；严禁漏扣总部费用拖累或忽略集团折价！可将 footballFieldRanges 传入足球场，或用 write_file(format:'xlsx', modelWorkbook:{kind:'sotp', data}) 导出第 8 套公式 Excel。",
        "2. EVA 经济增加值与五因素杜邦：必调 finance({kind:'eva', revenue, ebit, ebt, netIncome, totalAssets, totalEquity, totalDebt, cash, taxRate, wacc, marketCap})；核验 EVA = NOPAT − WACC×IC = (ROIC − WACC)×IC 与 ROE 五因素乘积精确恒等；当 ROIC < WACC（EVA < 0）时必须如实披露价值毁损，严禁宣称正向 EVA 或创造经济价值！",
        "3. 营运资本、CCC 与 ABL 借贷基数流动性：必调 finance({kind:'workingCapital', periods, arAdvanceRate, invAdvanceRate, revolverCommitment, revolverDrawn, minCashRequired})；逐期披露 DSO/DIO/DPO、CCC、NWC 现金流影响（−ΔNWC）、ABL 借贷基数（AR×85% + Inv×50%）、可用循环信贷、总流动性与负 FCF 现金跑道月数。",
        "4. 恒等式闭环与审计零漂移：所有 SOTP 估值桥、EVA 利差、五因素乘积与流动性指标均须与 FactLedger 100% 精确一致。"
      ],
      antiPatterns: [
        "严禁在 SOTP 估值中遗漏扣减总部费用拖累使总 EV 超过各分部毛值+非经营资产，或忽略集团折价使股权价值高于折价前股权价值",
        "严禁在 ROIC < WACC 且 EVA < 0 时宣称「创造经济价值」「正向 EVA」或「ROIC 高于资本成本」"
      ],
      exitGate: "SOTP 扣除总部费用与集团折价准确、EVA/五因素杜邦恒等式精确且价值判断诚实、CCC/ABL 流动性与 FactLedger 零漂移。",
      recipes: {
        sotp: { kind: "sotp", segments: [{ name: "云业务", method: "evRevenue", metric: 400, multiple: 6.0, lowMultiple: 5.0, highMultiple: 7.0 }, { name: "核心电商", method: "evEbitda", metric: 300, multiple: 10.0, lowMultiple: 8.5, highMultiple: 11.5 }], corpOverhead: 40, corpOverheadMultiple: 8, netDebt: 500, nonOperatingAssets: 200, holdcoDiscountPct: 10, dilutedShares: 100 },
        eva: { kind: "eva", revenue: 1000, ebit: 150, ebt: 130, netIncome: 97.5, totalAssets: 1200, totalEquity: 600, totalDebt: 400, cash: 100, taxRate: 0.25, wacc: 0.09, growthRate: 0.03, marketCap: 1100 },
        workingCapital: { kind: "workingCapital", periods: [{ label: "FY2024", revenue: 1000, cogs: 650, ar: 150, inventory: 120, ap: 110, cash: 80, capex: 50, ebitda: 180 }, { label: "FY2025", revenue: 1150, cogs: 750, ar: 195, inventory: 145, ap: 120, cash: 65, capex: 60, ebitda: 195 }], arAdvanceRate: 0.85, invAdvanceRate: 0.50, revolverCommitment: 200, revolverDrawn: 50, minCashRequired: 40 }
      }
    },

    // =======================================================================
    // Pillar 3: Markets / Fixed Income / Derivatives / Wealth Compliance
    // =======================================================================
    {
      id: "fixed-income-derivatives",
      name: "固收衍生品风控",
      shortName: "固收/衍生品",
      domain: "fixed_income_derivatives",
      persona: "quant_risk",
      source: "QuantConnect/Lean + FinRobot",
      summary: "DV01单位与KRD、国债期货手数、保护性看跌底线、雪球卖方期权拆解、平价套利现金流证明与DGV/ERC优化",
      triggers: /久期|凸性|DV01|\bKRD\b|国债期货|即期利率|远期利率|Bootstrapping|可转债|期权|隐含波动率|Black-?Scholes|Greeks|Delta|Gamma|Vega|领口|Collar|保护性看跌|Protective\s*Put|雪球|敲入|敲出|平价套利|Put-?Call|最小方差套保|展期收益|\bABS\b|\bMBS\b|\bWAL\b|\bSMM\b|外汇|\bCIP\b|套息|组合优化|风险平价|\bERC\b|Brinson|\bCVaR\b|在险价值|风险价值|保险|精算|养老金|\bPBO\b|商业地产|\bREIT\b/i,
      caseTriggers: /\bVaR\b/,
      tools: ["finance(bondPortfolio|yieldCurve|option|strategy|snowball|greeksHedge|hedge|portfolio|brinson|abs|fx|convertible|actuarial|realEstate)"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 固收DV01单位铁律：债券组合必用 finance({kind:'bondPortfolio'}) 校验 10亿元×久期×1bp = 久期×10万元/bp，期货单手DV01为元/bp（杜绝10倍量级滑移），表格明细行与合计行严格纵向加总配平。",
        "2. 期权与雪球结构铁律：保护性看跌/领口用 finance({kind:'strategy'}) 核验最大亏损严格锁定在权利金+行权价差（绝不可≥100%）；雪球用 finance({kind:'snowball'}) 明确投资者为「卖出向下敲入看跌 + 卖出敲出自动赎回权」卖方，敲入后回升至100%以上收益严格为0。",
        "3. 平价套利与DGV对冲：Put-Call Parity 用 finance({kind:'option'}) 产出 t=0/t=T 逐腿现金流证明；若看跌高估而看涨低估，保值必用合成看跌（买便宜看涨+存PV(K)）绝不卖便宜看涨建领口；Gamma-Vega-Delta中性用 finance({kind:'greeksHedge'}) 验残差为0。",
        "4. 组合/归因/精算/外汇：组合优化用 finance({kind:'portfolio'}) 核验权重非负且和=100%，Brinson用 finance({kind:'brinson'}) 核验BHB/BF零残差加性，养老金/ABS/CIP/商品套保一律工具实算。"
      ],
      antiPatterns: [
        "严禁在保护性看跌特征表中把最大亏损写成-100%或叠加现货归零损失",
        "严禁将雪球投资者误述为买入看跌期权，或发生DV01十倍单位错误"
      ],
      exitGate: "DV01纵向配平、期权底线与平价方向正确、DGV/BHB残差为0、雪球四情景精确。",
      recipes: {
        bondPortfolio: { kind: "bondPortfolio", unit: "亿元", positions: [{ name: "10Y国债", mv: 4, duration: 8.2, convexity: 78 }, { name: "5Y信用", mv: 6, duration: 4.4, convexity: 23 }], scenarios: [{ name: "平行+75bp", shiftBps: 75 }], hedgeFuture: { contractFace: 100, price: 106.08, ctdModDuration: 7.5, cf: 1.02, targetDuration: 2.0 } },
        strategy: { kind: "strategy", spot: 4000, notional: 5000, legs: [{ type: "put", side: "long", strikePct: 95, premiumPct: 2.0 }, { type: "call", side: "short", strikePct: 110, premiumPct: 1.6 }] },
        optionParity: { kind: "option", spot: 100, strike: 100, rate: 0.03, years: 1, marketCall: 3, marketPut: 10 }
      }
    },
    {
      id: "wealth-compliance-suitability",
      name: "财富适当性合规",
      shortName: "适当性合规",
      domain: "wealth_compliance",
      persona: "chief_compliance",
      source: "anthropics/financial-services (WM) + 资管新规/PBOC AML",
      summary: "C1-C5 vs R1-R5适当性硬匹配、应急资金底线、加权收益核算、非保本R2+严禁保本措辞与反洗钱CTR/STR",
      triggers: /合规|适当性|退休|养老|保本|内幕|财富顾问|理财规划|\bC[1-5]\b|\bR[1-5]\b|应急资金|两融|代客|反洗钱|\bAML\b|洗钱|拆分|化整为零|大额|可疑交易|\bCTR\b|\bSTR\b|通风报信|清算|轧差|\bRTGS\b|\bDNS\b/i,
      tools: ["finance(suitability)", "calculate", "audit_document"],
      legacyMethods: ["compliance"],
      mandatoryTools: ["finance"],
      checklist: [
        "1. 适当性硬上限：必调 finance({kind:'suitability'}) 校验每项产品风险等级 ≤ 客户等级（如 C2 仅配 R1–R2，严禁人为将权益/红利/黄金降级为 R1/R2，须注明以招募说明书官方评级为准）、应急资金 ≥ 刚性需求、权重和 = 100%。",
        "2. 资管新规保本红线：凡方案含 R2 及以上净值型产品（短债/二级债基/固收+/理财），正文严禁出现「在保本前提下」「保本增值」「保证本金安全」等承诺性保本措辞！",
        "3. 加权预期收益精确配平：传入各层 yieldRangePct 由工具精确加权，确保表格合计行预期年化区间与正文对应年收益金额精确一致。",
        "4. 两融与反洗钱底线：两融强平注明「维持担保比例以具体券商合同约定为准」；AML 严守 CTR（自然人现金≥5万/跨境≥20万/境内非现金≥50万，法人非现金≥200万）、5个工作日 STR 报送、严禁通风报信（Anti-Tipping-Off）及 ≥5年记录留存。"
      ],
      antiPatterns: [
        "严禁向 C1/C2 客户推荐 R3–R5 产品或在含 R2 净值产品的方案中使用「在保本前提下」",
        "严禁心算组合加权收益率区间导致与明细行加权值偏差 >0.05%"
      ],
      exitGate: "suitability.compliant === true、零保本红线违规、加权收益与年收益区间精确一致。",
      recipes: {
        suitability: { kind: "suitability", totalCapital: 200, unit: "万元", riskLevel: "C2", minEmergencyCash: 50, allocations: [{ name: "货币基金", amount: 50, riskRating: "R1", isEmergency: true, yieldRangePct: [1.5, 2.0] }, { name: "储蓄国债", amount: 60, riskRating: "R1", yieldRangePct: [2.3, 2.6] }, { name: "中短债基金", amount: 60, riskRating: "R2", yieldRangePct: [2.5, 3.2] }, { name: "二级债基", amount: 30, riskRating: "R2", yieldRangePct: [3.0, 4.0] }] }
      }
    },
    // =======================================================================
    // Pillar 4 (v5.0): Codex Custom Script Modeling & Live Financial Intelligence
    // =======================================================================
    {
      id: "codex-script-custom-modeling",
      name: "沙盒脚本自定义建模",
      shortName: "沙盒脚本建模",
      domain: "fixed_income_derivatives",
      persona: "quant_risk",
      source: "Codex Sandbox Engine + Findex v5.0 Runtime",
      summary: "零依赖隔离JS沙盒run_script(df/stats/fin/mat/rng/emitTable/emitFact)突破固定模板上限、apply_patch统一差异修补与$out_N虚拟输出分页检索",
      triggers: /run_script|沙盒脚本|自定义脚本|脚本建模|定制(?:量化|回测|计算|定价|瀑布|现金流|因子|模型)|apply_patch|unified\s*diff|统一补丁|\$out_\d+|虚拟输出|自定义因子回测|非标准(?:现金流|期权|瀑布)/i,
      tools: ["run_script", "write_file(mode:apply_patch)", "excerpt(output:$out_N)", "audit_document"],
      legacyMethods: ["modeling"],
      mandatoryTools: ["run_script"],
      checklist: [
        "1. 突破固定模板上限：遇到非标准收益结构、定制现金流瀑布、多因子回测、自定义网格或复杂跨表工程且现有 finance/estimate 子引擎未直接覆盖时，优先调用 run_script 在隔离沙盒中执行确定性脚本，严禁手算或拍脑袋估算。",
        "2. 沙盒标准库与可复现性：脚本内直接使用预置 tables/df/stats/fin/mat 与确定性 rng(seed) 完成计算；通过 emitFact(key, value, unit, note) 将核心指标直接入账 FactLedger v5.0，通过 emitTable(name, rows) 将衍生结果物化为新工作区表 T*，通过 emitChart(spec) 生成图表规格。",
        "3. 统一差异外科修补（apply_patch）：修改大篇幅交付文件（F1..Fn）时优先用 write_file({file:'F1', mode:'apply_patch', patch:'*** Begin Patch\\n@@ ...'}) 精准提交上下文锚定 diff，享受全有或全无原子回滚并节省 60%+ 输出 Token。",
        "4. 虚拟输出句柄分页（$out_N）：当工具返回体超过阈值并被自动归档为 $out_1/$out_2 时，切勿盲猜中间行或重复拉取上游接口，直接调用 excerpt({output:'$out_N', pattern:'关键词', start, end}) 精准检索细节。"
      ],
      antiPatterns: [
        "严禁在未调用 run_script 或 finance 的情况下心算复杂非标准现金流、蒙特卡洛路径或自定义因子回测收益",
        "严禁在脚本中尝试访问网络/文件系统或遗漏固定随机种子（rng(42)），也不得在长文局部改错时整篇覆盖重写"
      ],
      exitGate: "run_script 返回 ok:true、核心数值通过 emitFact 或结构化 result 入账 FactLedger、随机模拟可复现且交付文稿 14 项审计 0 硬伤。",
      recipes: {
        run_script: {
          purpose: "定制现金流与蒙特卡洛收益测算",
          code: "const rand = rng(42); const sims = []; for (let i=0;i<2000;i++){ const z = Math.sqrt(-2*Math.log(Math.max(1e-9,rand())))*Math.cos(2*Math.PI*rand()); sims.push(100*Math.exp(0.05 + 0.2*z)); } const meanPx = stats.mean(sims); const p05 = stats.quantile(sims, 0.05); emitFact('meanPrice', Number(meanPx.toFixed(2)), '元', '2000路径均值'); emitFact('p05Price', Number(p05.toFixed(2)), '元', '5%分位'); return { meanPrice: Number(meanPx.toFixed(2)), p05: Number(p05.toFixed(2)), irr: fin.irr([-100, 35, 45, 55]) };",
          timeoutMs: 4000
        },
        apply_patch: {
          file: "F1",
          mode: "apply_patch",
          patch: "*** Begin Patch\n@@ ## 估值结论\n-目标价：120.0 元\n+目标价：124.5 元\n*** End Patch"
        },
        excerpt_output: {
          output: "$out_1",
          pattern: "revenue",
          maxChars: 3000
        }
      }
    },
    {
      id: "intel-live-filings-consensus",
      name: "实时公告一致预期与曲线",
      shortName: "实时投研情报",
      domain: "equity_research",
      persona: "ib_md",
      source: "Findex v5.0 Live Financial Intelligence (CNINFO/SEC/EastMoney/Nasdaq/ChinaBond/UST/arXiv)",
      summary: "research_fanout两波并行多源检索、巨潮/东财/SEC EDGAR公告原文与条款抽取、A股F10/Nasdaq一致预期与研报、中美实时国债/AAA信用曲线与网页表格自动入表",
      triggers: /research_fanout|多源并发检索|并发检索|巨潮|CNINFO|公告检索|EDGAR\s*EFTS|Item\s*1A|Item\s*7|一致预期|盈利预测|分析师目标价|目标价预期|券商研报|北向资金|沪深港通|7×?24|实时快讯|中债(?:国债)?收益率曲线|美债(?:官方)?收益率曲线|yield_curves|DR007|Shibor|LPR|抓取网页表格/i,
      tools: ["research_fanout", "filings", "consensus", "yield_curves", "web_search", "fetch_url"],
      legacyMethods: ["markets", "committee"],
      mandatoryTools: ["research_fanout"],
      checklist: [
        "1. 并行扇出优先（research_fanout）：面对跨公告、新闻、一致预期、宏观与文献的多维投研课题，首轮直接调用 research_fanout({queries:[...], deepReadTop:2}) 单轮并发完成多源检索、规范 URL/DOI 去重与权威度排序，替代 6–10 轮串行搜索。",
        "2. 交易所官方公告与 SEC 节选（filings）：A 股官方 PDF 公告用巨潮 CNINFO（含官方 static.cninfo.com.cn PDF 链接），港股用东财 H 股公告，美股用 SEC EDGAR（支持 10-K/10-Q/8-K/20-F 与 Item 1A/Item 7 原文抽取）；所有引用链接严格源自工具返回值。",
        "3. 一致预期与资金流（consensus）：A 股直接拉取东财 F10 3 年 ProfitForecast（含近 1 月 EPS 修正幅度、评级分布与券商明细）及个股/行业/宏观研报、北向资金与行业板块估值；美股拉取 Nasdaq 官方目标价、评级与 4 财年 EPS 预期。",
        "4. 实时主权与信用曲线（yield_curves）+ 表格入表（fetch_url）：拉取美债 1M–30Y 官方日频曲线、中债国债/AAA 商行与中票 3M–30Y 曲线及 CFETS DR007/Shibor/LPR，可直接将 instruments 传入 asset_pricing(kind:'yield_curve') 拟合零息曲线与 Z-Spread；用 fetch_url 抓取含 HTML 表格页面时自动物化为 T* 数据表供后续量化计算。"
      ],
      antiPatterns: [
        "严禁手编任何 CNINFO PDF 链接、SEC EDGAR accession URL、券商目标价或中债/美债到期收益率数值",
        "严禁在已有一站式 research_fanout / filings / consensus / yield_curves 工具时进行低效串行泛搜或留下「见联网返回」占位符"
      ],
      exitGate: "多源实时情报已入账 FactLedger v5.0（含官方公告 URL、一致预期与收益率曲线日期口径），Engine 11 链接溯源 0 误报且无占位符。",
      recipes: {
        research_fanout: {
          queries: [
            { channel: "filings", symbol: "600519", query: "年度报告" },
            { channel: "consensus", symbol: "600519" },
            { channel: "news", query: "贵州茅台 业绩" },
            { channel: "yield_curves", market: "both" }
          ],
          deepReadTop: 1
        },
        filings: { symbol: "NVDA", market: "us", category: "annual", count: 5 },
        consensus: { symbol: "600519", scope: "stock", count: 6 },
        yield_curves: { market: "both", includeCredit: true, includeMoneyMarket: true },
        fetch_url: { url: "https://example.org/report.html", registerTables: true, maxChars: 6000 }
      }
    },
    // =======================================================================
    // Pillar 5 (v5.1): Financial Econometrics PhD Courseware Mastery (Chap 1–14)
    // =======================================================================
    {
      id: "econ-ols-iv-panel-mastery",
      name: "OLS、工具变量与面板精要",
      shortName: "OLS/IV/面板精要",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "Financial Econometrics Chap 1–5 (Wooldridge / Gu-Kelly-Xiu 2020 / BHJ 2021 / Petersen 2009 / Zhou 2001)",
      summary: "7大实证陷阱、缩尾(跳过0/1)与Welch t检验、Gu-Kelly-Xiu零基准R²_OOS与VI_j、U型拐点+中心化VIF、White/RESET、多元测量误差、禁忌回归拦截、Bartik/BHJ ssaggregate与面板Hausman→BP-LM/FE≡FD/xtsum选择树",
      triggers: /R\^?2_?OOS|样本外\s*R[²2]|Gu-?Kelly-?Xiu|Variable\s*Importance|\bVI_?j\b|U型|倒U|转折点|拐点|X_?sym|Lind-?Mehlum|中心化\s*VIF|centered\s*VIF|Ramsey\s*RESET|White\s*(?:异方差|检验)|Kitchen-?Sink|Forbidden\s*Regression|禁忌回归|Bartik|Shift-?Share|份额移动|ssaggregate|\bBHJ\b|Hausman\s*(?:检验|vs|与|对比)|Mundlak|\bCRE\b|随机效应|\bRE\b\s*(?:模型|GLS)|Breusch-?Pagan\s*LM|\bBP-?LM\b|一阶差分.*固定效应|FE\s*[≡=]\s*FD|\bxtsum\b|组内方差|组间方差|Zhou\s*\(?\s*2001|面板选择树|Welch\s*t|Jarque-?Bera|测量误差.*衰减|盈余管理|操控性应计|修正\s*Jones|Kothari|Abnormal\s+\w+|前视偏差|Forward-?Looking/i,
      tools: ["estimate(model:re|fd|bartik)", "robustness(hausman|bplm|xtsum|abnormal|ml_indicator|white_reset|ushape|oos_r2)", "describe", "reg_table"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["robustness"],
      checklist: [
        "1. Chap 1–2 基础与7大陷阱：严防数据挖掘、反向因果、遗漏变量、样本选择/幸存者偏误、相关≠因果、非线性阈值与异质性陷阱；缩尾（0.5%/1%/2%/5%）严格跳过 0/1 虚拟变量并披露右偏分布单边压缩偏误；多样本对照调 describe(byGroup) 报告各组均值与 ANOVA F / Kruskal-Wallis 检验并对照 sanityCheck 文献基准排查百倍单位错位与 ST 极端值；CSMAR 宽表先调 inspect(search:'自然语言变量描述') 检索编码并核查 Typrep=='A' 合并报表与 Accper=='12-31'。",
        "2. 指标构建防前视偏差铁律（Abnormal XX / 盈余管理 / 机器学习指标）：① 估计盈余管理(修正 Jones / Kothari DA)或异常投资等 Abnormal 指标时，一律调用 robustness(kind:'abnormal', preset:'modified_jones'|'kothari_jones'|'custom', scheme:'industry_year'|'entity_rolling', saveAs:'...')，严禁用全样本混合回归取残差（泄露 t+1..T 未来信息）；分行业-年要求每组≥10家公司（CSRC制造业取2位、其余取1位），个股向后滚动窗口按频率选窗（日频120-250天、月频36-60月、季频12-20季）；② 机器学习构建指标一律调 robustness(kind:'ml_indicator', windowScheme:'expanding'|'rolling')，仅用 ≤t-1 历史训练集做特征 Z-score 标准化与步进验证调参，彻底杜绝 Forward-Looking Bias (FL)！",
        "3. Chap 3–4 OLS 进阶与工具变量：用 robustness(kind:'oos_r2') 区分 Gu-Kelly-Xiu 零均值基准 R²_OOS,0 与去均值基准及 VI_j；U型必含一次项并用 robustness(kind:'ushape') 验拐点与中心化 VIF；严禁 Forbidden Regression（非线性一阶段拟合值不可直代二阶段 OLS）；过识别报聚类稳健 Hansen J；Bartik IV 调 estimate(model:'bartik') 核验 BHJ ssaggregate 冲击层等价。",
        "4. Chap 5 面板选择树与控制变量选取：按「Hausman / 聚类稳健 Mundlak CRE → BP-LM」决定 FE / RE / Pooled OLS；控制变量选取须有权威文献支撑且严禁引入处理后中介/结果变量作为坏控制(Bad Controls)。"
      ],
      antiPatterns: [
        "严禁执行 Forbidden Regression（将非线性一阶段拟合值直接代入二阶段 OLS）或仅凭多项式高 VIF 删除一次项",
        "严禁在 Hausman p < 0.05（recommendation='FE'）时仍无保留推荐随机效应 RE 模型，或将样本外拐点包装为有效 U 型关系"
      ],
      exitGate: "Hausman→BP-LM 选择树结论与实算 p 值严格一致，R²_OOS 区分零基准与均值基准，Bartik 冲击层等价误差 <1e-10 且严守零禁忌回归。",
      recipes: {
        re: { table: "T1", model: "re", y: "y", x: ["x1", "x2"], entity: "firm_id", time: "year" },
        fd: { table: "T1", model: "fd", y: "y", x: ["x1", "x2"], entity: "firm_id", time: "year" },
        bartik: { table: "T1", model: "bartik", y: "y", x: "x", regionCol: "city", industryCol: "ind", shareCol: "share", shockCol: "shock", weightCol: "weight" },
        hausman: { table: "T1", kind: "hausman", y: "y", x: ["x1", "x2"], entity: "firm_id", time: "year", cluster: "firm_id" },
        bplm: { table: "T1", kind: "bplm", y: "y", x: ["x1", "x2"], entity: "firm_id", time: "year" },
        xtsum: { table: "T1", kind: "xtsum", vars: ["y", "x1", "x2"], entity: "firm_id" },
        ushape: { table: "T1", kind: "ushape", y: "roa", x: "firm_age", controls: ["log_asset", "lev"] },
        oos_r2: { table: "T1", kind: "oos_r2", y: "ret", x: ["x1", "x2", "x3"], trainRatio: 0.7 },
        white_reset: { table: "T1", kind: "white_reset", y: "y", x: ["x1", "x2"] }
      }
    },
    {
      id: "econ-ldv-matching-pca-mle",
      name: "受限因变量、匹配、PCA与MLE检验",
      shortName: "LDV/匹配/PCA/MLE",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "Financial Econometrics Chap 9–11 (Wooldridge Ch.17 / Tobin 1958 / Rosenbaum-Rubin 1983 / Abadie 2010)",
      summary: "LPM三缺陷与Logit/Probit尺度尾差(π/√3)、Tobit角点解vs截尾3种边际效应与McDonald-Moffitt分解、truncreg IMR、mlogit RRR与AME反号陷阱、PSM AUC正性悖论、SCM安慰剂过滤、MLE三检验(W≥LR≥LM)与PCA KMO/Bartlett综合指数",
      triggers: /\bTobit\b|角点解|截断回归|截尾回归|\btruncreg\b|逆米尔斯|Inverse\s*Mills|\bIMR\b|McDonald-?Moffitt|多项\s*Logit|\bmlogit\b|Multinomial\s*Logit|相对风险比|\bRRR\b|\bLPM\b|线性概率模型|estat\s*classification|正性悖论|positivity\s*paradox|共同支撑|common\s*support|马氏距离匹配|Mahalanobis|\bPCA\b|主成分分析|\bKMO\b|Bartlett(?:'s)?\s*(?:球形|Sphericity)|Kaiser|特征值大于\s*1|综合指数|Wald.*LR.*LM|三(?:大|种)?(?:MLE|似然)?检验|mle_triple|重新参数化|reparameterization/i,
      tools: ["estimate(model:tobit|truncreg|mlogit|logit|probit)", "robustness(psm|synth|pca|mle_triple)", "reg_table", "audit_document"],
      legacyMethods: ["identification", "specifications"],
      mandatoryTools: ["estimate"],
      checklist: [
        "1. Chap 9 二值选择、Tobit、截断回归与多项 Logit：明确 LPM 三缺陷（概率越界、固有异方差 p(1−p)、常数边际效应）；Logit/Probit 原始 β 因方差尺度差（π/√3≈1.8138）不可直比，不平衡样本不可仅看总体分类准确率（须查 Sensitivity/Specificity/ROC-AUC）；estimate(model:'tobit') 严格区分角点解与数据截尾，完整汇报三种边际效应——潜变量 β、无条件 Φ(z)β、正值条件 [1−λ(z)(z+λ(z))]β——及 McDonald-Moffitt 集约/广延分解，绝不可将原始 β 直接等同于无条件或正值条件边际效应！estimate(model:'truncreg') 解释为何不可把非线性依赖 (β,σ) 的 IMR 放入 OLS；estimate(model:'mlogit') 报告基准组、RRR=exp(β) 与 AME 并排查 β 与 AME 反号陷阱。",
        "2. Chap 10 PSM 与合成控制法（SCM）：robustness(kind:'psm') 必查倾向得分 psRocAuc、共同支撑区间与匹配前后 SMD，警惕 AUC≈0.99 的正性悖论（共同支撑崩塌导致极端权重与匹配失效），按需使用 estimand:'att'|'ate' 与 method:'mahalanobis'；robustness(kind:'synth') 剔除受同类政策污染的供体、开启 standardizePredictors:true，并对空间安慰剂施加 preRmspeFilter（如 2×/5×）后汇报单侧与双侧 p 值。",
        "3. Chap 11 MLE 三大检验（Wald / LR / LM）：用 robustness(kind:'mle_triple') 对比仅需无约束的 Wald、双向似然差 LR（对非线性重新参数化严格不变）与仅需约束得分的 LM；掌握线性正态下有限样本不等式 W ≥ LR ≥ LM 及非线性约束重参数化导致 Wald 统计量剧烈漂移的经典陷阱。",
        "4. Chap 11 PCA 降维与综合指数：必调 robustness(kind:'pca') 先验 Bartlett 球形检验（p<0.05）与 KMO（≥0.50 门槛，>0.7 较适合，>0.8 适合）；若 kmo < 0.50 或 bartlettP >= 0.05 必须诚实拒用 PCA；对比 Kaiser（特征值>1）与累计方差≥80% 准则，综合指数按已提取方差占比归一化加权（权重和 = 100%）。"
      ],
      antiPatterns: [
        "严禁将 Tobit 潜变量原始系数 β 直接等同于无条件边际效应 ∂E[y|x]/∂x 或正值条件边际效应 ∂E[y|y>0,x]/∂x",
        "严禁在 KMO < 0.50 或 Bartlett p >= 0.05 时宣称非常适合主成分分析，或把 PSM 的 AUC≈0.99 误赞为极佳共同支撑",
        "严守课程大纲边界：聚焦简约式因果推断（OLS/FE/RE/IV/DID/PSM/SCM）与课纲离散/受限因变量模型，不主动引入或强套超纲动态结构估计模型（Structural Estimation）"
      ],
      exitGate: "Tobit 三种边际效应与 McDonald-Moffitt 精确加总，mlogit 标注反号风险，PCA KMO/Bartlett 诚实披露且综合权重和=100%。",
      recipes: {
        tobit: { table: "T1", model: "tobit", y: "div_ratio", x: ["roa", "size", "lev"], lower: 0 },
        truncreg: { table: "T1", model: "truncreg", y: "salary", x: ["roe"], upper: 1600 },
        mlogit: { table: "T1", model: "mlogit", y: "venue", x: ["overseas_rev", "size"], baseCategory: 0 },
        pca: { table: "T1", kind: "pca", vars: ["x1", "x2", "x3", "x4", "x5"] },
        mle_triple: { kind: "mle_triple", logLikUnrestricted: -3335.252, logLikRestricted: -3423.9655, df: 2 },
        psm: { table: "T1", kind: "psm", y: "y", treatment: "treat", controls: ["x1", "x2"], estimand: "att" }
      }
    },
    {
      id: "econ-ts-arma-var-garch-family",
      name: "ARMA、VAR与非对称GARCH/MGARCH",
      shortName: "ARMA/GARCH家族",
      domain: "empirical_academic",
      persona: "academic_referee",
      source: "Financial Econometrics Chap 11–14 (Box-Jenkins / Sims 1980 / Engle 1982,2002 / Nelson 1991 / GJR 1993 / Foucault 2011)",
      summary: "时间序列OLS长方差膨胀(1+ρ_mρ_u)/(1-ρ_mρ_u)、AR复特征根周期2π/|arg(z)|、MA可逆性对偶、先对数后去趋势/差分与过度差分ρ1=-0.5、Box-Jenkins 80/20 OOS、VAR Cholesky排序敏感性、EGARCH(γ<0) vs GJR(γ>0)反号杠杆与DCC-GARCH/Vol三指标",
      triggers: /\bARMA\b|\bARIMA\b|Box-?Jenkins|ACF|PACF|Durbin-?Levinson|过度差分|over-?differenc|可逆性|invertib|特征根.*周期|复根.*周期|Yule-?Walker|伪回归|spurious\s*regression|长方差膨胀|季节虚拟变量|EGARCH|GJR-?GARCH|T-?ARCH|TGARCH|IGARCH|GARCH-?M|MGARCH|DCC-?GARCH|News\s*Impact\s*Curve|新闻冲击曲线|信息冲击曲线|杠杆效应.*(?:符号|GJR|EGARCH)|Kupiec|GARCH-?VaR|Vol1|Vol2|Vol3|Amihud|非流动性|IVOL|特质波动率|Euronext|超额波动率/i,
      tools: ["timeseries(acf_pacf|arima|garch_family|dcc_garch|vol_triplet)", "estimate(model:arima)", "robustness(var|garch)", "audit_document"],
      legacyMethods: ["specifications"],
      mandatoryTools: ["timeseries"],
      checklist: [
        "1. Chap 12 时间序列 OLS 与 AR/MA 基础：OLS 自相关方差膨胀因子为 (1+ρ_m·ρ_u)/(1−ρ_m·ρ_u)（若 ρ_m=0 则误差自相关不膨胀 t 值！），以 Newey-West HAC 或 GLS 修正；季节虚拟变量须省略 1 个基准季；单变量诊断直接调 timeseries(kind:'acf_pacf')（无需 x）；timeseries(kind:'arima') / estimate(model:'arima') 检验 AR 特征根模 <1、共轭复根周期 2π/|arg(z)|（如 GNP AR(3) 10.83 季周期）与 MA 可逆性对偶（θ 与 1/θ 同 ACF，必取 |θ|<1）。",
        "2. Chap 13 ARMA、两步趋势诊断、过度差分与 VAR：ARMA(p,q) 的 Yule-Walker 仅在 k>q 成立（k≤q 破裂）；严格按两步趋势顺序「Step 1 看组均值与组 SD 相关性决定是否先取 log → Step 2 区分确定性趋势（去趋势）与随机游走（差分）」；过度差分导致 ρ_1≈−0.5、方差翻倍与不可逆 MA 单位根；按 Box-Jenkins 结合 AIC/BIC 与 80/20 样本外 RMSE 选阶；VAR 须查伴随矩阵平稳性、HQIC、累计 IRF、Cholesky 排序敏感性（orderingSensitivity）与 Granger 预测先后（≠结构因果）。",
        "3. Chap 14 波动率三指标与非对称 GARCH 家族：用 timeseries(kind:'vol_triplet') 区分 Vol1（原始日收益 SD）、Vol2（超额市场收益 SD）、Vol3（CAPM 残差真实 IVOL）与 Amihud 非流动性（Foucault et al. 2011 Euronext RM 改革）；用 timeseries(kind:'garch_family', variant:'gjr'|'tarch'|'egarch'|'garch_m'|'igarch') 严守反号铁律——GJR-GARCH/T-ARCH 杠杆效应 ⇔ γ > 0（平稳条件 α + 0.5γ + β < 1），而 EGARCH 杠杆效应 ⇔ γ < 0（两者符号严格相反！）——并汇报 News Impact Curve 与解析多步波动率预测。",
        "4. Chap 11/14 多元 DCC-GARCH 与 VaR 回测：多资产动态相关性与组合尾风险必调 timeseries(kind:'dcc_garch')，校验 DCC 平稳条件 a+b<1、危机相关性跃升、动态 GARCH-VaR vs 静态 VaR 突破率与 Kupiec POF 检验；严禁混淆 ADF 原假设方向（H0 为存在单位根，须 p ≤ 0.05 才判定平稳）。"
      ],
      antiPatterns: [
        "严禁混淆 EGARCH (γ < 0 代表杠杆效应) 与 GJR-GARCH/T-ARCH (γ > 0 代表杠杆效应) 的正负号约定，或在 α + 0.5γ + β >= 1 时宣称 GJR 协方差平稳",
        "严禁将 ADF p > 0.05 误判为序列平稳、颠倒「先对数后差分」两步趋势顺序，或忽略过度差分 ρ_1≈−0.5 警示"
      ],
      exitGate: "GJR/EGARCH 杠杆符号与平稳条件零颠倒，过度差分与 AR/VAR 单位根诚实披露，DCC-GARCH 与 Kupiec VaR 回测齐备。",
      recipes: {
        acf_pacf: { table: "T1", kind: "acf_pacf", y: "ret", maxLag: 12 },
        arima: { table: "T1", kind: "arima", y: "y", p: 1, d: 1, q: 1, forecastSteps: 6 },
        garch_family_gjr: { table: "T1", kind: "garch_family", y: "ret", variant: "gjr", horizon: 10 },
        garch_family_egarch: { table: "T1", kind: "garch_family", y: "ret", variant: "egarch", horizon: 10 },
        dcc_garch: { table: "T1", kind: "dcc_garch", vars: ["ret_a", "ret_b"], weights: [0.5, 0.5] },
        vol_triplet: { table: "T1", kind: "vol_triplet", retCol: "ret", mktCol: "mkt_ret", volumeCol: "volume", groupCol: "month" }
      }
    }
  ];

  const SKILLS = Object.freeze(Object.fromEntries(SKILLS_LIST.map(s => [s.id, Object.freeze(s)])));

  // Tier-0 compact catalog (1 compact object per skill)
  const CATALOG = Object.freeze(SKILLS_LIST.map(s => Object.freeze({
    id: s.id,
    name: s.name,
    shortName: s.shortName,
    domain: s.domain,
    persona: s.persona,
    summary: s.summary,
    tools: s.tools
  })));

  // Forgiving alias map for Tier-2 on-demand lookups
  const SKILL_ALIASES = {
    "3statement": "corpfin-3statement",
    "three_statement": "corpfin-3statement",
    "threestatement": "corpfin-3statement",
    "fsm": "corpfin-3statement",
    "dcf": "corpfin-dcf-comps",
    "wacc": "corpfin-dcf-comps",
    "comps": "ib-comps-credit-convertible",
    "multiples": "corpfin-dcf-comps",
    "ma": "corpfin-ma-lbo",
    "lbo": "corpfin-ma-lbo",
    "pewaterfall": "corpfin-ma-lbo",
    "apv": "corpfin-capital-structure",
    "hamada": "corpfin-capital-structure",
    "buyback": "corpfin-capital-structure",
    "capitalstructure": "corpfin-capital-structure",
    "capitalbudgeting": "corpfin-capital-structure",
    "realoptions": "corpfin-capital-structure",
    "forensic": "corpfin-forensic-credit",
    "beneish": "corpfin-forensic-credit",
    "credit": "corpfin-forensic-credit",
    "dupont": "corpfin-forensic-credit",
    "accounting": "corpfin-forensic-credit",
    "tearsheet": "ib-tearsheet-committee",
    "committee": "ib-tearsheet-committee",
    "markets": "ib-tearsheet-committee",
    "did": "econ-causal-did",
    "csdid": "econ-causal-did",
    "sunab": "econ-causal-did",
    "bacon": "econ-causal-did",
    "eventstudy": "econ-causal-did",
    "iv": "econ-iv-endogeneity",
    "2sls": "econ-iv-endogeneity",
    "oster": "econ-iv-endogeneity",
    "psm": "econ-iv-endogeneity",
    "ebalance": "econ-iv-endogeneity",
    "assetpricing": "econ-asset-pricing",
    "asset_pricing": "econ-asset-pricing",
    "famamacbeth": "econ-asset-pricing",
    "grs": "econ-asset-pricing",
    "garch": "econ-asset-pricing",
    "cointegration": "econ-asset-pricing",
    "timeseries": "econ-asset-pricing",
    "china": "econ-china-cf",
    "csmar": "econ-china-cf",
    "tables": "econ-manuscript-tables",
    "reg_table": "econ-manuscript-tables",
    "manuscript": "econ-manuscript-tables",
    "referee": "econ-referee-citation",
    "citation": "econ-referee-citation",
    "papers": "econ-referee-citation",
    "openalex": "econ-referee-citation",
    "rdd": "econ-rdd-synth",
    "synth": "econ-rdd-synth",
    "scm": "econ-rdd-synth",
    "syntheticcontrol": "econ-rdd-synth",
    "logit": "econ-rdd-synth",
    "probit": "econ-rdd-synth",
    "ppml": "econ-rdd-synth",
    "glm": "econ-rdd-synth",
    "mccrary": "econ-rdd-synth",
    "montecarlo": "quant-montecarlo-excel",
    "monte_carlo": "quant-montecarlo-excel",
    "mc": "quant-montecarlo-excel",
    "simulation": "quant-montecarlo-excel",
    "excel": "quant-montecarlo-excel",
    "xlsx": "quant-montecarlo-excel",
    "modelworkbook": "quant-montecarlo-excel",
    "var": "econ-var-quantile-cox",
    "irf": "econ-var-quantile-cox",
    "fevd": "econ-var-quantile-cox",
    "quantile": "econ-var-quantile-cox",
    "qreg": "econ-var-quantile-cox",
    "covar": "econ-var-quantile-cox",
    "cox": "econ-var-quantile-cox",
    "coxph": "econ-var-quantile-cox",
    "survival": "econ-var-quantile-cox",
    "tex": "econ-var-quantile-cox",
    "latex": "econ-var-quantile-cox",
    "overleaf": "econ-var-quantile-cox",
    "footballfield": "ib-football-field-excel",
    "football_field": "ib-football-field-excel",
    "valuationsummary": "ib-football-field-excel",
    "valuation_summary": "ib-football-field-excel",
    "ppa": "ib-football-field-excel",
    "goodwill": "ib-football-field-excel",
    "contribution": "ib-football-field-excel",
    "gmm": "econ-dynamic-gmm-replication",
    "dynamicgmm": "econ-dynamic-gmm-replication",
    "systemgmm": "econ-dynamic-gmm-replication",
    "xtabond2": "econ-dynamic-gmm-replication",
    "replication": "econ-dynamic-gmm-replication",
    "do": "econ-dynamic-gmm-replication",
    "stata": "econ-dynamic-gmm-replication",
    "convertible": "ib-comps-credit-convertible",
    "debtsizing": "ib-comps-credit-convertible",
    "debt_sizing": "ib-comps-credit-convertible",
    "covenant": "ib-comps-credit-convertible",
    "tsm": "ib-comps-credit-convertible",
    "blacklitterman": "ib-comps-credit-convertible",
    "black_litterman": "ib-comps-credit-convertible",
    "portfolio_opt": "ib-comps-credit-convertible",
    "portfolioopt": "ib-comps-credit-convertible",
    "yield_curve": "ib-comps-credit-convertible",
    "ri": "econ-ri-power-attribution",
    "ritest": "econ-ri-power-attribution",
    "randomizationinference": "econ-ri-power-attribution",
    "power": "econ-ri-power-attribution",
    "powermde": "econ-ri-power-attribution",
    "mde": "econ-ri-power-attribution",
    "factor_attribution": "econ-ri-power-attribution",
    "factorattribution": "econ-ri-power-attribution",
    "attribution": "econ-ri-power-attribution",
    "sotp": "ib-sotp-eva-liquidity",
    "holdco": "ib-sotp-eva-liquidity",
    "eva": "ib-sotp-eva-liquidity",
    "roic": "ib-sotp-eva-liquidity",
    "workingcapital": "ib-sotp-eva-liquidity",
    "working_capital": "ib-sotp-eva-liquidity",
    "ccc": "ib-sotp-eva-liquidity",
    "borrowingbase": "ib-sotp-eva-liquidity",
    "abl": "ib-sotp-eva-liquidity",
    "derivatives": "fixed-income-derivatives",
    "fixedincome": "fixed-income-derivatives",
    "bondportfolio": "fixed-income-derivatives",
    "option": "fixed-income-derivatives",
    "snowball": "fixed-income-derivatives",
    "strategy": "fixed-income-derivatives",
    "portfolio": "fixed-income-derivatives",
    "compliance": "wealth-compliance-suitability",
    "suitability": "wealth-compliance-suitability",
    "wealth": "wealth-compliance-suitability",
    "run_script": "codex-script-custom-modeling",
    "runscript": "codex-script-custom-modeling",
    "script": "codex-script-custom-modeling",
    "sandbox": "codex-script-custom-modeling",
    "apply_patch": "codex-script-custom-modeling",
    "applypatch": "codex-script-custom-modeling",
    "research_fanout": "intel-live-filings-consensus",
    "researchfanout": "intel-live-filings-consensus",
    "fanout": "intel-live-filings-consensus",
    "filings": "intel-live-filings-consensus",
    "filings_search": "intel-live-filings-consensus",
    "cninfo": "intel-live-filings-consensus",
    "edgar": "intel-live-filings-consensus",
    "consensus": "intel-live-filings-consensus",
    "earnings_consensus": "intel-live-filings-consensus",
    "profitforecast": "intel-live-filings-consensus",
    "yield_curves": "intel-live-filings-consensus",
    "yieldcurves": "intel-live-filings-consensus",
    "yield_curve_live": "intel-live-filings-consensus",
    "chinabond": "intel-live-filings-consensus",
    "news_wire": "intel-live-filings-consensus",
    "newswire": "intel-live-filings-consensus",
    "re": "econ-ols-iv-panel-mastery",
    "panelre": "econ-ols-iv-panel-mastery",
    "fd": "econ-ols-iv-panel-mastery",
    "panelfd": "econ-ols-iv-panel-mastery",
    "bartik": "econ-ols-iv-panel-mastery",
    "bartikiv": "econ-ols-iv-panel-mastery",
    "ssaggregate": "econ-ols-iv-panel-mastery",
    "hausman": "econ-ols-iv-panel-mastery",
    "bplm": "econ-ols-iv-panel-mastery",
    "xtsum": "econ-ols-iv-panel-mastery",
    "white_reset": "econ-ols-iv-panel-mastery",
    "whitereset": "econ-ols-iv-panel-mastery",
    "ushape": "econ-ols-iv-panel-mastery",
    "oos_r2": "econ-ols-iv-panel-mastery",
    "oosr2": "econ-ols-iv-panel-mastery",
    "tobit": "econ-ldv-matching-pca-mle",
    "truncreg": "econ-ldv-matching-pca-mle",
    "mlogit": "econ-ldv-matching-pca-mle",
    "pca": "econ-ldv-matching-pca-mle",
    "kmo": "econ-ldv-matching-pca-mle",
    "bartlett": "econ-ldv-matching-pca-mle",
    "mle_triple": "econ-ldv-matching-pca-mle",
    "mletriple": "econ-ldv-matching-pca-mle",
    "acf_pacf": "econ-ts-arma-var-garch-family",
    "acfpacf": "econ-ts-arma-var-garch-family",
    "arima": "econ-ts-arma-var-garch-family",
    "arma": "econ-ts-arma-var-garch-family",
    "garch_family": "econ-ts-arma-var-garch-family",
    "garchfamily": "econ-ts-arma-var-garch-family",
    "gjr": "econ-ts-arma-var-garch-family",
    "tarch": "econ-ts-arma-var-garch-family",
    "egarch": "econ-ts-arma-var-garch-family",
    "garch_m": "econ-ts-arma-var-garch-family",
    "igarch": "econ-ts-arma-var-garch-family",
    "dcc_garch": "econ-ts-arma-var-garch-family",
    "dccgarch": "econ-ts-arma-var-garch-family",
    "mgarch": "econ-ts-arma-var-garch-family",
    "vol_triplet": "econ-ts-arma-var-garch-family",
    "voltriplet": "econ-ts-arma-var-garch-family",
    "amihud": "econ-ts-arma-var-garch-family",
    "construct_factors": "econ-asset-pricing"
  };

  const DOMAIN_ALIASES = {
    research: "empirical_academic",
    academic: "empirical_academic",
    econometrics: "empirical_academic",
    corpfin: "corporate_finance",
    ib: "corporate_finance",
    quant: "fixed_income_derivatives",
    derivatives: "fixed_income_derivatives",
    compliance: "wealth_compliance"
  };

  function listCatalog(domain) {
    if (!domain) return CATALOG.slice();
    const low = String(domain).toLowerCase();
    const d = DOMAIN_ALIASES[low] || low;
    return CATALOG.filter(s => s.domain === d);
  }

  function resolveSkillId(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    if (Object.hasOwn(SKILLS, s)) return s;
    const low = s.toLowerCase().replace(/[\s-]+/g, "");
    if (Object.hasOwn(SKILL_ALIASES, low)) return SKILL_ALIASES[low];
    const lowRaw = s.toLowerCase();
    if (Object.hasOwn(SKILL_ALIASES, lowRaw)) return SKILL_ALIASES[lowRaw];
    const partial = SKILLS_LIST.find(x => x.id.includes(lowRaw) || x.name.includes(s));
    return partial ? partial.id : null;
  }

  // Tier-1 / Tier-2 retrieval on demand
  function getSkill(idOrIds, detail = "full") {
    if (Array.isArray(idOrIds)) {
      return idOrIds.map(id => getSkill(id, detail)).filter(Boolean);
    }
    const resolved = resolveSkillId(idOrIds);
    if (!resolved) return null;
    const s = SKILLS[resolved];
    const tier1 = {
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      domain: s.domain,
      persona: s.persona,
      source: s.source,
      summary: s.summary,
      tools: s.tools,
      mandatoryTools: s.mandatoryTools,
      checklist: s.checklist,
      antiPatterns: s.antiPatterns,
      exitGate: s.exitGate
    };
    if (detail === "summary") return tier1;
    return { ...tier1, recipes: s.recipes };
  }

  // Score and route top 1-2 (or up to maxSkills) skills + compact Tier-0 index
  function routeSkills(intentText, opts = {}) {
    const text = String(intentText || "");
    const maxSkills = Math.max(1, Math.min(4, Number(opts.maxSkills) || (opts.hasMultiSectionText ? 3 : 2)));
    const scored = [];

    for (const s of SKILLS_LIST) {
      const rx = new RegExp(s.triggers.source, s.triggers.flags.includes("g") ? s.triggers.flags : s.triggers.flags + "g");
      const hits = [...text.matchAll(rx)];
      if (s.caseTriggers) {
        const crx = new RegExp(s.caseTriggers.source, s.caseTriggers.flags.includes("g") ? s.caseTriggers.flags : s.caseTriggers.flags + "g");
        hits.push(...text.matchAll(crx));
      }
      if (!hits.length) continue;
      const uniqueTerms = new Set(hits.map(m => m[0].toLowerCase()));
      let score = uniqueTerms.size * 3 + Math.min(hits.length, 6);
      // Slight tabular boost for econometric data skills when structured tables are attached
      if (opts.hasTabularData && s.domain === "empirical_academic") score += 2;
      scored.push({ skill: s, score, hits: uniqueTerms.size });
    }

    // If tabular data is attached and empirical terms appear without specific sub-skill, boost econ-china-cf
    if (!scored.length && opts.hasTabularData && /面板|回归|显著|变量|描述统计|清洗|合并/i.test(text)) {
      scored.push({ skill: SKILLS["econ-china-cf"], score: 3, hits: 1 });
    }

    scored.sort((a, b) => b.score - a.score);

    // Diversity-aware selection: on multi-domain mega-docs, prefer covering distinct domains before doubling up
    const selected = [];
    const seenDomains = new Set();
    if (opts.hasMultiSectionText && scored.length > 1) {
      for (const item of scored) {
        if (selected.length >= maxSkills) break;
        if (!seenDomains.has(item.skill.domain)) {
          selected.push(item.skill);
          seenDomains.add(item.skill.domain);
        }
      }
      for (const item of scored) {
        if (selected.length >= maxSkills) break;
        if (!selected.includes(item.skill)) selected.push(item.skill);
      }
    } else {
      for (const item of scored.slice(0, maxSkills)) {
        selected.push(item.skill);
      }
    }

    const allMatchedDomains = [...new Set(scored.map(x => x.skill.domain))];
    const activeDomains = [...new Set(selected.map(s => s.domain))];
    const primaryDomain = activeDomains.length === 0
      ? "general"
      : (activeDomains.length === 1 && allMatchedDomains.length <= 1 ? activeDomains[0] : (allMatchedDomains.length >= 3 ? "multi_domain" : activeDomains[0]));

    // Determine critic persona from active skills / domains
    const distinctPersonas = [...new Set(selected.map(s => s.persona))];
    let persona = "composite";
    if (allMatchedDomains.length >= 3 || distinctPersonas.length >= 2) {
      persona = "composite";
    } else if (distinctPersonas.length === 1) {
      persona = distinctPersonas[0];
    }

    // Compact Tier-0 catalog strings for ultra-lean Turn-0 context
    const catalog = CATALOG.map(c => `${c.id}: ${c.name} [${c.tools.slice(0, 3).join("/")}]`);
    const active = selected.map(s => ({
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      domain: s.domain,
      persona: s.persona,
      tools: s.tools,
      mandatoryTools: s.mandatoryTools,
      checklist: s.checklist,
      antiPatterns: s.antiPatterns,
      exitGate: s.exitGate
    }));

    return {
      catalog,
      active,
      activeIds: active.map(s => s.id),
      domain: primaryDomain,
      activeDomains: activeDomains.length ? activeDomains : (allMatchedDomains.length ? allMatchedDomains : ["general"]),
      persona,
      allMatchedIds: scored.map(x => x.skill.id)
    };
  }

  const ALL_AUDIT_ENGINES = Object.freeze([
    "table_crossfoot",
    "weighted_return_check",
    "draft_bleed",
    "internal_consistency",
    "compliance_redline",
    "fact_ledger_drift",
    "scope_isolation",
    "section_coverage",
    "accounting_identity",
    "corpfin_invariants",
    "evidence_grounding",
    "econometric_rigor",
    "advanced_model_invariants",
    "fixed_income_portfolio_gmm_invariants"
  ]);

  // Declarative Domain Execution Contract (accepts routed result, skill array, or raw intentText)
  function resolveContract(routedOrIntent, intentText = "", ctx = {}) {
    let routed;
    if (typeof routedOrIntent === "string") {
      const opts = (intentText && typeof intentText === "object") ? intentText : ctx;
      routed = routeSkills(routedOrIntent, opts || {});
      intentText = routedOrIntent;
    } else if (Array.isArray(routedOrIntent)) {
      const active = routedOrIntent.map(x => typeof x === "string" ? getSkill(x, "summary") : x).filter(Boolean);
      const activeDomains = [...new Set(active.map(s => s.domain))];
      const distinctPersonas = [...new Set(active.map(s => s.persona))];
      routed = {
        active,
        activeIds: active.map(s => s.id),
        domain: activeDomains.length > 1 ? "multi_domain" : (activeDomains[0] || "general"),
        activeDomains: activeDomains.length ? activeDomains : ["general"],
        persona: distinctPersonas.length === 1 ? distinctPersonas[0] : "composite"
      };
    } else if (routedOrIntent && typeof routedOrIntent === "object" && Array.isArray(routedOrIntent.active)) {
      routed = routedOrIntent;
    } else {
      routed = routeSkills(intentText, ctx || {});
    }

    const active = routed.active || [];
    const activeDomains = routed.activeDomains || ["general"];
    const requiredTools = [...new Set(active.flatMap(s => s.mandatoryTools || []))];
    const antiPatterns = [...new Set(active.flatMap(s => s.antiPatterns || []))].slice(0, 8);

    const hasEcon = activeDomains.includes("empirical_academic") || activeDomains.includes("research") || Boolean(ctx?.factLedger?.hasEmpiricalData?.());
    const hasCorpFin = activeDomains.includes("corporate_finance") || activeDomains.includes("corpfin") || activeDomains.includes("forensic_audit");
    const hasEquity = activeDomains.includes("equity_research");
    const hasCompliance = activeDomains.includes("wealth_compliance");
    const hasDerivs = activeDomains.includes("fixed_income_derivatives");

    // Run all 12 deterministic audit engines so Verification Dossier always receives full 12-engine telemetry
    const auditEngines = ALL_AUDIT_ENGINES.slice();

    const requireCompute = hasCorpFin || hasDerivs || hasCompliance || hasEcon;
    const requireLiveData = hasEquity || /实时|最新股价|最新季报|最新年报|10-K|SEC|统计公报|估值分位|同业对比|公告|巨潮|CNINFO|一致预期|目标价|盈利预测|yield_curves|中债|美债|DR007|Shibor|research_fanout/i.test(String(intentText || ""));

    return {
      primaryDomain: routed.domain || "general",
      activeDomains,
      skillIds: active.map(s => s.id),
      activeSkills: active.map(s => ({ id: s.id, name: s.name, shortName: s.shortName || s.name, domain: s.domain })),
      requiredTools,
      auditEngines,
      criticPersona: routed.persona || "composite",
      requireCompute,
      requireLiveData,
      antiPatterns,
      maxAutoRepairs: 2
    };
  }

  // Helper to fetch a compact Tier-2 parameter recipe when a tool call fails on schema/arguments
  function getRecipeHint(toolName, args = {}) {
    const fmt = String(args?.format || "").toLowerCase();
    const fileKind = toolName === "write_file"
      ? (fmt === "xlsx" ? "xlsx" : (fmt === "tex" ? "tex" : (["do", "r", "py"].includes(fmt) ? "do" : "")))
      : "";
    const kind = String(args?.kind || args?.model || fileKind).trim();
    const lookupKey = kind || String(toolName || "").trim();
    const skillId = resolveSkillId(lookupKey);
    if (!skillId) return null;
    const skill = SKILLS[skillId];
    if (!skill?.recipes) return null;
    const recipe = skill.recipes[kind] || skill.recipes[toolName] || Object.values(skill.recipes)[0];
    if (!recipe) return null;
    return { skillId: skill.id, skillName: skill.name, recipe };
  }

  globalThis.FinSkills = Object.freeze({
    CATALOG,
    SKILLS,
    ALL_AUDIT_ENGINES,
    listCatalog,
    routeSkills,
    route: routeSkills,
    getSkill,
    get: getSkill,
    resolveContract,
    getRecipeHint
  });
})();
