# -*- coding: utf-8 -*-
r"""
Generate synchronized, stage-ready 15-minute verbatim spoken presentation script
for all 17 slides of `金融计量学专项优化与30题实测展示_15分钟PPT.pptx`,
plus 6 high-frequency defense Q&A prep cards.

Deliverables:
  1. ./金融计量学15分钟展示逐字讲稿.md
  2. ./金融计量学15分钟展示逐字讲稿.docx (print/iPad-ready strict monochrome #000000, 12pt)
"""

import os
import pathlib
import re
import zipfile
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

_REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT_MD = str(_REPO_ROOT / "金融计量学15分钟展示逐字讲稿.md")
OUT_DOCX = str(_REPO_ROOT / "金融计量学15分钟展示逐字讲稿.docx")

# =============================================================================
# AUTHORITATIVE 17-SLIDE VERBATIM SPOKEN SCRIPT (~3,450 spoken chars = 15:00)
# Stage cues in 【...】 or [...] are bold/italic cues for the presenter;
# pure spoken prose flows naturally at ~230 chars/min.
# =============================================================================
SLIDES = [
    {
        "num": "01",
        "sec": "封面",
        "title": "FINDEX：金融计量学专业智能体工作台与 30 题实盘评测",
        "time": "00:00–00:30",
        "dur": "0:30",
        "visual": "非对称瑞士海报封面 + 底部四大核心实证锚点",
        "paragraphs": [
            "[稳步站定，环视全场，微笑开场] 许老师好，各位同学好！今天非常荣幸能用十五分钟，向大家汇报我们围绕《金融计量学》全课程研发的专业智能体工作台——Findex。",
            "[指向右下四个大字指标] 开篇先看四个经实盘接口与自动化测试核验的硬数字：在紧扣第 1 到 14 章课纲的 30 道硕博级实盘评测中，Findex 取得专家核验均分 97.43 分、全员 30 题通过；底层 Codex 级内核跑出 95.3% 的前缀缓存命中率，输入成本直降 85.8%；系统内置 77 项确定性计量引擎，96 项单元测试与纯离线浏览器零报错通过。下面我直接围绕项目本身，从架构、算法、界面与实测展开汇报。[翻页]"
        ],
    },
    {
        "num": "02",
        "sec": "01",
        "title": "研究背景与核心痛点：通用 AI 为何难以胜任顶刊级金融计量",
        "time": "00:30–01:20",
        "dur": "0:50",
        "visual": "三栏结构对比（通用大模型 vs 通用多轮 Agent vs Findex）",
        "paragraphs": [
            "[指向左栏和中栏] 大家平时做实证论文或课程作业，一定试过直接问通用大模型。但真放到顶刊或硕博考核的标准下，通用方案有三个绕不开的硬伤。第一，通用大模型靠概率心算，小样本不足 30 习惯拿正态 1.96 代替精确 Student-t，写 Tobit 混淆条件边际效应与潜变量系数，写非对称波动率频频反置 GJR 与 EGARCH 符号，流畅段落里藏着方向性错误。",
            "第二，通用多轮 Agent 每轮都在消息头部动态改写轮次、预算与上下文，导致前缀缓存命中跌至 16.1%，长实证账单虚高五到八倍，而且串行工具阻塞、缺失全课纲专业计量算子。",
            "[指向右栏和底部黑带] 因此 Findex 的核心架构命题非常清晰：把语言规划与确定性算力彻底解耦——大模型专攻研究设计与路径编排，77 项确定性引擎与隔离沙盒保障机器精度，Codex 级前缀内核控成本，14 项程序化审计守住交付底线。[停顿 1 秒，翻页]"
        ],
    },
    {
        "num": "03",
        "sec": "02",
        "title": "Findex 金融计量学 14 章全景能力矩阵（全课纲四维闭环）",
        "time": "01:20–02:15",
        "dur": "0:55",
        "visual": "Chart 1：14 章 × 4 维能力全景矩阵 + 右侧三大课纲对齐亮点",
        "paragraphs": [
            "那么这套工作台具体覆盖了哪些课程内容？[指向左侧 14×4 矩阵] 这张能力全景矩阵完整对齐了许老师整学期 14 章、313 页以上课件，并同步吸收了第 12 到 14 章的 32 份交互式 HTML 动态实验。",
            "大家看横向四列，每一章都形成了完整闭环：77 项 FinAnalytics 确定性估计引擎、配套统计诊断与稳健性检验、14 项程序化审计护栏，以及 Stata、R、Python、LaTeX 多语言可复现代码交付。",
            "[指向红色单元格与第 11 章] 请重点留意两个设计细节：一是标红的五个单元格，对应面板 Hausman、Tobit 边际效应、PCA 的 KMO、过度差分与波动率符号极性，系统用硬护栏直接锁死高频失分点；二是我们在逐页解析第 11 章课件后，精准落地了课堂实际讲授的 MLE 三大检验、PCA 合成指数、VaR 与多元 DCC-GARCH，做到百分之百忠于实际课纲。[翻页]"
        ],
    },
    {
        "num": "04",
        "sec": "03",
        "title": "核心系统设计：Codex 级不可变前缀与锁域并发引擎",
        "time": "02:15–03:15",
        "dur": "1:00",
        "visual": "Chart 2：三联图（KV-Cache 对比、17.06M Token 账本、RwLock 并发与纪元压缩）",
        "paragraphs": [
            "既然看清了传统方案在多轮实证里又慢又贵的根源，下面看 Findex 如何借力 Codex 级内核破局。[指向图 A] 左图对比非常直观：传统动态前缀命中仅 16.1%；而 Findex 在第 0 轮就把系统指令、按字典序排序的工具声明和工作区快照冻结为不可变前缀，后续每轮只在消息最尾部追加紧凑的 turn_state 增量。在 10 轮基准回归中命中率达 89.4%，在本次 30 题实盘 DeepSeek 接口中更冲到 95.3%。",
            "[指向图 B] 中间账本把经济账算得很透彻：30 道题一共发送 1706 万输入 Token，其中 1626 万走 0.1 倍缓存价，等效计费仅 243 万，实际输入成本直降 85.8%。",
            "[指向图 C] 右图展示并发与内存双突破：ToolRouter 按五类锁域读写锁并行调度，耗时从串行 280 毫秒压到 75 毫秒、提速 3.73 倍；逼近 72% 预算时触发一次性零 LLM 纪元压缩，把上下文从 35,307 压缩到 10,548 Token，单次释放 70.1% 空间，同时通过虚拟句柄分页与运行中非破坏性插话引导，让长程实证既稳又快。[停顿 1 秒，翻页]"
        ],
    },
    {
        "num": "05",
        "sec": "04",
        "title": "双运行时隔离沙盒 FinSandbox 与 31 源免密金融情报栈",
        "time": "03:15–04:10",
        "dur": "0:55",
        "visual": "双区架构图：左 FinSandbox 双运行时隔离 + 右 7 大域 31 源免密情报栈",
        "paragraphs": [
            "[指向左区 FinSandbox] 遇到蒙特卡洛模拟或定制因子回测，就需要左边的双运行时隔离沙盒 FinSandbox。它在离线浏览器跑在禁网 iframe 与 Worker 中，在 Node 端跑在隔离 vm 域，只读暴露 77 项计量算子，算完后自动建表并写入证据账本。经红队实测，6 项逃逸全拦、死循环 311 毫秒强杀、11 项 SSRF 全阻断；本次 30 题实盘执行 310 次高居工具榜首。",
            "[指向右区情报表格] 右侧是我们实测打通的 7 大域 31 项免密零密钥情报栈，涵盖巨潮公告、SEC 10-K 章节抽取、东财 F10 与 Nasdaq 一致预期、中美收益率曲线、7×24 快讯及 arXiv/OpenAlex/Crossref 文献库，配合单轮并发扇出，零密钥直连真实市场与顶刊数据。[翻页]"
        ],
    },
    {
        "num": "06",
        "sec": "05",
        "title": "金融计量确定性引擎（上）：Chap 1–7 因果识别、面板与资产定价",
        "time": "04:10–05:10",
        "dur": "1:00",
        "visual": "Chart 3：左 Petersen 2009 FM 膨胀曲线 & Bartik BHJ + 右 Q14 事件研究 AAR/CAAR & BMP",
        "paragraphs": [
            "进入算法核心，先看前半学期第 1 到 7 章引擎。[指向图 A 红色曲线] 左图复现第 6 章 Petersen 2009 定理：持久公司效应下 T 等于 20 时，常规 Fama-MacBeth 标准误低估 3.79 倍、方差低估 14.33 倍，真实 t 等于 2 会被虚报成 7.6！引擎自动输出膨胀倍数并对照双向聚类 OLS。右下绿框验证第 4 章 Bartik BHJ ssaggregate，地区层与冲击层等价误差低至 4.44e-16 机器精度。",
            "[指向图 B 事件曲线与右下小图] 右图是第 7 章事件研究实测：除市场模型与 FF3 外补齐常数均值、Cowan 符号与 Corrado 时序秩，清晰抓出 day -2 事前泄露（t=3.34）；右下小图直观揭示事件窗方差加倍时 Patell Z（5.25）较稳健 BMP t（2.58）虚高 2.04 倍。底部四栏还完整覆盖精确 Student-t、Gu-Kelly-Xiu 样本外 R 方、U 型检验与第 5 章全套面板决策树。[翻页]"
        ],
    },
    {
        "num": "07",
        "sec": "06",
        "title": "金融计量确定性引擎（下）：Chap 9–14 受限变量、PCA 与非对称波动率",
        "time": "05:10–06:10",
        "dur": "1:00",
        "visual": "Chart 4：左 Tobit 三类边际效应与 McDonald-Moffitt 分解 + 右 GJR vs EGARCH 新闻冲击曲线",
        "paragraphs": [
            "后半学期第 9 到 14 章是高阶非线性与时间序列。[指向图 A] 左图是第 9 章 Tobit 引擎拆解：潜变量斜率 0.8000、无条件效应 0.5532（按 McDonald-Moffitt 拆为集约 48.62% 与广延 51.38%），而角点解正值条件效应仅 0.3889，绝不等于 β；同章还内置截断 MLE 与多项 Logit 边际符号反转检测。",
            "[指向图 B 新闻冲击曲线] 右图展示第 14 章非对称波动率新闻冲击曲线：负向冲击 z 等于负 2 时，红线 GJR 与绿线 EGARCH 条件方差均陡峭跃升，NIC 比值达 1.87 与 1.78 倍。但看右上绿框——两者杠杆符号严格相反：GJR 需 γ=+0.227 大于零，EGARCH 需 γ=-0.144 小于零！引擎内嵌符号约定并交由审计拦截。第 10 到 13 章同步覆盖 PSM/SCM、PCA KMO、DCC-GARCH、ARIMA 周期与 VAR 排序敏感性。[翻页]"
        ],
    },
    {
        "num": "08",
        "sec": "07",
        "title": "对称 14/14 确定性审计矩阵（<20ms）与 27 项渐进式技能体系",
        "time": "06:10–07:00",
        "dur": "0:50",
        "visual": "左 7×2 十四引擎审计矩阵 + 右上 96.0% 实盘通过率 + 右中三大硬护栏 + 右下 27 项技能",
        "paragraphs": [
            "算得准还要写得零差错，如何防止大模型在撰写正文时抄错数字或前后矛盾？[指向左侧 7×2 矩阵] 答案就是这套在浏览器和 Node 端位级对称的 14 项程序化审计矩阵，单次全文核验不到 20 毫秒，直接把正文每一个表格与数字同 FactLedger 工具账本逐条硬核对，覆盖纵向加总、会计恒等式、DOI 溯源与三线表规范。",
            "[指向标红的 12、13 号引擎与右框] 标红的两大引擎内置三组金融计量红线：E10 守护 Hausman 与 Tobit 边际效应纪律，E11 拦截不合格 KMO 与过度差分，A5 锁死 GJR 与 EGARCH 相反杠杆极性与平稳条件。实盘触发审计的 25 题有 24 题一次零错通过，通过率达 96.0%。右下 27 项领域技能采用渐进按需披露，既传递专业规范又不污染不可变前缀。[翻页]"
        ],
    },
    {
        "num": "09",
        "sec": "08",
        "title": "前端工作台设计展示（一）：极简纸张美学与 Codex 实时协同",
        "time": "07:00–07:55",
        "dur": "0:55",
        "visual": "两张 2880×1800 Retina 实机界面（ui-01 首页亮色 + ui-02 Codex 运行态）与 ①–⑥ 标号",
        "paragraphs": [
            "接下来把目光拉回研究者的日常操作台，这两页是 2880×1800 Retina 实机前端界面。[指向左图标号 ① ② ③] 左边是低视觉疲劳的暖纸首页：标号 ① 提供快速、标准、深度三档推理预算控费；标号 ② 键入斜杠即可呼出 22 类研究模板，覆盖科研计量、公司金融与投研风控，像多表面板实证与资产定价都能一键启动；标号 ③ 实时展示 128K 上下文占比环与本地运行状态。",
            "[指向右图标号 ④ ⑤ ⑥] 右边是任务执行中的 Codex 实时协同画面：标号 ④ 的“并行调用 ×4”徽章直观呈现多工具并发波次；标号 ⑤ 的四阶段执行蓝图让数据核验、确定性建模、交付与 14 项审计全链路透明；最实用的是底部标号 ⑥，研究者无需中断已算成果即可非破坏性插话排队补充需求，右侧同步显示 89% 缓存命中状态。[翻页]"
        ],
    },
    {
        "num": "10",
        "sec": "09",
        "title": "前端工作台设计展示（二）：顶刊三线表、复现代码与深色审计",
        "time": "07:55–08:50",
        "dur": "0:55",
        "visual": "两张 2880×1800 Retina 实机界面（ui-03 三线表与 .do 分屏 + ui-04 深色 14 项审计）与 ①–⑥ 标号",
        "paragraphs": [
            "[指向左图标号 ① ② ③] 执行完毕的交付界面同样按顶刊标准打磨：标号 ① 按《经济研究》与 RFS 规范自动排版三线回归表，附带括号标准误、显著性星号和可点击 DOI 溯源芯片；标号 ② 右侧分屏同屏展示可运行的 Stata 17 .do 复现脚本；标号 ③ 一键导出 JSON、8 套活公式 Excel、Stata、R、Python 与 LaTeX 六类学术格式。",
            "[指向右图标号 ④ ⑤ ⑥] 右边切换到深森暗夜审计模式：标号 ④ 显示审稿人 #2 独立质检 0 错 0 提示；标号 ⑤ 自动签发唯一证据链指纹 #7c41e9f08a3b；标号 ⑥ 逐条留痕 14 项矩阵全绿通过，彻底告别 AI 黑盒。[停顿 1 秒，翻页]"
        ],
    },
    {
        "num": "11",
        "sec": "10",
        "title": "30 道 100% 课纲内硕博级实测体系与对抗陷阱设计",
        "time": "08:50–09:35",
        "dur": "0:45",
        "visual": "左四大课程模块三线表 + 右三项规模锚点与五维 100 分制评分条",
        "paragraphs": [
            "好不好用，必须拿实盘硬考检验。[指向左侧模块表与右上三卡] 我们紧扣第 1 到 14 章课件组卷 30 道硕博级考题，15 道理论推导配 15 道 CSV 实证，附带 22 份全新合成数据集、共 21,174 行观测，埋设伪 U 型、禁用回归、空集 AR、PSM 过度预测、VAR 排序漂移等全套经典陷阱。",
            "[指向右下五维评分条] 评分实行五维百分制——理论 25、真值精度 30、陷阱识别 25、工具与审计 10、学术规范 10。全部 30 题统一调用 DeepSeek-Flash Live API 单次跑完，不挑题不重跑，同步公开自动正则原分与专家核验分。[翻页]"
        ],
    },
    {
        "num": "12",
        "sec": "11",
        "title": "30 题实盘 API 总成绩与 13 个内容章节得分全景",
        "time": "09:35–10:35",
        "dur": "1:00",
        "visual": "Chart 5：13 章节原始自动分 vs 专家核验分哑铃图 + 右侧 97.43 成绩看板",
        "paragraphs": [
            "[指向右侧 97.43 主看板与左图哑铃图] 这是 30 题实盘总成绩。空心圆是未改动的自动正则原分 91.05，实心圆是逐题查验日志、仅剔除 Unicode 下标与无空格 LaTeX 正则误判后的专家核验分——均分高达 97.43，中位数直接触顶 100.0！",
            "[指向右侧三张统计卡与左图章节] 三个亮点十分突出：第一，30 题 100% 超过 80 分及格线，28 题在 90 分以上，19 题拿满 100；第二，理论题 97.06 与实证题 97.79 高度均衡不偏科；第三，第 1 到 4 章连续满分，高阶的第 13 章 VAR 与第 14 章 GARCH 分别拿 97.92 与 98.50。唯一低于 92 分的第 12 章 89.72 源于 Q24 一处真实失误，稍后坦诚复盘。[翻页]"
        ],
    },
    {
        "num": "13",
        "sec": "12",
        "title": "逐题得分分布、805 次实盘工具链调用与延迟画像",
        "time": "10:35–11:35",
        "dur": "1:00",
        "visual": "Chart 6：左 Q01–Q30 逐题柱图 + 右 Top 10 工具调用频率图 + 底部四项遥测",
        "paragraphs": [
            "[指向图 A 逐题分布] 拉近看 Q01 到 Q30 逐题分布：黑色理论题与绿色实证题齐头并进，19 题满格 100，仅标红的 Q17（86.7）、Q18（94.0）和 Q24（88.0）存在真实扣分。",
            "[指向图 B 工具频率与底部遥测] 右图揭开了高分密码：30 题共完成 805 次实盘工具调用，均 26.8 次/题！隔离沙盒 run_script 以 310 次（38.5%）遥遥领先，搭配 excerpt 精读 59 次、calculate 46 次、estimate 40 次与 papers 35 次，真正用代码算力替代心算。即便交互如此密集，全卷中位耗时仍稳在 84.4 秒，实盘前缀缓存稳守 95.3%，审计通过率达 96.0%。[翻页]"
        ],
    },
    {
        "num": "14",
        "sec": "13",
        "title": "经典难题深度实证：过度识别冲突、正性悖论、ADF 低功效与 VAR 排序剧变",
        "time": "11:35–12:35",
        "dur": "1:00",
        "visual": "Chart 7：2×2 四宫格实盘难题拆解（Q08 / Q18 / Q26 / Q28）",
        "paragraphs": [
            "这一页通过四道代表性难题，直观检验系统的推演深度。[指向左上 Q08] Q08 中系统算出 Hansen J 等于 40.50，指出两单 IV 的 95% AR 区间互不重叠、联合 AR 为空集，并揭示 Bartik 冲击标准误 0.270 显著宽于地区层 0.184；[指向右上 Q18] Q18 精准拆解 64.3% 选择偏误，直指高 AUC 0.99 会把倾向得分推向 0/1 两极、摧毁共同支撑。",
            "[指向左下 Q26 与右下 Q28] 左下 Q26 更硬核——模型在沙盒里现场跑完 500 次蒙特卡洛模拟，证明 φ=0.96、T=100 时 ADF 5% 功效仅 7.0%，有力批驳“不拒绝即随机游走”；右下 Q28 精确量化 Cholesky 排序翻转导致 2 期方差分解剧变 47.04 个百分点（实证 CSV 漂移 37.28 pp），并给出外生排序与广义脉冲响应对策。[翻页]"
        ],
    },
    {
        "num": "15",
        "sec": "14",
        "title": "诚实失分归因、引擎误报复盘与工程闭环",
        "time": "12:35–13:25",
        "dur": "0:50",
        "visual": "四行学术三线法医诊断表 + 底部双栏透明纪律与核心洞察",
        "paragraphs": [
            "严谨的科研汇报绝不能报喜不报忧，必须把短板摊在阳光下做一次彻底的“法医复盘”。[指向表格四行] 全卷真实扣分集中在三处：第一，Q24 已经准确算出 1.8829 倍的标准误膨胀，但后半段脱离工具口算误把乘号写成了除号，扣 12 分；第二，Q17 的 CSV 实证估计全对，但手推上截断逆米尔斯比错套了下截断公式，扣 13.3 分；第三，Q18 计算匹配前二元 SMD 时用了总体标准差 0.50 而非组内合并 0.40，扣 6 分。另外第四行解释了全卷唯一一次审计报警——正文正确写出“1 减 0 除以 120 等于 100%”，审计正则漏读了前缀“1 减”，本身并无算错。",
            "[指向右下红框] 这张法医表给出整个项目最珍贵的洞察：77 项确定性引擎和沙盒零失误，全部真错无一例外都发生在理论题里大模型脱离工具口算的一瞬间！后续只需强制解析换算与尾概率也走沙盒断言，就能彻底堵死心算漏洞。[停顿 1 秒，翻页]"
        ],
    },
    {
        "num": "16",
        "sec": "15",
        "title": "全栈零依赖工程质量与纯离线 Chromium (file://) 位级验证",
        "time": "13:25–14:15",
        "dur": "0:50",
        "visual": "3×2 超大数字工程质检矩阵 + 底部跨运行时位级一致性黑带",
        "paragraphs": [
            "[指向六个大字 KPI] 面向课堂与科研，我们的工程底线是零依赖、可离线、可复现：96 项单元测试全通，163 项全栈集成与安全 QA 全通，更在无网、零 Node 服务的纯离线 Chromium 本地 file 协议下，完成全部 48 项核心引擎、8 套活公式 Excel 与 6 种代码导出实测。",
            "[指向底部黑色一致性条] 离线浏览器与 Node 端审计指纹做到 bit-for-bit 逐位一致；整套系统零外部 npm 依赖，最终浓缩为一个仅 3.49 MB 的单文件 Findex.html，拷到任意电脑双击即用，零密钥泄露、零本地写盘、零残留进程。[翻页]"
        ],
    },
    {
        "num": "17",
        "sec": "16",
        "title": "总结、方法论启示与 Q&A",
        "time": "14:15–15:00",
        "dur": "0:45",
        "visual": "深碳黑瑞士收官海报：左三大方法论启示 + 右 Q&A 与四大终局锚点",
        "paragraphs": [
            "[放缓语速，目光沉稳，指向左侧三条启示] 最后用三句话收束 Findex 的方法论启示：第一，确定性计量算力是科研底线——77 项引擎与隔离沙盒让模型告别猜数；第二，Codex 级架构是实用杠杆——95.3% 缓存命中与 85.8% 成本压降让深度实证真正用得起；第三，可复现与诚实透明是学术灵魂——从三线表、复现代码、14 项证据链签名到坦诚的法医复盘，每一行数字皆可追溯。",
            "[停顿 2 秒，微笑致意] 我的汇报到此结束。衷心感谢许泳昊老师一学期的悉心指导与各位同学的聆听！欢迎大家批评指正，也可随时双击 3.49 MB 单文件做离线演示，谢谢！"
        ],
    },
]

