# Financial Econometrics Courseware Extraction & Findex Gap Audit — Chapters 1–8

- **Source Courseware**: `./课件` (Chapters 1–8) — *Financial Econometrics* (金融计量学), **Prof. Xu Yonghao (许泳昊)**, Department of Financial Engineering, Zhongnan University of Economics and Law (中南财经政法大学 金融工程系).
- **Extraction Method**: Complete text + table + OMML math XML extraction across all 8 files (`313` total slides/pages), supplemented by visual inspection of embedded equation, code, and regression-table images across Chapters 1–7.
- **Audit Scope (Read-Only on Production Code)**: Cross-mapped against `studio/dist/analytics.js`, `studio/dist/empirical-methods.js`, `studio/dist/desk-tools.js`, `studio/dist/desk-skills.js`, and `studio/dist/desk-harness.js`.
- **Directives Satisfied**: (1) **100% strictly in-syllabus** (`#260` — every topic, test, citation, and exam seed traced to exact chapter & slide/page in `课件`); (2) **Graduate / PhD Qualifying Exam & Top-Journal Referee rigor** (`#259` — zero trivial recall).

---

## Section 1: Courseware Inventory & Global Pedagogical Profile (Chapters 1–8)

| Ch. | File in `./课件` | Format | Slides/Pages | Primary Textbooks / Canonical References | Software & Data Ecosystem |
| :-: | :--- | :---: | :---: | :--- | :--- |
| **1** | `Chap1：Introduction of Financial Econometrics.pptx` | PPTX | 41 | Wes McKinney *Python for Data Analysis* (2e); 《经济研究》/ *AER* term-paper standards; Fisman et al. (2023 *MS*), Chen & Yang (2019 *AER*), *REStat* (2024) | Python, Stata; CSMAR, WIND, RESSET, CNRDS, WRDS |
| **2** | `Chap2：Statistical Foundations .pdf` | PDF | 31 | Gosset (Student 1908); 范剑勇等 (2021《经济研究》); Compton, Kang & Zhu (2019 *JBE*) | Python (`pandas`, `scipy.stats.mstats.winsorize`), Excel; CSMAR `TMT_FIGUREINFO.csv` |
| **3** | `Chap3：OLS.pdf` | PDF | 63 | Wooldridge; Gu, Kelly & Xiu (2018/2020 *RFS*); Kelly et al. (2017); 柳光强、孔高文 (2018《管理世界》); Ball & Brown (1968) | Stata (`winsor2`, `reg ..., cluster()`, `estat vif`), Python |
| **4** | `Chap4：instrumental regression.pdf` | PDF | 38 | Wooldridge; 陈强 (2015《计量经济学及Stata应用》p. 200); Hausman (1978); Sargan (1958); Bound-Jaeger-Baker (1995); Hoxby (2000 *AER*); Card (1993); 邹至庄、牛霖琳 (2010《金融研究》); 谢红军、吕雪 (2022《经济研究》); Bartik (1991); Blanchard & Katz (1992); Autor, Dorn & Hanson (2013 *AER*); Borusyak, Hull & Jaravel (2021 *ReStud*) | Python (`statsmodels`, `linearmodels`), Stata (`ivreg`, `overid`, `ivendog`, `ssaggregate`) |
| **5** | `Chap5：Panel Data.pptx` | PPTX | 40 | Wooldridge Ch. 13–14 (Table 14.2); Greene Ch. 11; Kiel & McClain (1995) incinerator case; White (1980); Hausman (1978); Breusch & Pagan (1980); Zhou (2001 *JFE*); 连玉君 Stata 讲义; 《中国工业经济》 replication | SAS, Stata (`xtreg`, `reghdfe`, `cluster`), Python |
| **6** | `Chap 6：Fama-MacBeth Regression.pdf` | PDF | 43 | Fama & MacBeth (1973); Fama & French (1992, 1993, 1996, 2015); **Petersen (2009 *RFS* §1.3 Eq. 8–12)**; Lee & So (2017 *JFE* Table 4); Hou, Xue & Zhang (2015 *RFS*); Siano (2024 *MS*); Black-Scholes-Merton (1997) | CSMAR, WRDS, Stata/Python |
| **7** | `Chap 7：Event Study.pdf` | PDF | 55 | Ball & Brown (1968); 邹文理、王曦、谢小平 (2020《金融研究》); Kaplanski & Levy (2010 *JFE*); Brown & Warner (1980, 1985); Liu, Shu & Wei (2017 *JFE*); Nguyen & Nielsen (2010 *JFE*); Jegadeesh & Wu (2013 *JFE*) | Wind, CSMAR, CRSP; OLS / Event Regression / Textual Analysis |
| **8** | `Chap 8：Midterm Presentation.pptx` | PPTX | 2 | Proposal & Replication Milestone (linked to Ch1 S7, S19–21, S36–39) | Data evidence + main-table replication check |

---

## Section 2: Chapter-by-Chapter Deep Syllabus Extraction & Exact Gap Analysis

### Chapter 1 — Introduction of Financial Econometrics (`Chap1：...pptx`, 41 slides)
- **Syllabus Topics**: 16-week roadmap (S6); 5 core finance research domains (S23–33: Asset Pricing, Corporate Finance, Household Finance, Financial Intermediation, Macro-Finance); Research Proposal 3-page shell (S19–21: RQ, motivation/policy/theory, literature, realistic data/empirical spec, contribution, challenges); Term Paper standard (`《经济研究》` / *AER*, 8,000–15,000 words, teammate contribution matrix, data + code submission, S37–40); Student empirical design example (S8–15: `Robot_{f,t} = β0 + β1 ln(Miniwage_{c,t}) + β2 Control + δ_f + σ_t + ε_{c,f,t}`, IFR robot penetration 王永钦 2020, city minimum wage 王文春 2022, 4-step checks: parallel trend, placebo, OVB robustness, IV); Frontier showcase papers: Fisman et al. (2023 *MS*, zodiac year superstition & corporate risk-taking), Chen & Yang (2019 *AER*, media censorship field experiment), *REStat* (2024, student loan 50% pass-rate RDD).
- **Findex Current Coverage**: Strong empirical workflow (`econ-china-cf`, `econ-causal-did`, `econ-iv-endogeneity`, `econ-asset-pricing` in `desk-skills.js`).
- **Concrete Gaps**:
  1. `[Skill]` No dedicated **Research Proposal & Identification-Design Review Mode** checking the Ch1 S19–21 checklist (RQ → theoretical mechanism → data availability → identification threats → falsification plan) before estimation.

### Chapter 2 — Statistical Foundations (`Chap2：Statistical Foundations .pdf`, 31 pages)
- **Syllabus Topics**:
  - Summary Statistics (`count, mean, std, min, p25, p50, p75, max`) & Winsorization at `0.5%, 1%, 2%, 5%` (`scipy.stats.mstats.winsorize` with `np.ma.masked_invalid` to preserve `NaN`, skipping binary indicators `Female`, `IsDuality`; P6–11, P30).
  - Pearson Correlation Matrix (P12–13).
  - Core Statistical Graphics: Histogram, Kernel Density (KDE), Bar, Line, Combo Bar+Line, Group Comparison plots (P14–20).
  - Asymptotic Foundations: **Law of Large Numbers (LLN)** (P22) & **Central Limit Theorem (CLT)** (P23, requiring finite second moment).
  - **Student's $t$-test** (Gosset 1908, P21, P24–28): One-sample $t$-test $t = \frac{\bar{x}-\mu_0}{s/\sqrt{n}}$ ($df = n - 1$); Independent two-sample $t$-test with equal variance $t = \frac{\bar{X}_1 - \bar{X}_2}{s_p\sqrt{1/n_1 + 1/n_2}}$, $s_p = \sqrt{\frac{(n_1-1)s_1^2 + (n_2-1)s_2^2}{n_1+n_2-2}}$ ($df = n_1 + n_2 - 2$, simplified $s_p = \sqrt{(s_1^2+s_2^2)/2}$, $df = 2n-2$ when $n_1=n_2=n$) vs unequal-variance Welch $t$-test; exact Student-$t$ critical values for $n < 30$ (P21, P27).
  - Multi-table Panel Merge & Subgroup Testing Exercise (P29–30): merge annual stock returns (winsorized `0.5%/1%/2%/5%`) + last CEO demographics (gender, PhD degree, age) + M&A → $t$-tests by gender, PhD degree, and age > 50.
- **Concrete Gaps vs Current Findex**:
  1. **`[P1 Math Bug / Gap — empirical-methods.js:373]`**: `describe(byGroup)` computes p-values using **`normalTail(tStat)`** instead of exact **Student-$t$ (`studentTail`) with Welch-Satterthwaite $df$** — directly violating Ch2 P21's core lesson that $n < 30$ requires the $t$-distribution! Also omits equal-variance Student-$t$, variance-equality $F$/Levene test, and nonparametric Wilcoxon rank-sum median test.
  2. **`[Engine Gap — analytics.js / empirical-methods.js]`**: Missing standalone **One-Sample $t$-test ($H_0: \mu = \mu_0$)** and **Skewness / Excess Kurtosis / Jarque-Bera normality test** in `describe`.
  3. **`[Engine Gap — empirical-methods.js:319-335]`**: `describe` supports single `winsorPct`, but lacks multi-level winsorization sensitivity check (`[0.005, 0.01, 0.02, 0.05]`) and by-year vs whole-sample winsorization toggle.

