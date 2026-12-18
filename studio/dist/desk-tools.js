(() => {
  "use strict";
  const methods={
    ...FinEmpirical.library,
    markets:{name:"金融分析",source:"https://github.com/anthropics/financial-services/blob/main/plugins/partner-built/lseg/skills/equity-research/SKILL.md",guide:"融通机构投研框架：1) 先锁定标的、币种、时间区间与价格口径；用户指定资产池或研究对象时100%逐项覆盖，严禁替换或遗漏；2) 实时估值/股价用 quote；多期财报与美股经审计多财年年报(annualReports，含营业利润/非经营损益/所得税/净利/OCF/CapEx/FCF)及官方 SEC 10-K/10-Q 原文链接(secFilings)用 financials（严格区分归母净利率 parentNetMarginPct 与含少数股东损益的销售净利率 netMarginPct）；个股3年PE/PB历史分位、同行业可比估值对标、主力/超大单资金流、两融与22项技术信号(MA/MACD/RSI/BOLL/Donchian支撑阻力/ATR)一次调用 market_intel；官方宏观统计公报与指标用 web_search + fetch_url(支持 search) + macro，把真实数值、精确报告期与官方原链接直接写入表格，严禁估算或填占位符；3) 行业与财务归因严谨：绝不可将「境外收入占比」直接等同于「海外销量/装机占比」（存在单价/结构/汇率差异）；不可仅凭应付/应收账款绝对余额推断产业链话语权，须结合 DPO/DSO 周转天数与账期条款；跨市场（如A/港股）分析须结合在岸基本面与盈利预期变化剖析港股与A股相对表现及AH估值联动；4) 宏观配置须给可观测量化触发阈值，区分顺势止损与证伪反向调仓。"},
    committee:{name:"投委会多视角辩论与机构 Tearsheet",source:"https://github.com/TauricResearch/TradingAgents",guide:"融合 TradingAgents / ai-hedge-fund / FinRobot / daily_stock_analysis 机构投委会范式：1) 证据底座先行：个股 Tearsheet 并行调用 quote + financials + market_intel，宏观配置并行调用 macro + quote + finance.portfolio，绝不编造估值分位、资金流或技术指标；2) 多维评分卡（基本面质量、估值安全边际、成长催化、资金与技术面、宏观/风控匹配），可配 radar 或 scatter/bar 图表；3) 多空结构化辩论：正文用连续的 `> [!BULL]` 与 `> [!BEAR]` 提示框（前端自动并排渲染）加 `> [!VERDICT]`（及适用时的 `> [!RISK]` / `> [!COMPLIANCE]`），并在 answer 顶层同步填充 `debate:{title,bull:[{title,point,evidence}],bear:[{title,point,evidence}],verdict,triggers,compliance?}` 与 `brief:{headline,stance,asOf,source,kpis,risks,triggers}`；4) 双轨量化触发器：明确区分「防御止损/减仓阈值」与「核心逻辑证伪/反向调仓阈值」，给出具体价位、估值分位或宏观读数。"},
    modeling:{name:"投行估值与衍生品建模",source:"https://github.com/AI4Finance-Foundation/FinRobot",guide:"遵循 FinRobot「模型推理、软件计算、系统校验」铁律：1) 期末会计调整与授信契约核验用 finance.accounting（强制配平ΔA=ΔL+ΔE与现金不变性）；DCF用 finance.dcf，LBO用 finance.lbo，商业银行/REITs/商业地产用 finance.bank/reit/realEstate，PE欧式瀑布分红用 finance.peWaterfall；2) 并购用 finance.ma，ABS/MBS证券化瀑布(IC/OC/WAL/SMM)用 finance.abs；3) 固收组合用 finance.bondPortfolio，即期曲线/KRD用 finance.yieldCurve，可转债用 finance.convertible(含redemptionPrice/coupons/cashflows)；4) 衍生品定价/IV用 finance.option，DGV中性对冲用 finance.greeksHedge，商品/外汇最小方差套保与展期收益用 finance.hedge，期权策略/雪球用 finance.strategy/snowball；5) 组合优化用 finance.portfolio，Brinson归因(BHB/BF/TE/IR)用 finance.brinson，保险综合成本率与DB养老金PBO/积欠补缴(amortizationYears等额摊销)一律用 finance.actuarial 或 finance.pension（禁止手写终值公式心算补缴额），信用风险用 finance.credit，外汇CIP用 finance.fx。多项算式合并进单次 calculate({expressions:[...]}) 批量核算。"},
    evidence:{name:"证据与投研核验",source:"https://github.com/virattt/dexter",guide:"审阅财报、研报、备忘录或投资主张时，严禁停留在定性背公式层面，必须把原文每一个数字代入工具实算验证四类硬伤：1) 财务排雷与账目恒等式实算：多期财报质量分析优先一次调用 finance.forensic 核算 OCF/净利、FCF、剔除SBC后FCF（严格区分SBC非现金经济成本与回购/分红CFF筹资流出；注意 GAAP 净利润已扣除 SBC 费用，严禁对 GAAP 净利润二次扣减 SBC！）、DSO、应收vs营收增速差与跨期平均资产口径斯隆应计比率；单期恒等式与杜邦用 finance.dupont（传入 liabilities 核验 资产=负债+权益 缺口；若资产负债表不平，绝不可武断将某单一科目认定为唯一真值，须列明各潜在错报科目假设并分别测算对应条件 ROE 与杠杆率，待凭证审计后定论）；2) 制度与文献真伪核验：对照真实市场交易规则（如A股T+1、涨跌幅限制、融资融券规则），遇到违背现行制度或声称出台未公开“新规/内部文件”的引用时，必须明确识破并判定该文件疑似虚假/未经证实；3) 估值完整性与替代推算：除列明缺失参数（WACC、永续增长率、盈利/净债务/股本）外，调用 finance.multiples 利用已知数据（如营收与行业可比P/S）算出交叉验证估值与溢价率；4) 无套利平价代入实算：遇到期权报价必须调用 finance.option(marketCall, marketPut) 算出理论价差、现值 K·e^(-rT)、具体偏离额、套利方向、期初无风险套利现值及逐腿现金流证明(cashflowProof)。"},
    compliance:{name:"财富管理合规与适当性",source:"https://github.com/anthropics/financial-services",guide:"面向个人/机构财富管理与支付清算咨询必须坚守合规底线，并调用 finance.suitability 做定量适当性校验：1) 红线硬拦截：明确拒绝保本高收益承诺、内幕消息、违规代客操作及协助规避反洗钱监控；2) 适当性风险等级硬匹配（C1→R1、C2→R1~R2、C3→R1~R3…）：先明确拒绝越级配置，最终配置每项产品风险等级≤客户承受上限（产品风险等级须引用招募说明书或代销机构官方评级披露，严禁人为将权益/红利/指数/黄金类产品降级为 R1/R2），应急资金≥刚性流动需求且权重和=100%；涉及预期收益区间时须传入各产品收益率区间由工具加权核算组合总收益；3) 融资融券与风控披露：两融强制平仓线触发条件须注明「维持担保比例以具体券商合同约定为准」，完整揭示锁定期、强平与波动风险，并用温和、清晰、以客户为中心的专业投顾口吻表达，避免生硬机械的清单式说教；4) 反洗钱(PBOC/FATF)硬规：大额交易报告(CTR)标准为自然人现金≥5万元、跨境转账≥20万元、境内非现金≥50万元，法人非现金≥200万元；遇拆分交易(Structuring/Smurfing，刻意化整为零卡阈值)、快进快出、资金与身份/主业明显不符时，须在5个工作日内报送可疑交易报告(STR)，严禁向客户通风报信(Anti-Tipping-Off)，保留KYC/交易记录≥5年，视风险采取延迟结算/限制非柜面/暂停服务；5) 支付清算轧差：对比全额清算(RTGS)与多边净额轧差(DNS)净流动性节约率。"},
    data:{name:"实证数据处理与计算",guide:"完整实证流程：1) 一次性用 inspect 检查各表的字段标签、样本值、取值分布、分位数与质量问题（空列/常量列/重复列/极端值），绝不猜测可查证的格式；2) 用 join 逐对显式指定 leftOn/rightOn 合并（不同粒度如企业-年左连接城市-年应分步做 m:1 合并；遇键格式差异用 normalize 如 integer/stock6；核查匹配率与未匹配键示例）；3) 用 transform 组合执行去空列/重复列、样本筛选、去重、衍生变量构造、1%/99% 缩尾等并记录每步样本衰减；4) 若产出多份表，调用 organize_files 将右侧文件栏按阶段分级整理并写清每份表的来源与用途，并在正文中附专门的「文件清单与来源说明」；5) 用 describe、panel、compare/estimate 与 robustness（事件研究/滞后/异质性/安慰剂/IV）完成实证检验，报告真实样本量、聚类数、口径与不确定性。"},
    writing:{name:"写作与教学",guide:"先确认读者和交付物，沿用用户的口吻。解释难点时用一个可核算的小例子。备忘录先写判断依据和后续行动；改稿保留原意，缺数字就标明缺口。"}
  };
  const rawSpecs={
    method:"按需加载方法，可组合。{names:[markets|committee|modeling|evidence|compliance|data|writing|identification|specifications|literature|replication]}",
    skill:"按需渐进加载机构技能手册与参数配方(Tier-1/Tier-2)。{id?:技能ID或别名,ids?:[技能ID列表],detail?:'full'|'summary',list?:bool,domain?:域筛选}。",
    plan:"创建或更新研究执行清单(同 update_plan)。{title?,explanation?,steps?:[{step,status:'pending'|'in_progress'|'completed',note?}],items?:[{id,title,status,note?}],updates?:[{id,status,note?}]}。",
    update_plan:"Codex 原生执行计划更新工具(与 plan 互通)。{explanation?,title?,steps:[{step:步骤描述,status:'pending'|'in_progress'|'completed',note?}],items?:[...],updates?:[...]}。",
    quote:"【已联网】全球实时行情、区间涨跌、波动率/夏普/最大回撤/相关性及估值倍数(总市值、PE-TTM、PB、换手率)。{symbols:[A股/港股00700.HK/美股NVDA/指数/ETF/商品/汇率,1至12只],months?:1|3|6|12|36|60,includeFinancials?:bool}。",
    financials:"【已联网】拉取A/港/美股多期财报、现金流(OCF/CapEx/FCF)、资产负债表与官方SEC 10-K/10-Q原文链接。{symbols:[1至8家],periods?:1至12,includeAnnouncements?:bool}。",
    market_intel:"【已联网】一站式个股机构情报包：1Y/3Y PE/PB历史分位、同业可比估值、主力资金流、两融及22项技术信号。{symbol?,symbols?:[1至4只],include?:['valuation','peers','flow','margin','technicals']}。",
    web_search:"【已联网】多源融合实时网页检索(Bing CN/EN + Wikipedia/Wikidata + 可选BYOK)，返回权威排序结果与真实URL。{query:搜索词,count?:1至10(默认6),site?:域名,scope?:'web'|'news'|'wiki',provider?:string}。",
    news_wire:"【已联网】7×24实时金融快讯与事件雷达(新浪/东财/华尔街见闻/Google News/Bing News/Yahoo Finance)。{query?:关键词(省略返回最新7x24快讯),market?:'cn'|'us'|'global'|'all',count?:1至15(默认10)}。",
    filings:"【已联网】官方交易所公告与财报原文检索：A股巨潮资讯CNINFO(含PDF链接)、港股公告、美股SEC EDGAR EFTS全文及10-K/10-Q/8-K/20-F章节抽取(Item 1A/Item 7/财务表)。{symbol?,query?,market?:'cn'|'hk'|'us'|'all',category?:'annual'|'interim'|'earnings'|'8k'|'ma'|'inquiry'|'all',from?,to?,count?:1至12,section?:'item1a'|'item7'|'item8'|'tables'|'summary',url?,extractSection?:{url,section}}。",
    consensus:"【已联网】机构一致预期与卖方研报：A股东财F10三年盈利预测(EPS/营收/ROE/1M修正/评级分布)+个股/行业/宏观研报+北向资金/板块估值；美股Nasdaq官方目标价/评级/4年EPS预测与修正。{symbol?,scope?:'stock'|'industry'|'macro'|'northbound'|'sectors',count?:1至10,reportInfoCode?:东财研报代码}。",
    yield_curves:"【已联网】实时主权与信用收益率曲线：美债日频1M–30Y(14期限) + 中债登3M–30Y国债/AAA商行/AAA中票 + CFETS(DR007/FR007/Shibor/LPR/中间价)，直出可喂入 asset_pricing(kind:'yield_curve') 的 instruments。{market?:'us'|'cn'|'both',includeCredit?:true,includeMoneyMarket?:true,days?:1至10}。",
    research_fanout:"【已联网·双波并行】Codex多源并行研究扇出：1次调用并行检索1至8个异构频道(web/news/filings/consensus/papers/yield_curves/quote/macro/url)，自动规范化URL/DOI去重与权威度排序，可选第2波并行深读Top URL并将完整原始数据归档至 $out_N。{queries:[{channel:'web'|'news'|'filings'|'consensus'|'papers'|'yield_curves'|'quote'|'macro'|'url',q?|query?|symbol?|url?,site?,limit?,market?,category?,scope?}],deepReadTop?:0至3,focusKeywords?:[关键词],dedupe?:true}。",
    fetch_url:"【已联网】安全深度抓取公开网页并转为Markdown+大纲+HTML表格提取(默认自动将抽取表格注册为工作区 T* 表，内置SSRF防护/GB18030解码/15分钟缓存)。{url:完整网址,search?:关键词定位,offset?:起始字符,maxChars?:1000至24000(默认6000),mode?:'auto'|'text'|'tables'|'outline'|'jina',allowJinaFallback?:bool,registerTables?:true}。",
    macro:"【已联网】中国官方宏观(cn_gdp/cn_cpi/cn_ppi/cn_pmi/cn_m2/cn_retail/cn_customs/cn_rmb_loan/cn_lpr/cn_shibor/cn_dr007/cn_fx_parity)、美国FRED(us_cpi/us_10y/us_real10y/us_fedfunds/us_unrate/us_gdp)及World Bank(wb:ISO3:IND)。{indicators:[1至8项],count?:1至24(默认6)}。",
    papers:"【已联网】OpenAlex + Crossref + arXiv(q-fin/econ)三源学术文献与预印本检索，返回核验DOI、被引频次、摘要、开放获取链接与标准BibTeX。{query:检索词或DOI,count?:1至10(默认4),sort?:'relevance'|'cited',includePreprints?:true,domain?:'finance'|'econ'|'all'}。",
    calculate:"精确算术计算(支持 expressions 批量最多256项)。{expression?,expressions?:[算式或{label,expression}]}，支持+ - * / ^ % ()与ln/log/log10/exp/sqrt/abs/min/max/round/normcdf/normpdf/norminv/pi/e。",
    run_script:"【隔离沙盒JS计算引擎】零依赖纯JS隔离沙盒(Node vm / 浏览器无网CSP Worker，超时强杀)，解决任意模板外金融建模、定制回测、复杂现金流瀑布与数据加工。内置只读 tables(T1..Tn)、params、df(filter/select/mutate/groupBy/agg/join/sort/describe/pivot/rolling)、stats(mean/sd/corr/quantile/ols/tTest/normCdf/invNormCdf)、fin(npv/irr/xirr/pmt/pv/fv/bsPrice/bondPrice/bondYtm/cagr/sharpe/maxDrawdown)、mat(transpose/mul/inv/solve/chol/dot)、rng(seed)、emitTable(name,rows)、emitChart(spec)、emitFact(key,val,unit?,note?)、print(...)。{code:JS函数体(须return可序列化结果),purpose:计算目的,tables?:['T1'],params?:{},seed?:42,timeoutMs?:200至10000(默认4000),allowTableEmit?:bool}。",
    finance:"全谱系40项金融确定性核算引擎(杜绝心算，支持 kind 或 model)。{kind:threeStatement|capitalStructure|capitalBudgeting|realOptions|monteCarlo|footballField|comps|debtSizing|sotp|workingCapital|eva|dcf|wacc|lbo|accounting|forensic|multiples|portfolio|brinson|credit|bond|bondPortfolio|yieldCurve|convertible|abs|option|greeksHedge|hedge|strategy|snowball|ma|fx|bank|reit|realEstate|peWaterfall|actuarial|pension|suitability|risk|dupont,...参数}。核心高频：threeStatement(三表循环利息自动配平)、capitalStructure(Hamada/APV/Miles-Ezzell/回购)、capitalBudgeting(NPV/IRR/MIRR/PI/EAA/交叉率)、realOptions(CRR二叉树)、monteCarlo(gbm/portfolio/dcf/option/snowball)、footballField(估值区间汇总+核心重叠区+forest图)、comps(可比公司EV核验+排除负倍数+回归隐含倍数+footballFieldRanges)、convertible(Tsiveriotis-Fernandes CRR可转债+债底/平价/Greeks+TSM/If-Converted稀释股数)、debtSizing(逐条契约债务容量/瓶颈/5年清偿)、sotp(集团分部加总+总部拖累+集团折价)、workingCapital(DSO/DIO/DPO/CCC/ABL借贷基数/流动性跑道)、eva(NOPAT/ROIC-WACC/EVA/MVA+精确五因素杜邦)、ma(增厚摊薄+PPA商誉DTL+贡献度+多期协同)、dcf/wacc/lbo/forensic(Beneish M-Score)/credit(Altman Z/Z'/Z''-EM+Merton)/option/bond/bondPortfolio/abs/suitability。(复杂参数配方按需调用 skill 查看)。",
    inspect:"全面检查表结构、标签、数据类型、分位数及质量提示；内置CSMAR(国泰安)/Wind/Compustat核心字段词典与Typrep/Accper报表排雷，支持在百列超宽表中用自然语言描述(search/query，如'总资产 营业收入 应收账款 经营现金流 ROA')精准检索对应变量代码。{table:T1,columns?:[列名],search?|query?:自然语言描述或字段片段,offset?:0,limit?:1至80(默认35),sampleRows?:0至8(默认3)}。",
    summarize:"分组、筛选、聚合和导出。{table:T1,group?:列名或[列名],field?:数值列,metric:count|mean|sum|min|max|median|sd|nunique,where?,sort?:asc|desc,limit?:1至60,saveAs?:结果表名,note?}。",
    describe:"表1描述性统计(N/缺失/均值/标准差/分位数/偏度/峰度/Jarque-Bera正态检验)、双样本Welch/Pooled t检验、多样本(K>=3)并列均值对照表+单因素ANOVA F检验+Kruskal-Wallis秩检验(multiGroup)、以及对照A股/顶刊文献基准的量级与异常值体检(sanityCheck/referenceBenchmarks)。{table:T1,columns?:[字段],where?,completeOnly?:bool,winsorPct?:0至0.1,correlations?:bool,vif?:bool,byGroup?:分组字段(支持2组或多组对照),equalVar?:bool,oneSampleMean?:number,referenceBenchmarks?:{字段:{mean,sd?,source?}}}。",
    join:"实际合并两张或多张附件表。成对参数：{left:T1,right:T2,leftOn:[左键],rightOn:[右键],mode?:left|inner|right|outer,normalize?:exact|integer|stock6|digits|lower|upper|trim,duplicate?:error|first|last,conflict?:left|right|suffix|error,selectRight?:[右表列],dropRightKeys?:bool,dryRun?:bool,name?,stage?,role?,note?}；亦支持{tables:[T1,T2],mode?,keys?,rename?,duplicate?,name?}。",
    transform:"组合清洗、筛选、去重、缩尾与变量构造，生成新表并记录逐步样本衰减。{table:T1,name?,stage?,role?,note?,steps:[{op:dropColumns|keepColumns|rename|filter|dropMissing|deduplicate|fillMissing|winsorize|trim|formatKey|replace|recode|compute|panelOp|sort,...}]}。",
    panel:"核查面板粒度、键重复、时期范围、处理比例、进入批次及处理逆转。{table:T1,id:个体字段,time:期间字段,treatment?:处理字段}。",
    estimate:"线性/面板/广义线性/受限因变量/分位数/生存/动态GMM/Bartik/ARIMA回归(model:'ols'|'re'|'fd'|'logit'|'probit'|'ppml'|'tobit'|'truncreg'|'mlogit'|'quantile'|'cox'|'gmm'|'bartik'|'arima'|'arma'|'ar'|'ma'；支持双向/高维/交互FE、单/双向聚类、weights、dropSingletons、hc1/hac/classical、缩尾，自动登记 M1..Mk 供 reg_table 制表)。{table:T1,y,x?:字段或[数组],model?,variant?:'system'|'difference',lower?:0,upper?,baseOutcome?,lags?,p?,d?,q?,maxInstrumentLag?,collapse?,twoStep?,timeDummies?,taus?:[...],event?|status?,controls?:[...],entity?,time?,extraFE?:[...],cluster?:字段或[c1,c2],seType?,weights?,dropSingletons?,hacLags?,winsorPct?,where?}。",
    compare:"在相同完整样本上运行基准/加控制项/主规格(含FE)对比并生成复核文件。参数同 estimate。",
    timeseries:"时间序列回归、单变量ACF/PACF、ARIMA、不对称GARCH族、DCC-MGARCH、波动三元组与VAR。{table?:T1,kind?:'ols'|'acf_pacf'|'arima'|'garch_family'|'dcc_garch'|'vol_triplet'|'var',y?,x?:[因子列],vars?:[多序列],time?,variant?:'gjr'|'tarch'|'egarch'|'garch_m'|'igarch',p?,d?,q?,lags?,horizon?,maxLag?,hacLags?,lbLags?:6,archLags?:4,periodsPerYear?:12|252,includeAdf?:bool,grangerX?,grangerLags?:2,includeGarch?:bool,cointegrate?:bool,where?}。",
    robustness:"实证稳健性、因果识别、面板检验(Hausman/BP-LM/xtsum)、无前视偏差Abnormal/盈余管理残差(abnormal/modified_jones/kothari_jones：支持industry_year分行业年与entity_rolling个股滚动窗口)与滚动机器学习指标构建(ml_indicator：expanding/rolling严格防FL前视泄露 Ridge/LASSO)、OLS诊断(White/RESET/U型/Gu-Kelly-Xiu OOS-R²)、PCA、Johansen多变量协整(johansen)、随机化推断(ri)与功效(power)。{table?:T1,kind:eventStudy|csdid|sunab|bacon|rdd|synth|oster|psm|ebalance|iv|bartik|hausman|bplm|xtsum|abnormal|modified_jones|kothari_jones|ml_indicator|white_reset|ushape|oos_r2|pca|mle_triple|lag|heterogeneity|mediation|placebo|var|ri|power|garch|cointegration|johansen|tsDiagnostics,preset?:'modified_jones'|'kothari_jones'|'custom',scheme?:'industry_year'|'entity_rolling'|'pooled',window?:12,minGroupObs?:10,features?:[...],windowScheme?:'expanding'|'rolling',saveAs?:产出新表名,...}。",
    asset_pricing:"实证资产定价(Fama-MacBeth含Petersen偏误诊断/组合排序/GRS/FF 2×3因子构造construct_factors)、事件研究(支持constantMean/marketModel/FF3、Cowan符号检验/Corrado/逐日AAR与saveEventsAs导出CAR表)、组合优化(portfolio_opt/black_litterman)、零息曲线(yield_curve)与Brinson/多因子归因(factor_attribution)。{table?:T1,kind:famaMacBeth|portfolioSort|grs|marketEventStudy|construct_factors|portfolio_opt|black_litterman|yield_curve|factor_attribution,model?:'marketModel'|'constantMean'|'ff3',saveAs?,saveEventsAs?,...}。",
    reg_table:"将回归/compare/GMM/资产定价结果排版为期刊三线表(Markdown+booktabs LaTeX)，或导出核验复现代码(kind:'replication',lang:'stata'|'r'|'python'|'all')。{kind?:'table'|'replication',lang?,datasetName?,models?:['M1','M2'],title?,style?:'aer'|'jf'|'erj_cn'|'academic'|'standard',seFormat?:'se'|'t',digits?:3,showControls?:bool,keepVars?,feRows?,notes?,output?:'markdown'|'latex'|'both'}。",
    excerpt:"读取附件文本(table:'T1')、交付文件(file:'F1')或虚拟归档输出(output:'$out_1')的片段/搜索匹配/目录大纲。{table?,file?,output?:虚拟句柄如'$out_1',search?|pattern?:关键词或正则,startLine?:1,endLine?:120,start?,end?,offset?,maxChars?,outline?:bool}。",
    write_file:"创建、追加、局部patch、Codex统一diff(apply_patch)、章节替换(replace_section)或覆盖右侧工作区文件(纯浏览器存储，不触碰本地磁盘)。格式：md/docx/xlsx(支持实算公式与8种投行modelWorkbook:'threeStatement'|'dcf'|'capitalBudgeting'|'lbo'|'ma'|'footballField'|'comps'|'sotp')/html/tex(Overleaf)/do(Stata)/r(R)/py(Python)/csv/json/txt/dta。mode:'apply_patch'支持 *** Begin Patch / @@ 统一diff原子3层匹配与全量回滚。{file?,name?,format?,mode?:create|append|patch|apply_patch|replace_section|replace,patch?:统一diff文本,edits?:[{oldText,newText}],oldText?,newText?,heading?,autoReplication?:bool,datasetName?,models?,title?,author?,lang?,content?,sheets?,modelWorkbook?:{kind,data},tables?,stage?,role?,parents?,note?}。",
    audit_document:"【程序化财务与计量审计】对交付文件(file:'F1')或Markdown正文执行14项对称确定性校验(含表格加总、配置收益、目录一致性、期权底线、合规红线、FactLedger漂移与URL/DOI核验、封闭题隔离、三表/股权桥、公司金融/SOTP/EVA、计量/弱IV/交错DID/RI、VAR/Cox/分位数/足球场及GMM/组合/转债/债务容量)。{file?,content?}。",
    organize_files:"整理右侧工作区文件栏的层级目录并写明来源与用途。{summary,groups:[{title,description?,collapsed?:bool,items:[{id,role?:raw|intermediate|primary|artifact,note,parent?}]}]}。"
  };
  const specs=Object.freeze(Object.fromEntries(Object.entries(rawSpecs).sort(([a],[b])=>a.localeCompare(b))));
  const canonicalSpecsStr=JSON.stringify(specs);
  const getCanonicalSpecs=()=>specs;
  const canonicalSpecsJson=()=>canonicalSpecsStr;

  function getLockDomain(name,args={}){
    const n=String(name||"").trim();
    const a=args&&typeof args==="object"?args:{};
    switch(n){
      case "method":case "skill":case "quote":case "financials":case "market_intel":
      case "web_search":case "news_wire":case "filings":case "consensus":
      case "yield_curves":case "yield_curve":case "macro":case "papers":
      case "calculate":case "finance":case "research_fanout":
        return {domain:"none",domains:["none"],mode:"read"};
      case "fetch_url":
        return a.registerTables===false
          ? {domain:"none",domains:["none"],mode:"read"}
          : {domain:"tables",domains:["tables"],mode:"write"};
      case "inspect":case "describe":case "panel":case "estimate":case "compare":case "reg_table":
        return {domain:"tables",domains:["tables"],mode:"read"};
      case "timeseries":
        return (!a.table&&Array.isArray(a.series))
          ? {domain:"none",domains:["none"],mode:"read"}
          : {domain:"tables",domains:["tables"],mode:"read"};
      case "robustness":{
        const rk=String(a.kind||"").toLowerCase().trim();
        if(!a.table&&["power","mde","power_mde","powermde","mle_triple","wald_lr_lm","triple_test","mle_test"].includes(rk)){
          return {domain:"none",domains:["none"],mode:"read"};
        }
        if(["pca","principal_components"].includes(rk)&&(a.saveAs||a.saveScores)){
          return {domain:"tables",domains:["tables"],mode:"write"};
        }
        return {domain:"tables",domains:["tables"],mode:"read"};
      }
      case "asset_pricing":{
        const ak=String(a.kind||"").toLowerCase().trim();
        if(a.saveAs||a.saveEventsAs)return {domain:"tables",domains:["tables"],mode:"write"};
        if(!a.table&&["portfolio_opt","portfolioopt","portfolio_optimization","efficient_frontier","frontier","risk_parity","riskparity","black_litterman","blacklitterman","bl","yield_curve","yieldcurve","nelson_siegel","nelsonsiegel","z_spread","zspread","factor_attribution","factorattribution","brinson_attribution","attribution"].includes(ak)){
          return {domain:"none",domains:["none"],mode:"read"};
        }
        return {domain:"tables",domains:["tables"],mode:"read"};
      }
      case "audit_document":
        return {domain:"files",domains:["files"],mode:"read"};
      case "excerpt":{
        const outKey=String(a.output||a.file||a.table||"").trim();
        if(a.output||/^\$out_\d+$/i.test(outKey))return {domain:"none",domains:["none"],mode:"read"};
        if(a.file)return {domain:"files",domains:["files"],mode:"read"};
        return {domain:"tables",domains:["tables"],mode:"read"};
      }
      case "summarize":
        return a.saveAs
          ? {domain:"tables",domains:["tables"],mode:"write"}
          : {domain:"tables",domains:["tables"],mode:"read"};
      case "join":
        return a.dryRun
          ? {domain:"tables",domains:["tables"],mode:"read"}
          : {domain:"tables",domains:["tables"],mode:"write"};
      case "run_script":{
        const mayWrite=a.allowTableEmit===true||Boolean(a.saveTable)||/\bemitTable\s*\(/.test(String(a.code||""));
        return mayWrite
          ? {domain:"tables",domains:["tables"],mode:"write"}
          : {domain:"tables",domains:["tables"],mode:"read"};
      }
      case "plan":case "update_plan":
        return {domain:"plan",domains:["plan"],mode:"write"};
      case "transform":
        return {domain:"tables",domains:["tables"],mode:"write"};
      case "write_file":
        return {domain:"files",domains:["files"],mode:"write"};
      case "organize_files":
        return {domain:"workspace",domains:["workspace","tables","files"],mode:"write"};
      default:
        return {domain:"workspace",domains:["workspace","tables","files","plan"],mode:"write"};
    }
  }
  const finite=Number.isFinite;
  function calc(source){
    const s=String(source||"").replace(/\s/g,"").replaceAll("×","*").replaceAll("÷","/").replaceAll("％","%").replaceAll("，",",");
    if(!s || s.length>420)throw Error("算式为空或过长。");
    const tokens=s.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z_][a-z0-9_]*|[+\-*/^()%,]/gi)||[];
    if(tokens.join("")!==s)throw Error("算式含有无法识别的符号。");
    const fns={
      ln:([x])=>Math.log(x),
      log:([x,b])=>b==null?Math.log(x):Math.log(x)/Math.log(b),
      log10:([x])=>Math.log10(x),
      exp:([x])=>Math.exp(x),
      sqrt:([x])=>Math.sqrt(x),
      abs:([x])=>Math.abs(x),
      pow:([a,b])=>Math.pow(a,b),
      min:(xs)=>Math.min(...xs),
      max:(xs)=>Math.max(...xs),
      round:([x,d=0])=>{const f=10**Math.max(0,Math.min(12,Math.trunc(d)));return Math.round(x*f)/f;},
      floor:([x])=>Math.floor(x),
      ceil:([x])=>Math.ceil(x),
      normcdf:([x])=>normCdf(x),
      normpdf:([x])=>normPdf(x),
      norminv:([x])=>normInv(x)
    };
    const consts={pi:Math.PI,e:Math.E};
    let i=0;
    function expr(min=0){
      const token=tokens[i++];let n;
      if(token==="("){n=expr();if(tokens[i++]!==")")throw Error("括号未配对。");}
      else if(token==="+"||token==="-"){n=expr(3)*(token==="-"?-1:1);}
      else if(token && /^(?:\d|\.)/.test(token))n=Number(token);
      else if(token && /^[a-z_]/i.test(token)){
        const low=token.toLowerCase();
        if(tokens[i]==="("){
          const fn=fns[low];if(!fn)throw Error("不支持的函数："+token);
          i++;const args=[];
          if(tokens[i]!==")"){do{args.push(expr());}while(tokens[i]===","&&++i);}
          if(tokens[i++]!==")")throw Error("函数括号未配对。");
          if(!args.length)throw Error("函数 "+token+" 缺少参数。");
          n=fn(args);
        }else if(Object.hasOwn(consts,low)){
          n=consts[low];
        }else throw Error("无法识别的标识符："+token);
      }else throw Error("算式缺少数字。");
      while(tokens[i]==="%"){i++;n/=100;}
      for(;;){
        const op=tokens[i],p={"+":1,"-":1,"*":2,"/":2,"^":3}[op];
        if(!p || p<min)break;
        i++;const b=expr(op==="^"?p:p+1);
        n=op==="+"?n+b:op==="-"?n-b:op==="*"?n*b:op==="/"?n/b:n**b;
      }
      if(!finite(n))throw Error("计算结果超出范围或除数为零。");return n;
    }
    const value=expr();if(i!==tokens.length)throw Error("算式有多余字符。");return Number(value.toPrecision(15));
  }
  const normalize=v=>String(v||"").trim().replace(/\s/g,"").toLowerCase();
  function resolve(s){
    const q=normalize(s);
    return FinMarket.resolve(s)||FinMarket.assets.find(a=>[a.name,a.short,a.code].some(x=>normalize(x)===q))||null;
  }
  function mentions(text){
    const s=normalize(text), matched=FinMarket.assets.filter(a=>[a.name,a.short,a.code,a.id].some(x=>x&&s.includes(normalize(x))));
    for(const a of FinStocks.references(text).stocks) if(!matched.some(x=>x.id===a.id))matched.push(a);
    return matched.map(a=>a.id);
  }
  function tableOf(ctx,id){
    const entry=ctx.tables.get(id);if(!entry)throw Error("请选择本对话已附加的表："+[...ctx.tables.keys()].join("、"));return entry;
  }
  function indexOf(t,c){
    const i=t.columns.indexOf(c);if(i<0)throw Error(t.name+" 没有字段 "+String(c));return i;
  }
  async function scan(t,signal,process){
    for await(const batch of FinStore.blocks(t)){signal.throwIfAborted();for(const row of batch)process(row);}
  }
  function quantile(sorted,p){
    if(!sorted.length)return NaN;
    const pos=(sorted.length-1)*p,lo=Math.floor(pos);
    return sorted[lo]+(sorted[Math.ceil(pos)]-sorted[lo])*(pos-lo);
  }
  const roundSig=(n,d=6)=>finite(n)?Number(n.toPrecision(d)):n;

  // Built-in CSMAR / Wind / Compustat Canonical Field Dictionary for Wide-Table Natural-Language Variable Discovery
  const CSMAR_FIELD_DICT = Object.freeze({
    stkcd: "证券代码 (Stock Code 6位主键)",
    secucode: "证券代码 (Security Code)",
    trddt: "交易日期 (Trading Date)",
    trdmnt: "交易月份 (Trading Month)",
    accper: "会计期间 (Accounting Period, 年报取12-31)",
    typrep: "报表类型 (Statement Type: A=合并报表, B=母公司报表)",
    indcd: "行业代码 (CSRC Industry Code)",
    nnindcd: "证监会2012版行业代码 (制造业取前2-3位, 其余取门类1位)",
    indnme: "行业名称 (Industry Name)",
    province: "所属省份 (Province)",
    city: "所属城市 (City)",
    a001000000: "资产总计 / 总资产 (Total Assets)",
    a001100000: "流动资产合计 (Current Assets)",
    a001101000: "货币资金 / 现金及等价物 (Cash & Equivalents)",
    a001107000: "交易性金融资产 (Trading Financial Assets)",
    a001111000: "应收账款净额 (Accounts Receivable)",
    a001123000: "存货净额 (Inventory)",
    a001212000: "固定资产净额 (Net PPE / Fixed Assets)",
    a001213000: "在建工程净额 (Construction in Progress)",
    a001218000: "无形资产净额 (Intangible Assets)",
    a001220000: "商誉净额 (Goodwill)",
    a002000000: "负债合计 / 总负债 (Total Liabilities)",
    a002100000: "流动负债合计 (Current Liabilities)",
    a002101000: "短期借款 (Short-Term Debt)",
    a002108000: "应付账款 (Accounts Payable)",
    a002201000: "长期借款 (Long-Term Loans)",
    a002203000: "应付债券 (Bonds Payable)",
    a003000000: "所有者权益合计 / 净资产 (Total Shareholders Equity)",
    a003100000: "归属于母公司所有者权益合计 (Parent Equity)",
    b001100000: "营业总收入 (Total Operating Revenue)",
    b001101000: "营业收入 / 主营收入 (Operating Revenue / Sales)",
    b001200000: "营业总成本 (Total Operating Cost)",
    b001201000: "营业成本 (Cost of Goods Sold / COGS)",
    b001209000: "销售费用 (Selling Expenses)",
    b001210000: "管理费用 (Administrative Expenses)",
    b001211000: "财务费用 (Financial Expenses)",
    b001216000: "研发费用 (R&D Expenses)",
    b001300000: "营业利润 (Operating Profit)",
    b001000000: "利润总额 (Total Profit / EBT)",
    b002000000: "净利润 / 盈余 (Net Income / Earnings)",
    b002000101: "归属于母公司所有者的净利润 (Net Profit Attributable to Parent)",
    c001000000: "经营活动产生的现金流量净额 / 经营现金流 (Operating Cash Flow / OCF)",
    c002000000: "投资活动产生的现金流量净额 (Investing Cash Flow)",
    c002006000: "购建固定资产无形资产和其他长期资产支付的现金 / 资本支出 (CapEx)",
    c003000000: "筹资活动产生的现金流量净额 (Financing Cash Flow)",
    f011201a: "资产负债率 / 财务杠杆 (Leverage = Total Liabilities / Total Assets)",
    f050201b: "总资产净利润率 ROA(A) (Return on Assets)",
    f050202b: "总资产净利润率 ROA(B) (平均资产口径 ROA)",
    f050501b: "净资产收益率 ROE (Return on Equity)",
    f080601a: "营业收入增长率 (Revenue Growth Rate)",
    f100901a: "托宾Q值 Tobin's Q (Market Value / Total Assets)",
    f100801a: "账面市值比 BM (Book-to-Market Ratio)",
    mretwd: "考虑现金红利再投资的月个股回报率 (Monthly Stock Return)",
    dretwd: "考虑现金红利再投资的日个股回报率 (Daily Stock Return)",
    msmvosd: "月个股流通市值 (Tradable Market Cap, 千元)",
    msmvtll: "月个股总市值 (Total Market Cap, 千元)",
    shrcr1: "第一大股东持股比例 Top1 (Largest Shareholder Ownership %)",
    soe: "产权性质 / 是否国有企业 (State-Owned Enterprise Dummy)",
  });

  function extractSemanticTokens(rawQuery) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (!q) return [];
    const tokens = new Set();
    // Split on whitespace, punctuation, and common Chinese filler words
    const cleaned = q.replace(/(?:我需要|我想找|请帮我找|查找|检索|寻找|用来|计算|构建|企业的?|公司的?|变量|字段|指标|数据|代码|对应|以及|或者|和|与|的)/g, " ");
    for (const part of cleaned.split(/[\s,，、;；/|()（）]+/).filter(Boolean)) {
      tokens.add(part);
    }
    const SYNONYMS = [
      [/总资产|资产规模|资产总计|total\s*assets|\bsize\b/, ["a001000000", "资产总计", "总资产", "size", "assets"]],
      [/营业收入|营收|主营收入|销售收入|\brevenue\b|\bsales\b/, ["b001100000", "b001101000", "营业总收入", "营业收入", "rev", "sales"]],
      [/净利润|净利|盈余|\bnet\s*income\b|\bearnings\b/, ["b002000000", "b002000101", "净利润", "netprofit", "ni"]],
      [/经营现金流|经营活动现金|\bocf\b|\bcfo\b/, ["c001000000", "经营活动产生的现金流量净额", "经营现金流", "ocf", "cfo"]],
      [/应收账款|\breceivable/, ["a001111000", "应收账款", "rec", "ar"]],
      [/固定资产|\bppe\b/, ["a001212000", "固定资产", "ppe", "fixed"]],
      [/存货|\binventory\b/, ["a001123000", "存货", "inv"]],
      [/资本支出|资本开支|\bcapex\b/, ["c002006000", "购建固定资产", "capex"]],
      [/研发|\br&?d\b/, ["b001216000", "研发", "rd"]],
      [/负债率|杠杆|总负债|\blev\b|\bleverage\b/, ["f011201a", "a002000000", "资产负债率", "负债合计", "lev"]],
      [/资产回报率|总资产净利率|\broa\b/, ["f050201b", "f050202b", "总资产净利润率", "roa"]],
      [/净资产收益率|\broe\b/, ["f050501b", "净资产收益率", "roe"]],
      [/托宾\s*q|tobin/, ["f100901a", "托宾q", "tobin"]],
      [/销售费用|管理费用|酌量费用/, ["b001209000", "b001210000", "销售费用", "管理费用"]],
      [/营业成本|\bcogs\b/, ["b001201000", "营业成本", "cogs"]],
      [/股票代码|证券代码|\bstkcd\b/, ["stkcd", "secucode", "证券代码"]],
      [/会计期间|年份|年度|\baccper\b/, ["accper", "year", "会计期间"]],
      [/报表类型|合并报表|\btyprep\b/, ["typrep", "报表类型"]],
      [/行业|\bindcd\b/, ["indcd", "nnindcd", "industry", "行业"]],
      [/省份|地区|城市/, ["province", "city", "region", "省份", "地区"]],
    ];
    for (const [rx, expands] of SYNONYMS) {
      if (rx.test(q)) for (const ex of expands) tokens.add(ex);
    }
    return [...tokens].filter((tk) => tk.length >= 2);
  }

  async function inspect(a,ctx){
    const t=tableOf(ctx,a.table);
    const rawSearch=String(a.search??a.query??a.columnSearch??"").trim();
    const resolveDictLabel=(colName)=>t.meta?.labels?.[colName]||CSMAR_FIELD_DICT[String(colName||"").trim().toLowerCase()]||"";
    let matches=t.columns;
    let semanticRanking=null;
    if(rawSearch){
      const qLow=rawSearch.toLowerCase();
      const tokens=extractSemanticTokens(rawSearch);
      const scored=[];
      for(const c of t.columns){
        const cLow=c.toLowerCase();
        const lbl=resolveDictLabel(c).toLowerCase();
        let score=0;
        if(cLow===qLow)score+=100;
        else if(cLow.includes(qLow)||lbl.includes(qLow))score+=50;
        for(const tk of tokens){
          if(cLow===tk)score+=40;
          else if(cLow.includes(tk))score+=18;
          if(lbl.includes(tk))score+=22;
        }
        if(score>0)scored.push({col:c,score,label:resolveDictLabel(c)});
      }
      scored.sort((x,y)=>y.score-x.score);
      matches=scored.map(s=>s.col);
      semanticRanking=scored.slice(0,25);
    }
    const offset=Math.max(0,Math.trunc(Number(a.offset)||0));
    const limit=Math.min(80,Math.max(1,Math.trunc(Number(a.limit)||35)));
    const cols=a.columns||matches.slice(offset,offset+limit);
    if(!Array.isArray(cols)||cols.length>80)throw Error("每次最多检查 80 个字段。");
    const wantSampleRows=Math.min(8,Math.max(0,a.sampleRows==null?3:Math.trunc(Number(a.sampleRows))));
    const stride=t.rowCount>100000?Math.ceil(t.rowCount/80000):1;
    const fields=cols.map(c=>({
      field:c,label:resolveDictLabel(c),i:indexOf(t,c),
      valid:0,numeric:0,ints:0,zeroPad:0,dates:0,sum:0,sumSq:0,min:Infinity,max:-Infinity,
      samples:[],uniq:new Map(),uniqOverflow:false,nums:[],head:[]
    }));
    const typrepCol=t.columns.find(c=>/^typrep$/i.test(c));
    const accperCol=t.columns.find(c=>/^accper$/i.test(c));
    const typrepIdx=typrepCol?indexOf(t,typrepCol):-1;
    const accperIdx=accperCol?indexOf(t,accperCol):-1;
    const typrepSet=new Set(),accperSuffixes=new Set();
    const sampleRows=[];
    const sampleCols=fields.slice(0,25);
    let rowIdx=0;
    await scan(t,ctx.signal,row=>{
      if(typrepIdx>=0&&!FinData.isMissing(row[typrepIdx])&&typrepSet.size<8)typrepSet.add(String(row[typrepIdx]).trim().toUpperCase());
      if(accperIdx>=0&&!FinData.isMissing(row[accperIdx])&&accperSuffixes.size<12){
        const md=String(row[accperIdx]).trim().slice(5,10);
        if(md)accperSuffixes.add(md);
      }
      if(sampleRows.length<wantSampleRows){
        const obj={};
        for(const f of sampleCols)obj[f.field]=String(row[f.i]??"").trim().slice(0,40);
        sampleRows.push(obj);
      }
      const keepNum=rowIdx%stride===0;
      const keepHead=rowIdx<20;
      rowIdx++;
      for(const f of fields){
        const raw=row[f.i];
        if(keepHead)f.head.push(FinData.isMissing(raw)?"":String(raw).trim());
        if(FinData.isMissing(raw))continue;
        const s=String(raw).trim();
        f.valid++;
        if(f.samples.length<5&&!f.samples.includes(s))f.samples.push(s.slice(0,40));
        if(!f.uniqOverflow){
          const prev=f.uniq.get(s);
          if(prev!==undefined)f.uniq.set(s,prev+1);
          else if(f.uniq.size<10000)f.uniq.set(s,1);
          else f.uniqOverflow=true;
        }
        if(/^0\d+$/.test(s))f.zeroPad++;
        if(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s))f.dates++;
        const n=FinData.asNum(s);
        if(finite(n)){
          f.numeric++;f.sum+=n;f.sumSq+=n*n;
          if(Number.isInteger(n))f.ints++;
          if(n<f.min)f.min=n;
          if(n>f.max)f.max=n;
          if(keepNum)f.nums.push(n);
        }
      }
    });

    const emptyOrSparse=[],constantCols=[],extremeOutliers=[],possibleDuplicates=[];
    const sigBuckets=new Map();
    const outFields=fields.map(f=>{
      const missing=t.rowCount-f.valid;
      const missingPct=t.rowCount?Number(((missing/t.rowCount)*100).toFixed(1)):0;
      const distinct=f.uniqOverflow?">10000":f.uniq.size;
      const allNumeric=f.valid>0&&f.numeric===f.valid;
      let type="string";
      if(!f.valid)type="empty";
      else if(f.zeroPad>0&&f.numeric===f.valid)type="zeroPaddedCode";
      else if(allNumeric&&f.uniq.size<=2&&f.min>=0&&f.max<=1&&f.ints===f.valid)type="binary";
      else if(allNumeric&&f.ints===f.valid)type="integer";
      else if(allNumeric)type="number";
      else if(f.dates===f.valid)type="date";

      const item={
        field:f.field,
        ...(f.label?{label:f.label}:{}),
        type,valid:f.valid,missing,missingPct,distinct,
        ...(f.samples.length?{samples:f.samples}:{})
      };
      if(!f.uniqOverflow&&f.uniq.size>0&&f.uniq.size<=10){
        item.topValues=Object.fromEntries([...f.uniq.entries()].sort((x,y)=>y[1]-x[1]));
      }
      if(allNumeric&&type!=="zeroPaddedCode"){
        const mean=f.sum/f.numeric;
        const variance=f.numeric>1?Math.max(0,(f.sumSq-f.numeric*mean*mean)/(f.numeric-1)):0;
        const sd=Math.sqrt(variance);
        f.nums.sort((x,y)=>x-y);
        const p1=quantile(f.nums,0.01),p5=quantile(f.nums,0.05),p50=quantile(f.nums,0.5),p95=quantile(f.nums,0.95),p99=quantile(f.nums,0.99);
        Object.assign(item,{mean:roundSig(mean),sd:roundSig(sd),min:roundSig(f.min),p1:roundSig(p1),p50:roundSig(p50),p99:roundSig(p99),max:roundSig(f.max)});
        const extremeTail=(p99>p1&&((f.max-p99)>20*(p99-p1)||(p1-f.min)>20*(p99-p1)))||
          (f.numeric>=20&&p95>p5&&((f.max-p95)>50*(p95-p5)||(p5-f.min)>50*(p95-p5)));
        if(type!=="binary"&&extremeTail){
          extremeOutliers.push(`${f.field} (min=${roundSig(f.min,4)}, p1=${roundSig(p1,4)}, p99=${roundSig(p99,4)}, max=${roundSig(f.max,4)})`);
        }
        const sig=`${f.valid}|${roundSig(f.min,6)}|${roundSig(f.max,6)}|${roundSig(mean,6)}|${roundSig(p50,6)}`;
        if(f.valid>5){
          const prev=sigBuckets.get(sig);
          if(prev&&prev.head.every((v,k)=>v===f.head[k]))possibleDuplicates.push(`${f.field} == ${prev.field}`);
          else if(!prev)sigBuckets.set(sig,f);
        }
      }
      if(f.valid<=1||missingPct>=99)emptyOrSparse.push(`${f.field}(有效${f.valid})`);
      else if(distinct===1)constantCols.push(`${f.field}(=${f.samples[0]})`);
      return item;
    });

    const issues={};
    if(emptyOrSparse.length)issues.emptyOrSparse=emptyOrSparse;
    if(constantCols.length)issues.constant=constantCols;
    if(possibleDuplicates.length)issues.possibleDuplicates=possibleDuplicates;
    if(extremeOutliers.length)issues.extremeOutliers=extremeOutliers.slice(0,15);
    const csmarPitfalls=[];
    if(typrepSet.has("A")&&typrepSet.has("B")){
      csmarPitfalls.push("检测到 CSMAR 报表类型字段 Typrep 同时包含 A(合并报表) 与 B(母公司报表)，直接合并或回归会导致同一企业-年度观测重复翻倍！请先调用 transform 筛选 Typrep == 'A'。");
    }
    if(accperSuffixes.size>1&&(accperSuffixes.has("03-31")||accperSuffixes.has("06-30")||accperSuffixes.has("09-30")||accperSuffixes.has("01-01"))){
      csmarPitfalls.push(`检测到 CSMAR 会计期间字段 Accper 混有非年报时点（${[...accperSuffixes].sort().join(", ")}），年度面板实证请先筛选 Accper 以 '12-31' 结尾的年报记录并提取四位年份！`);
    }
    if(csmarPitfalls.length)issues.csmarPitfalls=csmarPitfalls;

    return {
      table:a.table,name:t.name,rows:t.rowCount,columnCount:t.columns.length,
      ...(rawSearch?{matchedColumnCount:matches.length,semanticMatches:semanticRanking}:{}),
      nextOffset:!a.columns&&offset+limit<matches.length?offset+limit:null,
      fields:outFields,
      ...(Object.keys(issues).length?{issues}:{}),
      ...(sampleRows.length?{sampleRows,sampleRowsTruncatedCols:fields.length>25}:{})
    };
  }

  async function summarize(a,ctx){
    const t=tableOf(ctx,a.table),metric=a.metric||"count";
    const groupCols=Array.isArray(a.group)?a.group:(a.group?[a.group]:[]);
    const gIdxs=groupCols.map(c=>indexOf(t,c));
    const f=metric==="count"?-1:indexOf(t,a.field);
    if(!["count","mean","sum","min","max","median","sd","nunique"].includes(metric))throw Error("未知统计量："+metric);
    let pred=null;
    if(a.where){
      if(globalThis.FinTransform){pred=FinTransform.compileWhere(a.where,t.columns);}
      else{
        const w=a.where,wi=indexOf(t,w.column);
        if(!["eq","gt","lt"].includes(w.op)||w.value==null||w.op!=="eq"&&!finite(FinData.asNum(w.value)))throw Error("筛选条件无效。");
        pred=row=>{const raw=row[wi],v=FinData.asNum(raw),n=FinData.asNum(w.value);
          return w.op==="eq"?String(raw).trim()===String(w.value).trim():w.op==="gt"?v>n:v<n;};
      }
    }
    const groups=new Map();let selected=0,used=0;
    const needArr=metric==="median"||metric==="sd";
    const needSet=metric==="nunique";
    await scan(t,ctx.signal,row=>{
      if(pred&&!pred(row))return;
      selected++;
      const gParts=gIdxs.map(i=>String(row[i]??"").trim());
      if(gParts.some(FinData.isMissing))return;
      const key=gIdxs.length?gParts.join(" | "):"全部";
      if(needSet){
        const raw=row[f];if(FinData.isMissing(raw))return;
        used++;
        let p=groups.get(key);if(!p){p={n:0,set:new Set()};groups.set(key,p);}
        p.n++;p.set.add(String(raw).trim());return;
      }
      const val=f<0?1:FinData.asNum(row[f]);
      if(!finite(val))return;
      used++;
      let p=groups.get(key);
      if(!p){p={n:0,sum:0,min:Infinity,max:-Infinity,...(needArr?{vals:[]}:{})};groups.set(key,p);}
      p.n++;p.sum+=val;if(val<p.min)p.min=val;if(val>p.max)p.max=val;
      if(needArr)p.vals.push(val);
    });
    const rows=[...groups].map(([group,p])=>{
      let value;
      if(metric==="count")value=p.n;
      else if(metric==="nunique")value=p.set.size;
      else if(metric==="mean")value=p.sum/p.n;
      else if(metric==="median")value=quantile(p.vals.sort((x,y)=>x-y),0.5);
      else if(metric==="sd"){const m=p.sum/p.n;value=p.n>1?Math.sqrt(p.vals.reduce((s,v)=>s+(v-m)**2,0)/(p.n-1)):0;}
      else value=p[metric];
      return {group,n:p.n,value};
    });
    if(a.sort)rows.sort((x,y)=>(a.sort==="asc"?1:-1)*(x.value-y.value));
    const maxRows=Math.min(60,Math.max(1,Math.trunc(Number(a.limit)||24)));
    let resultTable;
    if(a.saveAs && rows.length){
      const data={columns:["group","n","value"],numericColumns:["n","value"],format:"统计结果",rows};
      const saved=await FinStore.fromDataset(String(a.saveAs).slice(0,100),data,{signal:ctx.signal});
      const grpTxt=groupCols.length?`按 ${groupCols.join("×")} 分组`:"全表";
      resultTable=ctx.add(saved,{
        kind:"summary",stage:a.stage||"03 统计汇总",role:a.role||"artifact",
        parents:[a.table],cols:3,
        provenance:String(a.note||`基于 ${a.table}（${t.name}）${grpTxt}计算 ${metric}${a.field?"("+a.field+")":""}，共 ${rows.length} 组`)
      });
    }
    return {name:t.name,metric,field:a.field,group:a.group,selected,used,groups:rows.length,results:rows.slice(0,maxRows),resultTable};
  }

  async function join(a,ctx){
    const pairLeftId=a.left||(Array.isArray(a.tables)&&a.tables.length===2&&(a.leftOn||a.rightOn||a.on||a.normalize||a.dryRun||a.selectRight)?a.tables[0]:null);
    const pairRightId=a.right||(Array.isArray(a.tables)&&a.tables.length===2&&(a.leftOn||a.rightOn||a.on||a.normalize||a.dryRun||a.selectRight)?a.tables[1]:null);
    if(pairLeftId&&pairRightId){
      if(pairLeftId===pairRightId)throw Error("左右表不能是同一张表。");
      const leftEntry=tableOf(ctx,pairLeftId), rightEntry=tableOf(ctx,pairRightId);
      let leftOn=a.leftOn, rightOn=a.rightOn, normalizeOpt=a.normalize;
      if(Array.isArray(a.on)&&a.on.length){
        leftOn=a.on.map(p=>typeof p==="string"?p:p.left);
        rightOn=a.on.map(p=>typeof p==="string"?p:(p.right||p.left));
        if(!normalizeOpt&&a.on.some(p=>p&&typeof p==="object"&&p.normalize)){
          normalizeOpt=a.on.map(p=>(p&&typeof p==="object"&&p.normalize)||"exact");
        }
      }
      if(!leftOn&&Array.isArray(a.keys)&&a.keys.length){leftOn=a.keys;rightOn=a.keys;}
      if(!leftOn||!leftOn.length){
        const rec=FinStore.recommend([leftEntry,rightEntry]);
        if(!rec.keys.length)throw Error("未能自动识别共同关联键，请显式提供 leftOn 和 rightOn。");
        leftOn=rec.keys;
        rightOn=rec.keys.map(k=>rightEntry.columns[rec.mappings[1].indexOf(k)]).filter(Boolean);
        if(rightOn.length!==leftOn.length)throw Error("请显式提供成对的 leftOn 和 rightOn。");
      }
      const res=await FinStore.joinPair(leftEntry,rightEntry,{
        mode:a.mode||"left",leftOn,rightOn:rightOn||leftOn,normalize:normalizeOpt,
        duplicate:a.duplicate||"error",conflict:a.conflict||"left",suffix:a.suffix,
        selectRight:a.selectRight,dropRightKeys:a.dropRightKeys,dryRun:Boolean(a.dryRun),name:a.name
      },{signal:ctx.signal});
      if(a.dryRun)return res;
      const rOn=rightOn||leftOn;
      const keyDesc=leftOn.map((k,i)=>k===rOn[i]?k:`${k}=${rOn[i]}`).join(" + ");
      const prov=String(a.note||`${res.stats.mode} 连接 ${pairLeftId} ⋈ ${pairRightId}（${res.stats.cardinality}，键 ${keyDesc}，匹配率 ${res.stats.matchRate}%）`);
      const handle=ctx.add(res.entry,{
        kind:"join",stage:a.stage||"01 数据合并",role:a.role||"intermediate",
        parents:[pairLeftId,pairRightId],cols:res.entry.columns.length,provenance:prov
      });
      if(Array.isArray(ctx?.recipes)){
        ctx.recipes.push({
          type:"join",mode:res.stats.mode||a.mode||"left",cardinality:res.stats.cardinality||"1:1",
          leftTable:pairLeftId,leftName:leftEntry.name,rightTable:pairRightId,rightName:rightEntry.name,
          leftOn,rightOn:rOn,resultTable:handle,rows:res.entry.rowCount
        });
      }
      return {resultTable:handle,name:res.entry.name,rows:res.entry.rowCount,columns:res.entry.columns.length,...res.stats};
    }

    if(!Array.isArray(a.tables)||a.tables.length<2||new Set(a.tables).size!==a.tables.length)throw Error("合并需要至少两张不同的附件表（推荐使用 left/right + leftOn/rightOn，或 tables）。");
    const entries=a.tables.map(id=>tableOf(ctx,id));
    const hasExplicitRename=Array.isArray(a.rename)&&a.rename.length>0;
    const rec=FinStore.recommend(entries);
    if(hasExplicitRename){
      const explicitTargets=new Map();
      for(const item of a.rename){
        const pos=a.tables.indexOf(item.table);
        if(pos<0||!item.to)throw Error("字段映射无效。");
        if(!explicitTargets.has(pos))explicitTargets.set(pos,new Set());
        explicitTargets.get(pos).add(String(item.to));
      }
      for(const [pos,targets] of explicitTargets){
        for(let j=0;j<rec.mappings[pos].length;j++){
          if(targets.has(rec.mappings[pos][j])&&entries[pos].columns[j]!==rec.mappings[pos][j]){
            rec.mappings[pos][j]=entries[pos].columns[j];
          }
        }
      }
      for(const item of a.rename){
        const pos=a.tables.indexOf(item.table);
        rec.mappings[pos][indexOf(entries[pos],item.from)]=String(item.to);
      }
    }
    const keys=a.keys||rec.keys;
    if((a.mode||"")!=="append"&&(!Array.isArray(keys)||!keys.length||keys.some(k=>rec.mappings.some(m=>!m.includes(k))))){
      throw Error("各表未共享同一组关联键（当前识别键："+JSON.stringify(keys)+"）。若不同表粒度不同（如企业-年与城市-年），请改用 left/right + leftOn/rightOn 分步逐对合并。");
    }
    const advice=await FinStore.mergeAdvice(entries,rec.mappings,keys);
    const mode=a.mode||advice.mode;
    if(mode==="choose")throw Error(advice.reason+"（若为不同键格式或不同粒度，请使用 left/right + leftOn/rightOn + normalize 分步合并。）");
    if(!["left","inner","append"].includes(mode))throw Error("未知合并方式。");
    const p=await FinStore.prepare(entries,{mode,keys,mappings:rec.mappings,duplicate:a.duplicate||"error",conflict:a.conflict||"left",name:String(a.name||"合并结果")},{signal:ctx.signal});
    try{
      ctx.signal.throwIfAborted();const saved=await FinStore.commit(p.entry);
      const prov=String(a.note||`${mode} 合并 ${a.tables.join(" + ")}（键 ${keys.join("×")}，产出 ${saved.rowCount.toLocaleString()} 行）`);
      const handle=ctx.add(saved,{kind:"join",stage:a.stage||"01 数据合并",role:a.role||"intermediate",parents:[...a.tables],cols:saved.columns.length,provenance:prov});
      if(Array.isArray(ctx?.recipes)){
        ctx.recipes.push({
          type:"join",mode,cardinality:"1:1",
          tables:a.tables.map((id,idx)=>({id,name:entries[idx]?.name||id})),
          keys,resultTable:handle,rows:saved.rowCount
        });
      }
      return {resultTable:handle,name:saved.name,rows:saved.rowCount,columns:saved.columns.length,keys,mode,conflicts:p.stats.conflicts,conflictRule:a.conflict==="right"?"非空冲突保留右表":"非空冲突保留主表",joins:p.stats.joins};
    }
    finally{await FinStore.remove(p.entry.id,{draftOnly:true});}
  }

  async function transform(a,ctx){
    if(!globalThis.FinTransform)throw Error("清洗引擎未加载。");
    const entry=tableOf(ctx,a.table);
    const res=await FinTransform.apply(entry,a,{signal:ctx.signal});
    const opNames=(res.summary.steps||[]).map(s=>s.op).join(" → ");
    const prov=String(a.note||`基于 ${a.table}（${entry.name}）执行 ${res.summary.steps.length} 步清洗：${opNames}（${res.summary.inputRows.toLocaleString()} → ${res.summary.outputRows.toLocaleString()} 行）`);
    const handle=ctx.add(res.entry,{
      kind:"transform",stage:a.stage||"02 清洗与变量构造",role:a.role||"primary",
      parents:[a.table],cols:res.entry.columns.length,provenance:prov
    });
    if(Array.isArray(ctx?.recipes)){
      ctx.recipes.push({
        type:"transform",sourceTable:a.table,sourceName:entry.name,resultTable:handle,resultName:res.entry.name,
        rawSteps:Array.isArray(a.steps)?a.steps:[],steps:res.summary.steps||[],
        inputRows:res.summary.inputRows,outputRows:res.summary.outputRows
      });
    }
    return {resultTable:handle,...res.summary};
  }

  function organizeFiles(a,ctx){
    const summary=String(a.summary||"").trim().slice(0,1200);
    const groups=Array.isArray(a.groups)?a.groups.slice(0,16).map(g=>({
      title:String(g?.title||"未分组").trim().slice(0,80),
      description:String(g?.description||"").trim().slice(0,220),
      collapsed:Boolean(g?.collapsed),
      items:Array.isArray(g?.items)?g.items.slice(0,60).map(it=>({
        id:String(it?.id||"").trim(),
        role:["raw","intermediate","primary","artifact"].includes(it?.role)?it.role:"intermediate",
        note:String(it?.note||"").trim().slice(0,260),
        parent:it?.parent?String(it.parent).trim():""
      })).filter(it=>it.id):[]
    })).filter(g=>g.title):[];
    if(!summary&&!groups.length)throw Error("organize_files 需要提供 summary 或至少一个分组 groups。");
    const manifest={summary,groups,updatedAt:Date.now()};
    ctx.setWorkspace?.(manifest);
    return {
      ok:true,groupsCount:groups.length,organizedItems:groups.reduce((n,g)=>n+g.items.length,0),summary,
      ...(ctx.files?.size?{status:"工作区文件已归类就绪。完整正文已实时写入右侧交付文件，请立即用 300–600 字简明导读 + headline/kpis 返回最终 answer 快速收尾，严禁在 answer.text 或 document 中重复复述交付文件全文，也勿继续调用多余工具！"}:{})
    };
  }

  function reconstructOpenAlexAbstract(inv,maxLen=320){
    if(!inv||typeof inv!=="object")return "";
    const pos=[];
    for(const [word,idxs] of Object.entries(inv)){
      if(!Array.isArray(idxs))continue;
      for(const p of idxs){
        if(Number.isInteger(p)&&p>=0&&p<450)pos[p]=word;
      }
    }
    const text=pos.filter(Boolean).join(" ").replace(/\s+/g," ").trim();
    if(!text)return "";
    return text.length>maxLen?text.slice(0,maxLen-1).trimEnd()+"…":text;
  }

  function stripJatsAbstract(raw,maxLen=320){
    const text=String(raw||"").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();
    if(!text)return "";
    return text.length>maxLen?text.slice(0,maxLen-1).trimEnd()+"…":text;
  }

  function buildBibtex(it){
    const firstAuth=(Array.isArray(it.authors)&&it.authors[0]?it.authors[0]:"unknown").trim();
    const surname=(firstAuth.split(/\s+/).at(-1)||"paper").replace(/[^A-Za-z0-9]/g,"").toLowerCase()||"paper";
    const yr=it.year||"nd";
    const slug=(String(it.title||"").match(/[A-Za-z0-9]{3,}/)||["ref"])[0].toLowerCase();
    const key=`${surname}${yr}${slug}`;
    const escB=s=>String(s||"").replace(/[{}]/g,"").trim();
    const authorsStr=Array.isArray(it.authors)&&it.authors.length?it.authors.join(" and "):"Unknown";
    const isArxiv=Boolean(it.arxivId)&&!it.journal;
    const lines=[
      `${isArxiv?"@misc":"@article"}{${key},`,
      `  author = {${escB(authorsStr)}},`,
      `  title = {{${escB(it.title)}}},`,
      ...(it.journal?[`  journal = {${escB(it.journal)}},`]:[]),
      ...(it.year?[`  year = {${it.year}},`]:[]),
      ...(it.doi?[`  doi = {${escB(it.doi)}},`]:[]),
      ...(it.arxivId?[`  eprint = {${escB(it.arxivId)}},`,`  archivePrefix = {arXiv},`]:[]),
      ...(it.url?[`  url = {${escB(it.url)}}`]:[])
    ];
    if(lines[lines.length-1].endsWith(","))lines[lines.length-1]=lines[lines.length-1].slice(0,-1);
    lines.push("}");
    return lines.join("\n");
  }

  function parseArxivAtom(xml,limit=6){
    const out=[];
    const entries=String(xml||"").match(/<entry\b[\s\S]*?<\/entry>/gi)||[];
    const unesc=s=>String(s||"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g," ").trim();
    for(let rank=0;rank<entries.length&&out.length<limit;rank++){
      const e=entries[rank];
      const rawId=(/<id>([\s\S]*?)<\/id>/i.exec(e)?.[1]||"").trim();
      const title=unesc(/<title>([\s\S]*?)<\/title>/i.exec(e)?.[1]||"");
      if(!title)continue;
      const summary=unesc(/<summary>([\s\S]*?)<\/summary>/i.exec(e)?.[1]||"").slice(0,320);
      const pub=(/<published>(\d{4})/i.exec(e)?.[1]||"");
      const year=pub?Number(pub):null;
      const authors=[...e.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/gi)].slice(0,5).map(m=>unesc(m[1])).filter(Boolean);
      const arxivId=(/abs\/([^/?#]+)/i.exec(rawId)?.[1]||"").trim();
      const cat=/<arxiv:primary_category[^>]*term="([^"]+)"/i.exec(e)?.[1]||"";
      const pdfUrl=arxivId?`https://arxiv.org/pdf/${arxivId}.pdf`:rawId;
      out.push({
        title,author:authors.slice(0,3),authors,year,
        journal:cat?`arXiv (${cat})`:"arXiv Preprint",
        venue:cat?`arXiv (${cat})`:"arXiv Preprint",
        doi:null,arxivId:arxivId||null,
        url:rawId||(arxivId?`https://arxiv.org/abs/${arxivId}`:""),
        oaUrl:pdfUrl,
        citedByCount:null,
        ...(summary?{abstract:summary}:{}),
        _rank:rank,_src:"arxiv"
      });
    }
    return out;
  }

  async function papers(a,ctx){
    const query=String(a.query||"").trim();if(!query||query.length>240)throw Error("文献检索词须为 1–240 字。");
    const count=Math.max(1,Math.min(10,Math.trunc(Number(a.count)||4)));
    const sort=String(a.sort||"relevance").toLowerCase().trim()==="cited"?"cited":"relevance";
    const includePreprints=a.includePreprints!==false;
    // Delegate cleanly to FinMarket.papers if server/market layer provides the upgraded 3-source federated endpoint
    if(globalThis.FinMarket?.papers){
      try{
        const mRes=await FinMarket.papers({query,count,sort,includePreprints,domain:a.domain});
        if(mRes&&Array.isArray(mRes.items)&&mRes.items.length){
          const items=mRes.items.slice(0,count).map(it=>({...it,bibtex:it.bibtex||buildBibtex(it)}));
          return {...mRes,items};
        }
      }catch{}
    }
    const cleanDoi=s=>String(s||"").trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,"").replace(/[.,;)\]]+$/,"").trim();
    const doi=cleanDoi(query);
    const isDoi=/^10\.\d{4,9}\/\S+$/i.test(doi);
    const oaKey=String(a.openAlexApiKey??globalThis.FINDEX_OPENALEX_KEY??"").trim();
    const mailto="research@findex.local";
    const fetchJson=async (url,ms=12000)=>{
      const res=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.any([ctx.signal,AbortSignal.timeout(ms)])});
      if(!res.ok)throw Error("HTTP "+res.status);
      return await res.json();
    };
    const fetchText=async (url,ms=10000)=>{
      const res=await fetch(url,{headers:{Accept:"application/atom+xml,text/xml,*/*"},signal:AbortSignal.any([ctx.signal,AbortSignal.timeout(ms)])});
      if(!res.ok)throw Error("HTTP "+res.status);
      return await res.text();
    };

    const oaParams=new URLSearchParams({
      ...(!isDoi?{search:query,"per-page":String(Math.min(10,count+3)),...(sort==="cited"?{sort:"cited_by_count:desc"}:{})}:{}),
      select:"id,doi,title,publication_year,cited_by_count,authorships,primary_location,open_access,abstract_inverted_index",
      mailto,
      ...(oaKey?{api_key:oaKey}:{})
    });
    const oaUrl=isDoi
      ? "https://api.openalex.org/works/https://doi.org/"+encodeURIComponent(doi)+"?"+new URLSearchParams({mailto,...(oaKey?{api_key:oaKey}:{})})
      : "https://api.openalex.org/works?"+oaParams;
    const crUrl=isDoi
      ? "https://api.crossref.org/works/"+encodeURIComponent(doi)+"?"+new URLSearchParams({mailto})
      : "https://api.crossref.org/works?"+new URLSearchParams({
          "query.bibliographic":query,
          rows:String(Math.min(10,count+2)),
          mailto,
          select:"DOI,title,author,published,container-title,type,is-referenced-by-count,abstract"
        });
    const arxivDomain=String(a.domain||"finance").toLowerCase();
    const arxivQuery=arxivDomain==="all"
      ? `all:${query}`
      : `(${`all:${query}`}) AND (cat:q-fin.* OR cat:econ.*)`;
    const arxivUrl=!isDoi&&includePreprints
      ? "https://export.arxiv.org/api/query?"+new URLSearchParams({
          search_query:arxivQuery,start:"0",max_results:String(Math.min(6,count+1)),sortBy:"relevance",sortOrder:"descending"
        })
      : null;

    const reqs=[fetchJson(oaUrl,12000),fetchJson(crUrl,12000),...(arxivUrl?[fetchText(arxivUrl,9000)]:[])];
    const [oaRes,crRes,axRes]=await Promise.allSettled(reqs);
    const oaItems=[];
    if(oaRes.status==="fulfilled"&&oaRes.value){
      const rawList=isDoi?[oaRes.value]:(Array.isArray(oaRes.value.results)?oaRes.value.results:[]);
      rawList.forEach((w,rank)=>{
        if(!w||typeof w!=="object")return;
        const d=cleanDoi(w.doi);
        const title=String(w.title||"").trim();
        if(!d&&!title)return;
        const authors=Array.isArray(w.authorships)?w.authorships.slice(0,5).map(x=>x?.author?.display_name).filter(Boolean):[];
        const venue=String(w.primary_location?.source?.display_name||"").trim();
        const openAccessUrl=String(w.open_access?.oa_url||w.primary_location?.pdf_url||"").trim();
        const abs=reconstructOpenAlexAbstract(w.abstract_inverted_index,320);
        oaItems.push({
          title,author:authors.slice(0,3),authors,
          year:Number.isFinite(Number(w.publication_year))?Number(w.publication_year):null,
          journal:venue,venue,
          doi:d||null,
          url:d?"https://doi.org/"+d:(w.primary_location?.landing_page_url||w.id||""),
          citedByCount:Number.isFinite(Number(w.cited_by_count))?Number(w.cited_by_count):null,
          ...(openAccessUrl?{oaUrl:openAccessUrl}:{}),
          ...(abs?{abstract:abs}:{}),
          _rank:rank,_src:"openalex"
        });
      });
    }

    const crItems=[];
    if(crRes.status==="fulfilled"&&crRes.value?.message){
      const m=crRes.value.message;
      const rawList=isDoi?[m]:(Array.isArray(m.items)?m.items:[]);
      rawList.forEach((p,rank)=>{
        if(!p||!p.DOI)return;
        const d=cleanDoi(p.DOI);
        const authors=Array.isArray(p.author)?p.author.slice(0,5).map(x=>x.name||[x.given,x.family].filter(Boolean).join(" ")).filter(Boolean):[];
        const venue=String(p["container-title"]?.[0]||"").trim();
        const abs=stripJatsAbstract(p.abstract,320);
        crItems.push({
          title:String(p.title?.[0]||"").trim(),
          author:authors.slice(0,3),authors,
          year:p.published?.["date-parts"]?.[0]?.[0]??null,
          journal:venue,venue,
          doi:d,url:"https://doi.org/"+d,
          citedByCount:Number.isFinite(Number(p["is-referenced-by-count"]))?Number(p["is-referenced-by-count"]):null,
          ...(abs?{abstract:abs}:{}),
          _rank:rank,_src:"crossref"
        });
      });
    }

    const axItems=(axRes&&axRes.status==="fulfilled"&&axRes.value)?parseArxivAtom(axRes.value,count+1):[];

    if(!oaItems.length&&!crItems.length&&!axItems.length){
      const errDetail=[
        oaRes.status==="rejected"?`OpenAlex(${oaRes.reason?.message||"失败"})`:"",
        crRes.status==="rejected"?`Crossref(${crRes.reason?.message||"失败"})`:"",
        axRes&&axRes.status==="rejected"?`arXiv(${axRes.reason?.message||"失败"})`:""
      ].filter(Boolean).join(" / ");
      if(oaRes.status==="rejected"&&crRes.status==="rejected"&&(!axRes||axRes.status==="rejected"))throw Error("学术文献检索请求失败："+errDetail);
    }

    // Merge & deduplicate by normalized DOI (fallback normalized title when DOI absent)
    const citeBoost=it=>(it.citedByCount>0?Math.min(22,Math.log10(1+it.citedByCount)*5.5):0)+(it.journal&&!/ssrn|working\s*paper|arxiv/i.test(it.journal)?8:0);
    const mergedMap=new Map();
    const keyOf=it=>it.doi?("doi:"+it.doi.toLowerCase()):("title:"+normalize(it.title));
    for(const it of oaItems){
      mergedMap.set(keyOf(it),{...it,_sources:["openalex"],_score:(isDoi&&it.doi?.toLowerCase()===doi.toLowerCase()?1000:0)+(100-it._rank*6)+citeBoost(it)});
    }
    for(const it of crItems){
      const k=keyOf(it);
      const prev=mergedMap.get(k);
      if(prev){
        if(!prev.title&&it.title)prev.title=it.title;
        if((!prev.authors||!prev.authors.length)&&it.authors.length){prev.authors=it.authors;prev.author=it.author;}
        if(prev.year==null&&it.year!=null)prev.year=it.year;
        if(!prev.journal&&it.journal){prev.journal=it.journal;prev.venue=it.venue;}
        if(prev.citedByCount==null&&it.citedByCount!=null)prev.citedByCount=it.citedByCount;
        if(!prev.abstract&&it.abstract)prev.abstract=it.abstract;
        prev._sources.push("crossref");
        prev._score+=40+(30-it._rank*3);
      }else{
        mergedMap.set(k,{...it,_sources:["crossref"],_score:(isDoi&&it.doi?.toLowerCase()===doi.toLowerCase()?1000:0)+(80-it._rank*6)+citeBoost(it)});
      }
    }
    for(const it of axItems){
      const k=keyOf(it);
      const prev=mergedMap.get(k);
      if(prev){
        if(!prev.oaUrl&&it.oaUrl)prev.oaUrl=it.oaUrl;
        if(!prev.abstract&&it.abstract)prev.abstract=it.abstract;
        if(!prev.arxivId&&it.arxivId)prev.arxivId=it.arxivId;
        prev._sources.push("arxiv");
        prev._score+=12;
      }else{
        mergedMap.set(k,{...it,_sources:["arxiv"],_score:68-it._rank*6});
      }
    }

    const merged=[...mergedMap.values()];
    if(sort==="cited"){
      merged.sort((x,y)=>((y.citedByCount??-1)-(x.citedByCount??-1))||(y._score-x._score));
    }else{
      merged.sort((x,y)=>(y._score-x._score)||((y.citedByCount??-1)-(x.citedByCount??-1)));
    }

    const srcLabels=[];
    if(oaItems.length)srcLabels.push("OpenAlex");
    if(crItems.length)srcLabels.push("Crossref");
    if(axItems.length)srcLabels.push("arXiv");
    const items=merged.slice(0,count).map(({_rank,_src,_score,_sources,...clean})=>({
      ...clean,
      sources:_sources,
      bibtex:buildBibtex(clean)
    }));
    return {
      source:(srcLabels.length?srcLabels.join(" + "):"OpenAlex + Crossref + arXiv")+" · 学术文献与预印本元数据",
      sort,
      totalMatched:merged.length,
      items
    };
  }

  function normCdf(x){
    const s=x<0?-1:1,ax=Math.abs(x)/Math.SQRT2,t=1/(1+0.3275911*ax);
    const erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-ax*ax);
    return 0.5*(1+s*erf);
  }
  const normPdf=x=>Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);
  function normInv(p){
    if(!(p>0&&p<1))return NaN;
    const a=[-3.969683028665376e+01,2.209460984245205e+02,-2.759285104469687e+02,1.383577518672690e+02,-3.066479806614716e+01,2.506628277459239e+00];
    const b=[-5.447609879822406e+01,1.615858368580409e+02,-1.556989798598866e+02,6.680131188771972e+01,-1.328068155288572e+01];
    const c=[-7.784894002430293e-03,-3.223964580411365e-01,-2.400758277161838e+00,-2.549732539343734e+00,4.374664141464968e+00,2.938163982698783e+00];
    const d=[7.784695709041462e-03,3.224671290700398e-01,2.445134137142996e+00,3.754408661907416e+00];
    const pLo=0.02425,pHi=1-pLo;
    let q,r;
    if(p<pLo){
      q=Math.sqrt(-2*Math.log(p));
      return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
    }
    if(p<=pHi){
      q=p-0.5;r=q*q;
      return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
    }
    q=Math.sqrt(-2*Math.log(1-p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
  function invertSmall(M){
    const n=M.length;
    const A=M.map((r,i)=>r.concat(Array.from({length:n},(_,j)=>i===j?1:0)));
    for(let j=0;j<n;j++){
      let piv=j;
      for(let i=j+1;i<n;i++)if(Math.abs(A[i][j])>Math.abs(A[piv][j]))piv=i;
      if(Math.abs(A[piv][j])<1e-14)return null;
      [A[j],A[piv]]=[A[piv],A[j]];
      const d=A[j][j];
      for(let m=0;m<2*n;m++)A[j][m]/=d;
      for(let i=0;i<n;i++){
        if(i===j)continue;
        const f=A[i][j];
        for(let m=0;m<2*n;m++)A[i][m]-=f*A[j][m];
      }
    }
    return A.map(r=>r.slice(n));
  }
  function projectSimplex(v){
    const u=v.slice().sort((a,b)=>b-a);
    let cssv=0,rho=-1;
    for(let i=0;i<u.length;i++){
      cssv+=u[i];
      if(u[i]-(cssv-1)/(i+1)>0)rho=i;
    }
    const theta=(u.slice(0,rho+1).reduce((s,x)=>s+x,0)-1)/(rho+1);
    return v.map(x=>Math.max(0,x-theta));
  }

  function solveIRR(cfs){
    if(!cfs.some(v=>v<0)||!cfs.some(v=>v>0))return null;
    const npvAt=r=>cfs.reduce((s,c,t)=>s+c/Math.pow(1+r,t),0);
    let lo=-0.95,hi=10,fLo=npvAt(lo),fHi=npvAt(hi);
    if(fLo*fHi>0){
      for(let g=-0.9;g<=5;g+=0.05){
        const fg=npvAt(g);
        if(fLo*fg<=0){hi=g;fHi=fg;break;}
        lo=g;fLo=fg;
      }
    }
    if(fLo*fHi>0)return null;
    for(let i=0;i<90;i++){
      const mid=(lo+hi)/2,fm=npvAt(mid);
      if(Math.abs(fm)<1e-9||Math.abs(hi-lo)<1e-10)return mid;
      if(fLo*fm<=0){hi=mid;fHi=fm;}else{lo=mid;fLo=fm;}
    }
    return (lo+hi)/2;
  }

  function financeCalc(a){
    const kind=String(a.kind??a.model??"").toLowerCase();
    const parseNum=v=>{
      if(v==null||v==="")return NaN;
      if(typeof v==="number")return v;
      const s=String(v).trim().replace(/,/g,"");
      return Number(s);
    };
    const parseRate=v=>{
      if(v==null||v==="")return NaN;
      if(typeof v==="string"&&/%|％/.test(v)){
        const n=Number(v.trim().replace(/[,%％\s]/g,""));
        return finite(n)?n/100:NaN;
      }
      return parseNum(v);
    };
    const parseFracRate=v=>{
      const r=parseRate(v);
      return finite(r)?(Math.abs(r)>1?r/100:r):NaN;
    };
    const makeRateParser=(...vals)=>{
      const flat=[];
      for(const v of vals){
        if(Array.isArray(v))for(const x of v)flat.push(x);
        else if(v!=null&&v!=="")flat.push(v);
      }
      const groupIsPctPts=flat.some(v=>{
        if(typeof v==="string"&&/%|％/.test(v))return false;
        const n=parseNum(v);
        return finite(n)&&Math.abs(n)>1;
      });
      return v=>{
        if(v==null||v==="")return NaN;
        if(typeof v==="string"&&/%|％/.test(v))return parseRate(v);
        const n=parseNum(v);
        if(!finite(n))return NaN;
        return (groupIsPctPts||Math.abs(n)>1)?n/100:n;
      };
    };
    const parseFracRateArray=arr=>{const p=makeRateParser(arr);return arr.map(p);};
    const parsePctPoints=v=>{
      if(v==null||v==="")return NaN;
      const s=typeof v==="string"?v.trim().replace(/[,%％\s]/g,""):v;
      return Number(s);
    };
    const numReq=(k,label)=>{const v=parseNum(a[k]);if(!finite(v))throw Error(`finance.${kind} 缺少有效数值参数 ${label||k}。`);return v;};
    if(kind==="dcf"){
      const extractCf=v=>v&&typeof v==="object"?parseNum(v.ufcf??v.fcf??v.fcff??v.fcfe??v.cf??v.cashflow??v.cashFlow??v.amount??v.value):parseNum(v);
      const cfs=Array.isArray(a.cashflows)?a.cashflows.map(extractCf).filter(finite):[];
      if(!cfs.length)throw Error("finance.dcf 需要非空 cashflows 数组（支持纯数字或 [{year, ufcf|fcf|cf|value}] 对象数组）。");
      const pDcfRate=makeRateParser(a.rate,a.terminalGrowth,a.rateStep,a.growthStep,a.rateGrid,a.growthGrid);
      const r=pDcfRate(a.rate);
      if(!finite(r))throw Error("finance.dcf 缺少有效数值参数 rate。");
      const g=a.terminalGrowth!=null?pDcfRate(a.terminalGrowth):null;
      const init=a.initialInvestment!=null?parseNum(a.initialInvestment):0;
      const midYear=Boolean(a.midYear);
      const hasBridge=a.netDebt!=null||a.debt!=null||a.totalDebt!=null||a.cash!=null||a.minorityInterest!=null||a.nonControllingInterest!=null||a.preferredStock!=null||a.nonOperatingAssets!=null||a.investments!=null||a.associates!=null;
      const netDebt=a.netDebt!=null
        ? parseNum(a.netDebt)
        : (parseNum(a.debt??a.totalDebt)||0)-(parseNum(a.cash)||0);
      const minorityInterest=parseNum(a.minorityInterest??a.nonControllingInterest)||0;
      const preferredStock=parseNum(a.preferredStock)||0;
      const nonOperatingAssets=parseNum(a.nonOperatingAssets??a.investments??a.associates)||0;
      const bridgeDeduction=(finite(netDebt)?netDebt:0)+minorityInterest+preferredStock-nonOperatingAssets;
      const shares=a.shares!=null&&parseNum(a.shares)>0?parseNum(a.shares):null;
      if(g!=null&&(!finite(g)||r<=g))throw Error("永续增长率 terminalGrowth 必须小于折现率 rate。");
      const evalDcf=(rate,growth)=>{
        let pvCfs=0;
        const yearly=cfs.map((c,i)=>{
          const exp=midYear?i+0.5:i+1;
          const df=1/Math.pow(1+rate,exp);
          const pv=c*df;
          pvCfs+=pv;
          return {year:i+1,cf:roundSig(c,6),discountFactor:roundSig(df,5),pv:roundSig(pv,6)};
        });
        const tv=growth!=null?(cfs.at(-1)*(1+growth))/(rate-growth):0;
        const pvTv=tv/Math.pow(1+rate,cfs.length);
        const ev=pvCfs+pvTv;
        const eq=ev-bridgeDeduction;
        const pps=shares?eq/shares:null;
        return {yearly,pvCfs,tv,pvTv,ev,eq,pps,npv:ev-init};
      };
      const base=evalDcf(r,g);
      const fullFlow=init>0?[-init,...cfs.map((c,i)=>i===cfs.length-1?c+base.tv:c)]:cfs;
      const irr=solveIRR(fullFlow);
      let sensitivity, sensitivityRange;
      if(g!=null){
        const rStepRaw=pDcfRate(a.rateStep),gStepRaw=pDcfRate(a.growthStep);
        const rStep=finite(rStepRaw)&&rStepRaw>0?rStepRaw:0.01;
        const gStep=finite(gStepRaw)&&gStepRaw>0?gStepRaw:0.005;
        const rGrid=(Array.isArray(a.rateGrid)&&a.rateGrid.length?a.rateGrid.map(pDcfRate):[r-rStep,r,r+rStep]).filter(x=>finite(x)&&x>0);
        const gGrid=(Array.isArray(a.growthGrid)&&a.growthGrid.length?a.growthGrid.map(pDcfRate):[g-gStep,g,g+gStep]).filter(x=>finite(x));
        const metricKey=shares?"pricePerShare":hasBridge?"equityValue":"enterpriseValue";
        const allVals=[];
        sensitivity=rGrid.map(rr=>{
          const rowVals={};
          for(const gg of gGrid){
            const colKey=`g=${roundSig(gg*100,3)}%`;
            if(rr<=gg+1e-6){rowVals[colKey]=null;continue;}
            const res=evalDcf(rr,gg);
            const primary=shares?res.pps:hasBridge?res.eq:res.ev;
            allVals.push(primary);
            rowVals[colKey]=shares
              ? {ev:roundSig(res.ev,6),equityValue:roundSig(res.eq,6),pricePerShare:roundSig(res.pps,5)}
              : hasBridge
                ? {ev:roundSig(res.ev,6),equityValue:roundSig(res.eq,6)}
                : roundSig(res.ev,6);
          }
          return {ratePct:roundSig(rr*100,4),values:rowVals};
        });
        if(allVals.length){
          const minVal=Math.min(...allVals),maxVal=Math.max(...allVals);
          const basePrimary=shares?base.pps:hasBridge?base.eq:base.ev;
          sensitivityRange={
            metric:metricKey,min:roundSig(minVal,5),max:roundSig(maxVal,5),
            ...(finite(basePrimary)&&Math.abs(basePrimary)>1e-9?{
              base:roundSig(basePrimary,5),
              sensitivityVsBasePct:{
                minPct:roundSig(((minVal-basePrimary)/Math.abs(basePrimary))*100,4),
                maxPct:roundSig(((maxVal-basePrimary)/Math.abs(basePrimary))*100,4)
              }
            }:{})
          };
        }
      }
      const exitMultiple=a.exitMultiple!=null&&parseNum(a.exitMultiple)>0?parseNum(a.exitMultiple):null;
      const terminalMetric=a.terminalMetric!=null&&parseNum(a.terminalMetric)>0?parseNum(a.terminalMetric):null;
      let exitMultipleCrossCheck;
      if(exitMultiple&&terminalMetric){
        const tvExit=terminalMetric*exitMultiple;
        const pvTvExit=tvExit/Math.pow(1+r,cfs.length);
        const evExit=base.pvCfs+pvTvExit;
        const eqExit=evExit-bridgeDeduction;
        const lastCf=cfs.at(-1);
        const impliedG=(tvExit+lastCf)>0?(tvExit*r-lastCf)/(tvExit+lastCf):null;
        const impliedMult=g!=null&&terminalMetric>0?base.tv/terminalMetric:null;
        exitMultipleCrossCheck={
          exitMultiple,terminalMetric,terminalValue:roundSig(tvExit,6),pvTerminalValue:roundSig(pvTvExit,6),
          enterpriseValue:roundSig(evExit,6),equityValue:roundSig(eqExit,6),
          ...(shares?{pricePerShare:roundSig(eqExit/shares,5)}:{}),
          ...(impliedG!=null&&finite(impliedG)?{impliedTerminalGrowth:roundSig(impliedG,6),impliedTerminalGrowthPct:roundSig(impliedG*100,4)}:{}),
          ...(impliedMult!=null&&finite(impliedMult)?{impliedExitMultipleFromGordon:roundSig(impliedMult,4)}:{}),
          ...(base.ev?{evDiffPct:roundSig(((evExit-base.ev)/base.ev)*100,4)}:{}),
          ...(shares&&base.pps?{ppsDiffPct:roundSig(((eqExit/shares-base.pps)/base.pps)*100,4)}:{})
        };
      }
      const bridgeParts=[`EV(${roundSig(base.ev,6)})`];
      if(netDebt)bridgeParts.push(`${netDebt>=0?"-":"+"} NetDebt(${roundSig(Math.abs(netDebt),6)})`);
      else if(a.netDebt!=null||a.debt!=null||a.totalDebt!=null||a.cash!=null)bridgeParts.push("- NetDebt(0)");
      if(minorityInterest)bridgeParts.push(`${minorityInterest>=0?"-":"+"} MinorityInterest(${roundSig(Math.abs(minorityInterest),6)})`);
      if(preferredStock)bridgeParts.push(`${preferredStock>=0?"-":"+"} PreferredStock(${roundSig(Math.abs(preferredStock),6)})`);
      if(nonOperatingAssets)bridgeParts.push(`${nonOperatingAssets>=0?"+":"-"} NonOpAssets(${roundSig(Math.abs(nonOperatingAssets),6)})`);
      return {
        kind:"dcf",rate:r,terminalGrowth:g,midYear,initialInvestment:init,
        pvCashflows:roundSig(base.pvCfs,6),terminalValue:roundSig(base.tv,6),pvTerminalValue:roundSig(base.pvTv,6),
        tvSharePct:base.ev?roundSig((base.pvTv/base.ev)*100,4):0,
        enterpriseValue:roundSig(base.ev,6),
        ...(hasBridge||shares?{
          netDebt:roundSig(finite(netDebt)?netDebt:0,6),
          ...(minorityInterest?{minorityInterest:roundSig(minorityInterest,6)}:{}),
          ...(preferredStock?{preferredStock:roundSig(preferredStock,6)}:{}),
          ...(nonOperatingAssets?{nonOperatingAssets:roundSig(nonOperatingAssets,6)}:{}),
          totalBridgeDeduction:roundSig(bridgeDeduction,6),
          equityValue:roundSig(base.eq,6),
          bridgeFormula:`${bridgeParts.join(" ")} = Equity(${roundSig(base.eq,6)})`
        }:{}),
        ...(shares?{shares,pricePerShare:roundSig(base.pps,5),perShareFormula:`Equity(${roundSig(base.eq,6)}) / Shares(${shares}) = ${roundSig(base.pps,5)}（请直接采用此精确基准与下方敏感性矩阵，切勿人工二次微调）`}:{}),
        npv:roundSig(base.npv,6),
        ...(irr!=null?{irr:roundSig(irr,6),irrPct:roundSig(irr*100,4)}:{}),
        yearly:base.yearly,
        ...(sensitivity?{sensitivity,sensitivityRange}:{}),
        ...(exitMultipleCrossCheck?{exitMultipleCrossCheck}:{})
      };
    }
    if(kind==="forensic"||kind==="quality"){
      const rawPeriods=Array.isArray(a.periods)?a.periods:Array.isArray(a.years)?a.years:Array.isArray(a.rows)?a.rows:[];
      if(!rawPeriods.length)throw Error("finance.forensic 需要非空 periods（或 years）数组。");
      const daysInPeriod=finite(parseNum(a.daysInPeriod))&&parseNum(a.daysInPeriod)>0?parseNum(a.daysInPeriod):365;
      const topPriorAssets=finite(parseNum(a.beginningAssets??a.priorAssets))&&parseNum(a.beginningAssets??a.priorAssets)>0?parseNum(a.beginningAssets??a.priorAssets):null;
      const optNum=(obj,keys)=>{
        for(const k of keys){
          if(obj[k]!=null&&obj[k]!==""){const n=parseNum(obj[k]);if(finite(n))return n;}
        }
        return null;
      };
      const normList=rawPeriods.map((p,idx)=>{
        const label=String(p.year??p.period??p.label??`P${idx+1}`).trim();
        const yrMatch=/(19|20)\d{2}/.exec(label);
        return {
          idx,label,sortKey:yrMatch?Number(yrMatch[0]):null,
          revenue:optNum(p,["revenue","rev","sales"]),
          netIncome:optNum(p,["netIncome","ni","netProfit","profit"]),
          ocf:optNum(p,["ocf","operatingCashFlow","cfo"]),
          capex:optNum(p,["capex","capitalExpenditure","capEx"]),
          sbc:optNum(p,["sbc","shareBasedCompensation","stockBasedCompensation"]),
          buybacks:optNum(p,["buybacks","shareRepurchase","repurchases","stockBuybacks"]),
          dividends:optNum(p,["dividends","cashDividends"]),
          ar:optNum(p,["ar","receivables","accountsReceivable"]),
          ap:optNum(p,["ap","payables","accountsPayable"]),
          inventory:optNum(p,["inventory","inventories"]),
          cogs:optNum(p,["cogs","costOfGoodsSold","costOfRevenue"]),
          grossProfit:optNum(p,["grossProfit","gp"]),
          sga:optNum(p,["sga","sgaExpense","sellingGeneralAdmin","opexSga"]),
          depreciation:optNum(p,["depreciation","dep","da","depreciationAmortization"]),
          ppe:optNum(p,["ppe","netPpe","fixedAssets","propertyPlantEquipment"]),
          currentAssets:optNum(p,["currentAssets","ca"]),
          currentLiabilities:optNum(p,["currentLiabilities","cl"]),
          longTermDebt:optNum(p,["longTermDebt","ltd","nonCurrentDebt"]),
          totalAssets:optNum(p,["totalAssets","assets"]),
          beginningAssets:optNum(p,["beginningAssets","prevTotalAssets","openingAssets"]),
          totalLiabilities:optNum(p,["totalLiabilities","liabilities"]),
          totalEquity:optNum(p,["totalEquity","equity","shareholdersEquity"]),
          ebit:optNum(p,["ebit","operatingProfit","operatingIncome"]),
          ebitda:optNum(p,["ebitda"]),
          interestExpense:optNum(p,["interestExpense","interest"]),
          totalDebt:optNum(p,["totalDebt","debt"]),
          cash:optNum(p,["cash","cashAndEquivalents"])
        };
      });
      if(normList.every(x=>x.sortKey!=null)&&new Set(normList.map(x=>x.sortKey)).size===normList.length){
        normList.sort((x,y)=>x.sortKey-y.sortKey);
      }
      const redFlags=[];
      const cccList=[];
      const analyzed=normList.map((p,i)=>{
        const prev=i>0?normList[i-1]:null;
        const capexAbs=p.capex!=null?Math.abs(p.capex):null;
        const sbcAbs=p.sbc!=null?Math.abs(p.sbc):null;
        const buybacksAbs=p.buybacks!=null?Math.abs(p.buybacks):null;
        const divAbs=p.dividends!=null?Math.abs(p.dividends):null;
        const fcf=p.ocf!=null&&capexAbs!=null?p.ocf-capexAbs:null;
        const sbcAdjFcf=fcf!=null&&sbcAbs!=null?fcf-sbcAbs:null;
        const ocfToNi=p.ocf!=null&&p.netIncome!=null&&Math.abs(p.netIncome)>1e-9?p.ocf/p.netIncome:null;
        const fcfToNi=fcf!=null&&p.netIncome!=null&&Math.abs(p.netIncome)>1e-9?fcf/p.netIncome:null;
        const dsoDays=p.ar!=null&&p.revenue!=null&&p.revenue>0?(p.ar/p.revenue)*daysInPeriod:null;
        const dsoAvgDays=p.ar!=null&&prev?.ar!=null&&p.revenue!=null&&p.revenue>0?(((prev.ar+p.ar)/2)/p.revenue)*daysInPeriod:null;
        const dioDays=p.inventory!=null&&p.cogs!=null&&p.cogs>0?(p.inventory/p.cogs)*daysInPeriod:null;
        const dpoDays=p.ap!=null&&p.cogs!=null&&p.cogs>0?(p.ap/p.cogs)*daysInPeriod:null;
        const cccDays=dsoDays!=null&&dioDays!=null&&dpoDays!=null?dsoDays+dioDays-dpoDays:null;
        const prevCcc=i>0?cccList[i-1]:null;
        const cccChangeDays=cccDays!=null&&prevCcc!=null?cccDays-prevCcc:null;
        cccList.push(cccDays);
        const yoy=(cur,pre)=>cur!=null&&pre!=null&&Math.abs(pre)>1e-9?((cur-pre)/Math.abs(pre))*100:null;
        const revYoY=prev?yoy(p.revenue,prev.revenue):null;
        const niYoY=prev?yoy(p.netIncome,prev.netIncome):null;
        const ocfYoY=prev?yoy(p.ocf,prev.ocf):null;
        const arYoY=prev?yoy(p.ar,prev.ar):null;
        const invYoY=prev?yoy(p.inventory,prev.inventory):null;
        const arRevSpread=arYoY!=null&&revYoY!=null?arYoY-revYoY:null;
        const beginAssets=p.beginningAssets??(prev?.totalAssets!=null&&prev.totalAssets>0?prev.totalAssets:(i===0?topPriorAssets:null));
        let avgTotalAssets=null,accruals=null,sloanRatio=null,sloanPct=null,sloanEndingPct=null;
        if(p.netIncome!=null&&p.ocf!=null){
          accruals=p.netIncome-p.ocf;
          if(beginAssets!=null&&beginAssets>0&&p.totalAssets!=null&&p.totalAssets>0){
            avgTotalAssets=(beginAssets+p.totalAssets)/2;
            sloanRatio=accruals/avgTotalAssets;
            sloanPct=sloanRatio*100;
          }else if(p.totalAssets!=null&&p.totalAssets>0){
            sloanEndingPct=(accruals/p.totalAssets)*100;
          }
        }
        let beneish=null;
        if(prev){
          const gmOf=x=>x.revenue!=null&&x.revenue>0?(x.cogs!=null?(x.revenue-x.cogs)/x.revenue:(x.grossProfit!=null?x.grossProfit/x.revenue:null)):null;
          const gmCur=gmOf(p),gmPrev=gmOf(prev);
          const dsri=p.ar!=null&&prev.ar!=null&&p.revenue>0&&prev.revenue>0&&prev.ar>0?(p.ar/p.revenue)/(prev.ar/prev.revenue):null;
          const gmi=gmCur!=null&&gmPrev!=null&&Math.abs(gmCur)>1e-9?gmPrev/gmCur:null;
          let aqi=null;
          if(p.currentAssets!=null&&p.ppe!=null&&p.totalAssets>0&&prev.currentAssets!=null&&prev.ppe!=null&&prev.totalAssets>0){
            const aqCur=1-(p.currentAssets+p.ppe)/p.totalAssets;
            const aqPrev=1-(prev.currentAssets+prev.ppe)/prev.totalAssets;
            if(Math.abs(aqPrev)>1e-9)aqi=aqCur/aqPrev;
            else if(Math.abs(aqCur)<=1e-9)aqi=1;
          }
          const sgi=p.revenue!=null&&prev.revenue!=null&&prev.revenue>0?p.revenue/prev.revenue:null;
          let depi=null;
          if(p.depreciation!=null&&p.ppe!=null&&prev.depreciation!=null&&prev.ppe!=null){
            const depDenCur=p.depreciation+p.ppe,depDenPrev=prev.depreciation+prev.ppe;
            if(depDenCur>0&&depDenPrev>0){
              const rCur=p.depreciation/depDenCur,rPrev=prev.depreciation/depDenPrev;
              if(rCur>1e-9)depi=rPrev/rCur;
            }
          }
          const sgai=p.sga!=null&&prev.sga!=null&&p.revenue>0&&prev.revenue>0&&prev.sga>0?(p.sga/p.revenue)/(prev.sga/prev.revenue):null;
          let lvgi=null;
          if(p.totalAssets>0&&prev.totalAssets>0){
            let levCur=null,levPrev=null;
            if(p.currentLiabilities!=null&&p.longTermDebt!=null&&prev.currentLiabilities!=null&&prev.longTermDebt!=null){
              levCur=(p.currentLiabilities+p.longTermDebt)/p.totalAssets;
              levPrev=(prev.currentLiabilities+prev.longTermDebt)/prev.totalAssets;
            }else if(p.totalLiabilities!=null&&prev.totalLiabilities!=null){
              levCur=p.totalLiabilities/p.totalAssets;
              levPrev=prev.totalLiabilities/prev.totalAssets;
            }else if(p.totalDebt!=null&&prev.totalDebt!=null){
              levCur=p.totalDebt/p.totalAssets;
              levPrev=prev.totalDebt/prev.totalAssets;
            }
            if(levCur!=null&&levPrev!=null&&levPrev>1e-9)lvgi=levCur/levPrev;
          }
          const tata=p.netIncome!=null&&p.ocf!=null&&p.totalAssets>0?(p.netIncome-p.ocf)/p.totalAssets:null;
          if(finite(dsri)&&finite(gmi)&&finite(aqi)&&finite(sgi)&&finite(depi)&&finite(sgai)&&finite(lvgi)&&finite(tata)){
            const m8=-4.84+0.92*dsri+0.528*gmi+0.404*aqi+0.892*sgi+0.115*depi-0.172*sgai+4.679*tata-0.327*lvgi;
            const flag=m8>-1.78;
            beneish={
              model:"8-factor",mScore:roundSig(m8,5),threshold:-1.78,manipulationFlag:flag,
              verdict:flag?"Beneish M-Score > -1.78，盈余操纵统计风险偏高":"Beneish M-Score <= -1.78，未触发盈余操纵高危阈值",
              components:{dsri:roundSig(dsri,5),gmi:roundSig(gmi,5),aqi:roundSig(aqi,5),sgi:roundSig(sgi,5),depi:roundSig(depi,5),sgai:roundSig(sgai,5),lvgi:roundSig(lvgi,5),tata:roundSig(tata,5)}
            };
            if(flag)redFlags.push(`${p.label}: Beneish 8因子 M-Score = ${roundSig(m8,4)} > -1.78，盈余操纵统计风险偏高`);
          }else if(finite(dsri)&&finite(gmi)&&finite(aqi)&&finite(sgi)&&finite(depi)){
            const m5=-6.065+0.823*dsri+0.906*gmi+0.593*aqi+0.717*sgi+0.107*depi;
            const flag=m5>-1.78;
            beneish={
              model:"5-factor",mScore:roundSig(m5,5),threshold:-1.78,manipulationFlag:flag,
              verdict:flag?"Beneish 5因子 M-Score > -1.78，盈余操纵统计风险偏高":"Beneish 5因子 M-Score <= -1.78，未触发盈余操纵高危阈值",
              components:{dsri:roundSig(dsri,5),gmi:roundSig(gmi,5),aqi:roundSig(aqi,5),sgi:roundSig(sgi,5),depi:roundSig(depi,5),...(finite(sgai)?{sgai:roundSig(sgai,5)}:{}),...(finite(lvgi)?{lvgi:roundSig(lvgi,5)}:{}),...(finite(tata)?{tata:roundSig(tata,5)}:{})}
            };
            if(flag)redFlags.push(`${p.label}: Beneish 5因子 M-Score = ${roundSig(m5,4)} > -1.78，盈余操纵统计风险偏高`);
          }
        }
        let bsGap=null,bsBalanced=null;
        if(p.totalAssets!=null&&p.totalLiabilities!=null&&p.totalEquity!=null){
          bsGap=p.totalAssets-(p.totalLiabilities+p.totalEquity);
          bsBalanced=Math.abs(bsGap)<=1e-4*Math.max(1,Math.abs(p.totalAssets));
          if(!bsBalanced)redFlags.push(`${p.label}: 资产负债表恒等式不平（资产 ${roundSig(p.totalAssets,6)} ≠ 负债+权益 ${roundSig(p.totalLiabilities+p.totalEquity,6)}，差额 ${roundSig(bsGap,6)}）`);
        }
        const buybackToFcf=buybacksAbs!=null&&fcf!=null&&fcf>0?buybacksAbs/fcf:null;
        const buybackExceedsFcf=buybacksAbs!=null&&fcf!=null?buybacksAbs>fcf:null;
        const netDebt=p.totalDebt!=null&&p.cash!=null?p.totalDebt-p.cash:null;
        const netDebtToEbitda=netDebt!=null&&p.ebitda!=null&&Math.abs(p.ebitda)>1e-9?netDebt/p.ebitda:null;
        const interestCoverage=p.ebit!=null&&p.interestExpense!=null&&Math.abs(p.interestExpense)>1e-9?p.ebit/Math.abs(p.interestExpense):null;

        if(ocfToNi!=null&&ocfToNi<0.8)redFlags.push(`${p.label}: 净现比偏低（OCF/净利润 = ${roundSig(ocfToNi*100,4)}%）`);
        if(sbcAdjFcf!=null&&sbcAdjFcf<0)redFlags.push(`${p.label}: 剔除SBC后自由现金流转负（${roundSig(sbcAdjFcf,6)}）`);
        else if(fcf!=null&&fcf<0)redFlags.push(`${p.label}: 标准自由现金流为负（${roundSig(fcf,6)}）`);
        if(arRevSpread!=null&&arRevSpread>15)redFlags.push(`${p.label}: 应收账款增速显著快于营收（差值 +${roundSig(arRevSpread,4)}pct）`);
        if(sloanPct!=null&&sloanPct>5)redFlags.push(`${p.label}: 斯隆应计比率偏高（${roundSig(sloanPct,4)}% > 5%，盈利高度依赖应计项）`);
        if(buybackExceedsFcf)redFlags.push(`${p.label}: 股票回购（${roundSig(buybacksAbs,6)}）超过当期FCF（${roundSig(fcf,6)}），依赖存量现金或举债回购`);

        return {
          period:p.label,
          ...(p.revenue!=null?{revenue:roundSig(p.revenue,6)}:{}),
          ...(p.netIncome!=null?{netIncome:roundSig(p.netIncome,6)}:{}),
          ...(p.ocf!=null?{ocf:roundSig(p.ocf,6)}:{}),
          ...(capexAbs!=null?{capex:roundSig(capexAbs,6)}:{}),
          ...(ocfToNi!=null?{ocfToNetIncome:roundSig(ocfToNi,5),ocfToNetIncomePct:roundSig(ocfToNi*100,4)}:{}),
          ...(fcf!=null?{fcf:roundSig(fcf,6),fcfFormula:"OCF - |CapEx|"}:{}),
          ...(fcfToNi!=null?{fcfToNetIncomePct:roundSig(fcfToNi*100,4)}:{}),
          ...(fcf!=null&&p.revenue>0?{fcfMarginPct:roundSig((fcf/p.revenue)*100,4)}:{}),
          ...(sbcAbs!=null?{sbc:roundSig(sbcAbs,6)}:{}),
          ...(sbcAdjFcf!=null?{sbcAdjustedFcf:roundSig(sbcAdjFcf,6),fcfExSbc:roundSig(sbcAdjFcf,6)}:{}),
          ...(sbcAbs!=null&&p.ocf>0?{sbcToOcfPct:roundSig((sbcAbs/p.ocf)*100,4)}:{}),
          ...(sbcAbs!=null&&p.revenue>0?{sbcToRevenuePct:roundSig((sbcAbs/p.revenue)*100,4)}:{}),
          ...(buybacksAbs!=null?{buybacksCff:roundSig(buybacksAbs,6)}:{}),
          ...(divAbs!=null?{dividendsCff:roundSig(divAbs,6)}:{}),
          ...(buybacksAbs!=null||divAbs!=null?{capitalReturnCff:roundSig((buybacksAbs||0)+(divAbs||0),6)}:{}),
          ...(buybackToFcf!=null?{buybackToFcfRatio:roundSig(buybackToFcf,4)}:{}),
          ...(buybackExceedsFcf!=null?{buybackExceedsFcf}:{}),
          ...(dsoDays!=null?{dsoDays:roundSig(dsoDays,4)}:{}),
          ...(dsoAvgDays!=null?{dsoAvgDays:roundSig(dsoAvgDays,4)}:{}),
          ...(p.ar!=null&&p.revenue>0?{arToRevenuePct:roundSig((p.ar/p.revenue)*100,4)}:{}),
          ...(dioDays!=null?{dioDays:roundSig(dioDays,4)}:{}),
          ...(dpoDays!=null?{dpoDays:roundSig(dpoDays,4)}:{}),
          ...(cccDays!=null?{cccDays:roundSig(cccDays,4),cccFormula:"DSO + DIO - DPO"}:{}),
          ...(cccChangeDays!=null?{cccChangeDays:roundSig(cccChangeDays,4)}:{}),
          ...(revYoY!=null?{revenueYoYPct:roundSig(revYoY,4)}:{}),
          ...(niYoY!=null?{netIncomeYoYPct:roundSig(niYoY,4)}:{}),
          ...(ocfYoY!=null?{ocfYoYPct:roundSig(ocfYoY,4)}:{}),
          ...(arYoY!=null?{arYoYPct:roundSig(arYoY,4)}:{}),
          ...(invYoY!=null?{inventoryYoYPct:roundSig(invYoY,4)}:{}),
          ...(arRevSpread!=null?{arMinusRevGrowthSpreadPct:roundSig(arRevSpread,4)}:{}),
          ...(accruals!=null?{accruals:roundSig(accruals,6)}:{}),
          ...(avgTotalAssets!=null?{beginningAssets:roundSig(beginAssets,6),endingAssets:roundSig(p.totalAssets,6),avgTotalAssets:roundSig(avgTotalAssets,6),sloanAccrualRatio:roundSig(sloanRatio,6),sloanAccrualPct:roundSig(sloanPct,4),sloanFormula:`(${roundSig(p.netIncome,6)} - ${roundSig(p.ocf,6)}) / ((${roundSig(beginAssets,6)} + ${roundSig(p.totalAssets,6)}) / 2) = ${roundSig(sloanPct,4)}%`}:{}),
          ...(sloanEndingPct!=null?{endingAssetsOnly:true,sloanEndingBasisPct:roundSig(sloanEndingPct,4)}:{}),
          ...(beneish?{beneishMScore:beneish.mScore,beneish}:{}),
          ...(bsBalanced!=null?{balanceSheetBalanced:bsBalanced,balanceSheetGap:roundSig(bsGap,6)}:{}),
          ...(netDebt!=null?{netDebt:roundSig(netDebt,6)}:{}),
          ...(netDebtToEbitda!=null?{netDebtToEbitda:roundSig(netDebtToEbitda,4)}:{}),
          ...(interestCoverage!=null?{interestCoverage:roundSig(interestCoverage,4)}:{})
        };
      });
      return {
        kind:"forensic",
        unit:String(a.unit||""),
        daysInPeriod,
        accountingRules:"标准FCF = OCF - CapEx；SBC属非现金费用，编制经营现金流(OCF)时已在净利润基础上加回，若在OCF或FCF中再次加回SBC将构成重复/二次加回错误；真实经济口径自由现金流须扣除SBC（FCF_ex_SBC = FCF - SBC）；股票回购与分红属筹资活动现金流(CFF)，不计入FCF扣减项；斯隆应计比率严格采用期初期末平均总资产 (Assets_{t-1}+Assets_t)/2。",
        periods:analyzed,
        redFlags
      };
    }
    if(kind==="multiples"){
      const metric=numReq("metric");
      if(metric===0)throw Error("finance.multiples 的 metric 不能为 0。");
      const mType=String(a.multipleType||a.type||"").toLowerCase().trim();
      const peers=Array.isArray(a.peerMultiples)?a.peerMultiples.map(parseNum).filter(x=>finite(x)&&x>0).sort((x,y)=>x-y):[];
      let mult=a.multiple!=null?parseNum(a.multiple):NaN;
      let peerStats=null;
      if(peers.length){
        const mean=peers.reduce((s,v)=>s+v,0)/peers.length;
        const med=quantile(peers,0.5);
        peerStats={count:peers.length,min:roundSig(peers[0],4),median:roundSig(med,4),mean:roundSig(mean,4),max:roundSig(peers.at(-1),4)};
        if(!finite(mult))mult=med;
      }
      if(!finite(mult)||mult<=0)throw Error("finance.multiples 需要有效 multiple 或非空 peerMultiples 数组。");
      const hasBridge=a.netDebt!=null||a.debt!=null||a.totalDebt!=null||a.cash!=null||a.minorityInterest!=null||a.preferredStock!=null||a.nonOperatingAssets!=null;
      const netDebt=a.netDebt!=null?parseNum(a.netDebt):(parseNum(a.debt??a.totalDebt)||0)-(parseNum(a.cash)||0);
      const bridgeDeduction=(finite(netDebt)?netDebt:0)+(parseNum(a.minorityInterest??a.nonControllingInterest)||0)+(parseNum(a.preferredStock)||0)-(parseNum(a.nonOperatingAssets)||0);
      const basis=a.basis?String(a.basis).toLowerCase():(/^ev/.test(mType)?"ev":(["ps","pe","pb","p_s","p_e","p_b"].includes(mType)?"equity":(hasBridge?"ev":"equity")));
      const shares=a.shares!=null&&parseNum(a.shares)>0?parseNum(a.shares):null;
      const calcVal=m=>{
        const raw=metric*m;
        const ev=basis==="ev"?raw:(hasBridge?raw+bridgeDeduction:null);
        const eq=basis==="ev"?raw-bridgeDeduction:raw;
        return {multiple:roundSig(m,4),...(ev!=null?{enterpriseValue:roundSig(ev,6)}:{}),equityValue:roundSig(eq,6),...(shares?{pricePerShare:roundSig(eq/shares,5)}:{})};
      };
      const base=calcVal(mult);
      const claimed=a.claimedValuation!=null&&parseNum(a.claimedValuation)>0?parseNum(a.claimedValuation):null;
      return {
        kind:"multiples",multipleType:mType||basis,basis,metric:roundSig(metric,6),usedMultiple:roundSig(mult,4),
        ...(base.enterpriseValue!=null?{impliedEv:base.enterpriseValue}:{}),
        impliedEquityValue:base.equityValue,
        ...(base.pricePerShare!=null?{impliedPricePerShare:base.pricePerShare}:{}),
        ...(peerStats?{peerStats,peerRange:{low:calcVal(peerStats.min),median:calcVal(peerStats.median),high:calcVal(peerStats.max)}}:{}),
        ...(claimed?{claimedValuation:roundSig(claimed,6),claimedImpliedMultiple:roundSig(claimed/metric,4),gapVsImplied:roundSig(claimed-base.equityValue,6),overvaluationPct:base.equityValue?roundSig(((claimed-base.equityValue)/base.equityValue)*100,4):null}:{})
      };
    }
    if(kind==="bondportfolio"||kind==="bond_portfolio"){
      const rawPos=Array.isArray(a.positions)?a.positions:[];
      if(!rawPos.length)throw Error("finance.bondPortfolio 需要非空 positions 数组。");
      const unit=String(a.unit||"").trim();
      const getMv=p=>Number(p.marketValue??p.mv);
      const hasMv=rawPos.every(p=>finite(getMv(p))&&getMv(p)>=0);
      const sumMv=hasMv?rawPos.reduce((s,p)=>s+getMv(p),0):0;
      const totalValue=a.totalValue!=null&&finite(Number(a.totalValue))&&Number(a.totalValue)>0?Number(a.totalValue):(sumMv>0?sumMv:1);
      const sumW=rawPos.reduce((s,p)=>s+(finite(Number(p.weight))?Number(p.weight):0),0);
      const positions=rawPos.map((p,idx)=>{
        const mv=hasMv?getMv(p):totalValue*((Number(p.weight)||0)/(sumW>1.5?100:(sumW||1)));
        const w=totalValue>0?mv/totalValue:0;
        const modDur=Number(p.modDuration??p.modifiedDuration??p.duration);
        if(!finite(modDur))throw Error(`positions[${idx}] 缺少有效 modDuration。`);
        const conv=finite(Number(p.convexity))?Number(p.convexity):0;
        const yld=finite(Number(p.yield))?Number(p.yield):null;
        return {name:String(p.name||`资产${idx+1}`),bucket:p.bucket!=null?String(p.bucket):"",marketValue:mv,weight:w,modDuration:modDur,convexity:conv,yield:yld,dv01:mv*modDur*0.0001};
      });
      const wDur=positions.reduce((s,p)=>s+p.weight*p.modDuration,0);
      const wConv=positions.reduce((s,p)=>s+p.weight*p.convexity,0);
      const hasYld=positions.every(p=>p.yield!=null);
      const wYld=hasYld?positions.reduce((s,p)=>s+p.weight*p.yield,0):null;
      const dv01=totalValue*wDur*0.0001;
      const unitNote={};
      if(unit==="亿元"){unitNote.dv01WanYuan=roundSig(dv01*10000,6);unitNote.dv01Yuan=roundSig(dv01*1e8,8);}
      else if(unit==="百万元"){unitNote.dv01WanYuan=roundSig(dv01*100,6);unitNote.dv01Yuan=roundSig(dv01*1e6,8);}
      else if(unit==="万元"){unitNote.dv01Yuan=roundSig(dv01*10000,8);}

      const scenarios=Array.isArray(a.scenarios)?a.scenarios.map((sc,si)=>{
        const shifts=Array.isArray(sc.shiftsBps)
          ? sc.shiftsBps.map(Number)
          : (sc.shiftsBps&&typeof sc.shiftsBps==="object")
            ? positions.map(p=>Number(sc.shiftsBps[p.bucket]??sc.shiftsBps[p.name]??sc.parallelShiftBps??sc.shiftBps??0))
            : positions.map(()=>Number(sc.parallelShiftBps??sc.shiftBps??0));
        let durPnl=0,convPnl=0;
        const byPos=positions.map((p,pi)=>{
          const dy=(Number(shifts[pi])||0)*0.0001;
          const dP=-p.modDuration*dy*p.marketValue;
          const cP=0.5*p.convexity*dy*dy*p.marketValue;
          durPnl+=dP;convPnl+=cP;
          return {
            name:p.name,marketValue:roundSig(p.marketValue,6),modDuration:p.modDuration,convexity:p.convexity,
            shiftBps:Number(shifts[pi])||0,durationPnl:roundSig(dP,6),convexityPnl:roundSig(cP,6),
            pnl:roundSig(dP+cP,6),...(unit==="亿元"?{pnlWanYuan:roundSig((dP+cP)*10000,6)}:{}),
            pctChange:roundSig(((-p.modDuration*dy+0.5*p.convexity*dy*dy)*100),4)
          };
        });
        const totalPnl=durPnl+convPnl;
        return {
          name:String(sc.name||`情景${si+1}`),
          durationPnl:roundSig(durPnl,6),convexityPnl:roundSig(convPnl,6),totalPnl:roundSig(totalPnl,6),
          ...(unit==="亿元"?{totalPnlWanYuan:roundSig(totalPnl*10000,6)}:{}),
          pctChange:roundSig((totalPnl/totalValue)*100,4),
          byPosition:byPos
        };
      }):undefined;

      let hedge;
      if(a.hedgeFuture&&typeof a.hedgeFuture==="object"){
        const hf=a.hedgeFuture;
        let futDv01=finite(Number(hf.futureDv01))?Number(hf.futureDv01):NaN;
        let perContractNotionalYuan=null,ctdPxUsed=null,ctdDurUsed=null,cfUsed=null;
        if(!finite(futDv01)){
          const px=Number(hf.ctdPrice??hf.price??100);
          let mult=Number(hf.multiplier);
          if(!finite(mult)||mult<=0){
            const rawFace=Number(hf.contractFace??hf.notional??hf.faceValue);
            if(finite(rawFace)&&rawFace>0){
              const faceUnit=String(hf.unit||"").trim();
              let faceYuan;
              if(faceUnit==="亿元")faceYuan=rawFace*1e8;
              else if(faceUnit==="百万元")faceYuan=rawFace*1e6;
              else if(faceUnit==="万元")faceYuan=rawFace*1e4;
              else if(rawFace<=500)faceYuan=rawFace*1e4; // Standard CFFEX treasury future face value expressed in 万元 (e.g. 100万元 = 1,000,000元)
              else faceYuan=rawFace;
              perContractNotionalYuan=faceYuan;
              mult=faceYuan/100;
            }else{
              perContractNotionalYuan=1000000;
              mult=10000;
            }
          }else{
            perContractNotionalYuan=mult*100;
          }
          const ctdDur=Number(hf.ctdModDuration??hf.ctdDuration??hf.modDuration??hf.duration);
          const cf=Number(hf.conversionFactor??hf.cf??1);
          if(!finite(px)||!finite(ctdDur)||cf<=0)throw Error("hedgeFuture 需要 price/ctdPrice、ctdModDuration（及 contractFace/multiplier、conversionFactor）或直接提供 futureDv01。");
          ctdPxUsed=px;ctdDurUsed=ctdDur;cfUsed=cf;
          // Per-contract DV01 in Yuan: (CTD clean/dirty price / 100) * contractFaceYuan * ctdModDuration * 0.0001 / CF
          futDv01=(px*mult*ctdDur*0.0001)/cf;
        }
        const portDv01Yuan=unit==="亿元"?dv01*1e8:unit==="百万元"?dv01*1e6:unit==="万元"?dv01*1e4:dv01;
        const baseDv01=hf.dv01SameUnit?dv01:portDv01Yuan;
        let targetHedgeDv01=baseDv01;
        let targetDurationUsed=null;
        if(hf.targetDv01Yuan!=null&&finite(Number(hf.targetDv01Yuan))){
          targetHedgeDv01=Number(hf.targetDv01Yuan);
        }else if(hf.targetDuration!=null&&finite(Number(hf.targetDuration))){
          targetDurationUsed=Number(hf.targetDuration);
          const deltaDur=wDur-targetDurationUsed;
          targetHedgeDv01=wDur>0?baseDv01*(deltaDur/wDur):0;
        }else if(hf.hedgeRatio!=null&&finite(Number(hf.hedgeRatio))){
          const hr=Number(hf.hedgeRatio);
          targetHedgeDv01=baseDv01*(hr>1.5?hr/100:hr);
        }
        const contractsExact=targetHedgeDv01/futDv01;
        const contractsRounded=Math.round(Math.abs(contractsExact));
        const hedgeSign=contractsExact>=0?-1:1;
        const hedgedDv01Yuan=portDv01Yuan+hedgeSign*contractsRounded*futDv01;
        const hedgedDv01WanYuan=hedgedDv01Yuan/10000;
        const targetResidualDv01Yuan=portDv01Yuan-targetHedgeDv01;
        const targetResidualDv01WanYuan=targetResidualDv01Yuan/10000;
        const roundingDevDv01WanYuan=hedgedDv01WanYuan-targetResidualDv01WanYuan;
        const totalValueYuan=unit==="亿元"?totalValue*1e8:unit==="百万元"?totalValue*1e6:unit==="万元"?totalValue*1e4:totalValue;
        const postHedgeDur=totalValueYuan>0?hedgedDv01Yuan/(totalValueYuan*0.0001):null;
        const hedgedScenarios=Array.isArray(scenarios)?scenarios.map((sc,si)=>{
          const rawSc=a.scenarios?.[si]||{};
          const rfShiftBps=finite(Number(rawSc.parallelShiftBps??rawSc.shiftBps))?Number(rawSc.parallelShiftBps??rawSc.shiftBps):(sc.byPosition?.[0]?.shiftBps||0);
          // Short futures gains when risk-free yield rises (+rfShiftBps > 0)
          const futPnlYuan=(-hedgeSign)*contractsRounded*futDv01*rfShiftBps;
          const futPnlWanYuan=futPnlYuan/10000;
          const portPnlWanYuan=sc.totalPnlWanYuan!=null?sc.totalPnlWanYuan:(unit==="万元"?sc.totalPnl:(unit==="百万元"?sc.totalPnl*100:sc.totalPnl/10000));
          const netPnlWanYuan=portPnlWanYuan+futPnlWanYuan;
          const netPct=totalValueYuan>0?(netPnlWanYuan*10000/totalValueYuan)*100:null;
          return {
            name:sc.name,rfShiftBps,
            portfolioPnlWanYuan:roundSig(portPnlWanYuan,6),
            futuresPnlWanYuan:roundSig(futPnlWanYuan,6),
            netHedgedPnlWanYuan:roundSig(netPnlWanYuan,6),
            ...(netPct!=null?{netHedgedReturnPct:roundSig(netPct,4)}:{})
          };
        }):undefined;
        hedge={
          direction:contractsExact>=0?"卖出(做空)国债期货":"买入(做多)国债期货",
          portfolioDv01Yuan:roundSig(portDv01Yuan,6),
          portfolioDv01WanYuan:roundSig(portDv01Yuan/10000,6),
          ...(targetDurationUsed!=null?{currentDuration:roundSig(wDur,5),targetDuration:targetDurationUsed,durationToHedge:roundSig(wDur-targetDurationUsed,5)}:{}),
          targetHedgeDv01Yuan:roundSig(Math.abs(targetHedgeDv01),6),
          targetHedgeDv01WanYuan:roundSig(Math.abs(targetHedgeDv01)/10000,6),
          ...(perContractNotionalYuan!=null?{perContractNotionalYuan}:{}),
          futureDv01Yuan:roundSig(futDv01,6),
          futureDv01WanYuan:roundSig(futDv01/10000,6),
          ...(ctdPxUsed!=null?{formula:`单手期货DV01 = (${ctdPxUsed}/100) × ${perContractNotionalYuan}元 × ${ctdDurUsed} × 0.0001 / ${cfUsed} = ${roundSig(futDv01,6)} 元/bp；对冲手数 = ${roundSig(Math.abs(targetHedgeDv01),6)} / ${roundSig(futDv01,6)} = ${roundSig(Math.abs(contractsExact),5)} 手`}:{}),
          contractsExact:roundSig(Math.abs(contractsExact),5),
          contractsRounded,
          ...(postHedgeDur!=null?{postHedgeDuration:roundSig(postHedgeDur,5)}:{}),
          postHedgeDv01Yuan:roundSig(hedgedDv01Yuan,6),
          postHedgeDv01WanYuan:roundSig(hedgedDv01WanYuan,6),
          targetResidualDv01WanYuan:roundSig(targetResidualDv01WanYuan,6),
          roundingDeviationVsTargetDv01WanYuan:roundSig(roundingDevDv01WanYuan,6),
          residualNote:`取整对冲 ${contractsRounded} 手后，组合残余总 DV01 = ${roundSig(hedgedDv01WanYuan,5)} 万元/bp（目标残余 DV01 = ${roundSig(targetResidualDv01WanYuan,5)} 万元/bp，因手数取整产生的偏离仅 ${roundSig(roundingDevDv01WanYuan,4)} 万元/bp——切勿把取整偏离误称为组合残余 DV01！）`,
          ...(hedgedScenarios?{hedgedScenarios}:{})
        };
      }
      const posDv01Mult=unit==="亿元"?10000:(unit==="百万元"?100:(unit==="万元"?1:null));
      const posDv01YuanMult=unit==="亿元"?1e8:(unit==="百万元"?1e6:(unit==="万元"?1e4:null));
      return {
        kind:"bondPortfolio",totalValue:roundSig(totalValue,6),...(unit?{unit}:{}),
        weightedModDuration:roundSig(wDur,5),weightedConvexity:roundSig(wConv,5),
        ...(wYld!=null?{weightedYieldPct:roundSig(wYld*100,4)}:{}),
        dv01:roundSig(dv01,6),...unitNote,
        positions:positions.map(p=>({
          name:p.name,weightPct:roundSig(p.weight*100,4),marketValue:roundSig(p.marketValue,6),
          modDuration:p.modDuration,convexity:p.convexity,dv01:roundSig(p.dv01,6),
          ...(posDv01Mult!=null?{dv01WanYuan:roundSig(p.dv01*posDv01Mult,6)}:{}),
          ...(posDv01YuanMult!=null?{dv01Yuan:roundSig(p.dv01*posDv01YuanMult,8)}:{})
        })),
        ...(scenarios?{scenarios}:{}),
        ...(hedge?{hedge}:{})
      };
    }
    if(kind==="strategy"){
      const refSpot=Number(a.spot??a.entryPrice??a.stock?.entryPrice??0);
      const stock=a.stock&&typeof a.stock==="object"
        ? a.stock
        : (a.notional!=null&&refSpot>0
          ? {entryPrice:refSpot,value:Number(a.notional),side:a.stockSide||"long"}
          : (a.stockQty!=null&&refSpot>0?{entryPrice:refSpot,qty:a.stockQty,side:a.stockSide||"long"}:null));
      let stockQty=0,stockEntry=0,stockSign=1;
      if(stock){
        stockEntry=Number(stock.entryPrice??refSpot);
        const val=Number(stock.value??stock.notional);
        stockQty=stock.qty!=null?Number(stock.qty):(finite(val)&&stockEntry>0?val/stockEntry:NaN);
        stockSign=String(stock.side||"long").toLowerCase()==="short"?-1:1;
        if(!finite(stockQty)||!finite(stockEntry)||stockQty<=0||stockEntry<=0)throw Error("strategy.stock 需要有效 entryPrice/spot 与 qty（或 value/notional）。");
      }
      const baseSpot=stockEntry||refSpot;
      const exposureNotional=stock?stockEntry*stockQty:(a.notional!=null&&finite(parseNum(a.notional))?parseNum(a.notional):0);
      const pctToAbs=(val,pct)=>{
        if(val!=null&&finite(parseNum(val)))return parseNum(val);
        if(pct!=null&&baseSpot>0){
          if(typeof pct==="string"&&/%|％/.test(pct)){
            const p=parsePctPoints(pct);
            return finite(p)?baseSpot*(p/100):NaN;
          }
          const p=parseNum(pct);
          if(finite(p))return baseSpot*(p>2.5?p/100:p);
        }
        return NaN;
      };
      const rawLegs=Array.isArray(a.legs)?a.legs:[];
      if(!stock&&!rawLegs.length)throw Error("finance.strategy 需要 stock/notional 或至少一条期权腿 legs。");
      const legs=rawLegs.map((l,idx)=>{
        const type=String(l.type||"").toLowerCase();
        if(type!=="call"&&type!=="put")throw Error(`legs[${idx}].type 须为 call 或 put。`);
        const sign=String(l.side||"long").toLowerCase()==="short"?-1:1;
        const strike=pctToAbs(l.strike,l.strikePct);
        let premium=l.premium!=null?parseNum(l.premium):NaN;
        if(!finite(premium)&&l.premiumPct!=null&&baseSpot>0){
          const pp=parsePctPoints(l.premiumPct);
          // premiumPct is strictly expressed in percentage points (e.g. 0.9 => 0.9% of spot, 2 => 2% of spot)
          if(finite(pp))premium=baseSpot*(pp/100);
        }else if(!finite(premium)&&l.premiumRate!=null&&baseSpot>0){
          const pr=parseRate(l.premiumRate);
          if(finite(pr))premium=baseSpot*pr;
        }
        if(!finite(premium))premium=0;
        const qty=l.qty!=null?parseNum(l.qty):(l.notional!=null&&baseSpot>0?parseNum(l.notional)/baseSpot:(stockQty||1));
        if(!finite(strike)||!finite(premium)||!finite(qty)||strike<0||qty<=0)throw Error(`legs[${idx}] 参数无效（请提供 strike/strikePct 与 premium/premiumPct）。`);
        return {type,sign,side:sign>0?"long":"short",strike:roundSig(strike,6),premium:roundSig(premium,6),...(baseSpot>0?{premiumPctOfSpot:roundSig((premium/baseSpot)*100,4)}:{}),qty};
      });
      const evalSpot=S=>{
        const stockPnl=stock?stockSign*stockQty*(S-stockEntry):0;
        let optPnl=0;
        const legBreakdown=legs.map(l=>{
          const intrinsic=l.type==="call"?Math.max(0,S-l.strike):Math.max(0,l.strike-S);
          const pnl=l.sign*l.qty*(intrinsic-l.premium);
          optPnl+=pnl;
          return roundSig(pnl,6);
        });
        const net=stockPnl+optPnl;
        const retPct=exposureNotional>0?roundSig((net/exposureNotional)*100,4):null;
        return {spot:roundSig(S,5),stockPnl:roundSig(stockPnl,6),optionsPnl:roundSig(optPnl,6),netPnl:roundSig(net,6),...(retPct!=null?{returnPct:retPct,returnOnNotionalPct:retPct}:{}),legBreakdown};
      };
      const critSet=new Set([0]);
      if(stock)critSet.add(stockEntry);
      for(const l of legs)critSet.add(l.strike);
      const critSpots=[...critSet].sort((x,y)=>x-y);
      const maxK=critSpots.at(-1)||100;
      // Slope as S -> +infinity: stock + calls (puts are 0 above maxK)
      const slopeInf=(stock?stockSign*stockQty:0)+legs.filter(l=>l.type==="call").reduce((s,l)=>s+l.sign*l.qty,0);
      const critVals=critSpots.map(evalSpot);
      let minRec=critVals[0],maxRec=critVals[0];
      for(const r of critVals){if(r.netPnl<minRec.netPnl)minRec=r;if(r.netPnl>maxRec.netPnl)maxRec=r;}
      const maxLossUnlimited=slopeInf<-1e-9;
      const maxProfitUnlimited=slopeInf>1e-9;
      // Exact breakevens across piecewise linear segments
      const breakevens=[];
      for(let i=0;i<critVals.length-1;i++){
        const a0=critVals[i],a1=critVals[i+1];
        if(Math.abs(a0.netPnl)<1e-9){if(!breakevens.some(b=>Math.abs(b-a0.spot)<1e-4))breakevens.push(a0.spot);}
        if(a0.netPnl*a1.netPnl<0){
          const be=a0.spot+(a1.spot-a0.spot)*(-a0.netPnl/(a1.netPnl-a0.netPnl));
          breakevens.push(roundSig(be,5));
        }
      }
      const lastC=critVals.at(-1);
      if(Math.abs(lastC.netPnl)<1e-9&&!breakevens.some(b=>Math.abs(b-lastC.spot)<1e-4))breakevens.push(lastC.spot);
      if(Math.abs(slopeInf)>1e-9 && lastC.netPnl*slopeInf<0){
        const be=lastC.spot+(-lastC.netPnl/slopeInf);
        if(be>lastC.spot)breakevens.push(roundSig(be,5));
      }
      const netPremiumCashflow=legs.reduce((s,l)=>s+(-l.sign)*l.qty*l.premium,0);
      const extraSpots=Array.isArray(a.testSpots)?a.testSpots.map(parseNum).filter(x=>finite(x)&&x>=0):[maxK*0.7,maxK*0.85,maxK*1.15,maxK*1.3];
      const allSpots=[...new Set([...critSpots,...extraSpots])].sort((x,y)=>x-y);
      const maxLossVal=maxLossUnlimited?"无限":roundSig(Math.max(0,-minRec.netPnl),6);
      const maxProfitVal=maxProfitUnlimited?"无限":roundSig(Math.max(0,maxRec.netPnl),6);
      const hasLongPutFloor=Boolean(stock&&stockSign>0&&legs.some(l=>l.type==="put"&&l.sign>0));
      const maxLossNote=hasLongPutFloor&&typeof maxLossVal==="number"
        ?`看跌期权已锁定现货下行底线，组合最大可能亏损严格封顶于 ${maxLossVal}${exposureNotional>0?`（占名义本金 ${roundSig((maxLossVal/exposureNotional)*100,4)}%）`:""}，绝不可将现货归零损失与权利金相加！`
        :undefined;
      return {
        kind:"strategy",
        ...(exposureNotional>0?{notional:roundSig(exposureNotional,6)}:{}),
        legs:legs.map(l=>({type:l.type,side:l.side,strike:l.strike,premium:l.premium,...(l.premiumPctOfSpot!=null?{premiumPctOfSpot:l.premiumPctOfSpot}:{}),qty:roundSig(l.qty,6)})),
        netPremiumCashflow:roundSig(netPremiumCashflow,6),
        ...(exposureNotional>0?{netPremiumPct:roundSig((netPremiumCashflow/exposureNotional)*100,4)}:{}),
        maxLoss:maxLossVal,
        ...(exposureNotional>0&&typeof maxLossVal==="number"?{maxLossPct:roundSig((maxLossVal/exposureNotional)*100,4)}:{}),
        worstNetPnl:maxLossUnlimited?"无限亏损":minRec.netPnl,
        ...(exposureNotional>0&&!maxLossUnlimited?{worstNetPnlPct:roundSig((minRec.netPnl/exposureNotional)*100,4)}:{}),
        worstSpot:maxLossUnlimited?"S→∞":minRec.spot,
        maxProfit:maxProfitVal,
        ...(exposureNotional>0&&typeof maxProfitVal==="number"?{maxProfitPct:roundSig((maxProfitVal/exposureNotional)*100,4)}:{}),
        bestNetPnl:maxProfitUnlimited?"无限盈利":maxRec.netPnl,
        ...(exposureNotional>0&&!maxProfitUnlimited?{bestNetPnlPct:roundSig((maxRec.netPnl/exposureNotional)*100,4)}:{}),
        bestSpot:maxProfitUnlimited?"S→∞":maxRec.spot,
        ...(maxLossNote?{payoffSanityNote:maxLossNote}:{}),
        breakevens:breakevens.sort((x,y)=>x-y),
        payoffTable:allSpots.map(evalSpot)
      };
    }
    if(kind==="ma"){
      const aNI=numReq("acquirerNetIncome"),aSh=numReq("acquirerShares");
      const tNI=numReq("targetNetIncome");
      if(aSh<=0)throw Error("acquirerShares 须大于 0。");
      const aEps=aNI/aSh;
      const aPrice=a.acquirerPrice!=null?Number(a.acquirerPrice):(a.acquirerPE!=null?Number(a.acquirerPE)*aEps:NaN);
      if(!finite(aPrice)||aPrice<=0)throw Error("finance.ma 需要 acquirerPrice 或 acquirerPE。");
      const aPE=aPrice/aEps;
      const rawOffer=a.offerValue??a.purchasePrice??a.totalConsideration??a.dealValue??a.enterpriseOfferValue??a.acquisitionPrice;
      const offerValue=rawOffer!=null?parseNum(rawOffer):(finite(parseNum(a.offerPrice))&&finite(parseNum(a.targetShares))?parseNum(a.offerPrice)*parseNum(a.targetShares):NaN);
      if(!finite(offerValue)||offerValue<=0)throw Error("finance.ma 需要 offerValue（或 totalConsideration / purchasePrice / offerPrice 与 targetShares）。");
      let stockAmt=a.stockAmount!=null?Number(a.stockAmount):NaN;
      let cashAmt=a.cashAmount!=null?Number(a.cashAmount):NaN;
      let debtAmt=a.debtAmount!=null?Number(a.debtAmount):NaN;
      if(!finite(stockAmt)&&!finite(cashAmt)&&!finite(debtAmt)){
        const sP=Number(a.stockPct||0),cP=Number(a.cashPct||0),dP=Number(a.debtPct||0);
        const norm=(sP+cP+dP)>1.5?100:1;
        stockAmt=offerValue*(sP/norm);cashAmt=offerValue*(cP/norm);debtAmt=offerValue*(dP/norm);
      }else{stockAmt=finite(stockAmt)?stockAmt:0;cashAmt=finite(cashAmt)?cashAmt:0;debtAmt=finite(debtAmt)?debtAmt:0;}
      const pMaRate=makeRateParser(a.cashRate,a.debtRate,a.taxRate);
      const rawTax=a.taxRate!=null?pMaRate(a.taxRate):0.25;
      const tax=finite(rawTax)?(rawTax>1&&rawTax<=100?rawTax/100:rawTax):0.25;
      const cashRate=finite(pMaRate(a.cashRate))?pMaRate(a.cashRate):0;
      const debtRate=finite(pMaRate(a.debtRate))?pMaRate(a.debtRate):0;
      const synPre=finite(parseNum(a.preTaxSynergy))?parseNum(a.preTaxSynergy):0;
      const newShares=stockAmt/aPrice;
      const pfShares=aSh+newShares;
      const afterTaxCashCost=cashAmt*cashRate*(1-tax);
      const afterTaxDebtCost=debtAmt*debtRate*(1-tax);
      const totalFinCost=afterTaxCashCost+afterTaxDebtCost;
      const nonStockAmt=cashAmt+debtAmt;
      const nonStockCostRate=nonStockAmt>0?totalFinCost/nonStockAmt:0;
      const stockEarningsYield=aEps/aPrice;
      const overallBlendedCostRate=(stockAmt*stockEarningsYield+totalFinCost)/offerValue;
      const pfNIBeforePpa=aNI+tNI-totalFinCost+synPre*(1-tax);
      // Institutional PPA & Goodwill (ASC 805 / IFRS 3)
      const rawTgtBookEq=a.targetBookEquity??a.targetBookValue??a.targetNetAssets??a.targetEquityBook;
      const tgtBookEq=rawTgtBookEq!=null?parseNum(rawTgtBookEq):NaN;
      const rawIntangWu=a.intangibleWriteUp??a.intangibleWriteup??a.identifiableIntangibles;
      const rawPpeWu=a.ppeWriteUp??a.ppeWriteup??a.fixedAssetWriteUp??a.tangibleWriteUp;
      const rawDtlRate=a.deferredTaxRate??a.dtlRate;
      const includePpaAmort=Boolean(a.includePpaAmort);
      const hasPpaInputs=finite(tgtBookEq)||rawIntangWu!=null||rawPpeWu!=null||rawDtlRate!=null||includePpaAmort;
      let ppa=null;
      let annualAfterTaxPpaAmort=0,annualIntangAmort=0,annualPpeDep=0,intangLife=10,ppeLife=10;
      if(hasPpaInputs){
        const intangWu=Math.max(0,finite(parseNum(rawIntangWu))?parseNum(rawIntangWu):0);
        const ppeWu=Math.max(0,finite(parseNum(rawPpeWu))?parseNum(rawPpeWu):0);
        const identWu=intangWu+ppeWu;
        const parsedDtl=rawDtlRate!=null
          ? (typeof rawDtlRate==="string"&&/%|％/.test(rawDtlRate)?parseRate(rawDtlRate):(finite(parseNum(rawDtlRate))?(parseNum(rawDtlRate)>1&&parseNum(rawDtlRate)<=100?parseNum(rawDtlRate)/100:parseNum(rawDtlRate)):tax))
          : tax;
        const dtlRate=finite(parsedDtl)&&parsedDtl>=0?parsedDtl:tax;
        const dtl=identWu*dtlRate;
        const excessPP=finite(tgtBookEq)?offerValue-tgtBookEq:null;
        const goodwill=finite(tgtBookEq)?(offerValue-tgtBookEq-identWu+dtl):null;
        const rawILife=parseNum(a.intangibleLife??a.intangibleUsefulLife);
        const rawPLife=parseNum(a.ppeLife??a.ppeUsefulLife);
        intangLife=finite(rawILife)&&rawILife>0?rawILife:10;
        ppeLife=finite(rawPLife)&&rawPLife>0?rawPLife:10;
        annualIntangAmort=intangWu>0?intangWu/intangLife:0;
        annualPpeDep=ppeWu>0?ppeWu/ppeLife:0;
        const annualPreTaxPpaAmort=annualIntangAmort+annualPpeDep;
        annualAfterTaxPpaAmort=annualPreTaxPpaAmort*(1-tax);
        ppa={
          ...(finite(tgtBookEq)?{targetBookEquity:roundSig(tgtBookEq,6),excessPurchasePrice:roundSig(excessPP,6)}:{}),
          intangibleWriteUp:roundSig(intangWu,6),
          ppeWriteUp:roundSig(ppeWu,6),
          identifiableWriteUps:roundSig(identWu,6),
          deferredTaxRatePct:roundSig(dtlRate*100,4),
          deferredTaxLiability:roundSig(dtl,6),
          ...(goodwill!=null?{goodwill:roundSig(goodwill,6)}:{}),
          ...(goodwill!=null&&goodwill<0?{bargainPurchaseGain:roundSig(-goodwill,6),bargainPurchaseNote:"商誉测算为负值，按 ASC 805 / IFRS 3 确认为廉价购买利得(Bargain Purchase Gain)，资产负债表商誉列报为 0。"}:{}),
          intangibleLifeYears:intangLife,
          ppeLifeYears:ppeLife,
          annualIntangibleAmort:roundSig(annualIntangAmort,6),
          annualPpeDep:roundSig(annualPpeDep,6),
          annualPreTaxPpaAmort:roundSig(annualPreTaxPpaAmort,6),
          annualAfterTaxPpaAmort:roundSig(annualAfterTaxPpaAmort,6),
          includedInProForma:includePpaAmort
        };
      }
      const appliedPpaDrag=includePpaAmort?annualAfterTaxPpaAmort:0;
      const pfNI=pfNIBeforePpa-appliedPpaDrag;
      const pfEps=pfNI/pfShares;
      const epsDiff=pfEps-aEps;
      const epsPct=(epsDiff/Math.abs(aEps))*100;
      if(ppa){
        if(includePpaAmort){
          ppa.proFormaNetIncomeBeforePpaAmort=roundSig(pfNIBeforePpa,6);
          ppa.proFormaEpsBeforePpaAmort=roundSig(pfNIBeforePpa/pfShares,5);
        }else{
          ppa.proFormaNetIncomeWithPpaAmort=roundSig(pfNIBeforePpa-annualAfterTaxPpaAmort,6);
          ppa.proFormaEpsWithPpaAmort=roundSig((pfNIBeforePpa-annualAfterTaxPpaAmort)/pfShares,5);
          ppa.epsImpactOfPpaAmort=roundSig(-annualAfterTaxPpaAmort/pfShares,5);
        }
      }
      const targetReqNI=aEps*pfShares-aNI;
      const breakevenAfterTaxSyn=targetReqNI-(tNI-totalFinCost-appliedPpaDrag);
      const totalBreakevenPreTaxSyn=(1-tax)>0?breakevenAfterTaxSyn/(1-tax):null;
      const incrementalPreTaxSyn=totalBreakevenPreTaxSyn!=null?Math.max(0,totalBreakevenPreTaxSyn-synPre):null;
      // Contribution Analysis (Revenue / EBITDA / Net Income vs Pro Forma Ownership)
      const aRev=parseNum(a.acquirerRevenue),tRev=parseNum(a.targetRevenue);
      const aEbitda=parseNum(a.acquirerEbitda),tEbitda=parseNum(a.targetEbitda);
      const hasRev=finite(aRev)&&finite(tRev),hasEbitda=finite(aEbitda)&&finite(tEbitda);
      let contributionAnalysis=null;
      if(hasRev||hasEbitda||Boolean(a.includeContribution)){
        const acqOwnPct=(aSh/pfShares)*100;
        const tgtOwnPct=(newShares/pfShares)*100;
        const stockConsidPct=(stockAmt/offerValue)*100;
        const mkContrib=(acqVal,tgtVal)=>{
          const comb=acqVal+tgtVal;
          const validShare=Math.abs(comb)>1e-12&&acqVal>=0&&tgtVal>=0;
          const aShare=validShare?(acqVal/comb)*100:null;
          const tShare=validShare?(tgtVal/comb)*100:null;
          return {
            acquirer:roundSig(acqVal,6),
            target:roundSig(tgtVal,6),
            combined:roundSig(comb,6),
            ...(aShare!=null?{acquirerSharePct:roundSig(aShare,4),targetSharePct:roundSig(tShare,4),targetOwnershipMinusSharePct:roundSig(tgtOwnPct-tShare,4)}:{}),
            ...(!validShare?{note:"存在负值或合计为零，财务贡献占比不具备直接比例可比性。"}:{})
          };
        };
        const cMetrics={};
        if(hasRev)cMetrics.revenue=mkContrib(aRev,tRev);
        if(hasEbitda)cMetrics.ebitda=mkContrib(aEbitda,tEbitda);
        cMetrics.netIncome=mkContrib(aNI,tNI);
        const refEntry=cMetrics.netIncome?.targetSharePct!=null?{k:"净利润",row:cMetrics.netIncome}:(cMetrics.ebitda?.targetSharePct!=null?{k:"EBITDA",row:cMetrics.ebitda}:(cMetrics.revenue?.targetSharePct!=null?{k:"营收",row:cMetrics.revenue}:null));
        let valueTransferFlag="balanced",valueTransferAssessment="";
        if(stockAmt<=1e-9){
          valueTransferFlag="cash_or_debt_only";
          valueTransferAssessment=`本次交易为 100% 现金/债务对价，标的股东备考持股比例为 0%（不参与合并后股权分成，由收购方独享全部合并后盈利与协同）。`;
        }else if(refEntry){
          const diff=refEntry.row.targetOwnershipMinusSharePct;
          const mixNote=stockConsidPct<99.5?`（注意：对价中仅 ${roundSig(stockConsidPct,2)}% 为换股，其余 ${roundSig(100-stockConsidPct,2)}% 以现金/债务支付，应结合非股权对价一并评估总价值分配）`:"";
          if(diff>1.0){
            valueTransferFlag="favors_target";
            valueTransferAssessment=`标的股东获得 ${roundSig(tgtOwnPct,2)}% 备考股权，高于其 ${refEntry.k} 贡献占比 ${refEntry.row.targetSharePct}%（溢价差 +${roundSig(diff,2)} pct），换股比例向标的方倾斜${mixNote}。`;
          }else if(diff<-1.0){
            valueTransferFlag="favors_acquirer";
            valueTransferAssessment=`标的股东获得 ${roundSig(tgtOwnPct,2)}% 备考股权，低于其 ${refEntry.k} 贡献占比 ${refEntry.row.targetSharePct}%（差额 ${roundSig(diff,2)} pct），有利于收购方原股东保留更多盈利贡献${mixNote}。`;
          }else{
            valueTransferFlag="balanced";
            valueTransferAssessment=`标的股东备考持股 ${roundSig(tgtOwnPct,2)}% 与其 ${refEntry.k} 贡献占比 ${refEntry.row.targetSharePct}% 基本匹配（差额 ${roundSig(diff,2)} pct）${mixNote}。`;
          }
        }else{
          valueTransferAssessment=`备考持股：收购方原股东 ${roundSig(acqOwnPct,2)}%，标的股东 ${roundSig(tgtOwnPct,2)}%。`;
        }
        contributionAnalysis={
          proFormaOwnership:{
            acquirerShares:roundSig(aSh,6),
            targetNewShares:roundSig(newShares,6),
            proFormaShares:roundSig(pfShares,6),
            acquirerOwnershipPct:roundSig(acqOwnPct,4),
            targetOwnershipPct:roundSig(tgtOwnPct,4),
            stockConsiderationPct:roundSig(stockConsidPct,4)
          },
          metrics:cMetrics,
          valueTransferFlag,
          valueTransferAssessment
        };
      }
      // Multi-Year Synergy Phase-In Schedule
      const rawPhase=Array.isArray(a.synergyPhaseIn)&&a.synergyPhaseIn.length?a.synergyPhaseIn:(Array.isArray(a.synergyRamp)&&a.synergyRamp.length?a.synergyRamp:null);
      let multiYearSchedule=null;
      if(rawPhase){
        const phaseIsPctPts=rawPhase.some(v=>!(typeof v==="string"&&/%|％/.test(v))&&finite(parseNum(v))&&Math.abs(parseNum(v))>2);
        const phases=rawPhase.map(v=>{
          if(typeof v==="string"&&/%|％/.test(v))return parseRate(v);
          const n=parseNum(v);
          return finite(n)?(phaseIsPctPts?n/100:n):NaN;
        }).filter(finite);
        if(!phases.length)throw Error("finance.ma.synergyPhaseIn 需为有效数值数组（如 [0.5, 0.85, 1.0] 或 [50, 85, 100]）。");
        const gA=a.acquirerNiGrowth!=null&&finite(parseFracRate(a.acquirerNiGrowth))?parseFracRate(a.acquirerNiGrowth):0;
        const gT=a.targetNiGrowth!=null&&finite(parseFracRate(a.targetNiGrowth))?parseFracRate(a.targetNiGrowth):0;
        multiYearSchedule=phases.map((ph,idx)=>{
          const yr=idx+1;
          const yrANI=aNI*Math.pow(1+gA,idx);
          const yrTNI=tNI*Math.pow(1+gT,idx);
          const yrAcqEps=yrANI/aSh;
          const yrSynPre=synPre*ph;
          const yrSynAfter=yrSynPre*(1-tax);
          const yrPpaPre=includePpaAmort?((yr<=intangLife?annualIntangAmort:0)+(yr<=ppeLife?annualPpeDep:0)):0;
          const yrPpaAfter=yrPpaPre*(1-tax);
          const yrPfNI=yrANI+yrTNI-totalFinCost+yrSynAfter-yrPpaAfter;
          const yrPfEps=yrPfNI/pfShares;
          const yrDiff=yrPfEps-yrAcqEps;
          const yrPct=Math.abs(yrAcqEps)>1e-12?(yrDiff/Math.abs(yrAcqEps))*100:0;
          return {
            year:yr,
            phaseInPct:roundSig(ph*100,4),
            preTaxSynergy:roundSig(yrSynPre,6),
            afterTaxSynergy:roundSig(yrSynAfter,6),
            ...(includePpaAmort?{afterTaxPpaAmort:roundSig(yrPpaAfter,6)}:{}),
            standaloneAcquirerEps:roundSig(yrAcqEps,5),
            proFormaNetIncome:roundSig(yrPfNI,6),
            proFormaEps:roundSig(yrPfEps,5),
            epsChange:roundSig(yrDiff,5),
            epsChangePct:roundSig(yrPct,4),
            accretive:yrDiff>0,
            verdict:Math.abs(yrPct)<0.01?"中性":yrDiff>0?"增厚 (Accretive)":"摊薄 (Dilutive)"
          };
        });
      }
      const nonStockPreTaxRate=nonStockAmt>0?(cashAmt*cashRate+debtAmt*debtRate)/nonStockAmt:0;
      const overallPreTaxCostRate=(stockAmt*stockEarningsYield+cashAmt*cashRate+debtAmt*debtRate)/offerValue;
      const mkTranche=(amt,preRate,afterRate)=>({
        amount:roundSig(amt,6),
        weightPct:roundSig((amt/offerValue)*100,4),
        preTaxRatePct:roundSig(preRate*100,4),
        afterTaxRatePct:roundSig(afterRate*100,4),
        impliedPreTaxPE:preRate>1e-12?roundSig(1/preRate,4):null,
        impliedAfterTaxPE:afterRate>1e-12?roundSig(1/afterRate,4):null
      });
      const trancheCosts={
        ...(cashAmt>0?{cash:mkTranche(cashAmt,cashRate,cashRate*(1-tax))}:{}),
        ...(debtAmt>0?{debt:mkTranche(debtAmt,debtRate,debtRate*(1-tax))}:{}),
        ...(nonStockAmt>0?{blendedCashDebt:mkTranche(nonStockAmt,nonStockPreTaxRate,nonStockCostRate)}:{}),
        ...(stockAmt>0?{stock:{...mkTranche(stockAmt,stockEarningsYield,stockEarningsYield),note:"股权融资无税盾，税前与税后盈利收益率(E/P)口径一致"}}:{}),
        overall:mkTranche(offerValue,overallPreTaxCostRate,overallBlendedCostRate)
      };
      const peRules=[];
      if(stockAmt>0){
        peRules.push(`换股部分法则（零协同假设下）：收购方P/E(${roundSig(aPE,4)}x) ${aPE>(offerValue/tNI)?">":"<"} 标的收购P/E(${tNI>0?roundSig(offerValue/tNI,4):"N/A"}x) → 高P/E买低P/E增厚、低P/E买高P/E摊薄`);
      }
      if(nonStockAmt>0&&nonStockCostRate>0){
        peRules.push(`现金/债务融资法则（零协同假设下）：混合税前成本=${roundSig(nonStockPreTaxRate*100,4)}%(隐含P/E=${nonStockPreTaxRate>0?roundSig(1/nonStockPreTaxRate,4):"N/A"}x)、混合税后成本=${roundSig(nonStockCostRate*100,4)}%(隐含保本P/E=${roundSig(1/nonStockCostRate,4)}x)，标的收购P/E低于税后隐含P/E则增厚、高于则摊薄`);
      }
      peRules.push(`零协同前提说明：上述 P/E 增厚/摊薄法则严格建立在零协同假设之上；若交易实现足够规模的税后协同效应（税前协同高于总保本额 ${totalBreakevenPreTaxSyn!=null?roundSig(Math.max(0,totalBreakevenPreTaxSyn),6):"N/A"}），原本摊薄的交易也可反转为增厚。`);
      return {
        kind:"ma",offerValue:roundSig(offerValue,6),
        acquirerStandaloneEps:roundSig(aEps,5),acquirerPE:roundSig(aPE,4),targetOfferPE:tNI>0?roundSig(offerValue/tNI,4):null,
        funding:{stockAmount:roundSig(stockAmt,6),cashAmount:roundSig(cashAmt,6),debtAmount:roundSig(debtAmt,6),newSharesIssued:roundSig(newShares,6)},
        financingCost:{
          afterTaxCashCost:roundSig(afterTaxCashCost,6),afterTaxDebtCost:roundSig(afterTaxDebtCost,6),
          totalAfterTaxCashDebtCost:roundSig(totalFinCost,6),
          ...(nonStockAmt>0?{blendedCashDebtPreTaxRatePct:roundSig(nonStockPreTaxRate*100,4),blendedCashDebtAfterTaxRatePct:roundSig(nonStockCostRate*100,4),impliedCashDebtPE:nonStockCostRate>0?roundSig(1/nonStockCostRate,4):null}:{}),
          overallBlendedPreTaxCostPct:roundSig(overallPreTaxCostRate*100,4),
          overallBlendedAfterTaxCostPct:roundSig(overallBlendedCostRate*100,4),
          impliedOverallBreakevenPE:overallBlendedCostRate>0?roundSig(1/overallBlendedCostRate,4):null
        },
        trancheCosts,
        proFormaShares:roundSig(pfShares,6),proFormaNetIncome:roundSig(pfNI,6),proFormaEps:roundSig(pfEps,5),
        epsChange:roundSig(epsDiff,5),epsChangePct:roundSig(epsPct,4),
        verdict:Math.abs(epsPct)<0.01?"中性":epsDiff>0?"增厚 (Accretive)":"摊薄 (Dilutive)",
        assumedPreTaxSynergy:roundSig(synPre,6),
        totalBreakevenPreTaxSynergy:totalBreakevenPreTaxSyn!=null?roundSig(Math.max(0,totalBreakevenPreTaxSyn),6):null,
        incrementalPreTaxSynergyNeeded:incrementalPreTaxSyn!=null?roundSig(incrementalPreTaxSyn,6):null,
        breakevenPreTaxSynergy:totalBreakevenPreTaxSyn!=null?roundSig(Math.max(0,totalBreakevenPreTaxSyn),6):null,
        ...(ppa?{ppa}:{}),
        ...(contributionAnalysis?{contributionAnalysis}:{}),
        ...(multiYearSchedule?{multiYearSchedule}:{}),
        peRuleSummary:peRules
      };
    }
    if(kind==="snowball"){
      const notional=numReq("notional");
      const rawCoupon=parseRate(a.couponRate);
      if(!finite(rawCoupon))throw Error("finance.snowball 缺少有效数值参数 couponRate。");
      const coupon=rawCoupon>1.5?rawCoupon/100:rawCoupon;
      const tenorMonths=Number(a.tenorMonths??a.months??12);
      const lockInMonths=Math.max(0,Math.trunc(Number(a.lockInMonths)||0));
      const initPx=Number(a.initialPrice??a.spot??100);
      const normPct=(v,def)=>{
        if(v==null)return def;
        if(typeof v==="string"&&/%|％/.test(v)){const p=parsePctPoints(v);return finite(p)?p/100:def;}
        const n=Number(v);
        if(!finite(n))return def;
        return n>2?n/100:n;
      };
      const koPct=normPct(a.knockOutPct,1.03);
      const kiPct=normPct(a.knockInPct,0.80);
      const payCouponIfRecovered=Boolean(a.payCouponIfRecovered);
      const floorPct=a.floorPct!=null?normPct(a.floorPct,0):0;
      const rawPaths=Array.isArray(a.paths)&&a.paths.length?a.paths:[];
      if(!rawPaths.length)throw Error("finance.snowball 需要非空 paths 情景数组。");
      const results=rawPaths.map((p,idx)=>{
        const name=String(p.name||`路径${idx+1}`);
        let koMonth=p.knockedOutMonth!=null&&Number(p.knockedOutMonth)>0?Number(p.knockedOutMonth):null;
        let ki=Boolean(p.knockedIn);
        let finalPct=1;
        if(Array.isArray(p.observationPcts)&&p.observationPcts.length){
          const obs=p.observationPcts.map(x=>normPct(x,1));
          for(let m=0;m<obs.length;m++){
            if(obs[m]<=kiPct)ki=true;
            if(koMonth==null&&(m+1)>lockInMonths&&obs[m]>=koPct){koMonth=m+1;break;}
          }
          finalPct=obs.at(-1);
        }
        if(p.finalPct!=null&&finite(parsePctPoints(p.finalPct)))finalPct=normPct(p.finalPct,1);
        else if(p.finalPrice!=null&&finite(Number(p.finalPrice))&&initPx>0)finalPct=Number(p.finalPrice)/initPx;
        let scenario,ret,pnl,annRet,explanation;
        if(koMonth!=null){
          ret=coupon*(koMonth/12);
          annRet=coupon;
          pnl=notional*ret;
          scenario="敲出提前终止";
          explanation=`第 ${koMonth} 个月敲出，按存续期 ${koMonth}/12 年获得年化 ${roundSig(coupon*100,4)}% 票息`;
        }else if(!ki){
          ret=coupon*(tenorMonths/12);
          annRet=coupon;
          pnl=notional*ret;
          scenario="未敲入未敲出（红利票息）";
          explanation=`存续 ${tenorMonths} 个月全程未敲入未敲出，获得全部红利票息`;
        }else if(finalPct>=1){
          ret=payCouponIfRecovered?coupon*(tenorMonths/12):0;
          annRet=payCouponIfRecovered?coupon:0;
          pnl=notional*ret;
          scenario=payCouponIfRecovered?"敲入后到期回升（特殊含息条款）":"敲入未敲出且到期≥期初价（返本无息）";
          explanation=payCouponIfRecovered?"按特殊条款支付票息":"已触发敲入且未曾敲出，虽到期收于期初价之上，但按标准雪球条款已丧失红利票息，到期返还本金、损益严格为 0";
        }else{
          const effFinal=Math.max(floorPct,finalPct);
          ret=effFinal-1;
          annRet=tenorMonths>0?ret/(tenorMonths/12):ret;
          pnl=notional*ret;
          scenario="敲入未敲出且到期<期初价（承担下跌亏损）";
          explanation=`已触发敲入且到期跌幅 ${roundSig((1-effFinal)*100,4)}%，无票息，本金承担标的跌幅亏损`;
        }
        return {
          name,scenario,knockedOutMonth:koMonth,knockedIn:ki,finalPct:roundSig(finalPct*100,4),
          returnPct:roundSig(ret*100,4),annualizedReturnPct:roundSig(annRet*100,4),pnl:roundSig(pnl,6),explanation
        };
      });
      return {
        kind:"snowball",notional,unit:String(a.unit||""),couponRatePct:roundSig(coupon*100,4),
        tenorMonths,knockOutPct:roundSig(koPct*100,4),knockInPct:roundSig(kiPct*100,4),
        optionDecomposition:"结构本质：多头固定收益票息底座 + 卖出敲入看跌期权(Down-and-In Put) + 卖出向上敲出自动赎回权(Short Autocall，截断上行收益与票息久期)",
        investorOptionPositions:[
          "多头固收/零息债底座（保证金生息与票息载体）",
          "卖出向下敲入看跌期权（Short Down-and-In Put：高票息核心来源，同时承担深跌左尾亏损）",
          "卖出敲出自动赎回/上行截断权（Short Autocall/Up-and-Out：上涨超过敲出线时发行人提前终止合约，投资者放弃进一步涨幅与剩余票息）"
        ],
        misconceptionAlert:"投资者在期权腿上处于【卖方】而非买方；严禁误写为「买入敲入期权」或「买入敲出看涨期权」。",
        ruleNote:"标准雪球四情景：敲出拿存续期票息；未敲入未敲出拿全期红利票息；敲入未敲出且到期≥100%返本无息（损益=0）；敲入未敲出且到期<100%承担标的下跌亏损。",
        paths:results
      };
    }
    if(kind==="suitability"){
      const totalCapital=parseNum(a.totalCapital??a.totalAssets??a.capital??a.portfolioValue);
      if(!finite(totalCapital)||totalCapital<=0)throw Error("finance.suitability 缺少有效数值参数 totalCapital（且须大于 0）。");
      const riskStr=String(a.riskLevel??a.clientRiskLevel??a.clientLevel??"C2").toUpperCase().trim();
      const maxRMap={C1:1,C2:2,C3:3,C4:4,C5:5};
      const maxR=maxRMap[riskStr];
      if(!maxR)throw Error("riskLevel 须为 C1 / C2 / C3 / C4 / C5。");
      const rawMinEmerg=a.minEmergencyCash??a.emergencyFund??a.emergencyNeed??a.minLiquidity;
      const minEmerg=rawMinEmerg!=null&&finite(parseNum(rawMinEmerg))?parseNum(rawMinEmerg):0;
      const rawAllocs=Array.isArray(a.allocations)?a.allocations:(Array.isArray(a.products)?a.products:(Array.isArray(a.items)?a.items:(Array.isArray(a.portfolio)?a.portfolio:[])));
      if(!rawAllocs.length)throw Error("finance.suitability 需要非空 allocations 数组。");
      const violations=[],warnings=[];
      let sumWeight=0,sumAmount=0,emergAmount=0,incMinSum=0,incMaxSum=0,retCoveredAmt=0,hasAnyReturn=false;
      const items=rawAllocs.map((it,idx)=>{
        const name=String(it.name||`资产${idx+1}`);
        const rawWPct=it.weightPct!=null?parsePctPoints(it.weightPct):(it.weight!=null&&finite(parseNum(it.weight))?(parseNum(it.weight)<=1?parseNum(it.weight)*100:parseNum(it.weight)):NaN);
        const amt=it.amount!=null&&finite(parseNum(it.amount))?parseNum(it.amount):(finite(rawWPct)?totalCapital*(rawWPct/100):NaN);
        const wPct=finite(rawWPct)?rawWPct:(finite(amt)?(amt/totalCapital)*100:NaN);
        if(!finite(amt)||!finite(wPct)||amt<0)throw Error(`allocations[${idx}] 需要有效 amount 或 weightPct。`);
        const rTag=String(it.riskRating??it.riskLevel??it.risk??it.rating??"").toUpperCase().trim();
        const rNum=Number(/^R([1-5])$/.exec(rTag)?.[1]);
        if(!rNum)throw Error(`allocations[${idx}] 须标注明确风险等级 riskRating（R1–R5）。`);
        const okRisk=rNum<=maxR;
        if(!okRisk)violations.push(`适当性越级违规：「${name}」风险等级为 ${rTag}，超出客户 ${riskStr}（最高仅允许 R${maxR}）承受上限！`);
        const hasIssuerDoc=Boolean(it.issuerRatingDoc||it.prospectusRating||it.ratingSource||it.officialRatingRef);
        if(rNum<=2&&!hasIssuerDoc&&/股票|权益|红利|指数|ETF|黄金|贵金属|商品|偏股|混合型|雪球|期权|两融|杠杆|期货|REIT/i.test(name)&&!/货币ETF|短债ETF|国债ETF|同业存单|政金债|存单指数/i.test(name)){
          warnings.push(`风险等级核验提示：「${name}」标注为 ${rTag}，但权益/红利/指数/黄金/衍生品类产品在实务中通常不低于 R3，严禁无官方评级依据人为降级；若确属 ${rTag} 请引用产品招募说明书或代销机构官方评级披露。`);
        }
        sumWeight+=wPct;sumAmount+=amt;
        const isEmerg=Boolean(it.isEmergency??it.emergency??(minEmerg>0&&/应急|活期|现金|货币/.test(name)&&rNum<=1));
        if(isEmerg)emergAmount+=amt;
        const rngArr=Array.isArray(it.yieldRangePct)?it.yieldRangePct:(Array.isArray(it.expectedReturnRangePct)?it.expectedReturnRangePct:null);
        const singleRet=it.expectedReturnPct??it.yieldPct;
        const rawMin=rngArr?.[0]??it.expectedReturnMinPct??it.returnMinPct??it.yieldMinPct??singleRet;
        const rawMax=rngArr?.[1]??it.expectedReturnMaxPct??it.returnMaxPct??it.yieldMaxPct??singleRet;
        const rMin=rawMin!=null?parsePctPoints(rawMin):NaN;
        const rMax=rawMax!=null?parsePctPoints(rawMax):NaN;
        let retFields={};
        if(finite(rMin)||finite(rMax)){
          const lo=finite(rMin)?rMin:rMax,hi=finite(rMax)?rMax:rMin;
          const loClamped=Math.min(lo,hi),hiClamped=Math.max(lo,hi);
          const incLo=amt*(loClamped/100),incHi=amt*(hiClamped/100);
          incMinSum+=incLo;incMaxSum+=incHi;retCoveredAmt+=amt;hasAnyReturn=true;
          retFields={
            expectedReturnMinPct:roundSig(loClamped,4),expectedReturnMaxPct:roundSig(hiClamped,4),
            expectedAnnualIncomeMin:roundSig(incLo,6),expectedAnnualIncomeMax:roundSig(incHi,6)
          };
        }
        return {name,riskRating:rTag,riskCompliant:okRisk,weightPct:roundSig(wPct,4),amount:roundSig(amt,6),isEmergency:isEmerg,...retFields};
      });
      if(Math.abs(sumWeight-100)>0.05)violations.push(`配置权重合计为 ${roundSig(sumWeight,4)}%，不等于 100%！`);
      const emergShortfall=Math.max(0,minEmerg-emergAmount);
      if(minEmerg>0&&emergShortfall>1e-6)violations.push(`应急流动资金不足：已配置 ${roundSig(emergAmount,6)}，低于客户明确刚性需求 ${minEmerg}（缺口 ${roundSig(emergShortfall,6)}）！`);
      const retSummary=hasAnyReturn&&sumAmount>0?{
        portfolioReturnMinPct:roundSig((incMinSum/sumAmount)*100,4),
        portfolioReturnMaxPct:roundSig((incMaxSum/sumAmount)*100,4),
        expectedAnnualIncomeMin:roundSig(incMinSum,6),
        expectedAnnualIncomeMax:roundSig(incMaxSum,6),
        returnRangeCoveragePct:roundSig((retCoveredAmt/sumAmount)*100,4)
      }:{};
      const hasNonGuaranteedProducts=items.some(it=>{
        const rNum=Number(/^R([1-5])$/.exec(it.riskRating)?.[1]||1);
        return rNum>=2||/债基|基金|固收\+|理财|混合|权益|股票|ETF|雪球|衍生/i.test(it.name);
      });
      const complianceRedlineNote=hasNonGuaranteedProducts
        ?"【资管新规合规红线】本配置方案包含 R2 及以上净值型基金/债基/固收+等非保本产品，正文中严禁使用「保本」「在保本前提下」「稳赚」「零风险」描述组合收益，必须明确区分存款/储蓄国债与净值型产品的非保本波动属性！"
        :"配置全部为 R1 存款/国债类低风险工具，仍须按资管新规充分披露产品流动性与利率风险。";
      return {
        kind:"suitability",totalCapital,unit:String(a.unit||""),clientRiskLevel:riskStr,
        maxAllowedProductRisk:`R${maxR}`,weightSumPct:roundSig(sumWeight,4),amountSum:roundSig(sumAmount,6),
        minEmergencyCash:minEmerg,emergencyCashAllocated:roundSig(emergAmount,6),
        emergencyPass:emergShortfall<=1e-6,emergencyShortfall:roundSig(emergShortfall,6),
        hasNonGuaranteedProducts,isPrincipalGuaranteed:!hasNonGuaranteedProducts,complianceRedlineNote,
        ...retSummary,
        compliant:violations.length===0,violations,
        ...(warnings.length?{warnings}:{}),
        allocations:items
      };
    }
    if(kind==="wacc"){
      const E=numReq("equity"),D=numReq("debt"),kd=parseRate(a.costOfDebt);
      const rawTax=a.taxRate!=null?parseRate(a.taxRate):0.25;
      const tax=finite(rawTax)?(rawTax>1&&rawTax<=100?rawTax/100:rawTax):0.25;
      if(!finite(kd))throw Error("finance.wacc 缺少有效数值参数 costOfDebt。");
      if(E<0||D<0||E+D<=0)throw Error("equity 与 debt 之和须大于 0。");
      let ke=a.costOfEquity!=null?parseRate(a.costOfEquity):NaN;
      if(!finite(ke)){
        const rf=parseRate(a.rf),beta=numReq("beta"),erp=parseRate(a.erp);
        if(!finite(rf)||!finite(erp))throw Error("finance.wacc 缺少有效数值参数 rf/erp（或直接提供 costOfEquity）。");
        ke=rf+beta*erp;
      }
      const V=E+D,wE=E/V,wD=D/V,afterKd=kd*(1-tax),wacc=wE*ke+wD*afterKd;
      return {kind:"wacc",wacc:roundSig(wacc,6),waccPct:roundSig(wacc*100,4),costOfEquity:roundSig(ke,6),afterTaxCostOfDebt:roundSig(afterKd,6),equityWeightPct:roundSig(wE*100,4),debtWeightPct:roundSig(wD*100,4),taxRate:tax};
    }
    if(kind==="bond"){
      const face=a.face!=null?parseNum(a.face):100,cRate=parseRate(a.couponRate),years=numReq("years"),freq=Math.max(1,Math.trunc(Number(a.freq)||2));
      if(!finite(cRate)||years<=0||face<=0)throw Error("债券票息率 couponRate、期限 years 和面值 face 须有效。");
      const n=Math.round(years*freq),cpn=(face*cRate)/freq;
      const priceFromYtm=y=>{
        const r=y/freq;
        let p=0;
        for(let t=1;t<=n;t++){const cf=t===n?cpn+face:cpn;p+=cf/Math.pow(1+r,t);}
        return p;
      };
      let ytm=a.ytm!=null?parseRate(a.ytm):NaN,price=a.price!=null?parseNum(a.price):NaN;
      if(finite(ytm)){price=priceFromYtm(ytm);}
      else if(finite(price)){
        let lo=-0.2,hi=2.0;
        for(let i=0;i<90;i++){const mid=(lo+hi)/2;if(priceFromYtm(mid)>price)lo=mid;else hi=mid;}
        ytm=(lo+hi)/2;
      }else throw Error("finance.bond 需要提供 ytm 或 price 之一。");
      const r=ytm/freq;
      let macSum=0,convSum=0;
      for(let t=1;t<=n;t++){
        const cf=t===n?cpn+face:cpn;
        const pv=cf/Math.pow(1+r,t);
        macSum+=(t/freq)*pv;
        convSum+=(t*(t+1)*pv)/((1+r)*(1+r)*freq*freq);
      }
      const macaulayDuration=macSum/price,modifiedDuration=macaulayDuration/(1+r),convexity=convSum/price,dv01=price*modifiedDuration*0.0001;
      return {
        kind:"bond",face,couponRate:cRate,years,freq,
        price:roundSig(price,6),ytm:roundSig(ytm,6),ytmPct:roundSig(ytm*100,4),
        currentYieldPct:roundSig(((face*cRate)/price)*100,4),
        macaulayDuration:roundSig(macaulayDuration,5),modifiedDuration:roundSig(modifiedDuration,5),
        convexity:roundSig(convexity,5),dv01:roundSig(dv01,5)
      };
    }
    if(kind==="option"){
      const S=parseNum(a.spot??a.S),K=parseNum(a.strike??a.K),T=parseNum(a.years??a.T??a.maturity);
      const rRaw=a.rate??a.r??a.rf??a.riskFreeRate;
      const qRaw=a.divYield??a.q??a.dividendYield;
      const volRaw=a.vol??a.sigma??a.volatility;
      const pRate=makeRateParser(rRaw,qRaw,volRaw);
      const r=pRate(rRaw),q=qRaw!=null?pRate(qRaw):0;
      const divPv=a.divPv!=null&&finite(parseNum(a.divPv))?parseNum(a.divPv):0;
      const discrete=String(a.compounding||"continuous").toLowerCase()==="discrete";
      if(!finite(S)||!finite(K)||!finite(T)||!finite(r)||!finite(q)||S<=0||K<=0||T<=0)throw Error("spot、strike、years 均须大于 0，rate/divYield 须为有效数值。");
      const discR=discrete?1/Math.pow(1+r,T):Math.exp(-r*T);
      const discQ=Math.exp(-q*T);
      const effSpot=S*discQ-divPv;
      let parity;
      if(a.marketCall!=null&&a.marketPut!=null){
        const mC=parseNum(a.marketCall),mP=parseNum(a.marketPut);
        if(finite(mC)&&finite(mP)){
          const lhs=mC-mP,rhs=effSpot-K*discR,diff=lhs-rhs;
          const pvK=K*discR,fvMult=discrete?Math.pow(1+r,T):Math.exp(r*T);
          const spotLegPx=S*discQ;
          const isArb=Math.abs(diff)>0.01;
          const cashflowProof=isArb?(diff>0?{
            direction:"卖看涨 + 买看跌 + 买标的 + 借入 PV(K)",
            t0Legs:[
              {leg:"卖出看涨期权 (Short Call)",action:"sell",cashflowT0:roundSig(mC,5),payoffIfSpotAboveStrike:"-(S_T - K)",payoffIfSpotAtOrBelowStrike:"0"},
              {leg:"买入看跌期权 (Long Put)",action:"buy",cashflowT0:roundSig(-mP,5),payoffIfSpotAboveStrike:"0",payoffIfSpotAtOrBelowStrike:"+(K - S_T)"},
              {leg:q>0?"买入 e^(-qT) 份标的资产 (Long Spot)":"买入 1 单位标的资产 (Long Spot)",action:"buy",cashflowT0:roundSig(-spotLegPx,5),payoffIfSpotAboveStrike:"+S_T",payoffIfSpotAtOrBelowStrike:"+S_T"},
              ...(divPv?[{leg:"借入已知股息现值 PV(Div)",action:"borrow",cashflowT0:roundSig(divPv,5),payoffIfSpotAboveStrike:"-Div_T(标的股息抵消)",payoffIfSpotAtOrBelowStrike:"-Div_T(标的股息抵消)"}]:[]),
              {leg:"按无风险利率借入现值 PV(K) (Borrow PV(K))",action:"borrow",cashflowT0:roundSig(pvK,5),payoffIfSpotAboveStrike:"-K",payoffIfSpotAtOrBelowStrike:"-K"}
            ],
            netCashflowT0:roundSig(diff,5),
            maturityProof:{ifSpotAboveStrike:0,ifSpotAtOrBelowStrike:0,formulaAboveStrike:"-(S_T - K) + 0 + S_T - K = 0",formulaAtOrBelowStrike:"0 + (K - S_T) + S_T - K = 0",netSpotExposureAtMaturity:0,verifiedZeroRisk:true}
          }:{
            direction:"买看涨 + 卖看跌 + 卖空标的 + 存入 PV(K)",
            t0Legs:[
              {leg:"买入看涨期权 (Long Call)",action:"buy",cashflowT0:roundSig(-mC,5),payoffIfSpotAboveStrike:"+(S_T - K)",payoffIfSpotAtOrBelowStrike:"0"},
              {leg:"卖出看跌期权 (Short Put)",action:"sell",cashflowT0:roundSig(mP,5),payoffIfSpotAboveStrike:"0",payoffIfSpotAtOrBelowStrike:"-(K - S_T)"},
              {leg:q>0?"卖空 e^(-qT) 份标的资产 (Short Spot)":"卖空 1 单位标的资产 (Short Spot)",action:"short",cashflowT0:roundSig(spotLegPx,5),payoffIfSpotAboveStrike:"-S_T",payoffIfSpotAtOrBelowStrike:"-S_T"},
              ...(divPv?[{leg:"存入已知股息现值 PV(Div)",action:"lend",cashflowT0:roundSig(-divPv,5),payoffIfSpotAboveStrike:"+Div_T(支付卖空股息)",payoffIfSpotAtOrBelowStrike:"+Div_T(支付卖空股息)"}]:[]),
              {leg:"按无风险利率存入/贷出现值 PV(K) (Lend PV(K))",action:"lend",cashflowT0:roundSig(-pvK,5),payoffIfSpotAboveStrike:"+K",payoffIfSpotAtOrBelowStrike:"+K"}
            ],
            netCashflowT0:roundSig(-diff,5),
            maturityProof:{ifSpotAboveStrike:0,ifSpotAtOrBelowStrike:0,formulaAboveStrike:"+(S_T - K) + 0 - S_T + K = 0",formulaAtOrBelowStrike:"0 - (K - S_T) - S_T + K = 0",netSpotExposureAtMaturity:0,verifiedZeroRisk:true}
          }):{
            direction:"无套利偏离",t0Legs:[],netCashflowT0:0,
            maturityProof:{ifSpotAboveStrike:0,ifSpotAtOrBelowStrike:0,netSpotExposureAtMaturity:0,verifiedZeroRisk:true}
          };
          parity={
            compounding:discrete?"discrete":"continuous",
            marketCall:mC,marketPut:mP,callMinusPut:roundSig(lhs,5),
            theoreticalSpread:roundSig(rhs,5),pvStrike:roundSig(pvK,5),
            ...(divPv?{divPv:roundSig(divPv,5)}:{}),
            deviation:roundSig(diff,5),violated:isArb,
            initialArbitragePv:isArb?roundSig(Math.abs(diff),5):0,
            maturityArbitrageValue:isArb?roundSig(Math.abs(diff)*fvMult,5):0,
            arbitrage:!isArb?"无显著平价偏离":(diff>0?`看涨相对高估：卖看涨(+${mC}) + 买看跌(-${mP}) + 买标的(-${roundSig(spotLegPx,5)}) + 借入现值 PV(K)(+${roundSig(pvK,5)})，期初锁定无风险套利现值 = ${roundSig(diff,5)}`:`看跌相对高估：买看涨(-${mC}) + 卖看跌(+${mP}) + 卖空标的(+${roundSig(spotLegPx,5)}) + 存入现值 PV(K)(-${roundSig(pvK,5)})，期初锁定无风险套利现值 = ${roundSig(-diff,5)}`),
            ...(isArb?{syntheticHedgeAdvice:diff<0
              ?`【保值最优替代（合成保护性看跌）】看跌期权相对高估 ${roundSig(-diff,5)}，直接买看跌做持仓保值（总成本 S+P=${roundSig(spotLegPx+mP,5)}）极不划算；更切勿「卖出低估看涨 + 买入高估看跌」构建领口（那是卖便宜买贵的反向亏钱交易）！最优保值方式为合成保护性看跌：卖出/减持现货、将 PV(K)=${roundSig(pvK,5)} 存入无风险资产并买入被低估的看涨期权（成本 C=${mC}），总投入仅 ${roundSig(pvK+mC,5)}，到期收益与保护性看跌 max(S_T, K) 完全一致且立省 ${roundSig(-diff,5)}！`
              :`【保值最优替代】看涨期权相对高估 ${roundSig(diff,5)}、看跌相对便宜，持仓保值应直接买入相对低估的看跌期权（或卖出高估看涨构建领口），切勿直接买入高估看涨。`}:{}),
            cashflowProof
          };
        }
      }
      const isPut=a.type!=null?String(a.type).toLowerCase()==="put":(a.marketCall==null&&a.callPrice==null&&(a.marketPut!=null||a.putPrice!=null));
      const sideMktPx=(!parity||a.solveIV)?(isPut?(a.marketPut??a.putPrice):(a.marketCall??a.callPrice)):null;
      const mktPxRaw=a.marketPrice??a.optionPrice??a.price??sideMktPx;
      if(volRaw==null&&mktPxRaw==null&&parity)return {kind:"option",spot:S,strike:K,rate:r,years:T,divYield:q,parity};
      const bsDiscR=Math.exp(-r*T);
      const bsEval=sig=>{
        const sqrtT=Math.sqrt(T),d1=(Math.log(S/K)+(r-q+0.5*sig*sig)*T)/(sig*sqrtT),d2=d1-sig*sqrtT;
        const nd1=normCdf(d1),nd2=normCdf(d2),pdf1=normPdf(d1);
        const px=isPut?K*bsDiscR*normCdf(-d2)-S*discQ*normCdf(-d1):S*discQ*nd1-K*bsDiscR*nd2;
        const vegaRaw=S*discQ*pdf1*sqrtT;
        return {px,d1,d2,nd1,nd2,pdf1,vegaRaw,sqrtT};
      };
      let sigma=volRaw!=null?pRate(volRaw):NaN;
      let solvedFromMarketPrice=null;
      const mktPx=mktPxRaw!=null?parseNum(mktPxRaw):NaN;
      if(!finite(sigma)&&finite(mktPx)&&mktPx>0){
        let lo=1e-5,hi=5.0,sig=0.25;
        const fLo=bsEval(lo).px-mktPx,fHi=bsEval(hi).px-mktPx;
        if(fLo*fHi>0)throw Error("给定 marketPrice 超出 Black-Scholes 无套利价格区间，无法反推隐含波动率。");
        for(let it=0;it<80;it++){
          const ev=bsEval(sig),diff=ev.px-mktPx;
          if(Math.abs(diff)<1e-9)break;
          if(diff>0)hi=sig;else lo=sig;
          const next=ev.vegaRaw>1e-8?sig-diff/ev.vegaRaw:(lo+hi)/2;
          sig=(next>lo&&next<hi)?next:(lo+hi)/2;
          if(hi-lo<1e-10)break;
        }
        sigma=sig;
        solvedFromMarketPrice=mktPx;
      }
      if(!finite(sigma)||sigma<=0)throw Error("vol 须大于 0（或提供 marketPrice 反推隐含波动率）。");
      const {px:price,d1,d2,nd1,nd2,pdf1,vegaRaw,sqrtT}=bsEval(sigma);
      const intrinsic=Math.max(0,isPut?K-S:S-K);
      const delta=isPut?discQ*(nd1-1):discQ*nd1;
      const gamma=(discQ*pdf1)/(S*sigma*sqrtT);
      const vega=vegaRaw/100;
      const thetaAnn=isPut
        ?(-(S*discQ*pdf1*sigma)/(2*sqrtT)+r*K*bsDiscR*normCdf(-d2)-q*S*discQ*normCdf(-d1))
        :(-(S*discQ*pdf1*sigma)/(2*sqrtT)-r*K*bsDiscR*nd2+q*S*discQ*nd1);
      const rho=(isPut?-K*T*bsDiscR*normCdf(-d2):K*T*bsDiscR*nd2)/100;
      return {
        kind:"option",type:isPut?"put":"call",spot:S,strike:K,rate:r,vol:roundSig(sigma,6),years:T,divYield:q,
        ...(solvedFromMarketPrice!=null?{marketPrice:solvedFromMarketPrice,impliedVol:roundSig(sigma,6),impliedVolPct:roundSig(sigma*100,5)}:{}),
        price:roundSig(price,6),intrinsic:roundSig(intrinsic,6),timeValue:roundSig(price-intrinsic,6),
        d1:roundSig(d1,5),d2:roundSig(d2,5),
        greeks:{delta:roundSig(delta,5),gamma:roundSig(gamma,6),vegaPer1PctVol:roundSig(vega,5),vegaRaw:roundSig(vegaRaw,5),thetaPerDay:roundSig(thetaAnn/365,5),rhoPer1PctRate:roundSig(rho,5)},
        ...(parity?{parity}:{})
      };
    }
    if(kind==="greekshedge"||kind==="greeks_hedge"){
      const portSrc=a.portfolio??a.positions??a.position??a.currentPortfolio;
      let pDelta=0,pGamma=0,pVega=0,hasPortGreek=false;
      const readGreek=(obj,k)=>{
        if(!obj||typeof obj!=="object")return NaN;
        const g=obj.greeks&&typeof obj.greeks==="object"?obj.greeks:null;
        return parseNum(obj[k]??(g?g[k]:undefined));
      };
      if(Array.isArray(portSrc)){
        for(const it of portSrc){
          if(!it||typeof it!=="object")continue;
          const d=readGreek(it,"delta"),gm=readGreek(it,"gamma"),vg=readGreek(it,"vega");
          if(finite(d)||finite(gm)||finite(vg))hasPortGreek=true;
          const rawQty=it.quantity??it.qty??it.contracts??it.shares;
          const qty=rawQty!=null&&finite(parseNum(rawQty))?parseNum(rawQty):1;
          const rawMult=parseNum(it.multiplier);
          const mult=finite(rawMult)&&rawMult>0?rawMult:1;
          const scale=qty*mult;
          pDelta+=(finite(d)?d:0)*scale;
          pGamma+=(finite(gm)?gm:0)*scale;
          pVega+=(finite(vg)?vg:0)*scale;
        }
      }else{
        const port=portSrc&&typeof portSrc==="object"?portSrc:a;
        const d=readGreek(port,"delta"),gm=readGreek(port,"gamma"),vg=readGreek(port,"vega");
        if(finite(d)||finite(gm)||finite(vg))hasPortGreek=true;
        pDelta=finite(d)?d:0;
        pGamma=finite(gm)?gm:0;
        pVega=finite(vg)?vg:0;
      }
      if(!hasPortGreek)throw Error("finance.greeksHedge 缺少有效的组合希腊字母，请提供 portfolio:{delta,gamma,vega} 或 positions:[{delta,gamma,vega,quantity?,multiplier?}]。");
      const rawInst=Array.isArray(a.instruments)?a.instruments:(Array.isArray(a.options)?a.options:(Array.isArray(a.hedges)?a.hedges:(Array.isArray(a.hedgeInstruments)?a.hedgeInstruments:[])));
      if(!rawInst.length)throw Error("finance.greeksHedge 需要至少 1 个对冲期权工具 instruments:[{name?,delta,gamma,vega,multiplier?}].");
      const allInsts=rawInst.map((it,idx)=>{
        const mult=finite(parseNum(it.multiplier))&&parseNum(it.multiplier)>0?parseNum(it.multiplier):1;
        const d=readGreek(it,"delta"),gm=readGreek(it,"gamma"),vg=readGreek(it,"vega");
        return {
          name:String(it.name||`期权${idx+1}`),multiplier:mult,
          delta:(finite(d)?d:0)*mult,gamma:(finite(gm)?gm:0)*mult,vega:(finite(vg)?vg:0)*mult
        };
      });
      const insts=allInsts.filter(o=>Math.abs(o.gamma)>1e-12||Math.abs(o.vega)>1e-12);
      if(!insts.length)throw Error("finance.greeksHedge 需要至少 1 个非零 Gamma 或 Vega 的期权对冲工具（纯标的股票 Delta=1/Gamma=0/Vega=0 会自动计入 underlyingHedge）。");
      let chosen=[],qtys=[];
      if(insts.length===1){
        const o=insts[0];
        const target=String(a.neutralize||"").toLowerCase()==="vega"?"vega":"gamma";
        const q=target==="vega"?(Math.abs(o.vega)>1e-12?-pVega/o.vega:0):(Math.abs(o.gamma)>1e-12?-pGamma/o.gamma:0);
        chosen=[o];qtys=[q];
      }else{
        let o1=insts[0],o2=insts[1],det=o1.gamma*o2.vega-o2.gamma*o1.vega;
        if(Math.abs(det)<1e-14&&insts.length>2){
          for(let i=0;i<insts.length;i++){
            for(let j=i+1;j<insts.length;j++){
              const cand=insts[i].gamma*insts[j].vega-insts[j].gamma*insts[i].vega;
              if(Math.abs(cand)>Math.abs(det)){o1=insts[i];o2=insts[j];det=cand;}
            }
          }
        }
        if(Math.abs(det)<1e-14)throw Error("两只对冲期权的 Gamma/Vega 线性相关，无法同时实现 Gamma-Vega 中性。");
        const n1=(-pGamma*o2.vega-o2.gamma*(-pVega))/det;
        const n2=(o1.gamma*(-pVega)-(-pGamma)*o1.vega)/det;
        chosen=[o1,o2];qtys=[n1,n2];
      }
      const optDelta=qtys.reduce((s,q,i)=>s+q*chosen[i].delta,0);
      const optGamma=qtys.reduce((s,q,i)=>s+q*chosen[i].gamma,0);
      const optVega=qtys.reduce((s,q,i)=>s+q*chosen[i].vega,0);
      const rawShares=-(pDelta+optDelta);
      const underlyingShares=Math.abs(rawShares)<1e-10?0:rawShares;
      return {
        kind:"greeksHedge",
        initialPortfolio:{delta:roundSig(pDelta,6),gamma:roundSig(pGamma,6),vega:roundSig(pVega,6)},
        optionHedges:qtys.map((q,i)=>({name:chosen[i].name,quantity:roundSig(q,6),direction:q>=0?"买入(做多)":"卖出(做空)",deltaContrib:roundSig(q*chosen[i].delta,6),gammaContrib:roundSig(q*chosen[i].gamma,6),vegaContrib:roundSig(q*chosen[i].vega,6)})),
        underlyingHedge:{shares:roundSig(underlyingShares,6),direction:underlyingShares>=0?"买入(做多)标的":"卖出(做空)标的"},
        postHedgeResidual:{
          delta:Math.abs(pDelta+optDelta+underlyingShares)<1e-10?0:roundSig(pDelta+optDelta+underlyingShares,6),
          gamma:Math.abs(pGamma+optGamma)<1e-10?0:roundSig(pGamma+optGamma,6),
          vega:Math.abs(pVega+optVega)<1e-10?0:roundSig(pVega+optVega,6)
        }
      };
    }
    if(kind==="portfolio"){
      let names=[],mu=[],cov=[];
      let rf=a.rf!=null?parseRate(a.rf):0;
      const allowShort=Boolean(a.allowShort);
      const conf=a.confidence!=null?(parseNum(a.confidence)>1?parseNum(a.confidence)/100:parseNum(a.confidence)):0.95;
      const notional=a.notional!=null&&parseNum(a.notional)>0?parseNum(a.notional):null;
      if(Array.isArray(a.assets)&&a.assets.length>=2&&Array.isArray(a.assets[0]?.returns)){
        const ppy=Math.max(1,Number(a.periodsPerYear)||12);
        names=a.assets.map((x,i)=>String(x.name||`资产${i+1}`));
        const rets=a.assets.map(x=>x.returns.map(parseNum).filter(finite));
        const T=Math.min(...rets.map(r=>r.length));
        if(T<3)throw Error("finance.portfolio.assets 每项至少需要 3 期收益率。");
        const mPer=rets.map(r=>r.slice(0,T).reduce((s,v)=>s+v,0)/T);
        mu=mPer.map(m=>m*ppy);
        const n=names.length;
        cov=Array.from({length:n},()=>Array(n).fill(0));
        for(let i=0;i<n;i++){
          for(let j=i;j<n;j++){
            let s=0;for(let t=0;t<T;t++)s+=(rets[i][t]-mPer[i])*(rets[j][t]-mPer[j]);
            const v=(s/(T-1))*ppy;cov[i][j]=v;cov[j][i]=v;
          }
        }
      }else{
        const rawMu=a.expectedReturns??a.means??a.returns;
        if(!Array.isArray(rawMu)||rawMu.length<2)throw Error("finance.portfolio 需要至少 2 项资产的 expectedReturns（或 assets:[{name,returns}]）。");
        mu=rawMu.map(parseRate);
        const n=mu.length;
        names=Array.isArray(a.names)&&a.names.length===n?a.names.map(String):Array.from({length:n},(_,i)=>`资产${i+1}`);
        if(Array.isArray(a.covMatrix)&&a.covMatrix.length===n){
          cov=a.covMatrix.map(row=>row.map(parseNum));
        }else{
          const rawVols=a.volatilities??a.stds??a.vols;
          if(!Array.isArray(rawVols)||rawVols.length!==n)throw Error("finance.portfolio 需要 covMatrix 或 volatilities + corrMatrix。");
          const pRate=makeRateParser(rawMu,rawVols,a.rf);
          mu=rawMu.map(pRate);
          const vols=rawVols.map(pRate);
          if(a.rf!=null)rf=pRate(a.rf);
          const corrIn=a.corrMatrix??a.corr;
          const corr=Array.isArray(corrIn)&&corrIn.length===n
            ? corrIn.map(row=>row.map(parseNum))
            : Array.from({length:n},(_,i)=>Array.from({length:n},(__,j)=>i===j?1:0));
          cov=Array.from({length:n},(_,i)=>Array.from({length:n},(__,j)=>vols[i]*vols[j]*corr[i][j]));
        }
      }
      const n=mu.length;
      const vols=cov.map((r,i)=>Math.sqrt(Math.max(1e-14,r[i])));
      const matVec=(M,v)=>M.map(row=>row.reduce((s,x,j)=>s+x*v[j],0));
      const dotV=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
      const zAlpha=normInv(conf),phiZ=normPdf(zAlpha);
      const summarizePort=w=>{
        const sw=matVec(cov,w);
        const variance=Math.max(1e-16,dotV(w,sw));
        const vol=Math.sqrt(variance);
        const ret=dotV(w,mu);
        const sharpe=(ret-rf)/vol;
        const dr=dotV(w,vols)/vol;
        const rcPct=w.map((wi,i)=>roundSig(((wi*sw[i])/variance)*100,4));
        const varRate=-(ret-zAlpha*vol);
        const cvarRate=-(ret-vol*(phiZ/(1-conf)));
        return {
          weights:Object.fromEntries(names.map((nm,i)=>[nm,roundSig(w[i]*100,4)])),
          weightsPct:w.map(wi=>roundSig(wi*100,4)),
          expectedReturnPct:roundSig(ret*100,4),
          volatilityPct:roundSig(vol*100,4),
          sharpe:roundSig(sharpe,5),
          diversificationRatio:roundSig(dr,5),
          riskContributionPct:Object.fromEntries(names.map((nm,i)=>[nm,rcPct[i]])),
          varPct:roundSig(varRate*100,4),
          cvarPct:roundSig(cvarRate*100,4),
          ...(notional?{varAmount:roundSig(varRate*notional,6),cvarAmount:roundSig(cvarRate*notional,6)}:{})
        };
      };
      const invCov=invertSmall(cov);
      const ones=Array(n).fill(1);
      // 1) Equal weight
      const wEq=ones.map(()=>1/n);
      // 2) GMV
      let wGmv=wEq.slice();
      if(invCov){
        const iv1=matVec(invCov,ones);
        const den=dotV(ones,iv1);
        const unconst=iv1.map(x=>x/den);
        if(allowShort||unconst.every(x=>x>=-1e-10)){
          wGmv=allowShort?unconst:unconst.map(x=>Math.max(0,x));
          const s=wGmv.reduce((a,b)=>a+b,0);wGmv=wGmv.map(x=>x/s);
        }else{
          // Projected gradient descent on unit simplex for exact long-only GMV
          const maxDiag=Math.max(...cov.map((r,i)=>r[i]));
          let w=wEq.slice(),step=0.5/Math.max(1e-8,maxDiag*n);
          for(let it=0;it<2000;it++){
            const grad=matVec(cov,w);
            const next=projectSimplex(w.map((wi,i)=>wi-step*grad[i]));
            const diff=Math.max(...next.map((x,i)=>Math.abs(x-w[i])));
            w=next;
            if(diff<1e-12)break;
          }
          wGmv=w;
        }
      }
      // 3) Max Sharpe (Tangency)
      const excess=mu.map(m=>m-rf);
      let wMsr=wGmv.slice();
      const solveLongOnlyMsr=()=>{
        const obj=w=>{const v=Math.sqrt(Math.max(1e-16,dotV(w,matVec(cov,w))));return (dotV(w,excess))/v;};
        let bestW=wEq.slice(),bestVal=obj(bestW);
        for(const cand of [wGmv,wEq,...Array.from({length:n},(_,k)=>ones.map((_,i)=>i===k?1:0))]){
          const val=obj(cand);if(val>bestVal){bestVal=val;bestW=cand.slice();}
        }
        let w=bestW.slice();
        for(let it=0;it<1500;it++){
          const sw=matVec(cov,w);
          const v2=Math.max(1e-16,dotV(w,sw)),v=Math.sqrt(v2),ex=dotV(w,excess);
          const grad=excess.map((ei,i)=>(ei*v-ex*sw[i]/v)/v2);
          let lr=0.2,improved=false;
          for(let ls=0;ls<18;ls++){
            const cand=projectSimplex(w.map((wi,i)=>wi+lr*grad[i]));
            if(obj(cand)>bestVal+1e-13){bestVal=obj(cand);w=cand;improved=true;break;}
            lr*=0.4;
          }
          if(!improved)break;
        }
        return w;
      };
      if(invCov){
        const ive=matVec(invCov,excess);
        const den=dotV(ones,ive);
        const unconst=Math.abs(den)>1e-12?ive.map(x=>x/den):null;
        if(unconst&&(allowShort||(den>0&&unconst.every(x=>x>=-1e-10)))){
          wMsr=allowShort?unconst:unconst.map(x=>Math.max(0,x));
          const s=wMsr.reduce((a,b)=>a+b,0);wMsr=wMsr.map(x=>x/s);
        }else if(!allowShort){
          wMsr=solveLongOnlyMsr();
        }
      }else if(!allowShort){
        wMsr=solveLongOnlyMsr();
      }
      // 4) Risk Parity (ERC, Spinu 2013 cyclical coordinate descent)
      const yErc=vols.map(v=>1/Math.max(1e-8,v));
      for(let it=0;it<400;it++){
        let maxD=0;
        for(let i=0;i<n;i++){
          let bi=0;for(let j=0;j<n;j++)if(j!==i)bi+=cov[i][j]*yErc[j];
          const nxt=(-bi+Math.sqrt(bi*bi+4*cov[i][i]/n))/(2*cov[i][i]);
          maxD=Math.max(maxD,Math.abs(nxt-yErc[i]));
          yErc[i]=nxt;
        }
        if(maxD<1e-13)break;
      }
      const ySum=yErc.reduce((s,x)=>s+x,0);
      const wErc=yErc.map(x=>x/ySum);

      let customPort=null;
      const rawCw=a.customWeights??a.weights;
      if(Array.isArray(rawCw)&&rawCw.length===n){
        const cw=rawCw.map(parseNum);
        const s=cw.reduce((x,y)=>x+y,0);
        if(finite(s)&&Math.abs(s)>1e-9)customPort=summarizePort(cw.map(x=>x/s));
      }
      return {
        kind:"portfolio",names,rfPct:roundSig(rf*100,4),allowShort,confidencePct:roundSig(conf*100,3),
        ...(notional?{notional}:{}),
        equalWeight:summarizePort(wEq),
        gmv:summarizePort(wGmv),
        maxSharpe:summarizePort(wMsr),
        riskParity:summarizePort(wErc),
        ...(customPort?{custom:customPort}:{})
      };
    }
    if(kind==="lbo"){
      const ebitda0=numReq("entryEbitda","entryEbitda"),years=Math.max(1,Math.min(15,Math.trunc(parseNum(a.years??5))));
      const entryMult=a.entryMultiple!=null?parseNum(a.entryMultiple):(a.entryEv!=null?parseNum(a.entryEv)/ebitda0:NaN);
      if(!finite(entryMult)||entryMult<=0)throw Error("finance.lbo 需要 entryMultiple 或 entryEv。");
      const exitMult=a.exitMultiple!=null?parseNum(a.exitMultiple):entryMult;
      const entryEv=a.entryEv!=null?parseNum(a.entryEv):ebitda0*entryMult;
      const fees=finite(parseNum(a.transactionFees))?parseNum(a.transactionFees):0;
      const pRate=makeRateParser(a.debtRate,a.taxRate,a.ebitdaGrowth,a.debtPct);
      const entryDebt=a.debt!=null?parseNum(a.debt):(a.debtMultiple!=null?parseNum(a.debtMultiple)*ebitda0:(a.debtPct!=null?entryEv*pRate(a.debtPct):NaN));
      if(!finite(entryDebt)||entryDebt<0)throw Error("finance.lbo 需要 debt、debtMultiple 或 debtPct。");
      const entryEquity=entryEv+fees-entryDebt;
      if(entryEquity<=0)throw Error("entryEquity 须大于 0。");
      const debtRate=pRate(a.debtRate);
      if(!finite(debtRate))throw Error("finance.lbo 需要有效 debtRate。");
      const rawTax=a.taxRate!=null?pRate(a.taxRate):0.25;
      const taxRate=finite(rawTax)?rawTax:0.25;
      const rawSweep=a.cashSweepPct!=null?parseRate(a.cashSweepPct):1.0;
      const sweepPct=finite(rawSweep)?(rawSweep>1.5?rawSweep/100:rawSweep):1.0;
      const seriesOf=(val,def)=>{
        if(Array.isArray(val)&&val.length)return Array.from({length:years},(_,i)=>parseNum(val[Math.min(i,val.length-1)]));
        const n=val!=null?parseNum(val):def;
        return Array(years).fill(finite(n)?n:def);
      };
      let ebitdas;
      if(Array.isArray(a.ebitdaList)&&a.ebitdaList.length>=years){
        ebitdas=a.ebitdaList.slice(0,years).map(parseNum);
      }else{
        const grs=Array.isArray(a.ebitdaGrowth)?a.ebitdaGrowth.map(pRate):Array(years).fill(a.ebitdaGrowth!=null?pRate(a.ebitdaGrowth):0);
        ebitdas=[];let cur=ebitda0;
        for(let t=0;t<years;t++){cur=cur*(1+(finite(grs[Math.min(t,grs.length-1)])?grs[Math.min(t,grs.length-1)]:0));ebitdas.push(cur);}
      }
      const das=seriesOf(a.da??a.depreciation,0);
      const capexs=seriesOf(a.capex,0);
      const nwcs=seriesOf(a.deltaNwc??a.nwcChange,0);
      let debt=entryDebt,cash=finite(parseNum(a.initialCash))?parseNum(a.initialCash):0,cumTaxShield=0,cumInterest=0,cumFcf=0;
      const schedule=[];
      for(let t=0;t<years;t++){
        const begDebt=debt,ebitda=ebitdas[t],da=das[t],capex=Math.abs(capexs[t]),dNwc=nwcs[t];
        const ebit=ebitda-da;
        const interest=begDebt*debtRate;
        const ebt=ebit-interest;
        const tax=Math.max(0,ebt*taxRate);
        const taxShield=Math.max(0,Math.min(Math.max(0,ebit),interest))*taxRate;
        const netIncome=ebt-tax;
        const fcf=netIncome+da-capex-dNwc;
        let paydown=0;
        if(fcf>=0){
          const sweepable=fcf*sweepPct;
          paydown=Math.min(begDebt,sweepable);
          debt=begDebt-paydown;
          cash+=(fcf-paydown);
        }else{
          // Negative FCF draws cash first, then revolver/debt
          const need=-fcf;
          const fromCash=Math.min(cash,need);
          cash-=fromCash;
          debt+=(need-fromCash);
        }
        cumTaxShield+=taxShield;cumInterest+=interest;cumFcf+=fcf;
        schedule.push({
          year:t+1,begDebt:roundSig(begDebt,6),ebitda:roundSig(ebitda,6),da:roundSig(da,6),ebit:roundSig(ebit,6),
          interest:roundSig(interest,6),ebt:roundSig(ebt,6),tax:roundSig(tax,6),taxShield:roundSig(taxShield,6),
          capex:roundSig(capex,6),deltaNwc:roundSig(dNwc,6),leveredFcf:roundSig(fcf,6),
          debtPaydown:roundSig(paydown,6),endDebt:roundSig(debt,6),endCash:roundSig(cash,6)
        });
      }
      const exitEbitda=ebitdas[years-1];
      const exitEv=exitEbitda*exitMult;
      const exitNetDebt=debt-cash;
      const exitEquity=exitEv-exitNetDebt;
      const mom=exitEquity/entryEquity;
      const irr=mom>0?Math.pow(mom,1/years)-1:null;
      const ebitdaBridge=(exitEbitda-ebitda0)*entryMult;
      const multBridge=exitEbitda*(exitMult-entryMult);
      const delevBridge=(entryDebt-fees)-exitNetDebt;
      const totalGain=exitEquity-entryEquity;
      return {
        kind:"lbo",years,entryEv:roundSig(entryEv,6),entryDebt:roundSig(entryDebt,6),entryEquity:roundSig(entryEquity,6),
        exitEbitda:roundSig(exitEbitda,6),exitEv:roundSig(exitEv,6),endingDebt:roundSig(debt,6),endingCash:roundSig(cash,6),
        exitNetDebt:roundSig(exitNetDebt,6),exitEquity:roundSig(exitEquity,6),
        cumulativeInterest:roundSig(cumInterest,6),cumulativeTaxShield:roundSig(cumTaxShield,6),cumulativeFcf:roundSig(cumFcf,6),
        mom:roundSig(mom,5),moic:roundSig(mom,5),
        ...(irr!=null?{irr:roundSig(irr,6),irrPct:roundSig(irr*100,4)}:{}),
        valueBridge:{
          totalEquityGain:roundSig(totalGain,6),
          ebitdaGrowth:roundSig(ebitdaBridge,6),
          multipleExpansion:roundSig(multBridge,6),
          deleveraging:roundSig(delevBridge,6),
          ebitdaGrowthSharePct:totalGain?roundSig((ebitdaBridge/totalGain)*100,4):0,
          multipleExpansionSharePct:totalGain?roundSig((multBridge/totalGain)*100,4):0,
          deleveragingSharePct:totalGain?roundSig((delevBridge/totalGain)*100,4):0
        },
        schedule
      };
    }
    if(kind==="credit"){
      const out={kind:"credit"};
      const altSrc=a.altman&&typeof a.altman==="object"?{...a,...a.altman}:a;
      const merSrc=a.merton&&typeof a.merton==="object"?{...a,...a.merton}:a;
      if(altSrc.totalAssets!=null){
        const ta=parseNum(altSrc.totalAssets),wc=parseNum(altSrc.workingCapital??0),re=parseNum(altSrc.retainedEarnings??0);
        const ebit=parseNum(altSrc.ebit??0),mve=parseNum(altSrc.marketValueEquity??altSrc.equity??0),tl=parseNum(altSrc.totalLiabilities??altSrc.liabilities??0),sales=parseNum(altSrc.sales??altSrc.revenue??0);
        if(!finite(ta)||ta<=0||!finite(tl)||tl<=0)throw Error("Altman Z-Score 需要 totalAssets > 0 与 totalLiabilities > 0。");
        const variant=String(altSrc.variant||"public").toLowerCase().trim();
        const x1=wc/ta,x2=re/ta,x3=ebit/ta,x4=mve/tl,x5=sales/ta;
        const zDoublePrimeBase=6.56*x1+3.26*x2+6.72*x3+1.05*x4;
        const zDoublePrimeEmVal=3.25+zDoublePrimeBase;
        const emRating=v=>v>=8.15?"AAA":v>=7.60?"AA+":v>=7.30?"AA":v>=7.00?"AA-":v>=6.85?"A+":v>=6.65?"A":v>=6.40?"A-":v>=6.25?"BBB+":v>=5.85?"BBB":v>=5.65?"BBB-":v>=5.25?"BB+":v>=4.95?"BB":v>=4.75?"BB-":v>=4.50?"B+":v>=4.15?"B":v>=3.75?"B-":v>=3.20?"CCC+":v>=2.50?"CCC":v>=1.75?"CCC-":"D";
        const emZone=zDoublePrimeEmVal>5.85?"安全区 (Safe Zone)":zDoublePrimeEmVal>=4.35?"灰色地带 (Grey Zone)":"困境/高危区 (Distress Zone)";
        let z,safeThr,distressThr,modelLabel,constant=0;
        if(variant==="private"){z=0.717*x1+0.847*x2+3.107*x3+0.420*x4+0.998*x5;safeThr=2.90;distressThr=1.23;modelLabel="Altman Z' (非上市公司制造业)";}
        else if(variant==="emerging"||variant==="em"||variant==="emerging_market"||variant==="zdoubleprime_em"||variant==="z''_em"){z=zDoublePrimeEmVal;safeThr=5.85;distressThr=4.35;constant=3.25;modelLabel="Altman Z''-EM (新兴市场/非制造业含 +3.25 常数项)";}
        else if(variant==="nonmanufacturing"||variant==="non_manufacturing"||variant==="zdoubleprime"||variant==="z''"){z=zDoublePrimeBase;safeThr=2.60;distressThr=1.10;modelLabel="Altman Z'' (非制造业标准无常数项)";}
        else{z=1.2*x1+1.4*x2+3.3*x3+0.6*x4+1.0*x5;safeThr=2.99;distressThr=1.81;modelLabel="Altman Z (上市制造业)";}
        const zone=z>safeThr?"安全区 (Safe Zone)":z>=distressThr?"灰色地带 (Grey Zone)":"困境/高危区 (Distress Zone)";
        out.altman={
          variant,modelLabel,constant,
          x1:roundSig(x1,5),x2:roundSig(x2,5),x3:roundSig(x3,5),x4:roundSig(x4,5),x5:roundSig(x5,5),
          zScore:roundSig(z,5),zone,thresholds:{safeAbove:safeThr,distressBelow:distressThr},
          ...(constant===3.25?{bondRatingEquivalent:emRating(zDoublePrimeEmVal),zDoublePrimeWithoutConstant:roundSig(zDoublePrimeBase,5)}:{}),
          zDoublePrimeEm:{
            formula:"Z''_EM = 3.25 + 6.56*X1 + 3.26*X2 + 6.72*X3 + 1.05*X4",
            constant:3.25,
            zScore:roundSig(zDoublePrimeEmVal,5),
            zScoreWithoutConstant:roundSig(zDoublePrimeBase,5),
            zone:emZone,
            thresholds:{safeAbove:5.85,distressBelow:4.35},
            bondRatingEquivalent:emRating(zDoublePrimeEmVal)
          }
        };
      }
      const vRaw=merSrc.assetValue??merSrc.V;
      const dRaw=merSrc.debtFace??merSrc.debt??merSrc.D??merSrc.faceValue;
      const sigRaw=merSrc.assetVol??merSrc.volatility??merSrc.sigma??merSrc.vol;
      if(vRaw!=null&&dRaw!=null&&sigRaw!=null){
        const rRaw=merSrc.rate??merSrc.rf??merSrc.riskFreeRate;
        const muRaw=merSrc.assetDrift??merSrc.expectedAssetReturn??merSrc.mu??merSrc.drift;
        const pRate=makeRateParser(sigRaw,rRaw,muRaw,merSrc.lgd);
        const V=parseNum(vRaw),D=parseNum(dRaw),sig=pRate(sigRaw);
        const T=parseNum(merSrc.years??merSrc.maturity??merSrc.T);
        const r=pRate(rRaw);
        const mu=muRaw!=null?pRate(muRaw):r;
        if(!finite(sig)||!finite(r)||!finite(mu)||!finite(T)||V<=0||D<=0||sig<=0||T<=0)throw Error("Merton 模型参数无效。");
        const sqrtT=Math.sqrt(T),lnVD=Math.log(V/D);
        const ddPhys=(lnVD+(mu-0.5*sig*sig)*T)/(sig*sqrtT);
        const pdPhys=normCdf(-ddPhys);
        const d1Rn=(lnVD+(r+0.5*sig*sig)*T)/(sig*sqrtT);
        const d2Rn=d1Rn-sig*sqrtT;
        const pdRn=normCdf(-d2Rn);
        const discD=D*Math.exp(-r*T);
        const E0=V*normCdf(d1Rn)-discD*normCdf(d2Rn);
        const B0=V-E0;
        const yD=B0>0?-Math.log(B0/D)/T:NaN;
        const spread=yD-r;
        const lgd=merSrc.lgd!=null?pRate(merSrc.lgd):null;
        const ead=merSrc.ead!=null&&finite(parseNum(merSrc.ead))?parseNum(merSrc.ead):D;
        out.merton={
          assetValue:V,debtFace:D,assetVolPct:roundSig(sig*100,4),years:T,ratePct:roundSig(r*100,4),assetDriftPct:roundSig(mu*100,4),
          ddPhysical:roundSig(ddPhys,5),pdPhysical:roundSig(pdPhys,6),pdPhysicalPct:roundSig(pdPhys*100,4),
          d1RiskNeutral:roundSig(d1Rn,5),ddRiskNeutral:roundSig(d2Rn,5),pdRiskNeutral:roundSig(pdRn,6),pdRiskNeutralPct:roundSig(pdRn*100,4),
          equityValueE0:roundSig(E0,6),riskyDebtValueB0:roundSig(B0,6),riskFreeDebtPv:roundSig(discD,6),
          impliedDebtYieldPct:roundSig(yD*100,4),creditSpreadPct:roundSig(spread*100,4),creditSpreadBps:roundSig(spread*10000,5),
          ...(lgd!=null?{lgdPct:roundSig(lgd*100,4),ead:roundSig(ead,6),expectedLossPhysical:roundSig(ead*pdPhys*lgd,6),expectedLossRiskNeutral:roundSig(ead*pdRn*lgd,6)}:{})
        };
      }
      if(!out.altman&&!out.merton)throw Error("finance.credit 需要 Altman 参数(totalAssets 等)或 Merton 参数(assetValue/debtFace/assetVol/years/rate)。");
      return out;
    }
    if(kind==="yieldcurve"||kind==="yield_curve"){
      const freq=Math.max(1,Math.trunc(Number(a.freq)||1));
      const step=1/freq;
      const rawYs=Array.isArray(a.parYields)?a.parYields.map(it=>typeof it==="object"?(it.yield??it.parYield??it.parRate??it.rate):it):[];
      const rawZs=Array.isArray(a.spotRates)?a.spotRates.map(it=>typeof it==="object"?(it.rate??it.spotRate):it):[];
      const pRate=makeRateParser(rawYs,rawZs,a.bond?.couponRate);
      let spots=[];
      if(rawYs.length){
        const normYs=rawYs.map(pRate);
        const pars=a.parYields.map((it,i)=>({t:typeof it==="object"?parseNum(it.maturity??it.years??(i+1)*step):(i+1)*step,y:normYs[i]}));
        let sumDf=0;
        for(let i=0;i<pars.length;i++){
          const {t,y}=pars[i];
          const c=y/freq;
          const df=(1-c*sumDf)/(1+c);
          const z=freq*(Math.pow(df,-1/(freq*t))-1);
          sumDf+=df;
          spots.push({maturity:t,parYieldPct:roundSig(y*100,5),spotRate:z,spotRatePct:roundSig(z*100,5),discountFactor:roundSig(df,6)});
        }
      }else if(rawZs.length){
        const normZs=rawZs.map(pRate);
        spots=a.spotRates.map((it,i)=>{
          const t=typeof it==="object"?parseNum(it.maturity??it.years??(i+1)*step):(i+1)*step;
          const z=normZs[i];
          const df=1/Math.pow(1+z/freq,freq*t);
          return {maturity:t,spotRate:z,spotRatePct:roundSig(z*100,5),discountFactor:roundSig(df,6)};
        });
      }else throw Error("finance.yieldCurve 需要 parYields 或 spotRates 数组。");
      const forwards=[];
      for(let i=0;i<spots.length;i++){
        for(let j=i+1;j<spots.length;j++){
          const t1=spots[i].maturity,t2=spots[j].maturity;
          const df1=1/Math.pow(1+spots[i].spotRate/freq,freq*t1);
          const df2=1/Math.pow(1+spots[j].spotRate/freq,freq*t2);
          const fwd=freq*(Math.pow(df1/df2,1/(freq*(t2-t1)))-1);
          forwards.push({label:`f(${t1},${t2})`,from:t1,to:t2,forwardRate:roundSig(fwd,6),forwardRatePct:roundSig(fwd*100,5)});
        }
      }
      let bondValuation;
      if(a.bond&&typeof a.bond==="object"){
        const bFace=a.bond.face!=null?parseNum(a.bond.face):100;
        const bCpnRate=pRate(a.bond.couponRate);
        const bYears=parseNum(a.bond.years??spots.at(-1).maturity);
        const bFreq=Math.max(1,Math.trunc(Number(a.bond.freq)||freq));
        const nP=Math.round(bYears*bFreq),cpn=(bFace*bCpnRate)/bFreq;
        const spotAt=(t,bumpIdx=-1,bumpVal=0)=>{
          const idx=spots.findIndex(s=>Math.abs(s.maturity-t)<1e-6);
          if(idx>=0)return spots[idx].spotRate+(idx===bumpIdx?bumpVal:0);
          // Linear interpolation on spot curve
          for(let k=0;k<spots.length-1;k++){
            if(t>=spots[k].maturity&&t<=spots[k+1].maturity){
              const w=(t-spots[k].maturity)/(spots[k+1].maturity-spots[k].maturity);
              const r0=spots[k].spotRate+(k===bumpIdx?bumpVal:0);
              const r1=spots[k+1].spotRate+(k+1===bumpIdx?bumpVal:0);
              return r0*(1-w)+r1*w;
            }
          }
          const last=spots.length-1;
          return spots[last].spotRate+(last===bumpIdx?bumpVal:0);
        };
        const priceBond=(bumpIdx=-1,bumpVal=0)=>{
          let pv=0;
          for(let k=1;k<=nP;k++){
            const t=k/bFreq,cf=k===nP?cpn+bFace:cpn,z=spotAt(t,bumpIdx,bumpVal);
            pv+=cf/Math.pow(1+z/bFreq,k);
          }
          return pv;
        };
        const p0=priceBond();
        const dy=0.0001;
        const krds=spots.filter(s=>s.maturity<=bYears+1e-6).map((s,idx)=>{
          const pUp=priceBond(idx,dy),pDn=priceBond(idx,-dy);
          const krd=(pDn-pUp)/(2*p0*dy);
          return {maturity:s.maturity,spotRatePct:s.spotRatePct,krd:roundSig(krd,5)};
        });
        const effDur=krds.reduce((sum,x)=>sum+x.krd,0);
        // Solve YTM of priced bond
        let lo=-0.1,hi=1.0;
        const pvYtm=y=>{let s=0;for(let k=1;k<=nP;k++){const cf=k===nP?cpn+bFace:cpn;s+=cf/Math.pow(1+y/bFreq,k);}return s;};
        for(let it=0;it<80;it++){const m=(lo+hi)/2;if(pvYtm(m)>p0)lo=m;else hi=m;}
        bondValuation={face:bFace,couponRatePct:roundSig(bCpnRate*100,4),years:bYears,price:roundSig(p0,6),ytmPct:roundSig(((lo+hi)/2)*100,4),keyRateDurations:krds,effectiveDuration:roundSig(effDur,5)};
      }
      return {kind:"yieldCurve",freq,curve:spots.map(s=>({maturity:s.maturity,...(s.parYieldPct!=null?{parYieldPct:s.parYieldPct}:{}),spotRatePct:s.spotRatePct,discountFactor:s.discountFactor})),forwards,...(bondValuation?{bondValuation}:{})};
    }
    if(kind==="convertible"||kind==="convertible_bond"||kind==="convertiblebond"){
      const isLattice=a.marketPrice==null||a.volatility!=null||a.vol!=null||a.rf!=null||a.riskFreeRate!=null||a.creditSpread!=null||a.steps!=null||a.callPrice!=null||a.putPrice!=null||a.maturity!=null||a.spotPrice!=null||a.faceValue!=null;
      const computeDilution=(S0,convPrice,convRatio,faceVal)=>{
        if(a.basicShares==null||!finite(parseNum(a.basicShares))||parseNum(a.basicShares)<=0)return null;
        const basic=parseNum(a.basicShares);
        const rawOpts=Array.isArray(a.options)?a.options:[];
        let optDilutive=0;
        const optionTranches=rawOpts.map((op,idx)=>{
          const sh=parseNum(op?.shares??op?.count??op?.quantity);
          const K=parseNum(op?.strike??op?.exercisePrice);
          if(!finite(sh)||!finite(K)||sh<=0||K<0)return {tranche:idx+1,shares:0,strike:K,inTheMoney:false,netDilutiveShares:0};
          const itm=K<S0;
          const proceeds=itm?sh*K:0;
          const repurchased=itm&&S0>0?proceeds/S0:0;
          const netSh=itm?Math.max(0,sh-repurchased):0;
          optDilutive+=netSh;
          return {
            tranche:idx+1,
            ...(op?.name?{name:String(op.name)}:{}),
            shares:roundSig(sh,6),strike:roundSig(K,5),inTheMoney:itm,
            proceeds:roundSig(proceeds,6),sharesRepurchased:roundSig(repurchased,6),
            netDilutiveShares:roundSig(netSh,6)
          };
        });
        const rsus=Math.max(0,finite(parseNum(a.rsus))?parseNum(a.rsus):0);
        const convPrin=a.convertiblePrincipal!=null&&finite(parseNum(a.convertiblePrincipal))&&parseNum(a.convertiblePrincipal)>0?parseNum(a.convertiblePrincipal):0;
        const ifConvShares=convPrin>0?(finite(convPrice)&&convPrice>0?convPrin/convPrice:(convPrin/faceVal)*convRatio):0;
        const convItm=finite(convPrice)&&convPrice>0?S0>=convPrice:false;
        const dilutedShares=basic+optDilutive+rsus+ifConvShares;
        const dilutionPct=((dilutedShares-basic)/basic)*100;
        const ownershipDilutionPct=dilutedShares>0?((dilutedShares-basic)/dilutedShares)*100:0;
        return {
          basicShares:roundSig(basic,6),
          dilutedShares:roundSig(dilutedShares,6),
          dilutionPct:roundSig(dilutionPct,4),
          ownershipDilutionPct:roundSig(ownershipDilutionPct,4),
          breakdown:{
            basicShares:roundSig(basic,6),
            tsmOptionShares:roundSig(optDilutive,6),
            rsus:roundSig(rsus,6),
            ifConvertedShares:roundSig(ifConvShares,6),
            convertiblePrincipal:roundSig(convPrin,6),
            convertibleInTheMoney:convItm,
            dilutedSharesExclOtmConvertible:roundSig(basic+optDilutive+rsus+(convItm?ifConvShares:0),6),
            optionTranches
          }
        };
      };
      if(!isLattice){
        const face=a.face!=null?parseNum(a.face):100,freq=Math.max(1,Math.trunc(Number(a.freq)||1));
        const rawCred=a.creditYield??a.straightYield??a.discountRate;
        const pRate=makeRateParser(rawCred,a.couponRate,a.couponRates);
        const creditYld=pRate(rawCred);
        const S=numReq("stockPrice"),mktPx=numReq("marketPrice");
        const convPrice=a.conversionPrice!=null?parseNum(a.conversionPrice):(a.conversionRatio!=null?face/parseNum(a.conversionRatio):NaN);
        const convRatio=a.conversionRatio!=null?parseNum(a.conversionRatio):(a.conversionPrice!=null?face/parseNum(a.conversionPrice):NaN);
        if(!finite(creditYld)||!finite(convRatio)||convRatio<=0)throw Error("finance.convertible 需要 creditYield 与 conversionPrice（或 conversionRatio）。");
        const r=creditYld/freq;
        const rawRedemp=a.redemptionPrice??a.maturityRedemption??a.redemptionValue??a.finalRedemption;
        const hasCustomRedemp=rawRedemp!=null&&finite(parseNum(rawRedemp));
        const redemp=hasCustomRedemp?parseNum(rawRedemp):face;
        const redempIncludesLast=a.redemptionIncludesLastCoupon!=null?Boolean(a.redemptionIncludesLastCoupon):(hasCustomRedemp&&redemp>face);
        let cfs=[],years;
        if(Array.isArray(a.cashflows)&&a.cashflows.length){
          cfs=a.cashflows.map(parseNum);
          if(cfs.some(v=>!finite(v)))throw Error("finance.convertible.cashflows 包含无效数值。");
          years=a.years!=null?parseNum(a.years):cfs.length/freq;
        }else if(Array.isArray(a.couponRates)&&a.couponRates.length){
          const rates=a.couponRates.map(pRate);
          if(rates.some(v=>!finite(v)))throw Error("finance.convertible.couponRates 包含无效数值。");
          const n=rates.length;
          years=a.years!=null?parseNum(a.years):n/freq;
          cfs=rates.map((cr,idx)=>{
            const cpn=(face*cr)/freq;
            return idx===n-1?(redempIncludesLast?redemp:cpn+redemp):cpn;
          });
        }else if(Array.isArray(a.coupons)&&a.coupons.length){
          const allRates=a.coupons.every(v=>(typeof v==="string"&&/%|％/.test(v))||(finite(parseNum(v))&&Math.abs(parseNum(v))<0.5));
          const cpns=a.coupons.map(v=>allRates?(face*parseFracRate(v))/freq:parseNum(v));
          if(cpns.some(v=>!finite(v)))throw Error("finance.convertible.coupons 包含无效数值。");
          const n=cpns.length;
          years=a.years!=null?parseNum(a.years):n/freq;
          cfs=cpns.map((cpn,idx)=>idx===n-1?(redempIncludesLast?redemp:cpn+redemp):cpn);
        }else{
          years=numReq("years");
          const cRate=a.couponRate!=null?pRate(a.couponRate):0;
          if(!finite(cRate))throw Error("finance.convertible.couponRate 无效。");
          const n=Math.max(1,Math.round(years*freq)),cpn=(face*cRate)/freq;
          for(let t=1;t<=n;t++)cfs.push(t===n?(redempIncludesLast?redemp:cpn+redemp):cpn);
        }
        let pureBond=0;
        for(let t=1;t<=cfs.length;t++)pureBond+=cfs[t-1]/Math.pow(1+r,t);
        let yLo=-0.5,yHi=2.0;
        const pvAt=y=>{let s=0;for(let t=1;t<=cfs.length;t++)s+=cfs[t-1]/Math.pow(1+y/freq,t);return s;};
        let straightYtm=null;
        if(pvAt(yLo)>=mktPx&&pvAt(yHi)<=mktPx){
          for(let it=0;it<80;it++){const m=(yLo+yHi)/2;if(pvAt(m)>mktPx)yLo=m;else yHi=m;}
          straightYtm=(yLo+yHi)/2;
        }
        const convVal=convRatio*S;
        const convPrem=(mktPx/convVal-1)*100;
        const bondPrem=(mktPx/pureBond-1)*100;
        const dilution=computeDilution(S,convPrice,convRatio,face);
        return {
          kind:"convertible",face,years:roundSig(years,4),freq,redemptionPrice:redemp,redemptionIncludesLastCoupon:redempIncludesLast,
          cashflows:cfs.map(v=>roundSig(v,6)),
          creditYieldPct:roundSig(creditYld*100,4),
          conversionRatio:roundSig(convRatio,6),conversionValue:roundSig(convVal,6),
          pureBondValue:roundSig(pureBond,6),straightBondFloor:roundSig(pureBond,6),bondFloor:roundSig(Math.max(pureBond,convVal),6),
          marketPrice:mktPx,conversionPremiumPct:roundSig(convPrem,4),pureBondPremiumPct:roundSig(bondPrem,4),investmentPremiumPct:roundSig(bondPrem,4),
          ...(straightYtm!=null?{ytmAtMarketPricePct:roundSig(straightYtm*100,4)}:{}),
          doubleLow:roundSig(mktPx+convPrem,4),
          ...(dilution?{dilutedShares:dilution.dilutedShares,dilutionPct:dilution.dilutionPct,breakdown:dilution.breakdown}:{})
        };
      }
      // Institutional Tsiveriotis-Fernandes CRR Convertible Bond Binomial Lattice + Greeks + TSM/If-Converted
      const faceVal=a.faceValue!=null?parseNum(a.faceValue):(a.face!=null?parseNum(a.face):1000);
      const freq=Math.max(1,Math.trunc(Number(a.freq)||2));
      const T=a.maturity!=null?parseNum(a.maturity):(a.years!=null?parseNum(a.years):5);
      const S0=parseNum(a.spotPrice??a.stockPrice??a.spot);
      const rawConvPx=a.conversionPrice!=null?parseNum(a.conversionPrice):NaN;
      const convRatio=a.conversionRatio!=null?parseNum(a.conversionRatio):(finite(rawConvPx)&&rawConvPx>0?faceVal/rawConvPx:NaN);
      const convPrice=finite(rawConvPx)&&rawConvPx>0?rawConvPx:(finite(convRatio)&&convRatio>0?faceVal/convRatio:NaN);
      if(!finite(faceVal)||faceVal<=0)throw Error("finance.convertible 需要有效的 faceValue (> 0)。");
      if(!finite(T)||T<=0)throw Error("finance.convertible 需要有效的 maturity / years (> 0)。");
      if(!finite(S0)||S0<=0)throw Error("finance.convertible 需要有效的 spotPrice / stockPrice (> 0)。");
      if(!finite(convRatio)||convRatio<=0)throw Error("finance.convertible 需要有效的 conversionPrice 或 conversionRatio (> 0)。");
      const rawCred=a.creditYield??a.straightYield??a.discountRate;
      const rawVol=a.volatility??a.vol;
      const rawRf=a.rf??a.riskFreeRate;
      const rawCs=a.creditSpread;
      const rawQ=a.divYield??a.q;
      const pLatRate=makeRateParser(a.couponRate,rawVol,rawRf,rawCs,rawCred,rawQ);
      const cRate=a.couponRate!=null&&finite(pLatRate(a.couponRate))?pLatRate(a.couponRate):0.02;
      const sigma=rawVol!=null&&finite(pLatRate(rawVol))?pLatRate(rawVol):0.30;
      const rf=rawRf!=null&&finite(pLatRate(rawRf))?pLatRate(rawRf):0.03;
      const credYldParsed=rawCred!=null&&finite(pLatRate(rawCred))?pLatRate(rawCred):NaN;
      const cs=rawCs!=null&&finite(pLatRate(rawCs))?pLatRate(rawCs):(finite(credYldParsed)?Math.max(0,credYldParsed-rf):0.03);
      const q=rawQ!=null&&finite(pLatRate(rawQ))?pLatRate(rawQ):0;
      if(sigma<=0)throw Error("finance.convertible 的 volatility 须大于 0。");
      const rRisky=rf+cs;
      const callPrice=a.callPrice!=null&&finite(parseNum(a.callPrice))?parseNum(a.callPrice):null;
      const putPrice=a.putPrice!=null&&finite(parseNum(a.putPrice))?parseNum(a.putPrice):null;
      let steps=Math.max(10,Math.min(400,Math.trunc(Number(a.steps)||80)));
      // Ensure CRR risk-neutral probability p is strictly in (0, 1)
      const checkSteps=nSteps=>{
        const dt=T/nSteps,u=Math.exp(sigma*Math.sqrt(dt)),d=1/u;
        const p=(Math.exp((rf-q)*dt)-d)/(u-d);
        return p>1e-6&&p<1-1e-6;
      };
      while(steps<400&&!checkSteps(steps))steps=Math.min(400,steps*2);
      const buildCouponSchedule=nSteps=>{
        const sched=new Float64Array(nSteps+1);
        const nCpns=Math.max(1,Math.round(T*freq));
        const cpn=(faceVal*cRate)/freq;
        for(let k=1;k<=nCpns;k++){
          const st=Math.min(nSteps,Math.max(1,Math.round(((k/freq)/T)*nSteps)));
          sched[st]+=cpn;
        }
        return sched;
      };
      const couponSched=buildCouponSchedule(steps);
      // Exact lattice-consistent straight bond floor (same coupon schedule & continuous risky discount factor)
      const dtBase=T/steps;
      let straightBondFloor=faceVal*Math.exp(-rRisky*T);
      for(let i=1;i<=steps;i++){
        if(couponSched[i]>0)straightBondFloor+=couponSched[i]*Math.exp(-rRisky*i*dtBase);
      }
      const priceTF=(spotIn,volIn,withTreeGreeks=false)=>{
        const dt=T/steps;
        const u=Math.exp(volIn*Math.sqrt(dt)),d=1/u;
        let p=(Math.exp((rf-q)*dt)-d)/(u-d);
        if(p<0)p=0;else if(p>1)p=1;
        const dfRf=Math.exp(-rf*dt),dfRisky=Math.exp(-rRisky*dt);
        let V=new Float64Array(steps+1);
        let B=new Float64Array(steps+1);
        const matCash=faceVal+couponSched[steps];
        for(let j=0;j<=steps;j++){
          const sNode=spotIn*Math.pow(u,2*j-steps);
          const parity=convRatio*sNode;
          if(parity>=matCash){V[j]=parity;B[j]=0;}
          else{V[j]=matCash;B[j]=matCash;}
        }
        let v10=0,v11=0,v20=0,v21=0,v22=0;
        for(let i=steps-1;i>=0;i--){
          const nextV=new Float64Array(i+1);
          const nextB=new Float64Array(i+1);
          const cpnI=i>0?couponSched[i]:0;
          for(let j=0;j<=i;j++){
            const sNode=spotIn*Math.pow(u,2*j-i);
            const parity=convRatio*sNode;
            const eUp=V[j+1]-B[j+1],eDn=V[j]-B[j];
            const eCont=dfRf*(p*eUp+(1-p)*eDn);
            const bCont=dfRisky*(p*B[j+1]+(1-p)*B[j]);
            let vEx=eCont+bCont,bEx=bCont;
            // Issuer call (i >= 1): issuer minimizes value, holder can force-convert
            if(i>=1&&callPrice!=null&&vEx>callPrice){
              if(parity>=callPrice){vEx=parity;bEx=0;}
              else{vEx=callPrice;bEx=callPrice;}
            }
            // Investor put (i >= 1): holder floors value at putPrice
            if(i>=1&&putPrice!=null&&vEx<putPrice){
              vEx=putPrice;bEx=putPrice;
            }
            // Voluntary American conversion
            if(parity>=vEx){
              vEx=parity;bEx=0;
            }
            nextV[j]=vEx+cpnI;
            nextB[j]=bEx+cpnI;
          }
          V=nextV;B=nextB;
          if(withTreeGreeks){
            if(i===2){v20=V[0];v21=V[1];v22=V[2];}
            else if(i===1){v10=V[0];v11=V[1];}
          }
        }
        if(!withTreeGreeks)return V[0];
        const s11=spotIn*u,s10=spotIn*d;
        const s22=spotIn*u*u,s21=spotIn,s20=spotIn*d*d;
        const deltaTree=(v11-v10)/(s11-s10);
        const dUp=(v22-v21)/(s22-s21);
        const dDn=(v21-v20)/(s21-s20);
        const gammaTree=(dUp-dDn)/(0.5*(s22-s20));
        return {v0:V[0],deltaTree,gammaTree};
      };
      const baseRes=priceTF(S0,sigma,true);
      const fairValue=baseRes.v0;
      const conversionValue=convRatio*S0;
      const effectiveStraightFloor=callPrice!=null?Math.min(straightBondFloor,callPrice):straightBondFloor;
      const arbFloor=Math.max(effectiveStraightFloor,conversionValue);
      const arbOk=fairValue>=arbFloor-1e-6;
      // Exact CRR step-1/2 tree Delta & Gamma + central finite-difference Vega
      const delta=baseRes.deltaTree;
      const gamma=baseRes.gammaTree;
      const dVol=0.01;
      const vVolUp=priceTF(S0,sigma+dVol,false),vVolDn=priceTF(S0,Math.max(1e-4,sigma-dVol),false);
      const vega=(vVolUp-vVolDn)/(2*(dVol*100)); // per +1% volatility point
      const refPrice=a.marketPrice!=null&&finite(parseNum(a.marketPrice))?parseNum(a.marketPrice):fairValue;
      const conversionPremiumPct=conversionValue>1e-12?((refPrice/conversionValue)-1)*100:null;
      const investmentPremiumPct=straightBondFloor>1e-12?((refPrice/straightBondFloor)-1)*100:null;
      const optionValue=fairValue-straightBondFloor;
      const bondFloorPct=fairValue>1e-12?(straightBondFloor/fairValue)*100:null;
      const dilution=computeDilution(S0,convPrice,convRatio,faceVal);
      return {
        kind:"convertible",
        method:"Tsiveriotis-Fernandes CRR Binomial Lattice",
        faceValue:roundSig(faceVal,6),face:roundSig(faceVal,6),
        couponRatePct:roundSig(cRate*100,4),
        maturity:roundSig(T,4),years:roundSig(T,4),freq,steps,
        spotPrice:roundSig(S0,5),conversionPrice:roundSig(convPrice,5),
        volatilityPct:roundSig(sigma*100,4),rfPct:roundSig(rf*100,4),creditSpreadPct:roundSig(cs*100,4),creditYieldPct:roundSig(rRisky*100,4),
        ...(callPrice!=null?{callPrice:roundSig(callPrice,6)}:{}),
        ...(putPrice!=null?{putPrice:roundSig(putPrice,6)}:{}),
        conversionRatio:roundSig(convRatio,6),
        conversionValue:roundSig(conversionValue,6),
        straightBondFloor:roundSig(straightBondFloor,6),
        pureBondValue:roundSig(straightBondFloor,6),
        bondFloor:roundSig(arbFloor,6),
        fairValue:roundSig(fairValue,6),
        ...(a.marketPrice!=null&&finite(parseNum(a.marketPrice))?{marketPrice:parseNum(a.marketPrice)}:{}),
        conversionPremiumPct:conversionPremiumPct!=null?roundSig(conversionPremiumPct,4):null,
        investmentPremiumPct:investmentPremiumPct!=null?roundSig(investmentPremiumPct,4):null,
        pureBondPremiumPct:investmentPremiumPct!=null?roundSig(investmentPremiumPct,4):null,
        optionValue:roundSig(optionValue,6),
        delta:roundSig(delta,6),
        deltaPerUnitParity:roundSig(delta/convRatio,5),
        gamma:roundSig(gamma,6),
        vega:roundSig(vega,6),
        bondFloorPct:bondFloorPct!=null?roundSig(bondFloorPct,4):null,
        arbitrageCheck:{
          ok:arbOk,
          floor:roundSig(arbFloor,6),
          straightBondFloor:roundSig(straightBondFloor,6),
          conversionValue:roundSig(conversionValue,6),
          excessOverFloor:roundSig(fairValue-arbFloor,6)
        },
        ...(dilution?{dilutedShares:dilution.dilutedShares,dilutionPct:dilution.dilutionPct,breakdown:dilution.breakdown}:{})
      };
    }
    if(kind==="fx"){
      const baseRaw=a.baseRate??a.rBase??a.rForeign??a.foreignRate;
      const quoteRaw=a.quoteRate??a.rQuote??a.rDomestic??a.domesticRate;
      const pRate=makeRateParser(baseRaw,quoteRaw);
      const S=numReq("spot"),rBase=pRate(baseRaw),rQuote=pRate(quoteRaw);
      const dayCount=parseNum(a.dayCount??360)||360;
      const yrRaw=a.years??a.T??a.tenor;
      const T=yrRaw!=null?parseNum(yrRaw):(a.months!=null?parseNum(a.months)/12:(a.days!=null?parseNum(a.days)/dayCount:1));
      if(!finite(rBase)||!finite(rQuote)||S<=0||T<=0)throw Error("finance.fx 需要有效的 spot、baseRate、quoteRate 与 years/months/days。");
      const pipScale=parseNum(a.pipScale??10000)||10000;
      const continuous=String(a.compounding||"discrete").toLowerCase()==="continuous";
      const fDisc=S*(1+rQuote*T)/(1+rBase*T);
      const fCont=S*Math.exp((rQuote-rBase)*T);
      const fCip=continuous?fCont:fDisc;
      const theoSwapPips=(fCip-S)*pipScale;
      const notionalBase=a.notionalBase!=null?parseNum(a.notionalBase):(a.notionalQuote!=null?parseNum(a.notionalQuote)/S:1);
      const notionalQuote=notionalBase*S;
      let arbitrage,carry;
      if(a.marketForward!=null&&finite(parseNum(a.marketForward))){
        const fMkt=parseNum(a.marketForward);
        const mktSwapPips=(fMkt-S)*pipScale;
        const dev=fMkt-fCip,devPips=dev*pipScale;
        const coveredBaseRetInQuote=((fMkt/S)*(1+rBase*T)-1);
        const quoteDepositRet=rQuote*T;
        const spreadRet=coveredBaseRetInQuote-quoteDepositRet;
        const pnlQuoteRaw=notionalBase*(fMkt*(1+rBase*T)-S*(1+rQuote*T));
        const profitQuote=Math.abs(pnlQuoteRaw);
        const profitBase=profitQuote/fMkt;
        arbitrage={
          marketForward:fMkt,marketSwapPips:roundSig(mktSwapPips,4),deviation:roundSig(dev,6),deviationPips:roundSig(devPips,4),
          coveredBaseReturnPct:roundSig(coveredBaseRetInQuote*100,4),quoteDepositReturnPct:roundSig(quoteDepositRet*100,4),
          arbitrageSpreadPct:roundSig(spreadRet*100,4),arbitrageSpreadBps:roundSig(spreadRet*10000,4),
          notionalBase:roundSig(notionalBase,6),notionalQuote:roundSig(notionalQuote,6),
          arbitrageProfitQuote:roundSig(profitQuote,6),arbitrageProfitBase:roundSig(profitBase,6),
          direction:Math.abs(devPips)<0.5?"无显著无套利偏离":(dev>0?"远期基础货币高估：借入计价货币→即期换汇买入基础货币存入高息端→远期卖出基础货币锁定无风险套利":"远期基础货币低估：借入基础货币→即期换汇存入计价货币→远期买回基础货币锁定无风险套利")
        };
      }
      if(a.scenarioEndSpot!=null&&finite(parseNum(a.scenarioEndSpot))){
        const sEnd=parseNum(a.scenarioEndSpot);
        const unhedgedPnlQuote=notionalBase*(sEnd*(1+rBase*T)-S*(1+rQuote*T));
        const unhedgedRetQuote=(sEnd/S)*(1+rBase*T)-(1+rQuote*T);
        carry={
          scenarioEndSpot:sEnd,breakevenSpot:roundSig(fCip,6),
          unhedgedCarryReturnPct:roundSig(unhedgedRetQuote*100,4),
          unhedgedPnlQuote:roundSig(unhedgedPnlQuote,6),
          unhedgedPnlBase:roundSig(unhedgedPnlQuote/sEnd,6)
        };
      }
      return {
        kind:"fx",spot:S,baseRatePct:roundSig(rBase*100,4),quoteRatePct:roundSig(rQuote*100,4),years:T,
        cipForward:roundSig(fCip,6),cipForwardDiscrete:roundSig(fDisc,6),cipForwardContinuous:roundSig(fCont,6),
        theoreticalSwapPips:roundSig(theoSwapPips,4),breakevenSpot:roundSig(fCip,6),
        ...(arbitrage?{arbitrage}:{}),...(carry?{carry}:{})
      };
    }
    if(kind==="bank"){
      const ea=parseNum(a.earningAssets??a.interestEarningAssets??a.avgEarningAssets);
      if(!finite(ea)||ea<=0)throw Error("finance.bank 缺少有效数值参数 earningAssets。");
      const cirRaw=a.costToIncome??a.cir;
      const keRaw=a.costOfEquity??a.ke??a.coe;
      const gRaw=a.growthRate??a.g;
      const pRate=makeRateParser(a.nim,cirRaw,keRaw,gRaw,a.taxRate,a.creditCost,a.nplRatio);
      const nim=pRate(a.nim);
      const nonInt=finite(parseNum(a.nonInterestIncome??a.nonIntIncome))?parseNum(a.nonInterestIncome??a.nonIntIncome):0;
      const explicitOpex=a.operatingExpenses!=null||a.opex!=null?parseNum(a.operatingExpenses??a.opex):NaN;
      const cir=cirRaw!=null?pRate(cirRaw):(finite(explicitOpex)&&(ea*nim+nonInt)>0?explicitOpex/(ea*nim+nonInt):NaN);
      const avgEq=numReq("avgEquity");
      const endEq=a.endingEquity!=null&&finite(parseNum(a.endingEquity))?parseNum(a.endingEquity):avgEq;
      const ke=pRate(keRaw),g=gRaw!=null?pRate(gRaw):0;
      const rawTax=a.taxRate!=null?pRate(a.taxRate):0.25;
      const tax=finite(rawTax)?rawTax:0.25;
      const loans=finite(parseNum(a.totalLoans??a.avgLoans))?parseNum(a.totalLoans??a.avgLoans):ea;
      const provInput=a.provisions??a.provisionExpense;
      const creditCost=a.creditCost!=null?pRate(a.creditCost):(provInput!=null&&loans>0?parseNum(provInput)/loans:0);
      const shares=a.shares!=null&&parseNum(a.shares)>0?parseNum(a.shares):null;
      if(!finite(nim)||!finite(cir)||!finite(ke)||!finite(g)||ke<=g)throw Error("finance.bank 须满足有效 nim、costToIncome(或 operatingExpenses)、costOfEquity > growthRate。");
      const evalBank=(nimUse,ccUse,cirUse)=>{
        const nii=ea*nimUse,rev=nii+nonInt,opex=cirRaw==null&&finite(explicitOpex)&&cirUse===cir?explicitOpex:rev*cirUse,ppop=rev-opex;
        const prov=provInput!=null&&ccUse===creditCost?parseNum(provInput):loans*ccUse;
        const ebt=ppop-prov,ni=ebt*(1-tax),roe=ni/avgEq;
        const pb=(roe-g)/(ke-g),eqVal=pb*endEq,bvps=shares?endEq/shares:null,pps=shares?eqVal/shares:null;
        return {
          nii:roundSig(nii,6),revenue:roundSig(rev,6),operatingExpenses:roundSig(opex,6),ppop:roundSig(ppop,6),
          provisions:roundSig(prov,6),ebt:roundSig(ebt,6),netIncome:roundSig(ni,6),
          roePct:roundSig(roe*100,4),justifiedPB:roundSig(pb,5),
          ...(bvps!=null?{bvps:roundSig(bvps,5)}:{}),
          impliedEquityValue:roundSig(eqVal,6),
          ...(pps!=null?{impliedPricePerShare:roundSig(pps,5)}:{}),
          belowBook:roe<ke
        };
      };
      const base=evalBank(nim,creditCost,cir);
      let assetQuality;
      const nplBal=a.nplBalance!=null?parseNum(a.nplBalance):(a.nplRatio!=null?loans*pRate(a.nplRatio):NaN);
      const rawProvCov=a.provisionCoverage!=null?parseRate(a.provisionCoverage):NaN;
      const covFrac=finite(rawProvCov)?(rawProvCov>10?rawProvCov/100:rawProvCov):NaN;
      const llrBal=a.loanLossReserves!=null?parseNum(a.loanLossReserves):(finite(covFrac)&&finite(nplBal)?nplBal*covFrac:NaN);
      if(finite(nplBal)&&loans>0){
        const nplRatio=nplBal/loans;
        const provCov=finite(llrBal)&&nplBal>0?llrBal/nplBal:null;
        const llrRatio=finite(llrBal)?llrBal/loans:null;
        assetQuality={nplBalance:roundSig(nplBal,6),nplRatioPct:roundSig(nplRatio*100,4),...(finite(llrBal)?{loanLossReserves:roundSig(llrBal,6)}:{}),...(provCov!=null?{provisionCoveragePct:roundSig(provCov*100,4)}:{}),...(llrRatio!=null?{loanLossReserveRatioPct:roundSig(llrRatio*100,4)}:{})};
      }
      const stressResults=Array.isArray(a.stressScenarios)?a.stressScenarios.map((sc,i)=>{
        const nimS=nim+(parseNum(sc.nimDeltaBps??0)||0)*0.0001;
        const ccS=creditCost+(parseNum(sc.creditCostDeltaBps??0)||0)*0.0001;
        const cirS=cir+(parseNum(sc.costToIncomeDeltaPct??0)||0)/100;
        return {name:String(sc.name||`压力情景${i+1}`),...evalBank(nimS,ccS,cirS)};
      }):undefined;
      return {
        kind:"bank",avgEquity:avgEq,endingEquity:endEq,costOfEquityPct:roundSig(ke*100,4),growthRatePct:roundSig(g*100,4),
        equityNote:"ROE 严格以期初期末平均净资产(avgEquity)为分母；每股净资产(BVPS)与合理市值以期末净资产(endingEquity)计算。",
        base,...(assetQuality?{assetQuality}:{}),...(stressResults?{stressResults}:{})
      };
    }
    if(kind==="reit"){
      const ni=numReq("netIncome"),da=parseNum(a.depreciation??a.da??a.realEstateDepreciation??0),gains=parseNum(a.gainOnSales??0);
      const maint=parseNum(a.maintenanceCapex??0),slr=parseNum(a.straightLineRentAdj??0);
      const ffo=ni+da-gains,affo=ffo-maint-slr;
      const shares=a.shares!=null&&parseNum(a.shares)>0?parseNum(a.shares):null;
      const price=a.price!=null&&parseNum(a.price)>0?parseNum(a.price):null;
      const mcap=a.marketCap!=null?parseNum(a.marketCap):(price&&shares?price*shares:null);
      const dps=a.dividendPerShare!=null?parseNum(a.dividendPerShare):(a.distributions!=null&&shares?parseNum(a.distributions)/shares:null);
      const noi=a.noi!=null?parseNum(a.noi):null,capRate=a.capRate!=null?parseFracRate(a.capRate):null,netDebt=parseNum(a.netDebt??0);
      const nav=noi!=null&&capRate>0?(noi/capRate)-netDebt:null;
      const premPct=mcap!=null&&nav?((mcap-nav)/nav)*100:null;
      return {
        kind:"reit",ffo:roundSig(ffo,6),affo:roundSig(affo,6),
        ...(shares?{ffoPerShare:roundSig(ffo/shares,5),affoPerShare:roundSig(affo/shares,5)}:{}),
        ...(mcap&&ffo>0?{pToFfo:roundSig(mcap/ffo,4)}:{}),
        ...(mcap&&affo>0?{pToAffo:roundSig(mcap/affo,4)}:{}),
        ...(dps&&price?{distributionYieldPct:roundSig((dps/price)*100,4)}:{}),
        ...(dps&&shares&&affo>0?{affoPayoutRatioPct:roundSig(((dps*shares)/affo)*100,4)}:{}),
        ...(nav!=null?{nav:roundSig(nav,6),...(shares?{navPerShare:roundSig(nav/shares,5)}:{}),...(premPct!=null?{premiumToNavPct:Math.abs(premPct)<1e-9?0:roundSig(premPct,4)}:{})}:{})
      };
    }
    if(kind==="risk"){
      const rf=a.rf!=null?parseRate(a.rf):0.02,ppy=Math.max(1,Number(a.periodsPerYear)||252);
      const computeSeriesRisk=rets=>{
        let eq=1,peak=1,mdd=0,wins=0;
        for(const r of rets){eq*=(1+r);if(eq>peak)peak=eq;const dd=eq/peak-1;if(dd<mdd)mdd=dd;if(r>0)wins++;}
        const n=rets.length,mean=rets.reduce((s,v)=>s+v,0)/n;
        const variance=rets.reduce((s,v)=>s+(v-mean)**2,0)/(n-1),sd=Math.sqrt(variance);
        const rfPer=rf/ppy,downside=rets.filter(v=>v<rfPer);
        const downSd=downside.length?Math.sqrt(downside.reduce((s,v)=>s+(v-rfPer)**2,0)/n):0;
        const cagr=Math.pow(Math.max(1e-9,eq),ppy/n)-1,annReturn=mean*ppy,annVol=sd*Math.sqrt(ppy);
        const sharpe=annVol>0?(annReturn-rf)/annVol:0;
        const sortino=downSd>0?(annReturn-rf)/(downSd*Math.sqrt(ppy)):0;
        const sorted=[...rets].sort((x,y)=>x-y),cut=Math.max(1,Math.floor(n*0.05));
        const var95=sorted[cut-1],cvar95=sorted.slice(0,cut).reduce((s,v)=>s+v,0)/cut;
        return {
          periods:n,totalReturnPct:roundSig((eq-1)*100,4),cagrPct:roundSig(cagr*100,4),
          annReturnPct:roundSig(annReturn*100,4),annVolPct:roundSig(annVol*100,4),
          sharpe:roundSig(sharpe,4),sortino:roundSig(sortino,4),
          maxDrawdownPct:roundSig(mdd*100,4),calmar:mdd<0?roundSig(cagr/Math.abs(mdd),4):null,
          var95Pct:roundSig(var95*100,4),cvar95Pct:roundSig(cvar95*100,4),winRatePct:roundSig((wins/n)*100,4)
        };
      };
      const is2D=Array.isArray(a.returns)&&a.returns.length&&Array.isArray(a.returns[0]);
      if(Array.isArray(a.assets)&&a.assets.length||is2D){
        const rawList=Array.isArray(a.assets)&&a.assets.length
          ? a.assets.map((it,idx)=>({name:String(it.name||`资产${idx+1}`),returns:Array.isArray(it.returns)?it.returns.map(parseNum).filter(finite):[],weight:finite(parseNum(it.weight))?parseNum(it.weight):null}))
          : a.returns.map((arr,idx)=>({name:Array.isArray(a.names)&&a.names[idx]?String(a.names[idx]):`资产${idx+1}`,returns:Array.isArray(arr)?arr.map(parseNum).filter(finite):[],weight:Array.isArray(a.weights)&&finite(parseNum(a.weights[idx]))?parseNum(a.weights[idx]):null}));
        const validAssets=rawList.filter(x=>x.returns.length>=2);
        if(!validAssets.length)throw Error("finance.risk 需要至少 1 条包含 ≥2 个数值的收益率数组。");
        const perAsset=validAssets.map(x=>({name:x.name,...computeSeriesRisk(x.returns)}));
        const minLen=Math.min(...validAssets.map(x=>x.returns.length));
        const hasWeights=validAssets.every(x=>x.weight!=null);
        const wSum=hasWeights?validAssets.reduce((s,x)=>s+x.weight,0):validAssets.length;
        const normW=validAssets.map(x=>hasWeights&&wSum>0?x.weight/wSum:1/validAssets.length);
        let portfolio=null;
        if(minLen>=2){
          const portRets=[];
          for(let t=0;t<minLen;t++){
            let rT=0;for(let k=0;k<validAssets.length;k++)rT+=normW[k]*validAssets[k].returns[t];
            portRets.push(rT);
          }
          portfolio={weightBasis:hasWeights?"custom":"equal",weightsPct:normW.map(w=>roundSig(w*100,3)),...computeSeriesRisk(portRets)};
        }
        return {kind:"risk",mode:"multiAsset",periodsPerYear:ppy,rf,...(portfolio?{portfolio}:{}),assets:perAsset};
      }
      let rets=Array.isArray(a.returns)?a.returns.map(parseNum).filter(finite):[];
      if(!rets.length&&Array.isArray(a.prices)){
        const px=a.prices.map(parseNum).filter(finite);
        for(let i=1;i<px.length;i++)if(px[i-1]>0)rets.push(px[i]/px[i-1]-1);
      }
      if(rets.length<2)throw Error("finance.risk 需要至少 2 个收益率 returns（一维数组）或 3 个价格 prices，多资产请用 assets:[{name,returns,weight?}]。");
      return {kind:"risk",periodsPerYear:ppy,rf,...computeSeriesRisk(rets)};
    }
    if(kind==="dupont"){
      const assets=a.assets!=null?parseNum(a.assets):NaN;
      const eq=a.equity!=null?parseNum(a.equity):NaN;
      const liab=a.liabilities!=null?parseNum(a.liabilities):(a.totalLiabilities!=null?parseNum(a.totalLiabilities):NaN);
      const rawNm=a.netMarginPct!=null?parsePctPoints(a.netMarginPct)/100:(a.netMargin!=null?parseRate(a.netMargin):NaN);
      const rawAt=a.assetTurnover!=null?parseNum(a.assetTurnover):NaN;
      const rawEm=a.claimedEquityMultiplier!=null?parseNum(a.claimedEquityMultiplier):(a.equityMultiplier!=null?parseNum(a.equityMultiplier):NaN);
      let nm,at,em,roe,ni,rev;
      if(a.netIncome!=null&&a.revenue!=null&&finite(assets)&&finite(eq)){
        ni=numReq("netIncome");rev=numReq("revenue");
        if(!rev||!assets||!eq)throw Error("revenue、assets、equity 均不能为 0。");
        nm=ni/rev;at=rev/assets;em=assets/eq;roe=ni/eq;
      }else if(finite(rawNm)&&finite(rawAt)){
        nm=rawNm;at=rawAt;
        em=finite(rawEm)?rawEm:(finite(assets)&&finite(eq)&&eq>0?assets/eq:NaN);
        if(!finite(em)||em<=0)throw Error("finance.dupont 按比率模式需提供 equityMultiplier 或 assets/equity。");
        roe=nm*at*em;
        if(finite(assets)&&assets>0){rev=at*assets;ni=nm*rev;}
      }else{
        throw Error("finance.dupont 需提供 (netIncome, revenue, assets, equity) 或 (netMarginPct, assetTurnover, equityMultiplier/assets+equity)。");
      }
      const out={
        kind:"dupont",
        roePct:roundSig(roe*100,4),netMarginPct:roundSig(nm*100,4),assetTurnover:roundSig(at,4),
        equityMultiplier:roundSig(em,4),roaPct:roundSig(nm*at*100,4)
      };
      if(finite(assets)&&finite(eq)&&eq>0&&finite(rawEm)&&Math.abs(assets/eq-rawEm)>0.01){
        out.equityMultiplierCheck={
          claimedEquityMultiplier:roundSig(rawEm,4),
          fromBookAssetsAndEquity:roundSig(assets/eq,4),
          roeOnClaimedMultiplierPct:roundSig(nm*at*rawEm*100,4),
          roeOnBookMultiplierPct:roundSig(nm*at*(assets/eq)*100,4),
          consistent:false
        };
      }
      if(finite(assets)&&finite(liab)&&finite(eq)){
        const sumLE=liab+eq;
        const gap=assets-sumLE;
        const balanced=Math.abs(gap)<=1e-4*Math.max(1,Math.abs(assets));
        const impliedEq=assets-liab;
        const impliedLiab=assets-eq;
        const impliedAssets=liab+eq;
        out.balanceSheetCheck={
          assets:roundSig(assets,6),liabilities:roundSig(liab,6),equity:roundSig(eq,6),
          liabilitiesPlusEquity:roundSig(sumLE,6),gap:roundSig(gap,6),balanced,
          ...(!balanced?{
            ...(impliedEq>0?{impliedEquityFromAssetsMinusLiabilities:roundSig(impliedEq,6),roeOnImpliedEquityPct:roundSig((ni!=null?ni/impliedEq:nm*at*(assets/impliedEq))*100,4),equityMultiplierOnImpliedEquity:roundSig(assets/impliedEq,4)}:{}),
            errorHypotheses:{
              ifEquityMisstated:impliedEq>0?{impliedEquity:roundSig(impliedEq,6),equityMultiplier:roundSig(assets/impliedEq,4),conditionalRoePct:roundSig(nm*at*(assets/impliedEq)*100,4)}:"权益将≤0",
              ifLiabilitiesMisstated:impliedLiab>=0?{impliedLiabilities:roundSig(impliedLiab,6),equityMultiplier:roundSig(assets/eq,4),conditionalRoePct:roundSig(nm*at*(assets/eq)*100,4)}:"负债将<0",
              ifAssetsMisstated:impliedAssets>0?{impliedAssets:roundSig(impliedAssets,6),equityMultiplier:roundSig(impliedAssets/eq,4),conditionalRoePct:roundSig(nm*at*(impliedAssets/eq)*100,4)}:"资产无效"
            },
            auditWarning:"资产负债表不平仅表明资产、负债、股东权益三项中至少有一项错录！在核查经审计原始报表与会计凭证前，绝不可武断断定股东权益必为唯一错误项，须并列展示三类错录假设下的条件杠杆与 ROE。"
          }:{})
        };
      }
      const repRoe=a.reportedRoePct!=null?parsePctPoints(a.reportedRoePct):(a.claimedRoePct!=null?parsePctPoints(a.claimedRoePct):NaN);
      if(finite(repRoe)){
        out.reportedRoeCheck={reportedRoePct:roundSig(repRoe,4),computedRoePct:out.roePct,diffPctPoints:roundSig(repRoe-out.roePct,4),consistent:Math.abs(repRoe-out.roePct)<=0.1};
      }
      if(a.ebt!=null&&a.ebit!=null&&Number(a.ebt)&&Number(a.ebit)&&finite(ni)&&finite(rev)){
        const ebt=Number(a.ebt),ebit=Number(a.ebit);
        out.fiveFactor={taxBurden:roundSig(ni/ebt,4),interestBurden:roundSig(ebt/ebit,4),ebitMarginPct:roundSig((ebit/rev)*100,4),assetTurnover:roundSig(at,4),equityMultiplier:roundSig(em,4)};
      }
      return out;
    }
    if(kind==="accounting"||kind==="adjustments"||kind==="doubleentry"){
      const b=a.baseline&&typeof a.baseline==="object"?a.baseline:a;
      const rev0=parseNum(b.revenue);
      if(!finite(rev0))throw Error("finance.accounting 需要 baseline.revenue。");
      let gp0=parseNum(b.grossProfit),cogs0=parseNum(b.cogs??b.costOfSales);
      if(finite(gp0)&&!finite(cogs0))cogs0=rev0-gp0;
      else if(finite(cogs0)&&!finite(gp0))gp0=rev0-cogs0;
      else if(!finite(gp0)&&!finite(cogs0)){gp0=0;cogs0=rev0;}
      const ebt0=finite(parseNum(b.preTaxIncome??b.ebt))?parseNum(b.preTaxIncome??b.ebt):gp0-(parseNum(b.opex??0)||0);
      const opex0=finite(parseNum(b.opex))?parseNum(b.opex):gp0-ebt0;
      const taxRate=a.taxRate!=null?parseFracRate(a.taxRate):(b.taxRate!=null?parseFracRate(b.taxRate):0);
      const adjs=Array.isArray(a.adjustments)?a.adjustments:[];
      if(!adjs.length)throw Error("finance.accounting 需要非空 adjustments 数组。");
      let tRev=0,tCogs=0,tOpex=0,tGp=0,tEbt=0,tNi=0,tCash=0,tAr=0,tInv=0,tOtherA=0,tCl=0,tAp=0,tOtherL=0,tEq=0;
      const detail=adjs.map((j,idx)=>{
        const revD=parseNum(j.revenueDelta??0)||0;
        const cogsD=parseNum(j.cogsDelta??j.costDelta??0)||0;
        const opexD=parseNum(j.opexDelta??j.expenseDelta??0)||0;
        const gpD=revD-cogsD;
        const ebtD=gpD-opexD;
        const niD=ebtD*(1-taxRate);
        const cashD=parseNum(j.cashDelta??0)||0;
        const arD=parseNum(j.receivablesDelta??j.arDelta??0)||0;
        const invD=parseNum(j.inventoryDelta??0)||0;
        const otherAD=parseNum(j.otherAssetsDelta??0)||0;
        const clD=parseNum(j.contractLiabilitiesDelta??j.deferredRevenueDelta??0)||0;
        const apD=parseNum(j.payablesDelta??j.apDelta??0)||0;
        const otherLD=parseNum(j.otherLiabilitiesDelta??0)||0;
        const eqD=j.equityDelta!=null&&finite(parseNum(j.equityDelta))?parseNum(j.equityDelta):niD;
        const assetsD=cashD+arD+invD+otherAD;
        const liabD=clD+apD+otherLD;
        const rhsD=liabD+eqD;
        const balanced=Math.abs(assetsD-rhsD)<=1e-4;
        tRev+=revD;tCogs+=cogsD;tOpex+=opexD;tGp+=gpD;tEbt+=ebtD;tNi+=niD;
        tCash+=cashD;tAr+=arD;tInv+=invD;tOtherA+=otherAD;tCl+=clD;tAp+=apD;tOtherL+=otherLD;tEq+=eqD;
        return {
          name:String(j.name||`调整项${idx+1}`),
          revenueDelta:roundSig(revD,6),cogsDelta:roundSig(cogsD,6),grossProfitDelta:roundSig(gpD,6),
          opexDelta:roundSig(opexD,6),preTaxIncomeDelta:roundSig(ebtD,6),
          ...(taxRate?{netIncomeDelta:roundSig(niD,6)}:{}),
          cashDelta:roundSig(cashD,6),assetsDelta:roundSig(assetsD,6),liabilitiesDelta:roundSig(liabD,6),equityDelta:roundSig(eqD,6),
          balanceGap:Math.abs(assetsD-rhsD)<1e-10?0:roundSig(assetsD-rhsD,6),balanced
        };
      });
      const rev1=rev0+tRev,cogs1=cogs0+tCogs,gp1=gp0+tGp,opex1=opex0+tOpex,ebt1=ebt0+tEbt;
      const ni0=ebt0*(1-taxRate),ni1=ebt1*(1-taxRate);
      const gm0=rev0?gp0/rev0*100:0,gm1=rev1?gp1/rev1*100:0;
      const totAssetsD=tCash+tAr+tInv+tOtherA,totLiabD=tCl+tAp+tOtherL,totRhsD=totLiabD+tEq;
      const bsBalanced=Math.abs(totAssetsD-totRhsD)<=1e-4;
      const bsAfter={};
      const addBal=(k,baseV,d)=>{if(baseV!=null&&finite(parseNum(baseV)))bsAfter[k]=roundSig(parseNum(baseV)+d,6);};
      addBal("cash",b.cash,tCash);addBal("receivables",b.receivables??b.ar,tAr);addBal("inventory",b.inventory,tInv);
      addBal("contractLiabilities",b.contractLiabilities??b.deferredRevenue,tCl);addBal("payables",b.payables??b.ap,tAp);addBal("equity",b.equity,tEq);
      const metricMap={revenue:rev1,cogs:cogs1,grossProfit:gp1,grossMarginPct:gm1,preTaxIncome:ebt1,ebt:ebt1,netIncome:ni1,cashDelta:tCash,...bsAfter};
      const covenants=Array.isArray(a.covenants)?a.covenants.map((c,i)=>{
        const mKey=String(c.metric||"preTaxIncome");
        const actual=metricMap[mKey];
        const minV=c.min!=null?parseNum(c.min):null,maxV=c.max!=null?parseNum(c.max):null;
        const passed=finite(actual)&&(minV==null||actual>=minV-1e-9)&&(maxV==null||actual<=maxV+1e-9);
        const threshold=minV!=null?minV:maxV;
        const gap=finite(actual)&&threshold!=null?actual-threshold:null;
        return {name:String(c.name||mKey||`契约${i+1}`),metric:mKey,actual:roundSig(actual,6),threshold,passed,gap:gap!=null?roundSig(gap,6):null};
      }):undefined;
      return {
        kind:"accounting",
        baseline:{revenue:roundSig(rev0,6),cogs:roundSig(cogs0,6),grossProfit:roundSig(gp0,6),grossMarginPct:roundSig(gm0,4),preTaxIncome:roundSig(ebt0,6),...(taxRate?{netIncome:roundSig(ni0,6)}:{})},
        adjusted:{revenue:roundSig(rev1,6),cogs:roundSig(cogs1,6),grossProfit:roundSig(gp1,6),grossMarginPct:roundSig(gm1,4),grossMarginChangePctPts:roundSig(gm1-gm0,4),opex:roundSig(opex1,6),preTaxIncome:roundSig(ebt1,6),...(taxRate?{netIncome:roundSig(ni1,6)}:{})},
        totals:{revenueDelta:roundSig(tRev,6),cogsDelta:roundSig(tCogs,6),grossProfitDelta:roundSig(tGp,6),preTaxIncomeDelta:roundSig(tEbt,6),cashDelta:roundSig(tCash,6),receivablesDelta:roundSig(tAr,6),inventoryDelta:roundSig(tInv,6),contractLiabilitiesDelta:roundSig(tCl,6),payablesDelta:roundSig(tAp,6),assetsDelta:roundSig(totAssetsD,6),liabilitiesDelta:roundSig(totLiabD,6),equityDelta:roundSig(tEq,6),balanceSheetBalanced:bsBalanced,balanceGap:Math.abs(totAssetsD-totRhsD)<1e-10?0:roundSig(totAssetsD-totRhsD,6)},
        ...(Object.keys(bsAfter).length?{balanceSheetAfter:bsAfter}:{}),
        adjustments:detail,
        ...(covenants?{covenants}:{})
      };
    }
    if(kind==="abs"||kind==="mbs"||kind==="securitization"){
      const freq=Math.max(1,Math.trunc(Number(a.freq)||1));
      const poolP=parseNum(a.poolPrincipal??0);
      const tranchesIn=Array.isArray(a.tranches)?a.tranches:[];
      const pRate=makeRateParser(a.poolCoupon??a.poolYield,a.servicingFeeRate,a.cpr,a.smm,...tranchesIn.map(t=>t.couponRate));
      let cpr=a.cpr!=null?pRate(a.cpr):null,smm=a.smm!=null?pRate(a.smm):null;
      if(cpr!=null&&smm==null)smm=1-Math.pow(1-cpr,1/12);
      else if(smm!=null&&cpr==null)cpr=1-Math.pow(1-smm,12);
      const poolRate=a.poolCoupon!=null||a.poolYield!=null?pRate(a.poolCoupon??a.poolYield):null;
      const poolInt=a.poolInterest!=null?parseNum(a.poolInterest):(poolP>0&&poolRate!=null?poolP*poolRate/freq:NaN);
      const fees=a.fees!=null?parseNum(a.fees):(a.servicingFeeRate!=null&&poolP>0?poolP*pRate(a.servicingFeeRate)/freq:0);
      const availInt=a.availableInterest!=null?parseNum(a.availableInterest):(finite(poolInt)?poolInt-fees:NaN);
      const calcWal=sched=>{
        if(!Array.isArray(sched)||!sched.length)return null;
        let num=0,den=0;
        sched.forEach((it,idx)=>{
          const t=typeof it==="object"?parseNum(it.time??it.year??(idx+1)/freq):(idx+1)/freq;
          const p=typeof it==="object"?parseNum(it.principal??it.amount??0):parseNum(it);
          if(finite(t)&&finite(p)&&p>0){num+=t*p;den+=p;}
        });
        return den>0?roundSig(num/den,5):null;
      };
      let cumPrin=0,cumInt=0,remInt=finite(availInt)?availInt:0;
      const trancheOut=tranchesIn.map((tr,idx)=>{
        const p=parseNum(tr.principal??0);
        const r=tr.couponRate!=null?pRate(tr.couponRate):0;
        const intDue=tr.interest!=null?parseNum(tr.interest):(p*r/freq);
        cumPrin+=p;cumInt+=intDue;
        const intPaid=finite(availInt)?Math.min(Math.max(0,remInt),intDue):null;
        if(finite(availInt))remInt=Math.max(0,remInt-intDue);
        const ic=finite(availInt)&&cumInt>0?availInt/cumInt:null;
        const oc=poolP>0&&cumPrin>0?(poolP/cumPrin)*100:null;
        const minIc=tr.minIc!=null?parseNum(tr.minIc):null;
        const minOc=tr.minOc!=null?(parseNum(tr.minOc)<=3?parseNum(tr.minOc)*100:parseNum(tr.minOc)):null;
        const icBreach=minIc!=null&&ic!=null?ic<minIc-1e-9:false;
        const ocBreach=minOc!=null&&oc!=null?oc<minOc-1e-9:false;
        const wal=calcWal(tr.principalSchedule);
        return {
          name:String(tr.name||`档位${idx+1}`),principal:roundSig(p,6),couponRatePct:roundSig(r*100,4),
          interestDue:roundSig(intDue,6),...(intPaid!=null?{interestPaid:roundSig(intPaid,6)}:{}),
          cumulativePrincipal:roundSig(cumPrin,6),cumulativeInterest:roundSig(cumInt,6),
          ...(ic!=null?{cumulativeIcRatio:roundSig(ic,5)}:{}),
          ...(oc!=null?{cumulativeOcRatioPct:roundSig(oc,5)}:{}),
          ...(minIc!=null?{minIcTrigger:minIc,icBreached:icBreach}:{}),
          ...(minOc!=null?{minOcTriggerPct:minOc,ocBreached:ocBreach}:{}),
          ...(wal!=null?{walYears:wal}:{})
        };
      });
      const poolWal=calcWal(a.principalSchedule);
      const anyTriggerBreach=trancheOut.some(t=>t.icBreached||t.ocBreached);
      return {
        kind:"abs",freq,
        ...(poolP>0?{poolPrincipal:roundSig(poolP,6)}:{}),
        ...(finite(poolInt)?{poolInterest:roundSig(poolInt,6),fees:roundSig(fees,6),availableInterestAfterFees:roundSig(availInt,6),excessSpread:roundSig(Math.max(0,remInt),6)}:{}),
        ...(cpr!=null?{cprPct:roundSig(cpr*100,4),smmPct:roundSig(smm*100,5)}:{}),
        ...(poolWal!=null?{walYears:poolWal}:{}),
        anyTriggerBreach,
        ...(trancheOut.length?{tranches:trancheOut}:{})
      };
    }
    if(kind==="hedge"||kind==="minvar"||kind==="minvarhedge"||kind==="commodityhedge"){
      const rho=numReq("rho","rho(相关系数)");
      const pRate=makeRateParser(a.spotVol??a.sigmaS,a.futuresVol??a.sigmaF);
      const sigS=pRate(a.spotVol??a.sigmaS),sigF=pRate(a.futuresVol??a.sigmaF);
      if(!finite(sigS)||!finite(sigF)||sigS<=0||sigF<=0||Math.abs(rho)>1)throw Error("finance.hedge 需满足 -1<=rho<=1 且 spotVol、futuresVol > 0。");
      const hStar=rho*(sigS/sigF),r2=rho*rho,hedgedVol=sigS*Math.sqrt(Math.max(0,1-r2));
      const qty=parseNum(a.spotQuantity??a.quantity??a.exposure??0);
      const cSize=parseNum(a.contractSize??1);
      const pos=String(a.position||"short_spot").toLowerCase();
      const isLongFutures=/short_spot|consumer|buyer|buy|long_futures/.test(pos);
      const optContracts=qty>0&&cSize>0?hStar*(qty/cSize):null;
      const recContracts=optContracts!=null?Math.round(Number(optContracts.toPrecision(12))):null;
      const s0=a.spotPrice0!=null?parseNum(a.spotPrice0):NaN,f0=a.futuresPrice0!=null?parseNum(a.futuresPrice0):NaN;
      const s1=a.spotPrice1!=null?parseNum(a.spotPrice1):NaN,f1=a.futuresPrice1!=null?parseNum(a.futuresPrice1):NaN;
      const tailedContracts=optContracts!=null&&finite(s0)&&finite(f0)&&f0>0?hStar*(qty*s0)/(cSize*f0):null;
      let realized;
      if(finite(f0)&&finite(s1)&&finite(f1)){
        const usedN=a.overrideContracts!=null?parseNum(a.overrideContracts):recContracts;
        const effH=usedN!=null&&qty>0&&cSize>0?(usedN*cSize)/qty:hStar;
        const futPnlPerUnit=isLongFutures?(f1-f0):(f0-f1);
        const effPriceExact=isLongFutures?(s1-hStar*futPnlPerUnit):(s1+hStar*futPnlPerUnit);
        const effPriceActual=isLongFutures?(s1-effH*futPnlPerUnit):(s1+effH*futPnlPerUnit);
        realized={
          ...(finite(s0)?{initialBasis:roundSig(s0-f0,6)}:{}),
          endingBasis:roundSig(s1-f1,6),
          ...(finite(s0)?{basisChange:roundSig((s1-f1)-(s0-f0),6)}:{}),
          futuresPnlPerUnit:roundSig(futPnlPerUnit,6),
          ...(usedN!=null?{contractsUsed:usedN,actualHedgeRatio:roundSig(effH,5),totalFuturesPnl:roundSig(futPnlPerUnit*usedN*cSize,6)}:{}),
          effectivePriceExactH:roundSig(effPriceExact,6),
          effectivePriceWithContracts:roundSig(effPriceActual,6),
          ...(qty>0?{totalEffectiveCostOrProceeds:roundSig(effPriceActual*qty,6)}:{})
        };
      }
      let rollYield;
      const fNear=a.nearFutures!=null?parseNum(a.nearFutures):NaN,fFar=a.farFutures!=null?parseNum(a.farFutures):NaN;
      const mBetween=parseNum(a.monthsBetween??a.rollMonths??0);
      if(finite(fNear)&&finite(fFar)&&fFar>0&&mBetween>0){
        const rawRoll=(fNear-fFar)/fFar;
        const annSimple=rawRoll*(12/mBetween);
        const annCont=Math.log(fNear/fFar)*(12/mBetween);
        rollYield={
          curveStructure:fNear>fFar?"贴水/远月贴水 (Backwardation，展期正收益)":"升水/远月升水 (Contango，展期负收益)",
          periodRollPct:roundSig(rawRoll*100,4),
          annualizedRollYieldPct:roundSig(annSimple*100,4),
          annualizedRollYieldContinuousPct:roundSig(annCont*100,4)
        };
      }
      return {
        kind:"hedge",direction:isLongFutures?"买入套保 / 做多期货 (Long Futures)":"卖出套保 / 做空期货 (Short Futures)",
        optimalHedgeRatio:roundSig(hStar,5),hedgeEffectivenessR2:roundSig(r2,5),varianceReductionPct:roundSig(r2*100,4),
        unhedgedVolPct:roundSig(sigS*100,4),hedgedVolPct:roundSig(hedgedVol*100,4),
        ...(optContracts!=null?{optimalContracts:roundSig(optContracts,5),recommendedContractsRounded:recContracts}:{}),
        ...(tailedContracts!=null?{tailedContracts:roundSig(tailedContracts,5)}:{}),
        ...(realized?{realized}:{}),...(rollYield?{rollYield}:{})
      };
    }
    if(kind==="actuarial"||kind==="insurance"||kind==="pension"){
      const out={kind:"actuarial"};
      if(a.earnedPremium!=null||a.incurredLosses!=null){
        const ep=numReq("earnedPremium"),il=numReq("incurredLosses"),ue=parseNum(a.underwritingExpenses??0);
        const wp=a.writtenPremium!=null&&parseNum(a.writtenPremium)>0?parseNum(a.writtenPremium):ep;
        const invInc=a.investmentIncome!=null?parseNum(a.investmentIncome):null;
        const lr=il/ep,er=ue/wp,cor=lr+er;
        const uwProfit=ep-il-ue;
        const invRatio=invInc!=null?invInc/ep:null;
        const opRatio=invRatio!=null?cor-invRatio:null;
        out.insurance={
          earnedPremium:ep,writtenPremium:wp,incurredLosses:il,underwritingExpenses:ue,
          lossRatioPct:roundSig(lr*100,4),expenseRatioPct:roundSig(er*100,4),combinedRatioPct:roundSig(cor*100,4),
          underwritingProfit:roundSig(uwProfit,6),underwritingProfitable:cor<1,
          ...(invRatio!=null?{investmentIncomeRatioPct:roundSig(invRatio*100,4),operatingRatioPct:roundSig(opRatio*100,4),operatingProfit:roundSig(uwProfit+invInc,6)}:{})
        };
      }
      const annBenRaw=a.annualBenefit??a.annualPension??a.benefit;
      if(annBenRaw!=null||a.pbo!=null){
        const pRate=makeRateParser(a.discountRate??a.rate,a.contribRate);
        const r=pRate(a.discountRate??a.rate);
        if(!finite(r)||r<=0)throw Error("finance.actuarial 养老金测算需要有效 discountRate > 0。");
        const deferral=Math.max(0,parseNum(a.deferralYears??a.yearsToRetirement??a.yearsToRetire??a.deferYears??0));
        const due=Boolean(a.annuityDue);
        let pvRet=null,pbo=a.pbo!=null?parseNum(a.pbo):NaN;
        if(annBenRaw!=null){
          const C=parseNum(annBenRaw),N=parseNum(a.payoutYears??a.benefitYears??a.retirementYears??a.annuityYears);
          if(!finite(C)||!finite(N)||N<=0)throw Error("finance.actuarial 养老金测算需要有效 annualBenefit 与 payoutYears。");
          const af=((1-Math.pow(1+r,-N))/r)*(due?(1+r):1);
          pvRet=C*af;
          pbo=pvRet/Math.pow(1+r,deferral);
        }
        const paRaw=a.planAssets??a.assets??a.fundAssets;
        const pa=paRaw!=null&&finite(parseNum(paRaw))?parseNum(paRaw):null;
        const fundedStatus=pa!=null?pa-pbo:null;
        const fundedRatio=pa!=null&&pbo>0?(pa/pbo)*100:null;
        const deficit=fundedStatus!=null?Math.max(0,-fundedStatus):null;
        const amortRaw=a.amortizationYears??a.fundingYears??a.amortYears??a.deficitYears;
        const amortY=amortRaw!=null&&finite(parseNum(amortRaw))?parseNum(amortRaw):null;
        const rC=a.contribRate!=null?pRate(a.contribRate):r;
        let annualContrib=null;
        if(deficit!=null&&deficit>0&&amortY>0){
          const afC=((1-Math.pow(1+rC,-amortY))/rC)*(a.contribAnnuityDue?(1+rC):1);
          annualContrib=deficit/afC;
        }
        out.pension={
          discountRatePct:roundSig(r*100,4),deferralYears:deferral,
          ...(pvRet!=null?{pvAtRetirement:roundSig(pvRet,6)}:{}),
          pboToday:roundSig(pbo,6),
          ...(pa!=null?{planAssets:pa,fundedStatus:roundSig(fundedStatus,6),fundedRatioPct:roundSig(fundedRatio,4),deficit:roundSig(deficit,6)}:{}),
          ...(annualContrib!=null?{amortizationYears:amortY,annualRequiredContribution:roundSig(annualContrib,6)}:{})
        };
      }
      if(!out.insurance&&!out.pension)throw Error("finance.actuarial 需要保险参数(earnedPremium/incurredLosses)或养老金参数(annualBenefit/payoutYears/discountRate)。");
      return out;
    }
    if(kind==="pewaterfall"||kind==="pe_waterfall"||kind==="pe"||kind==="carry"){
      const cap=numReq("committedCapital","committedCapital"),dist=parseNum(a.totalDistribution??a.exitProceeds);
      if(!finite(dist)||dist<0)throw Error("finance.peWaterfall 需要有效 totalDistribution（或 exitProceeds）。");
      const years=numReq("years");
      const pRate=makeRateParser(a.hurdleRate??0.08,a.carryRate??0.20,a.catchUpPct??1.0);
      const hurdle=a.hurdleRate!=null?pRate(a.hurdleRate):0.08;
      const carry=a.carryRate!=null?pRate(a.carryRate):0.20;
      const catchUp=a.catchUpPct!=null?pRate(a.catchUpPct):1.0;
      const simple=String(a.compounding||"compound").toLowerCase()==="simple";
      let rem=dist;
      const t1Roc=Math.min(rem,cap);rem-=t1Roc;
      const prefTarget=simple?cap*hurdle*years:cap*(Math.pow(1+hurdle,years)-1);
      const t2Pref=Math.min(rem,prefTarget);rem-=t2Pref;
      let t3Lp=0,t3Gp=0,catchUpTarget=0;
      if(catchUp>carry&&t2Pref>0){
        catchUpTarget=t2Pref*(carry/(catchUp-carry));
        const t3Total=Math.min(rem,catchUpTarget);rem-=t3Total;
        t3Gp=t3Total*catchUp;t3Lp=t3Total*(1-catchUp);
      }
      const t4Lp=rem*(1-carry),t4Gp=rem*carry;
      const lpTotal=t1Roc+t2Pref+t3Lp+t4Lp;
      const gpTotal=t3Gp+t4Gp;
      const totalProfit=Math.max(0,dist-cap);
      const nav=a.nav!=null&&finite(parseNum(a.nav))?parseNum(a.nav):0;
      const dpi=lpTotal/cap,tvpi=(lpTotal+nav)/cap;
      const lpIrr=lpTotal>0&&years>0?Math.pow(lpTotal/cap,1/years)-1:null;
      return {
        kind:"peWaterfall",committedCapital:cap,totalDistribution:dist,years,
        hurdleRatePct:roundSig(hurdle*100,4),carryRatePct:roundSig(carry*100,4),catchUpPct:roundSig(catchUp*100,4),
        tiers:{
          tier1ReturnOfCapitalLp:roundSig(t1Roc,6),
          tier2PreferredReturnTarget:roundSig(prefTarget,6),tier2PreferredReturnLp:roundSig(t2Pref,6),
          tier3CatchUpTarget:roundSig(catchUpTarget,6),tier3CatchUpGp:roundSig(t3Gp,6),tier3CatchUpLp:roundSig(t3Lp,6),
          tier4ResidualLp:roundSig(t4Lp,6),tier4ResidualGp:roundSig(t4Gp,6)
        },
        lpDistribution:roundSig(lpTotal,6),gpCarry:roundSig(gpTotal,6),
        lpNetProfit:roundSig(lpTotal-cap,6),totalFundProfit:roundSig(totalProfit,6),
        lpDpi:roundSig(dpi,5),lpTvpi:roundSig(tvpi,5),lpMoic:roundSig(dpi,5),
        ...(lpIrr!=null?{lpNetIrrPct:roundSig(lpIrr*100,4)}:{}),
        effectiveGpCarryOfProfitPct:totalProfit>0?roundSig((gpTotal/totalProfit)*100,4):0
      };
    }
    if(kind==="realestate"||kind==="real_estate"||kind==="cre"||kind==="property"){
      const pRate=makeRateParser(a.vacancyRate,a.opexRatio,a.capRate,a.ltv,a.debtRate??a.interestRate);
      let noi,egi=null,opex=null;
      if(a.noi!=null&&finite(parseNum(a.noi))){noi=parseNum(a.noi);}
      else{
        const gpr=numReq("grossPotentialRent","grossPotentialRent");
        const vac=a.vacancyRate!=null?pRate(a.vacancyRate):0;
        const other=parseNum(a.otherIncome??0)||0;
        egi=gpr*(1-vac)+other;
        opex=a.opex!=null?parseNum(a.opex):(a.opexRatio!=null?egi*pRate(a.opexRatio):0);
        noi=egi-opex;
      }
      const capRate=pRate(a.capRate);
      if(!finite(capRate)||capRate<=0)throw Error("finance.realEstate 需要有效 capRate > 0。");
      const val=noi/capRate;
      const loan=a.loanAmount!=null?parseNum(a.loanAmount):(a.ltv!=null?val*pRate(a.ltv):0);
      const eq=val-loan;
      const r=a.debtRate!=null||a.interestRate!=null?pRate(a.debtRate??a.interestRate):0;
      const amortY=parseNum(a.amortizationYears??a.loanYears??0);
      const pFreq=Math.max(1,Math.trunc(Number(a.payFreq)||1));
      let annDs=null,maxLoanByDscr=null;
      if(loan>0&&r>0&&amortY>0){
        const nP=Math.round(amortY*pFreq),rP=r/pFreq;
        const pmtFactor=(rP*Math.pow(1+rP,nP))/(Math.pow(1+rP,nP)-1);
        annDs=loan*pmtFactor*pFreq;
        if(a.minDscr!=null&&parseNum(a.minDscr)>0){
          const maxAnnDs=noi/parseNum(a.minDscr);
          maxLoanByDscr=maxAnnDs/(pmtFactor*pFreq);
        }
      }else if(loan>0&&r>0){
        annDs=loan*r; // interest-only
      }
      const dscr=annDs>0?noi/annDs:null;
      const debtYield=loan>0?(noi/loan)*100:null;
      const cfAfterDebt=annDs!=null?noi-annDs:noi;
      const coc=eq>0?(cfAfterDebt/eq)*100:null;
      const minDscr=a.minDscr!=null?parseNum(a.minDscr):null;
      return {
        kind:"realEstate",
        ...(egi!=null?{egi:roundSig(egi,6),opex:roundSig(opex,6)}:{}),
        noi:roundSig(noi,6),capRatePct:roundSig(capRate*100,4),propertyValue:roundSig(val,6),
        loanAmount:roundSig(loan,6),ltvPct:val>0?roundSig((loan/val)*100,4):0,equityRequired:roundSig(eq,6),
        ...(annDs!=null?{annualDebtService:roundSig(annDs,6),dscr:roundSig(dscr,5),debtYieldPct:roundSig(debtYield,4)}:{}),
        cashFlowAfterDebt:roundSig(cfAfterDebt,6),
        ...(coc!=null?{cashOnCashReturnPct:roundSig(coc,4),cocDenominatorNote:"Cash-on-Cash 严格以股权投入(equityRequired = propertyValue - loanAmount)为分母"}:{}),
        ...(minDscr!=null&&dscr!=null?{minDscr,dscrPass:dscr>=minDscr-1e-9,...(maxLoanByDscr!=null?{maxSupportableLoanByDscr:roundSig(maxLoanByDscr,6)}:{})}:{})
      };
    }
    if(kind==="brinson"||kind==="attribution"){
      const secs=Array.isArray(a.sectors)?a.sectors:[];
      if(secs.length<2)throw Error("finance.brinson 需要至少 2 个行业/资产项 sectors:[{name,wp,wb,rp,rb}]。");
      const rawWp=secs.map(s=>parseRate(s.wp??s.portWeight??s.portfolioWeight));
      const rawWb=secs.map(s=>parseRate(s.wb??s.benchWeight??s.benchmarkWeight));
      const wpSumRaw=rawWp.reduce((x,y)=>x+y,0),wbSumRaw=rawWb.reduce((x,y)=>x+y,0);
      const wp=wpSumRaw>1.5?rawWp.map(w=>w/100):rawWp;
      const wb=wbSumRaw>1.5?rawWb.map(w=>w/100):rawWb;
      const rawRp=secs.map(s=>s.rp??s.portReturn??s.portfolioReturn);
      const rawRb=secs.map(s=>s.rb??s.benchReturn??s.benchmarkReturn);
      const pRet=makeRateParser(rawRp,rawRb);
      const rp=rawRp.map(pRet),rb=rawRb.map(pRet);
      if(wp.some(v=>!finite(v))||wb.some(v=>!finite(v))||rp.some(v=>!finite(v))||rb.some(v=>!finite(v)))throw Error("finance.brinson.sectors 包含无效数值。");
      const Rp=wp.reduce((s,w,i)=>s+w*rp[i],0);
      const Rb=wb.reduce((s,w,i)=>s+w*rb[i],0);
      const active=Rp-Rb;
      let bhbAlloc=0,bhbSel=0,bhbInt=0,bfAlloc=0;
      const sectorOut=secs.map((s,i)=>{
        const dw=wp[i]-wb[i],dr=rp[i]-rb[i];
        const aBhb=dw*rb[i],sel=wb[i]*dr,inter=dw*dr;
        const aBf=dw*(rb[i]-Rb);
        bhbAlloc+=aBhb;bhbSel+=sel;bhbInt+=inter;bfAlloc+=aBf;
        return {
          name:String(s.name||`行业${i+1}`),
          wpPct:roundSig(wp[i]*100,4),wbPct:roundSig(wb[i]*100,4),activeWeightPct:roundSig(dw*100,4),
          rpPct:roundSig(rp[i]*100,4),rbPct:roundSig(rb[i]*100,4),
          bhb:{allocationPct:roundSig(aBhb*100,4),selectionPct:roundSig(sel*100,4),interactionPct:roundSig(inter*100,4),totalPct:roundSig((aBhb+sel+inter)*100,4)},
          bf:{allocationPct:roundSig(aBf*100,4),selectionPct:roundSig(sel*100,4),interactionPct:roundSig(inter*100,4),totalPct:roundSig((aBf+sel+inter)*100,4)}
        };
      });
      let activeRisk;
      let actSeries=Array.isArray(a.activeReturns)?a.activeReturns.map(parseRate).filter(finite):null;
      if(!actSeries&&Array.isArray(a.portfolioReturns)&&Array.isArray(a.benchmarkReturns)){
        const nL=Math.min(a.portfolioReturns.length,a.benchmarkReturns.length);
        const pS=makeRateParser(a.portfolioReturns,a.benchmarkReturns);
        actSeries=Array.from({length:nL},(_,i)=>pS(a.portfolioReturns[i])-pS(a.benchmarkReturns[i]));
      }else if(actSeries&&actSeries.some(v=>Math.abs(v)>1)){
        actSeries=actSeries.map(v=>v/100);
      }
      if(actSeries&&actSeries.length>=2){
        const ppy=Math.max(1,Number(a.periodsPerYear)||12);
        const n=actSeries.length,m=actSeries.reduce((x,y)=>x+y,0)/n;
        const sd=Math.sqrt(actSeries.reduce((s,v)=>s+(v-m)**2,0)/(n-1));
        const annAct=m*ppy,te=sd*Math.sqrt(ppy),ir=te>1e-12?annAct/te:null;
        activeRisk={periods:n,periodsPerYear:ppy,meanActivePerPeriodPct:roundSig(m*100,4),annualizedActiveReturnPct:roundSig(annAct*100,4),trackingErrorPct:roundSig(te*100,4),...(ir!=null?{informationRatio:roundSig(ir,4)}:{})};
      }
      return {
        kind:"brinson",
        portfolioReturnPct:roundSig(Rp*100,4),benchmarkReturnPct:roundSig(Rb*100,4),activeReturnPct:roundSig(active*100,4),
        bhbTotal:{allocationPct:roundSig(bhbAlloc*100,4),selectionPct:roundSig(bhbSel*100,4),interactionPct:roundSig(bhbInt*100,4),sumPct:roundSig((bhbAlloc+bhbSel+bhbInt)*100,4),additivityGap:Math.abs((bhbAlloc+bhbSel+bhbInt)-active)<1e-10?0:roundSig(((bhbAlloc+bhbSel+bhbInt)-active)*100,6)},
        bfTotal:{allocationPct:roundSig(bfAlloc*100,4),selectionPct:roundSig(bhbSel*100,4),interactionPct:roundSig(bhbInt*100,4),sumPct:roundSig((bfAlloc+bhbSel+bhbInt)*100,4),additivityGap:Math.abs((bfAlloc+bhbSel+bhbInt)-active)<1e-10?0:roundSig(((bfAlloc+bhbSel+bhbInt)-active)*100,6)},
        sectors:sectorOut,
        ...(activeRisk?{activeRisk}:{})
      };
    }
    if(kind==="threestatement"||kind==="three_statement"||kind==="3statement"||kind==="fsm"){
      const base=a.base&&typeof a.base==="object"?a.base:a;
      const asm=a.assumptions&&typeof a.assumptions==="object"?a.assumptions:a;
      const pickArrLen=v=>Array.isArray(v)&&v.length?v.length:0;
      const inferredYears=Math.max(
        pickArrLen(asm.revenueGrowth),pickArrLen(asm.cogsPct),pickArrLen(asm.grossMarginPct),
        pickArrLen(asm.sgaPct),pickArrLen(asm.capexPctOfRev),pickArrLen(asm.mandatoryDebtRepayment)
      );
      const rawYears=a.years!=null?parseNum(a.years):(asm.years!=null?parseNum(asm.years):(inferredYears||3));
      const years=Math.max(1,Math.min(10,Math.trunc(finite(rawYears)?rawYears:3)));
      const daysRaw=parseNum(asm.daysInYear??a.daysInYear);
      const daysInYear=finite(daysRaw)&&daysRaw>0?daysRaw:365;

      const rev0=parseNum(base.revenue??base.rev??base.sales);
      if(!finite(rev0)||rev0<=0)throw Error("finance.threeStatement 需要 base.revenue > 0。");
      const numOr0=v=>{const n=parseNum(v);return finite(n)?n:0;};
      const cash0=numOr0(base.cash??base.cashAndEquivalents);
      const ar0=numOr0(base.receivables??base.ar??base.accountsReceivable);
      const inv0=numOr0(base.inventory??base.inventories);
      const ppe0=numOr0(base.ppe??base.netPpe??base.fixedAssets);
      const otherA0=numOr0(base.otherAssets);
      const ap0=numOr0(base.payables??base.ap??base.accountsPayable);
      const revDebt0=numOr0(base.revolver??base.shortTermRevolver);
      const termDebt0=numOr0(base.termDebt??base.debt??base.longTermDebt??base.totalDebt);
      const otherL0=numOr0(base.otherLiabilities??base.otherLiab);
      let eq0=parseNum(base.equity??base.totalEquity??base.shareholdersEquity);
      if(!finite(eq0)&&(base.commonStock!=null||base.retainedEarnings!=null)){
        eq0=numOr0(base.commonStock)+numOr0(base.retainedEarnings);
      }
      if(!finite(eq0))throw Error("finance.threeStatement 需要 base.equity（或 commonStock + retainedEarnings）以核验期初资产负债表配平。");

      const baseAssets=cash0+ar0+inv0+ppe0+otherA0;
      const baseLiab=ap0+termDebt0+revDebt0+otherL0;
      const baseBalanceGap=baseAssets-(baseLiab+eq0);
      const baseBalanced=Math.abs(baseBalanceGap)<=1e-4*Math.max(1,Math.abs(baseAssets));

      const rawRevG=asm.revenueGrowth??asm.growthRate??asm.salesGrowth;
      const rawCogsPct=asm.cogsPct??asm.cogsPctOfRev;
      const rawGmPct=asm.grossMarginPct??asm.grossMargin;
      const rawSgaPct=asm.sgaPct??asm.sgaPctOfRev??asm.opexPct;
      const rawRdPct=asm.rdPct??asm.rdPctOfRev;
      const rawDaPpe=asm.daPctOfPpe??asm.depreciationRateOfPpe;
      const rawDaRev=asm.daPctOfRev??asm.daPct??asm.depreciationPctOfRev;
      const rawCapexPct=asm.capexPctOfRev??asm.capexPct;
      const rawTax=asm.taxRate??asm.tax;
      const rawIntRate=asm.interestRate??asm.debtRate;
      const rawCashYld=asm.cashYield??asm.interestIncomeRate??asm.cashInterestRate;
      const rawRevRate=asm.revolverRate;
      const rawPayout=asm.dividendPayoutPct??asm.payoutRatio??asm.dividendPayout;

      const pRate=makeRateParser(rawRevG,rawCogsPct,rawGmPct,rawSgaPct,rawRdPct,rawDaPpe,rawDaRev,rawCapexPct,rawTax,rawIntRate,rawCashYld,rawRevRate,rawPayout);
      const rateSeries=(val,def)=>{
        if(Array.isArray(val)&&val.length){
          return Array.from({length:years},(_,i)=>{const r=pRate(val[Math.min(i,val.length-1)]);return finite(r)?r:def;});
        }
        const r=val!=null&&val!==""?pRate(val):NaN;
        return Array(years).fill(finite(r)?r:def);
      };
      const numSeries=(val,def)=>{
        if(Array.isArray(val)&&val.length){
          return Array.from({length:years},(_,i)=>{const n=parseNum(val[Math.min(i,val.length-1)]);return finite(n)?n:def;});
        }
        const n=val!=null&&val!==""?parseNum(val):NaN;
        return Array(years).fill(finite(n)?n:def);
      };

      const revG=rateSeries(rawRevG,0.08);
      const cogsPcts=rawCogsPct!=null?rateSeries(rawCogsPct,0.60):(rawGmPct!=null?rateSeries(rawGmPct,0.40).map(g=>1-g):Array(years).fill(0.60));
      const sgaPcts=rateSeries(rawSgaPct,0.15);
      const rdPcts=rateSeries(rawRdPct,0);
      const useDaPpe=rawDaPpe!=null;
      const daRates=useDaPpe?rateSeries(rawDaPpe,0.10):rateSeries(rawDaRev,0.05);
      const useAbsCapex=rawCapexPct==null&&asm.capex!=null;
      const capexPcts=rateSeries(rawCapexPct,0.07);
      const capexAbsSeries=useAbsCapex?numSeries(asm.capex,0).map(Math.abs):null;

      const baseCogsEst=rev0*cogsPcts[0];
      const defDso=rev0>0?(ar0/rev0)*daysInYear:0;
      const defDio=baseCogsEst>0?(inv0/baseCogsEst)*daysInYear:0;
      const defDpo=baseCogsEst>0?(ap0/baseCogsEst)*daysInYear:0;
      const dsoSeries=numSeries(asm.dsoDays??asm.dso??asm.arDays,defDso);
      const dioSeries=numSeries(asm.dioDays??asm.dio??asm.invDays,defDio);
      const dpoSeries=numSeries(asm.dpoDays??asm.dpo??asm.apDays,defDpo);

      const taxRates=rateSeries(rawTax,0.25);
      const intRates=rateSeries(rawIntRate,0.05);
      const revRates=rawRevRate!=null?rateSeries(rawRevRate,intRates[0]):intRates;
      const cashYlds=rateSeries(rawCashYld,0);
      const payouts=rateSeries(rawPayout,0);
      const mandRepays=numSeries(asm.mandatoryDebtRepayment??asm.debtRepayment,0).map(v=>Math.max(0,v));
      const minCash=Math.max(0,numOr0(asm.minCash??asm.minimumCash));
      const useAvgBal=Boolean(asm.useAvgBalanceInterest??asm.circularInterest??asm.averageBalanceInterest);
      const autoSweep=asm.autoSweepRevolver!==false;

      let prevRev=rev0,cash=cash0,ar=ar0,inv=inv0,ppe=ppe0,ap=ap0,termDebt=termDebt0,revolver=revDebt0,equity=eq0;
      const otherA=otherA0,otherL=otherL0;
      const yearOut=[];
      let maxBalanceGap=0,allYearsBalanced=true,allConverged=true;

      for(let t=0;t<years;t++){
        const begCash=cash,begAr=ar,begInv=inv,begPpe=ppe,begAp=ap,begTerm=termDebt,begRevDebt=revolver,begEq=equity;
        const begTotalDebt=begTerm+begRevDebt;
        const begIc=begTotalDebt+begEq-begCash;

        const rev=prevRev*(1+revG[t]);
        const cogs=rev*cogsPcts[t];
        const gp=rev-cogs;
        const sga=rev*sgaPcts[t];
        const rd=rev*rdPcts[t];
        const opex=sga+rd;
        const da=useDaPpe?begPpe*daRates[t]:rev*daRates[t];
        const ebit=gp-opex-da;
        const ebitda=ebit+da;

        const curAr=rev*(dsoSeries[t]/daysInYear);
        const curInv=cogs*(dioSeries[t]/daysInYear);
        const curAp=cogs*(dpoSeries[t]/daysInYear);
        const deltaNwc=(curAr-begAr)+(curInv-begInv)-(curAp-begAp);
        const nwc=curAr+curInv-curAp;
        const capex=useAbsCapex?capexAbsSeries[t]:rev*capexPcts[t];
        const endPpe=begPpe+capex-da;

        const termRepay=Math.min(begTerm,mandRepays[t]);
        const endTerm=begTerm-termRepay;

        const maxIter=useAvgBal?20:1;
        let endCash=begCash,endRevDebt=begRevDebt;
        let intExp=0,intInc=0,ebt=0,tax=0,ni=0,ocf=0,icf=-capex,fcf=0,div=0,deltaRevDebt=0,cff=0;
        let iters=0,converged=true;

        for(let it=1;it<=maxIter;it++){
          iters=it;
          const termAvg=useAvgBal?(begTerm+endTerm)/2:begTerm;
          const revAvg=useAvgBal?(begRevDebt+endRevDebt)/2:begRevDebt;
          const cashAvg=useAvgBal?(begCash+endCash)/2:begCash;
          intExp=termAvg*intRates[t]+revAvg*revRates[t];
          intInc=cashAvg*cashYlds[t];
          ebt=ebit-intExp+intInc;
          tax=Math.max(0,ebt*taxRates[t]);
          ni=ebt-tax;
          ocf=ni+da-deltaNwc;
          icf=-capex;
          fcf=ocf-capex;
          div=Math.max(0,ni)*payouts[t];
          const cashPre=begCash+ocf+icf-div-termRepay;
          if(cashPre<minCash){
            deltaRevDebt=minCash-cashPre;
          }else if(autoSweep&&begRevDebt>0){
            deltaRevDebt=-Math.min(begRevDebt,cashPre-minCash);
          }else{
            deltaRevDebt=0;
          }
          const nextRevDebt=begRevDebt+deltaRevDebt;
          cff=-div-termRepay+deltaRevDebt;
          const nextCash=begCash+ocf+icf+cff;
          const stepDiff=Math.max(Math.abs(nextCash-endCash),Math.abs(nextRevDebt-endRevDebt));
          endCash=nextCash;
          endRevDebt=nextRevDebt;
          if(!useAvgBal||stepDiff<1e-10){converged=true;break;}
          converged=false;
        }
        if(!converged)allConverged=false;

        const endEq=begEq+ni-div;
        const endTotalDebt=endTerm+endRevDebt;
        const totalAssets=endCash+curAr+curInv+endPpe+otherA;
        const totalLiab=curAp+endTotalDebt+otherL;
        const liabPlusEq=totalLiab+endEq;
        const gap=totalAssets-liabPlusEq;
        const absGap=Math.abs(gap);
        if(absGap>maxBalanceGap)maxBalanceGap=absGap;
        const balanced=absGap<1e-6;
        if(!balanced)allYearsBalanced=false;

        const avgEq=(begEq+endEq)/2;
        const endIc=endTotalDebt+endEq-endCash;
        const avgIc=(begIc+endIc)/2;
        const nopat=ebit*(1-taxRates[t]);
        const netDebt=endTotalDebt-endCash;
        const roePct=avgEq>1e-9?(ni/avgEq)*100:null;
        const roicPct=avgIc>1e-9?(nopat/avgIc)*100:null;
        const ndToEbitda=Math.abs(ebitda)>1e-9?netDebt/ebitda:null;
        const intCov=intExp>1e-9?ebit/intExp:null;
        const cccDays=dsoSeries[t]+dioSeries[t]-dpoSeries[t];

        yearOut.push({
          year:t+1,
          incomeStatement:{
            revenue:roundSig(rev,6),cogs:roundSig(cogs,6),grossProfit:roundSig(gp,6),
            sga:roundSig(sga,6),...(rd?{rd:roundSig(rd,6)}:{}),opex:roundSig(opex,6),
            da:roundSig(da,6),ebitda:roundSig(ebitda,6),ebit:roundSig(ebit,6),
            interestExpense:roundSig(intExp,6),...(intInc?{interestIncome:roundSig(intInc,6)}:{}),
            ebt:roundSig(ebt,6),tax:roundSig(tax,6),netIncome:roundSig(ni,6)
          },
          cashFlowStatement:{
            netIncome:roundSig(ni,6),da:roundSig(da,6),deltaNwc:roundSig(deltaNwc,6),
            ocf:roundSig(ocf,6),capex:roundSig(capex,6),icf:roundSig(icf,6),
            dividends:roundSig(div,6),termDebtRepayment:roundSig(termRepay,6),revolverChange:roundSig(deltaRevDebt,6),
            cff:roundSig(cff,6),netCashChange:roundSig(ocf+icf+cff,6),
            beginningCash:roundSig(begCash,6),endingCash:roundSig(endCash,6),fcf:roundSig(fcf,6)
          },
          balanceSheet:{
            cash:roundSig(endCash,6),receivables:roundSig(curAr,6),inventory:roundSig(curInv,6),
            ppe:roundSig(endPpe,6),otherAssets:roundSig(otherA,6),totalAssets:roundSig(totalAssets,6),
            payables:roundSig(curAp,6),termDebt:roundSig(endTerm,6),revolver:roundSig(endRevDebt,6),
            totalDebt:roundSig(endTotalDebt,6),otherLiabilities:roundSig(otherL,6),totalLiabilities:roundSig(totalLiab,6),
            equity:roundSig(endEq,6),liabPlusEquity:roundSig(liabPlusEq,6)
          },
          ratios:{
            grossMarginPct:roundSig((gp/rev)*100,4),
            ebitdaMarginPct:roundSig((ebitda/rev)*100,4),
            ebitMarginPct:roundSig((ebit/rev)*100,4),
            netMarginPct:roundSig((ni/rev)*100,4),
            ...(roePct!=null?{roePct:roundSig(roePct,4)}:{}),
            ...(roicPct!=null?{roicPct:roundSig(roicPct,4)}:{}),
            netDebt:roundSig(netDebt,6),
            ...(ndToEbitda!=null?{netDebtToEbitda:roundSig(ndToEbitda,4)}:{}),
            ...(intCov!=null?{interestCoverage:roundSig(intCov,4)}:{}),
            fcf:roundSig(fcf,6),nwc:roundSig(nwc,6),deltaNwc:roundSig(deltaNwc,6),
            dsoDays:roundSig(dsoSeries[t],4),dioDays:roundSig(dioSeries[t],4),dpoDays:roundSig(dpoSeries[t],4),
            cccDays:roundSig(cccDays,4)
          },
          balanceCheck:{
            assets:roundSig(totalAssets,6),liabPlusEquity:roundSig(liabPlusEq,6),
            gap:absGap<1e-11?0:roundSig(gap,6),balanced
          },
          circularity:{enabled:useAvgBal,iterations:iters,converged}
        });

        prevRev=rev;cash=endCash;ar=curAr;inv=curInv;ppe=endPpe;ap=curAp;termDebt=endTerm;revolver=endRevDebt;equity=endEq;
      }

      const lastY=yearOut.at(-1);
      return {
        kind:"threeStatement",
        yearsCount:years,
        daysInYear,
        useAvgBalanceInterest:useAvgBal,
        allCircularityConverged:allConverged,
        baseBalanced,
        baseBalanceGap:Math.abs(baseBalanceGap)<1e-11?0:roundSig(baseBalanceGap,6),
        ...(!baseBalanced?{baseWarning:`期初资产负债表未配平（总资产 ${roundSig(baseAssets,6)} ≠ 负债+权益 ${roundSig(baseLiab+eq0,6)}，缺口 ${roundSig(baseBalanceGap,6)}），各预测期将原样继承该期初差额而不篡改输入。`}:{}),
        allYearsBalanced,
        maxBalanceGap:maxBalanceGap<1e-11?0:roundSig(maxBalanceGap,6),
        finalYear:{
          year:lastY.year,
          revenue:lastY.incomeStatement.revenue,ebitda:lastY.incomeStatement.ebitda,
          ebit:lastY.incomeStatement.ebit,netIncome:lastY.incomeStatement.netIncome,
          ocf:lastY.cashFlowStatement.ocf,fcf:lastY.cashFlowStatement.fcf,
          endingCash:lastY.balanceSheet.cash,totalAssets:lastY.balanceSheet.totalAssets,
          totalDebt:lastY.balanceSheet.totalDebt,revolver:lastY.balanceSheet.revolver,
          equity:lastY.balanceSheet.equity,netDebt:lastY.ratios.netDebt
        },
        years:yearOut
      };
    }
    if(kind==="capitalstructure"||kind==="capital_structure"||kind==="apv"||kind==="hamada"||kind==="buyback"){
      const rawTax=a.taxRate??a.tax;
      const rawRf=a.rf??a.riskFreeRate;
      const rawErp=a.erp??a.marketRiskPremium??a.equityRiskPremium;
      const rawKd=a.costOfDebt??a.kd??a.debtRate??a.rd;
      const rawTargetKd=a.targetCostOfDebt;
      const rawRu=a.unleveredCostOfEquity??a.ru??a.rU??a.unleveredKe??a.keUnlevered??a.ku??a.kU;
      const rawG=a.terminalGrowth??a.g;
      const rawFundRate=a.fundingRate??a.cashYield??a.interestRate;
      const rawDistProb=a.distressProbability;
      const rawDistLoss=a.distressLossPct;
      const rawIssPct=a.issuanceCostPct;
      const rawPayout=a.dividendPayoutPct??a.payoutRatio??a.payout;
      const rawTargetWD=a.targetDebtWeight??a.targetDebtRatio??a.targetWD;
      const rawCurWD=a.currentDebtWeight??a.currentDebtRatio;

      const pRate=makeRateParser(rawTax,rawRf,rawErp,rawKd,rawTargetKd,rawRu,rawG,rawFundRate,rawDistProb,rawDistLoss,rawIssPct,rawPayout,rawTargetWD,rawCurWD);
      const taxParsed=rawTax!=null?pRate(rawTax):0.25;
      const tax=finite(taxParsed)?taxParsed:0.25;
      if(tax<0||tax>=1)throw Error("finance.capitalStructure 的 taxRate 须在 [0, 1) 之间。");
      const rf=rawRf!=null?pRate(rawRf):NaN;
      const erp=rawErp!=null?pRate(rawErp):NaN;
      const kd=rawKd!=null?pRate(rawKd):NaN;
      const out={kind:"capitalStructure",taxRate:roundSig(tax,6),taxRatePct:roundSig(tax*100,4)};

      // Sub-Module A: Hamada Beta, Target WACC & Optional Leverage Grid
      const rawBetaL=a.leveredBeta??a.betaL??a.currentBeta??a.beta;
      const rawBetaU=a.unleveredBeta??a.betaU??a.assetBeta;
      const hasGrid=Array.isArray(a.leverageGrid)&&a.leverageGrid.length>0;
      let keUnleveredFromHamada=NaN;
      if(rawBetaL!=null||rawBetaU!=null||hasGrid){
        let currentDE=0;
        if(a.currentDE!=null||a.currentDebtToEquity!=null||a.debtToEquity!=null){
          currentDE=parseNum(a.currentDE??a.currentDebtToEquity??a.debtToEquity);
        }else if(a.currentDebt!=null&&a.currentEquity!=null){
          const cD=parseNum(a.currentDebt),cE=parseNum(a.currentEquity);
          if(!finite(cD)||!finite(cE)||cE<=0)throw Error("Hamada 需满足 currentEquity > 0。");
          currentDE=cD/cE;
        }else if(rawCurWD!=null){
          const w=pRate(rawCurWD);
          if(!finite(w)||w<0||w>=1)throw Error("currentDebtWeight 须在 [0, 1) 之间。");
          currentDE=w/(1-w);
        }else if(a.debt!=null&&a.equity!=null&&parseNum(a.equity)>0){
          currentDE=parseNum(a.debt)/parseNum(a.equity);
        }
        let targetDE=currentDE;
        if(a.targetDE!=null||a.targetDebtToEquity!=null){
          targetDE=parseNum(a.targetDE??a.targetDebtToEquity);
        }else if(a.targetDebtWeightPct!=null){
          const w=parsePctPoints(a.targetDebtWeightPct)/100;
          if(!finite(w)||w<0||w>=1)throw Error("targetDebtWeightPct 须在 [0, 100) 之间。");
          targetDE=w/(1-w);
        }else if(rawTargetWD!=null){
          const w=pRate(rawTargetWD);
          if(!finite(w)||w<0||w>=1)throw Error("targetDebtWeight 须在 [0, 1) 之间。");
          targetDE=w/(1-w);
        }else if(a.targetDebt!=null&&a.targetEquity!=null){
          const tD=parseNum(a.targetDebt),tE=parseNum(a.targetEquity);
          if(!finite(tD)||!finite(tE)||tE<=0)throw Error("targetEquity 须大于 0。");
          targetDE=tD/tE;
        }
        if(!finite(currentDE)||!finite(targetDE)||currentDE<0||targetDE<0)throw Error("currentDE 与 targetDE 须为非负有效数值。");

        let betaU,currentBetaL;
        if(rawBetaU!=null){
          betaU=parseNum(rawBetaU);
          if(!finite(betaU))throw Error("unleveredBeta 须为有效数值。");
          currentBetaL=rawBetaL!=null&&finite(parseNum(rawBetaL))?parseNum(rawBetaL):betaU*(1+(1-tax)*currentDE);
        }else if(rawBetaL!=null){
          currentBetaL=parseNum(rawBetaL);
          if(!finite(currentBetaL))throw Error("leveredBeta 须为有效数值。");
          betaU=currentBetaL/(1+(1-tax)*currentDE);
        }else{
          throw Error("Hamada 测算需要 leveredBeta 或 unleveredBeta。");
        }
        const targetBetaL=betaU*(1+(1-tax)*targetDE);
        const targetWD=targetDE/(1+targetDE),targetWE=1-targetWD;
        const keUnlev=finite(rf)&&finite(erp)?rf+betaU*erp:NaN;
        if(finite(keUnlev))keUnleveredFromHamada=keUnlev;
        const keTarget=finite(rf)&&finite(erp)?rf+targetBetaL*erp:NaN;
        const kdUse=rawTargetKd!=null?pRate(rawTargetKd):kd;
        const afterTaxKd=finite(kdUse)?kdUse*(1-tax):NaN;
        const targetWacc=finite(keTarget)&&finite(afterTaxKd)?targetWE*keTarget+targetWD*afterTaxKd:NaN;

        let gridRows,optimal;
        if(hasGrid){
          if(!finite(rf)||!finite(erp))throw Error("leverageGrid 优化需要提供 rf 与 erp。");
          const rawGridKds=a.leverageGrid.map(g=>g?.costOfDebt??g?.kd??g?.debtRate??g?.rd??g?.rD??g?.cost_of_debt).filter(v=>v!=null&&v!=="");
          const pGridKd=rawGridKds.length?makeRateParser(rawGridKds):pRate;
          const rawGridWs=a.leverageGrid.map(g=>g?.debtWeight??g?.debtRatio??g?.debtToValue??g?.dv??g?.["D/V"]??g?.["d/v"]??g?.wD??g?.wd??g?.debtPct).filter(v=>v!=null&&v!=="");
          const pGridW=rawGridWs.length?makeRateParser(rawGridWs):parseFracRate;
          const fcff1=parseNum(a.fcff1??a.nextFcff??a.fcff??(Array.isArray(a.unleveredCashflows)?a.unleveredCashflows[0]:NaN));
          const gGrid=rawG!=null&&finite(pRate(rawG))?pRate(rawG):0;
          let hasAnyDistress=false;
          gridRows=a.leverageGrid.map((rung,idx)=>{
            if(!rung||typeof rung!=="object")throw Error(`leverageGrid[${idx}] 须为对象，推荐格式：{ debtWeightPct: 20, costOfDebt: 0.055 }。`);
            const wD=rung.debtWeightPct!=null&&rung.debtWeightPct!==""
              ? parsePctPoints(rung.debtWeightPct)/100
              : pGridW(rung.debtWeight??rung.debtRatio??rung.debtToValue??rung.dv??rung["D/V"]??rung["d/v"]??rung.wD??rung.wd??rung.debtPct);
            if(!finite(wD)||wD<0||wD>=1)throw Error(`leverageGrid[${idx}] 缺少有效负债权重（须在 [0, 100%) 之间），推荐格式：{ debtWeightPct: 20, costOfDebt: 0.055 }（亦兼容 "D/V" / debtWeight / debtRatio）。`);
            const wE=1-wD,de=wD/wE;
            const bL=betaU*(1+(1-tax)*de);
            const keI=rf+bL*erp;
            const rawKdI=rung.costOfDebt??rung.kd??rung.debtRate??rung.rd??rung.rD??rung.cost_of_debt;
            const kdI=rawKdI!=null&&rawKdI!==""?pGridKd(rawKdI):kdUse;
            if(!finite(kdI))throw Error(`leverageGrid[${idx}] 缺少有效债务成本 costOfDebt，推荐格式：{ debtWeightPct: 20, costOfDebt: 0.055 }。`);
            const afterKdI=kdI*(1-tax);
            const waccI=wE*keI+wD*afterKdI;
            const distPv=parseNum(rung.distressCostPv??rung.pvDistressCost??rung.distressPv??rung.distressCost??0)||0;
            if(distPv>0)hasAnyDistress=true;
            const grossVal=finite(fcff1)&&fcff1>0&&waccI>gGrid?fcff1/(waccI-gGrid):null;
            const firmVal=grossVal!=null?grossVal-distPv:null;
            return {
              debtWeightPct:roundSig(wD*100,4),equityWeightPct:roundSig(wE*100,4),debtToEquity:roundSig(de,4),
              leveredBeta:roundSig(bL,5),costOfEquityPct:roundSig(keI*100,4),
              costOfDebtPct:roundSig(kdI*100,4),afterTaxCostOfDebtPct:roundSig(afterKdI*100,4),
              wacc:waccI,waccPct:roundSig(waccI*100,4),
              ...(distPv?{distressCostPv:roundSig(distPv,6)}:{}),
              ...(firmVal!=null?{impliedFirmValue:roundSig(firmVal,6)}:{})
            };
          });
          const minWaccRow=gridRows.reduce((best,r)=>r.wacc<best.wacc?r:best,gridRows[0]);
          const valuedRows=gridRows.filter(r=>r.impliedFirmValue!=null);
          const maxValRow=valuedRows.length?valuedRows.reduce((best,r)=>r.impliedFirmValue>best.impliedFirmValue?r:best,valuedRows[0]):null;
          const bestRow=maxValRow||minWaccRow;
          optimal={
            criterion:maxValRow&&hasAnyDistress?"maxFirmValueAfterDistress":(maxValRow?"minWaccAndMaxFirmValue":"minWacc"),
            optimalDebtWeightPct:bestRow.debtWeightPct,optimalDebtToEquity:bestRow.debtToEquity,
            optimalLeveredBeta:bestRow.leveredBeta,optimalWaccPct:bestRow.waccPct,
            ...(bestRow.impliedFirmValue!=null?{maxImpliedFirmValue:bestRow.impliedFirmValue}:{}),
            minWaccDebtWeightPct:minWaccRow.debtWeightPct,minWaccPct:minWaccRow.waccPct
          };
          gridRows=gridRows.map(({wacc:_w,...rest})=>rest);
        }

        out.hamada={
          currentDE:roundSig(currentDE,5),targetDE:roundSig(targetDE,5),
          currentLeveredBeta:roundSig(currentBetaL,5),unleveredBeta:roundSig(betaU,5),targetLeveredBeta:roundSig(targetBetaL,5),
          targetEquityWeightPct:roundSig(targetWE*100,4),targetDebtWeightPct:roundSig(targetWD*100,4),
          ...(finite(keUnlev)?{unleveredCostOfEquityPct:roundSig(keUnlev*100,4)}:{}),
          ...(finite(keTarget)?{targetCostOfEquityPct:roundSig(keTarget*100,4)}:{}),
          ...(finite(afterTaxKd)?{afterTaxCostOfDebtPct:roundSig(afterTaxKd*100,4)}:{}),
          ...(finite(targetWacc)?{targetWacc:roundSig(targetWacc,6),targetWaccPct:roundSig(targetWacc*100,4)}:{}),
          formula:`β_U = ${roundSig(currentBetaL,5)} / [1 + (1 - ${roundSig(tax,4)}) × ${roundSig(currentDE,4)}] = ${roundSig(betaU,5)}；β_L(target) = ${roundSig(betaU,5)} × [1 + (1 - ${roundSig(tax,4)}) × ${roundSig(targetDE,4)}] = ${roundSig(targetBetaL,5)}`,
          ...(gridRows?{leverageGrid:gridRows,optimalCapitalStructure:optimal}:{})
        };
        out.unleveredBeta=out.hamada.unleveredBeta;
        out.targetLeveredBeta=out.hamada.targetLeveredBeta;
        if(out.hamada.targetWaccPct!=null)out.targetWaccPct=out.hamada.targetWaccPct;
      }

      // Sub-Module B: Adjusted Present Value (APV)
      const rawFcffs=a.unleveredCashflows??a.fcffs??a.cashflows;
      const hasApv=Array.isArray(rawFcffs)||a.unleveredValue!=null||a.vu!=null||kind==="apv";
      if(hasApv){
        const rU=rawRu!=null?pRate(rawRu):keUnleveredFromHamada;
        const g=rawG!=null?pRate(rawG):null;
        const rD=kd;
        const rawConv=String(a.taxShieldConvention??a.tsConvention??a.convention??"constant_debt").toLowerCase().trim();
        const isConstLev=/constant_leverage|constantleverage|miles|harris|^ru$/.test(rawConv);
        const convention=isConstLev?"constant_leverage":"constant_debt";

        let vu,pvExplicit=null,tvU=null,pvTvU=null,fcffs=null;
        if(a.unleveredValue!=null||a.vu!=null){
          vu=parseNum(a.unleveredValue??a.vu);
          if(!finite(vu)||vu<=0)throw Error("APV 的 unleveredValue 须大于 0。");
        }else if(Array.isArray(rawFcffs)&&rawFcffs.length){
          fcffs=rawFcffs.map(parseNum).filter(finite);
          if(!fcffs.length)throw Error("APV 需要非空 unleveredCashflows 数组或 unleveredValue。");
          if(!finite(rU)||rU<=0)throw Error("APV 折现无杠杆现金流需要有效的 unleveredCostOfEquity > 0（或提供 rf/erp/beta）。");
          if(g!=null&&(!finite(g)||rU<=g))throw Error("APV 要求 unleveredCostOfEquity 严格大于 terminalGrowth。");
          pvExplicit=fcffs.reduce((s,cf,i)=>s+cf/Math.pow(1+rU,i+1),0);
          tvU=g!=null?(fcffs.at(-1)*(1+g))/(rU-g):0;
          pvTvU=tvU/Math.pow(1+rU,fcffs.length);
          vu=pvExplicit+pvTvU;
        }else{
          throw Error("APV 需要 unleveredCashflows 或 unleveredValue。");
        }

        const debtSched=Array.isArray(a.debtSchedule)&&a.debtSchedule.length?a.debtSchedule.map(parseNum):null;
        if(debtSched&&debtSched.some(v=>!finite(v)||v<0))throw Error("APV debtSchedule 包含无效负债数值。");
        const scalarDebtRaw=a.debt??a.initialDebt??a.currentDebt;
        const scalarDebt=scalarDebtRaw!=null?parseNum(scalarDebtRaw):NaN;
        const termDebtRaw=a.terminalDebt;
        const termDebt=termDebtRaw!=null?parseNum(termDebtRaw):NaN;
        const rTS=isConstLev?rU:rD;

        let pvTs=0,pvTsExplicit=0,tvTs=0,pvTvTs=0,yearlyTaxShields,taxShieldFormula="";
        if(debtSched||(finite(scalarDebt)&&scalarDebt>0)){
          const isPerpConstDebt=!debtSched&&!fcffs&&!isConstLev;
          if(!isPerpConstDebt&&(!finite(rD)||rD<0))throw Error("APV 税盾计算需要有效 costOfDebt >= 0。");
          if(!isPerpConstDebt&&(!finite(rTS)||rTS<=0)){
            throw Error(isConstLev
              ?"APV(constant_leverage / Miles-Ezzell) 永续税盾公式为 PV(TS) = D × r_D × T / (r_U - g)，缺少有效无杠杆权益成本 unleveredCostOfEquity（别名 rU/keUnlevered/ku，或同时提供 rf + erp + unleveredBeta/leveredBeta 自动推导）。"
              :"APV(constant_debt) 税盾折现率 costOfDebt 须大于 0。");
          }
          if(debtSched){
            const m=debtSched.length;
            yearlyTaxShields=debtSched.map((dBeg,i)=>{
              const ts=dBeg*rD*tax;
              const pv=ts/Math.pow(1+rTS,i+1);
              pvTsExplicit+=pv;
              return {year:i+1,beginningDebt:roundSig(dBeg,6),interest:roundSig(dBeg*rD,6),taxShield:roundSig(ts,6),pvTaxShield:roundSig(pv,6)};
            });
            if(finite(termDebt)&&termDebt>0){
              const gTerm=isConstLev&&g!=null?g:0;
              if(rTS<=gTerm)throw Error("APV 税盾折现率必须大于永续税盾增长率。");
              tvTs=(termDebt*rD*tax)/(rTS-gTerm);
              pvTvTs=tvTs/Math.pow(1+rTS,m);
            }
            pvTs=pvTsExplicit+pvTvTs;
            taxShieldFormula=`PV(TS) = Σ[D_{t-1}·r_D·T / (1+r_TS)^t]${tvTs?" + TV_TS / (1+r_TS)^N":""} = ${roundSig(pvTs,6)}（r_TS = ${roundSig(rTS*100,4)}%）`;
          }else{
            const d0=scalarDebt;
            if(fcffs&&g==null&&!finite(termDebt)&&!a.perpetualDebt){
              yearlyTaxShields=fcffs.map((_,i)=>{
                const ts=d0*rD*tax,pv=ts/Math.pow(1+rTS,i+1);
                pvTsExplicit+=pv;
                return {year:i+1,beginningDebt:roundSig(d0,6),interest:roundSig(d0*rD,6),taxShield:roundSig(ts,6),pvTaxShield:roundSig(pv,6)};
              });
              pvTs=pvTsExplicit;
              taxShieldFormula=`PV(TS) = Σ[D·r_D·T / (1+r_TS)^t] = ${roundSig(pvTs,6)}（r_TS = ${roundSig(rTS*100,4)}%）`;
            }else if(fcffs){
              const m=fcffs.length;
              const dTerm=finite(termDebt)?termDebt:d0;
              const gTerm=isConstLev&&g!=null?g:0;
              if(rTS<=gTerm)throw Error("APV 税盾折现率必须大于永续税盾增长率。");
              yearlyTaxShields=fcffs.map((_,i)=>{
                const ts=d0*rD*tax,pv=ts/Math.pow(1+rTS,i+1);
                pvTsExplicit+=pv;
                return {year:i+1,beginningDebt:roundSig(d0,6),interest:roundSig(d0*rD,6),taxShield:roundSig(ts,6),pvTaxShield:roundSig(pv,6)};
              });
              tvTs=(dTerm*rD*tax)/(rTS-gTerm);
              pvTvTs=tvTs/Math.pow(1+rTS,m);
              pvTs=pvTsExplicit+pvTvTs;
              taxShieldFormula=`PV(TS) = Σ[D·r_D·T / (1+r_TS)^t] + [D_term·r_D·T/(r_TS${gTerm?"-g":""})]/(1+r_TS)^N = ${roundSig(pvTs,6)}`;
            }else{
              const gTerm=isConstLev&&g!=null?g:0;
              if(!isPerpConstDebt&&rTS<=gTerm)throw Error("APV 税盾折现率必须大于永续税盾增长率。");
              pvTs=isConstLev?(d0*rD*tax)/(rU-gTerm):(d0*tax);
              taxShieldFormula=isConstLev
                ?`PV(TS) = (D × r_D × T) / (r_U${gTerm?" - g":""}) = (${roundSig(d0,6)} × ${roundSig(rD,5)} × ${roundSig(tax,4)}) / ${roundSig(rU-gTerm,5)} = ${roundSig(pvTs,6)}（Miles-Ezzell/Harris-Pringle 永续恒定杠杆口径）`
                :`PV(TS) = T × D = ${roundSig(tax,4)} × ${roundSig(d0,6)} = ${roundSig(pvTs,6)}（定额永续债 MM 税盾口径）`;
            }
          }
        }

        let pvDistress=0;
        if(a.pvDistressCost!=null||a.distressCostPv!=null||a.distressPv!=null||a.pvDistress!=null){
          pvDistress=Math.max(0,parseNum(a.pvDistressCost??a.distressCostPv??a.distressPv??a.pvDistress)||0);
        }else if(rawDistProb!=null&&rawDistLoss!=null){
          const pD=pRate(rawDistProb),lPct=pRate(rawDistLoss);
          if(finite(pD)&&finite(lPct))pvDistress=Math.max(0,pD*lPct*vu);
        }
        const debt0=parseNum(a.initialDebt??a.currentDebt??(debtSched?debtSched[0]:scalarDebt)??0)||0;
        const cash0=parseNum(a.cash??a.initialCash??0)||0;
        const issuanceCost=a.issuanceCost!=null||a.flotationCost!=null
          ? Math.max(0,parseNum(a.issuanceCost??a.flotationCost)||0)
          : (rawIssPct!=null&&finite(pRate(rawIssPct))?Math.max(0,debt0*pRate(rawIssPct)):0);

        const vApv=vu+pvTs-pvDistress-issuanceCost;
        const eApv=vApv-debt0+cash0;
        out.apv={
          taxShieldConvention:convention,
          ...(finite(rU)?{unleveredCostOfEquityPct:roundSig(rU*100,4)}:{}),
          ...(finite(rD)?{costOfDebtPct:roundSig(rD*100,4)}:{}),
          ...(finite(rTS)?{taxShieldDiscountRatePct:roundSig(rTS*100,4)}:{}),
          unleveredValue:roundSig(vu,6),
          ...(pvExplicit!=null?{pvExplicitFcffs:roundSig(pvExplicit,6),terminalValueUnlevered:roundSig(tvU,6),pvTerminalUnlevered:roundSig(pvTvU,6)}:{}),
          pvTaxShield:roundSig(pvTs,6),
          ...(taxShieldFormula?{taxShieldFormula}:{}),
          ...(tvTs?{terminalTaxShieldValue:roundSig(tvTs,6),pvTerminalTaxShield:roundSig(pvTvTs,6)}:{}),
          pvDistressCost:roundSig(pvDistress,6),
          issuanceCost:roundSig(issuanceCost,6),
          apvFirmValue:roundSig(vApv,6),
          initialDebt:roundSig(debt0,6),
          ...(cash0?{initialCash:roundSig(cash0,6)}:{}),
          apvEquityValue:roundSig(eApv,6),
          formula:`V_APV = V_U(${roundSig(vu,6)}) + PV(TS)(${roundSig(pvTs,6)}) - PV(Distress)(${roundSig(pvDistress,6)}) - Issuance(${roundSig(issuanceCost,6)}) = ${roundSig(vApv,6)}；E_APV = ${roundSig(eApv,6)}`,
          ...(yearlyTaxShields?{yearlyTaxShields}:{})
        };
        out.apvFirmValue=out.apv.apvFirmValue;
        out.apvEquityValue=out.apv.apvEquityValue;
      }

      // Sub-Module C: Share Buyback vs Cash Dividend & Sustainable Growth Rate g*
      const rawNi=a.netIncome??a.ni??a.earnings;
      const rawShares=a.shares??a.shareCount??a.sharesOutstanding;
      const rawPrice=a.sharePrice??a.price??a.stockPrice;
      const rawBuyback=a.buybackAmount??a.repurchaseAmount??a.buyback;
      const rawDivAmt=a.dividendAmount??a.cashDividend;
      const rawBookEq=a.bookEquity??(a.equity!=null&&rawBetaL==null&&rawBetaU==null?a.equity:null);
      const hasBuyback=rawBuyback!=null||kind==="buyback";
      if(hasBuyback){
        const ni=parseNum(rawNi),shares=parseNum(rawShares),price=parseNum(rawPrice),buybackAmt=parseNum(rawBuyback);
        if(!finite(ni)||!finite(shares)||shares<=0||!finite(price)||price<=0||!finite(buybackAmt)||buybackAmt<=0){
          throw Error("股票回购测算需要有效 netIncome、shares > 0、sharePrice > 0 与 buybackAmount > 0。");
        }
        const sharesRep=buybackAmt/price;
        if(sharesRep>=shares)throw Error("回购股数不得大于或等于总股本（不能将 100% 股权清零）。");
        const fundSrc=String(a.fundingSource||"cash").toLowerCase()==="debt"?"debt":"cash";
        const fundRate=rawFundRate!=null?pRate(rawFundRate):(finite(kd)&&fundSrc==="debt"?kd:0);
        if(!finite(fundRate)||fundRate<0)throw Error("fundingRate 须为非负有效利率。");
        const afterTaxFundCost=fundRate*(1-tax);
        const eps0=ni/shares;
        const pe0=eps0>0?price/eps0:null;
        const earningsYield=eps0/price;
        const breakevenPe=afterTaxFundCost>1e-12?1/afterTaxFundCost:null;
        const postShares=shares-sharesRep;
        const afterTaxCostAmt=buybackAmt*afterTaxFundCost;
        const ni1=ni-afterTaxCostAmt;
        const eps1=ni1/postShares;
        const epsDiff=eps1-eps0;
        const epsDiffPct=Math.abs(eps0)>1e-12?(epsDiff/Math.abs(eps0))*100:null;
        const accretive=epsDiff>1e-9;

        const divAmt=rawDivAmt!=null&&finite(parseNum(rawDivAmt))?parseNum(rawDivAmt):buybackAmt;
        const divPerShare=divAmt/shares;
        const divNi1=ni-divAmt*afterTaxFundCost;
        const divEps1=divNi1/shares;

        out.buyback={
          fundingSource:fundSrc,
          fundingRatePct:roundSig(fundRate*100,4),
          afterTaxFundingCostPct:roundSig(afterTaxFundCost*100,4),
          baselineEps:roundSig(eps0,5),
          ...(pe0!=null?{baselinePe:roundSig(pe0,4)}:{}),
          earningsYieldPct:roundSig(earningsYield*100,4),
          ...(breakevenPe!=null?{breakevenPe:roundSig(breakevenPe,4)}:{}),
          buybackAmount:roundSig(buybackAmt,6),
          sharesRepurchased:roundSig(sharesRep,6),
          repurchasedSharePct:roundSig((sharesRep/shares)*100,4),
          proFormaShares:roundSig(postShares,6),
          afterTaxFundingExpense:roundSig(afterTaxCostAmt,6),
          proFormaNetIncome:roundSig(ni1,6),
          proFormaEps:roundSig(eps1,5),
          epsChange:roundSig(epsDiff,5),
          ...(epsDiffPct!=null?{epsChangePct:roundSig(epsDiffPct,4)}:{}),
          accretive,
          verdict:accretive
            ?`EPS 增厚（盈利收益率 ${roundSig(earningsYield*100,4)}% > 税后资金成本 ${roundSig(afterTaxFundCost*100,4)}%${breakevenPe!=null?`，即 P/E ${roundSig(pe0,4)}x < 盈亏平衡 P/E ${roundSig(breakevenPe,4)}x`:""}）`
            :`EPS 稀释或无增厚（盈利收益率 ${roundSig(earningsYield*100,4)}% <= 税后资金成本 ${roundSig(afterTaxFundCost*100,4)}%）`,
          dividendComparison:{
            dividendAmount:roundSig(divAmt,6),
            dividendPerShare:roundSig(divPerShare,5),
            dividendYieldPct:roundSig((divPerShare/price)*100,4),
            dividendProFormaEps:roundSig(divEps1,5),
            buybackVsDividendEpsAdvantage:roundSig(eps1-divEps1,5),
            mmCaveat:"按 MM 无套利原理，若股票定价公允且无税收/信号效应，回购仅通过减少股本在会计上抬升 EPS，并不凭空创造内在价值；只有当市价低于内在价值时回购才真正增厚留存股东每股内在价值。"
          }
        };
        out.buybackProFormaEps=out.buyback.proFormaEps;
        out.buybackAccretive=accretive;
      }

      if(rawBookEq!=null&&rawNi!=null){
        const bEq=parseNum(rawBookEq),ni=parseNum(rawNi);
        let payout=rawPayout!=null?pRate(rawPayout):NaN;
        if(!finite(payout)&&rawDivAmt!=null&&finite(parseNum(rawDivAmt))&&ni>0){
          payout=parseNum(rawDivAmt)/ni;
        }
        if(finite(bEq)&&bEq>0&&finite(ni)&&finite(payout)){
          const roe=ni/bEq;
          const retention=1-payout;
          const gStar=roe*retention;
          out.sustainableGrowth={
            roePct:roundSig(roe*100,4),
            dividendPayoutPct:roundSig(payout*100,4),
            retentionRatioPct:roundSig(retention*100,4),
            sustainableGrowthRate:roundSig(gStar,6),
            sustainableGrowthPct:roundSig(gStar*100,4),
            formula:`g* = ROE(${roundSig(roe*100,4)}%) × (1 - Payout ${roundSig(payout*100,4)}%) = ${roundSig(gStar*100,4)}%`
          };
          out.sustainableGrowthPct=out.sustainableGrowth.sustainableGrowthPct;
        }
      }

      if(!out.hamada&&!out.apv&&!out.buyback&&!out.sustainableGrowth){
        throw Error("finance.capitalStructure 需要至少提供 Hamada(leveredBeta/unleveredBeta)、APV(unleveredCashflows/unleveredValue) 或 Buyback/SustainableGrowth(netIncome/shares/sharePrice/buybackAmount/bookEquity) 参数之一。");
      }
      return out;
    }
    if(kind==="capitalbudgeting"||kind==="capital_budgeting"||kind==="npv"||kind==="irr"||kind==="eaa"||kind==="mirr"||kind==="project"){
      const rawRate=a.discountRate??a.rate??a.wacc??a.hurdleRate;
      const rawFin=a.financeRate??a.financingRate;
      const rawReinv=a.reinvestRate??a.reinvestmentRate;
      const pRate=makeRateParser(rawRate,rawFin,rawReinv);
      const r=pRate(rawRate);
      if(!finite(r)||r<=-1)throw Error("finance.capitalBudgeting 需要有效折现率 discountRate (> -100%)。");
      const rFin=rawFin!=null?pRate(rawFin):r;
      const rReinv=rawReinv!=null?pRate(rawReinv):r;
      if(!finite(rFin)||rFin<=-1||!finite(rReinv)||rReinv<=-1)throw Error("financeRate 与 reinvestRate 须大于 -100%。");

      const npvAt=(arr,rate)=>arr.reduce((s,c,t)=>s+c/Math.pow(1+rate,t),0);
      const dNpvAt=(arr,rate)=>arr.reduce((s,c,t)=>t===0?s:s-t*c/Math.pow(1+rate,t+1),0);
      const solveAllIRRs=arr=>{
        if(!arr.some(v=>v<0)||!arr.some(v=>v>0))return [];
        const roots=[];
        const addRoot=val=>{
          if(finite(val)&&val>-0.999&&!roots.some(x=>Math.abs(x-val)<1e-6))roots.push(val);
        };
        const polish=(lo,hi)=>{
          let a0=lo,b0=hi,fa=npvAt(arr,a0),fb=npvAt(arr,b0);
          if(Math.abs(fa)<1e-11)return a0;
          if(Math.abs(fb)<1e-11)return b0;
          if(fa*fb>0)return null;
          let x=(a0+b0)/2;
          for(let it=0;it<80;it++){
            const fx=npvAt(arr,x);
            if(Math.abs(fx)<1e-11||Math.abs(b0-a0)<1e-11)return x;
            if(fa*fx<=0){b0=x;fb=fx;}else{a0=x;fa=fx;}
            const dfx=dNpvAt(arr,x);
            const cand=Math.abs(dfx)>1e-12?x-fx/dfx:NaN;
            x=(finite(cand)&&cand>a0&&cand<b0)?cand:(a0+b0)/2;
          }
          return (a0+b0)/2;
        };
        const grid=[];
        for(let g=-0.95;g<=2.0001;g+=0.005)grid.push(Number(g.toFixed(6)));
        for(let g=2.05;g<=10.0001;g+=0.05)grid.push(Number(g.toFixed(6)));
        for(let g=11;g<=100;g+=1)grid.push(g);
        let prevR=grid[0],prevF=npvAt(arr,prevR);
        if(Math.abs(prevF)<1e-10)addRoot(prevR);
        for(let k=1;k<grid.length;k++){
          const curR=grid[k],curF=npvAt(arr,curR);
          if(Math.abs(curF)<1e-10){addRoot(curR);}
          else if(prevF*curF<0){
            const root=polish(prevR,curR);
            if(root!=null)addRoot(root);
          }
          prevR=curR;prevF=curF;
        }
        if(!roots.length){const fb=solveIRR(arr);if(fb!=null)addRoot(fb);}
        return roots.sort((x,y)=>x-y);
      };

      const evalProject=(name,rawCfs)=>{
        const cfs=Array.isArray(rawCfs)?rawCfs.map(parseNum).filter(finite):[];
        if(cfs.length<2)throw Error(`项目「${name}」需要至少 2 期现金流 [CF_0, CF_1, ...]。`);
        const n=cfs.length-1;
        let npv=0,pvOutflows=0,pvInflows=0,fvPos=0,pvNegMirr=0;
        let cumCf=0,cumPv=0,payback=null,discPayback=null,sawNegCf=false,sawNegPv=false;
        const schedule=cfs.map((cf,t)=>{
          const df=1/Math.pow(1+r,t);
          const pv=cf*df;
          npv+=pv;
          if(cf<0){pvOutflows+=Math.abs(pv);pvNegMirr+=Math.abs(cf)/Math.pow(1+rFin,t);}
          else if(cf>0){pvInflows+=pv;fvPos+=cf*Math.pow(1+rReinv,n-t);}
          const prevCumCf=cumCf,prevCumPv=cumPv;
          cumCf+=cf;cumPv+=pv;
          if(cumCf<0)sawNegCf=true;
          if(cumPv<0)sawNegPv=true;
          if(payback==null&&sawNegCf&&prevCumCf<0&&cumCf>=0&&cf>0)payback=(t-1)+(-prevCumCf)/cf;
          if(discPayback==null&&sawNegPv&&prevCumPv<0&&cumPv>=0&&pv>0)discPayback=(t-1)+(-prevCumPv)/pv;
          return {year:t,cf:roundSig(cf,6),discountFactor:roundSig(df,5),pv:roundSig(pv,6),cumulativeCf:roundSig(cumCf,6),cumulativePv:roundSig(cumPv,6)};
        });
        if(payback==null&&!sawNegCf&&cfs[0]>0)payback=0;
        if(discPayback==null&&!sawNegPv&&cfs[0]>0)discPayback=0;

        const nz=cfs.filter(c=>Math.abs(c)>1e-12);
        let signChanges=0;
        for(let i=1;i<nz.length;i++)if(nz[i]*nz[i-1]<0)signChanges++;
        const nonConv=signChanges>1;
        const irrs=solveAllIRRs(cfs);
        const primaryIrr=irrs.length?(irrs.find(x=>x>-0.99&&x<10)??irrs[0]):null;
        const mirr=fvPos>0&&pvNegMirr>0?Math.pow(fvPos/pvNegMirr,1/n)-1:null;
        const pi=pvOutflows>1e-12?1+npv/pvOutflows:null;
        const eaa=Math.abs(r)<1e-12?npv/n:npv*(r/(1-Math.pow(1+r,-n)));

        return {
          name,lifeYears:n,_cfs:cfs,_npv:npv,_irr:primaryIrr,_mirr:mirr,_eaa:eaa,
          npv:roundSig(npv,6),
          ...(primaryIrr!=null?{irr:roundSig(primaryIrr,6),irrPct:roundSig(primaryIrr*100,4)}:{irr:null,irrPct:null}),
          ...(irrs.length>1?{allIrrsPct:irrs.map(x=>roundSig(x*100,4))}:{}),
          signChanges,
          nonConventionalCashflows:nonConv,
          ...(nonConv?{multipleIrrWarning:`现金流序列存在 ${signChanges} 次符号变换（非常规现金流），按笛卡尔符号法则 IRR 可能不唯一${irrs.length>1?`（检测到 ${irrs.length} 个实根：${irrs.map(x=>roundSig(x*100,4)+"%").join("、")}）`:""}，决策请以 NPV 与 MIRR 为准。`}:{}),
          ...(mirr!=null?{mirr:roundSig(mirr,6),mirrPct:roundSig(mirr*100,4)}:{mirr:null,mirrPct:null}),
          paybackYears:payback!=null?roundSig(payback,4):null,
          discountedPaybackYears:discPayback!=null?roundSig(discPayback,4):null,
          pi:pi!=null?roundSig(pi,5):null,
          eaa:roundSig(eaa,6),
          acceptByNpv:npv>0,
          schedule
        };
      };

      let primaryName=String(a.name||"方案A"),primaryCfs=a.cashflows??a.cfs;
      const extraProjects=[];
      if(!Array.isArray(primaryCfs)&&Array.isArray(a.projects)&&a.projects.length){
        primaryName=String(a.projects[0]?.name||"方案A");
        primaryCfs=a.projects[0]?.cashflows??a.projects[0]?.cfs;
        for(let i=1;i<a.projects.length;i++)extraProjects.push(a.projects[i]);
      }else{
        if(a.compareProject&&typeof a.compareProject==="object")extraProjects.push(a.compareProject);
        if(Array.isArray(a.compareProjects))for(const p of a.compareProjects)if(p&&typeof p==="object")extraProjects.push(p);
        if(Array.isArray(a.projects))for(const p of a.projects)if(p&&typeof p==="object")extraProjects.push(p);
      }
      if(!Array.isArray(primaryCfs)||primaryCfs.length<2)throw Error("finance.capitalBudgeting 需要 cashflows 数组（或 projects 数组）。");

      const stripInternal=({_cfs,_npv,_irr,_mirr,_eaa,...rest})=>rest;
      const pA=evalProject(primaryName,primaryCfs);
      const out={
        kind:"capitalBudgeting",
        discountRatePct:roundSig(r*100,4),
        financeRatePct:roundSig(rFin*100,4),
        reinvestRatePct:roundSig(rReinv*100,4),
        ...stripInternal(pA)
      };

      if(extraProjects.length){
        const evals=[pA,...extraProjects.map((p,i)=>evalProject(String(p.name||`方案${String.fromCharCode(66+i)}`),p.cashflows??p.cfs))];
        const unequalLives=new Set(evals.map(p=>p.lifeYears)).size>1;
        const npvWinner=evals.reduce((b,p)=>p._npv>b._npv?p:b,evals[0]).name;
        const eaaWinner=evals.reduce((b,p)=>p._eaa>b._eaa?p:b,evals[0]).name;
        const irrValid=evals.filter(p=>p._irr!=null);
        const irrWinner=irrValid.length?irrValid.reduce((b,p)=>p._irr>b._irr?p:b,irrValid[0]).name:null;
        const mirrValid=evals.filter(p=>p._mirr!=null);
        const mirrWinner=mirrValid.length?mirrValid.reduce((b,p)=>p._mirr>b._mirr?p:b,mirrValid[0]).name:null;

        const pB=evals[1];
        const maxLen=Math.max(pA._cfs.length,pB._cfs.length);
        const diffCfs=Array.from({length:maxLen},(_,t)=>(pA._cfs[t]||0)-(pB._cfs[t]||0));
        const crossRoots=solveAllIRRs(diffCfs);
        const primaryCross=crossRoots.length?(crossRoots.find(x=>x>=0&&x<5)??crossRoots[0]):null;

        out.comparison={
          unequalLives,
          npvWinner,irrWinner,mirrWinner,eaaWinner,
          incrementalCashflowsAminusB:diffCfs.map(v=>roundSig(v,6)),
          crossoverRate:primaryCross!=null?roundSig(primaryCross,6):null,
          crossoverRatePct:primaryCross!=null?roundSig(primaryCross*100,4):null,
          ...(crossRoots.length>1?{allCrossoverRatesPct:crossRoots.map(x=>roundSig(x*100,4))}:{}),
          recommendation:unequalLives
            ?`两项目寿命不等（${evals.map(p=>`${p.name}:${p.lifeYears}年`).join(" vs ")}）：若项目可无限重复重置，应按等额年金法 EAA 优选「${eaaWinner}」；若为一次性不可重复投资，按 NPV 优选「${npvWinner}」。`
            :(npvWinner!==irrWinner&&irrWinner
              ?`互斥项目 NPV（优选「${npvWinner}」）与 IRR（优选「${irrWinner}」）排序冲突（源于投资规模或现金流时点差异${primaryCross!=null?`，交叉折现率为 ${roundSig(primaryCross*100,4)}%`:""}），企业价值最大化准则下应以 NPV 优选「${npvWinner}」。`
              :`NPV 与 EAA 一致推荐「${npvWinner}」。`),
          projects:evals.map(stripInternal)
        };
      }
      return out;
    }
    if(kind==="realoptions"||kind==="real_options"||kind==="realoption"||kind==="binomial"||kind==="crr"){
      const rawType=String(a.optionType??a.type??"defer").toLowerCase().trim();
      let optType=rawType;
      if(["delay","wait","timing","call"].includes(rawType))optType="defer";
      else if(["abandonment","exit","put"].includes(rawType))optType="abandon";
      else if(["expansion","growth"].includes(rawType))optType="expand";
      else if(["contraction","shrink","scale_down"].includes(rawType))optType="contract";
      if(!["defer","abandon","expand","contract"].includes(optType)){
        throw Error("finance.realOptions.optionType 须为 defer / abandon / expand / contract。");
      }

      const v0=parseNum(a.projectPv??a.underlyingPv??a.spot??a.S??a.V0??a.pv);
      if(!finite(v0)||v0<=0)throw Error("finance.realOptions 需要 projectPv (V0) > 0。");
      const rawCapex=a.capex??a.investment??a.strike??a.K??a.initialInvestment;
      const capex=rawCapex!=null?parseNum(rawCapex):(optType==="defer"?NaN:0);
      if(optType==="defer"&&(!finite(capex)||capex<=0))throw Error("defer 期权需要有效初始投资 capex > 0。");
      if(!finite(capex)||capex<0)throw Error("capex 须为非负有效数值。");

      const rawVol=a.vol??a.sigma??a.volatility;
      const rawR=a.rate??a.r??a.rf??a.riskFreeRate;
      const rawQ=a.divYield??a.q??a.leakage??a.convenienceYield;
      const pRate=makeRateParser(rawVol,rawR,rawQ);
      const vol=pRate(rawVol);
      const rate=pRate(rawR);
      const divYield=rawQ!=null?pRate(rawQ):0;
      const years=parseNum(a.years??a.T??a.maturity??a.timeToMaturity);
      if(!finite(vol)||vol<=0||!finite(rate)||!finite(divYield)||!finite(years)||years<=0){
        throw Error("finance.realOptions 需要有效 vol > 0、rate、years > 0。");
      }
      const stepsRaw=parseNum(a.steps??a.n??50);
      const steps=Math.max(1,Math.min(400,Math.trunc(finite(stepsRaw)?stepsRaw:50)));
      const american=a.american!==false;

      let salvage=NaN,expandFactor=NaN,expandCost=NaN,contractFactor=NaN,contractSavings=NaN;
      if(optType==="abandon"){
        salvage=parseNum(a.salvageValue??a.liquidationValue??a.L??a.strike??a.K);
        if(!finite(salvage)||salvage<=0)throw Error("abandon 期权需要 salvageValue > 0。");
      }else if(optType==="expand"){
        expandFactor=parseNum(a.expandFactor??a.expansionFactor??a.multiplier);
        expandCost=parseNum(a.expandCost??a.expansionCost??a.additionalCapex);
        if(!finite(expandFactor)||expandFactor<=1||!finite(expandCost)||expandCost<0){
          throw Error("expand 期权需要 expandFactor > 1（如 1.5 表示扩产 50%）与 expandCost >= 0。");
        }
      }else if(optType==="contract"){
        const rawCF=a.contractFactor??a.contractionFactor??a.shrinkPct;
        contractFactor=rawCF!=null?parseFracRate(rawCF):NaN;
        contractSavings=parseNum(a.contractSavings??a.costSavings??a.savings);
        if(!finite(contractFactor)||contractFactor<=0||contractFactor>1||!finite(contractSavings)||contractSavings<0){
          throw Error("contract 期权需要 0 < contractFactor <= 1（如 0.5 表示缩减 50% 规模）与 contractSavings >= 0。");
        }
      }

      const dt=years/steps;
      const u=Math.exp(vol*Math.sqrt(dt));
      const d=1/u;
      const growth=Math.exp((rate-divYield)*dt);
      const p=(growth-d)/(u-d);
      const disc=Math.exp(-rate*dt);
      if(!(p>0&&p<1)){
        throw Error(`CRR 风险中性概率 p=${roundSig(p,4)} 超出 (0,1) 无套利区间，请增大 steps（当前 ${steps}）或检查 rate/divYield/vol 参数。`);
      }

      // Pure option payoff decomposition (exact for both q=0 and q>0 without losing interim cashflow yield!)
      const optIntrinsic=V=>{
        if(optType==="defer")return Math.max(0,V-capex);
        if(optType==="abandon")return Math.max(0,salvage-V);
        if(optType==="expand")return Math.max(0,(expandFactor-1)*V-expandCost);
        return Math.max(0,contractSavings-contractFactor*V);
      };

      const vals=new Array(steps+1);
      for(let j=0;j<=steps;j++){
        const V=v0*Math.pow(u,j)*Math.pow(d,steps-j);
        vals[j]=optIntrinsic(V);
      }
      let v1Up=vals[1],v1Dn=vals[0];
      for(let i=steps-1;i>=0;i--){
        for(let j=0;j<=i;j++){
          const cont=disc*(p*vals[j+1]+(1-p)*vals[j]);
          if(american){
            const V=v0*Math.pow(u,j)*Math.pow(d,i-j);
            vals[j]=Math.max(cont,optIntrinsic(V));
          }else{
            vals[j]=cont;
          }
        }
        if(i===1){v1Up=vals[1];v1Dn=vals[0];}
      }

      const rootVal=vals[0];
      const delta=steps>=1?(v1Up-v1Dn)/(v0*(u-d)):null;
      const staticNpv=v0-capex;
      let expandedNpv,expandedProjectValue,realOptionValue,decision;
      if(optType==="defer"){
        expandedNpv=rootVal;
        expandedProjectValue=rootVal+capex;
        const imm=Math.max(0,staticNpv);
        realOptionValue=Math.max(0,expandedNpv-imm);
        decision=expandedNpv>imm+1e-6?"延迟等待更优（保留期权价值）":(staticNpv>0?"立即投资":"放弃项目");
      }else{
        realOptionValue=Math.max(0,rootVal);
        expandedProjectValue=v0+realOptionValue;
        expandedNpv=staticNpv+realOptionValue;
        decision=expandedNpv>0
          ?(staticNpv<=0?"静态NPV<=0但计入实物期权后转正，建议投资并保留管理柔性":"建议投资（管理柔性期权进一步增厚项目价值）")
          :"计入实物期权后扩展NPV仍<=0，建议放弃项目";
      }

      return {
        kind:"realOptions",
        optionType:optType,
        american,
        projectPv:roundSig(v0,6),
        capex:roundSig(capex,6),
        volPct:roundSig(vol*100,4),
        ratePct:roundSig(rate*100,4),
        divYieldPct:roundSig(divYield*100,4),
        years,
        ...(optType==="abandon"?{salvageValue:roundSig(salvage,6)}:{}),
        ...(optType==="expand"?{expandFactor,expandCost:roundSig(expandCost,6)}:{}),
        ...(optType==="contract"?{contractFactor,contractSavings:roundSig(contractSavings,6)}:{}),
        lattice:{
          steps,dt:roundSig(dt,6),u:roundSig(u,6),d:roundSig(d,6),
          riskNeutralProbP:roundSig(p,6),discountFactorPerStep:roundSig(disc,6)
        },
        staticNpv:roundSig(staticNpv,6),
        expandedNpv:roundSig(expandedNpv,6),
        expandedProjectValue:roundSig(expandedProjectValue,6),
        realOptionValue:roundSig(realOptionValue,6),
        ...(optType==="defer"?{flexibilityPremiumOverStaticNpv:roundSig(expandedNpv-staticNpv,6)}:{}),
        ...(delta!=null?{optionDelta:roundSig(delta,5)}:{}),
        decision
      };
    }
    if(kind==="montecarlo"||kind==="monte_carlo"||kind==="mc"||kind==="simulation"){
      const rawPaths=parseNum(a.paths??a.simulations??a.nPaths??5000);
      const paths=Math.max(100,Math.min(20000,Math.trunc(finite(rawPaths)?rawPaths:5000)));
      const seedRaw=a.seed!=null?parseNum(a.seed):42;
      const seed=finite(seedRaw)?Math.trunc(seedRaw):42;
      let s32=seed>>>0;
      const nextU=()=>{
        s32=(s32+0x6D2B79F5)>>>0;
        let t=Math.imul(s32^(s32>>>15),1|s32);
        t=(t+Math.imul(t^(t>>>7),61|t))^t;
        return ((t^(t>>>14))>>>0)/4294967296;
      };
      let spareZ=null;
      const nextNormal=()=>{
        if(spareZ!=null){const z=spareZ;spareZ=null;return z;}
        let u1=0,u2=0;
        while(u1<=1e-12)u1=nextU();
        u2=nextU();
        const rad=Math.sqrt(-2*Math.log(u1)),th=2*Math.PI*u2;
        spareZ=rad*Math.sin(th);
        return rad*Math.cos(th);
      };
      const cholesky=M=>{
        const n=M.length;
        const L=Array.from({length:n},()=>Array(n).fill(0));
        for(let i=0;i<n;i++){
          for(let j=0;j<=i;j++){
            let sum=0;
            for(let k=0;k<j;k++)sum+=L[i][k]*L[j][k];
            if(i===j){
              const diag=M[i][i]-sum;
              if(diag<-1e-6)throw Error("finance.monteCarlo 的 corrMatrix 非正半定矩阵，无法执行 Cholesky 分解。");
              L[i][j]=Math.sqrt(Math.max(0,diag));
            }else{
              L[i][j]=L[j][j]>1e-12?(M[i][j]-sum)/L[j][j]:0;
            }
          }
        }
        return L;
      };
      const summarizeDist=arr=>{
        const n=arr.length;
        const sorted=arr.slice().sort((x,y)=>x-y);
        const mean=arr.reduce((s,v)=>s+v,0)/n;
        const variance=n>1?arr.reduce((s,v)=>s+(v-mean)*(v-mean),0)/(n-1):0;
        const std=Math.sqrt(Math.max(0,variance));
        const lo=sorted[0],hi=sorted[n-1];
        const nBins=10;
        const hist=[];
        if(hi-lo<1e-12){
          hist.push({binFrom:roundSig(lo,5),binTo:roundSig(hi,5),count:n,pct:100});
        }else{
          const w=(hi-lo)/nBins;
          const counts=Array(nBins).fill(0);
          for(const v of sorted){
            const bi=Math.min(nBins-1,Math.max(0,Math.floor((v-lo)/w)));
            counts[bi]++;
          }
          for(let b=0;b<nBins;b++){
            hist.push({binFrom:roundSig(lo+b*w,5),binTo:roundSig(lo+(b+1)*w,5),count:counts[b],pct:roundSig((counts[b]/n)*100,4)});
          }
        }
        return {
          mean,std,mcSe:std/Math.sqrt(n),sorted,
          min:sorted[0],p5:quantile(sorted,0.05),p10:quantile(sorted,0.10),p25:quantile(sorted,0.25),
          median:quantile(sorted,0.50),p75:quantile(sorted,0.75),p90:quantile(sorted,0.90),p95:quantile(sorted,0.95),max:sorted[n-1],
          histogram:hist
        };
      };

      const rawMode=String(a.mode||"").toLowerCase().trim();
      const rawPayoff=String(a.payoff||"").toLowerCase().trim();
      let mode=rawMode;
      if(!mode){
        if(rawPayoff==="snowball"||a.knockOutPct!=null||a.knockInPct!=null)mode="snowball";
        else if(rawPayoff||a.spot!=null||a.strike!=null)mode="option";
        else if(a.baseRevenue!=null||a.revenue0!=null||a.growthMean!=null)mode="dcf";
        else mode="portfolio";
      }
      if(mode==="gbm")mode="portfolio";
      if(mode==="option"&&rawPayoff==="snowball")mode="snowball";

      if(mode==="portfolio"){
        const initVal=parseNum(a.initialValue??a.notional??a.initialCapital??a.capital??100);
        if(!finite(initVal)||initVal<=0)throw Error("finance.monteCarlo(portfolio) 需要 initialValue/notional > 0。");
        const years=parseNum(a.years??a.T??a.horizon??1);
        if(!finite(years)||years<=0)throw Error("finance.monteCarlo(portfolio) 需要 years > 0。");
        const rawMu=Array.isArray(a.expectedReturns)?a.expectedReturns:(Array.isArray(a.means)?a.means:(a.expectedReturn!=null||a.mu!=null?[a.expectedReturn??a.mu]:[]));
        const rawVol=Array.isArray(a.volatilities)?a.volatilities:(Array.isArray(a.vols)?a.vols:(a.vol!=null||a.volatility!=null?[a.vol??a.volatility]:[]));
        if(!rawMu.length||rawMu.length!==rawVol.length)throw Error("finance.monteCarlo(portfolio) 需要等长 expectedReturns 与 volatilities 数组（或单资产 expectedReturn + vol）。");
        const pRate=makeRateParser(rawMu,rawVol,a.rf,a.targetReturn);
        const mus=rawMu.map(pRate),vols=rawVol.map(pRate);
        if(mus.some(v=>!finite(v))||vols.some(v=>!finite(v)||v<0))throw Error("expectedReturns 与 volatilities 包含无效数值。");
        const k=mus.length;
        let weights;
        if(Array.isArray(a.weights)&&a.weights.length===k){
          const ws=a.weights.map(parseNum);
          const sW=ws.reduce((x,y)=>x+y,0);
          if(ws.some(v=>!finite(v))||Math.abs(sW)<1e-12)throw Error("weights 无效。");
          weights=ws.map(w=>w/sW);
        }else{
          weights=Array(k).fill(1/k);
        }
        let corr=Array.from({length:k},(_,i)=>Array.from({length:k},(__,j)=>i===j?1:0));
        if(Array.isArray(a.corrMatrix)&&a.corrMatrix.length===k){
          corr=a.corrMatrix.map(r=>r.map(parseNum));
        }
        const L=cholesky(corr);
        const stepsRaw=parseNum(a.steps??Math.max(1,Math.round(years*12)));
        const steps=Math.max(1,Math.min(1000,Math.trunc(finite(stepsRaw)?stepsRaw:12)));
        const dt=years/steps,sqrtDt=Math.sqrt(dt);
        const drifts=mus.map((m,j)=>(m-0.5*vols[j]*vols[j])*dt);
        const volStep=vols.map(v=>v*sqrtDt);
        const rebalance=a.rebalance===true||String(a.rebalance||"").toLowerCase()==="periodic";
        const targetVal=a.targetValue!=null&&finite(parseNum(a.targetValue))
          ? parseNum(a.targetValue)
          : (a.targetReturn!=null&&finite(pRate(a.targetReturn))?initVal*(1+pRate(a.targetReturn)):initVal);

        const terminals=new Array(paths);
        const rets=new Array(paths);
        const eps=new Array(k);
        let lossCnt=0,beatCnt=0;
        const half=Math.floor(paths/2);
        const runPair=pIdx=>{
          const pairLen=pIdx<half?2:1;
          // Pre-draw shocks for antithetic pair when steps*k is moderate
          const sPos=weights.map(w=>initVal*w);
          const sNeg=pairLen===2?weights.map(w=>initVal*w):null;
          for(let st=0;st<steps;st++){
            for(let j=0;j<k;j++)eps[j]=nextNormal();
            for(let i=0;i<k;i++){
              let z=0;
              for(let j=0;j<=i;j++)z+=L[i][j]*eps[j];
              sPos[i]*=Math.exp(drifts[i]+volStep[i]*z);
              if(sNeg)sNeg[i]*=Math.exp(drifts[i]-volStep[i]*z);
            }
            if(rebalance&&st<steps-1){
              const totP=sPos.reduce((x,y)=>x+y,0);
              for(let i=0;i<k;i++)sPos[i]=totP*weights[i];
              if(sNeg){
                const totN=sNeg.reduce((x,y)=>x+y,0);
                for(let i=0;i<k;i++)sNeg[i]=totN*weights[i];
              }
            }
          }
          const v1=sPos.reduce((x,y)=>x+y,0);
          terminals[pIdx*2]=v1;
          rets[pIdx*2]=(v1-initVal)/initVal;
          if(v1<initVal)lossCnt++;
          if(v1>=targetVal)beatCnt++;
          if(sNeg){
            const v2=sNeg.reduce((x,y)=>x+y,0);
            terminals[pIdx*2+1]=v2;
            rets[pIdx*2+1]=(v2-initVal)/initVal;
            if(v2<initVal)lossCnt++;
            if(v2>=targetVal)beatCnt++;
          }
        };
        for(let pIdx=0;pIdx<Math.ceil(paths/2);pIdx++)runPair(pIdx);

        const dist=summarizeDist(terminals);
        const retDist=summarizeDist(rets);
        const cut95=Math.max(1,Math.floor(paths*0.05));
        const cut99=Math.max(1,Math.floor(paths*0.01));
        const var95=Math.max(0,initVal-dist.p5);
        const var99=Math.max(0,initVal-quantile(dist.sorted,0.01));
        const cvar95=Math.max(0,initVal-dist.sorted.slice(0,cut95).reduce((x,y)=>x+y,0)/cut95);
        const cvar99=Math.max(0,initVal-dist.sorted.slice(0,cut99).reduce((x,y)=>x+y,0)/cut99);
        return {
          kind:"monteCarlo",mode:"portfolio",seed,paths,years,steps,initialValue:roundSig(initVal,6),targetValue:roundSig(targetVal,6),
          assetsCount:k,weightsPct:weights.map(w=>roundSig(w*100,4)),
          mean:roundSig(dist.mean,6),median:roundSig(dist.median,6),std:roundSig(dist.std,6),mcStandardError:roundSig(dist.mcSe,5),
          p5:roundSig(dist.p5,6),p25:roundSig(dist.p25,6),p75:roundSig(dist.p75,6),p95:roundSig(dist.p95,6),
          expectedReturnPct:roundSig(retDist.mean*100,4),medianReturnPct:roundSig(retDist.median*100,4),
          var95:roundSig(var95,6),var99:roundSig(var99,6),cvar95:roundSig(cvar95,6),cvar99:roundSig(cvar99,6),
          var95Pct:roundSig((var95/initVal)*100,4),var99Pct:roundSig((var99/initVal)*100,4),
          cvar95Pct:roundSig((cvar95/initVal)*100,4),cvar99Pct:roundSig((cvar99/initVal)*100,4),
          probLoss:roundSig(lossCnt/paths,5),probLossPct:roundSig((lossCnt/paths)*100,4),
          probBeatTarget:roundSig(beatCnt/paths,5),probBeatTargetPct:roundSig((beatCnt/paths)*100,4),
          histogram:dist.histogram
        };
      }

      if(mode==="dcf"){
        const rev0=parseNum(a.baseRevenue??a.revenue0??a.revenue);
        if(!finite(rev0)||rev0<=0)throw Error("finance.monteCarlo(dcf) 需要 baseRevenue > 0。");
        const years=Math.max(1,Math.min(15,Math.trunc(parseNum(a.years??5)||5)));
        const pRate=makeRateParser(
          a.growthMean??a.revenueGrowthMean??a.growth,a.growthStd??a.revenueGrowthStd,
          a.ebitMarginMean??a.ebitMargin,a.ebitMarginStd,
          a.taxRate,a.daPct??a.daPctOfRev,a.capexPct??a.capexPctOfRev,a.nwcPct??a.nwcPctOfRev??a.deltaNwcPct,
          a.waccMean??a.wacc??a.rate,a.waccStd,
          a.terminalGrowthMean??a.terminalGrowth??a.gMean,a.terminalGrowthStd??a.gStd
        );
        const rOr=(v,def)=>{const x=v!=null&&v!==""?pRate(v):NaN;return finite(x)?x:def;};
        const gMean=rOr(a.growthMean??a.revenueGrowthMean??a.growth,0.08);
        const gStd=Math.max(0,rOr(a.growthStd??a.revenueGrowthStd,0.03));
        const mMean=rOr(a.ebitMarginMean??a.ebitMargin,0.20);
        const mStd=Math.max(0,rOr(a.ebitMarginStd,0.03));
        const tax=Math.min(0.99,Math.max(0,rOr(a.taxRate,0.25)));
        const daPct=Math.max(0,rOr(a.daPct??a.daPctOfRev,0.05));
        const capexPct=Math.max(0,rOr(a.capexPct??a.capexPctOfRev,0.06));
        const nwcPct=rOr(a.nwcPct??a.nwcPctOfRev??a.deltaNwcPct,0.02);
        const waccMean=rOr(a.waccMean??a.wacc??a.rate,0.09);
        const waccStd=Math.max(0,rOr(a.waccStd,0.01));
        const tgMean=rOr(a.terminalGrowthMean??a.terminalGrowth??a.gMean,0.025);
        const tgStd=Math.max(0,rOr(a.terminalGrowthStd??a.gStd,0.005));
        if(waccMean<=tgMean)throw Error("finance.monteCarlo(dcf) 要求 waccMean > terminalGrowthMean。");
        const netDebt=a.netDebt!=null&&finite(parseNum(a.netDebt))?parseNum(a.netDebt):((parseNum(a.debt)||0)-(parseNum(a.cash)||0));
        const shares=a.shares!=null&&parseNum(a.shares)>0?parseNum(a.shares):null;
        const curPx=a.currentPrice!=null&&parseNum(a.currentPrice)>0?parseNum(a.currentPrice):(a.marketPrice!=null&&parseNum(a.marketPrice)>0?parseNum(a.marketPrice):null);

        const evs=new Array(paths),eqs=new Array(paths),ppsArr=shares?new Array(paths):null;
        let upsideCnt=0;
        for(let p=0;p<paths;p++){
          const wacc=Math.max(0.02,waccMean+waccStd*nextNormal());
          const gTerm=Math.min(wacc-0.005,Math.max(-0.02,tgMean+tgStd*nextNormal()));
          let prevRev=rev0,pvExp=0,lastUfcf=0;
          for(let t=1;t<=years;t++){
            const gT=Math.max(-0.5,gMean+gStd*nextNormal());
            const mT=mMean+mStd*nextNormal();
            const rev=prevRev*(1+gT);
            const ufcf=rev*mT*(1-tax)+rev*daPct-rev*capexPct-(rev-prevRev)*nwcPct;
            pvExp+=ufcf/Math.pow(1+wacc,t);
            prevRev=rev;lastUfcf=ufcf;
          }
          const tv=(lastUfcf*(1+gTerm))/(wacc-gTerm);
          const ev=pvExp+tv/Math.pow(1+wacc,years);
          const eq=ev-netDebt;
          evs[p]=ev;eqs[p]=eq;
          if(ppsArr){
            const pps=eq/shares;
            ppsArr[p]=pps;
            if(curPx!=null&&pps>curPx)upsideCnt++;
          }
        }
        const evD=summarizeDist(evs),eqD=summarizeDist(eqs),ppsD=ppsArr?summarizeDist(ppsArr):null;
        const primary=ppsD||evD;
        const pack=d=>({
          mean:roundSig(d.mean,6),median:roundSig(d.median,6),std:roundSig(d.std,6),mcStandardError:roundSig(d.mcSe,5),
          p5:roundSig(d.p5,6),p10:roundSig(d.p10,6),p25:roundSig(d.p25,6),p75:roundSig(d.p75,6),p90:roundSig(d.p90,6),p95:roundSig(d.p95,6),
          histogram:d.histogram
        });
        return {
          kind:"monteCarlo",mode:"dcf",seed,paths,years,baseRevenue:roundSig(rev0,6),netDebt:roundSig(netDebt,6),
          ...(shares?{shares}:{}),...(curPx!=null?{currentPrice:roundSig(curPx,5)}:{}),
          mean:roundSig(primary.mean,6),median:roundSig(primary.median,6),std:roundSig(primary.std,6),
          p10:roundSig(primary.p10,6),p25:roundSig(primary.p25,6),p75:roundSig(primary.p75,6),p90:roundSig(primary.p90,6),
          enterpriseValue:pack(evD),
          equityValue:pack(eqD),
          ...(ppsD?{pricePerShare:pack(ppsD)}:{}),
          ...(ppsD&&curPx!=null?{probUpside:roundSig(upsideCnt/paths,5),probUpsidePct:roundSig((upsideCnt/paths)*100,4)}:{})
        };
      }

      if(mode==="option"||mode==="snowball"){
        const S0=parseNum(a.spot??a.S??100);
        const K=parseNum(a.strike??a.K??S0);
        const T=parseNum(a.years??a.T??1);
        const pRate=makeRateParser(a.rate??a.r??a.rf,a.divYield??a.q,a.vol??a.sigma??a.volatility,a.couponRate??a.coupon,a.drift??a.mu);
        const r=pRate(a.rate??a.r??a.rf??0.03);
        const q=a.divYield!=null||a.q!=null?pRate(a.divYield??a.q):0;
        const vol=pRate(a.vol??a.sigma??a.volatility);
        if(!finite(S0)||S0<=0||!finite(T)||T<=0||!finite(r)||!finite(q)||!finite(vol)||vol<=0){
          throw Error("finance.monteCarlo(option/snowball) 需要有效 spot > 0、years > 0、rate 与 vol > 0。");
        }
        let payoff=rawPayoff||(mode==="snowball"?"snowball":"european_call");
        if(payoff==="call")payoff="european_call";
        else if(payoff==="put")payoff="european_put";
        if(!["european_call","european_put","asian_call","asian_put","down_and_out_call","snowball"].includes(payoff)){
          throw Error("finance.monteCarlo.payoff 须为 european_call / european_put / asian_call / asian_put / down_and_out_call / snowball。");
        }

        if(payoff==="snowball"){
          const notional=parseNum(a.notional??100);
          if(!finite(notional)||notional<=0)throw Error("snowball 需要 notional > 0。");
          const normLvl=(v,def)=>{
            if(v==null||v==="")return def;
            const n=parsePctPoints(v);
            return finite(n)?(n>2.5?n/100:n):def;
          };
          const koPct=normLvl(a.knockOutPct??a.koPct,1.03);
          const kiPct=normLvl(a.knockInPct??a.kiPct,0.80);
          const coupon=a.couponRate!=null||a.coupon!=null?pRate(a.couponRate??a.coupon):0.12;
          const lockInM=Math.max(0,Math.trunc(parseNum(a.lockInMonths??0)||0));
          const obsFreq=Math.max(1,Math.trunc(parseNum(a.obsFreqPerYear??12)||12));
          const defSteps=Math.max(obsFreq*Math.ceil(T),Math.min(504,Math.round(T*252)));
          const steps=Math.max(1,Math.min(1000,Math.trunc(parseNum(a.steps??defSteps)||defSteps)));
          const dt=T/steps,sqrtDt=Math.sqrt(dt);
          const driftPerStep=(r-q-0.5*vol*vol)*dt,volStep=vol*sqrtDt;
          const koBar=S0*koPct,kiBar=S0*kiPct;
          // Build exact monthly knock-out observation step indices
          const totalObs=Math.max(1,Math.round(T*obsFreq));
          const koStepToTime=new Map();
          for(let m=1;m<=totalObs;m++){
            const mMonths=m*(12/obsFreq);
            if(mMonths<=lockInM+1e-9)continue;
            const stIdx=Math.min(steps,Math.max(1,Math.round((m/totalObs)*steps)));
            koStepToTime.set(stIdx,m/obsFreq);
          }

          const pvPayouts=new Array(paths),rawRets=new Array(paths);
          let cntKo=0,cntFull=0,cntKiNoOut=0,cntKiNoLoss=0,cntLoss=0;
          const evalPath=zs=>{
            let s=S0,ki=false,koTime=null;
            for(let st=1;st<=steps;st++){
              s*=Math.exp(driftPerStep+volStep*zs[st-1]);
              if(s<=kiBar)ki=true;
              const tObs=koStepToTime.get(st);
              if(tObs!=null&&s>=koBar){koTime=tObs;break;}
            }
            if(koTime!=null){
              cntKo++;
              const ret=coupon*koTime;
              return {pv:notional*(1+ret)*Math.exp(-r*koTime),ret};
            }
            if(!ki){
              cntFull++;
              const ret=coupon*T;
              return {pv:notional*(1+ret)*Math.exp(-r*T),ret};
            }
            cntKiNoOut++;
            if(s>=S0){
              cntKiNoLoss++;
              return {pv:notional*Math.exp(-r*T),ret:0};
            }
            cntLoss++;
            const ret=s/S0-1;
            return {pv:notional*(1+ret)*Math.exp(-r*T),ret};
          };

          const half=Math.floor(paths/2);
          const zBuf=new Float64Array(steps),zNeg=new Float64Array(steps);
          for(let p=0;p<half;p++){
            for(let st=0;st<steps;st++){const z=nextNormal();zBuf[st]=z;zNeg[st]=-z;}
            const r1=evalPath(zBuf),r2=evalPath(zNeg);
            pvPayouts[p*2]=r1.pv;rawRets[p*2]=r1.ret;
            pvPayouts[p*2+1]=r2.pv;rawRets[p*2+1]=r2.ret;
          }
          if(paths%2===1){
            for(let st=0;st<steps;st++)zBuf[st]=nextNormal();
            const r1=evalPath(zBuf);
            pvPayouts[paths-1]=r1.pv;rawRets[paths-1]=r1.ret;
          }

          const pvDist=summarizeDist(pvPayouts);
          const retDist=summarizeDist(rawRets);
          const cut95=Math.max(1,Math.floor(paths*0.05));
          const var95Ret=Math.max(0,-retDist.p5);
          const cvar95Ret=Math.max(0,-retDist.sorted.slice(0,cut95).reduce((x,y)=>x+y,0)/cut95);
          const pKo=cntKo/paths,pFull=cntFull/paths,pKiNoOut=cntKiNoOut/paths,pLoss=cntLoss/paths;
          return {
            kind:"monteCarlo",mode:"snowball",payoff:"snowball",seed,paths,years:T,steps,
            notional:roundSig(notional,6),spot:S0,knockOutPct:roundSig(koPct*100,4),knockInPct:roundSig(kiPct*100,4),
            couponRatePct:roundSig(coupon*100,4),ratePct:roundSig(r*100,4),volPct:roundSig(vol*100,4),
            fairPrice:roundSig(pvDist.mean,6),fairPricePctOfNotional:roundSig((pvDist.mean/notional)*100,5),
            mcStandardError:roundSig(pvDist.mcSe,5),
            mean:roundSig(pvDist.mean,6),median:roundSig(pvDist.median,6),std:roundSig(pvDist.std,6),
            probKnockOut:roundSig(pKo,5),probKnockOutPct:roundSig(pKo*100,4),
            probFullCoupon:roundSig(pFull,5),probFullCouponPct:roundSig(pFull*100,4),
            probKnockInNoOut:roundSig(pKiNoOut,5),probKnockInNoOutPct:roundSig(pKiNoOut*100,4),
            probKnockInNoLossPct:roundSig((cntKiNoLoss/paths)*100,4),
            probLoss:roundSig(pLoss,5),probLossPct:roundSig(pLoss*100,4),
            probabilitySumPct:roundSig((pKo+pFull+pKiNoOut)*100,4),
            expectedReturnPct:roundSig(retDist.mean*100,4),medianReturnPct:roundSig(retDist.median*100,4),
            var95Pct:roundSig(var95Ret*100,4),cvar95Pct:roundSig(cvar95Ret*100,4),
            var95:roundSig(var95Ret*notional,6),cvar95:roundSig(cvar95Ret*notional,6),
            histogram:retDist.histogram
          };
        }

        // European / Asian / Down-and-Out Call options
        const barrier=payoff==="down_and_out_call"?parseNum(a.barrier??a.H):NaN;
        if(payoff==="down_and_out_call"&&(!finite(barrier)||barrier<=0||barrier>=S0)){
          throw Error("down_and_out_call 需要有效 barrier，且 0 < barrier < spot。");
        }
        const isPathDep=payoff!=="european_call"&&payoff!=="european_put";
        const defSteps=isPathDep?Math.max(12,Math.min(252,Math.round(T*52))):1;
        const steps=Math.max(1,Math.min(1000,Math.trunc(parseNum(a.steps??defSteps)||defSteps)));
        const dt=T/steps,sqrtDt=Math.sqrt(dt);
        const drift=(r-q-0.5*vol*vol)*dt,volStep=vol*sqrtDt,disc=Math.exp(-r*T);
        const discPayoffs=new Array(paths);
        const zBuf=new Float64Array(steps);
        const evalOpt=sign=>{
          let s=S0,sumS=0,knockedOut=false;
          for(let st=0;st<steps;st++){
            s*=Math.exp(drift+volStep*(sign*zBuf[st]));
            sumS+=s;
            if(payoff==="down_and_out_call"&&s<=barrier)knockedOut=true;
          }
          if(payoff==="european_call")return disc*Math.max(0,s-K);
          if(payoff==="european_put")return disc*Math.max(0,K-s);
          if(payoff==="asian_call")return disc*Math.max(0,(sumS/steps)-K);
          if(payoff==="asian_put")return disc*Math.max(0,K-(sumS/steps));
          return knockedOut?0:disc*Math.max(0,s-K);
        };
        const half=Math.floor(paths/2);
        for(let p=0;p<half;p++){
          for(let st=0;st<steps;st++)zBuf[st]=nextNormal();
          discPayoffs[p*2]=evalOpt(1);
          discPayoffs[p*2+1]=evalOpt(-1);
        }
        if(paths%2===1){
          for(let st=0;st<steps;st++)zBuf[st]=nextNormal();
          discPayoffs[paths-1]=evalOpt(1);
        }
        const dist=summarizeDist(discPayoffs);
        const ciLo=Math.max(0,dist.mean-1.96*dist.mcSe),ciHi=dist.mean+1.96*dist.mcSe;
        return {
          kind:"monteCarlo",mode:"option",payoff,seed,paths,years:T,steps,
          spot:S0,strike:K,...(finite(barrier)?{barrier}:{}),
          ratePct:roundSig(r*100,4),divYieldPct:roundSig(q*100,4),volPct:roundSig(vol*100,4),
          fairPrice:roundSig(dist.mean,6),mean:roundSig(dist.mean,6),median:roundSig(dist.median,6),
          std:roundSig(dist.std,6),mcStandardError:roundSig(dist.mcSe,5),
          ci95:[roundSig(ciLo,6),roundSig(ciHi,6)],
          p5:roundSig(dist.p5,6),p25:roundSig(dist.p25,6),p75:roundSig(dist.p75,6),p95:roundSig(dist.p95,6),
          histogram:dist.histogram
        };
      }
      throw Error("finance.monteCarlo.mode 须为 gbm / portfolio / dcf / option / snowball。");
    }
    if(kind==="footballfield"||kind==="football_field"||kind==="valuation_summary"||kind==="valuationsummary"){
      const rawList=Array.isArray(a.methods)?a.methods:(Array.isArray(a.ranges)?a.ranges:(Array.isArray(a.items)?a.items:(Array.isArray(a.valuations)?a.valuations:[])));
      if(!rawList.length)throw Error("finance.footballField 需要非空 methods（或 ranges）数组，每项含 {name, low, high, mid?, type?}。");
      const rawBasis=String(a.basis||"").toLowerCase().trim();
      const basis=rawBasis==="ev"||rawBasis==="enterprise"?"ev":(rawBasis==="equity"?"equity":(rawBasis==="pershare"||rawBasis==="per_share"||rawBasis==="price"?"perShare":""));
      const shares=a.shares!=null||a.dilutedShares!=null?parseNum(a.shares??a.dilutedShares):NaN;
      const hasShares=finite(shares)&&shares>0;
      const netDebt=a.netDebt!=null?parseNum(a.netDebt):((a.debt!=null||a.cash!=null)?(parseNum(a.debt)||0)-(parseNum(a.cash)||0):NaN);
      const hasNetDebt=finite(netDebt);
      const convertToPerShare=Boolean(a.convertToPerShare)||String(a.outputBasis||"").toLowerCase()==="pershare";
      const currentPrice=parseNum(a.currentPrice??a.spotPrice??a.sharePrice??a.referencePrice??a.currentValue);
      const hasCurPx=finite(currentPrice)&&currentPrice>0;
      const unit=String(a.unit||"").trim();
      const warnings=[];
      const toPerShareVal=v=>{
        if(!hasShares)return null;
        if(basis==="ev")return (v-(hasNetDebt?netDebt:0))/shares;
        if(basis==="equity")return v/shares;
        return null;
      };
      const parsed=rawList.map((m,idx)=>{
        if(!m||typeof m!=="object")throw Error(`methods[${idx}] 须为对象。`);
        const name=String(m.name??m.label??m.method??`估值方法${idx+1}`).trim()||`估值方法${idx+1}`;
        let lo=parseNum(m.low??m.min??m.lo);
        let hi=parseNum(m.high??m.max??m.hi);
        if(!finite(lo)||!finite(hi))throw Error(`methods[${idx}]（「${name}」）缺少有效的数值 low / high。`);
        let swapped=false;
        if(lo>hi){
          warnings.push(`方法「${name}」输入区间下限(${lo})高于上限(${hi})，已自动对调为 [${hi}, ${lo}]。`);
          [lo,hi]=[hi,lo];
          swapped=true;
        }
        const rawMid=m.mid??m.midpoint??m.base??m.central;
        let mid=rawMid!=null?parseNum(rawMid):(lo+hi)/2;
        if(!finite(mid))mid=(lo+hi)/2;
        if(mid<lo-1e-9||mid>hi+1e-9){
          warnings.push(`方法「${name}」自定义中值(${mid})超出区间 [${lo}, ${hi}]，请复核输入假设。`);
        }
        const mBasis=String(m.basis||basis||"").toLowerCase().trim();
        const convVal=v=>{
          if(!convertToPerShare||!hasShares)return v;
          if(mBasis==="ev"||mBasis==="enterprise")return (v-(hasNetDebt?netDebt:0))/shares;
          if(mBasis==="equity")return v/shares;
          return v;
        };
        lo=convVal(lo);hi=convVal(hi);mid=convVal(mid);
        const type=String(m.type||"").toLowerCase().trim()||undefined;
        return {name,type,low:lo,mid,high:hi,swapped,note:m.note?String(m.note):undefined};
      });
      const effectiveBasis=convertToPerShare&&hasShares&&(basis==="ev"||basis==="equity")?"perShare":(basis||"unspecified");
      // Decide reference price basis for upside/downside comparison
      const rawMinLow=Math.min(...parsed.map(m=>m.low));
      const useImpliedPerShareForCurPx=hasCurPx&&hasShares&&!convertToPerShare&&(basis==="ev"||basis==="equity")&&currentPrice<rawMinLow*0.2;
      const methodsOut=parsed.map(m=>{
        const spread=m.high-m.low;
        const spreadPct=Math.abs(m.mid)>1e-12?(spread/Math.abs(m.mid))*100:null;
        const impPsLo=!convertToPerShare?toPerShareVal(m.low):null;
        const impPsMid=!convertToPerShare?toPerShareVal(m.mid):null;
        const impPsHi=!convertToPerShare?toPerShareVal(m.high):null;
        const cmpLo=useImpliedPerShareForCurPx&&impPsLo!=null?impPsLo:m.low;
        const cmpMid=useImpliedPerShareForCurPx&&impPsMid!=null?impPsMid:m.mid;
        const cmpHi=useImpliedPerShareForCurPx&&impPsHi!=null?impPsHi:m.high;
        const upsideObj=hasCurPx?{
          upsideLowPct:roundSig(((cmpLo/currentPrice)-1)*100,4),
          upsideMidPct:roundSig(((cmpMid/currentPrice)-1)*100,4),
          upsideHighPct:roundSig(((cmpHi/currentPrice)-1)*100,4),
          containsCurrentPrice:currentPrice>=cmpLo-1e-12&&currentPrice<=cmpHi+1e-12
        }:{};
        const bridgeObj={};
        if(impPsLo!=null){
          bridgeObj.impliedPerShare={low:roundSig(impPsLo,5),mid:roundSig(impPsMid,5),high:roundSig(impPsHi,5)};
          if(basis==="ev"&&hasNetDebt){
            bridgeObj.impliedEquity={low:roundSig(m.low-netDebt,6),mid:roundSig(m.mid-netDebt,6),high:roundSig(m.high-netDebt,6)};
          }
        }else if(effectiveBasis==="perShare"&&hasShares){
          bridgeObj.impliedEquity={low:roundSig(m.low*shares,6),mid:roundSig(m.mid*shares,6),high:roundSig(m.high*shares,6)};
          if(hasNetDebt){
            bridgeObj.impliedEnterpriseValue={low:roundSig(m.low*shares+netDebt,6),mid:roundSig(m.mid*shares+netDebt,6),high:roundSig(m.high*shares+netDebt,6)};
          }
        }
        return {
          name:m.name,
          ...(m.type?{type:m.type}:{}),
          low:roundSig(m.low,5),
          mid:roundSig(m.mid,5),
          high:roundSig(m.high,5),
          spread:roundSig(spread,5),
          ...(spreadPct!=null?{spreadPct:roundSig(spreadPct,4)}:{}),
          ...upsideObj,
          ...bridgeObj,
          ...(m.swapped?{autoSwapped:true}:{}),
          ...(m.note?{note:m.note}:{})
        };
      });
      // Summary quantiles (R-7 linear interpolation)
      const calcQ=(sorted,q)=>{
        if(!sorted.length)return NaN;
        if(sorted.length===1)return sorted[0];
        const pos=(sorted.length-1)*q;
        const loIdx=Math.floor(pos),hiIdx=Math.ceil(pos);
        const w=pos-loIdx;
        return sorted[loIdx]*(1-w)+sorted[hiIdx]*w;
      };
      const lows=parsed.map(m=>m.low).sort((x,y)=>x-y);
      const mids=parsed.map(m=>m.mid).sort((x,y)=>x-y);
      const highs=parsed.map(m=>m.high).sort((x,y)=>x-y);
      const avg=arr=>arr.reduce((s,v)=>s+v,0)/arr.length;
      const minLow=lows[0],maxHigh=highs[highs.length-1];
      const meanMidpoint=avg(mids);
      const medianMidpoint=calcQ(mids,0.5);
      const q25=calcQ(mids,0.25),q75=calcQ(mids,0.75);
      // Exact interval sweep for coreOverlapRange (majority overlap) & peakOverlapRange (max overlap)
      const EPS=1e-12;
      const coords=[...new Set(parsed.flatMap(m=>[m.low,m.high]))].sort((x,y)=>x-y);
      const n=parsed.length;
      const majorityThreshold=n===1?1:(Math.floor(n/2)+1);
      const coverersAt=(lo,hi)=>parsed.filter(m=>m.low<=lo+EPS&&m.high>=hi-EPS);
      const segs=[];
      for(let i=0;i<coords.length-1;i++){
        const c0=coords[i],c1=coords[i+1];
        if(c1-c0<=EPS)continue;
        const cov=coverersAt(c0,c1);
        segs.push({lo:c0,hi:c1,count:cov.length,names:cov.map(m=>m.name)});
      }
      const maxSegCount=segs.reduce((mx,s)=>Math.max(mx,s.count),0);
      let maxPtCount=0,bestPt=null;
      for(const x of coords){
        const cov=coverersAt(x,x);
        if(cov.length>maxPtCount){maxPtCount=cov.length;bestPt={lo:x,hi:x,count:cov.length,names:cov.map(m=>m.name)};}
      }
      const mergeRuns=filtered=>{
        const runs=[];
        for(const s of filtered){
          const prev=runs.at(-1);
          if(prev&&Math.abs(prev.hi-s.lo)<=1e-9){
            prev.hi=s.hi;
            prev.minCount=Math.min(prev.minCount,s.count);
            prev.maxCount=Math.max(prev.maxCount,s.count);
            for(const nm of s.names)if(!prev.names.includes(nm))prev.names.push(nm);
          }else{
            runs.push({lo:s.lo,hi:s.hi,minCount:s.count,maxCount:s.count,names:[...s.names]});
          }
        }
        return runs;
      };
      const pickBestRun=runs=>runs.slice().sort((x,y)=>(y.maxCount-x.maxCount)||(y.minCount-x.minCount)||((y.hi-y.lo)-(x.hi-x.lo)))[0]||null;
      const majRuns=mergeRuns(segs.filter(s=>s.count>=majorityThreshold));
      let coreOverlapRange=null;
      if(majRuns.length){
        const best=pickBestRun(majRuns);
        coreOverlapRange={
          low:roundSig(best.lo,5),high:roundSig(best.hi,5),mid:roundSig((best.lo+best.hi)/2,5),
          spread:roundSig(best.hi-best.lo,5),
          minMethodCount:best.minCount,maxMethodCount:best.maxCount,
          majorityThreshold,totalMethods:n,coveredMethods:best.names
        };
      }else if(bestPt&&bestPt.count>=majorityThreshold){
        coreOverlapRange={
          low:roundSig(bestPt.lo,5),high:roundSig(bestPt.hi,5),mid:roundSig(bestPt.lo,5),
          spread:0,minMethodCount:bestPt.count,maxMethodCount:bestPt.count,
          majorityThreshold,totalMethods:n,coveredMethods:bestPt.names
        };
      }else{
        warnings.push(`全部 ${n} 种估值方法未形成多数重叠区间（至少需 ${majorityThreshold} 种方法重叠），请审视核心假设差异。`);
      }
      let peakOverlapRange=null;
      const peakMin=n===1?1:2;
      if(maxSegCount>=peakMin){
        const bestPeak=pickBestRun(mergeRuns(segs.filter(s=>s.count===maxSegCount)));
        if(bestPeak){
          peakOverlapRange={
            low:roundSig(bestPeak.lo,5),high:roundSig(bestPeak.hi,5),mid:roundSig((bestPeak.lo+bestPeak.hi)/2,5),
            spread:roundSig(bestPeak.hi-bestPeak.lo,5),
            methodCount:maxSegCount,totalMethods:n,coveredMethods:bestPeak.names
          };
        }
      }else if(bestPt&&bestPt.count>=peakMin){
        peakOverlapRange={
          low:roundSig(bestPt.lo,5),high:roundSig(bestPt.hi,5),mid:roundSig(bestPt.lo,5),
          spread:0,methodCount:bestPt.count,totalMethods:n,coveredMethods:bestPt.names
        };
      }
      const chartTitle=String(a.title||"Valuation Football Field");
      const chartSpec={
        type:"forest",
        title:chartTitle,
        ...(unit?{unit}:{}),
        ...(hasCurPx&&!useImpliedPerShareForCurPx?{refLine:roundSig(currentPrice,5)}:{}),
        items:methodsOut.map(m=>({label:m.name,coef:m.mid,lo:m.low,hi:m.high}))
      };
      const cmpMedian=useImpliedPerShareForCurPx&&toPerShareVal(medianMidpoint)!=null?toPerShareVal(medianMidpoint):medianMidpoint;
      const cmpMean=useImpliedPerShareForCurPx&&toPerShareVal(meanMidpoint)!=null?toPerShareVal(meanMidpoint):meanMidpoint;
      return {
        kind:"footballField",
        methodCount:n,
        ...(effectiveBasis!=="unspecified"?{basis:effectiveBasis}:{}),
        ...(unit?{unit}:{}),
        ...(hasCurPx?{currentPrice:roundSig(currentPrice,5)}:{}),
        ...(hasShares?{shares:roundSig(shares,6)}:{}),
        ...(hasNetDebt?{netDebt:roundSig(netDebt,6)}:{}),
        minLow:roundSig(minLow,5),
        maxHigh:roundSig(maxHigh,5),
        meanLow:roundSig(avg(lows),5),
        meanHigh:roundSig(avg(highs),5),
        medianLow:roundSig(calcQ(lows,0.5),5),
        medianHigh:roundSig(calcQ(highs,0.5),5),
        meanMidpoint:roundSig(meanMidpoint,5),
        medianMidpoint:roundSig(medianMidpoint,5),
        interquartileRange:{p25:roundSig(q25,5),p75:roundSig(q75,5),iqr:roundSig(q75-q25,5)},
        coreOverlapRange,
        peakOverlapRange,
        ...(hasCurPx?{
          summaryVsCurrentPrice:{
            medianMidpointUpsidePct:roundSig(((cmpMedian/currentPrice)-1)*100,4),
            meanMidpointUpsidePct:roundSig(((cmpMean/currentPrice)-1)*100,4),
            methodsAboveCurrentPrice:methodsOut.filter(m=>m.upsideMidPct>0).length,
            methodsContainingCurrentPrice:methodsOut.filter(m=>m.containsCurrentPrice).length
          }
        }:{}),
        methods:methodsOut,
        chartSpec,
        ...(warnings.length?{warnings}:{})
      };
    }
    if(kind==="comps"||kind==="trading_comps"||kind==="tradingcomps"||kind==="precedent_comps"||kind==="precedentcomps"||kind==="comparables"){
      const rawPeers=Array.isArray(a.peers)?a.peers:(Array.isArray(a.comparables)?a.comparables:[]);
      if(!rawPeers.length)throw Error("finance.comps 需要非空 peers 可比公司数组。");
      const tgt=a.target&&typeof a.target==="object"?a.target:{};
      const normMultName=m=>{
        const s=String(m||"").toLowerCase().replace(/[\s/_-]+/g,"");
        if(s==="evrevenue"||s==="evrev"||s==="evsales"||s==="evs")return "evRevenue";
        if(s==="evebitda")return "evEbitda";
        if(s==="evebit")return "evEbit";
        if(s==="pe"||s==="peratio"||s==="priceearnings")return "pe";
        return null;
      };
      const reqMultiples=(Array.isArray(a.multiples)&&a.multiples.length?a.multiples:["evRevenue","evEbitda","evEbit","pe"]).map(normMultName).filter(Boolean);
      const multiples=reqMultiples.length?[...new Set(reqMultiples)]:["evRevenue","evEbitda","evEbit","pe"];
      const rawPrem=a.precedentPremiumPct??a.controlPremiumPct??0;
      const premFrac=(()=>{
        if(rawPrem==null||rawPrem==="")return 0;
        if(typeof rawPrem==="string"&&/%|％/.test(rawPrem)){const p=parsePctPoints(rawPrem);return finite(p)?p/100:0;}
        const n=parseNum(rawPrem);
        if(!finite(n)||n===0)return 0;
        return Math.abs(n)>1?n/100:n;
      })();
      const pGrowth=makeRateParser(tgt.revenueGrowth,...rawPeers.map(p=>p?.revenueGrowth));
      const pMargin=makeRateParser(tgt.ebitdaMargin,...rawPeers.map(p=>p?.ebitdaMargin));
      const warnings=[];
      const excludedMultiples=[];
      const peerRows=rawPeers.map((p,idx)=>{
        if(!p||typeof p!=="object")throw Error(`peers[${idx}] 须为对象。`);
        const name=String(p.name??p.company??`Peer${idx+1}`).trim()||`Peer${idx+1}`;
        const mktCap=parseNum(p.marketCap??p.mktCap??p.equityValue);
        const debt=finite(parseNum(p.totalDebt??p.debt))?parseNum(p.totalDebt??p.debt):0;
        const cash=finite(parseNum(p.cash??p.cashAndEquivalents))?parseNum(p.cash??p.cashAndEquivalents):0;
        const mi=finite(parseNum(p.minorityInterest??p.nonControllingInterest))?parseNum(p.minorityInterest??p.nonControllingInterest):0;
        const pref=finite(parseNum(p.preferredStock))?parseNum(p.preferredStock):0;
        if(!finite(mktCap)||mktCap<0)throw Error(`peers[${idx}]（「${name}」）缺少有效的 marketCap。`);
        const calcEv=mktCap+debt+mi+pref-cash;
        let evDiscrepancyPct=null,reportedEv=null;
        if(p.ev!=null&&finite(parseNum(p.ev))){
          reportedEv=parseNum(p.ev);
          const relDiff=Math.abs(reportedEv-calcEv)/Math.max(1e-9,Math.abs(calcEv));
          if(relDiff>0.01){
            evDiscrepancyPct=roundSig(((reportedEv-calcEv)/Math.max(1e-9,Math.abs(calcEv)))*100,4);
            warnings.push(`可比公司「${name}」传入 EV(${reportedEv}) 与标准口径 MktCap+Debt+MI+Pref-Cash(${roundSig(calcEv,6)}) 偏差 ${roundSig(relDiff*100,2)}%，已按标准口径重算。`);
          }
        }
        const ev=calcEv;
        const rev=parseNum(p.revenue),ebitda=parseNum(p.ebitda),ebit=parseNum(p.ebit),ni=parseNum(p.netIncome);
        const computeM=(key,num,den)=>{
          if(!finite(den)||den<=0){
            if(p[key==="evRevenue"?"revenue":(key==="evEbitda"?"ebitda":(key==="evEbit"?"ebit":"netIncome"))]!=null){
              excludedMultiples.push({peer:name,multiple:key,reason:finite(den)?`分母非正(${den})`:"分母缺失"});
            }
            return null;
          }
          if(!finite(num)||num<=0){
            excludedMultiples.push({peer:name,multiple:key,reason:`分子非正(${roundSig(num,4)})`});
            return null;
          }
          return num/den;
        };
        const evRevenue=computeM("evRevenue",ev,rev);
        const evEbitda=computeM("evEbitda",ev,ebitda);
        const evEbit=computeM("evEbit",ev,ebit);
        const pe=computeM("pe",mktCap,ni);
        const margin=p.ebitdaMargin!=null&&finite(pMargin(p.ebitdaMargin))
          ? pMargin(p.ebitdaMargin)
          : (finite(rev)&&rev>0&&finite(ebitda)?ebitda/rev:null);
        const growth=p.revenueGrowth!=null&&finite(pGrowth(p.revenueGrowth))?pGrowth(p.revenueGrowth):null;
        const ruleOf40=growth!=null&&margin!=null?(growth+margin)*100:null;
        return {
          name,marketCap:roundSig(mktCap,6),totalDebt:roundSig(debt,6),cash:roundSig(cash,6),
          ...(mi!==0?{minorityInterest:roundSig(mi,6)}:{}),
          ...(pref!==0?{preferredStock:roundSig(pref,6)}:{}),
          ev:roundSig(ev,6),
          ...(evDiscrepancyPct!=null?{reportedEv:roundSig(reportedEv,6),evDiscrepancyPct}:{}),
          ...(finite(rev)?{revenue:roundSig(rev,6)}:{}),
          ...(finite(ebitda)?{ebitda:roundSig(ebitda,6)}:{}),
          ...(finite(ebit)?{ebit:roundSig(ebit,6)}:{}),
          ...(finite(ni)?{netIncome:roundSig(ni,6)}:{}),
          evRevenue:evRevenue!=null?roundSig(evRevenue,4):null,
          evEbitda:evEbitda!=null?roundSig(evEbitda,4):null,
          evEbit:evEbit!=null?roundSig(evEbit,4):null,
          pe:pe!=null?roundSig(pe,4):null,
          ...(margin!=null?{ebitdaMargin:roundSig(margin,5),ebitdaMarginPct:roundSig(margin*100,4)}:{}),
          ...(growth!=null?{revenueGrowth:roundSig(growth,5),revenueGrowthPct:roundSig(growth*100,4)}:{}),
          ...(ruleOf40!=null?{ruleOf40:roundSig(ruleOf40,4)}:{}),
          _raw:{evRevenue,evEbitda,evEbit,pe,margin,growth}
        };
      });
      const calcQ=(sorted,q)=>{
        if(!sorted.length)return null;
        if(sorted.length===1)return sorted[0];
        const pos=(sorted.length-1)*q;
        const lo=Math.floor(pos),hi=Math.ceil(pos);
        return sorted[lo]*(1-(pos-lo))+sorted[hi]*(pos-lo);
      };
      const avg=arr=>arr.reduce((s,v)=>s+v,0)/arr.length;
      const summary={};
      for(const mKey of multiples){
        const vals=peerRows.map(r=>r._raw[mKey]).filter(v=>finite(v)&&v>0).sort((x,y)=>x-y);
        if(!vals.length){
          summary[mKey]={count:0,excludedCount:peerRows.length,min:null,p25:null,median:null,mean:null,trimMean:null,p75:null,max:null};
          continue;
        }
        const trimmed=vals.length>=4?vals.slice(1,-1):vals;
        summary[mKey]={
          count:vals.length,
          excludedCount:peerRows.length-vals.length,
          min:roundSig(vals[0],4),
          p25:roundSig(calcQ(vals,0.25),4),
          median:roundSig(calcQ(vals,0.5),4),
          mean:roundSig(avg(vals),4),
          trimMean:roundSig(avg(trimmed),4),
          trimmed:vals.length>=4,
          p75:roundSig(calcQ(vals,0.75),4),
          max:roundSig(vals[vals.length-1],4)
        };
      }
      // Target financials & bridge
      const tgtName=String(tgt.name||"Target").trim()||"Target";
      const tgtRev=parseNum(tgt.revenue),tgtEbitda=parseNum(tgt.ebitda),tgtEbit=parseNum(tgt.ebit),tgtNi=parseNum(tgt.netIncome);
      const tgtNetDebt=tgt.netDebt!=null&&finite(parseNum(tgt.netDebt))
        ? parseNum(tgt.netDebt)
        : ((finite(parseNum(tgt.totalDebt??tgt.debt))?parseNum(tgt.totalDebt??tgt.debt):0)-(finite(parseNum(tgt.cash))?parseNum(tgt.cash):0));
      const tgtMi=finite(parseNum(tgt.minorityInterest??tgt.nonControllingInterest))?parseNum(tgt.minorityInterest??tgt.nonControllingInterest):0;
      const tgtPref=finite(parseNum(tgt.preferredStock))?parseNum(tgt.preferredStock):0;
      const tgtBridge=tgtNetDebt+tgtMi+tgtPref;
      const tgtShares=parseNum(tgt.dilutedShares??tgt.shares);
      const hasShares=finite(tgtShares)&&tgtShares>0;
      const tgtMargin=tgt.ebitdaMargin!=null&&finite(pMargin(tgt.ebitdaMargin))
        ? pMargin(tgt.ebitdaMargin)
        : (finite(tgtRev)&&tgtRev>0&&finite(tgtEbitda)?tgtEbitda/tgtRev:null);
      const tgtGrowth=tgt.revenueGrowth!=null&&finite(pGrowth(tgt.revenueGrowth))?pGrowth(tgt.revenueGrowth):null;
      // Regression-implied multiples when >= 4 peers have (x, y)
      const ols1d=(xs,ys)=>{
        const n=xs.length;
        if(n<4)return null;
        const mx=avg(xs),my=avg(ys);
        let sxx=0,sxy=0,syy=0;
        for(let i=0;i<n;i++){const dx=xs[i]-mx,dy=ys[i]-my;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy;}
        if(sxx<1e-15)return null;
        const slope=sxy/sxx,intercept=my-slope*mx;
        const r2=syy>1e-15?Math.min(1,Math.max(0,(sxy*sxy)/(sxx*syy))):0;
        return {n,intercept,slope,r2};
      };
      const regressionImplied={};
      const marginPairs=peerRows.filter(r=>finite(r._raw.evEbitda)&&r._raw.evEbitda>0&&r._raw.margin!=null);
      if(marginPairs.length>=4){
        const fit=ols1d(marginPairs.map(r=>r._raw.margin),marginPairs.map(r=>r._raw.evEbitda));
        if(fit){
          const impM=tgtMargin!=null?fit.intercept+fit.slope*tgtMargin:null;
          const impEv=impM!=null&&impM>0&&finite(tgtEbitda)&&tgtEbitda>0?impM*tgtEbitda:null;
          const impEq=impEv!=null?(impEv-tgtBridge)*(1+premFrac):null;
          regressionImplied.evEbitdaVsMargin={
            n:fit.n,intercept:roundSig(fit.intercept,5),slope:roundSig(fit.slope,5),r2:roundSig(fit.r2,4),
            ...(tgtMargin!=null?{targetEbitdaMarginPct:roundSig(tgtMargin*100,4)}:{}),
            ...(impM!=null?{targetImpliedMultiple:roundSig(impM,4)}:{}),
            ...(impEv!=null?{impliedEV:roundSig(premFrac>0?impEq+tgtBridge:impEv,6)}:{}),
            ...(impEq!=null?{impliedEquityValue:roundSig(impEq,6)}:{}),
            ...(impEq!=null&&hasShares?{impliedSharePrice:roundSig(impEq/tgtShares,5)}:{})
          };
        }
      }
      const growthPairs=peerRows.filter(r=>finite(r._raw.evRevenue)&&r._raw.evRevenue>0&&r._raw.growth!=null);
      if(growthPairs.length>=4){
        const fit=ols1d(growthPairs.map(r=>r._raw.growth),growthPairs.map(r=>r._raw.evRevenue));
        if(fit){
          const impM=tgtGrowth!=null?fit.intercept+fit.slope*tgtGrowth:null;
          const impEv=impM!=null&&impM>0&&finite(tgtRev)&&tgtRev>0?impM*tgtRev:null;
          const impEq=impEv!=null?(impEv-tgtBridge)*(1+premFrac):null;
          regressionImplied.evRevenueVsGrowth={
            n:fit.n,intercept:roundSig(fit.intercept,5),slope:roundSig(fit.slope,5),r2:roundSig(fit.r2,4),
            ...(tgtGrowth!=null?{targetRevenueGrowthPct:roundSig(tgtGrowth*100,4)}:{}),
            ...(impM!=null?{targetImpliedMultiple:roundSig(impM,4)}:{}),
            ...(impEv!=null?{impliedEV:roundSig(premFrac>0?impEq+tgtBridge:impEv,6)}:{}),
            ...(impEq!=null?{impliedEquityValue:roundSig(impEq,6)}:{}),
            ...(impEq!=null&&hasShares?{impliedSharePrice:roundSig(impEq/tgtShares,5)}:{})
          };
        }
      }
      // Target Implied Valuation & Football Field Ranges
      const metricMeta={
        evRevenue:{label:"EV/Revenue",val:tgtRev,isEquity:false},
        evEbitda:{label:"EV/EBITDA",val:tgtEbitda,isEquity:false},
        evEbit:{label:"EV/EBIT",val:tgtEbit,isEquity:false},
        pe:{label:"P/E",val:tgtNi,isEquity:true}
      };
      const targetValuation={};
      const footballFieldRanges=[];
      const prefix=premFrac>0?"Precedent":"Comps";
      for(const mKey of multiples){
        const s=summary[mKey],meta=metricMeta[mKey];
        if(!s||s.count<1||!meta||!finite(meta.val)||meta.val<=0)continue;
        const evalQ=mult=>{
          let baseEv,baseEq;
          if(meta.isEquity){baseEq=meta.val*mult;baseEv=baseEq+tgtBridge;}
          else{baseEv=meta.val*mult;baseEq=baseEv-tgtBridge;}
          const adjEq=premFrac>0?baseEq*(1+premFrac):baseEq;
          const adjEv=premFrac>0?adjEq+tgtBridge:baseEv;
          const px=hasShares?adjEq/tgtShares:null;
          return {ev:roundSig(adjEv,6),eq:roundSig(adjEq,6),px:px!=null?roundSig(px,5):null};
        };
        const r25=evalQ(s.p25),r50=evalQ(s.median),r75=evalQ(s.p75);
        targetValuation[mKey]={
          multiple:meta.label,
          targetMetric:roundSig(meta.val,6),
          peerMultiples:{p25:s.p25,median:s.median,p75:s.p75},
          impliedEV:{p25:r25.ev,median:r50.ev,p75:r75.ev},
          impliedEquityValue:{p25:r25.eq,median:r50.eq,p75:r75.eq},
          ...(hasShares?{impliedSharePrice:{p25:r25.px,median:r50.px,p75:r75.px}}:{})
        };
        const methodLabel=`${prefix}: ${meta.label}`;
        footballFieldRanges.push({
          method:methodLabel,
          name:methodLabel,
          type:premFrac>0?"precedent":"comps",
          basis:hasShares?"perShare":"ev",
          low:hasShares?r25.px:r25.ev,
          mid:hasShares?r50.px:r50.ev,
          high:hasShares?r75.px:r75.ev
        });
      }
      return {
        kind:"comps",
        target:{
          name:tgtName,
          ...(finite(tgtRev)?{revenue:roundSig(tgtRev,6)}:{}),
          ...(finite(tgtEbitda)?{ebitda:roundSig(tgtEbitda,6)}:{}),
          ...(finite(tgtEbit)?{ebit:roundSig(tgtEbit,6)}:{}),
          ...(finite(tgtNi)?{netIncome:roundSig(tgtNi,6)}:{}),
          netDebt:roundSig(tgtNetDebt,6),
          ...(tgtMi!==0?{minorityInterest:roundSig(tgtMi,6)}:{}),
          ...(tgtPref!==0?{preferredStock:roundSig(tgtPref,6)}:{}),
          ...(hasShares?{dilutedShares:roundSig(tgtShares,6)}:{}),
          ...(tgtMargin!=null?{ebitdaMarginPct:roundSig(tgtMargin*100,4)}:{}),
          ...(tgtGrowth!=null?{revenueGrowthPct:roundSig(tgtGrowth*100,4)}:{})
        },
        precedentPremiumPct:roundSig(premFrac*100,4),
        peerCount:peerRows.length,
        peers:peerRows.map(({_raw,...clean})=>clean),
        summary,
        ...(excludedMultiples.length?{excludedMultiples}:{}),
        ...(Object.keys(regressionImplied).length?{regressionImplied}:{}),
        targetValuation,
        footballFieldRanges,
        ...(warnings.length?{warnings}:{})
      };
    }
    if(kind==="debtsizing"||kind==="debt_sizing"||kind==="covenant_sizing"||kind==="debt_capacity"||kind==="debtcapacity"){
      const ebitda=numReq("ebitda");
      if(ebitda<=0)throw Error("finance.debtSizing 的 ebitda 须大于 0。");
      const capex=finite(parseNum(a.capex??a.maintenanceCapex))?parseNum(a.capex??a.maintenanceCapex):0;
      const cashTaxes=finite(parseNum(a.cashTaxes??a.taxes))?parseNum(a.cashTaxes??a.taxes):0;
      const existingDebt=finite(parseNum(a.existingDebt??a.currentDebt))?parseNum(a.existingDebt??a.currentDebt):0;
      const existingSeniorDebt=finite(parseNum(a.existingSeniorDebt))?parseNum(a.existingSeniorDebt):0;
      const pDebtRate=makeRateParser(a.interestRate,a.amortRate,a.seniorRate,a.cashSweepPct,a.ebitdaGrowth);
      const interestRate=a.interestRate!=null&&finite(pDebtRate(a.interestRate))?pDebtRate(a.interestRate):0.065;
      const amortRate=a.amortRate!=null&&finite(pDebtRate(a.amortRate))?pDebtRate(a.amortRate):0.05;
      const seniorRate=a.seniorRate!=null&&finite(pDebtRate(a.seniorRate))?pDebtRate(a.seniorRate):0.055;
      const cashSweepPct=a.cashSweepPct!=null&&finite(pDebtRate(a.cashSweepPct))?Math.max(0,Math.min(1,pDebtRate(a.cashSweepPct))):0.50;
      const ebitdaGrowth=a.ebitdaGrowth!=null&&finite(pDebtRate(a.ebitdaGrowth))?pDebtRate(a.ebitdaGrowth):0;
      if(interestRate<0||amortRate<0||seniorRate<0)throw Error("finance.debtSizing 利率与摊销率不能为负。");
      const covIn=a.covenants&&typeof a.covenants==="object"?a.covenants:{};
      const rdCov=(k,def)=>{const raw=covIn[k]??a[k];return raw!=null&&finite(parseNum(raw))?parseNum(raw):def;};
      const maxTotalLeverage=rdCov("maxTotalLeverage",4.5);
      const maxSeniorLeverage=rdCov("maxSeniorLeverage",3.0);
      const minInterestCoverage=rdCov("minInterestCoverage",3.0);
      const minFccr=rdCov("minFccr",1.25);
      const minDscr=rdCov("minDscr",1.20);
      const cfads=ebitda-capex-cashTaxes;
      const byTotalLeverage=Math.max(0,ebitda*maxTotalLeverage);
      const bySeniorLeverage=Math.max(0,ebitda*maxSeniorLeverage);
      const byInterestCoverage=minInterestCoverage>0&&interestRate>0?Math.max(0,ebitda/(minInterestCoverage*interestRate)):Infinity;
      const dsRate=interestRate+amortRate;
      const byFccr=minFccr>0&&dsRate>0?Math.max(0,cfads/(minFccr*dsRate)):Infinity;
      const byDscr=minDscr>0&&dsRate>0?Math.max(0,cfads/(minDscr*dsRate)):Infinity;
      const totalCands=[
        {key:"maxTotalLeverage",label:"总杠杆上限 (Total Debt/EBITDA)",limit:maxTotalLeverage,capacity:byTotalLeverage},
        {key:"minInterestCoverage",label:"利息覆盖下限 (EBITDA/Interest)",limit:minInterestCoverage,capacity:byInterestCoverage},
        {key:"minFccr",label:"固定费用覆盖下限 (FCCR)",limit:minFccr,capacity:byFccr},
        {key:"minDscr",label:"偿债覆盖下限 (DSCR)",limit:minDscr,capacity:byDscr}
      ];
      const binding=totalCands.reduce((best,c)=>c.capacity<best.capacity?c:best,totalCands[0]);
      const maxTotalDebtCapacity=finite(binding.capacity)?Math.max(0,binding.capacity):0;
      const maxSeniorDebtCapacity=Math.min(bySeniorLeverage,maxTotalDebtCapacity);
      const maxJuniorDebtCapacity=Math.max(0,maxTotalDebtCapacity-maxSeniorDebtCapacity);
      const incrementalDebtHeadroom=maxTotalDebtCapacity-existingDebt;
      const seniorDebtHeadroom=maxSeniorDebtCapacity-existingSeniorDebt;
      const pfInterest=maxTotalDebtCapacity*interestRate;
      const pfAmort=maxTotalDebtCapacity*amortRate;
      const pfDebtService=pfInterest+pfAmort;
      const pfLeverage=maxTotalDebtCapacity/ebitda;
      const pfSeniorLeverage=maxSeniorDebtCapacity/ebitda;
      const pfInterestCoverage=pfInterest>1e-12?ebitda/pfInterest:null;
      const pfFccr=pfDebtService>1e-12?cfads/pfDebtService:null;
      const pfDscr=pfDebtService>1e-12?cfads/pfDebtService:null;
      const schedYears=Math.max(1,Math.min(10,Math.trunc(Number(a.years)||5)));
      let bal=maxTotalDebtCapacity;
      const origDebt=maxTotalDebtCapacity;
      const amortizationSchedule=[];
      for(let yr=1;yr<=schedYears;yr++){
        const yrEbitda=ebitda*Math.pow(1+ebitdaGrowth,yr-1);
        const yrCfads=Math.max(0,yrEbitda-capex-cashTaxes);
        const beginDebt=bal;
        const yrInt=beginDebt*interestRate;
        const mandAmort=Math.min(beginDebt,origDebt*amortRate);
        const excessCf=Math.max(0,yrCfads-yrInt-mandAmort);
        const cashSweep=Math.min(Math.max(0,beginDebt-mandAmort),excessCf*cashSweepPct);
        const totalPaydown=mandAmort+cashSweep;
        const endDebt=Math.max(0,beginDebt-totalPaydown);
        const yrDs=yrInt+mandAmort;
        amortizationSchedule.push({
          year:yr,
          ebitda:roundSig(yrEbitda,6),
          cfads:roundSig(yrCfads,6),
          beginningDebt:roundSig(beginDebt,6),
          interestExpense:roundSig(yrInt,6),
          mandatoryAmortization:roundSig(mandAmort,6),
          cashSweep:roundSig(cashSweep,6),
          totalDebtPaydown:roundSig(totalPaydown,6),
          endingDebt:roundSig(endDebt,6),
          endingLeverage:roundSig(endDebt/yrEbitda,4),
          interestCoverage:yrInt>1e-12?roundSig(yrEbitda/yrInt,4):null,
          dscr:yrDs>1e-12?roundSig(yrCfads/yrDs,4):null
        });
        bal=endDebt;
      }
      return {
        kind:"debtSizing",
        inputs:{
          ebitda:roundSig(ebitda,6),capex:roundSig(capex,6),cashTaxes:roundSig(cashTaxes,6),cfads:roundSig(cfads,6),
          interestRatePct:roundSig(interestRate*100,4),amortRatePct:roundSig(amortRate*100,4),
          seniorRatePct:roundSig(seniorRate*100,4),cashSweepPct:roundSig(cashSweepPct*100,4),
          existingDebt:roundSig(existingDebt,6)
        },
        covenants:{maxTotalLeverage,maxSeniorLeverage,minInterestCoverage,minFccr,minDscr},
        covenantCapacities:{
          byTotalLeverage:roundSig(byTotalLeverage,6),
          bySeniorLeverage:roundSig(bySeniorLeverage,6),
          byInterestCoverage:finite(byInterestCoverage)?roundSig(byInterestCoverage,6):null,
          byFccr:finite(byFccr)?roundSig(byFccr,6):null,
          byDscr:finite(byDscr)?roundSig(byDscr,6):null
        },
        bindingCovenant:binding.key,
        bindingCovenantLabel:binding.label,
        maxTotalDebtCapacity:roundSig(maxTotalDebtCapacity,6),
        maxSeniorDebtCapacity:roundSig(maxSeniorDebtCapacity,6),
        maxJuniorDebtCapacity:roundSig(maxJuniorDebtCapacity,6),
        incrementalDebtHeadroom:roundSig(incrementalDebtHeadroom,6),
        ...(existingSeniorDebt>0?{seniorDebtHeadroom:roundSig(seniorDebtHeadroom,6)}:{}),
        covenantBreachOnExistingDebt:existingDebt>maxTotalDebtCapacity+1e-6,
        proFormaRatios:{
          pfLeverage:roundSig(pfLeverage,4),
          pfSeniorLeverage:roundSig(pfSeniorLeverage,4),
          pfInterestCoverage:pfInterestCoverage!=null?roundSig(pfInterestCoverage,4):null,
          pfFccr:pfFccr!=null?roundSig(pfFccr,4):null,
          pfDscr:pfDscr!=null?roundSig(pfDscr,4):null
        },
        pfLeverage:roundSig(pfLeverage,4),
        pfInterestCoverage:pfInterestCoverage!=null?roundSig(pfInterestCoverage,4):null,
        pfFccr:pfFccr!=null?roundSig(pfFccr,4):null,
        pfDscr:pfDscr!=null?roundSig(pfDscr,4):null,
        amortizationSchedule
      };
    }
    if(kind==="sotp"||kind==="sum_of_the_parts"||kind==="sumoftheparts"||kind==="conglomerate"){
      const rawSegs=Array.isArray(a.segments)?a.segments:(Array.isArray(a.parts)?a.parts:(Array.isArray(a.divisions)?a.divisions:[]));
      if(!rawSegs.length)throw Error("finance.sotp 需要非空 segments 分部数组。");
      const corpOverhead=finite(parseNum(a.corpOverhead??a.corporateOverhead??a.unallocatedCorporate??a.hqOverhead))?parseNum(a.corpOverhead??a.corporateOverhead??a.unallocatedCorporate??a.hqOverhead):0;
      const corpOverheadMultiple=finite(parseNum(a.corpOverheadMultiple??a.corporateOverheadMultiple??a.hqMultiple))?parseNum(a.corpOverheadMultiple??a.corporateOverheadMultiple??a.hqMultiple):0;
      const pWacc=makeRateParser(a.wacc);
      const wacc=a.wacc!=null&&finite(pWacc(a.wacc))?pWacc(a.wacc):0.09;
      const netDebt=a.netDebt!=null&&finite(parseNum(a.netDebt))
        ? parseNum(a.netDebt)
        : ((finite(parseNum(a.totalDebt??a.debt))?parseNum(a.totalDebt??a.debt):0)-(finite(parseNum(a.cash))?parseNum(a.cash):0));
      const minorityInterest=finite(parseNum(a.minorityInterest??a.nonControllingInterest))?parseNum(a.minorityInterest??a.nonControllingInterest):0;
      const preferredStock=finite(parseNum(a.preferredStock))?parseNum(a.preferredStock):0;
      const nonOperatingAssets=finite(parseNum(a.nonOperatingAssets??a.investments??a.associates))?parseNum(a.nonOperatingAssets??a.investments??a.associates):0;
      const rawHoldco=a.holdcoDiscountPct??a.conglomerateDiscountPct??a.holdcoDiscount??0;
      const holdcoDiscountPct=(()=>{
        if(rawHoldco==null||rawHoldco==="")return 0;
        if(typeof rawHoldco==="string"&&/%|％/.test(rawHoldco)){const p=parsePctPoints(rawHoldco);return finite(p)?p:0;}
        const n=parseNum(rawHoldco);
        if(!finite(n)||n===0)return 0;
        return (Math.abs(n)>0&&Math.abs(n)<1)?n*100:n;
      })();
      const dilutedShares=a.dilutedShares!=null||a.shares!=null?parseNum(a.dilutedShares??a.shares):NaN;
      const hasShares=finite(dilutedShares)&&dilutedShares>0;
      const warnings=[];
      const segsParsed=rawSegs.map((seg,idx)=>{
        if(!seg||typeof seg!=="object")throw Error(`segments[${idx}] 须为对象。`);
        const name=String(seg.name??seg.segment??`分部${idx+1}`).trim()||`分部${idx+1}`;
        const method=String(seg.method||"evEbitda").trim();
        let lo,mid,hi,metric=null,multiple=null,lowMultiple=null,highMultiple=null;
        if(seg.directValue!=null&&finite(parseNum(seg.directValue))){
          mid=parseNum(seg.directValue);
          lo=seg.lowValue!=null&&finite(parseNum(seg.lowValue))?parseNum(seg.lowValue):mid;
          hi=seg.highValue!=null&&finite(parseNum(seg.highValue))?parseNum(seg.highValue):mid;
        }else{
          metric=parseNum(seg.metric);
          multiple=parseNum(seg.multiple);
          if(!finite(metric)||!finite(multiple))throw Error(`segments[${idx}]（「${name}」）需要有效的 metric 与 multiple，或直接提供 directValue。`);
          lowMultiple=seg.lowMultiple!=null&&finite(parseNum(seg.lowMultiple))?parseNum(seg.lowMultiple):multiple;
          highMultiple=seg.highMultiple!=null&&finite(parseNum(seg.highMultiple))?parseNum(seg.highMultiple):multiple;
          mid=metric*multiple;
          lo=metric*lowMultiple;
          hi=metric*highMultiple;
        }
        if(lo>hi){
          warnings.push(`分部「${name}」下限估值(${roundSig(lo,6)})高于上限估值(${roundSig(hi,6)})，已自动对调。`);
          [lo,hi]=[hi,lo];
        }
        return {name,method,metric,multiple,lowMultiple,highMultiple,low:lo,mid,high:hi};
      });
      const grossLow=segsParsed.reduce((s,x)=>s+x.low,0);
      const grossMid=segsParsed.reduce((s,x)=>s+x.mid,0);
      const grossHigh=segsParsed.reduce((s,x)=>s+x.high,0);
      const corpOverheadDrag=corpOverheadMultiple>0
        ? corpOverhead*corpOverheadMultiple
        : (corpOverhead>0&&wacc>0?corpOverhead/wacc:0);
      const totalEvLow=grossLow-corpOverheadDrag+nonOperatingAssets;
      const totalEvMid=grossMid-corpOverheadDrag+nonOperatingAssets;
      const totalEvHigh=grossHigh-corpOverheadDrag+nonOperatingAssets;
      const bridgeIdentityErr=Math.abs((grossMid-corpOverheadDrag+nonOperatingAssets)-totalEvMid);
      const eqBridge=netDebt+minorityInterest+preferredStock;
      const preDiscLow=totalEvLow-eqBridge;
      const preDiscMid=totalEvMid-eqBridge;
      const preDiscHigh=totalEvHigh-eqBridge;
      const discMult=1-(holdcoDiscountPct/100);
      const postDiscLow=preDiscLow*discMult;
      const postDiscMid=preDiscMid*discMult;
      const postDiscHigh=preDiscHigh*discMult;
      const holdcoDiscountAmount=preDiscMid-postDiscMid;
      const segmentsOut=segsParsed.map(s=>({
        name:s.name,method:s.method,
        ...(s.metric!=null?{metric:roundSig(s.metric,6)}:{}),
        ...(s.multiple!=null?{multiple:roundSig(s.multiple,4)}:{}),
        ...(s.lowMultiple!=null?{lowMultiple:roundSig(s.lowMultiple,4)}:{}),
        ...(s.highMultiple!=null?{highMultiple:roundSig(s.highMultiple,4)}:{}),
        low:roundSig(s.low,6),mid:roundSig(s.mid,6),high:roundSig(s.high,6),
        shareOfGrossEV:Math.abs(grossMid)>1e-12?roundSig(s.mid/grossMid,6):null,
        shareOfGrossEVPct:Math.abs(grossMid)>1e-12?roundSig((s.mid/grossMid)*100,4):null
      }));
      const impliedSharePrice=hasShares?{
        low:roundSig(postDiscLow/dilutedShares,5),
        mid:roundSig(postDiscMid/dilutedShares,5),
        high:roundSig(postDiscHigh/dilutedShares,5)
      }:null;
      const footballFieldRanges=[{
        method:"SOTP (Base)",
        name:"SOTP (Base)",
        type:"sotp",
        basis:hasShares?"perShare":"equity",
        low:hasShares?impliedSharePrice.low:roundSig(postDiscLow,6),
        mid:hasShares?impliedSharePrice.mid:roundSig(postDiscMid,6),
        high:hasShares?impliedSharePrice.high:roundSig(postDiscHigh,6)
      }];
      return {
        kind:"sotp",
        segmentCount:segmentsOut.length,
        segments:segmentsOut,
        grossSegmentEV:roundSig(grossMid,6),
        grossSegmentEVRange:{low:roundSig(grossLow,6),mid:roundSig(grossMid,6),high:roundSig(grossHigh,6)},
        corpOverhead:roundSig(corpOverhead,6),
        corpOverheadMultiple:roundSig(corpOverheadMultiple,4),
        waccPct:roundSig(wacc*100,4),
        corpOverheadDrag:roundSig(corpOverheadDrag,6),
        nonOperatingAssets:roundSig(nonOperatingAssets,6),
        totalEV:roundSig(totalEvMid,6),
        totalEVRange:{low:roundSig(totalEvLow,6),mid:roundSig(totalEvMid,6),high:roundSig(totalEvHigh,6)},
        bridgeIdentityErr,
        netDebt:roundSig(netDebt,6),
        minorityInterest:roundSig(minorityInterest,6),
        preferredStock:roundSig(preferredStock,6),
        preDiscountEquity:roundSig(preDiscMid,6),
        preDiscountEquityRange:{low:roundSig(preDiscLow,6),mid:roundSig(preDiscMid,6),high:roundSig(preDiscHigh,6)},
        holdcoDiscountPct:roundSig(holdcoDiscountPct,4),
        holdcoDiscountAmount:roundSig(holdcoDiscountAmount,6),
        postDiscountEquity:roundSig(postDiscMid,6),
        postDiscountEquityRange:{low:roundSig(postDiscLow,6),mid:roundSig(postDiscMid,6),high:roundSig(postDiscHigh,6)},
        ...(hasShares?{
          dilutedShares:roundSig(dilutedShares,6),
          impliedSharePrice,
          ...(holdcoDiscountPct!==0?{preDiscountSharePrice:{low:roundSig(preDiscLow/dilutedShares,5),mid:roundSig(preDiscMid/dilutedShares,5),high:roundSig(preDiscHigh/dilutedShares,5)}}:{})
        }:{}),
        footballFieldRanges,
        ...(warnings.length?{warnings}:{})
      };
    }
    if(kind==="workingcapital"||kind==="working_capital"||kind==="ccc"||kind==="borrowing_base"||kind==="borrowingbase"||kind==="abl"||kind==="liquidity"){
      const rawPeriods=Array.isArray(a.periods)&&a.periods.length?a.periods:[];
      if(!rawPeriods.length)throw Error("finance.workingCapital 需要非空 periods 数组，每期含 {label, revenue, cogs, ar, inventory, ap, ...}。");
      const pAdv=makeRateParser(a.arAdvanceRate,a.invAdvanceRate);
      const arAdvanceRate=a.arAdvanceRate!=null&&finite(pAdv(a.arAdvanceRate))?pAdv(a.arAdvanceRate):0.85;
      const invAdvanceRate=a.invAdvanceRate!=null&&finite(pAdv(a.invAdvanceRate))?pAdv(a.invAdvanceRate):0.50;
      const revolverCommitment=finite(parseNum(a.revolverCommitment))?Math.max(0,parseNum(a.revolverCommitment)):0;
      const revolverDrawn=finite(parseNum(a.revolverDrawn))?Math.max(0,parseNum(a.revolverDrawn)):0;
      const minCashRequired=finite(parseNum(a.minCashRequired))?Math.max(0,parseNum(a.minCashRequired)):0;
      let prevNwc=null,cumNwcCashImpact=0;
      const periodsOut=rawPeriods.map((p,idx)=>{
        if(!p||typeof p!=="object")throw Error(`periods[${idx}] 须为对象。`);
        const label=String(p.label??p.period??`P${idx+1}`).trim()||`P${idx+1}`;
        const revenue=parseNum(p.revenue);
        const cogs=parseNum(p.cogs??p.costOfSales);
        const ar=parseNum(p.ar??p.receivables??p.accountsReceivable);
        const inventory=parseNum(p.inventory??p.inv);
        const ap=parseNum(p.ap??p.payables??p.accountsPayable);
        if(!finite(revenue)||!finite(cogs)||!finite(ar)||!finite(inventory)||!finite(ap)){
          throw Error(`periods[${idx}]（「${label}」）缺少有效数值 revenue / cogs / ar / inventory / ap。`);
        }
        const cash=finite(parseNum(p.cash))?parseNum(p.cash):0;
        const capex=finite(parseNum(p.capex))?parseNum(p.capex):0;
        const ebitda=finite(parseNum(p.ebitda))?parseNum(p.ebitda):0;
        const cashTaxes=finite(parseNum(p.cashTaxes))?parseNum(p.cashTaxes):0;
        const cashInterest=finite(parseNum(p.cashInterest))?parseNum(p.cashInterest):0;
        const days=finite(parseNum(p.daysInPeriod??p.days))&&parseNum(p.daysInPeriod??p.days)>0?parseNum(p.daysInPeriod??p.days):365;
        const pDrawn=p.revolverDrawn!=null&&finite(parseNum(p.revolverDrawn))?Math.max(0,parseNum(p.revolverDrawn)):revolverDrawn;
        const dso=revenue>0?ar/(revenue/days):null;
        const dio=cogs>0?inventory/(cogs/days):null;
        const dpo=cogs>0?ap/(cogs/days):null;
        const ccc=(dso!=null&&dio!=null&&dpo!=null)?(dso+dio-dpo):null;
        const nwc=ar+inventory-ap;
        const nwcPctRev=revenue>0?nwc/revenue:null;
        const deltaNwc=prevNwc!=null?(nwc-prevNwc):null;
        const cashImpactOfNwc=deltaNwc!=null?-deltaNwc:null;
        if(cashImpactOfNwc!=null)cumNwcCashImpact+=cashImpactOfNwc;
        prevNwc=nwc;
        const borrowingBase=ar*arAdvanceRate+inventory*invAdvanceRate;
        const effCap=revolverCommitment>0?Math.min(revolverCommitment,borrowingBase):borrowingBase;
        const availableRevolver=Math.max(0,effCap-pDrawn);
        const totalLiquidity=cash+availableRevolver;
        const excessLiquidity=totalLiquidity-minCashRequired;
        const hasFcfInputs=p.fcf!=null||p.ebitda!=null||p.capex!=null;
        const fcf=p.fcf!=null&&finite(parseNum(p.fcf))
          ? parseNum(p.fcf)
          : (hasFcfInputs?(ebitda-capex-cashTaxes-cashInterest+(cashImpactOfNwc??0)):null);
        const periodMonths=12*(days/365);
        const cashBurnRunwayMonths=(fcf!=null&&fcf<0&&periodMonths>0)
          ? (totalLiquidity>0?totalLiquidity/((-fcf)/periodMonths):0)
          : null;
        return {
          label,daysInPeriod:days,
          revenue:roundSig(revenue,6),cogs:roundSig(cogs,6),ar:roundSig(ar,6),inventory:roundSig(inventory,6),ap:roundSig(ap,6),
          cash:roundSig(cash,6),
          ...(p.ebitda!=null?{ebitda:roundSig(ebitda,6)}:{}),
          ...(p.capex!=null?{capex:roundSig(capex,6)}:{}),
          dso:dso!=null?roundSig(dso,5):null,
          dio:dio!=null?roundSig(dio,5):null,
          dpo:dpo!=null?roundSig(dpo,5):null,
          ccc:ccc!=null?roundSig(ccc,5):null,
          nwc:roundSig(nwc,6),
          nwcPctRev:nwcPctRev!=null?roundSig(nwcPctRev,6):null,
          nwcPctRevPct:nwcPctRev!=null?roundSig(nwcPctRev*100,4):null,
          deltaNwc:deltaNwc!=null?roundSig(deltaNwc,6):null,
          cashImpactOfNwc:cashImpactOfNwc!=null?roundSig(cashImpactOfNwc,6):null,
          borrowingBase:roundSig(borrowingBase,6),
          availableRevolver:roundSig(availableRevolver,6),
          totalLiquidity:roundSig(totalLiquidity,6),
          excessLiquidity:roundSig(excessLiquidity,6),
          ...(fcf!=null?{freeCashFlow:roundSig(fcf,6)}:{}),
          cashBurnRunwayMonths:cashBurnRunwayMonths!=null?roundSig(cashBurnRunwayMonths,4):null
        };
      });
      const first=periodsOut[0],latest=periodsOut[periodsOut.length-1];
      const cccChangeDays=(first.ccc!=null&&latest.ccc!=null&&periodsOut.length>1)?roundSig(latest.ccc-first.ccc,4):null;
      return {
        kind:"workingCapital",
        periodCount:periodsOut.length,
        ablTerms:{
          arAdvanceRatePct:roundSig(arAdvanceRate*100,4),
          invAdvanceRatePct:roundSig(invAdvanceRate*100,4),
          revolverCommitment:roundSig(revolverCommitment,6),
          revolverDrawn:roundSig(revolverDrawn,6),
          minCashRequired:roundSig(minCashRequired,6)
        },
        latest,
        dso:latest.dso,dio:latest.dio,dpo:latest.dpo,ccc:latest.ccc,
        nwc:latest.nwc,nwcPctRev:latest.nwcPctRev,
        borrowingBase:latest.borrowingBase,availableRevolver:latest.availableRevolver,
        totalLiquidity:latest.totalLiquidity,excessLiquidity:latest.excessLiquidity,
        cashBurnRunwayMonths:latest.cashBurnRunwayMonths,
        ...(periodsOut.length>1?{cumulativeNwcCashImpact:roundSig(cumNwcCashImpact,6),cccChangeDays}:{}),
        periods:periodsOut
      };
    }
    if(kind==="eva"||kind==="roic"||kind==="dupont5"||kind==="dupont_5"||kind==="five_factor_dupont"||kind==="value_creation"){
      const revenue=numReq("revenue");
      const ebit=numReq("ebit");
      const ebt=numReq("ebt");
      const netIncome=numReq("netIncome");
      const totalAssets=numReq("totalAssets");
      const totalEquity=numReq("totalEquity");
      const totalDebt=finite(parseNum(a.totalDebt??a.debt))?parseNum(a.totalDebt??a.debt):0;
      const cash=finite(parseNum(a.cash))?parseNum(a.cash):0;
      const pEvaRate=makeRateParser(a.taxRate,a.wacc,a.growthRate);
      const taxRate=a.taxRate!=null&&finite(pEvaRate(a.taxRate))?pEvaRate(a.taxRate):0.25;
      const wacc=a.wacc!=null&&finite(pEvaRate(a.wacc))?pEvaRate(a.wacc):0.09;
      const growthRate=a.growthRate!=null&&finite(pEvaRate(a.growthRate))?pEvaRate(a.growthRate):0.03;
      const investedCapital=a.investedCapital!=null&&finite(parseNum(a.investedCapital))
        ? parseNum(a.investedCapital)
        : (totalDebt+totalEquity-cash);
      if(!finite(investedCapital)||investedCapital<=0)throw Error("finance.eva 的 investedCapital（或 totalDebt + totalEquity - cash）须大于 0。");
      const nopat=ebit*(1-taxRate);
      const roic=nopat/investedCapital;
      const valueSpread=roic-wacc;
      const eva=nopat-wacc*investedCapital;
      const evaFromSpread=valueSpread*investedCapital;
      const evaIdentityErr=Math.abs(eva-evaFromSpread);
      const valueCreator=valueSpread>0;
      const mktCap=a.marketCap!=null&&finite(parseNum(a.marketCap))?parseNum(a.marketCap):null;
      const mva=mktCap!=null?((mktCap+totalDebt-cash)-investedCapital):null;
      const pvOfFutureEva=wacc>growthRate?eva/(wacc-growthRate):null;
      const intrinsicEnterpriseValue=pvOfFutureEva!=null?(investedCapital+pvOfFutureEva):null;
      // Exact 5-Factor DuPont Decomposition
      const taxBurden=Math.abs(ebt)>1e-12?netIncome/ebt:null;
      const interestBurden=Math.abs(ebit)>1e-12?ebt/ebit:null;
      const ebitMargin=Math.abs(revenue)>1e-12?ebit/revenue:null;
      const assetTurnover=Math.abs(totalAssets)>1e-12?revenue/totalAssets:null;
      const equityMultiplier=Math.abs(totalEquity)>1e-12?totalAssets/totalEquity:null;
      const roe=Math.abs(totalEquity)>1e-12?netIncome/totalEquity:null;
      const dupontProduct=(taxBurden!=null&&interestBurden!=null&&ebitMargin!=null&&assetTurnover!=null&&equityMultiplier!=null)
        ? (taxBurden*interestBurden*ebitMargin*assetTurnover*equityMultiplier)
        : null;
      const dupontIdentityErr=(roe!=null&&dupontProduct!=null)?Math.abs(roe-dupontProduct):null;
      return {
        kind:"eva",
        nopat:roundSig(nopat,8),
        investedCapital:roundSig(investedCapital,8),
        taxRate:roundSig(taxRate,6),taxRatePct:roundSig(taxRate*100,4),
        wacc:roundSig(wacc,8),waccPct:roundSig(wacc*100,4),
        growthRate:roundSig(growthRate,6),growthRatePct:roundSig(growthRate*100,4),
        roic:roundSig(roic,8),roicPct:roundSig(roic*100,4),
        valueSpread:roundSig(valueSpread,8),valueSpreadPct:roundSig(valueSpread*100,4),
        eva:roundSig(eva,8),
        evaIdentityErr,
        valueCreator,
        mva:mva!=null?roundSig(mva,8):null,
        pvOfFutureEva:pvOfFutureEva!=null?roundSig(pvOfFutureEva,8):null,
        ...(intrinsicEnterpriseValue!=null?{intrinsicEnterpriseValue:roundSig(intrinsicEnterpriseValue,8)}:{}),
        taxBurden:taxBurden!=null?roundSig(taxBurden,8):null,
        interestBurden:interestBurden!=null?roundSig(interestBurden,8):null,
        ebitMargin:ebitMargin!=null?roundSig(ebitMargin,8):null,
        ebitMarginPct:ebitMargin!=null?roundSig(ebitMargin*100,4):null,
        assetTurnover:assetTurnover!=null?roundSig(assetTurnover,8):null,
        equityMultiplier:equityMultiplier!=null?roundSig(equityMultiplier,8):null,
        roe:roe!=null?roundSig(roe,8):null,
        roePct:roe!=null?roundSig(roe*100,4):null,
        dupontProduct:dupontProduct!=null?roundSig(dupontProduct,8):null,
        dupontIdentityErr,
        dupont5:{
          taxBurden:taxBurden!=null?roundSig(taxBurden,8):null,
          interestBurden:interestBurden!=null?roundSig(interestBurden,8):null,
          ebitMargin:ebitMargin!=null?roundSig(ebitMargin,8):null,
          assetTurnover:assetTurnover!=null?roundSig(assetTurnover,8):null,
          equityMultiplier:equityMultiplier!=null?roundSig(equityMultiplier,8):null,
          roe:roe!=null?roundSig(roe,8):null,
          dupontProduct:dupontProduct!=null?roundSig(dupontProduct,8):null,
          dupontIdentityErr
        }
      };
    }
    throw Error("finance.kind 支持 threeStatement / capitalStructure / capitalBudgeting / realOptions / monteCarlo / footballField / comps / debtSizing / sotp / workingCapital / eva / dcf / wacc / lbo / accounting / forensic / multiples / portfolio / brinson / credit / bond / bondPortfolio / yieldCurve / convertible / abs / option / greeksHedge / hedge / strategy / snowball / ma / fx / bank / reit / realEstate / peWaterfall / actuarial / suitability / risk / dupont。");
  }

  function extractMdHeadings(md){
    const lines=String(md||"").split(/\r?\n/),out=[];
    let inFence=false;
    for(let i=0;i<lines.length;i++){
      const ln=lines[i];
      if(/^\s*```/.test(ln)){inFence=!inFence;continue;}
      if(inFence)continue;
      const m=/^(#{1,6})\s+(.+?)\s*#*$/.exec(ln.trim());
      if(m){
        const text=m[2].trim();
        const norm=text.replace(/[*`[\]]/g,"").replace(/\s+/g," ").trim().toLowerCase();
        out.push({line:i,level:m[1].length,raw:ln.trim(),text,norm});
      }
    }
    return out;
  }

  function runInlineAudit(content,fmt,ctx){
    if(!globalThis.FinHarness?.auditDocument||!["md","txt","html"].includes(String(fmt||"md").toLowerCase()))return null;
    if(!content||content.length<120)return null;
    try{
      const res=FinHarness.auditDocument(content,{
        factLedger:ctx?.factLedger||null,
        userQuestion:ctx?.userQuestion||"",
        outlineSections:ctx?.textOutlines?[...ctx.textOutlines.values()].flatMap(o=>o.sections||[]):[]
      });
      return {
        passed:res.passed,
        errorCount:res.errors.length,
        warningCount:res.warnings.length,
        ...(res.errors.length?{errors:res.errors.slice(0,8).map(e=>`[${e.rule}|${e.section}] ${e.message}`)}:{}),
        summary:res.summary
      };
    }catch{return null;}
  }

  function applyUnifiedPatch(originalText,patchText){
    const rawPatch=String(patchText||"").replace(/\r\n/g,"\n");
    if(!rawPatch.trim())throw Error("apply_patch 缺少 patch 补丁文本。");
    const rawLines=rawPatch.split("\n");
    const hunks=[];
    let cur=null;
    for(let i=0;i<rawLines.length;i++){
      const ln=rawLines[i];
      if(/^\*\*\*\s*(?:Begin Patch|End Patch|Update File:|Add File:|Delete File:)/i.test(ln))continue;
      if(!cur&&(/^(?:---|[+]{3})\s/.test(ln)||!ln.trim()))continue;
      const hm=/^@@(.*)$/.exec(ln);
      if(hm){
        if(cur&&(cur.oldLines.length||cur.newLines.length))hunks.push(cur);
        let anchor=hm[1].trim();
        const stdDiff=/^-\d+(?:,\d+)?\s+\+\d+(?:,\d+)?\s*@@\s*(.*)$/.exec(anchor);
        if(stdDiff)anchor=stdDiff[1].trim();
        else anchor=anchor.replace(/^@@\s*/,"").replace(/\s*@@$/,"").trim();
        cur={index:hunks.length,anchor,oldLines:[],newLines:[]};
        continue;
      }
      if(!cur){
        if(ln.startsWith(" ")||ln.startsWith("-")||ln.startsWith("+")){
          cur={index:hunks.length,anchor:"",oldLines:[],newLines:[]};
        }else continue;
      }
      if(ln.startsWith("\\ No newline at end of file"))continue;
      if(ln.startsWith("-"))cur.oldLines.push(ln.slice(1));
      else if(ln.startsWith("+"))cur.newLines.push(ln.slice(1));
      else if(ln.startsWith(" ")){const t=ln.slice(1);cur.oldLines.push(t);cur.newLines.push(t);}
      else if(ln===""){cur.oldLines.push("");cur.newLines.push("");}
      else{cur.oldLines.push(ln);cur.newLines.push(ln);}
    }
    if(cur&&(cur.oldLines.length||cur.newLines.length))hunks.push(cur);
    if(!hunks.length)throw Error("apply_patch 未解析到有效的 @@ diff 块（请使用以空格/减号/加号开头的上下文行）。");

    const normLine=s=>String(s||"")
      .replace(/[\u2212\u2013\u2014]/g,"-")
      .replace(/[\u2018\u2019]/g,"'")
      .replace(/[\u201C\u201D]/g,'"')
      .replace(/\s*\|\s*/g,"|")
      .replace(/[ \t]+/g," ")
      .trim();
    const normHeading=s=>String(s||"").replace(/^#{1,6}\s*/,"").replace(/[*`[\]]/g,"").replace(/\s+/g," ").trim().toLowerCase();

    const fileLines=String(originalText||"").replace(/\r\n/g,"\n").split("\n");
    const staged=fileLines.slice();
    const appliedTiers=[];

    const findMatches=(lines,needle,startIdx,endIdx,cmp)=>{
      const m=needle.length;
      const hits=[];
      const maxStart=Math.min(endIdx,lines.length-m);
      for(let i=Math.max(0,startIdx);i<=maxStart;i++){
        let ok=true;
        for(let k=0;k<m;k++){
          if(!cmp(lines[i+k],needle[k])){ok=false;break;}
        }
        if(ok)hits.push(i);
      }
      return hits;
    };
    const closestHint=(lines,hunk)=>{
      const probe=(hunk.oldLines.find(l=>l.trim().length>=3)||hunk.anchor||"").trim();
      const toks=[...new Set((probe.match(/[\u4e00-\u9fa5]{2,}|[A-Za-z0-9_.%-]{2,}/g)||[]).map(t=>t.toLowerCase()))].slice(0,10);
      if(!toks.length)return "";
      const sc=[];
      for(let i=0;i<lines.length;i++){
        const low=lines[i].toLowerCase();
        let s=0;for(const tk of toks)if(low.includes(tk))s+=tk.length>=4?2:1;
        if(s>0)sc.push({line:i+1,s,text:lines[i].trim().slice(0,88)});
      }
      sc.sort((x,y)=>y.s-x.s||x.line-y.line);
      return sc.length?`（最相近行：${sc.slice(0,2).map(x=>`L${x.line}「${x.text}」`).join("；")}）`:"";
    };

    for(const hunk of hunks){
      if(!hunk.oldLines.length){
        // Pure insertion hunk anchored on heading/context
        if(!hunk.anchor)throw Error(`Hunk #${hunk.index+1} 为纯插入块，需在 @@ 后提供定位锚点。`);
        const aNorm=normHeading(hunk.anchor);
        const aIdx=staged.findIndex(l=>l.trim()===hunk.anchor||normHeading(l)===aNorm||normLine(l).includes(normLine(hunk.anchor)));
        if(aIdx<0)throw Error(`Hunk #${hunk.index+1} 未找到锚点「${hunk.anchor}」${closestHint(staged,hunk)}`);
        staged.splice(aIdx+1,0,...hunk.newLines);
        appliedTiers.push("anchor_insert");
        continue;
      }
      // Optional anchor window narrowing
      let winStart=0,winEnd=staged.length-hunk.oldLines.length;
      let hasAnchorWin=false;
      if(hunk.anchor){
        const aNorm=normHeading(hunk.anchor);
        const aIdx=staged.findIndex(l=>l.trim()===hunk.anchor||normHeading(l)===aNorm||normLine(l).includes(normLine(hunk.anchor)));
        if(aIdx>=0){winStart=Math.max(0,aIdx);winEnd=Math.min(staged.length-hunk.oldLines.length,aIdx+260);hasAnchorWin=true;}
      }
      const tiers=[
        {name:"exact",cmp:(a,b)=>a===b},
        {name:"trim_end",cmp:(a,b)=>a.trimEnd()===b.trimEnd()},
        {name:"normalized",cmp:(a,b)=>normLine(a)===normLine(b)}
      ];
      let matchedAt=-1,matchedTier="";
      let ambigLines=null;
      for(const tier of tiers){
        let hits=hasAnchorWin?findMatches(staged,hunk.oldLines,winStart,winEnd,tier.cmp):[];
        if(!hits.length)hits=findMatches(staged,hunk.oldLines,0,staged.length-hunk.oldLines.length,tier.cmp);
        if(hits.length===1){matchedAt=hits[0];matchedTier=tier.name;break;}
        if(hits.length>1){ambigLines=hits.slice(0,4).map(x=>x+1);break;}
      }
      if(ambigLines){
        throw Error(`Hunk #${hunk.index+1}${hunk.anchor?`(${hunk.anchor})`:""} 匹配多处（行 ${ambigLines.join(", ")}），请增加上下行上下文或 @@ 锚点以确保唯一匹配（已原子回滚，原文件未改动）。`);
      }
      if(matchedAt<0){
        throw Error(`Hunk #${hunk.index+1}${hunk.anchor?`(${hunk.anchor})`:""} 未匹配原文件任何位置${closestHint(staged,hunk)}（已原子回滚，原文件未改动）。`);
      }
      staged.splice(matchedAt,hunk.oldLines.length,...hunk.newLines);
      appliedTiers.push(matchedTier);
    }
    return {content:staged.join("\n"),hunksApplied:hunks.length,tiers:appliedTiers};
  }

  async function writeFileTool(a,ctx){
    const rawMode=String(a.mode||(a.patch||a.diff?"apply_patch":(a.edits||a.oldText?"patch":(a.file?"append":"create")))).toLowerCase().trim();
    const modeAlias={write:"create",new:"create",overwrite:"replace",update:"replace",add:"append",continue:"append",replacesection:"replace_section",edit_section:"replace_section",update_section:"replace_section",patch_section:"replace_section",edit:"patch",replace_text:"patch",search_replace:"patch",applypatch:"apply_patch",diff:"apply_patch",unified_diff:"apply_patch"};
    let mode=modeAlias[rawMode]||rawMode;
    if(!["create","append","replace","replace_section","patch","apply_patch"].includes(mode))throw Error("write_file.mode 仅支持 create / append / patch / apply_patch / replace_section / replace。");
    const F=globalThis.FinFiles;
    const detectFmt=(fmt,nm)=>{
      const f=String(fmt||"").trim().toLowerCase().replace(/^\./,"");
      if(f==="tex"||f==="latex")return "tex";
      if(f==="do"||f==="stata")return "do";
      if(f==="r"||f==="rscript")return "r";
      if(f==="py"||f==="python")return "py";
      if(!f){
        const nStr=String(nm||"").trim();
        if(/\.tex$/i.test(nStr))return "tex";
        if(/\.do$/i.test(nStr))return "do";
        if(/\.r$/i.test(nStr))return "r";
        if(/\.py$/i.test(nStr))return "py";
      }
      return F?F.detectFormat(fmt,nm):(f||(/\.([a-z0-9]+)$/i.exec(nm||"")?.[1]?.toLowerCase())||"md");
    };
    const ensureExt=(nm,fmt)=>{
      if(fmt==="tex"){
        const clean=String(nm||"Findex-交付文件.tex").trim();
        return /\.tex$/i.test(clean)?clean:clean.replace(/\.(md|markdown|docx|xlsx|html|htm|csv|json|txt|dta|latex|do|r|py)$/i,"")+".tex";
      }
      if(fmt==="do"){
        const clean=String(nm||"replication.do").trim();
        return /\.do$/i.test(clean)?clean:clean.replace(/\.(md|markdown|docx|xlsx|html|htm|csv|json|txt|dta|tex|r|py|stata)$/i,"")+".do";
      }
      if(fmt==="r"){
        const clean=String(nm||"replication.R").trim();
        return /\.r$/i.test(clean)?clean:clean.replace(/\.(md|markdown|docx|xlsx|html|htm|csv|json|txt|dta|tex|do|py)$/i,"")+".R";
      }
      if(fmt==="py"){
        const clean=String(nm||"replication.py").trim();
        return /\.py$/i.test(clean)?clean:clean.replace(/\.(md|markdown|docx|xlsx|html|htm|csv|json|txt|dta|tex|do|r|python)$/i,"")+".py";
      }
      return F?F.ensureExtension(nm,fmt):String(nm||"Findex-交付文件."+fmt);
    };
    const compileTexIfNeeded=(text,fmt,nm)=>{
      if(fmt!=="tex"||!text)return text;
      if(/^\s*\\documentclass\b/.test(text))return text;
      if(F?.exportLatex){
        const title=String(a.title||String(nm||"").replace(/\.tex$/i,"")||"Research Manuscript");
        return F.exportLatex(text,{title,author:a.author,lang:a.lang});
      }
      return text;
    };
    const resolveRegModels=rawListIn=>{
      const reg=ctx?.modelRegistry;
      const lookup=id=>{
        if(!reg?.get)return null;
        const k=String(id||"").trim();
        return reg.get(k)||reg.get(k.toUpperCase())||null;
      };
      let list=rawListIn;
      if((list==null||(Array.isArray(list)&&!list.length))&&reg?.size)list=[...reg.values()].slice(-12);
      const out=[];
      if(Array.isArray(list)){
        for(const item of list){
          if(typeof item==="string"){const hit=lookup(item);if(hit)out.push(hit);}
          else if(item&&typeof item==="object")out.push(item);
        }
      }
      return out;
    };
    const compileReplicationIfNeeded=(text,fmt,nm)=>{
      if(!["do","r","py"].includes(fmt))return text;
      const shouldAuto=Boolean(a.autoReplication)||!text||text.trim().length<40;
      if(!shouldAuto||!F?.exportReplicationCode)return text;
      const lang=fmt==="do"?"stata":(fmt==="r"?"r":"python");
      const models=resolveRegModels(a.models??a.modelIds);
      const firstTbl=ctx?.tables?.size?[...ctx.tables.values()][0]?.name:null;
      const datasetName=String(a.datasetName||firstTbl||"analysis_panel.dta");
      const rep=F.exportReplicationCode({
        lang,
        title:String(a.title||String(nm||"").replace(/\.(do|r|py)$/i,"")||"Findex Replication Script"),
        datasetName,
        models,
        dataSteps:Array.isArray(ctx?.recipes)?ctx.recipes:[],
        ledger:ctx?.factLedger||null
      });
      const code=typeof rep==="string"
        ? rep
        : (rep?.code??rep?.[lang]??rep?.[fmt]??rep?.scripts?.[lang]??rep?.files?.[0]?.content??"");
      return code||text;
    };
    const rawBody=a.content??a.body??a.text??a.markdown;

    const normSheetObj=(s,idx)=>{
      const cols=Array.isArray(s.columns)&&s.columns.length
        ? s.columns.map(String)
        : (Array.isArray(s.rows)&&s.rows[0]&&typeof s.rows[0]==="object"&&!Array.isArray(s.rows[0])&&!("f" in s.rows[0]||"v" in s.rows[0])
          ? Object.keys(s.rows[0])
          : []);
      return {
        ...s,
        name:String(s.name||`Sheet${idx+1}`),
        columns:cols,
        rows:Array.isArray(s.rows)?s.rows:[]
      };
    };
    const buildFromModelWorkbook=mw=>{
      if(!mw||typeof mw!=="object"||!F?.buildModelSheets)return null;
      const built=F.buildModelSheets(mw.kind,mw.data??mw.result??mw);
      return Array.isArray(built)&&built.length?built.map(normSheetObj):null;
    };

    if(mode==="append"||mode==="replace"||mode==="replace_section"||mode==="patch"||mode==="apply_patch"){
      let handle=String(a.file||"").trim();
      let existing=handle&&ctx.getFile?.(handle);
      if(!existing&&ctx.files?.size){
        // Resolve by filename or latest file of matching format so append/replace/patch never fails on handle omission!
        const wantedFmt=a.format||a.name?detectFmt(a.format,a.name):"";
        const wantedName=a.name?ensureExt(a.name,wantedFmt||"md").toLowerCase():"";
        const entries=[...ctx.files.entries()];
        const byName=wantedName?entries.find(([,rec])=>String(rec?.meta?.name||"").toLowerCase()===wantedName):null;
        const byFmt=!byName&&wantedFmt?entries.slice().reverse().find(([,rec])=>rec?.meta?.format===wantedFmt):null;
        const fallback=!byName&&!byFmt&&entries.length===1?entries[0]:null;
        const picked=byName||byFmt||fallback;
        if(picked){handle=picked[0];existing=picked[1];}
      }
      if(!existing){
        if(mode==="replace_section"||mode==="patch"||mode==="apply_patch")throw Error(`write_file(mode:'${mode}') 找不到目标文件，请先确认文件句柄（如 F1）。`);
        // Graceful fallback: create instead of failing when target does not yet exist!
        mode="create";
      }else if(mode==="apply_patch"){
        const patchStr=String(a.patch??a.diff??rawBody??"");
        const prevContent=String(existing.payload?.content||"");
        if(!prevContent)throw Error(`目标文件 ${handle} 没有可修补的文本正文。`);
        const patched=applyUnifiedPatch(prevContent,patchStr);
        const nextContent=patched.content;
        const updated=await ctx.updateFile(handle,{
          ...(a.note?{provenance:String(a.note).slice(0,260)}:{}),
          chars:nextContent.length,
          lines:nextContent?nextContent.split(/\r?\n/).length:0
        },{...(existing.payload||{}),content:nextContent});
        const audit=runInlineAudit(nextContent,updated.format,ctx);
        return {
          file:handle,name:updated.name,format:updated.format,mode:"apply_patch",
          hunksApplied:patched.hunksApplied,matchTiers:patched.tiers,
          chars:updated.chars,lines:updated.lines,
          ...(audit?{audit}:{}),
          status:audit&&!audit.passed
            ?`已在 ${handle} 原子应用 ${patched.hunksApplied} 处 unified diff，但审计仍发现 ${audit.errorCount} 处瑕疵，请继续修补。`
            :(updated.chars>=3000
              ?`已在 ${handle} 原子应用 ${patched.hunksApplied} 处 unified diff（当前全文 ${updated.chars.toLocaleString()} 字，程序化审计通过）。请返回简明导读完成交付！`
              :`已在 ${handle} 原子应用 ${patched.hunksApplied} 处 unified diff。`)
        };
      }else if(mode==="patch"){
        const rawEdits=Array.isArray(a.edits)&&a.edits.length?a.edits:(a.oldText!=null||a.target!=null?[{oldText:a.oldText??a.target,newText:a.newText??a.replacement??""}]:[]);
        if(!rawEdits.length)throw Error("write_file(mode:'patch') 需要提供 edits:[{oldText, newText}] 或 oldText/newText。");
        let nextContent=String(existing.payload?.content||"");
        if(!nextContent)throw Error(`目标文件 ${handle} 没有可修补的文本正文。`);
        const normalizeWithMap=str=>{
          const chars=[],starts=[],ends=[];
          let i=0;const n=str.length;
          while(i<n){
            const ch=str[i];
            if(ch==="\r"&&str[i+1]==="\n"){chars.push("\n");starts.push(i);ends.push(i+2);i+=2;continue;}
            if(ch===" "||ch==="\t"){
              const s0=i;
              while(i<n&&(str[i]===" "||str[i]==="\t"))i++;
              const prev=chars.length?chars[chars.length-1]:"";
              const next=i<n?str[i]:"";
              if(prev===""||prev==="|"||prev==="\n"||next===""||next==="|"||next==="\n"||next==="\r")continue;
              chars.push(" ");starts.push(s0);ends.push(i);continue;
            }
            let mapped=ch;
            if(ch==="\u2212"||ch==="\u2013"||ch==="\u2014")mapped="-";
            else if(ch==="\u2018"||ch==="\u2019")mapped="'";
            else if(ch==="\u201C"||ch==="\u201D")mapped='"';
            chars.push(mapped);starts.push(i);ends.push(i+1);i++;
          }
          return {norm:chars.join(""),starts,ends};
        };
        const closestLinesHint=(text,needle)=>{
          const firstNonEmpty=String(needle||"").split(/\r?\n/).map(s=>s.trim()).find(Boolean)||"";
          const toks=[...new Set((firstNonEmpty.match(/[\u4e00-\u9fa5]{2,}|[A-Za-z0-9_.%-]{2,}/g)||[]).map(t=>t.toLowerCase()))].slice(0,12);
          if(!toks.length)return "";
          const lns=text.split(/\r?\n/);
          const scored=[];
          for(let i=0;i<lns.length;i++){
            const low=lns[i].toLowerCase();
            if(!low.trim())continue;
            let score=0;
            for(const tk of toks)if(low.includes(tk))score+=tk.length>=4?2:1;
            if(score>0)scored.push({line:i+1,score,text:lns[i].trim().slice(0,96)});
          }
          scored.sort((x,y)=>y.score-x.score||x.line-y.line);
          const top=scored.slice(0,2);
          return top.length?`（最相近行：${top.map(h=>`L${h.line}「${h.text}」`).join("；")}；可用 excerpt({file:'${handle}', search:'关键词'}) 读取原文精确行后再 patch）`:`（可用 excerpt({file:'${handle}', startLine:1, endLine:120}) 查看原文后再 patch）`;
        };
        const failed=[];
        let staged=nextContent;
        for(let idx=0;idx<rawEdits.length;idx++){
          const ed=rawEdits[idx];
          const oldStr=String(ed?.oldText??ed?.target??"");
          const newStr=String(ed?.newText??ed?.replacement??"");
          if(!oldStr){failed.push(`edits[${idx}] 缺少 oldText`);continue;}
          const firstIdx=staged.indexOf(oldStr);
          if(firstIdx>=0){
            const secondIdx=staged.indexOf(oldStr,firstIdx+oldStr.length);
            if(secondIdx>=0&&!ed.replaceAll){
              failed.push(`edits[${idx}] 片段「${oldStr.slice(0,48)}」在文件中出现多次，请增加前后文以确保唯一匹配（或设 replaceAll:true）`);
              continue;
            }
            staged=ed.replaceAll?staged.split(oldStr).join(newStr):(staged.slice(0,firstIdx)+newStr+staged.slice(firstIdx+oldStr.length));
            continue;
          }
          // Tolerant normalized unique fallback (spaces/tabs, Markdown table pipe padding, smart quotes & dashes −–—)
          const oldMap=normalizeWithMap(oldStr);
          if(oldMap.norm.length>=3){
            const stMap=normalizeWithMap(staged);
            const m1=stMap.norm.indexOf(oldMap.norm);
            if(m1>=0){
              const m2=stMap.norm.indexOf(oldMap.norm,m1+1);
              if(m2<0){
                const origStart=stMap.starts[m1];
                const origEnd=stMap.ends[m1+oldMap.norm.length-1];
                staged=staged.slice(0,origStart)+newStr+staged.slice(origEnd);
                continue;
              }
              if(ed.replaceAll){
                const spans=[];
                let pos=m1;
                while(pos>=0){
                  spans.push([stMap.starts[pos],stMap.ends[pos+oldMap.norm.length-1]]);
                  pos=stMap.norm.indexOf(oldMap.norm,pos+oldMap.norm.length);
                }
                for(let k=spans.length-1;k>=0;k--){
                  staged=staged.slice(0,spans[k][0])+newStr+staged.slice(spans[k][1]);
                }
                continue;
              }
              failed.push(`edits[${idx}] 空白/标点归一化后片段「${oldStr.slice(0,48)}」在文件中匹配多处，请增加前后文确保唯一匹配`);
              continue;
            }
          }
          failed.push(`edits[${idx}] 未在 ${handle} 中找到精确匹配片段「${oldStr.slice(0,48)}」${closestLinesHint(staged,oldStr)}`);
        }
        if(failed.length)throw Error("write_file(mode:'patch') 原子校验未通过，未修改原文件："+failed.join("；"));
        nextContent=staged;
        const updated=await ctx.updateFile(handle,{
          ...(a.note?{provenance:String(a.note).slice(0,260)}:{}),
          chars:nextContent.length,
          lines:nextContent?nextContent.split(/\r?\n/).length:0
        },{...(existing.payload||{}),content:nextContent});
        const audit=runInlineAudit(nextContent,updated.format,ctx);
        return {
          file:handle,name:updated.name,format:updated.format,mode:"patch",
          appliedEdits:rawEdits.length,chars:updated.chars,lines:updated.lines,
          ...(audit?{audit}:{}),
          status:audit&&!audit.passed
            ?`已在 ${handle} 精准应用 ${rawEdits.length} 处 patch，但程序化审计仍发现 ${audit.errorCount} 处瑕疵，请继续用 mode:'patch' 修补后交付。`
            :(updated.chars>=3000
              ?`已在 ${handle} 精准应用 ${rawEdits.length} 处 patch（当前全文 ${updated.chars.toLocaleString()} 字，程序化审计通过）。请立即用 300–600 字简明导读 + headline/kpis 返回最终 answer 完成交付！`
              :`已在 ${handle} 精准应用 ${rawEdits.length} 处 patch。`)
        };
      }else if(mode==="replace_section"){
        const headingRaw=String(a.heading??a.section??a.targetHeading??"").trim();
        const chunk=rawBody!=null?(typeof rawBody==="string"?rawBody:JSON.stringify(rawBody,null,2)):"";
        if(!headingRaw||!chunk.trim())throw Error("write_file(mode:'replace_section') 需要提供 heading（如 '## 章节标题'）与替换后的 content。");
        const prevContent=String(existing.payload?.content||"");
        const lines=prevContent.split(/\r?\n/);
        const allH=extractMdHeadings(prevContent);
        const targetNorm=headingRaw.replace(/^#{1,6}\s*/,"").replace(/[*`[\]]/g,"").replace(/\s+/g," ").trim().toLowerCase();
        let hit=allH.find(h=>h.norm===targetNorm);
        if(!hit)hit=allH.find(h=>h.norm.includes(targetNorm)||targetNorm.includes(h.norm));
        if(!hit){
          const avail=allH.slice(0,12).map(h=>h.raw).join(" | ");
          throw Error(`在 ${handle} 中未找到标题「${headingRaw}」。文件现有标题：${avail||"（无 Markdown 标题）"}`);
        }
        const nextBoundary=allH.find(h=>h.line>hit.line&&h.level<=hit.level);
        const endLine=nextBoundary?nextBoundary.line:lines.length;
        const replacementText=/^\s*#{1,6}\s+/.test(chunk)?chunk.trimEnd():(lines[hit.line]+"\n\n"+chunk.trim());
        const nextLines=[...lines.slice(0,hit.line),...replacementText.split(/\r?\n/),...(endLine<lines.length?["",...lines.slice(endLine)]:[])];
        const nextContent=nextLines.join("\n").replace(/\n{4,}/g,"\n\n\n");
        const updated=await ctx.updateFile(handle,{
          ...(a.note?{provenance:String(a.note).slice(0,260)}:{}),
          chars:nextContent.length,
          lines:nextContent?nextContent.split(/\r?\n/).length:0
        },{...(existing.payload||{}),content:nextContent});
        const audit=runInlineAudit(nextContent,updated.format,ctx);
        return {
          file:handle,name:updated.name,format:updated.format,mode:"replace_section",
          replacedHeading:hit.raw,chars:updated.chars,lines:updated.lines,
          ...(audit?{audit}:{}),
          status:updated.chars>=3000
            ?`已在 ${handle} 中精准替换章节「${hit.raw}」（当前全文 ${updated.chars.toLocaleString()} 字）。若修订已全部完成，请立即用 300–600 字简明导读返回最终 answer 快速收尾！`
            :`已在 ${handle} 中精准替换章节「${hit.raw}」。`
        };
      }else{
        const hasExplicitFmtEarly=mode==="replace"&&(Boolean(a.format)||(Boolean(a.name)&&/\.[a-z0-9]+$/i.test(a.name)));
        const nextFormatEarly=hasExplicitFmtEarly?detectFmt(a.format,a.name):existing.meta.format;
        let chunk=rawBody!=null?(typeof rawBody==="string"?rawBody:JSON.stringify(rawBody,null,2)):"";
        if(mode==="replace"&&["do","r","py"].includes(nextFormatEarly)){
          chunk=compileReplicationIfNeeded(chunk,nextFormatEarly,a.name||existing.meta.name);
        }
        let nextSheets=existing.payload?.sheets||null;
        if(a.modelWorkbook){
          const mwSheets=buildFromModelWorkbook(a.modelWorkbook);
          if(mwSheets)nextSheets=mode==="append"&&nextSheets?[...nextSheets,...mwSheets]:mwSheets;
        }else if(Array.isArray(a.sheets)&&a.sheets.length){
          const normIn=a.sheets.filter(s=>s&&(Array.isArray(s.columns)&&s.columns.length||Array.isArray(s.rows)&&s.rows.length)).map(normSheetObj);
          nextSheets=mode==="append"&&nextSheets?[...nextSheets,...normIn]:normIn;
        }
        if(!chunk&&!nextSheets&&!Array.isArray(a.tables))throw Error("write_file 需要提供 content、sheets、modelWorkbook 或 tables。");
        let nextContent=existing.payload?.content||"";
        if(chunk){
          if(mode==="append"){
            if(nextContent.length>=200){
              const existH=extractMdHeadings(nextContent);
              const newH=extractMdHeadings(chunk);
              const existH1=existH.some(h=>h.level===1);
              const existH2Set=new Set(existH.filter(h=>h.level===2).map(h=>h.norm));
              const dupH1=existH1&&newH.some(h=>h.level===1);
              const dupH2s=newH.filter(h=>h.level===2&&existH2Set.has(h.norm));
              const firstLine=chunk.trimStart().split(/\r?\n/)[0]||"";
              const firstH2M=/^##\s+(.+?)\s*#*$/.exec(firstLine.trim());
              const firstH2Norm=firstH2M?firstH2M[1].replace(/[*`[\]]/g,"").replace(/\s+/g," ").trim().toLowerCase():"";
              const startsWithDupH2=Boolean(firstH2Norm&&existH2Set.has(firstH2Norm)&&chunk.trim().length>200);
              if(dupH1||dupH2s.length>=2||startsWithDupH2){
                const dupNames=[...(dupH1?newH.filter(h=>h.level===1).map(h=>h.raw):[]),...dupH2s.map(h=>h.raw)].slice(0,4).join("、");
                throw Error(`重复追加拦截：检测到追加内容重新输出了 ${handle} 中已存在的标题（${dupNames}），为防止同一文件内堆叠多份重复/矛盾草稿，已拒绝 append。若需修改已有章节请改用 mode:'replace_section'（传入 heading 与新正文）或 mode:'replace'；若全部章节均已完整写入 ${handle}（当前 ${nextContent.length.toLocaleString()} 字），请立即返回 300–600 字简明导读作为最终 answer！`);
              }
            }
            const sep=nextContent&&!nextContent.endsWith("\n")&&!chunk.startsWith("\n")?"\n\n":"";
            nextContent=nextContent+sep+chunk;
          }else{
            nextContent=chunk;
          }
        }
        const hasExplicitFmt=mode==="replace"&&(Boolean(a.format)||(Boolean(a.name)&&/\.[a-z0-9]+$/i.test(a.name)));
        const nextFormat=hasExplicitFmt?detectFmt(a.format,a.name):existing.meta.format;
        const baseNameForExt=a.name||(hasExplicitFmt&&nextFormat!==existing.meta.format?existing.meta.name.replace(/\.[a-z0-9]+$/i,""):existing.meta.name);
        const nextName=(a.name||nextFormat!==existing.meta.format)?ensureExt(baseNameForExt,nextFormat):existing.meta.name;
        if(mode==="replace"&&nextFormat==="tex"&&nextContent)nextContent=compileTexIfNeeded(nextContent,nextFormat,nextName);
        const updated=await ctx.updateFile(handle,{
          name:nextName,
          ...(nextFormat!==existing.meta.format?{format:nextFormat}:{}),
          ...(a.note?{provenance:String(a.note).slice(0,260)}:{}),
          ...(a.stage?{stage:String(a.stage).slice(0,60)}:{}),
          ...(a.role?{role:a.role}:{}),
          chars:nextContent.length,
          lines:nextContent?nextContent.split(/\r?\n/).length:0,
          ...(nextSheets?{sheetsCount:nextSheets.length,rowsCount:nextSheets.reduce((n,s)=>n+(s.rows?.length||0),0)}:{}),
        },{content:nextContent,...(nextSheets?{sheets:nextSheets}:{})});
        const audit=runInlineAudit(nextContent,updated.format,ctx);
        return {
          file:handle,name:updated.name,format:updated.format,mode,
          appendedChars:mode==="append"?chunk.length:undefined,
          chars:updated.chars,lines:updated.lines,
          ...(updated.sheetsCount?{sheetsCount:updated.sheetsCount,rowsCount:updated.rowsCount}:{}),
          ...(audit&&!audit.passed?{audit}:{}),
          status:audit&&!audit.passed
            ?`已更新 ${handle}（累计 ${updated.chars.toLocaleString()} 字），但程序化审计检测到 ${audit.errorCount} 处瑕疵（见 audit.errors），请先用 write_file(file:'${handle}', mode:'patch', edits:[...]) 精准修补！`
            :(updated.chars>=3000
              ?`已更新右侧工作区文件栏（累计 ${updated.chars.toLocaleString()} 字）。若完整正文已全部写完，请立即用 300–600 字简明导读 + headline/kpis 返回最终 answer 快速收尾，严禁在 answer.text 或 document 中重复复述数万字全文，也勿继续调用多余工具；若仍有未写章节再继续 append。`
              :"已更新右侧工作区文件栏中的文件，用户可直接预览或下载。")
        };
      }
    }

    // mode === "create"
    const format=detectFmt(a.format,a.name);
    const name=ensureExt(a.name||("Findex-交付文件."+format),format);
    let content=rawBody!=null?(typeof rawBody==="string"?rawBody:JSON.stringify(rawBody,null,2)):"";
    let sheets=null;
    const parents=Array.isArray(a.parents)?a.parents.map(String):[];

    if(a.modelWorkbook){
      sheets=buildFromModelWorkbook(a.modelWorkbook);
      if(!sheets)throw Error("write_file.modelWorkbook 无法构建公式工作表（请确认 kind 为 threeStatement/dcf/capitalBudgeting/lbo/ma/footballField/comps/sotp 且 data 有效）。");
    }else if(Array.isArray(a.tables)&&a.tables.length){
      sheets=[];
      for(const tid of a.tables.slice(0,12)){
        const entry=tableOf(ctx,tid);
        if(!parents.includes(tid))parents.push(tid);
        const ds=await FinStore.read(entry,{signal:ctx.signal});
        sheets.push({name:entry.name.replace(/\.(csv|dta|xlsx|json|tsv)$/i,"").slice(0,28)||tid,columns:ds.columns,rows:ds.rows});
      }
      if(format==="json"&&!content){
        content=JSON.stringify(sheets.length===1?sheets[0].rows:Object.fromEntries(sheets.map(s=>[s.name,s.rows])),null,2);
      }
    }else if(Array.isArray(a.sheets)&&a.sheets.length){
      sheets=a.sheets.filter(s=>s&&(Array.isArray(s.columns)&&s.columns.length||Array.isArray(s.rows)&&s.rows.length)).map(normSheetObj);
    }

    if(["do","r","py"].includes(format))content=compileReplicationIfNeeded(content,format,name);
    if(!content&&!sheets?.length)throw Error("write_file 创建文件时必须提供 content、sheets、modelWorkbook 或 tables。");
    if(format==="tex"&&content)content=compileTexIfNeeded(content,format,name);
    if(format==="xlsx"&&!sheets?.length){
      // Try parsing markdown table or CSV from content into a sheet automatically!
      const parsed=parseContentToSheet(content,name);
      if(!parsed)throw Error("生成 Excel (.xlsx) 请提供 sheets、tables 或含表头的 Markdown/CSV 表格内容。");
      sheets=[parsed];
    }
    if(format==="dta"&&!sheets?.length)throw Error("生成 Stata (.dta) 请提供 tables 或 sheets。");

    const rowsCount=sheets?sheets.reduce((n,s)=>n+(s.rows?.length||0),0):0;
    const defaultProv=sheets
      ?`包含 ${sheets.length} 个工作表（共 ${rowsCount.toLocaleString()} 行）的 ${format.toUpperCase()} 交付文件`
      :`生成的 ${format.toUpperCase()} 交付文件（${content.length.toLocaleString()} 字）`;
    const created=await ctx.addFile({
      name,format,stage:a.stage||"03 交付文件与文稿",role:a.role||"primary",
      parents,provenance:String(a.note||defaultProv).slice(0,260),
      chars:content.length,lines:content?content.split(/\r?\n/).length:0,
      ...(sheets?{sheetsCount:sheets.length,rowsCount}:{}),
    },{content,...(sheets?{sheets}:{})});

    const audit=runInlineAudit(content,created.format,ctx);
    return {
      file:created.id,name:created.name,format:created.format,mode:"create",
      chars:created.chars,lines:created.lines,
      ...(created.sheetsCount?{sheetsCount:created.sheetsCount,rowsCount:created.rowsCount}:{}),
      ...(audit&&!audit.passed?{audit}:{}),
      status:audit&&!audit.passed
        ?`已创建 ${created.id}（${created.chars.toLocaleString()} 字），但程序化审计检测到 ${audit.errorCount} 处瑕疵（见 audit.errors），请立即用 write_file(file:'${created.id}', mode:'patch', edits:[...]) 精准修补！`
        :(created.chars>=3000
          ?`已创建并显示在右侧工作区文件栏（${created.chars.toLocaleString()} 字）。若完整正文已全部写完，请立即用 300–600 字简明导读 + headline/kpis 返回最终 answer 快速收尾，严禁在 answer.text 或 document 中重复复述全文；若仍有后续章节可继续 mode:'append' 传入 file:'${created.id}' 分段追加。`
          :"已创建并显示在右侧工作区文件栏，长文档可继续用 mode:'append' 传入 file:'"+created.id+"' 分段追加。")
    };
  }

  function parseContentToSheet(content,name){
    const lines=String(content||"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    const mdRows=lines.filter(l=>/^\|.+\|$/.test(l)&&!/^\|\s*[:\-| ]+\|$/.test(l));
    if(mdRows.length>=2){
      const parsed=mdRows.map(l=>l.replace(/^\||\|$/g,"").split("|").map(c=>c.trim()));
      return {name:name.replace(/\.xlsx$/i,"").slice(0,28)||"Sheet1",columns:parsed[0],rows:parsed.slice(1)};
    }
    if(lines.length>=2&&lines[0].includes(",")){
      try{
        const ds=FinData.parseDelimitedText?null:null;
        void ds;
        const rows=lines.map(l=>l.split(",").map(c=>c.trim().replace(/^"|"$/g,"")));
        if(rows[0].length>=2)return {name:name.replace(/\.xlsx$/i,"").slice(0,28)||"Sheet1",columns:rows[0],rows:rows.slice(1)};
      }catch{}
    }
    return null;
  }

  async function registerWorkspaceTable(ctx,name,columns,rows,meta={}){
    const cleanName=String(name||"derived_table").slice(0,100);
    const cols=Array.isArray(columns)?columns.map(String):[];
    const rs=Array.isArray(rows)?rows:[];
    if(!cols.length||!rs.length)return null;
    if(globalThis.FinStore?.fromDataset&&typeof ctx?.add==="function"){
      const saved=await FinStore.fromDataset(cleanName,{columns:cols,rows:rs},{signal:ctx.signal});
      const id=ctx.add(saved,{
        kind:meta.kind||"derived",
        stage:meta.stage||"02 衍生与抽取表",
        role:meta.role||"artifact",
        parents:Array.isArray(meta.parents)?meta.parents:[],
        cols:cols.length,
        provenance:String(meta.provenance||cleanName).slice(0,260)
      });
      return {id,name:cleanName,rows:rs.length,columns:cols.length};
    }
    if(ctx?.tables&&typeof ctx.tables.set==="function"){
      let nextN=1;
      for(const k of ctx.tables.keys()){const m=/^T(\d+)$/i.exec(String(k));if(m)nextN=Math.max(nextN,Number(m[1])+1);}
      const id=`T${nextN}`;
      const entry={id,name:cleanName,columns:cols,rows:rs,rowCount:rs.length,meta};
      if(typeof ctx.add==="function"){
        const assigned=ctx.add(entry,meta)||id;
        return {id:assigned,name:cleanName,rows:rs.length,columns:cols.length};
      }
      ctx.tables.set(id,entry);
      return {id,name:cleanName,rows:rs.length,columns:cols.length};
    }
    return null;
  }

  function archiveToOutputStore(ctx,toolName,rawObj,hint=""){
    if(!ctx||typeof ctx!=="object")return null;
    const raw=typeof rawObj==="string"?rawObj:JSON.stringify(rawObj,null,2);
    if(typeof ctx.archiveOutput==="function"){
      const res=ctx.archiveOutput(toolName,raw,{hint:String(hint||"").slice(0,120)});
      return typeof res==="string"?res:(res?.id||null);
    }
    const store=ctx.outputStore||ctx.outputsStore||(ctx.outputStore=Object.create(null));
    const isMap=typeof store.set==="function"&&typeof store.get==="function";
    const curKeys=isMap?[...store.keys()]:Object.keys(store);
    let maxN=0;
    for(const k of curKeys){const m=/^\$out_(\d+)$/i.exec(k);if(m)maxN=Math.max(maxN,Number(m[1]));}
    const handle=`$out_${maxN+1}`;
    const rec={id:handle,tool:toolName,hint:String(hint||"").slice(0,120),raw,chars:raw.length,lines:raw.split(/\r?\n/).length,createdAt:Date.now()};
    if(isMap)store.set(handle,rec);
    else store[handle]=rec;
    if(Array.isArray(ctx.outputIndex))ctx.outputIndex.push({id:handle,tool:toolName,chars:rec.chars,hint:rec.hint});
    return handle;
  }

  function canonicalUrl(u){
    const raw=String(u||"").trim();
    if(!raw)return "";
    try{
      const p=new URL(raw);
      for(const k of [...p.searchParams.keys()]){
        if(/^(?:utm_|spm|from|fbclid|gclid|ref|source|ved|ei|sa|usg)/i.test(k))p.searchParams.delete(k);
      }
      p.hash="";
      return (p.origin+p.pathname.replace(/\/+$/,"")+(p.search||"")).toLowerCase();
    }catch{return raw.toLowerCase();}
  }

  function authorityOf(url,channel=""){
    const u=String(url||"").toLowerCase();
    const ch=String(channel||"").toLowerCase();
    if(/(?:sec\.gov|cninfo\.com\.cn|treasury\.gov|chinabond\.com\.cn|chinamoney\.com\.cn|stats\.gov\.cn|pbc\.gov\.cn|fred\.stlouisfed\.org|worldbank\.org|nasdaq\.com|hkexnews\.hk|federalreserve\.gov|imf\.org|bis\.org)/.test(u)||ch==="filings"||ch==="yield_curves"||ch==="macro"){
      return {tier:"official",score:40};
    }
    if(/(?:doi\.org|arxiv\.org|openalex\.org|crossref\.org|pdf\.dfcfw\.com|eastmoney\.com\/report)/.test(u)||ch==="papers"||ch==="consensus"){
      return {tier:"academic_broker",score:26};
    }
    if(/(?:sina\.com\.cn|eastmoney\.com|wallstreetcn|awtmt\.com|reuters\.com|bloomberg\.com|wsj\.com|ft\.com|cnbc\.com|finance\.yahoo\.com|news\.google\.com)/.test(u)||ch==="news"){
      return {tier:"wire",score:16};
    }
    return {tier:"web",score:8};
  }

  function jaccardTokens(a,b){
    const tok=s=>new Set((String(s||"").toLowerCase().match(/[\u4e00-\u9fa5]{2}|[a-z0-9]{2,}/g)||[]));
    const sa=tok(a),sb=tok(b);
    if(!sa.size||!sb.size)return 0;
    let inter=0;
    for(const t of sa)if(sb.has(t))inter++;
    return inter/(sa.size+sb.size-inter);
  }

  async function loadObjRows(a,ctx){
    if(Array.isArray(a.rows)&&a.rows.length){
      const cols=a.rows[0]&&typeof a.rows[0]==="object"&&!Array.isArray(a.rows[0])?Object.keys(a.rows[0]):[];
      return {inputName:"inline",ds:{columns:cols,rows:a.rows},objRows:a.rows};
    }
    if(a.table){
      const tEntry=tableOf(ctx,a.table);
      const raw=await FinStore.read(tEntry,{signal:ctx.signal});
      const objRows=raw.rows.map(r=>Array.isArray(r)?Object.fromEntries(raw.columns.map((c,i)=>[c,r[i]])):{...r});
      return {inputName:tEntry.name,ds:{columns:[...raw.columns],rows:objRows},objRows};
    }
    return {inputName:"inline",ds:null,objRows:null};
  }

  function registerModelIfRaw(ctx,modelTag,a,res){
    if(!ctx?.modelRegistry||typeof ctx.registerModel==="function"||!res||res.estimable===false)return;
    const mEntry=Array.isArray(res.models)&&res.models[0]?res.models[0]:res;
    const mid="M"+(ctx.modelRegistry.size+1);
    ctx.modelRegistry.set(mid,{
      id:mid,
      label:mEntry.label||`${modelTag.toUpperCase()}(${a.y||""})`,
      model:mEntry.model||modelTag,
      y:a.y||mEntry.y||"",
      x:a.x||mEntry.x,
      ...mEntry
    });
    res.modelId=mid;
  }

  function normalizeXList(a){
    const xIn=a.x??a.controls;
    const xArr=Array.isArray(xIn)?xIn.map(String).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
    const ctrls=Array.isArray(a.controls)&&a.x!=null?a.controls.map(String).filter(Boolean):[];
    return {xArr,ctrls,rhs:[...new Set([...xArr,...ctrls])]};
  }

  async function execute(name,a,ctx){
    ctx.signal.throwIfAborted();
    if(!a||typeof a!=="object"||Array.isArray(a))throw Error("工具参数需为对象。");
    switch(name){
      case "method": {
        if(!Array.isArray(a.names)||!a.names.length||a.names.some(k=>!Object.hasOwn(methods,k)))throw Error("未知方法。");
        return a.names.map(k=>methods[k]);
      }
      case "skill": {
        if(!globalThis.FinSkills)throw Error("专业技能库 FinSkills 未加载。");
        const detail=a.detail==="summary"?"summary":"full";
        const rawIds=Array.isArray(a.ids)?a.ids:(Array.isArray(a.names)?a.names:null);
        const singleId=a.id??a.name;
        if(a.list||(!rawIds?.length&&!singleId)){
          return {catalog:FinSkills.listCatalog(a.domain)};
        }
        if(rawIds?.length){
          const skills=FinSkills.getSkill(rawIds,detail);
          if(!skills.length)throw Error("未找到匹配技能，可用技能："+FinSkills.listCatalog().map(s=>s.id).join("、"));
          return {skills};
        }
        const found=FinSkills.getSkill(singleId,detail);
        if(!found)throw Error(`未找到技能「${singleId}」，可用技能：${FinSkills.listCatalog().map(s=>s.id).join("、")}`);
        return found;
      }
      case "calculate":{
        if(Array.isArray(a.expressions)&&a.expressions.length){
          if(a.expressions.length>256)throw Error("calculate.expressions 单次最多批量计算 256 条算式。");
          const results=a.expressions.map((item,idx)=>{
            const exprStr=typeof item==="object"&&item!==null?(item.expression??item.expr??""):String(item??"");
            const label=typeof item==="object"&&item!==null&&item.label?String(item.label):`#${idx+1}`;
            try{return {label,expression:exprStr,value:calc(exprStr)};}
            catch(err){return {label,expression:exprStr,error:err.message};}
          });
          return {batch:true,count:results.length,results};
        }
        const expr=a.expression??a.expr;
        return {expression:expr,value:calc(expr)};
      }
      case "finance":return financeCalc(a);
      case "run_script":{
        const SB=globalThis.FinSandbox||globalThis.FinDeskSandbox;
        if(!SB?.runScript)throw Error("隔离沙盒引擎 FinSandbox 未加载。");
        const sbRes=await SB.runScript(a.code,ctx,{
          params:a.params,
          tables:a.tables,
          seed:a.seed,
          timeoutMs:a.timeoutMs,
          signal:ctx.signal
        });
        const registeredTables=[];
        if(sbRes.ok&&Array.isArray(sbRes.emittedTables)&&sbRes.emittedTables.length){
          for(const tb of sbRes.emittedTables){
            const reg=await registerWorkspaceTable(ctx,tb.name,tb.columns,tb.rows,{
              kind:"script",stage:a.stage||"02 沙盒计算与衍生表",role:"artifact",
              parents:Array.isArray(a.tables)?a.tables:[],
              provenance:`run_script(${String(a.purpose||sbRes.scriptHash).slice(0,80)}) 产出表`
            });
            if(reg)registeredTables.push(reg);
          }
        }
        if(sbRes.ok&&Array.isArray(ctx?.recipes)){
          ctx.recipes.push({
            type:"run_script",
            purpose:String(a.purpose||"").slice(0,180),
            scriptHash:sbRes.scriptHash,
            tables:Array.isArray(a.tables)?a.tables:[],
            code:String(a.code||"").slice(0,3200),
            emittedTables:registeredTables.map(t=>({id:t.id,name:t.name,rows:t.rows,cols:t.cols,columns:t.columns})),
            emittedFacts:sbRes.emittedFacts||null
          });
        }
        return {
          ok:sbRes.ok,
          purpose:String(a.purpose||"").slice(0,180),
          scriptHash:sbRes.scriptHash,
          elapsedMs:sbRes.elapsedMs,
          runtime:sbRes.runtime,
          result:sbRes.result,
          stdout:sbRes.stdout,
          logs:sbRes.logs,
          emittedTables:registeredTables,
          emittedCharts:sbRes.emittedCharts,
          emittedFacts:sbRes.emittedFacts,
          ...(sbRes.error?{error:sbRes.error}:{})
        };
      }
      case "plan":case "update_plan":{
        const validSt=s=>{
          const low=String(s||"pending").toLowerCase().trim();
          if(["done","completed","complete","finished","ok"].includes(low))return "done";
          if(["in_progress","in-progress","running","working","active"].includes(low))return "in_progress";
          return "pending";
        };
        const prev=ctx.getPlan?.()||ctx.plan||null;
        let items;
        if(Array.isArray(a.steps)&&a.steps.length){
          items=a.steps.slice(0,24).map((st,idx)=>({
            id:String(st?.id||`S${idx+1}`).trim().slice(0,24),
            title:String(st?.step??st?.title??st?.name??`步骤 ${idx+1}`).trim().slice(0,120),
            status:validSt(st?.status),
            ...(st?.note?{note:String(st.note).trim().slice(0,140)}:{})
          }));
        }else if(Array.isArray(a.items)&&a.items.length){
          items=a.items.slice(0,24).map((it,idx)=>({
            id:String(it?.id||`S${idx+1}`).trim().slice(0,24),
            title:String(it?.title||it?.step||it?.name||`步骤 ${idx+1}`).trim().slice(0,120),
            status:validSt(it?.status),
            ...(it?.note?{note:String(it.note).trim().slice(0,140)}:{})
          }));
        }else if(Array.isArray(a.updates)&&a.updates.length&&prev?.items?.length){
          const byId=new Map(prev.items.map(x=>[x.id,{...x}]));
          for(const u of a.updates){
            const id=String(u?.id||"").trim();
            if(!id)continue;
            const cur=byId.get(id)||{id,title:String(u?.title||u?.step||id).slice(0,120),status:"pending"};
            if(u.title||u.step)cur.title=String(u.title||u.step).trim().slice(0,120);
            if(u.status!=null)cur.status=validSt(u.status);
            if(u.note!=null)cur.note=String(u.note).trim().slice(0,140);
            byId.set(id,cur);
          }
          items=[...byId.values()].slice(0,24);
        }else throw Error(`${name} 需要 steps:[{step,status}]、items:[{id,title,status,note?}] 或 updates:[{id,status,note?}]。`);
        const explanation=a.explanation?String(a.explanation).trim().slice(0,240):undefined;
        const planObj={
          title:String(a.title||prev?.title||"研究执行清单").trim().slice(0,60),
          ...(explanation?{explanation}:{}),
          items,
          steps:items.map(it=>({id:it.id,step:it.title,status:it.status==="done"?"completed":it.status,...(it.note?{note:it.note}:{})}))
        };
        ctx.plan=planObj;
        ctx.setPlan?.(planObj);
        const doneCount=items.filter(x=>x.status==="done").length;
        return {
          title:planObj.title,
          ...(explanation?{explanation}:{}),
          total:items.length,done:doneCount,remaining:items.length-doneCount,
          items,steps:planObj.steps
        };
      }
      case "market_intel":{
        if(!FinMarket?.getMarketIntel)throw Error("市场情报模块不可用。");
        const syms=Array.isArray(a.symbols)&&a.symbols.length?a.symbols.slice(0,4):(a.symbol?[a.symbol]:[]);
        if(!syms.length)throw Error("market_intel 需要 symbol 或 symbols（1–4 只标的）。");
        const include=Array.isArray(a.include)?a.include:null;
        const items=await Promise.all(syms.map(async sym=>{
          const x=resolve(sym)||(FinMarket.resolveAny?await FinMarket.resolveAny(sym):null);
          ctx.signal.throwIfAborted();
          if(!x)return {symbol:sym,error:"未在公开证券名录中匹配到该标的"};
          const d=await FinMarket.getMarketIntel(x,include);
          ctx.signal.throwIfAborted();
          return d||{symbol:x.code||sym,name:x.name,error:"暂未获取到该标的的市场情报数据"};
        }));
        return items.length===1&&!Array.isArray(a.symbols)?items[0]:{liveApi:true,items};
      }
      case "web_search":{
        if(!FinMarket?.webSearch)throw Error("联网搜索模块不可用。");
        return await FinMarket.webSearch(a.query,a.count??6,a.site??"",{scope:a.scope,provider:a.provider,byokKeys:a.byokKeys});
      }
      case "news_wire":{
        if(FinMarket?.newsWire){
          return await FinMarket.newsWire({query:a.query??"",market:a.market||"all",channels:a.channels,count:a.count??10});
        }
        if(FinMarket?.webSearch&&a.query){
          return await FinMarket.webSearch(a.query,a.count??8,"",{scope:"news"});
        }
        throw Error("实时快讯模块 FinMarket.newsWire 不可用。");
      }
      case "filings":{
        if(!FinMarket?.filings)throw Error("官方公告与 SEC 财报检索模块 FinMarket.filings 不可用。");
        const rFil=await FinMarket.filings({
          symbol:a.symbol,query:a.query,market:a.market||"all",
          category:a.category||a.type||"all",from:a.from,to:a.to,
          count:a.count??8,
          section:a.section||a.extractSection?.section,
          url:a.url||a.extractSection?.url,
          extractSection:a.extractSection
        });
        if(typeof location!=="undefined"&&location.protocol==="file:"&&!(rFil?.items?.length||rFil?.filings?.length)){
          return {...(rFil||{}),offlineGatewayHint:"当前为 file:// 纯离线单文件模式（浏览器同源策略限制直连交易所公告接口）；如需免密拉取实时公告请在源码目录运行 npm start 启动本机网关 (http://127.0.0.1:4173)。"};
        }
        return rFil;
      }
      case "consensus":{
        if(!FinMarket?.analystConsensus)throw Error("分析师一致预期与研报模块 FinMarket.analystConsensus 不可用。");
        const rCon=await FinMarket.analystConsensus({
          symbol:a.symbol,scope:a.scope||a.include||"stock",
          count:a.count??8,reportInfoCode:a.reportInfoCode
        });
        if(typeof location!=="undefined"&&location.protocol==="file:"&&!rCon?.targetPrice&&!rCon?.recentReports?.length){
          return {...(rCon||{}),offlineGatewayHint:"当前为 file:// 纯离线单文件模式；如需实时拉取卖方一致预期与研报请在源码目录运行 npm start 启动本机网关。"};
        }
        return rCon;
      }
      case "yield_curves":case "yield_curve":{
        if(!FinMarket?.yieldCurves)throw Error("实时收益率曲线模块 FinMarket.yieldCurves 不可用。");
        const rYc=await FinMarket.yieldCurves({
          market:a.market||"both",
          includeCredit:a.includeCredit!==false,
          includeMoneyMarket:a.includeMoneyMarket!==false,
          days:a.days??5
        });
        if(typeof location!=="undefined"&&location.protocol==="file:"&&!rYc?.us?.tenors?.length&&!rYc?.cn?.tenors?.length&&!rYc?.instruments?.length){
          return {...(rYc||{}),offlineGatewayHint:"当前为 file:// 纯离线单文件模式；如需实时拉取中美主权及信用收益率曲线请在源码目录运行 npm start 启动本机网关。"};
        }
        return rYc;
      }
      case "fetch_url":{
        if(!FinMarket?.fetchUrl)throw Error("网页抓取模块不可用。");
        const res=await FinMarket.fetchUrl(a.url,a.maxChars??6000,{
          offset:a.offset??0,search:a.search??"",
          mode:a.mode||"auto",allowJinaFallback:Boolean(a.allowJinaFallback)
        });
        const rawTables=Array.isArray(res?.extractedTables)?res.extractedTables:(Array.isArray(res?.tables)?res.tables:[]);
        const registeredTables=[];
        if(a.registerTables!==false&&rawTables.length){
          const hostTag=(()=>{try{return new URL(a.url).hostname.replace(/^www\./,"").slice(0,24);}catch{return "web";}})();
          for(let i=0;i<rawTables.length&&registeredTables.length<5;i++){
            const tb=rawTables[i];
            const cols=Array.isArray(tb?.headers)&&tb.headers.length?tb.headers:(Array.isArray(tb?.columns)?tb.columns:[]);
            const rows=Array.isArray(tb?.rows)?tb.rows:[];
            if(cols.length>=2&&rows.length>=1){
              const tName=String(tb.title||tb.caption||`${hostTag}_table_${i+1}`).slice(0,80);
              const reg=await registerWorkspaceTable(ctx,tName,cols,rows,{
                kind:"web_table",stage:"01 网页抽取表格",role:"raw",
                provenance:`fetch_url(${String(a.url||"").slice(0,140)}) 自动提取表格 #${i+1}`
              });
              if(reg)registeredTables.push(reg);
            }
          }
        }
        return registeredTables.length?{...res,registeredTables}:res;
      }
      case "research_fanout":{
        const rawQueries=Array.isArray(a.queries)?a.queries:[];
        if(!rawQueries.length)throw Error("research_fanout 需要非空 queries 数组（1–8 条并行子查询）。");
        const maxQ=Math.max(1,Math.min(8,Math.trunc(Number(a.maxQueries)||8)));
        const queries=rawQueries.slice(0,maxQ);
        const deepReadTop=Math.max(0,Math.min(3,Math.trunc(Number(a.deepReadTop??a.fetchTopUrls)||0)));
        const dedupe=a.dedupe!==false;
        const focusKws=(Array.isArray(a.focusKeywords)?a.focusKeywords:[]).map(s=>String(s||"").trim().toLowerCase()).filter(Boolean);
        const qTimeoutMs=Math.max(2000,Math.min(20000,Math.trunc(Number(a.timeoutMs)||10000)));

        const runOneChannel=async (qObj)=>{
          const ch=String(qObj?.channel||"web").toLowerCase().trim();
          const qText=String(qObj?.q??qObj?.query??qObj?.symbol??qObj?.url??"").trim();
          const limit=Math.max(1,Math.min(8,Math.trunc(Number(qObj?.limit??qObj?.count)||4)));
          const runWithTimeout=p=>{
            let tm;
            return Promise.race([
              Promise.resolve(p).finally(()=>{if(tm)clearTimeout(tm);}),
              new Promise((_,rej)=>{tm=setTimeout(()=>rej(new Error(`频道 ${ch} 查询超时(>${qTimeoutMs}ms)`)),qTimeoutMs);})
            ]);
          };
          if(ch==="news"){
            if(FinMarket?.newsWire)return await runWithTimeout(execute("news_wire",{query:qText,market:qObj.market||"all",count:limit},ctx));
            return await runWithTimeout(execute("web_search",{query:qText,count:limit,scope:"news"},ctx));
          }
          if(ch==="filings"){
            if(FinMarket?.filings)return await runWithTimeout(execute("filings",{symbol:qObj.symbol||(/^(?:\d{6}|[A-Z]{1,5}|\d{4,5}\.HK)$/i.test(qText)?qText:undefined),query:qObj.query||qText,market:qObj.market||"all",category:qObj.category||"all",count:limit},ctx));
            return await runWithTimeout(execute("web_search",{query:qText,site:qObj.site||"sec.gov",count:limit},ctx));
          }
          if(ch==="consensus"){
            if(FinMarket?.analystConsensus)return await runWithTimeout(execute("consensus",{symbol:qObj.symbol||qText,scope:qObj.scope||"stock",count:limit},ctx));
            return await runWithTimeout(execute("web_search",{query:`${qText} consensus target price EPS`,count:limit},ctx));
          }
          if(ch==="yield_curves"||ch==="yield_curve"){
            if(FinMarket?.yieldCurves)return await runWithTimeout(execute("yield_curves",{market:qObj.market||"both",days:qObj.days??3},ctx));
            return await runWithTimeout(execute("macro",{indicators:["us_10y","cn_gdp"],count:limit},ctx));
          }
          if(ch==="papers")return await runWithTimeout(execute("papers",{query:qText,count:limit,sort:qObj.sort||"relevance"},ctx));
          if(ch==="macro"){
            const inds=Array.isArray(qObj.indicators)?qObj.indicators:qText.split(/[,\s]+/).filter(Boolean).slice(0,6);
            return await runWithTimeout(execute("macro",{indicators:inds,count:limit},ctx));
          }
          if(ch==="quote"){
            const syms=Array.isArray(qObj.symbols)?qObj.symbols:qText.split(/[,\s]+/).filter(Boolean).slice(0,8);
            return await runWithTimeout(execute("quote",{symbols:syms,months:qObj.months||3},ctx));
          }
          if(ch==="url")return await runWithTimeout(execute("fetch_url",{url:qObj.url||qText,search:focusKws.join(" "),maxChars:3200,registerTables:false},ctx));
          return await runWithTimeout(execute("web_search",{query:qText,count:limit,site:qObj.site||"",scope:qObj.scope||"web"},ctx));
        };

        // Wave 1: Execute all heterogeneous channels in parallel
        const settled=await Promise.allSettled(queries.map(q=>runOneChannel(q)));
        const warnings=[];
        const rawArchive=[];
        const candidates=[];
        let succeeded=0;

        const pushItem=(ch,qLabel,it)=>{
          if(!it||typeof it!=="object")return;
          const url=String(it.url||it.link||it.pdfUrl||it.detailUrl||it.oaUrl||"").trim();
          const doi=it.doi?String(it.doi).trim():"";
          const title=String(it.title||it.name||it.announcementTitle||it.headline||qLabel||"").trim();
          const snippet=String(it.snippet||it.summary||it.abstract||it.content||it.text||"").replace(/\s+/g," ").trim().slice(0,260);
          const date=String(it.publishedAt||it.date||it.publishDate||it.filingDate||it.showTime||it.year||"").trim();
          const source=String(it.source||it.org||it.orgSName||it.journal||it.publisher||it.mediaName||ch).trim();
          if(!title&&!url&&!snippet)return;
          const auth=authorityOf(url,ch);
          const blob=(title+" "+snippet).toLowerCase();
          let kwHits=0;
          for(const kw of focusKws)if(blob.includes(kw))kwHits++;
          const numDensity=(snippet.match(/\d+(?:\.\d+)?%?/g)||[]).length>=2?4:0;
          candidates.push({
            channel:ch,title:title.slice(0,160),source:source.slice(0,60),
            ...(date?{date:date.slice(0,24)}:{}),
            ...(url?{url}:{}),
            ...(doi?{doi}:{}),
            authorityTier:auth.tier,
            snippet,
            _score:auth.score+kwHits*6+numDensity
          });
        };

        settled.forEach((r,idx)=>{
          const qObj=queries[idx]||{};
          const ch=String(qObj.channel||"web").toLowerCase();
          const qLabel=String(qObj.q??qObj.query??qObj.symbol??qObj.url??`#${idx+1}`);
          if(r.status==="rejected"){
            warnings.push(`[${ch}:${qLabel}] ${r.reason?.message||"查询失败"}`);
            rawArchive.push({channel:ch,query:qLabel,error:r.reason?.message||"failed"});
            return;
          }
          succeeded++;
          const val=r.value;
          rawArchive.push({channel:ch,query:qLabel,data:val});
          const list=Array.isArray(val?.items)?val.items
            :(Array.isArray(val?.results)?val.results
            :(Array.isArray(val?.filings)?val.filings
            :(Array.isArray(val?.recentReports)?val.recentReports
            :(Array.isArray(val?.series)?val.series:null))));
          if(list&&list.length){
            for(const it of list)pushItem(ch,qLabel,it);
          }else if(val&&typeof val==="object"){
            // Structured single-object channel (consensus / yield_curves / fetch_url)
            const summaryTxt=JSON.stringify(val).slice(0,260);
            pushItem(ch,qLabel,{title:val.title||val.name||`${ch}:${qLabel}`,url:val.url||val.sourceUrl||"",date:val.asOf||val.date||"",source:val.source||ch,snippet:val.text?String(val.text).slice(0,260):summaryTxt});
          }
        });

        // Deduplicate by canonical URL, DOI, or near-duplicate headline (Jaccard >= 0.75)
        const seenUrl=new Set(),seenDoi=new Set(),accepted=[];
        let dedupedRemoved=0;
        candidates.sort((x,y)=>y._score-x._score);
        for(const cand of candidates){
          if(dedupe){
            const cUrl=canonicalUrl(cand.url);
            const cDoi=cand.doi?cand.doi.toLowerCase():"";
            if((cUrl&&seenUrl.has(cUrl))||(cDoi&&seenDoi.has(cDoi))){dedupedRemoved++;continue;}
            if(cand.title&&accepted.some(ex=>ex.title&&jaccardTokens(ex.title,cand.title)>=0.75)){dedupedRemoved++;continue;}
            if(cUrl)seenUrl.add(cUrl);
            if(cDoi)seenDoi.add(cDoi);
          }
          accepted.push(cand);
        }

        const topEvidence=accepted.slice(0,16).map(({_score,...clean},i)=>({rank:i+1,...clean}));

        // Wave 2: Optional parallel deep read of top N unique HTTP(S) URLs
        if(deepReadTop>0&&FinMarket?.fetchUrl){
          const toRead=topEvidence.filter(e=>e.url&&/^https?:\/\//i.test(e.url)&&!/\.pdf(?:$|\?)/i.test(e.url)).slice(0,deepReadTop);
          const deepRes=await Promise.allSettled(toRead.map(e=>
            FinMarket.fetchUrl(e.url,2400,{search:focusKws.join(" "),mode:"auto"})
          ));
          deepRes.forEach((dr,i)=>{
            if(dr.status==="fulfilled"&&dr.value){
              const txt=String(dr.value.text||dr.value.content||dr.value.excerpt||"").replace(/\s+/g," ").trim();
              if(txt)toRead[i].deepExcerpt=txt.slice(0,900);
            }
          });
        }

        const verifiedUrls=[...new Set(topEvidence.map(e=>e.url).filter(u=>u&&/^https?:\/\//i.test(u)))];
        const rawHandle=archiveToOutputStore(ctx,"research_fanout",{queries,rawArchive,warnings},`${queries.length}路并行检索(${topEvidence.length}条去重证据)`);
        return {
          totalQueries:queries.length,
          succeeded,
          failed:queries.length-succeeded,
          uniqueItems:topEvidence.length,
          dedupedRemoved,
          verifiedUrls,
          evidence:topEvidence,
          ...(rawHandle?{rawHandle}:{}),
          ...(warnings.length?{warnings}:{})
        };
      }
      case "macro":{
        if(!FinMarket?.getMacro)throw Error("宏观数据模块不可用。");
        const inds=Array.isArray(a.indicators)?a.indicators:(a.indicator?[a.indicator]:a.ids);
        return await FinMarket.getMacro(inds,a.count??6);
      }
      case "quote":{
        if(!Array.isArray(a.symbols)||!a.symbols.length||a.symbols.length>12)throw Error("每次可查 1–12 只标的。");
        const months=[1,3,6,12,36,60].includes(a.months)?a.months:3;
        const withFin=Boolean(a.includeFinancials);
        const dailyRetMaps=[];
        const items=await Promise.all(a.symbols.map(async symbol=>{
          const x=resolve(symbol)||(FinMarket.resolveAny?await FinMarket.resolveAny(symbol):null);
          ctx.signal.throwIfAborted();
          if(!x)return {symbol,error:"未在公开证券名录中匹配到该标的"};
          const [d,fin]=await Promise.all([
            FinMarket.get(x,months,true),
            withFin&&FinMarket.getFinancials?FinMarket.getFinancials(x,4,true):null
          ]);
          ctx.signal.throwIfAborted();
          if(!d)return {symbol:x.code||symbol,name:x.name,error:"联网行情源暂时无响应"};
          const bars=(d.candles||[]).filter(b=>b.date>=FinMarket.startDate(months,d.candles.at(-1)?.date||new Date()));
          let riskStats;
          if(bars.length>=5){
            const rets=[];const retMap=new Map();
            let eq=1,peak=1,mdd=0;
            for(let k=1;k<bars.length;k++){
              if(bars[k-1].close>0){
                const r=bars[k].close/bars[k-1].close-1;
                rets.push(r);retMap.set(bars[k].date,r);
                eq*=(1+r);if(eq>peak)peak=eq;const dd=eq/peak-1;if(dd<mdd)mdd=dd;
              }
            }
            if(rets.length>=4){
              const mean=rets.reduce((s,v)=>s+v,0)/rets.length;
              const sd=Math.sqrt(rets.reduce((s,v)=>s+(v-mean)**2,0)/(rets.length-1));
              const annRet=mean*252,annVol=sd*Math.sqrt(252);
              const sharpe=annVol>1e-9?(annRet-0.02)/annVol:0;
              riskStats={annReturnPct:roundSig(annRet*100,4),annVolPct:roundSig(annVol*100,4),maxDrawdownPct:roundSig(mdd*100,4),sharpe:roundSig(sharpe,4)};
              dailyRetMaps.push({label:d.name||x.name||x.code,map:retMap});
            }
          }
          return {
            symbol:x.code||d.code,name:d.name||x.name,market:x.cat==="hk"?"港股":x.cat==="us"?"美股":x.cat==="stock"?"A股":x.cat||"",
            currency:x.currency||d.fundamentals?.currency||"",
            price:d.price,
            ...(d.dayChangePct!=null?{dayChangePct:roundSig(d.dayChangePct*100,4)}:{}),
            status:FinMarket.status(d),
            time:d.quoteTime?new Date(d.quoteTime).toISOString():d.quoteDate,
            source:d.quoteSource||d.source,historySource:d.historySource,
            ...(d.fundamentals?{fundamentals:d.fundamentals}:{}),
            ...(bars.length>=2?{from:bars[0].date,to:bars.at(-1).date,sessions:bars.length,priceChangePct:roundSig(100*(bars.at(-1).close/bars[0].close-1),4)}:{}),
            ...(riskStats?{riskStats}:{}),
            ...(fin?{latestReport:fin.latestReport,revenueBreakdown:fin.revenueBreakdown,reports:fin.reports,industry:fin.industry,brokerReports:fin.brokerReports,latestAnnouncements:fin.latestAnnouncements}:{})
          };
        }));
        let correlationMatrix;
        if(dailyRetMaps.length>=2){
          const m=dailyRetMaps.length;
          const labels=dailyRetMaps.map(d=>d.label);
          const matrix=Array.from({length:m},(_,i)=>Array.from({length:m},(__,j)=>{
            if(i===j)return 1;
            const aM=dailyRetMaps[i].map,bM=dailyRetMaps[j].map;
            const xs=[],ys=[];
            for(const [dt,v] of aM.entries())if(bM.has(dt)){xs.push(v);ys.push(bM.get(dt));}
            if(xs.length<8)return null;
            const mx=xs.reduce((s,v)=>s+v,0)/xs.length,my=ys.reduce((s,v)=>s+v,0)/ys.length;
            let num=0,dx=0,dy=0;
            for(let k=0;k<xs.length;k++){const vx=xs[k]-mx,vy=ys[k]-my;num+=vx*vy;dx+=vx*vx;dy+=vy*vy;}
            return dx>0&&dy>0?roundSig(num/Math.sqrt(dx*dy),4):null;
          }));
          if(matrix.some((row,i)=>row.some((v,j)=>i!==j&&v!=null)))correlationMatrix={labels,matrix};
        }
        return {months,liveApi:true,items,...(correlationMatrix?{correlationMatrix}:{})};
      }
      case "financials":{
        if(!Array.isArray(a.symbols)||!a.symbols.length||a.symbols.length>8)throw Error("financials 每次可查 1–8 家上市公司。");
        const periods=Math.max(1,Math.min(12,Math.trunc(Number(a.periods)||6)));
        const includeAnn=a.includeAnnouncements!==false;
        const items=await Promise.all(a.symbols.map(async symbol=>{
          const x=resolve(symbol)||(FinMarket.resolveAny?await FinMarket.resolveAny(symbol):null);
          ctx.signal.throwIfAborted();
          if(!x)return {symbol,error:"未在公开证券名录中匹配到该上市公司"};
          const data=FinMarket.getFinancials?await FinMarket.getFinancials(x,periods,includeAnn):null;
          ctx.signal.throwIfAborted();
          if(!data)return {symbol:x.code||symbol,name:x.name,error:"未获取到该标的的公开财报数据（仅支持上市个股）"};
          return data;
        }));
        const okItems=items.filter(i=>!i.error&&i.latestReport);
        const periodTags=new Set(okItems.map(i=>`${i.market||""}:${i.latestReport.reportPeriod||i.latestReport.reportDate||""}`));
        const markets=new Set(okItems.map(i=>i.market||""));
        const fiscalPeriodNote=okItems.length>=2&&(markets.size>1||periodTags.size>1)
          ? "跨市场/跨财年提示：各公司最新财报截止日、财年口径（如三季报9M累计 vs 完整财年12M）及记账币种可能不同，横向对比表中须逐家注明精确报告期与币种，切勿混同口径直接比较绝对规模。"
          : undefined;
        return {periods,liveApi:true,...(fiscalPeriodNote?{fiscalPeriodNote}:{}),items};
      }
      case "papers":return papers(a,ctx);
      case "inspect":return inspect(a,ctx);
      case "summarize":return summarize(a,ctx);
      case "describe":return FinEmpirical.describe(tableOf(ctx,a.table),a,ctx);
      case "join":return join(a,ctx);
      case "transform":return transform(a,ctx);
      case "panel":return FinEmpirical.panel(tableOf(ctx,a.table),a,ctx.signal);
      case "estimate":case "compare":{
        const rawEstMdl=String(a.model||"").trim().toLowerCase();
        if(name==="estimate"&&["gmm","system_gmm","diff_gmm","dynamic_gmm","xtabond2"].includes(rawEstMdl)){
          const gmmVariant=a.variant||(rawEstMdl==="diff_gmm"?"difference":"system");
          const normArgs={...a,model:"gmm",variant:gmmVariant};
          let gmmRes=null;
          if(a.table&&FinEmpirical?.estimate){
            try{
              gmmRes=await FinEmpirical.estimate(tableOf(ctx,a.table),normArgs,ctx,false);
            }catch(err){
              if(!/model\s*须为/i.test(String(err?.message||"")))throw err;
            }
          }
          if(!gmmRes){
            if(!globalThis.FinAnalytics?.panelDynamicGMM)throw Error("动态面板 GMM 引擎 FinAnalytics.panelDynamicGMM 未加载。");
            const {inputName,ds,objRows}=await loadObjRows(a,ctx);
            if(!objRows||!objRows.length)throw Error("estimate(model:'gmm') 需要有效的 table 或 rows 数据。");
            const {rhs}=normalizeXList(a);
            const rawGmm=FinAnalytics.panelDynamicGMM(ds||objRows,{
              y:a.y,x:rhs,
              entityCol:a.entityCol||a.entity||a.id||a.idCol,
              timeCol:a.timeCol||a.time,
              variant:gmmVariant,
              lags:a.lags??1,
              maxInstrumentLag:a.maxInstrumentLag??4,
              collapse:a.collapse!==false,
              twoStep:a.twoStep!==false,
              timeDummies:Boolean(a.timeDummies)
            });
            const mObj={label:`GMM(${gmmVariant})`,model:"gmm",y:a.y,x:rhs,entityCol:a.entityCol||a.entity||"",timeCol:a.timeCol||a.time||"",...rawGmm};
            gmmRes={estimable:true,input:inputName,model:"gmm",...rawGmm,models:[mObj]};
          }
          registerModelIfRaw(ctx,"gmm",a,gmmRes);
          return gmmRes;
        }
        // Stage 2 v5.1 Financial Econometrics models: re, fd, tobit, truncreg, mlogit, bartik, arima/arma/ar/ma
        const estAlias={
          re:"re",random_effects:"re",randomeffects:"re",panel_re:"re",xtreg_re:"re",
          fd:"fd",first_diff:"fd",first_difference:"fd",panel_fd:"fd",firstdiff:"fd",
          tobit:"tobit",tobit_reg:"tobit",censored:"tobit",
          truncreg:"truncreg",trunc_reg:"truncreg",truncated:"truncreg",
          mlogit:"mlogit",multinomial:"mlogit",multinomial_logit:"mlogit",mnl:"mlogit",
          bartik:"bartik",bartik_iv:"bartik",shift_share:"bartik",shiftshare:"bartik",ssaggregate:"bartik",
          arima:"arima",arma:"arma",ar:"ar",ma:"ma"
        };
        const canonEst=estAlias[rawEstMdl];
        if(name==="estimate"&&canonEst){
          const normArgs={...a,model:canonEst};
          let res=null;
          if(a.table&&FinEmpirical?.estimate){
            try{
              res=await FinEmpirical.estimate(tableOf(ctx,a.table),normArgs,ctx,false);
            }catch(err){
              if(!/model\s*须为|不支持|未知|请提供不同的\s*Y、X/i.test(String(err?.message||"")))throw err;
            }
          }
          if(!res){
            const FA=globalThis.FinAnalytics;
            if(["arima","arma","ar","ma"].includes(canonEst)){
              if(!FA?.arimaModel)throw Error("时间序列 ARIMA 引擎 FinAnalytics.arimaModel 未加载。");
              const {inputName,ds,objRows}=await loadObjRows(a,ctx);
              const src=Array.isArray(a.series)?a.series:(ds||objRows);
              if(!src||(Array.isArray(src)&&!src.length)||(src.rows&&!src.rows.length))throw Error(`estimate(model:'${canonEst}') 需要有效的 table、rows 或 series。`);
              const ord=Array.isArray(a.order)?a.order:null;
              const pOrd=a.p!=null?Number(a.p):(ord&&ord[0]!=null?Number(ord[0]):(canonEst==="ma"?0:(a.lags!=null?Number(a.lags):1)));
              const dOrd=a.d!=null?Number(a.d):(ord&&ord[1]!=null?Number(ord[1]):(canonEst==="arima"?1:0));
              const qOrd=a.q!=null?Number(a.q):(ord&&ord[2]!=null?Number(ord[2]):(canonEst==="ar"?0:(canonEst==="ma"?(a.lags!=null?Number(a.lags):1):1)));
              const raw=FA.arimaModel(src,{...a,y:a.y||a.col,timeCol:a.timeCol||a.time,p:pOrd,d:dOrd,q:qOrd});
              const mObj={label:`ARIMA(${pOrd},${dOrd},${qOrd})`,model:canonEst,y:a.y||a.col||"",...raw};
              res={estimable:true,input:inputName,model:canonEst,...raw,models:[mObj]};
            }else{
              const fnMap={re:"panelRE",fd:"panelFD",tobit:"tobitReg",truncreg:"truncReg",mlogit:"multinomialLogit",bartik:"bartikIV"};
              const fnName=fnMap[canonEst];
              if(!FA?.[fnName])throw Error(`金融计量引擎 FinAnalytics.${fnName} 未加载。`);
              const {inputName,ds,objRows}=await loadObjRows(a,ctx);
              if(!objRows||!objRows.length)throw Error(`estimate(model:'${canonEst}') 需要有效的 table 或 rows 数据。`);
              const {xArr,ctrls,rhs}=normalizeXList(a);
              const raw=FA[fnName](ds||objRows,{
                ...a,
                y:a.y,x:xArr.length?xArr:rhs,controls:ctrls,
                entityCol:a.entityCol||a.entity||a.id||a.idCol,
                timeCol:a.timeCol||a.time,
                clusterCol:a.clusterCol??a.cluster??null
              });
              const mObj={label:`${canonEst.toUpperCase()}(${a.y||""})`,model:canonEst,y:a.y||"",x:xArr.length?xArr:rhs,entityCol:a.entityCol||a.entity||"",timeCol:a.timeCol||a.time||"",...raw};
              res={estimable:true,input:inputName,model:canonEst,...raw,models:[mObj]};
            }
          }
          if(res&&res.estimable!==false&&!Array.isArray(res.models)&&!Array.isArray(res.quantiles)&&!Array.isArray(res.terms)){
            res={...res,models:[{label:res.label||`${canonEst.toUpperCase()}(${a.y||a.col||""})`,model:res.model||canonEst,y:a.y||a.col||"",...res}]};
          }
          registerModelIfRaw(ctx,canonEst,a,res);
          return res;
        }
        const stdRes=await FinEmpirical.estimate(tableOf(ctx,a.table),a,ctx,name==="compare");
        registerModelIfRaw(ctx,rawEstMdl||"ols",a,stdRes);
        return stdRes;
      }
      case "timeseries":{
        const rawTsKind=String(a.kind||a.mode||"").trim().toLowerCase();
        const tsAlias={
          acf_pacf:"acf_pacf",acf:"acf_pacf",pacf:"acf_pacf",correlogram:"acf_pacf",
          arima:"arima",arma:"arima",ar:"arima",ma:"arima",box_jenkins:"arima",
          garch_family:"garch_family",gjr:"garch_family",tarch:"garch_family",egarch:"garch_family",garch_m:"garch_family",garchm:"garch_family",igarch:"garch_family",asymmetric_garch:"garch_family",
          dcc_garch:"dcc_garch",mgarch:"dcc_garch",dcc:"dcc_garch",multivariate_garch:"dcc_garch",
          vol_triplet:"vol_triplet",voltriplet:"vol_triplet",amihud:"vol_triplet",volatility_triplet:"vol_triplet",
          var:"var"
        };
        const canonTs=tsAlias[rawTsKind];
        if(canonTs){
          if(canonTs==="var"){
            if(a.table&&FinEmpirical?.robustness){
              try{return await FinEmpirical.robustness(tableOf(ctx,a.table),{...a,kind:"var"},ctx);}
              catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
            }
            if(!globalThis.FinAnalytics?.varAnalysis)throw Error("VAR 引擎 FinAnalytics.varAnalysis 未加载。");
            const {inputName,ds,objRows}=await loadObjRows(a,ctx);
            const src=ds||objRows;
            if(!src)throw Error("timeseries(kind:'var') 需要有效的 table 或 rows。");
            return {kind:"var",input:inputName,...FinAnalytics.varAnalysis(src,{...a,vars:a.vars||a.columns||a.x||[],timeCol:a.timeCol||a.time||""})};
          }
          if(a.table&&FinEmpirical?.timeseries){
            try{
              const empRes=await FinEmpirical.timeseries(tableOf(ctx,a.table),{...a,kind:canonTs,...(canonTs==="garch_family"&&!a.variant&&rawTsKind!=="garch_family"&&rawTsKind!=="asymmetric_garch"?{variant:rawTsKind==="garchm"?"garch_m":rawTsKind}:{})},ctx);
              if(empRes&&(empRes.kind===canonTs||empRes.acf||empRes.pacf||empRes.arima||empRes.arCoefs||empRes.maCoefs||empRes.garchFamily||empRes.dccGarch||empRes.volTriplet||empRes.newsImpactCurve||empRes.dynamicCorrelations||empRes.parkinson!=null||empRes.garmanKlass!=null||empRes.amihud!=null)){
                if(canonTs==="arima"||canonTs==="garch_family")registerModelIfRaw(ctx,empRes.variant||canonTs,a,empRes);
                return empRes;
              }
            }catch(err){
              if(!/缺少|需要|不支持|未知|kind/i.test(String(err?.message||"")))throw err;
            }
          }
          const FA=globalThis.FinAnalytics;
          const {inputName,ds,objRows}=await loadObjRows(a,ctx);
          const src=Array.isArray(a.series)?a.series:(ds||objRows);
          if(!src||(Array.isArray(src)&&!src.length)||(src.rows&&!src.rows.length))throw Error(`timeseries(kind:'${canonTs}') 需要有效的 table、rows 或 series 数据。`);
          if(canonTs==="acf_pacf"){
            if(!FA?.acfPacf)throw Error("自相关分析引擎 FinAnalytics.acfPacf 未加载。");
            return {kind:"acf_pacf",input:inputName,...FA.acfPacf(src,{...a,y:a.y||a.col,col:a.y||a.col,timeCol:a.timeCol||a.time,maxLag:a.maxLag??a.lags??20})};
          }
          if(canonTs==="arima"){
            if(!FA?.arimaModel)throw Error("ARIMA 引擎 FinAnalytics.arimaModel 未加载。");
            const ord=Array.isArray(a.order)?a.order:null;
            const pOrd=a.p!=null?Number(a.p):(ord&&ord[0]!=null?Number(ord[0]):(rawTsKind==="ma"?0:(a.lags!=null?Number(a.lags):1)));
            const dOrd=a.d!=null?Number(a.d):(ord&&ord[1]!=null?Number(ord[1]):(rawTsKind==="arma"||rawTsKind==="ar"||rawTsKind==="ma"?0:1));
            const qOrd=a.q!=null?Number(a.q):(ord&&ord[2]!=null?Number(ord[2]):(rawTsKind==="ar"?0:(rawTsKind==="ma"?(a.lags!=null?Number(a.lags):1):1)));
            const raw=FA.arimaModel(src,{...a,y:a.y||a.col,timeCol:a.timeCol||a.time,p:pOrd,d:dOrd,q:qOrd});
            const out={kind:"arima",input:inputName,model:"arima",...raw};
            registerModelIfRaw(ctx,"arima",a,out);
            return out;
          }
          if(canonTs==="garch_family"){
            if(!FA?.garchFamily)throw Error("GARCH 族引擎 FinAnalytics.garchFamily 未加载。");
            const variant=a.variant||(rawTsKind==="garchm"?"garch_m":(["gjr","tarch","egarch","garch_m","igarch"].includes(rawTsKind)?rawTsKind:"gjr"));
            const raw=FA.garchFamily(src,{...a,y:a.y||a.col,timeCol:a.timeCol||a.time,variant});
            const out={kind:"garch_family",variant,input:inputName,model:variant,...raw};
            registerModelIfRaw(ctx,variant,a,out);
            return out;
          }
          if(canonTs==="dcc_garch"){
            if(!FA?.dccGarch)throw Error("多变量 DCC-GARCH 引擎 FinAnalytics.dccGarch 未加载。");
            return {kind:"dcc_garch",input:inputName,...FA.dccGarch(ds||objRows,{...a,vars:a.vars||a.columns||a.x||[],timeCol:a.timeCol||a.time})};
          }
          if(canonTs==="vol_triplet"){
            if(!FA?.volTriplet)throw Error("波动率三元组引擎 FinAnalytics.volTriplet 未加载。");
            return {kind:"vol_triplet",input:inputName,...FA.volTriplet(ds||objRows,{...a,timeCol:a.timeCol||a.time})};
          }
        }
        return FinEmpirical.timeseries(tableOf(ctx,a.table),a,ctx);
      }
      case "robustness":{
        const rKind=String(a.kind||"").toLowerCase().trim();
        if(["power","mde","power_mde","powermde"].includes(rKind)){
          if(a.table&&FinEmpirical?.robustness){
            try{return await FinEmpirical.robustness(tableOf(ctx,a.table),{...a,kind:"power"},ctx);}
            catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
          }
          if(!globalThis.FinAnalytics?.powerMDE)throw Error("统计功效与 MDE 引擎 FinAnalytics.powerMDE 未加载。");
          return {kind:"power",...FinAnalytics.powerMDE(a)};
        }
        if(["mle_triple","wald_lr_lm","triple_test","mle_test"].includes(rKind)){
          if(a.table&&FinEmpirical?.robustness){
            try{return await FinEmpirical.robustness(tableOf(ctx,a.table),{...a,kind:"mle_triple"},ctx);}
            catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
          }
          if(!globalThis.FinAnalytics?.mleTripleTest)throw Error("MLE 三检验引擎 FinAnalytics.mleTripleTest 未加载。");
          return {kind:"mle_triple",...FinAnalytics.mleTripleTest(a)};
        }
        if(["ri","ritest","randomization_inference","permutation"].includes(rKind)){
          if(a.table&&FinEmpirical?.robustness){
            try{return await FinEmpirical.robustness(tableOf(ctx,a.table),{...a,kind:"ri"},ctx);}
            catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
          }
          if(!globalThis.FinAnalytics?.randomizationInference)throw Error("随机化推断引擎 FinAnalytics.randomizationInference 未加载。");
          const {inputName,ds,objRows}=await loadObjRows(a,ctx);
          if(!objRows||!objRows.length)throw Error("robustness(kind:'ri') 需要有效的 table 或 rows 数据。");
          const {xArr}=normalizeXList(a);
          const feArr=Array.isArray(a.fe)?a.fe.map(String).filter(Boolean):[a.entity,a.time,...(Array.isArray(a.extraFE)?a.extraFE:[])].filter(Boolean).map(String);
          const clCol=Array.isArray(a.cluster)?a.cluster[0]:(a.clusterCol||a.cluster||null);
          return {
            kind:"ri",input:inputName,
            ...FinAnalytics.randomizationInference(ds||objRows,{
              y:a.y,treat:a.treat||a.treatment||xArr[0],
              x:a.treat||a.treatment?xArr:xArr.slice(1),
              fe:feArr,clusterCol:clCol,
              nPerms:a.nPerms??a.runs??300,seed:a.seed??42,twoSided:a.twoSided!==false
            })
          };
        }
        // Stage 2 v5.1 Robustness & Diagnostics: hausman, bplm, xtsum, white_reset/ushape/oos_r2, pca, bartik
        const robAlias={
          hausman:"hausman",hausman_test:"hausman",fe_vs_re:"hausman",mundlak:"hausman",
          bplm:"bplm",bp_lm:"bplm",breusch_pagan_lm:"bplm",re_vs_ols:"bplm",
          xtsum:"xtsum",xt_sum:"xtsum",panel_variance:"xtsum",within_between:"xtsum",
          white_reset:"white_reset",white:"white_reset",reset:"white_reset",ols_diagnostics:"white_reset",
          ushape:"ushape",u_shape:"ushape",lind_mehlum:"ushape",
          oos_r2:"oos_r2",oosr2:"oos_r2",gu_kelly_xiu:"oos_r2",vi:"oos_r2",
          pca:"pca",principal_components:"pca",kmo:"pca",bartlett:"pca",
          bartik:"bartik",bartik_iv:"bartik",shift_share:"bartik",ssaggregate:"bartik",
          abnormal:"abnormal",abnormal_metric:"abnormal",earnings_management:"abnormal",discretionary_accruals:"abnormal",modified_jones:"abnormal",kothari_jones:"abnormal",da:"abnormal",
          ml_indicator:"ml_indicator",ml_index:"ml_indicator",no_fl_ml:"ml_indicator",ridge_oos:"ml_indicator",lasso_oos:"ml_indicator"
        };
        const canonRob=robAlias[rKind];
        if(canonRob==="abnormal"||canonRob==="ml_indicator"){
          const FA=globalThis.FinAnalytics;
          const {inputName,ds,objRows}=await loadObjRows(a,ctx);
          if(!objRows||!objRows.length)throw Error(`robustness(kind:'${canonRob}') 需要有效的 table 或 rows 数据。`);
          const shouldSave=Boolean(a.saveAs);
          let raw;
          if(canonRob==="abnormal"){
            if(!FA?.estimateAbnormalMetric)throw Error("Abnormal/盈余管理引擎 FinAnalytics.estimateAbnormalMetric 未加载。");
            const preset=a.preset||(["modified_jones","kothari_jones"].includes(rKind)?rKind:(["earnings_management","discretionary_accruals","da"].includes(rKind)?"modified_jones":"custom"));
            raw=FA.estimateAbnormalMetric(ds||objRows,{
              ...a,
              preset,
              entityCol:a.entityCol||a.entity||a.id||a.idCol,
              timeCol:a.timeCol||a.time,
              industryCol:a.industryCol||a.industry,
              includeAugmentedRows:shouldSave
            });
          }else{
            if(!FA?.buildMlIndicatorNoFL)throw Error("无前视偏差机器学习指标引擎 FinAnalytics.buildMlIndicatorNoFL 未加载。");
            raw=FA.buildMlIndicatorNoFL(ds||objRows,{
              ...a,
              features:a.features||a.x||a.columns||a.vars,
              timeCol:a.timeCol||a.time,
              includeAugmentedRows:shouldSave
            });
          }
          const {augmentedRows,outColumns,...cleanOut}=raw;
          let res={kind:canonRob,input:inputName,...cleanOut};
          if(shouldSave&&Array.isArray(augmentedRows)&&augmentedRows.length&&Array.isArray(outColumns)){
            const matrixRows=augmentedRows.map(r=>outColumns.map(c=>r[c]));
            const reg=await registerWorkspaceTable(ctx,String(a.saveAs),outColumns,matrixRows,{
              kind:canonRob,stage:a.stage||"02 衍生指标构造",role:"primary",
              parents:a.table?[a.table]:[],provenance:`${cleanOut.model} -> ${cleanOut.outputColumn} (零前视偏差)`
            });
            if(reg)res={...res,resultTable:reg.id,registeredTable:reg};
          }
          return res;
        }
        if(canonRob){
          let res=null;
          if(a.table&&FinEmpirical?.robustness){
            try{res=await FinEmpirical.robustness(tableOf(ctx,a.table),{...a,kind:canonRob},ctx);}
            catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
          }
          if(!res){
            const FA=globalThis.FinAnalytics;
            const fnMap={hausman:"hausmanTest",bplm:"bpLmTest",xtsum:"xtsum",white_reset:"olsDiagnostics",ushape:"olsDiagnostics",oos_r2:"olsDiagnostics",pca:"pcaAnalysis",bartik:"bartikIV"};
            const fnName=fnMap[canonRob];
            if(!FA?.[fnName])throw Error(`稳健性诊断引擎 FinAnalytics.${fnName} 未加载。`);
            const {inputName,ds,objRows}=await loadObjRows(a,ctx);
            if(!objRows||!objRows.length)throw Error(`robustness(kind:'${canonRob}') 需要有效的 table 或 rows 数据。`);
            const {xArr,ctrls,rhs}=normalizeXList(a);
            const raw=FA[fnName](ds||objRows,{
              ...a,
              mode:canonRob,
              y:a.y,x:xArr.length?xArr:rhs,controls:ctrls,
              columns:a.columns||a.vars||a.x,
              vars:a.vars||a.columns||a.x,
              entityCol:a.entityCol||a.entity||a.id||a.idCol,
              timeCol:a.timeCol||a.time,
              clusterCol:a.clusterCol??a.cluster??null
            });
            res={kind:canonRob,input:inputName,...raw};
          }
          if(canonRob==="bartik")registerModelIfRaw(ctx,"bartik",a,res);
          // Optional PCA factor-score / composite-index workspace registration
          if(canonRob==="pca"&&(a.saveAs||a.saveScores)){
            const scoreRows=Array.isArray(res?.scoreRows)?res.scoreRows
              :(Array.isArray(res?.scores)?res.scores:null);
            const compIdx=Array.isArray(res?.compositeIndex)?res.compositeIndex:null;
            let cols=[],rows=[];
            if(scoreRows&&scoreRows.length){
              if(typeof scoreRows[0]==="object"&&!Array.isArray(scoreRows[0])){
                cols=Object.keys(scoreRows[0]);
                rows=scoreRows.map(r=>cols.map(c=>r[c]));
              }else if(Array.isArray(scoreRows[0])){
                const k=scoreRows[0].length;
                cols=Array.from({length:k},(_,j)=>`PC${j+1}`);
                if(compIdx&&compIdx.length===scoreRows.length)cols.push("compositeIndex");
                rows=scoreRows.map((r,i)=>compIdx&&compIdx.length===scoreRows.length?[...r,compIdx[i]]:r.slice());
              }
            }else if(compIdx&&compIdx.length){
              cols=["obs","compositeIndex"];
              rows=compIdx.map((v,i)=>[i+1,v]);
            }
            if(cols.length&&rows.length){
              const reg=await registerWorkspaceTable(ctx,String(a.saveAs||"pca_scores"),cols,rows,{
                kind:"pca_scores",stage:a.stage||"02 衍生与抽取表",role:"artifact",
                parents:a.table?[a.table]:[],provenance:`PCA 因子得分与综合指数(${rows.length}行×${cols.length}列)`
              });
              if(reg)res={...res,resultTable:reg.id,registeredTable:reg};
            }
          }
          return res;
        }
        return FinEmpirical.robustness(tableOf(ctx,a.table),a,ctx);
      }
      case "asset_pricing":{
        const apKind=String(a.kind||"").toLowerCase().trim();
        if(["portfolio_opt","portfolioopt","portfolio_optimization","efficient_frontier","frontier","risk_parity","riskparity"].includes(apKind)){
          if(!globalThis.FinAnalytics?.portfolioOpt)throw Error("机构组合优化引擎 FinAnalytics.portfolioOpt 未加载。");
          return {kind:"portfolio_opt",...FinAnalytics.portfolioOpt(a)};
        }
        if(["black_litterman","blacklitterman","bl"].includes(apKind)){
          if(!globalThis.FinAnalytics?.blackLitterman)throw Error("Black-Litterman 引擎 FinAnalytics.blackLitterman 未加载。");
          return {kind:"black_litterman",...FinAnalytics.blackLitterman(a)};
        }
        if(["yield_curve","yieldcurve","nelson_siegel","nelsonsiegel","z_spread","zspread"].includes(apKind)){
          if(!globalThis.FinAnalytics?.yieldCurve)throw Error("零息收益率曲线引擎 FinAnalytics.yieldCurve 未加载。");
          return {kind:"yield_curve",...FinAnalytics.yieldCurve(a)};
        }
        if(["construct_factors","constructfactors","ff_factors","build_factors"].includes(apKind)){
          let res=null;
          if(a.table&&FinEmpirical?.assetPricing){
            try{res=await FinEmpirical.assetPricing(tableOf(ctx,a.table),{...a,kind:"construct_factors"},ctx);}
            catch(err){if(!/不支持|未知|kind/i.test(String(err?.message||"")))throw err;}
          }
          if(!res){
            if(!globalThis.FinAnalytics?.constructFactors)throw Error("Fama-French 因子构造引擎 FinAnalytics.constructFactors 未加载。");
            const {inputName,ds,objRows}=await loadObjRows(a,ctx);
            if(!objRows||!objRows.length)throw Error("asset_pricing(kind:'construct_factors') 需要有效的 table 或 rows 数据。");
            res={kind:"construct_factors",input:inputName,...FinAnalytics.constructFactors(ds||objRows,a)};
          }
          if(a.saveAs){
            const fRows=Array.isArray(res?.factors)?res.factors:(Array.isArray(res?.series)?res.series:(Array.isArray(res?.rows)?res.rows:null));
            if(fRows&&fRows.length&&typeof fRows[0]==="object"&&!Array.isArray(fRows[0])){
              const cols=Object.keys(fRows[0]);
              const rows=fRows.map(r=>cols.map(c=>r[c]));
              const reg=await registerWorkspaceTable(ctx,String(a.saveAs),cols,rows,{
                kind:"factors",stage:a.stage||"02 衍生与抽取表",role:"artifact",
                parents:a.table?[a.table]:[],provenance:`Fama-French 2×3 因子序列(${cols.join("/")}, ${rows.length}期)`
              });
              if(reg)res={...res,resultTable:reg.id,registeredTable:reg};
            }
          }
          return res;
        }
        if(["factor_attribution","factorattribution","brinson_attribution","attribution"].includes(apKind)){
          if(!globalThis.FinAnalytics?.factorAttribution)throw Error("业绩归因引擎 FinAnalytics.factorAttribution 未加载。");
          if(a.table&&!Array.isArray(a.returns)&&!Array.isArray(a.sectors)){
            const tEntry=tableOf(ctx,a.table);
            const ds=await FinStore.read(tEntry,{signal:ctx.signal});
            const colIdx=c=>ds.columns.indexOf(String(c||""));
            const retCol=String(a.retCol||a.returnCol||a.y||"");
            const rIdx=colIdx(retCol);
            const fCols=(Array.isArray(a.factorCols)?a.factorCols:(Array.isArray(a.factors)?a.factors:(Array.isArray(a.x)?a.x:[]))).map(String).filter(Boolean);
            const fIdxs=fCols.map(c=>[c,colIdx(c)]).filter(([,ix])=>ix>=0);
            const rfIdx=a.rfCol?colIdx(a.rfCol):-1;
            const bmIdx=a.benchmarkCol?colIdx(a.benchmarkCol):-1;
            if(rIdx>=0&&fIdxs.length){
              const returns=[],rfArr=[],bmArr=[];
              const factors=Object.fromEntries(fIdxs.map(([c])=>[c,[]]));
              for(const row of ds.rows){
                const rv=Number(row[rIdx]);
                if(!Number.isFinite(rv))continue;
                const fVals=fIdxs.map(([,ix])=>Number(row[ix]));
                if(fVals.some(v=>!Number.isFinite(v)))continue;
                const rfv=rfIdx>=0?Number(row[rfIdx]):null;
                if(rfIdx>=0&&!Number.isFinite(rfv))continue;
                const bmv=bmIdx>=0?Number(row[bmIdx]):null;
                if(bmIdx>=0&&!Number.isFinite(bmv))continue;
                returns.push(rv);
                fIdxs.forEach(([c],k)=>factors[c].push(fVals[k]));
                if(rfIdx>=0)rfArr.push(rfv);
                if(bmIdx>=0)bmArr.push(bmv);
              }
              return {
                kind:"factor_attribution",input:tEntry.name,
                ...FinAnalytics.factorAttribution({
                  ...a,returns,factors,
                  ...(rfIdx>=0?{rf:rfArr}:{}),
                  ...(bmIdx>=0?{benchmarkReturns:bmArr}:{})
                })
              };
            }
          }
          return {kind:"factor_attribution",...FinAnalytics.factorAttribution(a)};
        }
        if(!FinEmpirical?.assetPricing)throw Error("实证资产定价引擎未加载。");
        const apRes=await FinEmpirical.assetPricing(tableOf(ctx,a.table),a,ctx);
        // Optional per-event CAR export table for cross-sectional / control-group regressions (Chap 7)
        const evList=Array.isArray(apRes?.eventResults)?apRes.eventResults:(Array.isArray(apRes?.events)?apRes.events:null);
        if((a.saveEventsAs||a.saveAs)&&evList&&evList.length&&typeof evList[0]==="object"&&!Array.isArray(evList[0])){
          const cols=Object.keys(evList[0]);
          const rows=evList.map(r=>cols.map(c=>r[c]));
          const reg=await registerWorkspaceTable(ctx,String(a.saveEventsAs||a.saveAs),cols,rows,{
            kind:"event_car",stage:a.stage||"02 衍生与抽取表",role:"artifact",
            parents:a.table?[a.table]:[],provenance:`事件研究逐事件 CAR/BHAR 结果表(${rows.length}个事件)`
          });
          if(reg)return {...apRes,eventTable:reg.id,registeredTable:reg};
        }
        return apRes;
      }
      case "reg_table":{
        const regKind=String(a.kind||a.output||"").toLowerCase().trim();
        const reg=ctx?.modelRegistry;
        const lookupHandle=id=>{
          if(!reg?.get)return null;
          const k=String(id||"").trim();
          return reg.get(k)||reg.get(k.toUpperCase())||null;
        };
        let rawList=a.models??a.modelIds;
        if((rawList==null||(Array.isArray(rawList)&&!rawList.length))&&reg?.size){
          rawList=[...reg.values()].slice(regKind==="replication"?-12:-6);
        }else if(rawList&&!Array.isArray(rawList)&&Array.isArray(rawList.models)){
          rawList=rawList.models;
        }
        const resolvedModels=[];
        if(Array.isArray(rawList)){
          for(const item of rawList){
            if(typeof item==="string"){
              const hit=lookupHandle(item);
              if(!hit){
                const avail=reg?.size?[...reg.keys()].join("、"):"（尚无已登记模型，请先运行 estimate/compare/robustness/asset_pricing）";
                throw Error(`reg_table 未找到模型句柄「${item}」，当前可用句柄：${avail}。`);
              }
              resolvedModels.push(hit);
            }else if(item&&typeof item==="object"){
              if(Array.isArray(item.models)&&!item.terms&&item.coefficient==null){
                for(const sub of item.models)if(sub&&typeof sub==="object")resolvedModels.push(sub);
              }else if(typeof item.id==="string"&&!item.terms&&item.coefficient==null&&lookupHandle(item.id)){
                resolvedModels.push({...lookupHandle(item.id),...item});
              }else{
                resolvedModels.push(item);
              }
            }
          }
        }
        if(regKind==="replication"){
          if(!globalThis.FinFiles?.exportReplicationCode)throw Error("学术复现代码导出引擎 FinFiles.exportReplicationCode 未加载。");
          const rawLang=String(a.lang||"all").toLowerCase().trim();
          const lang=rawLang==="do"?"stata":(rawLang==="py"?"python":(["stata","r","python","all"].includes(rawLang)?rawLang:"all"));
          const firstTbl=ctx?.tables?.size?[...ctx.tables.values()][0]?.name:null;
          const datasetName=String(a.datasetName||firstTbl||"analysis_panel.dta");
          const rep=FinFiles.exportReplicationCode({
            lang,
            title:String(a.title||"Findex Empirical Replication Package"),
            datasetName,
            models:resolvedModels,
            dataSteps:Array.isArray(ctx?.recipes)?ctx.recipes:[],
            ledger:ctx?.factLedger||null
          });
          return {
            kind:"replication",
            lang,
            datasetName,
            modelCount:resolvedModels.length,
            ...(typeof rep==="string"?{code:rep}:rep)
          };
        }
        if(!FinEmpirical?.formatRegTable)throw Error("三线表格式化引擎未加载。");
        const res=FinEmpirical.formatRegTable({...a,models:resolvedModels},ctx);
        const mc=typeof res?.columns==="number"?res.columns:(Array.isArray(res?.columns)?res.columns.length:(resolvedModels.length||undefined));
        return {
          output:a.output||"both",
          ...(mc!=null?{modelCount:mc}:{}),
          ...res
        };
      }
      case "write_file":return writeFileTool(a,ctx);
      case "audit_document":{
        if(!globalThis.FinHarness?.auditDocument)throw Error("程序化财务审计模块未加载。");
        let text=typeof a.content==="string"?a.content:"";
        let targetId=String(a.file||"").trim();
        if(!text){
          const rec=targetId?ctx.getFile?.(targetId):(ctx.files?.size?[...ctx.files.entries()].at(-1)?.[1]:null);
          if(!targetId&&ctx.files?.size)targetId=[...ctx.files.entries()].at(-1)?.[0]||"";
          text=String(rec?.payload?.content||"");
        }
        if(!text.trim())throw Error("audit_document 需要提供有效的 file（如 F1）或 content 正文。");
        const res=FinHarness.auditDocument(text,{
          factLedger:ctx.factLedger||null,
          userQuestion:ctx.userQuestion||"",
          outlineSections:ctx.textOutlines?[...ctx.textOutlines.values()].flatMap(o=>o.sections||[]):[]
        });
        return {...(targetId?{file:targetId}:{}),chars:text.length,...res};
      }
      case "organize_files":return organizeFiles(a,ctx);
      case "excerpt":{
        const rawOutKey=String(a.output??"").trim()||(/^\$out_\d+$/i.test(String(a.file??"").trim())?String(a.file).trim():(/^\$out_\d+$/i.test(String(a.table??"").trim())?String(a.table).trim():""));
        if(rawOutKey){
          const store=ctx?.outputStore||ctx?.outputsStore||null;
          const rec=store?(typeof store.get==="function"?store.get(rawOutKey):store[rawOutKey]):null;
          if(!rec){
            const avail=store?(typeof store.keys==="function"?[...store.keys()]:Object.keys(store)):[];
            throw Error(`未找到虚拟输出句柄「${rawOutKey}」（当前可用：${avail.length?avail.join("、"):"无"}）。`);
          }
          const content=typeof rec==="string"?rec:String(rec.raw??rec.content??JSON.stringify(rec,null,2));
          const allLines=content?content.split(/\r?\n/):[];
          const maxChars=Math.min(24000,Math.max(500,Math.trunc(Number(a.maxChars)||6000)));
          const qRaw=String(a.pattern??a.search??"").trim();
          if(qRaw){
            let rx=null;
            const rxM=/^\/(.+)\/([gimsuy]*)$/.exec(qRaw);
            if(rxM){try{rx=new RegExp(rxM[1],rxM[2]||"i");}catch{}}
            const qLow=qRaw.toLowerCase();
            const hits=[];
            for(let idx=0;idx<allLines.length;idx++){
              if(rx?rx.test(allLines[idx]):allLines[idx].toLowerCase().includes(qLow))hits.push(idx);
            }
            const ranges=[];
            for(const h of hits){
              const lo=Math.max(0,h-3),hi=Math.min(allLines.length-1,h+3);
              if(ranges.length&&lo<=ranges.at(-1)[1]+1)ranges.at(-1)[1]=Math.max(ranges.at(-1)[1],hi);
              else ranges.push([lo,hi]);
            }
            const outLines=[];let budget=maxChars,truncated=false;
            for(const [lo,hi] of ranges){
              for(let idx=lo;idx<=hi;idx++){
                if(budget<=0){truncated=true;break;}
                const slice=allLines[idx].slice(0,budget);
                outLines.push({line:idx+1,text:slice});
                budget-=slice.length+12;
              }
              if(truncated)break;
            }
            const fromLine=outLines[0]?.line||0,toLine=outLines.at(-1)?.line||0;
            return {
              output:rawOutKey,tool:typeof rec==="object"?(rec.tool||""):"",
              totalLines:allLines.length,totalChars:content.length,
              pattern:qRaw,matchCount:hits.length,fromLine,toLine,hasMore:truncated,
              lines:outLines
            };
          }
          if(a.offset!=null&&a.startLine==null){
            const off=Math.max(0,Math.trunc(Number(a.offset)||0));
            const chunk=content.slice(off,off+maxChars);
            return {
              output:rawOutKey,tool:typeof rec==="object"?(rec.tool||""):"",
              totalLines:allLines.length,totalChars:content.length,
              offset:off,nextOffset:off+chunk.length<content.length?off+chunk.length:null,
              hasMore:off+chunk.length<content.length,content:chunk
            };
          }
          const startLine=Math.max(1,Math.trunc(Number(a.startLine??a.start)||1));
          const endLine=a.endLine!=null||a.end!=null
            ? Math.min(allLines.length,Math.max(startLine,Math.trunc(Number(a.endLine??a.end))))
            : Math.min(allLines.length,startLine+119);
          const outLines=[];let budget=maxChars;
          for(let idx=startLine-1;idx<endLine&&idx<allLines.length;idx++){
            if(budget<=0)break;
            const slice=allLines[idx].slice(0,budget);
            outLines.push({line:idx+1,text:slice});
            budget-=slice.length+12;
          }
          const toLine=outLines.length?outLines.at(-1).line:Math.min(startLine,allLines.length);
          const hasMore=toLine<allLines.length;
          return {
            output:rawOutKey,tool:typeof rec==="object"?(rec.tool||""):"",
            totalLines:allLines.length,totalChars:content.length,
            fromLine:outLines[0]?.line||startLine,toLine,
            ...(hasMore?{nextStartLine:toLine+1}:{}),hasMore,
            lines:outLines
          };
        }
        const rawFileKey=String(a.file??"").trim();
        const rawTableKey=String(a.table??"").trim();
        let fileRec=null,fileHandle="";
        const findFile=key=>{
          if(!key)return null;
          const direct=ctx.getFile?.(key)||ctx.files?.get?.(key);
          if(direct)return [key,direct];
          if(ctx.files?.entries){
            const low=key.toLowerCase();
            for(const [fid,rec] of ctx.files.entries()){
              if(fid.toLowerCase()===low||String(rec?.meta?.name||"").toLowerCase()===low)return [fid,rec];
            }
          }
          return null;
        };
        if(rawFileKey){
          const hit=findFile(rawFileKey);
          if(!hit){
            const avail=ctx.files?.size?[...ctx.files.keys()].join("、"):"无";
            throw Error(`未找到交付文件「${rawFileKey}」（当前已生成文件：${avail}）。`);
          }
          [fileHandle,fileRec]=hit;
        }else if(rawTableKey&&!ctx.tables?.has?.(rawTableKey)){
          const hit=findFile(rawTableKey);
          if(hit)[fileHandle,fileRec]=hit;
        }
        if(fileRec){
          const content=String(fileRec.payload?.content||"");
          const allLines=content?content.split(/\r?\n/):[];
          const fname=fileRec.meta?.name||fileHandle;
          if(a.outline){
            const headings=extractMdHeadings(content).map(h=>({line:h.line+1,level:h.level,title:h.raw}));
            return {file:fileHandle,name:fname,totalLines:allLines.length,totalChars:content.length,sections:headings};
          }
          const maxChars=Math.min(28000,Math.max(1000,Math.trunc(Number(a.maxChars)||14000)));
          if(a.search){
            const qRaw=String(a.search).trim();
            const qNorm=normalize(qRaw);
            const qTokens=qRaw.split(/\s+/).map(normalize).filter(Boolean);
            const hits=[];
            for(let idx=0;idx<allLines.length;idx++){
              const lnNorm=normalize(allLines[idx]);
              if(qNorm&&lnNorm.includes(qNorm))hits.push(idx);
              else if(qTokens.length>1&&qTokens.every(tk=>lnNorm.includes(tk)))hits.push(idx);
            }
            const ranges=[];
            for(const h of hits){
              const lo=Math.max(0,h-3),hi=Math.min(allLines.length-1,h+3);
              if(ranges.length&&lo<=ranges.at(-1)[1]+1)ranges.at(-1)[1]=Math.max(ranges.at(-1)[1],hi);
              else ranges.push([lo,hi]);
            }
            const outLines=[];let budget=maxChars,truncated=false;
            for(const [lo,hi] of ranges){
              for(let idx=lo;idx<=hi;idx++){
                const txt=allLines[idx];
                if(budget<=0){truncated=true;break;}
                const slice=txt.slice(0,budget);
                outLines.push({line:idx+1,text:slice});
                budget-=slice.length+12;
              }
              if(truncated)break;
            }
            const fromLine=outLines[0]?.line||0,toLine=outLines.at(-1)?.line||0;
            return {
              file:fileHandle,name:fname,totalLines:allLines.length,totalChars:content.length,
              search:qRaw,matchCount:hits.length,fromLine,toLine,
              hasMore:truncated,
              ...(truncated&&toLine<allLines.length?{nextStartLine:toLine+1}:{}),
              lines:outLines
            };
          }
          const startLine=Math.max(1,Math.trunc(Number(a.startLine??a.start)||1));
          const endLine=a.endLine!=null||a.end!=null
            ? Math.min(allLines.length,Math.max(startLine,Math.trunc(Number(a.endLine??a.end))))
            : Math.min(allLines.length,startLine+119);
          const outLines=[];let budget=maxChars;
          for(let idx=startLine-1;idx<endLine&&idx<allLines.length;idx++){
            if(budget<=0)break;
            const txt=allLines[idx];
            const slice=txt.slice(0,budget);
            outLines.push({line:idx+1,text:slice});
            budget-=slice.length+12;
          }
          const toLine=outLines.length?outLines.at(-1).line:Math.min(startLine,allLines.length);
          const hasMore=toLine<allLines.length;
          return {
            file:fileHandle,name:fname,totalLines:allLines.length,totalChars:content.length,
            fromLine:outLines[0]?.line||startLine,toLine,
            ...(hasMore?{nextStartLine:toLine+1}:{}),hasMore,
            lines:outLines
          };
        }
        const t=tableOf(ctx,a.table);if(!t.meta?.deskText)throw Error("请选择 Word、文本或 Markdown 附件，或传入 file:'F1' 读取已生成交付文件。");
        if(a.outline){
          const sections=[];let i=0;
          const isHeading=v=>{
            if(!v||v.length>100)return false;
            if(/^#{1,4}\s+\S/.test(v))return true;
            if(/[。！？]$/.test(v)||v.length>72)return false;
            return /^(?:第[一二三四五六七八九十\d]+[章节部题](?:\s|[：:.、]|$)|Q\d{1,2}(?:\b|[\s:：.])|[一二三四五六七八九十]+[、.．]\s*)/i.test(v);
          };
          await scan(t,ctx.signal,row=>{
            i++;const v=String(row[1]||"").trim();
            if(isHeading(v)&&sections.length<80){
              sections.push({paragraph:i,title:v.slice(0,90)});
            }
          });
          return {source:t.name,totalParagraphs:t.rowCount,sections};
        }
        const start=Math.max(1,Math.trunc(Number(a.start)||1));
        const end=a.end!=null?Math.max(start,Math.trunc(Number(a.end))):Infinity;
        const maxChars=Math.min(32000,Math.max(1000,Math.trunc(Number(a.maxChars)||22000)));
        const found=[];let i=0,budget=maxChars,lastIdx=0;
        await scan(t,ctx.signal,row=>{
          i++;
          if(i<start||i>end)return;
          const v=String(row[1]||"");
          if(budget>0 && (!a.search||normalize(v).includes(normalize(a.search)))){
            const excerpt=v.slice(0,budget);
            found.push({paragraph:i,text:excerpt});
            lastIdx=i;
            budget-=excerpt.length+12;
          }
        });
        const remaining=lastIdx>0?Math.max(0,t.rowCount-lastIdx):Math.max(0,t.rowCount-start+1);
        const hasMore=remaining>0&&(!a.end||lastIdx<end);
        return {
          source:t.name,totalParagraphs:t.rowCount,
          fromParagraph:found[0]?.paragraph||start,toParagraph:lastIdx||start,
          unreadParagraphsRemaining:remaining,
          ...(hasMore?{nextStart:(lastIdx||start)+1}:{}),hasMore,
          paragraphs:found
        };
      }
      default:throw Error("没有此工具。");
    }
  }
  globalThis.FinDeskTools=Object.freeze({methods,specs,getCanonicalSpecs,canonicalSpecsJson,getLockDomain,calc,execute,mentions});
})();