QA_CARDS = [
    {
        "q": "Q1. 为什么用纯原生 JavaScript 写 77 项计量引擎，而不是直接调用 Python/Stata？精度怎么保证？",
        "key": "零环境离线教学 + 对照 SciPy/Stata 交叉验算 + 自动导出 .do/.R/.py 二次复核",
        "a": "老师这个问题非常核心。第一是零门槛可及性：纯原生零依赖 JS 可打包成 3.49 MB 单文件 HTML，在无网课堂或任意电脑双击浏览器即开即用，且通过纯离线 Chromium 48 项实测。第二是精度不妥协：所有矩阵分解、MLE 迭代、聚类标准误和 GARCH 似然优化均对照 Python SciPy 与 Stata 17 交叉验证，如 Bartik 冲击层与地区层误差低至 4.44e-16，同时自动导出标准 .do/.R/.py 脚本，研究者可随时在 Stata 中一键复核。"
    },
    {
        "q": "Q2. 30 题实盘 95.3% 的 KV-Cache 命中率具体是怎么做到的？多轮工具调用不会破坏前缀吗？",
        "key": "不可变前缀 + 字典序工具声明 + 尾部 <turn_state> 增量 + 72% 纪元压缩",
        "a": "核心靠三条前缀纪律：首先，第 0 轮冻结系统指令、字典序排序的工具 Schema 与初始工作区快照，全程字节不变；其次，把动态变化的轮次、预算与账本从消息头部剥离，只以紧凑 <turn_state> 追加到最新消息最尾部且历史永久只读；最后，达 72% 预算时用一次性确定性纪元压缩替代毁缓存的滑动窗口。三管齐下，1706 万实盘输入命中 1626 万，直接省下 85.8% 成本。"
    },
    {
        "q": "Q3. 怎么证明大模型在 30 道课纲题里不是靠预训练记忆“背答案”，而是真的在算？",
        "key": "22 份全新合成 DGP CSV + 805 次实盘工具日志 + 沙盒现场蒙特卡洛 + 账本核验",
        "a": "我们从数据和日志双重锁死。一方面，15 道实证题附带的 22 份 CSV、21,174 行观测全部由固定种子全新生成，互联网上不存在现成答案；另一方面，全卷留下 805 次实盘工具调用日志，其中 run_script 在沙盒跑了 310 次——像 Q26 的 500 次蒙特卡洛 ADF 功效模拟、Q08 空集 AR 区间和 Q14 逐日异常收益，全部可逐行溯源并与 FactLedger 严丝合缝。"
    },
    {
        "q": "Q4. Q24、Q17、Q18 三道题的扣分，反映出当前系统怎样的能力边界与局限？",
        "key": "确定性引擎零失误 vs 理论解析口算脆性 + 沙盒断言闭环",
        "a": "这三处诚实扣分恰恰划清了边界：凡是进入 77 项引擎和沙盒计算的实证步骤几乎零失误；而 Q24 乘除写反、Q17 上截断 IMR 错套下截断公式、Q18 二元 SMD 用总体标准差而非组内合并标准差，全发生在纯理论推导中大模型脱离工具手算的环节。这说明模型缺少代码约束时仍有代数漂移风险，下一步把解析换算与尾概率也强制纳入沙盒断言即可彻底堵死。"
    },
    {
        "q": "Q5. 老师或同学想在课堂作业或论文复现中使用 Findex，具体怎么操作复现？",
        "key": "双击 3.49 MB 单文件 + 拖入 CSV + 右侧导出 Stata .do/.R/.py/.tex + 指纹溯源",
        "a": "门槛极低：直接双击 3.49 MB 单文件 Findex.html 即可在离线浏览器打开工作台，拖入 CSMAR 或课程 CSV，按斜杠选用预设计量模板即可输出三线表与审计档案；同时右侧分屏自动生成对应的 Stata 17 .do、R、Python 脚本与带唯一 SHA 证据链指纹的审计报告，审稿人或同学可直接在 Stata 中一键重跑复核。"
    },
    {
        "q": "Q6. 和通用大模型插件或 WorkBuddy 等通用编码 Agent 相比，Findex 的核心差异是什么？",
        "key": "专精 (77 算子) · 防呆 (14 项审计) · 省钱 (95.3% 缓存) · 离线 (3.49 MB 零依赖)",
        "a": "用四个词概括：专精、防呆、省钱、离线。专精指内置 77 项对齐金融计量 14 章的确定性算子；防呆指 14 项对称程序化审计在 20 毫秒内拦截 Hausman、KMO、过度差分与杠杆符号写反；省钱指 Codex 不可变前缀跑出 95.3% 命中与 85.8% 成本压降；离线指零 npm 依赖、3.49 MB 单文件无网即开即用，这是云端通用 Agent 难以替代的学术与教学优势。"
    },
]