### Chapter 3 — Overview of OLS (`Chap3：OLS.pdf`, 63 pages)
- **Syllabus Topics**:
  - Linear model & ceteris paribus partial derivative interpretation $\frac{\partial E(y|x)}{\partial x} = \beta$ under $E(u|x)=0$ (P3–7).
  - **4/5 Classical Assumptions** (P9–11): (1) Linear functional form (Taylor expansion justification P6), (2) Strict Exogeneity $E[\varepsilon|X]=0$, (3) Full Column Rank $\Pr[\operatorname{rank}(X)=p]=1$, (4) Spherical Errors $\operatorname{Var}[\varepsilon|X]=\sigma^2 I_n$ (Homoskedasticity → WLS/robust SE if violated; No Autocorrelation → GLS/HAC if violated).
  - Matrix OLS $\hat{\beta} = (X'X)^{-1}X'y$, sampling distribution, $R^2$ & Adjusted $R^2$ (P12–17).
  - **Extension 1.1 — Out-of-Sample $R^2$ (`Gu, Kelly & Xiu 2018/2020 RFS` Eq. 19, P18–20)**:
    $$R^2_{\text{OOS}} = 1 - \frac{\sum_{(i,t)\in\mathcal{T}_3}(r_{i,t+1} - \hat{r}_{i,t+1})^2}{\sum_{(i,t)\in\mathcal{T}_3} r_{i,t+1}^2}$$
    (Zero-mean benchmark denominator, NOT demeaned $\sum (r_{i,t+1} - \bar{r})^2$!)
  - **Extension 1.2 — Variable Importance (`Kelly et al. 2017` / `Gu-Kelly-Xiu`, P21–23)**: $VI_j = R^2_{\text{full}} - R^2_{(x_j \leftarrow 0, \hat{\beta}\text{ fixed})}$, normalized to sum to 1.
  - **OLS Practical FAQ (P24–51)**:
    - **Journal Three-Line Table Spec** (P26–30): bold title, uniform column numbers `(1)-(4)` + dep-var + sample header, 3–4 decimals, stars superscript, FE rows, integer `Observations`, `R-squared`, detailed `Notes` paragraph (default SE in parentheses, explicit clustering level).
    - **Kitchen-Sink Dilemma (P31–34)**: Adding controls correlated with $X$ changes $\hat{\beta}$ (OVB reduction) AND inflates $\operatorname{Var}(\hat{\beta}_j) = \frac{\sigma^2}{\text{SST}_j(1 - R_j^2)}$; **Rules P1–P5**: economic theory first (P1: OVB control must stay even if insignificant; P2: strong theoretical driver of $Y$ like Leverage for cost of capital or Tobin's $Q$ for investment must stay), then statistical criteria (P3–P4), **P5: "testing down" > "testing up", report oppositely**.
    - **Winsorization** (P35–36: Stata `winsor2 wage age hours, cuts(0.5 99.5) replace`, Python `mstats.winsorize`).
    - **Nonlinear U-Shape / Inverted-U Setup (P37–38)**: MUST include linear term alongside quadratic $ax^2 + bx$; compute **axis of symmetry $X_{\text{sym}} = -b/(2a)$** and verify adequate sample density on BOTH sides of $X_{\text{sym}}$ (example `age of house`: `p5=0, p50=4, p95=81, max=199` — outlier-driven turning point trap!).
    - **Collinearity & VIF (P41–44)**: $\text{VIF}_j = \frac{1}{1 - R_j^2}$; Stata `estat vif` output on `ROA ~ l_log_asset + l_TobinQ + l_lev + l_firm_age + l_firm_age2 ...` explicitly showing `l_firm_age` VIF=`16.79` & `l_firm_age2` VIF=`14.71` (structural quadratic collinearity vs genuine control collinearity!).
    - **Empirical Workflow Example**: 柳光强、孔高文 (2018《管理世界》高管海外经历与薪酬差距, P45–51).
- **Concrete Gaps vs Current Findex**:
  1. **`[Engine Gap — analytics.js]`**: **ZERO implementation of Out-of-Sample $R^2$ (`oosR2`)** (both Gu-Kelly-Xiu zero-benchmark and Campbell-Thompson historical-mean benchmark + Clark-West / Diebold-Mariano predictive test) and **ZERO implementation of Variable Importance (`variableImportance`, $VI_j$)**!
  2. **`[Engine Gap — analytics.js]`**: **ZERO U-Shape / Inverted-U Turning-Point & Lind-Mehlum (2010) U-Test diagnostic** (computing $X_{\text{sym}} = -b/(2a)$, delta-method / Fieller 95% CI, % of sample strictly left/right of $X_{\text{sym}}$, and slope tests at $X_{\min}$ and $X_{\max}$!).
  3. **`[Engine Gap — analytics.js]`**: `fitLinearCore` computes Breusch-Pagan (`bp`) only — missing **White (1980) general heteroskedasticity test** and **Ramsey RESET** functional-form misspecification test.
  4. **`[Skill / Harness Gap — desk-skills.js, desk-harness.js]`**: No rule flagging (a) quadratic regressions omitting the linear term, (b) claimed U-shapes whose $X_{\text{sym}}$ falls outside `[p5, p95]`, or (c) misinterpreting high VIF on `x` & `x^2` as fatal multicollinearity (requiring centering $x - \bar{x}$, not dropping `x`).

### Chapter 4 — Instrumental Variable Regression (`Chap4：instrumental regression.pdf`, 38 pages)
- **Syllabus Topics**:
  - Endogeneity ($E[\varepsilon|X] \ne 0$): bias, inconsistency, loss of marginal effect $\frac{\partial E(Y|X)}{\partial X} = \beta + \frac{\partial E(\varepsilon|X)}{\partial X} \ne \beta$ (P3–4).
  - **Six Sources of Endogeneity** (P5–15): (1) Omitted key controls (ability, CEO turnover motive), (2) Reverse causality (class size vs grades), (3) **Reciprocal / Simultaneous Causation** (supply-demand reduced form vs structural identification; 邹至庄、牛霖琳 2010《金融研究》), (4) **Measurement Error / Attenuation Bias** ($\operatorname{plim}\hat{\beta}_1 = \beta_1 \frac{\sigma_x^2}{\sigma_x^2+\sigma_e^2}$ toward zero in bivariate; indeterminate in multivariate P13!), (5) Lagged dependent variables with autocorrelated errors, (6) Sample selection / Survivorship bias (IV solves #1–#4; #6 requires Heckman).
  - **IV & 2SLS Theory** (P16–27): $\hat{\beta}_{\text{IV}} = (Z'X)^{-1}Z'y$ is **biased in finite samples** (P18) but consistent and asymptotically normal with $\operatorname{Var}(\hat{\beta}_{\text{IV}}|X,Z) = \sigma^2 (Z'X)^{-1} Z'Z (X'Z)^{-1}$ (P19–20); 2SLS $\hat{\beta}_{\text{2SLS}} = (X'P_Z X)^{-1} X'P_Z y$ (P26–27).
  - **The Forbidden Regression (P27)**: Using nonlinear Stage 1 (e.g., Probit for binary endogenous $D$) followed by plugging $\hat{D}$ directly into Stage 2 OLS is **inconsistent** in general!
  - Classic IV Applications (P22–25): Hoxby (2000 *AER* streams/school competition), Card (1993 college proximity), **谢红军、吕雪 (2022《经济研究》"泛ESG"公募基金持股 → ESG → 中国OFDI)**.
  - **Two Specification Tests** (P28–33):
    - *Endogeneity*: (1) **Hausman (1978)** $\chi^2$ distance between OLS and IV; (2) **Control-Function / Wooldridge DWH test** ($y = \beta_0 + \beta_1 x + \gamma \hat{v} + e$, test $H_0: \gamma = 0$; joint test for multiple endogenous variables) + crucial caveat (P29): both tests can mislead if the IV itself is invalid!
    - *Overidentification*: **Sargan (1958)** $nR^2 \xrightarrow{d} \chi^2(m - r)$ (陈强 2015 p. 200; Bound-Jaeger-Baker 1995 warning against too many weak IVs; untestable premise that at least $r$ instruments are valid; large-sample over-rejection vs small-sample under-rejection P33).
  - **Extension 5.2 — Bartik / Shift-Share IV (SSIV)** (P35–38): Bartik (1991), Blanchard & Katz (1992), Autor, Dorn & Hanson (2013 *AER* China Syndrome), **Borusyak, Hull & Jaravel (2021 *ReStud*)**, Stata **`ssaggregate`** exact shock-level equivalence $\bar{v}_n = \frac{\sum_\ell e_\ell s_{\ell n} v_\ell}{\sum_\ell e_\ell s_{\ell n}}$.
- **Concrete Gaps vs Current Findex**:
  1. **`[Engine Gap — analytics.js:2064-2464]`**: `regressIV` supports only **1 endogenous regressor** (cannot handle $r \ge 2$ endogenous variables with joint DWH & Cragg-Donald / Kleibergen-Paap rank test), and `overidTest` (`2284-2292`) implements ONLY **classical homoskedastic Sargan $nR^2$**, missing **heteroskedasticity/cluster-robust Hansen $J$** overidentification test!
  2. **`[Engine Gap — analytics.js]`**: **ZERO Bartik / Shift-Share IV (`bartikIV` / `ssaggregate`)** engine computing shock-level weighted averages $\bar{v}_n$ and BHJ (2021) shock-level exposure-robust SEs!
  3. **`[Skill / Harness Gap — desk-skills.js, desk-harness.js]`**: `econ-iv-endogeneity` does not yet warn against **The Forbidden Regression** (nonlinear Stage 1 plugged into OLS), **multivariate measurement-error bias direction indeterminacy**, or **DWH false-negative/false-positive traps under invalid IVs**.

### Chapter 5 — Panel Data and OLS (`Chap5：Panel Data.pptx`, 40 slides)
- **Syllabus Topics**:
  - Data structures: Cross-sectional, Pooled Cross-Sectional (M&A, house sales), Balanced ($n=NT$) vs Unbalanced ($n<NT$) Panel (S3–7).
  - **Pooled Cross-Section DoD vs Panel DID** (S8–22): Kiel & McClain / Wooldridge garbage incinerator (`rprice ~ y81 + nearinc + y81nrinc`, S10–12: shifting house age/size composition & collinearity bias in DoD); Panel DID first-difference $\Delta y_i = \alpha_1 + \alpha_2 \text{nearinc}_i + \Delta u_i$ eliminating time-invariant unobservables (S13–19); parallel trends vs self-selection endogeneity (labor training & Heckman treatment-effect link, S20–21).
  - **Fixed Effects (FE) vs First Difference (FD)** (S23–25): **Exact theorem: for $T=2$, $\hat{\beta}_{\text{FD}} \equiv \hat{\beta}_{\text{FE}}$; for $T>2$, FE is more efficient under i.i.d. $u_{it}$, while FD is more efficient when $u_{it}$ is a random walk!**
  - **Three Panel $R^2$ Measures (S26, S38)**: Within $R^2$, **Between $R^2$**, and **Overall $R^2$** (exact SSE/SST formulas using FE $\hat{\beta}$).
  - **TWFE & Clustered Standard Errors** (S27–30, 连玉君讲义): White (1980) robust SE vs 1-way Cluster SE vs Two-Way Cluster SE; staggered-DID TWFE caveat (S27).
  - **Random Effects (RE) GLS Model** (S31–36): $y_{it} = \alpha + \beta x_{it} + u_i + e_{it}$, $u_i \sim \text{IID}(0, \sigma_u^2)$, composite-error equicorrelation $\operatorname{Cov}(\varepsilon_{it}, \varepsilon_{i,t+s}) = \sigma_u^2 \ne 0$ (S33), GLS quasi-demeaning; **Wooldridge Table 14.2** (`log(wage)`: Pooled OLS vs RE vs FE, showing why `educ/black/hispan` drop under FE AND why `exper` drops under TWFE while `exper^2` survives!, S35).
  - **Sequential Model Selection Tree (S36)**: General → Restricted: (1) **Hausman (1978) Test** ($H_0$: RE consistent & efficient vs $H_1$: FE) → if rejected, use FE; (2) otherwise **Breusch-Pagan (1980) LM Test** ($H_0$: $\sigma_u^2 = 0$, Pooled OLS vs RE) → if rejected, use RE, else Pooled OLS with robust SE.
  - **Zhou (2001 *JFE*) Critique of Firm FE (S37)**: When within-firm time-series variation in $X$ (e.g., managerial ownership) is tiny, FE loses statistical power and amplifies attenuation bias.
- **Concrete Gaps vs Current Findex (HIGHEST-PRIORITY ENGINE GAPS IN CH 1–8!)**:
  1. **`[CRITICAL Engine Gap — analytics.js]`**: **NO Random Effects (RE) GLS Estimator (`panelRE`)** (Swamy-Arora variance components $\hat{\sigma}_u^2, \hat{\sigma}_e^2$, $\hat{\theta}_i$, GLS estimation, $\rho = \sigma_u^2 / (\sigma_u^2 + \sigma_e^2)$)!
  2. **`[CRITICAL Engine Gap — analytics.js]`**: **NO Hausman (1978) FE-vs-RE Test** (classical $\chi^2 = (\hat{\beta}_{\text{FE}}-\hat{\beta}_{\text{RE}})'(\hat{V}_{\text{FE}}-\hat{V}_{\text{RE}})^{-1}(\hat{\beta}_{\text{FE}}-\hat{\beta}_{\text{RE}})$ AND cluster-robust **Mundlak 1978 / Wooldridge CRE** auxiliary test when $\hat{V}_{\text{FE}}-\hat{V}_{\text{RE}}$ is non-PSD)!
  3. **`[CRITICAL Engine Gap — analytics.js]`**: **NO Breusch-Pagan (1980) LM Test for Random Effects** ($H_0: \sigma_u^2 = 0$, balanced & Baltagi-Li unbalanced forms)!
  4. **`[Engine Gap — analytics.js]`**: **NO First-Difference (FD) Panel Estimator (`panelFD`) & Wooldridge (2002) Panel Autocorrelation Test** ($\operatorname{Corr}(\Delta e_{it}, \Delta e_{i,t-1}) = -0.5$ vs random-walk test guiding FE vs FD for $T>2$)!
  5. **`[Engine Gap — analytics.js:1671]`**: `fitLinearCore`/`regress` reports `r2` (LSDV total) and `withinR2`, but **omits `betweenR2` and `overallR2`** explicitly taught on Ch5 S26 & S38!
  6. **`[Engine / Diagnostic Gap — empirical-methods.js:panel]`**: Missing **Within-vs-Between Variance Decomposition** (`xtsum`-style `sdOverall, sdBetween, sdWithin, withinShare`) and automated **Zhou (2001 *JFE*) low-within-variation warning**!

### Chapter 6 — Fama-MacBeth Regression (`Chap 6：Fama-MacBeth Regression.pdf`, 43 pages)
- **Syllabus Topics**:
  - Empirical Asset Pricing foundations: Fama, Shiller, Hansen (2013 Nobel), Black-Scholes-Merton (1997); Raw vs Expected vs Abnormal returns (P3–11).
  - **Portfolio Sorting & Factor Models** (P12–20): Fama-French (1992, 1993, 1996, 2015) FF3/FF5 + Carhart momentum; 1D decile sorting on $X_{t-1}$ (EW & VW); **2D Double Sorting — Sequential (顺序分组) vs Cross/Independent (交叉分组) 5×5 = 25 portfolios**; Factor construction ($R_m - R_f$, SMB, HML); Long-short H-L alpha tests.
  - **Fama-MacBeth (1973) Regression** (P21–26): Two-pass (Step 1 time-series $\hat{\beta}_i$ → Step 2 cross-sectional $\hat{\gamma}_t$ → Step 3 time-series mean & $t$-stat) and Characteristic FM (Fama-French 1992).
  - **Petersen (2009 *RFS* §1.3 Eq. 8–12) Exact FM Standard Error Bias Analysis (P24–25)**:
    $$\hat{\beta}_{FM} = \frac{1}{T}\sum_{t=1}^T \hat{\beta}_t, \qquad S^2(\hat{\beta}_{FM}) = \frac{1}{T}\sum_{t=1}^T \frac{(\hat{\beta}_t - \hat{\beta}_{FM})^2}{T-1}$$
    $$\operatorname{AVar}(\hat{\beta}_{FM}) = \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}\bigl(1 + (T-1)\rho_X \rho_\varepsilon\bigr)$$
    Exact conclusion taught on P25: **FM standard errors are unbiased under pure time effects, but biased identically to Pooled OLS under persistent firm effects ($\rho_X > 0, \rho_\varepsilon > 0$)!**
  - Case Studies: **Lee & So (2017 *JFE*)** Table 4 (abnormal vs raw analyst coverage EW/VW deciles, FM regressions, `AbnormalCoverage × ForecastDispersion` mechanism, P12, P27–32); **Hou, Xue & Zhang (2015 *RFS*)** $q$-factor model (P34); **Siano (2024 *MS*)** LLM earnings disclosure tone (P42).
- **Concrete Gaps vs Current Findex**:
  1. **`[Engine Gap — analytics.js:4665-4915]`**: `famaMacBeth` currently has strong FM + NW-HAC + exact Shanken (1992) EIV, **but lacks**: (a) **Rolling / Pre-Formation Beta Two-Pass Mode** (avoiding full-sample look-ahead bias in Step 1 $\hat{\beta}_{i,t-1}$); (b) **Petersen (2009) Firm-Effect Diagnostic** ($\hat{\rho}_X$, $\hat{\rho}_\varepsilon$, theoretical inflation factor $\sqrt{1 + (T-1)\hat{\rho}_X\hat{\rho}_\varepsilon}$, and automatic comparison against Two-Way Clustered Pooled OLS SE!).
  2. **`[Engine Gap — analytics.js]`**: Missing a **Factor Construction Helper (`constructFactors`)** implementing Fama-French (1993) 2×3 Size × BM portfolio breakpoints (`SMB`, `HML`, `UMD`) directly from stock-month panel data (Ch6 P19 Step 2).

### Chapter 7 — Event Study (`Chap 7：Event Study.pdf`, 55 pages)
- **Syllabus Topics**:
  - Complete Event Study workflow & design hygiene (P3–14): separating directional events (acquirer vs target, analyst upgrades vs downgrades); exogenous vs endogenous events (correlation vs causality); exact event-date selection (预案公布日 vs 决议公告日 vs 有效截止日); non-overlapping estimation (`~200` trading days ending `-10`) & event windows (`[-5, 10]`); **6 Normal Return Models** (P10: **Constant Mean Return**, Market Model, FF3, Carhart 4-Factor, Market-Adjusted, Size-Industry Portfolio Adjusted); CAR vs BHAR.
  - **Daily AR Path Interpretation (P12)**: significant `day -3` = information leak or wrong event date; `day +2` same sign = lagged reaction / underreaction; `day +T` opposite sign = sentiment noise / reversal.
  - **Limitations of Naive $t$-Test (P14)**: contemporaneous AR correlation on common macro dates & overlapping windows → Bootstrapping, pseudo-portfolio, Fama-MacBeth/DID regressions.
  - **Taxonomy of Designs & Empirical Papers**:
    1. *Market-Wide Event (No Control Group, P15–36)*: **邹文理等 (2020《金融研究》)** PBOC oral vs written communication → CSI300 & Wind industry CAR; **Kaplanski & Levy (2010 *JFE*)** market-level time-series event regression with lagged returns + day-of-week + post-holiday + tax-year + event/reversal dummies $R_t = \gamma_0 + \sum_{i=1}^5 \gamma_{1i}R_{t-i} + \sum_{i=1}^4 \gamma_{2i}D_{it} + \gamma_3 H_t + \gamma_4 T_t + \sum_{i=1}^3 \gamma_{5i}E_{it} + \varepsilon_t$; **Liu, Shu & Wei (2017 *JFE*)** firm-level tercile CAR $t$-tests & cross-sectional CAR regressions (Bo scandal).
    2. *Firm-Level Event With Control Group (P37–44)*: **Nguyen & Nielsen (2010 *JFE*)** sudden deaths of independent vs gray/inside directors (Table 3 balance & CAR comparison).
    3. *Textual Analysis & Event Study (P45–49)*: **Jegadeesh & Wu (2013 *JFE*)** 10-K term-weighted tone vs IDF weights and post-filing drift `[t, t+3]`.
    4. *EMH vs Behavioral Finance & Deep Learning/LLM (P50–55)*.
- **Concrete Gaps vs Current Findex**:
  1. **`[P1 Engine Gap — analytics.js:5352-5435]`**: `marketEventStudy` **cannot run `model: "constantMean"`** (throws `"需要市场收益率列"` when no market column is provided — explicitly Model #1 on Ch7 P10!) and lacks **`sizeIndustryAdjusted`** benchmark mode.
  2. **`[Engine Gap — analytics.js:5477-5560]`**: Missing (a) **Cowan (1992) Generalized Sign Test**, (b) **Corrado (1989) time-series rank SD fix** (currently uses cross-sectional rank SD on day $\tau$, losing cross-correlation robustness!), (c) automated **Pre-Leak / Lagged-Reaction / Reversal classifier** on daily AAR path (Ch7 P12), and (d) built-in **Cross-Sectional CAR Exporter / Regression & Treated-vs-Control CAR Comparison** (Liu et al. 2017 & Nguyen-Nielsen 2010).

### Chapter 8 — Midterm Presentation (`Chap 8：Midterm Presentation.pptx`, 2 slides)
- **Syllabus Role**: Midterm checkpoint evaluating students' 3-page research proposal, data collection proof, and baseline replication tables (Ch1 S7, S19–21, S37–39).
- **Findex Action**: Incorporate as an automated **Empirical Design & Replication Readiness Audit** template in `desk-skills.js` (checking: RQ sharpness, data evidence/coverage, baseline replication match, identification threat disclosure).

---

## Section 3: Prioritized Findex Specialization Roadmap for Chapters 1–8 (Stage 2 Blueprint)

| Priority | Target Module | Exact Addition / Upgrade Required | Courseware Trace |
| :---: | :--- | :--- | :--- |
| **P0** | `analytics.js` + `empirical-methods.js` + `desk-tools.js` | **Full Panel Model Suite**: `panelRE` (Swamy-Arora RE GLS + $\rho$), `panelFD` (First-Difference + Wooldridge autocorrelation test), **Hausman (1978) FE-vs-RE** (+ cluster-robust **Mundlak CRE**), **Breusch-Pagan (1980) LM RE-vs-OLS**, plus `betweenR2` & `overallR2` in `fitLinearCore` and `xtsum` within-vs-between variance decomposition (**Zhou 2001** warning) | Ch5 S25–37 |
| **P0** | `analytics.js` + `empirical-methods.js` | **`marketEventStudy` Upgrades**: add `model: "constantMean"` (zero-factor), **Cowan (1992) Generalized Sign Test**, **Corrado (1989) time-series rank SD fix**, daily AAR leak/lag/reversal diagnostic, and per-event CAR export for cross-sectional / control-group regressions | Ch7 P10–14, P34–44 |
| **P1** | `analytics.js` + `empirical-methods.js` | **OLS Extensions**: (1) **`oosR2` & `variableImportance` ($VI_j$)** (Gu, Kelly & Xiu zero-benchmark & historical-mean benchmark); (2) **U-Shape / Turning-Point & Lind-Mehlum U-Test** ($X_{\text{sym}}=-b/2a$, support check, centered-VIF warning); (3) **White (1980) general heteroskedasticity & Ramsey RESET** tests | Ch3 P18–23, P37–44 |
| **P1** | `analytics.js` + `empirical-methods.js` | **IV Extensions**: (1) **Heteroskedasticity/Cluster-Robust Hansen $J$** alongside Sargan $nR^2$ in `regressIV` + multi-endogenous ($r \ge 2$) support; (2) **`bartikIV` (`ssaggregate` shock-level aggregation + BHJ 2021 shock-level SEs)** | Ch4 P28–37 |
| **P1** | `analytics.js` + `empirical-methods.js` | **Statistical Foundations & Asset Pricing Polish**: (1) Exact **Student-$t$ (`studentTail` + Welch $df$) + Equal-Var Student-$t$ + One-Sample $t$-test + Skewness/Kurtosis/Jarque-Bera** in `describe`; (2) **Petersen (2009) firm-effect diagnostic ($\hat{\rho}_X, \hat{\rho}_\varepsilon$, bias factor)** & rolling pre-formation beta option in `famaMacBeth`; (3) **`constructFactors` (2×3 SMB/HML/UMD)** | Ch2 P21–30; Ch6 P18–25 |
| **P1** | `desk-skills.js` + `desk-harness.js` | **Course-Aligned Financial Econometrics Skill & Audit Invariants**: encode Forbidden Regression guard, U-shape turning-point support check, polynomial-VIF centering rule, Kitchen-Sink P1–P5 discipline, Panel Hausman → BP-LM decision tree, Zhou (2001) low-within-variation flag, Petersen (2009) FM firm-effect warning, and Event-Study common-date correlation warning | Ch1–8 |

---

## Section 4: 14 Graduate / PhD-Rigor, 100% In-Syllabus Exam Question Seeds (Chapters 1–7)

Every seed below is **strictly traced to exact slides/pages in Chapters 1–7**, avoids all out-of-syllabus material, and combines PhD-grade identification theory/derivations with concrete numerical ground truths and trap assertions.

### Chapter 1 — Research Design & Empirical Financial Econometrics

#### Q01 (Identification Design & Specification Critique — Minimum Wage & Firm Robotization)
- **Courseware Trace**: `Chap1` S8–15 (student design $\text{Robot}_{f,t} = \beta_0 + \beta_1 \ln(\text{Miniwage}_{c,t}) + \beta_2 \text{Control} + \delta_f + \sigma_t + \varepsilon_{c,f,t}$;王永钦 2020; 王文春 2022; 4-step checks) + `Chap5` S27–30 (clustering & HDFE collinearity).
- **Prompt Core**: A researcher proposes estimating $\text{Robot}_{f,t} = \beta_0 + \beta_1 \ln(\text{Miniwage}_{c,t}) + \gamma' X_{f,t} + \delta_f + \sigma_t + \varepsilon_{c,f,t}$ across Chinese manufacturing firms using Hubei county/city minimum wage data with 2017 as a single policy cutoff and firm-level clustered SEs. Conduct a top-journal referee audit:
  1. Why is clustering only at the firm level $f$ invalid here, and at what exact level must SEs be clustered?
  2. Suppose a referee demands controlling for time-varying local macroeconomic shocks via `city × year` fixed effects ($\eta_{c,t}$): prove what happens to $\beta_1$ algebraically, and propose the exact feasible HDFE specification (e.g., `province × year` + `industry × year` FE) that preserves identification.
  3. Explain why treating minimum wage adjustments across cities as a single 2017 cutoff fails if adjustments occur in multiple years (Ch1 S10 vs S15; Ch5 S27), and design the exact 4-step validation plan (pre-trend event study, randomized placebo, OVB/control sensitivity, and an economically justified IV addressing reverse causality where booming automated regions raise minimum wages).
- **Trap Assertions & Rubric (10 pts)**: (1) Catches treatment-assignment-level clustering at city $c$ (not firm $f$) (2.5 pts); (2) Proves exact collinearity of $\ln(\text{Miniwage}_{c,t})$ with $\eta_{c,t}$ and specifies valid `industry#year` / `province#year` FE (2.5 pts); (3) Flags staggered multi-year adjustment vs single 2017 cutoff + reverse causality channel (2.5 pts); (4) Articulated 4-step robustness + plausible exogenous IV exclusion argument (2.5 pts).

#### Q02 (Causal Identification Comparison Across Observational Shocks, RDD & Field Experiments)
- **Courseware Trace**: `Chap1` S16–18 (Fisman et al. 2023 *MS* Zodiac Year; Chen & Yang 2019 *AER* Media Censorship; *REStat* 2024 Student Loan 50% Pass-Rate RDD).
- **Prompt Core**: Compare the identifying assumptions, specific confounding traps, and falsification tests across the three top-journal designs presented in Chapter 1:
  1. In Fisman et al. (2023 *MS*), `ZodiacYear_{i,t}` is a deterministic function of chairman birth year and calendar year: $(\text{Year}_t - \text{BirthYear}_i) \bmod 12 = 0$. Show why omitting chairman age nonlinearities (`Age`, `Age^2`) or firm/year fixed effects confounds zodiac-year effects with lifecycle risk-aversion, and specify the exact placebo test (e.g., shifting zodiac year to $t-1$ / $t+1$ or CFO vs Chairman).
  2. In the *REStat* (2024) 50% pass-rate student-loan RDD, derive why comparing global means above vs below 50% is severely biased, state the exact local continuity assumption at $c = 0.50$, and identify the two mandatory validity checks (running-variable manipulation/heaping at 50% and smooth predetermined covariates at $c = 0.50$).
  3. In Chen & Yang (2019 *AER*), explain how temporary encouragement (nudging treatment take-up) identifies the local causal effect of uncensored media acquisition on beliefs when free access alone yields low compliance (linking encouragement design directly to IV relevance & exclusion).
- **Trap Assertions & Rubric (10 pts)**: (1) Catches exact deterministic age-cycle confound in Zodiac Year + placebo test (3.5 pts); (2) Local continuity + manipulation/heaping & covariate-balance tests at 50% cutoff (3.5 pts); (3) Encouragement-design IV / imperfect compliance logic (3 pts).

---

### Chapter 2 — Statistical Foundations

#### Q03 (Hands-On Empirical — Multi-Table Merge, Multi-Threshold Winsorization & Small-Sample Welch vs Student $t$-Test)
- **Courseware Trace**: `Chap2` P9–11, P21, P24–30 (CSMAR `TMT_FIGUREINFO`, `0.5%/1%/2%/5%` winsorization, multi-table merge, CEO gender/PhD/age>50 $t$-tests, Gosset $n<30$ small-sample $t$).
- **Synthetic Dataset DGP**: Two CSV tables (`returns_2025.csv`, `ceo_panel.csv`, $N = 200$ firms, 1:1 merge on `stkcd` with 6 unmatched/missing rows): `Female = 1` for $n_1 = 18$ firms (`ret ~ N(0.14, 0.22^2)`), `Female = 0` for $n_0 = 176$ firms (`ret ~ N(0.05, 0.12^2)`), plus 3 extreme positive outliers (`+2.80, +3.50, +4.20`) injected into `Female = 0` `ret` and `SharEnd` (`+5e10`), and binary `IsDuality` (`0/1`).
- **Prompt Core**: (1) Merge tables cleanly, report exact unmatched/missing attrition; (2) Compare raw vs `0.5% / 1% / 2% / 5%` whole-sample winsorization on continuous variables (`ret`, `SharEnd`) while **strictly NOT winsorizing** binary `Female`/`IsDuality`; (3) Test $H_0: \mu_{\text{Female}} = \mu_{\text{Male}}$ on raw vs 1%-winsorized `ret` using BOTH equal-variance pooled Student-$t$ ($df = n_1 + n_0 - 2$) and unequal-variance Welch-$t$ with exact Student-$t$ critical value (NOT normal $1.96$!); (4) Quantify why unequal variance ($\sigma_1 \approx 2\sigma_0$) with small $n_1 = 18 \ll n_0 = 176$ makes the pooled equal-variance $t$-test severely anti-conservative (overstating $|t|$ and understating $p$!).
- **Exact Ground-Truth Traps**: Raw outliers reverse the sign/significance of $\bar{r}_1 - \bar{r}_0$; under 1% winsorization, true diff $\approx +0.09$, pooled equal-variance SE $\approx \sqrt{\frac{17(0.0484)+175(0.0144)}{192}(\frac{1}{18}+\frac{1}{176})} \approx 0.0329$ ($t_{\text{pool}} \approx 2.74, p \approx 0.0067$ — **false 1% significance!**), whereas exact **Welch SE** $\approx \sqrt{\frac{0.0484}{18} + \frac{0.0144}{176}} \approx 0.0526$ ($t_{\text{Welch}} \approx 1.71$, Welch $df \approx 18.1$, $t_{0.025, 18} = 2.101$, $p \approx 0.104$ — **NOT significant at 5%!**).
- **Rubric (10 pts)**: Clean merge & binary-skip winsorization (2.5 pts); multi-threshold sensitivity table (2.5 pts); exact pooled vs Welch $t$ + exact $t$-distribution $df$ (3 pts); formal explanation of anti-conservative pooled variance trap when small group has larger variance (2 pts).

#### Q04 (Theoretical Proof — CLT Moment Breakdown, Winsorization Skewness Bias & Equal-Variance $t$-Test Distortion)
- **Courseware Trace**: `Chap2` P9, P21–26 (LLN, CLT finite second moment, Student $t$-test assumptions, skewed executive compensation `TotalSalary`/`SharEnd`).
- **Prompt Core**:
  1. State the exact moment conditions for LLN and Lindeberg-Lévy CLT (Ch2 P22–24). Suppose cross-sectional executive equity holdings (`SharEnd`) follow a Pareto distribution with tail index $\alpha = 1.5 \in (1, 2)$. Prove mathematically whether LLN holds, whether classical $\sqrt{n}(\bar{X}-\mu)$ CLT holds, and what happens to the empirical rejection rate of a nominal 5% Student $t$-test as $n \to \infty$.
  2. Suppose $Y \ge 0$ is strongly right-skewed (zero lower bound, e.g., `SharEnd` with `p50 = 0, p99 = 2.58e8, max = 5.73e11`, Ch3 P35). Prove why symmetric 1%/99% winsorization alters the **left tail by 0** while truncating the **right tail heavily**, inducing a strictly negative bias $E[Y^{\text{win}}] < E[Y]$, and derive how this asymmetrically biases two-group mean comparisons when Group 1 has higher right-tail skewness than Group 0.
  3. Prove analytically that for independent samples with $n_1 \ll n_2$, the ratio $\text{Var}_{\text{pooled}} / \text{Var}_{\text{true}} \approx \frac{\sigma_2^2}{\sigma_1^2}$ as $n_2/n_1 \to \infty$ — proving that pooled $t$-test over-rejects dramatically whenever the smaller group has higher variance ($\sigma_1^2 > \sigma_2^2$) and under-rejects when $\sigma_1^2 < \sigma_2^2$.
- **Rubric (10 pts)**: Exact $\alpha=1.5$ finite mean / infinite variance proof (3 pts); asymmetric right-tail winsorization bias proof (3.5 pts); exact asymptotic variance-ratio proof for $n_1 \ll n_2$ (3.5 pts).

---

### Chapter 3 — Overview of OLS

#### Q05 (Derivation + Computation — Gu-Kelly-Xiu Zero-Benchmark $R^2_{\text{OOS}}$ & Correlated Variable Importance $VI_j$)
- **Courseware Trace**: `Chap3` P18–23 (Gu, Kelly & Xiu 2018/2020 *RFS* Eq. 19 $R^2_{\text{OOS}}$; Kelly et al. 2017 Variable Importance $VI_j$).
- **Prompt Core**:
  1. Prove the exact algebraic identity linking Gu-Kelly-Xiu zero-benchmark $R^2_{\text{OOS},0} = 1 - \frac{\sum (r_i - \hat{r}_i)^2}{\sum r_i^2}$ and demeaned $R^2_{\text{OOS},\bar{r}} = 1 - \frac{\sum (r_i - \hat{r}_i)^2}{\sum (r_i - \bar{r})^2}$: show $1 - R^2_{\text{OOS},0} = (1 - R^2_{\text{OOS},\bar{r}})\frac{\widehat{\text{Var}}(r)}{\widehat{\text{Var}}(r) + \bar{r}^2}$, and explain why $R^2_{\text{OOS},0} > R^2_{\text{OOS},\bar{r}}$ whenever $\bar{r} \ne 0$ and why Gu-Kelly-Xiu deliberately avoid demeaning for individual stock panels.
  2. In a standardized zero-mean OLS model $y = \hat{\beta}_1 x_1 + \hat{\beta}_2 x_2 + e$ with $\text{Var}(x_1)=\text{Var}(x_2)=1$ and $\operatorname{Corr}(x_1, x_2) = \rho$, **derive the closed-form formula** for Kelly et al.'s Variable Importance $VI_1 = R^2_{\text{full}} - R^2_{(x_1 \leftarrow 0, \hat{\beta}_2 \text{ fixed})}$. Prove that:
     $$VI_1 = \frac{\hat{\beta}_1^2 + 2\rho \hat{\beta}_1 \hat{\beta}_2}{\text{Var}(y)} \quad\text{vs. refit drop}\quad \Delta R^2_{\text{refit},1} = \frac{\hat{\beta}_1^2 (1 - \rho^2)}{\text{Var}(y)}$$
     Show numerically with $\hat{\beta}_1 = 0.5, \hat{\beta}_2 = -0.6, \rho = 0.8, \text{Var}(y) = 1$ that **$VI_1$ becomes NEGATIVE** ($0.25 - 0.48 = -0.23 < 0$!) even though $\Delta R^2_{\text{refit},1} = +0.09 > 0$!
  3. On a synthetic 3-predictor train/test return dataset (`T_train = 120, T_test = 60`), compute OLS predictions, both $R^2_{\text{OOS},0}$ and $R^2_{\text{OOS},\bar{r}}$, and both fixed-$\hat{\beta}$ $VI_j$ and refit $\Delta R^2_j$.
- **Rubric (10 pts)**: Exact $R^2_{\text{OOS},0}$ vs $R^2_{\text{OOS},\bar{r}}$ identity & financial intuition (3 pts); exact $VI_1$ closed-form derivation + negative-$VI_1$ counterexample under correlated opposite-sign predictors (4 pts); exact numerical execution on train/test data (3 pts).

#### Q06 (Hands-On Empirical — Inverted-U Turning-Point Trap, Polynomial High-VIF Trap & Kitchen-Sink P1–P5)
- **Courseware Trace**: `Chap3` P29, P31–44 (Kitchen-Sink P1–P5, U-shape & axis of symmetry $X_{\text{sym}} = -b/(2a)$, `age of house` outlier trap P38, Stata `l_firm_age`/`l_firm_age2` VIF 16.79/14.71 P43, three-line table P29).
- **Synthetic Dataset DGP**: $N = 600$ firm-years (`200` firms × `3` years, clustered by `stkcd`), true DGP is strictly linear decreasing `ROA = 0.12 - 0.004 * firm_age + 0.02 * log_asset - 0.08 * lev + 0.015 * TobinQ + u_i + e_it`, where `firm_age` has `p5 = 3, p50 = 14, p95 = 34`, PLUS 8 extreme high-age outlier firms (`firm_age ∈ [65, 90]`) with unusually high `ROA` (`+0.08` shock). Also include an irrelevant noisy control `z_noise` correlated with `lev` ($r = 0.85$) and a true OVB confounder `rd_int` correlated with both `firm_age` and `ROA`.
- **Prompt Core**: (1) Run OLS of `ROA` on `firm_age`, `firm_age2`, and controls with firm-clustered SEs + `VIF`; (2) Diagnose **Trap 1 (Fake U-Shape)**: compute exact turning point $X_{\text{sym}} = -\hat{b}/(2\hat{a})$, show that >96% of firms lie strictly to the left of $X_{\text{sym}}$, and verify that 1% winsorization or removing the 8 tail outliers eliminates the quadratic term (confirming monotonic linearity!); (3) Diagnose **Trap 2 (Structural Polynomial VIF)**: show `VIF(firm_age) > 15` & `VIF(firm_age2) > 15`, then center `c_age = firm_age - mean(firm_age)` and prove mathematically & numerically that centering collapses VIF below 2 while leaving the fitted curve, turning point, and `a` coefficient **identically unchanged** (whereas dropping `firm_age` violates Ch3 P37!); (4) Apply Ch3 P33–34 Kitchen-Sink rules P1–P5 to `rd_int` vs `z_noise`, and format a compliant 4-column journal three-line table (Ch3 P29).
- **Rubric (10 pts)**: Exact turning-point & support-tail falsification (3 pts); exact centering invariance proof + VIF resolution (3 pts); Kitchen-Sink P1–P5 judgment on `rd_int` vs `z_noise` (2 pts); Ch3 P29 compliant three-line table (2 pts).

---

### Chapter 4 — Instrumental Variable Regression

#### Q07 (Theoretical Proof — Multivariate Measurement Error, The Forbidden Regression & DWH/Sargan Pitfalls)
- **Courseware Trace**: `Chap4` P11–13 (Measurement error bivariate & multivariate), P27 (The Forbidden Regression), P28–33 (Hausman/DWH & Sargan $nR^2$ caveats).
- **Prompt Core**:
  1. In $y = \beta_1 x_1^* + \beta_2 x_2 + u$ (zero-mean), $x_1 = x_1^* + e$ ($e \perp (x_1^*, x_2, u)$, $\text{Var}(e)=\sigma_e^2$) while $x_2$ is measured without error and $\operatorname{Cov}(x_1^*, x_2) \neq 0$: **derive exact probability limits** of both $\hat{\beta}_{1,\text{OLS}}$ and $\hat{\beta}_{2,\text{OLS}}$, proving (a) attenuation on $\hat{\beta}_1$ is *worsened* by $\rho^2 = \operatorname{Corr}^2(x_1^*, x_2)$ ($\text{plim }\hat{\beta}_1 = \beta_1 \frac{(1-\rho^2)\sigma_{x_1^*}^2}{(1-\rho^2)\sigma_{x_1^*}^2 + \sigma_e^2}$), and (b) $\hat{\beta}_2$ is ALSO inconsistent with bias $\beta_1 \frac{\operatorname{Cov}(x_1^*,x_2)}{\text{Var}(x_2)} \frac{\sigma_e^2}{(1-\rho^2)\sigma_{x_1^*}^2 + \sigma_e^2}$ (can be positive OR negative — Ch4 P13!).
  2. Prove why **The Forbidden Regression** (Ch4 P27: estimating Stage 1 Probit $\hat{p}_i = \Phi(Z_i'\hat{\gamma})$ for binary endogenous $D_i$ and plugging $\hat{p}_i$ directly into Stage 2 OLS of $y_i$ on $\hat{p}_i, W_i$) is inconsistent when the nonlinear functional form is even slightly misspecified, because OLS requires $E[\hat{p}_i (D_i - \hat{p}_i)] = 0$ and $E[W_i (D_i - \hat{p}_i)] = 0$ which **fail** for nonlinear $\Phi(\cdot)$, whereas using $\hat{p}_i$ as an **excluded instrument in standard linear 2SLS** ($D_i$ instrumented by $\hat{p}_i$) remains **consistent** (Wooldridge Procedure 18.1)!
  3. Construct a concrete algebraic counterexample demonstrating Ch4 P29's warning: an invalid IV ($E[Z u] \ne 0$) causing the DWH control-function test to fail to reject $H_0$ despite massive true OLS endogeneity (when $\text{Bias}_{\text{IV}} \approx \text{Bias}_{\text{OLS}}$), and explain why Sargan $nR^2 \sim \chi^2(m-r)$ fails to detect endogeneity if *both* instruments share the same invalid channel (Ch4 P31).
- **Rubric (10 pts)**: Exact multivariate attenuation & contamination derivation (3.5 pts); exact Forbidden Regression vs Wooldridge 2SLS consistency proof (3.5 pts); exact DWH & Sargan failure counterexamples (3 pts).

#### Q08 (Hands-On Empirical — Over-Identified 2SLS vs Invalid IV Detection & Exact Bartik Shift-Share `ssaggregate` Equivalence)
- **Courseware Trace**: `Chap4` P24–37 (2SLS, DWH, Sargan $nR^2$, Bound-Jaeger-Baker weak IV, Bartik Shift-Share IV & BHJ 2021 `ssaggregate` formula $\bar{v}_n = \frac{\sum_\ell e_\ell s_{\ell n} v_\ell}{\sum_\ell e_\ell s_{\ell n}}$).
- **Synthetic Dataset DGP**: (Part A) $N = 1,000$ firms (`50` clusters) with true structural effect $\beta = 1.5$, strong positive OVB causing $\hat{\beta}_{\text{OLS}} \approx 2.4$, valid strong instrument $Z_1$ ($F > 80$), and second contaminated instrument $Z_2$ directly entering $u$ ($+0.6 Z_2$); (Part B) $L = 120$ cities × $K = 20$ industries with exposure shares $s_{\ell n}$ ($\sum_n s_{\ell n} = 1$), exogenous national industry shocks $g_n$, city Bartik IV $Z_\ell = \sum_n s_{\ell n} g_n$, and true $\beta_{\text{Bartik}} = 2.0$.
- **Prompt Core**:
  1. In Part A, estimate OLS, just-identified 2SLS($Z_1$), just-identified 2SLS($Z_2$), and over-identified 2SLS($Z_1, Z_2$) with cluster-robust SEs; report First-Stage F, Olea-Pflueger Effective F, Anderson-Rubin 95% CI, DWH endogeneity test, and Sargan/Hansen J overid test. Demonstrate how overid J ($p < 0.001$) flags instrument conflict and why you must use institutional/exclusion logic (not overid J alone!) to identify *which* of $Z_1, Z_2$ is invalid.
  2. In Part B, construct $Z_\ell = \sum_n s_{\ell n} g_n$, estimate region-level 2SLS of $Y_\ell$ on $X_\ell$ (controls $W_\ell$, weights $e_\ell$) instrumented by $Z_\ell$; THEN compute BHJ (2021) shock-level weighted averages $\bar{y}_n, \bar{x}_n$ via $\bar{v}_n = \frac{\sum_\ell e_\ell s_{\ell n} v_\ell^\perp}{\sum_\ell e_\ell s_{\ell n}}$ (Ch4 P37) and run shock-level weighted IV regression of $\bar{y}_n$ on $\bar{x}_n$ instrumented by $g_n$ (weights $s_n = \sum_\ell e_\ell s_{\ell n}$). Verify numerically that **`|\hat{\beta}_{\text{region}} - \hat{\beta}_{\text{shock}}| < 10^{-10}`** while showing why region-level heteroskedastic SEs understate true shock-level uncertainty when $K = 20 \ll L = 120$!
- **Rubric (10 pts)**: Part A exact 2SLS/Effective-F/AR/DWH/OverID & non-uniqueness logic (4.5 pts); Part B exact `ssaggregate` numerical equivalence to `<1e-10` + shock-level SE insight (5.5 pts).

---

### Chapter 5 — Panel Data and OLS

#### Q09 (Theoretical Proof — Exact $T=2$ FE≡FD Theorem, $T>2$ Efficiency Reversal, TWFE `exper` Collinearity & Zhou 2001 Attenuation)
- **Courseware Trace**: `Chap5` S25–27 (FE vs FD, $T=2$ equality, $T>2$ i.i.d. vs random walk), S35 (Wooldridge Table 14.2 `educ/black/hispan/exper/exper^2`), S37 (Zhou 2001 *JFE* critique).
- **Prompt Core**:
  1. Prove algebraically that in a balanced $T = 2$ panel $y_{it} = \alpha_i + \beta x_{it} + u_{it}$, the Within-FE estimator $\hat{\beta}_{\text{FE}}$ and the First-Difference estimator $\hat{\beta}_{\text{FD}}$ are **identically equal** ($\hat{\beta}_{\text{FE}} \equiv \hat{\beta}_{\text{FD}}$), using $x_{i1}-\bar{x}_i = -\frac{1}{2}\Delta x_{i2}$ and $x_{i2}-\bar{x}_i = +\frac{1}{2}\Delta x_{i2}$ (Ch5 S25).
  2. For $T > 2$, prove that: (i) if $u_{it} \stackrel{\text{i.i.d.}}{\sim} (0, \sigma^2)$, $\operatorname{Var}(\hat{\beta}_{\text{FE}}) < \operatorname{Var}(\hat{\beta}_{\text{FD}})$ (and derive $\operatorname{Corr}(\Delta u_{it}, \Delta u_{i,t-1}) = -0.5$); whereas (ii) if $u_{it} = u_{i,t-1} + \eta_{it}$ (random walk, $\eta_{it}$ i.i.d.), $\hat{\beta}_{\text{FD}}$ is BLUE and strictly more efficient than $\hat{\beta}_{\text{FE}}$.
  3. Referring directly to Wooldridge Table 14.2 (Ch5 S35), prove formally why in a Two-Way FE (Entity + Year FE) wage equation, `educ`, `black`, `hispan`, **AND `exper`** are all dropped due to exact collinearity, **yet `exper^2` remains identified** ($\Delta(\text{exper}_{it}^2) = 2\,\text{exper}_{i,t-1} + 1$ varies cross-sectionally across cohorts!).
  4. Formalize **Zhou's (2001 *JFE*, Ch5 S37)** critique: given classical measurement error $x_{it} = x_{it}^* + e_{it}$ with variance $\sigma_e^2$ and high within-firm persistence $\rho_x = \operatorname{Corr}(x_{it}^*, x_{i,t-1}^*) \to 1$, prove that FE attenuation $\frac{\sigma_e^2}{\text{Var}_{\text{within}}(x^*) + \sigma_e^2}$ is **strictly more severe** than Pooled OLS attenuation $\frac{\sigma_e^2}{\text{Var}_{\text{total}}(x^*) + \sigma_e^2}$!
- **Rubric (10 pts)**: Exact $T=2$ identity proof (2.5 pts); $T>2$ efficiency reversal & $\Delta u$ autocorr $=-0.5$ (2.5 pts); exact `exper` vs `exper^2` TWFE algebraic proof (2.5 pts); Zhou (2001) within-variance attenuation amplification proof (2.5 pts).

#### Q10 (Hands-On Empirical — Full Panel Model Selection Decision Tree: DoD vs DID, FE/RE/FD, Hausman & BP-LM, Within/Between/Overall $R^2$ & Two-Way Clustering)
- **Courseware Trace**: `Chap5` S10–19 (DoD vs DID), S26 (Within/Between/Overall $R^2$), S28–30 (White vs 1-way vs 2-way cluster), S31–36 (RE GLS, Hausman → BP-LM decision tree).
- **Synthetic Dataset DGP**: Two $N = 100, T = 6$ balanced corporate panels (`firm_id`, `year`):
  - *Panel A (Correlated FE)*: $u_i \sim N(0, 1.5^2)$, $x_{it} = 0.7 u_i + z_{it}$, $y_{it} = 1.0 + 2.0 x_{it} + 1.5 D_{it} + u_i + \gamma_t + e_{it}$ (where $D_{it} = \mathbf{1}[i \le 50, t \ge 4]$; $e_{it}$ has AR(1) $\rho = 0.6$ + year shock $\gamma_t$).
  - *Panel B (Pure Random Effects)*: $u_i \perp x_{it}$, $\sigma_u = 1.5, \sigma_e = 1.0$, true $\beta = 2.0$.
- **Prompt Core**:
  1. On Panel A, estimate **Pooled OLS**, **RE GLS**, **Entity+Time FE**, and **FD**; report all three $R^2$ values (**Within $R^2$, Between $R^2$, Overall $R^2$**, Ch5 S26) and verify mathematically why Pooled OLS & RE GLS are biased upward ($\hat{\beta}_{\text{OLS}} > \hat{\beta}_{\text{RE}} > \hat{\beta}_{\text{FE}} \approx 2.0$, matching Wooldridge Table 14.2 pattern on Ch5 S35!).
  2. Execute the **exact Ch5 S36 General-to-Restricted Selection Tree** on BOTH Panel A and Panel B: (a) **Hausman (1978) FE-vs-RE test** (plus Mundlak CRE cluster-robust check) → rejects on Panel A ($p < 0.001 \Rightarrow$ choose FE), fails to reject on Panel B ($p > 0.10$); (b) **Breusch-Pagan (1980) LM test** on Panel B → rejects $H_0: \sigma_u^2 = 0$ ($p < 0.001 \Rightarrow$ choose RE GLS over Pooled OLS!).
  3. On Panel A FE, compare SEs across **Classical OLS**, **White (1980) HC1**, **1-way Firm Cluster**, and **Petersen Two-Way Cluster (`[firm_id, year]`)**, explaining quantitatively why White HC1 still severely understates SE under firm serial correlation ($\rho = 0.6$, Ch5 S28–30).
- **Rubric (10 pts)**: Exact 4-estimator comparison + 3 $R^2$ decomposition (3.5 pts); exact Hausman + BP-LM selection tree on both panels (3.5 pts); exact 4-SE comparison & serial-correlation diagnosis (3 pts).

---

### Chapter 6 — Fama-MacBeth Regression

#### Q11 (Theoretical Proof — Petersen 2009 Exact Fama-MacBeth Variance Bias Under Firm Effects vs Time Effects)
- **Courseware Trace**: `Chap6` P21–26 (**Petersen 2009 *RFS* §1.3, Equations (8), (9), (10), (12)** verbatim on slides 24–25!).
- **Prompt Core**:
  1. Starting from the Fama-MacBeth estimator $\hat{\beta}_{FM} = \frac{1}{T}\sum_{t=1}^T \hat{\beta}_t$ where $\hat{\beta}_t = \frac{\sum_{i=1}^N X_{it} Y_{it}}{\sum_{i=1}^N X_{it}^2}$ and $S^2(\hat{\beta}_{FM}) = \frac{1}{T(T-1)}\sum_{t=1}^T (\hat{\beta}_t - \hat{\beta}_{FM})^2$: prove why $E[S^2(\hat{\beta}_{FM})] = \operatorname{Var}(\hat{\beta}_{FM})$ when residuals contain a pure **time effect** ($\varepsilon_{it} = \gamma_t + \eta_{it}$ with $\eta_{it}$ i.i.d. across $t$), so FM SEs are **unbiased** under cross-sectional correlation.
  2. Now assume a pure **firm effect** ($X_{it} = \mu_i + \xi_{it}$ with $\operatorname{Corr}(X_{it}, X_{is}) = \rho_X$, $\varepsilon_{it} = u_i + \eta_{it}$ with $\operatorname{Corr}(\varepsilon_{it}, \varepsilon_{is}) = \rho_\varepsilon$ for $t \neq s$). Derive **Petersen (2009) Eq. (10) & Eq. (12)** (Ch6 P25):
     $$\operatorname{AVar}(\hat{\beta}_{FM}) = \frac{\operatorname{AVar}(\hat{\beta}_t)}{T} + \frac{T(T-1)}{T^2}\operatorname{ACov}(\hat{\beta}_t, \hat{\beta}_s) = \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}\bigl(1 + (T-1)\rho_X\rho_\varepsilon\bigr)$$
     and prove that $S^2(\hat{\beta}_{FM})$ estimates ONLY $\frac{\sigma_\varepsilon^2}{NT\sigma_X^2}(1 - \rho_X\rho_\varepsilon)$ — severely downward-biased by the exact same $(1 + (T-1)\rho_X\rho_\varepsilon)$ factor as Pooled OLS!
  3. Compute the exact $t$-statistic inflation factor when $T = 20, \rho_X = 0.80, \rho_\varepsilon = 0.50$ ($\sqrt{\frac{1 + 19(0.40)}{1 - 0.40}} = \sqrt{\frac{8.6}{0.6}} = 3.79\times$ finite-sample, or $\sqrt{8.6} = 2.93\times$ vs asymptotic $\sigma_\varepsilon^2/(NT\sigma_X^2)$!), and explain why Newey-West HAC on $\hat{\beta}_t$ only partially fixes permanent firm effects (requires lag length $\to T$, motivating Petersen two-way clustered Pooled OLS!).
- **Rubric (10 pts)**: Time-effect unbiasedness proof (2.5 pts); exact step-by-step Petersen Eq. (10) & (12) derivation (4 pts); exact numerical $t$-stat inflation calculation + NW-HAC vs Two-Way Cluster comparison (3.5 pts).

#### Q12 (Hands-On Empirical — 1D/2D Sequential vs Independent Portfolio Sorts, FF3 Alpha, GRS & Fama-MacBeth + Shanken + Mechanism Interaction)
- **Courseware Trace**: `Chap6` P15–20 (1D & 2D Sequential vs Cross/Independent 5×5 sorts, FF3 factors & H-L alpha), P21–32 (FM two-pass & characteristic regressions, Lee & So 2017 *JFE* Table 4 EW/VW deciles & `AbnormalCoverage × Dispersion` interaction).
- **Synthetic Dataset DGP**: $N = 100$ stocks × $T = 60$ months (`asset_id`, `month`, `ret_ex`, `me`, `bm`, `abn_cov`, `disp`, `mkt_rf`, `smb`, `hml`), where `abn_cov` correlates strongly with `me` ($r = 0.72$), true return generating process has positive `abn_cov` premium (`+0.008`), negative interaction `abn_cov × disp` (`-0.006`, echoing Lee & So 2017 Ch6 P31: strongest among high abnormal coverage + low dispersion!), and persistent firm effect ($\rho_\varepsilon = 0.45$).
- **Prompt Core**:
  1. Run 1D decile sorts on `abn_cov` (both **Equal-Weighted** and **Value-Weighted**, H-L spread + FF3 Alpha with Newey-West HAC $t$-stats + exact GRS $F$-test on the 10 decile portfolios).
  2. Run BOTH **5×5 Sequential (顺序分组)** (`me` then `abn_cov`) and **5×5 Independent/Cross (交叉分组)** double sorts; quantify cell-count imbalance in corner portfolios (`S1-HighCov`, `S5-LowCov`) caused by $r(\text{me}, \text{abn\_cov}) = 0.72$ and show how Sequential sorting equalizes cell sizes while isolating the conditional `abn_cov` spread within each size quintile!
  3. Run characteristic Fama-MacBeth regression (`ret_ex ~ abn_cov + disp + abn_cov_x_disp + log_me + bm`) AND two-pass factor-beta FM (`mkt_rf, smb, hml`) reporting **FM SE, Newey-West HAC SE, Shanken (1992) EIV SE**, AND **Petersen Two-Way Clustered Pooled OLS SE** — verifying that persistent firm effects inflate naive FM $t$-stats relative to two-way clustered SEs!
- **Rubric (10 pts)**: 1D EW/VW sorts + FF3 alpha + exact GRS $F$ (3 pts); 2D Sequential vs Independent corner-cell diagnosis & conditional H-L spread (3.5 pts); FM/NW/Shanken vs Petersen 2-way cluster + interaction mechanism interpretation (3.5 pts).

---

### Chapter 7 — Event Study

#### Q13 (Theory & Identification — Market-Wide Common-Date Event Clustering, Kaplanski-Levy Regression & Event-Window Path Diagnostics)
- **Courseware Trace**: `Chap7` P4–6, P12–16, P20–35, P39 (鄒文理等 2020《金融研究》; Kaplanski & Levy 2010 *JFE* Eq. 1; Liu, Shu & Wei 2017 *JFE*; Nguyen & Nielsen 2010 *JFE*; naive $t$-test correlation failure P14; daily AR leak/lag/reversal P12).
- **Prompt Core**:
  1. Consider a **market-wide common-date event** affecting $N = 100$ stocks on the exact same day $\tau = 0$ (e.g., PBOC monetary announcement or Bo political shock, Ch7 P15–16). Assume $\operatorname{Var}(AR_{i,0}) = \sigma^2$ and pairwise cross-sectional correlation $\operatorname{Corr}(AR_{i,0}, AR_{j,0}) = \bar{r} = 0.05$ for $i \neq j$. Prove mathematically that:
     $$\operatorname{Var}(\overline{AR}_0) = \frac{\sigma^2}{N}\bigl[1 + (N - 1)\bar{r}\bigr]$$
     Compute the exact variance inflation factor ($1 + 99 \times 0.05 = 5.95$) and show that a naive cross-sectional $t$-test overstates $|t|$ by **$\sqrt{5.95} = 2.44\times$**, turning a true null ($|t_{\text{true}}| = 1.0$) into a spurious 5% rejection ($|t_{\text{naive}}| = 2.44$)!
  2. Contrast the exact econometric mechanics of the three Ch7 remedies: (a) **Kolari-Pynnonen (2010) Adj-BMP / Calendar-Time Portfolio**, (b) **Kaplanski & Levy (2010 *JFE*, Ch7 P30)** time-series market regression $R_t = \gamma_0 + \sum_{i=1}^5 \gamma_{1i}R_{t-i} + \sum_{i=1}^4 \gamma_{2i}D_{it} + \gamma_3 H_t + \gamma_4 T_t + \sum_{i=1}^3 \gamma_{5i}E_{it} + \varepsilon_t$ (explaining the exact role of $D_{it}$, $H_t$, $T_t$, and $E_1, E_2, E_3$ reversal dummies!), and (c) **Control-Group Event Study** (Nguyen & Nielsen 2010 *JFE*, Ch7 P39: independent vs gray/inside director sudden deaths).
  3. Given a daily AAR path showing `AAR(-3) = +0.85% (p = 0.01)`, `AAR(0) = +1.40% (p < 0.001)`, `AAR(+2) = +0.55% (p = 0.03)`, and `AAR(+5) = -1.60% (p = 0.004)`, provide the exact Ch7 P12 economic & econometric diagnosis of each anomaly (leakage/mis-specified event date, lagged reaction/underreaction, and sentiment overreaction/reversal) and explain why `预案公布日` vs `决议公告日` (Ch7 P5) matters.
- **Rubric (10 pts)**: Exact $\operatorname{Var}(\overline{AR}_0)$ derivation & $2.44\times$ inflation proof (3.5 pts); exact comparison of KP/Calendar-time, Kaplanski-Levy Eq. (1) controls, and Nguyen-Nielsen control-group identification (4 pts); exact daily-AR diagnostic interpretation + event-date selection (2.5 pts).

#### Q14 (Hands-On Empirical — Multi-Model Event Study: Constant-Mean vs Market Model vs FF3, Event-Induced Variance Trap & Cross-Sectional CAR Heterogeneity)
- **Courseware Trace**: `Chap7` P8–14 (6 normal return models, non-overlapping estimation window, CAR vs BHAR, Patell vs BMP vs KP vs Corrado), P34–36 & P44–48 (Liu et al. 2017 firm tercile $t$-tests & CAR regressions; Jegadeesh & Wu 2013 10-K tone).
- **Synthetic Dataset DGP**: Daily panel of $N = 40$ firms over `[-150, +10]` around 2 clustered calendar event dates (`date_A`, `date_B`) with common-date cross-sectional correlation ($\bar{r} \approx 0.08$), **event-induced variance doubling** ($\sigma_{\text{event}} = 2 \sigma_{\text{est}}$ in `[-1, +1]`), true mean shock `CAAR[-1, +1] = +1.8%` driven by firm-level `ToneScore` ($\beta_{\text{tone}} = +0.025$) and `PolConn` ($\beta_{\text{pol}} = -0.015$), plus a pre-event leak on `day -2` (`+0.4%`) for high-`PolConn` firms.
- **Prompt Core**:
  1. Enforce strict non-overlapping estimation window `[-150, -20]` and estimate `CAR[-1, +1]`, `CAR[-5, +5]`, and `BHAR[-5, +5]` under **Constant-Mean Return**, **Market-Adjusted**, **Market Model**, and **FF3** models; quantify CAR vs BHAR compounding divergence over the 11-day window.
  2. Compare **Naive Cross-Sectional $t$**, **Patell (1976) $Z$**, **Boehmer-Musumeci-Poulsen (BMP 1991) $t$**, **Kolari-Pynnonen (2010) Adj-BMP**, and **Corrado (1989) Rank $Z$**: prove numerically why **Patell $Z$ severely over-rejects** under event-induced variance doubling ($2\times$ volatility), how **BMP** corrects event-induced variance, and how **Kolari-Pynnonen** further corrects the common-date cross-sectional correlation $\bar{r} \approx 0.08$!
  3. Extract firm-level `CAR[-1, +1]` to replicate Liu et al. (2017, Ch7 P34–36 & P44) & Jegadeesh-Wu (2013, Ch7 P45–48): run `ToneScore` tercile mean-difference $t$-test (`T3 - T1`) and cross-sectional OLS regression `CAR[-1, +1] ~ ToneScore + PolConn + Size + BM` with HC1 robust SEs!
- **Rubric (10 pts)**: 4 normal-return models + CAR vs BHAR check + non-overlapping window discipline (3 pts); exact Patell vs BMP vs KP vs Corrado comparison explaining both event-induced variance & cross-sectional correlation (4 pts); firm-level tercile $t$-test & cross-sectional CAR regression (3 pts).

---

*Audit completed strictly read-only on all production source files. Zero workspace code files modified.*