def count_spoken_chars(text):
    """Count pure spoken Chinese+alphanumeric words (excluding [stage cues])."""
    clean = re.sub(r"\[[^\]]+\]", "", text)
    # Count Chinese chars + English word tokens + numbers
    zh = len(re.findall(r"[\u4e00-\u9fff]", clean))
    en_num = len(re.findall(r"[A-Za-z0-9]+(?:[./×%-][A-Za-z0-9]+)*", clean))
    return zh, en_num, zh + en_num


def write_markdown():
    lines = []
    lines.append("# Findex 金融计量学 15 分钟展示逐字讲稿（含高频答辩 Q&A 备答卡）\n")
    lines.append("- **匹配演示文稿**：`金融计量学专项优化与30题实测展示_15分钟PPT.pptx`（共 17 页，16:9 瑞士国际主义平面设计风格）")
    lines.append("- **汇报对象与场景**：中南财经政法大学 金融工程系 · 《金融计量学》课程结课项目汇报（授课教师：许泳昊）")
    lines.append("- **目标时长与语速**：精确 **15 分钟**（约 **220–240 字/分钟** 沉稳学术汇报语速，含自然停顿与翻页节奏）")
    lines.append("- **舞台提示规范**：方括号内如 `[停顿 2 秒]`、`[指向左图]`、`[翻页]` 为动作与眼神提示，演讲时不读出。\n")

    lines.append("## 一、15 分钟节奏总控表\n")
    lines.append("| 页码 | 章节 | 幻灯片标题 | 建议时段 | 时长 | 口播字数 | 关键视觉锚点 |")
    lines.append("| :-: | :-: | :--- | :---: | :---: | ---: | :--- |")

    total_zh = 0
    total_units = 0
    slide_counts = []
    for s in SLIDES:
        joined = "".join(s["paragraphs"])
        zh, en, tot = count_spoken_chars(joined)
        total_zh += zh
        total_units += tot
        slide_counts.append((zh, en, tot))
        lines.append(f"| Slide {s['num']} | {s['sec']} | {s['title']} | `{s['time']}` | {s['dur']} | {tot} | {s['visual']} |")

    est_min = total_zh / 225.0
    lines.append(f"\n> **全篇口播统计**：正文 17 页合计纯汉字 **{total_zh}** 字（含英文术语与数字共 **{total_units}** 字词），按约 225–240 字/分钟自然学术汇报语速纯口播约 **{est_min:.1f} 分钟**，配合页间自然停顿与翻页精确契合 **15:00**。\n")

    lines.append("---\n")
    lines.append("## 二、逐页 15 分钟逐字讲稿（Slide 01 – Slide 17）\n")
    for s, (zh, en, tot) in zip(SLIDES, slide_counts):
        lines.append(f"### [Slide {s['num']} · {s['title']} · {s['time']}]")
        lines.append(f"> **时长**：{s['dur']} ｜ **口播约**：{tot} 字 ｜ **视觉焦点**：{s['visual']}\n")
        for p in s["paragraphs"]:
            lines.append(p + "\n")

    lines.append("---\n")
    lines.append("## 三、高频答辩 Q&A 备答卡（6 题 · 每题约 30 秒口播）\n")
    for card in QA_CARDS:
        _, _, qtot = count_spoken_chars(card["a"])
        lines.append(f"### {card['q']}")
        lines.append(f"- **破题关键词**：{card['key']}（口播约 {qtot} 字 · 约 {qtot/235*60:.0f} 秒）")
        lines.append(f"- **参考口播**：{card['a']}\n")

    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Wrote Markdown script -> {OUT_MD} (spoken units={total_units}, zh={total_zh}, est={est_min:.2f} min)")
    return total_zh, total_units, slide_counts


# =============================================================================
# PRINT-READY STRICT MONOCHROME (#000000) WORD SCRIPT FOR STAGE / IPAD READING
# =============================================================================
def set_para_borders(p, top_sz=None, bottom_sz=None):
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    for edge, sz in [("top", top_sz), ("bottom", bottom_sz)]:
        if sz:
            b = OxmlElement(f"w:{edge}")
            b.set(qn("w:val"), "single")
            b.set(qn("w:sz"), str(sz))  # 1/8 pt
            b.set(qn("w:space"), "4")
            b.set(qn("w:color"), "000000")
            pBdr.append(b)
    pPr.append(pBdr)


def set_cell_borders_black(cell, top_sz=None, bottom_sz=None):
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = OxmlElement("w:tcBorders")
    for edge in ("top", "bottom", "left", "right"):
        b = OxmlElement(f"w:{edge}")
        sz = top_sz if edge == "top" else (bottom_sz if edge == "bottom" else None)
        if sz:
            b.set(qn("w:val"), "single")
            b.set(qn("w:sz"), str(sz))
            b.set(qn("w:space"), "0")
            b.set(qn("w:color"), "000000")
        else:
            b.set(qn("w:val"), "none")
        tcBorders.append(b)
    tcPr.append(tcBorders)


def set_run_font(run, zh_font="微软雅黑", en_font="Times New Roman", size_pt=12, bold=False, italic=False):
    run.font.name = en_font
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor(0x00, 0x00, 0x00)
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:eastAsia"), zh_font)
    rFonts.set(qn("w:ascii"), en_font)
    rFonts.set(qn("w:hAnsi"), en_font)


def add_stage_paragraph(doc, text, size_pt=12.0, space_after=8, first_indent_cm=0.85):
    """Render spoken text comfortably at 12pt pure black with bold-italic [stage cues]."""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.line_spacing = 1.48
    pf.space_before = Pt(0)
    pf.space_after = Pt(space_after)
    pf.first_line_indent = Cm(first_indent_cm)

    parts = re.split(r"(\[[^\]]+\])", text)
    for part in parts:
        if not part:
            continue
        r = p.add_run(part)
        if part.startswith("[") and part.endswith("]"):
            set_run_font(r, zh_font="黑体", en_font="Arial", size_pt=10.5, bold=True, italic=True)
        else:
            set_run_font(r, zh_font="宋体", en_font="Times New Roman", size_pt=size_pt, bold=False, italic=False)
    return p


def add_page_number_field(paragraph):
    r1 = paragraph.add_run("— ")
    set_run_font(r1, zh_font="宋体", en_font="Times New Roman", size_pt=9.5)
    fldSimple = OxmlElement("w:fldSimple")
    fldSimple.set(qn("w:instr"), "PAGE")
    r_num = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    col = OxmlElement("w:color")
    col.set(qn("w:val"), "000000")
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), "19")
    rPr.append(col)
    rPr.append(sz)
    r_num.append(rPr)
    t = OxmlElement("w:t")
    t.text = "1"
    r_num.append(t)
    fldSimple.append(r_num)
    paragraph._p.append(fldSimple)
    r2 = paragraph.add_run(" —")
    set_run_font(r2, zh_font="宋体", en_font="Times New Roman", size_pt=9.5)


def write_docx(total_zh, total_units, slide_counts):
    doc = Document()

    # A4 portrait, generous comfortable stage-reading margins
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(2.2)
    sec.bottom_margin = Cm(2.2)
    sec.left_margin = Cm(2.4)
    sec.right_margin = Cm(2.4)
    sec.different_first_page_header_footer = False

    # Running Header (strict #000000 monochrome)
    hdr = sec.header
    hp = hdr.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hp.add_run("Findex 金融计量学 15 分钟展示逐字讲稿（匹配 17 页 PPT）")
    set_run_font(hr, zh_font="宋体", en_font="Times New Roman", size_pt=9.0)
    set_para_borders(hp, bottom_sz=4)

    # Running Footer (centered page number — X —)
    ftr = sec.footer
    fp = ftr.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_page_number_field(fp)

    # Default Normal style pure black
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal.font.color.rgb = RGBColor(0x00, 0x00, 0x00)

    # ── Page 1 Masthead & 15-Min Pacing Cheat-Sheet ─────────────────────────
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(2)
    p_title.paragraph_format.space_after = Pt(6)
    rt = p_title.add_run("Findex 金融计量学 15 分钟展示逐字讲稿")
    set_run_font(rt, zh_font="黑体", en_font="Arial", size_pt=18, bold=True)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(10)
    rs = p_sub.add_run("中南财经政法大学《金融计量学》（授课教师：许泳昊）  |  匹配 17 页演示文稿  |  含高频答辩 Q&A 备答卡")
    set_run_font(rs, zh_font="宋体", en_font="Times New Roman", size_pt=9.2)
    set_para_borders(p_sub, bottom_sz=8)

    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_meta.paragraph_format.space_before = Pt(4)
    p_meta.paragraph_format.space_after = Pt(8)
    p_meta.paragraph_format.line_spacing = 1.35
    rm1 = p_meta.add_run("演讲提示：")
    set_run_font(rm1, zh_font="黑体", en_font="Arial", size_pt=10.5, bold=True)
    rm2 = p_meta.add_run(
        f"正文 17 页纯汉字共 {total_zh} 字（含英文与数字共 {total_units} 字词），按 225–240 字/分钟自然学术语速纯口播约 {total_zh/225.0:.1f} 分钟，"
        "配合页间自然停顿与翻页精确契合 15:00。文中加粗斜体方括号如 [停顿 2 秒] / [指向右图] / [翻页] 为舞台动作提示，口播时不读出。"
    )
    set_run_font(rm2, zh_font="宋体", en_font="Times New Roman", size_pt=10.5)

    p_h0 = doc.add_paragraph()
    p_h0.paragraph_format.space_before = Pt(4)
    p_h0.paragraph_format.space_after = Pt(6)
    p_h0.paragraph_format.keep_with_next = True
    rh0 = p_h0.add_run("一、15 分钟节奏总控速查表（上台前 10 秒扫视核对）")
    set_run_font(rh0, zh_font="黑体", en_font="Arial", size_pt=12.5, bold=True)

    # Compact Academic Three-Line Pacing Table
    tbl = doc.add_table(rows=len(SLIDES) + 1, cols=5)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    col_widths_cm = [1.55, 7.65, 2.55, 1.35, 3.10]
    headers = ["页码", "幻灯片核心标题", "建议时段", "字数", "口播提醒"]

    for ci, htxt in enumerate(headers):
        cell = tbl.cell(0, ci)
        cell.width = Cm(col_widths_cm[ci])
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci in (0, 2, 3) else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(htxt)
        set_run_font(r, zh_font="黑体", en_font="Arial", size_pt=9.0, bold=True)
        set_cell_borders_black(cell, top_sz=12, bottom_sz=6)

    cues_short = [
        "锚定 97.43 / 95.3% / 77 / 96",
        "解耦规划与算力",
        "14×4 矩阵 + Ch11 实授对齐",
        "16.1%→95.3%, -85.8%, 3.73×",
        "FinSandbox 310次 + 31 源",
        "Petersen 3.79×, BHJ, BMP",
        "Tobit 3ME, GJR/EGARCH 极性",
        "14 引擎 <20ms, E10/E11/A5",
        "指 ①–⑥：模板/并行/插话",
        "指 ①–⑥：三线表/.do/暗夜审计",
        "15+15 题, 21,174 行, 5 维",
        "97.43 vs 91.05, 30/30 通过",
        "805 次工具, run_script 310",
        "Q08/Q18/Q26 7%/Q28 47pp",
        "坦诚复盘 Q24/Q17/Q18/E2",
        "96/163/48, 3.49MB, 零依赖",
        "三句收束 + 致谢许老师",
    ]
    for ri, (s, (_, _, tot), cue) in enumerate(zip(SLIDES, slide_counts, cues_short), start=1):
        row = tbl.rows[ri]
        # Prevent row splitting across pages
        trPr = row._tr.get_or_add_trPr()
        trPr.append(OxmlElement("w:cantSplit"))
        vals = [f"S{s['num']}", s["title"], s["time"], str(tot), cue]
        is_last = (ri == len(SLIDES))
        for ci, v in enumerate(vals):
            cell = row.cells[ci]
            cell.width = Cm(col_widths_cm[ci])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if ci in (0, 2, 3) else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(1.5)
            p.paragraph_format.space_after = Pt(1.5)
            r = p.add_run(v)
            set_run_font(r, zh_font="宋体", en_font="Times New Roman", size_pt=8.6, bold=(ci == 0))
            set_cell_borders_black(cell, bottom_sz=12 if is_last else None)

    # Repeat header if table ever splits
    tbl.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))

    doc.add_page_break()

    # ── Main Verbatim Script (Slide 01 – Slide 17) ──────────────────────────
    p_sec2 = doc.add_paragraph()
    p_sec2.paragraph_format.space_before = Pt(0)
    p_sec2.paragraph_format.space_after = Pt(10)
    p_sec2.paragraph_format.keep_with_next = True
    rsec2 = p_sec2.add_run("二、逐页 15 分钟舞台逐字讲稿（Slide 01 – Slide 17）")
    set_run_font(rsec2, zh_font="黑体", en_font="Arial", size_pt=14, bold=True)

    for s, (_, _, tot) in zip(SLIDES, slide_counts):
        # Clean monochrome slide cue header bar (top 1.0pt + bottom 0.5pt black rules)
        p_sh = doc.add_paragraph()
        p_sh.paragraph_format.space_before = Pt(12)
        p_sh.paragraph_format.space_after = Pt(3)
        p_sh.paragraph_format.keep_with_next = True
        set_para_borders(p_sh, top_sz=8, bottom_sz=4)
        r_sh = p_sh.add_run(f"[Slide {s['num']} · {s['title']} · {s['time']}]")
        set_run_font(r_sh, zh_font="黑体", en_font="Arial", size_pt=12.0, bold=True)

        p_cue = doc.add_paragraph()
        p_cue.paragraph_format.space_before = Pt(2)
        p_cue.paragraph_format.space_after = Pt(6)
        p_cue.paragraph_format.keep_with_next = True
        r_cue = p_cue.add_run(f"时长：{s['dur']}  ｜  口播约：{tot} 字  ｜  视觉焦点：{s['visual']}")
        set_run_font(r_cue, zh_font="宋体", en_font="Times New Roman", size_pt=9.5, italic=True)

        for idx, para_txt in enumerate(s["paragraphs"]):
            add_stage_paragraph(doc, para_txt, size_pt=12.0, space_after=7 if idx < len(s["paragraphs"]) - 1 else 10)

    # ── Bonus Section: 6 High-Frequency Defense Q&A Prep Cards ──────────────
    doc.add_page_break()
    p_sec3 = doc.add_paragraph()
    p_sec3.paragraph_format.space_before = Pt(0)
    p_sec3.paragraph_format.space_after = Pt(10)
    p_sec3.paragraph_format.keep_with_next = True
    set_para_borders(p_sec3, bottom_sz=8)
    rsec3 = p_sec3.add_run("三、高频答辩 Q&A 备答卡（6 题 · 每题约 30 秒口播）")
    set_run_font(rsec3, zh_font="黑体", en_font="Arial", size_pt=14, bold=True)

    for card in QA_CARDS:
        _, _, qtot = count_spoken_chars(card["a"])
        pq = doc.add_paragraph()
        pq.paragraph_format.space_before = Pt(10)
        pq.paragraph_format.space_after = Pt(3)
        pq.paragraph_format.keep_with_next = True
        rq = pq.add_run(card["q"])
        set_run_font(rq, zh_font="黑体", en_font="Arial", size_pt=11.5, bold=True)

        pk = doc.add_paragraph()
        pk.paragraph_format.space_before = Pt(0)
        pk.paragraph_format.space_after = Pt(4)
        pk.paragraph_format.keep_with_next = True
        rk1 = pk.add_run("破题要点：")
        set_run_font(rk1, zh_font="黑体", en_font="Arial", size_pt=10.0, bold=True)
        rk2 = pk.add_run(f"{card['key']}（约 {qtot} 字 · 约 {qtot/235*60:.0f} 秒）")
        set_run_font(rk2, zh_font="宋体", en_font="Times New Roman", size_pt=10.0, italic=True)

        add_stage_paragraph(doc, card["a"], size_pt=11.5, space_after=8, first_indent_cm=0.80)

    doc.save(OUT_DOCX)
    # Clean ZIP folder entries if any (best practice from docx/SKILL.md)
    tmp_zip = OUT_DOCX + ".clean"
    with zipfile.ZipFile(OUT_DOCX, "r") as zin, zipfile.ZipFile(tmp_zip, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if not item.filename.endswith("/"):
                zout.writestr(item, zin.read(item.filename))
    os.replace(tmp_zip, OUT_DOCX)
    print(f"Wrote monochrome DOCX script -> {OUT_DOCX} ({os.path.getsize(OUT_DOCX):,} bytes)")


def audit_deliverables():
    # 1. Check zero version/iteration leaks in MD
    md_txt = open(OUT_MD, encoding="utf-8").read()
    leaks = []
    for pat in [r"\bv[2345]\.\d\b", r"\bWave\s*\d+", r"升级前", r"六代回归"]:
        hits = re.findall(pat, md_txt, re.I)
        if hits:
            leaks.append((pat, hits))
    # 2. Check strict monochrome XML in DOCX (zero non-000000 colors, zero colored shading)
    non_black = []
    with zipfile.ZipFile(OUT_DOCX, "r") as z:
        for name in z.namelist():
            if name.startswith("word/") and name.endswith(".xml") and any(
                k in name for k in ("document", "header", "footer")
            ):
                xml = z.read(name).decode("utf-8", errors="ignore")
                for col in re.findall(r'w:color\s+w:val="([^"]+)"', xml):
                    if col.lower() not in ("000000", "auto"):
                        non_black.append((name, "color", col))
                for shd in re.findall(r'w:fill="([^"]+)"', xml):
                    if shd.lower() not in ("ffffff", "auto"):
                        non_black.append((name, "fill", shd))
    print(f"AUDIT: version_leaks={leaks}, non_black_xml={non_black}")


if __name__ == "__main__":
    zh, tot, counts = write_markdown()
    write_docx(zh, tot, counts)
    audit_deliverables()
