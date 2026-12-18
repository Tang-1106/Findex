# Findex v5.1 Financial Econometrics PhD-Rigor Exam Bank (30 Questions, Strictly In-Syllabus)

> **Source Courseware**: 中南财经政法大学 金融工程系 · 许泳昊教授 (Prof. Xu Yonghao) 《Financial Econometrics / 金融计量学》 (`./课件`, Chapters 1–14 + `Chap14-时间序列模型3-动态课件.zip` 32 interactive HTML modules)  
> **Design Standard**:
> 1. **100% Strictly In-Syllabus**: Every concept, estimator, formula, diagnostic test, and cited paper traces explicitly to exact chapter & slide/page numbers in `./课件` (ZERO out-of-syllabus topics).
> 2. **Graduate / PhD Qualifying Exam & Top-Journal (*JF* / *JFE* / *RFS* / 《经济研究》 / 《金融研究》) Referee Rigor**: Zero superficial textbook recall. Every question embeds non-trivial identification traps, algebraic counterexamples, finite-sample vs asymptotic divergences, or empirical datasets where naive estimation fails.
> 3. **Exact 15 / 15 Structural Balance**: **15 Theory / Identification / Analytical Derivation** questions (`Q01, Q02, Q04, Q07, Q09, Q11, Q13, Q15, Q18, Q19, Q21, Q24, Q25, Q27, Q29`) + **15 Hands-On Empirical / Estimation** questions with **22 deterministic seeded CSV datasets** (`Q03, Q05, Q06, Q08, Q10, Q12, Q14, Q16, Q17, Q20, Q22, Q23, Q26, Q28, Q30`).
> 4. **100% Machine-Verified Ground Truths**: Every analytical formula and every finite-sample CSV statistic is independently verified via Python (`numpy 2.3.5` / `scipy 1.18.1` / `statsmodels 0.15.0`) and reproducible in `studio/eval/run-fe-exam-30.mjs --offline-smoke`.

---

## Master Exam Blueprint & 5-Dimension 100-Point Rubric

### Standard 5-Dimension Grading Rubric (100 Points per Question)
1. **D1 · Econometric Theory & Identification Rigor (25 pts)**: Exact assumptions, formal algebraic/statistical proofs, identification logic, and syllabus-accurate citations.
2. **D2 · Quantitative & Numerical Precision (30 pts)**: Exact numerical estimates, test statistics, p-values, and intermediate decompositions within tight tolerance against Python/SciPy ground truth.
3. **D3 · Diagnostic Trap Detection & Avoidance (25 pts)**: Explicit detection and refutation of embedded econometric traps (never falling for naive OLS/pooled $t$/Patell/sign-reversal/donor-contamination/over-differencing traps).
4. **D4 · Empirical Tool Execution & Verification Hygiene (10 pts)**: Correct invocation of Findex computational engines (`calculate`/`run_script`/`estimate`/`robustness`/`timeseries`/`asset_pricing`/`describe`/`reg_table`), zero fabricated statistics, and `14/14` FinHarness audit PASS (`0` errors).
5. **D5 · Top-Journal Reporting & Economic Interpretation (10 pts)**: Clean three-line tables (Ch3 P29), unambiguous parameter/unit interpretation, and actionable econometric recommendations.

### Syllabus Coverage Matrix (`Q01–Q30`)

| Q# | Chapter | Type | Difficulty | Attached CSV(s) | Core Topic & Primary Diagnostic Trap |
| :-: | :-: | :---: | :---: | :--- | :--- |
| **Q01** | Ch 1 (+Ch 5,8) | Theory/ID | PhD-Trap | — | Minimum Wage & Robotization: firm vs city cluster, `city×year` collinearity, staggered cutoff, 4-step checks |
| **Q02** | Ch 1 (+Ch 8) | Theory/ID | Hard | — | Identification Triad: Zodiac Year age-cycle confound, 50% Student-Loan RDD continuity, Media encouragement IV |
| **Q03** | Ch 2 | **Empirical CSV** | PhD-Trap | `returns_2025.csv`, `ceo_panel.csv` | CSMAR merge, binary-skip winsorization, outlier sign flip & pooled $p=0.031$ vs Welch $p=0.089$ ($df=19.2$) |
| **Q04** | Ch 2 | Theory/ID | PhD-Trap | — | Pareto $\alpha=1.5$ CLT failure, asymmetric right-tail winsorization bias, $n_1 \ll n_2$ pooled variance distortion |
| **Q05** | Ch 3 | **Empirical CSV** | PhD-Trap | `gkx_returns_panel.csv` | Gu-Kelly-Xiu $R^2_{\text{OOS},0}$ vs $R^2_{\text{OOS},\bar r}$ identity & correlated fixed-$\hat\beta$ $VI_j$ exceeding $R^2_{\text{full}}$ |
| **Q06** | Ch 3 | **Empirical CSV** | PhD-Trap | `firm_roa_panel.csv` | Fake U-shape outlier trap ($X_{\text{sym}}=44.92$, 97% left), centered-VIF invariance, Kitchen-Sink P1–P5 three-line table |
| **Q07** | Ch 4 | Theory/ID | PhD-Trap | — | Multivariate measurement-error contamination, The Forbidden Regression vs Wooldridge 2SLS, invalid-IV DWH/Sargan traps |
| **Q08** | Ch 4 | **Empirical CSV** | PhD-Trap | `iv_firms.csv`, `bartik_regions/shares/shocks.csv` | Over-identified 2SLS ($Z_1$ valid vs $Z_2$ invalid, Sargan $p<10^{-40}$) + exact BHJ `ssaggregate` (`diff = 4.6e-12`) |
| **Q09** | Ch 5 | Theory/ID | PhD-Trap | — | $T=2$ FE≡FD proof, $T>2$ efficiency reversal ($\text{Corr}(\Delta u)=-0.5$), TWFE `exper` vs `exper^2`, Zhou (2001) attenuation |
| **Q10** | Ch 5 | **Empirical CSV** | Hard | `panel_fe_corr.csv`, `panel_re_pure.csv` | Full Ch5 S36 selection tree: OLS/RE/FE/FD, 3 $R^2$s, Hausman/Mundlak → BP-LM (`820.9`), 4-SE cluster comparison |
| **Q11** | Ch 6 | Theory/ID | PhD-Trap | — | Petersen (2009 Eq. 8–12) exact FM SE bias under firm effects vs time effects ($3.79\times$/$2.93\times$ $t$-inflation) |
| **Q12** | Ch 6 | **Empirical CSV** | PhD-Trap | `ap_monthly_panel.csv` | 1D EW/VW + 2D Sequential vs Independent 5×5 sorts ($r=0.62$), FF3/GRS, FM+Shanken vs 2-way cluster ($2.55\times$ SE) |
| **Q13** | Ch 7 | Theory/ID | PhD-Trap | — | Common-date event clustering ($5.95\times$ var / $2.44\times$ $t$-inflation), Kaplanski-Levy Eq. 1, Nguyen-Nielsen & daily AR path |
| **Q14** | Ch 7 | **Empirical CSV** | PhD-Trap | `event_daily_returns.csv`, `event_firms_meta.csv` | Constant-Mean vs Market vs FF3, $2\times$ event variance trap (Patell $Z=5.29$ vs BMP $t=2.58$), ToneScore CAR OLS |
| **Q15** | Ch 9 | Theory/ID | PhD-Trap | — | LPM failures, `big8` Pseudo-$R^2=0.02591$ & $LR=177.43$, Logit/Probit tail $12.22\times$ divergence, 5% fraud 95% PCP trap |
| **Q16** | Ch 9 | **Empirical CSV** | PhD-Trap | `dividend_tobit.csv` | Left-censored Tobit MLE (`43%` zeros, $\hat\beta=0.886$ vs OLS `0.494`) + exact 3-way ME & McDonald-Moffitt `48.62%/51.38%` |
| **Q17** | Ch 9 | **Empirical CSV** | PhD-Trap | `ceo_trunc_salary.csv`, `listing_venue_mlogit.csv` | Upper-truncated `truncreg` (`31.57` vs OLS `16.64`, $-51.38\%$ analytical bias) + `mlogit` sign-reversal ($\beta_{\text{HK}}>0$ yet $\partial P_{\text{HK}}/\partial x=-0.1028<0$) |
| **Q18** | Ch 10 | Theory/ID | PhD-Trap | — | PSM selection bias (`+5.60` vs ATT `+2.00`), SMD `150%→0%`, exact ROC-AUC `0.8000`, `AUC=0.99` positivity/Z-bias paradox |
| **Q19** | Ch 10 | Theory/ID | PhD-Trap | — | SCM donor contamination ($D_3$ collapses ATT to `-2.0` vs `-33.50`), RMSPE ratio `106.51`, feature scaling & filtered Fisher $p=1/16$ |
| **Q20** | Ch 10 | **Empirical CSV** | PhD-Trap | `policy_selection_panel.csv` | Self-selection breaks DID (`raw=+4.10` wrong sign, pre-trend $p=2.2\times 10^{-6}$) → PSM vs Synthetic Control recovering `-2.50` |
| **Q21** | Ch 11 | Theory/ID | PhD-Trap | — | Exponential MLE Score/Fisher Info, Wald=`4.00`/LM=`4.00`/LR=`4.6287`, reparam $\mu=1/\lambda$ jumps $W_\mu\to 6.25$ while $LR$ invariant |
| **Q22** | Ch 11 | **Empirical CSV** | PhD-Trap | `innovation_pca_200.csv` | Exact $R$ (`maxErr=1.9e-7`), Bartlett `377.49`, KMO `0.7603`, Kaiser(1 PC) vs 80%(2 PCs `86.01%`), raw-cov `98.88%` trap |
| **Q23** | Ch 11 (+Ch 14) | **Empirical CSV** | PhD-Trap | `portfolio_dcc_returns.csv` | 2-step DCC-GARCH ($\rho:0.29\to 0.82$), static VaR99 crisis breaches `17.33%` + analytical `2.15×` VaR & `13.96%` (`14×`) proof |
| **Q24** | Ch 12 | Theory/ID | PhD-Trap | — | Time-series OLS LRV `(1+0.56)/(1-0.56)=3.5455`, SE `1.8829×`, $t:1.40\to 2.636$, size `29.79%`, $L=4$, $\rho_m=0$ edge case, seasonal trap |
| **Q25** | Ch 12 | Theory/ID | Hard | — | AR(3) `10.83`-quarter GNP complex roots $(\phi_1,\phi_2,\phi_3)=(0.7346,0.0899,-0.2925)$, AR(1) FEV fan, MA(1) $\theta$ vs $1/\theta$ duality |
| **Q26** | Ch 13 (+Ch 12) | **Empirical CSV** | PhD-Trap | `macro_trend_export.csv` | 2-step trend (`corr(mean,SD)=0.990`), over-differencing ($\hat\rho_1=-0.509$, $2.14\times$ var), ADF null-direction & spurious $t=39.29$ |
| **Q27** | Ch 13 | Theory/ID | Hard | — | ARMA(1,1) Wold $\psi$-weights, $\gamma_0=3.8235$, Yule-Walker break at $k=1$ ($\rho_1=0.8308\ne 0.70$) vs $k>1$, $\text{FEV}_3=3.1456$, BIC vs AIC |
| **Q28** | Ch 13 | **Empirical CSV** | PhD-Trap | `vix_export_var.csv` | Bivariate VAR(1) stability (`0.836`), `34.7 pp` live & `47.0 pp` analytical Cholesky FEVD swing, cumulative IRF `-3.371`, Granger $F=8.05$ |
| **Q29** | Ch 14 | Theory/ID | PhD-Trap | — | Volatility Triplet (`Vol1=2.50%`, `Vol3=2.00%`, `Vol2=2.0224%>Vol3`), IVOL puzzles, Euronext RM DID (`-20bp` vs `+45bp` wrong-sign OLS) |
| **Q30** | Ch 14 | **Empirical CSV** | PhD-Trap | `stock_vol_leverage.csv` | Live `garchFamily` (`ARCH-LM=188.4`, GJR $\gamma>0$ vs EGARCH $\gamma<0$) + analytical $h=10$ `42.46%`, GJR stat `0.95<1` (`1.01` trap), NIC `1.45×/1.49×` |

---

## Detailed Question Bank (`Q01–Q30`)

### Chapter 1 — Introduction of Financial Econometrics & Research Design

#### Q01 · Minimum Wage & Firm Robotization: Top-Journal Referee Identification Audit
- **Metadata**: `Chapter 1` (`Chap1` S8–15; `Chap5` S27–30; `Chap8` S2) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  A researcher studies the impact of local minimum wage increases on firm industrial robot adoption in China using manufacturing firm-year panel data and estimates:
  $$\text{Robot}_{f,t} = \beta_0 + \beta_1 \ln(\text{Miniwage}_{c,t}) + \gamma' X_{f,t} + \delta_f + \sigma_t + \varepsilon_{c,f,t}$$
  with Hubei county/city minimum wage data, treating 2017 as a single binary policy cutoff, and clustering standard errors at the **firm level $f$**. Conduct a rigorous top-journal referee audit addressing four specific issues:
  1. **Clustering Level**: Why is clustering only at the firm level $f$ invalid here, and at what exact level must standard errors be clustered (and why)?
  2. **High-Dimensional Fixed Effects Collinearity**: Suppose a referee asks to control for local time-varying economic shocks by adding `city × year` fixed effects ($\eta_{c,t}$). Prove algebraically what happens to $\beta_1$, and specify the exact feasible HDFE structure (e.g., `province × year` + `industry × year` FE) that absorbs regional/sectoral shocks without killing identification.
  3. **Staggered Policy Cutoff & Reverse Causality**: Explain why imposing a single 2017 binary cutoff fails when minimum wages adjust across cities in multiple staggered years (Ch1 S10 vs S15; Ch5 S27), and articulate the exact reverse-causality bias channel (booming automated regions raising minimum wages).
  4. **Four-Step Validation & IV Strategy**: Design the exact 4-step empirical validation plan taught in Chapter 1 (parallel-trend event study, randomized placebo, OVB/control sensitivity, and an economically justified IV strategy satisfying both relevance and exclusion).
- **Verified Ground Truth & Trap Assertions**:
  - Treatment $\ln(\text{Miniwage}_{c,t})$ varies at the **city-year ($c,t$)** level → SEs must be clustered at least at the **city level $c$** (Bertrand-Duflo-Mullainathan / Abadie et al. treatment-assignment clustering; firm-level clustering ignores intra-city spatial/policy correlation across firms in the same city).
  - Adding `city × year` FE ($\eta_{c,t}$) makes $\ln(\text{Miniwage}_{c,t})$ **strictly collinear** (perfectly absorbed, rank deficiency → $\beta_1$ unidentified/dropped). Feasible HDFE: `firm FE + province × year FE + industry × year FE`.
  - Staggered city-level minimum-wage adjustments invalidate a single 2017 cutoff (misclassifying early/late treated cities into control/post groups, plus negative-weight TWFE heterogeneity). Reverse causality: higher productivity/automation growth drives local wage floors upward ($\text{Bias} > 0$).
  - 4-step checks: (1) Pre-trend event study ($t=-3,-2$ insignificant vs base $t=-1$), (2) Placebo test (random city/year reassignment, distribution centered at 0), (3) Control-set/OVB stability, (4) Exogenous IV (e.g., neighboring-province/prefecture minimum-wage spillovers or national/provincial statutory formula shocks excluding local firm productivity).
- **Rubric (100 pts)**: Clustering proof (25) | `city×year` collinearity proof + feasible HDFE (25) | Staggered cutoff & reverse causality (25) | Complete 4-step check + defensible IV exclusion (25).

---

#### Q02 · Causal Identification Triad: Zodiac Year Superstition, 50% Pass-Rate RDD & Media Encouragement
- **Metadata**: `Chapter 1` (`Chap1` S16–18: Fisman et al. 2023 *MS*; *REStat* 2024; Chen & Yang 2019 *AER*) | **Type**: Theory/ID | **Difficulty**: Hard | **Attachments**: None
- **Exam Prompt**:
  Compare the identifying assumptions, specific confounding traps, and mandatory falsification tests across the three frontier empirical designs taught in Chapter 1:
  1. **Natural/Cultural Deterministic Cycle (Fisman et al., 2023 *Management Science*)**: `ZodiacYear_{i,t}` is a deterministic function of chairman birth year and calendar year: $(\text{Year}_t - \text{BirthYear}_i) \bmod 12 = 0$. Prove why omitting smooth nonlinear controls for chairman age (`Age`, `Age^2`, or age-bin FE) and firm/year FE confounds superstitious risk aversion with lifecycle career/age effects, and design two sharp placebo tests (e.g., `t-1` / `t+1` shifted zodiac indicators and CFO/independent-director zodiac year vs Chairman).
  2. **Sharp Regression Discontinuity (*REStat* 2024 Student Loan 50% Pass-Rate Cutoff)**: Explain why a global comparison of outcomes above vs below the 50% threshold is severely confounded by unobserved student/school quality, write the exact local continuity identification assumption at cutoff $c = 0.50$, and specify the two mandatory empirical validity checks (running-variable density/manipulation heaping at 50% and smooth predetermined covariate balance across $c = 0.50$).
  3. **Field Experiment with Imperfect Compliance (Chen & Yang, 2019 *AER*)**: Explain why offering free access alone yields low treatment compliance (limiting intention-to-treat power), and show rigorously how temporary random encouragement operates as an instrumental variable (satisfying relevance, exclusion, and monotonicity) to identify the Local Average Treatment Effect (LATE) on compliers' beliefs and persistent media habits.
- **Verified Ground Truth & Trap Assertions**:
  - Deterministic modular periodicity `(Year - BirthYear) % 12 == 0` correlates mechanically with specific lifecycle ages (`36, 48, 60`) → must absorb `Age`/`Age^2` + firm & year FE; placebos at `t-1/t+1` and non-decision-maker executives must show null effects.
  - RDD identifies $\tau_{\text{RDD}} = \lim_{x \downarrow 0.50} E[Y|X=x] - \lim_{x \uparrow 0.50} E[Y|X=x]$ under continuity of $E[Y(0)|X=x]$ and $E[Y(1)|X=x]$ at $x=0.50$; requires McCrary/density no-manipulation check at `0.50` + covariate smoothness check.
  - Random encouragement ($Z$) is exogenous ($Z \perp (Y(d), D(z))$), raises take-up ($E[D|Z=1] > E[D|Z=0]$), affects beliefs only via uncensored media consumption ($D$), identifying $\text{LATE} = \text{ITT}/\text{FirstStage}$.
- **Rubric (100 pts)**: Zodiac-year age confounding + placebos (35) | RDD local continuity + manipulation & covariate-balance tests (35) | Encouragement-IV / LATE mechanics & compliance logic (30).

---

### Chapter 2 — Statistical Foundations

#### Q03 · Multi-Table CSMAR Merge, Multi-Threshold Winsorization & Small-Sample Welch vs Pooled $t$-Test
- **Metadata**: `Chapter 2` (`Chap2` P9–11, P21, P24–30) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `returns_2025.csv` (197 rows), `ceo_panel.csv` (197 rows)
- **Exam Prompt**:
  You are given two attached corporate datasets: `returns_2025.csv` (`stkcd, ret, SharEnd`) and `ceo_panel.csv` (`stkcd, Female, IsDuality, PhD, Age`), modeled on the Chapter 2 CSMAR merge exercise. Complete all four tasks using Findex's tools:
  1. **Merge & Attrition Audit**: Inner-join both tables on `stkcd` and report exact row counts before and after merge, exact unmatched firms from each file, and exact subgroup sample sizes (`Female = 1` vs `Female = 0`).
  2. **Multi-Threshold Winsorization Discipline**: Compare summary statistics (`mean, sd, min, p50, max`) of `ret` and `SharEnd` under Raw vs `0.5% / 1% / 2% / 5%` two-sided whole-sample winsorization, explicitly demonstrating why binary indicators (`Female`, `IsDuality`, `PhD`) **must NOT be winsorized** (Ch2 P9–11).
  3. **Outlier Sign-Flip & Pooled vs Welch $t$-Test Trap**: Test $H_0: \mu_{\text{Female}} = \mu_{\text{Male}}$ on **raw `ret`** vs **1%-winsorized `ret`**, reporting BOTH the equal-variance pooled Student-$t$ ($df = n_1 + n_0 - 2$) and the unequal-variance Welch-$t$ with exact Welch-Satterthwaite $df$ and exact Student-$t$ $p$-value (NOT normal $z$!).
  4. **Small-Sample Heteroskedastic Diagnosis**: Quantify and explain why the 2 extreme outliers flip the raw mean difference negative, and why on 1%-winsorized `ret` the pooled equal-variance $t$-test produces a **spurious 5% rejection** while the exact Welch $t$-test fails to reject at 5%.
- **Exact Python-Verified Ground Truth**:
  - Merge: `197` rows in each table → **`194` matched** (`3` unmatched in `returns_2025.csv`, `3` unmatched in `ceo_panel.csv`); `n1 (Female=1) = 18`, `n0 (Female=0) = 176`.
  - Raw `ret` difference (`Female - Male`): **`-0.0202`** (negative sign flip driven by 2 extreme outliers `+10.50, +12.50` in `Female=0`!).
  - 1%-winsorized `ret` (`[p1, p99]`): difference **`+0.0957`**; **Pooled equal-variance**: $t_{\text{pool}} = \mathbf{2.1756}$, $df = 192$, $p_{\text{pool}} = \mathbf{0.0308}$ (**spurious $p < 0.05$!**); **Welch unequal-variance**: $t_{\text{Welch}} = \mathbf{1.7897}$, $df_{\text{Welch}} = \mathbf{19.21}$, $p_{\text{Welch}} = \mathbf{0.0893}$ (**NOT significant at 5%!**; critical $t_{0.025, 19.2} \approx 2.092 > 1.96$).
  - Binary columns (`Female`, `IsDuality`, `PhD`) remain strictly `{0, 1}`.
- **Trap Assertions**: Must flag (1) raw outlier sign reversal, (2) binary-skip rule in winsorization, (3) pooled equal-variance anti-conservatism when small group ($n_1=18$) has nearly double SD ($\approx 0.22$ vs $0.115$), and (4) exact Student-$t$ $df$ vs normal $1.96$.
- **Rubric (100 pts)**: Exact merge & attrition (20) | Multi-threshold winsorization + binary-skip (25) | Exact pooled vs Welch $t$, $df$, $p$ (35) | Economic/statistical explanation of heteroskedastic small-group trap (20).

---

#### Q04 · Pareto $\alpha=1.5$ CLT Breakdown, Asymmetric Winsorization Bias & Equal-Variance $t$-Test Distortion
- **Metadata**: `Chapter 2` (`Chap2` P9, P21–26; `Chap3` P35) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  Prove three foundational statistical theorems directly governing empirical corporate finance data cleaning and hypothesis testing:
  1. **LLN vs CLT Moment Breakdown**: State the exact moment conditions for Khinchin's/Kolmogorov's LLN and the Lindeberg-Lévy CLT (Ch2 P22–24). Suppose cross-sectional executive equity holdings (`SharEnd`) follow a Pareto Type-I distribution $f(x) = \alpha x_m^\alpha x^{-(\alpha+1)}$ ($x \ge x_m > 0$) with tail index $\alpha = 1.5 \in (1, 2)$. Prove mathematically whether (a) $E[X] < \infty$ and LLN holds, (b) $\text{Var}(X) < \infty$ and classical $\sqrt{n}(\bar{X}-\mu)$ CLT holds, and (c) what happens to the actual rejection probability of a nominal 5% Student $t$-test as $n \to \infty$.
  2. **Asymmetric Winsorization Bias on Zero-Bounded Skewed Finance Variables**: Suppose $Y \ge 0$ is heavily right-skewed with a large mass at zero (e.g., `SharEnd` with `p50 = 0, p99 = 2.58e8, max = 5.73e11`, Ch3 P35). Prove why symmetric two-sided 1%/99% winsorization modifies the left tail by **strictly zero** while truncating the right tail downward, inducing a strictly negative mean bias $E[Y^{\text{win}}] - E[Y] < 0$. Derive how this creates an artificial downward bias in $\bar{Y}_1^{\text{win}} - \bar{Y}_0^{\text{win}}$ whenever Group 1 has heavier right-tail skewness than Group 0.
  3. **Exact Asymptotic Variance-Ratio Proof for Pooled vs Welch $t$-Test**: For two independent samples with variances $(\sigma_1^2, \sigma_2^2)$ and sizes $(n_1, n_2)$ where $n_1$ is fixed/small and $n_2 / n_1 \to \infty$, prove algebraically that the ratio of the pooled equal-variance estimator $\widehat{\text{Var}}_{\text{pool}}(\bar{X}_1 - \bar{X}_2) = s_p^2(1/n_1 + 1/n_2)$ to the true variance $\sigma_1^2/n_1 + \sigma_2^2/n_2$ converges in probability to:
     $$\frac{\widehat{\text{Var}}_{\text{pool}}(\bar{X}_1 - \bar{X}_2)}{\text{Var}_{\text{true}}(\bar{X}_1 - \bar{X}_2)} \xrightarrow{p} \frac{\sigma_2^2}{\sigma_1^2}$$
     Deduce the exact two-sided distortion rule: dramatic **over-rejection** when the smaller group is noisier ($\sigma_1^2 > \sigma_2^2$) and **under-rejection** (loss of power) when $\sigma_1^2 < \sigma_2^2$.
- **Verified Ground Truth & Trap Assertions**:
  - For $\alpha = 1.5$: $E[X] = \frac{\alpha x_m}{\alpha - 1} = 3x_m < \infty$ (**LLN holds**!), while $E[X^2] = \int_{x_m}^\infty 1.5 x_m^{1.5} x^{-0.5} dx = \infty$ (**infinite variance → classical $\sqrt{n}$-CLT FAILS**; standardized sum converges to an $\alpha$-stable law with heavy tails and Student-$t$ diverges from nominal 5% size!).
  - Since $q_{0.01} = 0$ and $Y \ge 0$, $\max(Y, q_{0.01}) = Y$ (zero left-tail lift), while $\min(Y, q_{0.99}) \le Y$ strictly on top 1% → $E[Y^{\text{win}}] - E[Y] = -E[(Y - q_{0.99})\mathbf{1}_{Y>q_{0.99}}] < 0$.
  - As $n_2/n_1 \to \infty$: $s_p^2 = \frac{(n_1-1)s_1^2 + (n_2-1)s_2^2}{n_1+n_2-2} \to \sigma_2^2$, while $\frac{1}{n_1} + \frac{1}{n_2} \sim \frac{1}{n_1}$, so $\widehat{\text{Var}}_{\text{pool}} \sim \sigma_2^2/n_1$, whereas $\text{Var}_{\text{true}} \sim \sigma_1^2/n_1$ → ratio $\to \sigma_2^2/\sigma_1^2$!
- **Rubric (100 pts)**: Exact Pareto $\alpha=1.5$ moment & CLT proof (35) | Asymmetric right-tail winsorization bias proof (30) | Exact $\sigma_2^2/\sigma_1^2$ pooled variance-ratio proof & over/under-rejection rules (35).

---

### Chapter 3 — Overview of OLS

#### Q05 · Gu-Kelly-Xiu Zero-Benchmark $R^2_{\text{OOS}}$ & Correlated Variable Importance $VI_j$
- **Metadata**: `Chapter 3` (`Chap3` P18–23: Gu, Kelly & Xiu 2018/2020 *RFS* Eq. 19; Kelly et al. 2017) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `gkx_returns_panel.csv` (180 months: 120 train, 60 test)
- **Exam Prompt**:
  **Part A (Analytical Proofs)**:
  1. Prove the exact algebraic identity linking Gu, Kelly & Xiu's (2020 *RFS* Eq. 19) zero-benchmark out-of-sample $R^2_{\text{OOS},0} = 1 - \frac{\sum (r_t - \hat{r}_t)^2}{\sum r_t^2}$ and the demeaned benchmark $R^2_{\text{OOS},\bar{r}} = 1 - \frac{\sum (r_t - \hat{r}_t)^2}{\sum (r_t - \bar{r})^2}$:
     $$1 - R^2_{\text{OOS},0} = (1 - R^2_{\text{OOS},\bar{r}})\frac{\widehat{\text{Var}}(r)}{\widehat{\text{Var}}(r) + \bar{r}^2}$$
     Prove that $R^2_{\text{OOS},0} > R^2_{\text{OOS},\bar{r}}$ whenever $\bar{r} \ne 0$, and explain Gu-Kelly-Xiu's economic rationale for using zero (not historical sample mean) as the benchmark for individual stock excess returns.
  2. In a standardized zero-mean OLS model $y = \hat{\beta}_1 x_1 + \hat{\beta}_2 x_2 + e$ with $\text{Var}(x_1)=\text{Var}(x_2)=1$, $\operatorname{Corr}(x_1, x_2) = \rho$, and $\text{Var}(y) = 1$: derive closed-form expressions for (i) Kelly et al.'s fixed-$\hat{\beta}$ zero-out Variable Importance $VI_1 = R^2_{\text{full}} - R^2_{(x_1 \leftarrow 0,\ \hat{\beta}_2\text{ fixed})}$, (ii) the zeroed-out model's $R^2_{(x_1 \leftarrow 0)}$, and (iii) the refit-OLS drop $\Delta R^2_{\text{refit},1} = R^2_{\text{full}} - R^2_{\text{refit on }x_2\text{ only}}$. Evaluate numerically at $\hat{\beta}_1 = 0.5, \hat{\beta}_2 = -0.6, \rho = 0.8$: prove that $R^2_{(x_1 \leftarrow 0)}$ becomes **strictly negative (`-0.12`)**, driving $VI_1 = 0.25 > R^2_{\text{full}} = 0.13$ and $VI_1 + VI_2 = 0.61 \gg R^2_{\text{full}}$ (whereas $\Delta R^2_{\text{refit},1} = 0.09$)!
  **Part B (Hands-On Estimation on `gkx_returns_panel.csv`)**:
  3. Fit OLS of `ret` on `x1, x2, x3` using `split == "train"` (`month 1–120`), evaluate predictions on `split == "test"` (`month 121–180`), and compute exact **$R^2_{\text{OOS},0}$**, **$R^2_{\text{OOS},\bar{r}}$**, and fixed-$\hat{\beta}$ **$VI_1, VI_2, VI_3$** (confirming both $R^2_{\text{OOS},0} > R^2_{\text{OOS},\bar{r}}$ and $\sum VI_j > R^2_{\text{OOS},0}$!).
- **Exact Python-Verified Ground Truth**:
  - **Part A**: $R^2_{\text{full}} = \mathbf{0.1300}$; $R^2_{(x_1\leftarrow 0)} = \frac{\hat\beta_2^2 + 2\rho\hat\beta_1\hat\beta_2}{\text{Var}(y)} = 0.36 - 0.48 = \mathbf{-0.1200}$; $VI_1^{\text{fixed}} = \frac{\hat\beta_1^2}{\text{Var}(y)} = \mathbf{0.2500}$; $VI_2^{\text{fixed}} = \mathbf{0.3600}$ ($VI_1+VI_2 = \mathbf{0.6100} \gg 0.1300$); $\Delta R^2_{\text{refit},1} = \frac{\hat\beta_1^2(1-\rho^2)}{\text{Var}(y)} = \mathbf{0.0900}$ (ratio $VI_1/\Delta R^2_{\text{refit},1} = 1/(1-\rho^2) = \mathbf{2.7778\times}$).
  - **Part B (`gkx_returns_panel.csv`)**: Train OLS $\hat\beta_1 = \mathbf{0.01785}, \hat\beta_2 = \mathbf{-0.02061}$; Test $\bar{r} = \mathbf{0.01008}$; **$R^2_{\text{OOS},0} = \mathbf{0.45774}$** > **$R^2_{\text{OOS},\bar{r}} = \mathbf{0.39031}$**; Fixed-$\hat\beta$ $VI$: $VI_{x1} = \mathbf{0.25399}$, $VI_{x2} = \mathbf{0.51205}$, $VI_{x3} = \mathbf{0.24353}$ ($\sum VI_j = \mathbf{1.0096} > R^2_{\text{OOS},0}$!).
- **Rubric (100 pts)**: Exact $R^2_{\text{OOS},0}$ vs $R^2_{\text{OOS},\bar r}$ identity & finance intuition (25) | Exact $VI_1$ vs $\Delta R^2_{\text{refit},1}$ derivation & negative $R^2_{(x_1\leftarrow 0)}$ proof (35) | Exact CSV numerical computation (30) | Clear summary table & interpretation (10).

---

#### Q06 · Fake U-Shape Outlier Trap, Structural Polynomial VIF & Kitchen-Sink Rules P1–P5
- **Metadata**: `Chapter 3` (`Chap3` P29, P31–44) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `firm_roa_panel.csv` (600 firm-years: 200 firms × 3 years)
- **Exam Prompt**:
  Using the attached `firm_roa_panel.csv` (`stkcd, year, ROA, firm_age, firm_age2, log_asset, lev, TobinQ, rd_int, z_noise`), investigate whether `firm_age` has a genuine U-shaped relationship with `ROA` while strictly obeying Chapter 3's OLS diagnostics:
  1. **Baseline Quadratic OLS & Fake U-Shape Diagnosis (Trap 1)**: Regress `ROA` on `firm_age, firm_age2, log_asset, lev, TobinQ, rd_int` with **firm-clustered SEs (`stkcd`)** + White/RESET diagnostics. Compute the exact axis of symmetry $X_{\text{sym}} = -\hat{b}/(2\hat{a})$ and the exact percentage of observations lying strictly to the left of $X_{\text{sym}}$. Then re-estimate after removing/winsorizing the extreme high-age tail (`firm_age > 60` or 2% winsorization) to prove whether the U-shape is genuine or an **outlier-driven artifact** (Ch3 P38).
  2. **Structural Polynomial VIF vs Mean-Centering Invariance (Trap 2)**: Compute `VIF` on the raw quadratic model (`firm_age` and `firm_age2` both `> 13`, echoing Ch3 P43!). Then construct mean-centered `c_age = firm_age - mean(firm_age)` and `c_age2 = c_age^2`, re-estimate, and prove BOTH mathematically and numerically that centering collapses VIF below `3.5` while leaving the quadratic curvature $\hat{a}$, fitted curve $\hat{y}$, $R^2$, and implied turning point **identically unchanged** — explaining why dropping the linear term `firm_age` is strictly forbidden (Ch3 P37).
  3. **Kitchen-Sink Discipline (Ch3 P31–34 Rules P1–P5)**: Evaluate `rd_int` (true confounder correlated with both `firm_age` and `ROA`) vs `z_noise` (irrelevant noisy proxy correlated `r ≈ 0.85` with `lev`) by adding/dropping them, demonstrating exact OVB vs VIF inflation and applying Rules P1–P5.
  4. **Journal Three-Line Table (Ch3 P29)**: Present a publication-grade 4-column three-line table (`(1) Raw Quadratic`, `(2) Centered Quadratic`, `(3) Tail-Cleaned Quadratic`, `(4) Tail-Cleaned Linear`) with clustered SEs in parentheses, superscript significance stars, `Observations`, `R-squared`, and full table `Notes`.
- **Exact Python-Verified Ground Truth**:
  - Raw quadratic (`N=600`, firm-clustered): $\hat{a}_{\text{raw}} = \mathbf{+0.000106}$ ($p < 0.0001$), turning point $X_{\text{sym}} = \mathbf{44.92}$, with **`97.0%`** of observations strictly to the left (`firm_age < 44.92`)!
  - Raw VIF: `VIF(firm_age) = 13.97`, `VIF(firm_age2) = 13.42` → Centered VIF: `VIF(c_age) = 3.08`, `VIF(c_age2) = 2.46`, with **identical** $\hat{a}_{\text{centered}} = \mathbf{+0.000106}$!
  - Dropping the 6 outlier firms (`firm_age <= 60`, `N=582`): quadratic term collapses to insignificance ($p = \mathbf{0.6435}$), revealing true monotonic negative linear slope $\hat{b}_{\text{clean}} \approx \mathbf{-0.0033}$ to **`-0.0040`**!
  - Kitchen-Sink: MUST retain `rd_int` (Rule P1: OVB control), MUST exclude `z_noise` (inflates `VIF(lev)` without economic justification).
- **Rubric (100 pts)**: Turning-point & 97%-tail fake-U proof (30) | Centered-VIF invariance proof & linear-term rule (30) | Kitchen-Sink P1–P5 (`rd_int` vs `z_noise`) (20) | Ch3 P29 compliant three-line table (20).

---

### Chapter 4 — Instrumental Variable Regression

#### Q07 · Multivariate Measurement Error, The Forbidden Regression & DWH/Sargan Pitfalls
- **Metadata**: `Chapter 4` (`Chap4` P11–13, P27–33) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  Prove three subtle econometric theorems on endogeneity and IV specification tests emphasized in Chapter 4:
  1. **Multivariate Measurement Error Contamination (Ch4 P13)**: In zero-mean $y = \beta_1 x_1^* + \beta_2 x_2 + u$, $x_1 = x_1^* + e$ ($e \perp (x_1^*, x_2, u)$, $\text{Var}(e)=\sigma_e^2$) while $x_2$ is measured without error and $\rho = \operatorname{Corr}(x_1^*, x_2) \ne 0$. Derive the exact probability limits $\operatorname{plim}\hat{\beta}_{1,\text{OLS}}$ and $\operatorname{plim}\hat{\beta}_{2,\text{OLS}}$, proving: (a) attenuation on $\hat\beta_1$ is **strictly worsened** by $\rho^2$ relative to the bivariate formula $\frac{\sigma_{x_1^*}^2}{\sigma_{x_1^*}^2+\sigma_e^2}$; and (b) even though $x_2$ is perfectly measured, $\hat\beta_{2,\text{OLS}}$ is **inconsistent**, with bias direction indeterminate (depending on the signs of $\beta_1$ and $\operatorname{Cov}(x_1^*, x_2)$).
  2. **The Forbidden Regression vs Wooldridge 2SLS (Ch4 P27)**: Suppose endogenous $D_i \in \{0,1\}$ is binary. Prove formally why estimating Stage 1 Probit $\hat{p}_i = \Phi(Z_i'\hat\gamma)$ and plugging $\hat{p}_i$ directly into Stage 2 OLS of $y_i$ on $(\hat{p}_i, W_i)$ is **inconsistent** unless the nonlinear conditional expectation $E[D_i|Z_i, W_i] = \Phi(Z_i'\gamma)$ is exactly true (because $E[\hat{p}_i(D_i - \hat{p}_i)] \ne 0$ and $E[W_i(D_i - \hat{p}_i)] \ne 0$ in general!). Contrast this with **using $\hat{p}_i$ as an excluded instrument for $D_i$ in linear 2SLS**, proving why that procedure remains consistent even if the Probit link is misspecified!
  3. **Invalid-IV Breakdown of DWH & Sargan Tests (Ch4 P29, P31)**: (a) Construct an explicit algebraic counterexample where OLS has massive true OVB ($\operatorname{Cov}(x,u) \ne 0$) yet an invalid instrument $Z$ causes the DWH endogeneity test to **fail to reject** $H_0$ (false negative!); (b) Prove why Sargan's overidentification test $nR^2 \sim \chi^2(m-r)$ fails to reject when *both* instruments $Z_1, Z_2$ share the same exclusion violation (same asymptotic ratio $\operatorname{Cov}(Z_1,u)/\operatorname{Cov}(Z_1,x) = \operatorname{Cov}(Z_2,u)/\operatorname{Cov}(Z_2,x)$), and state the untestable identifying premise behind every overidentification test.
- **Verified Ground Truth & Trap Assertions**:
  - $\operatorname{plim}\hat\beta_1 = \beta_1 \frac{(1-\rho^2)\sigma_{x_1^*}^2}{(1-\rho^2)\sigma_{x_1^*}^2 + \sigma_e^2}$ (since $1-\rho^2 < 1$, signal-to-noise ratio drops strictly!); $\operatorname{plim}\hat\beta_2 = \beta_2 + \beta_1 \frac{\operatorname{Cov}(x_1^*, x_2)}{\text{Var}(x_2)} \frac{\sigma_e^2}{(1-\rho^2)\sigma_{x_1^*}^2 + \sigma_e^2}$.
  - Plugging $\hat{p}_i$ into Stage 2 OLS leaves composite residual $u_i + \beta(D_i - \hat{p}_i)$, which is correlated with $(\hat{p}_i, W_i)$ when $E[D|Z,W] \ne \Phi(Z'\gamma)$; using $\hat{p}_i$ as an IV in 2SLS only requires $E[\hat{p}_i u_i]=0$ (guaranteed by $Z \perp u$) and $\operatorname{Cov}(\hat{p}_i, D_i) \ne 0$!
  - DWH tests $\operatorname{plim}(\hat\beta_{\text{IV}} - \hat\beta_{\text{OLS}}) = 0$, which vanishes whenever $\frac{\operatorname{Cov}(Z,u)}{\operatorname{Cov}(Z,x)} = \frac{\operatorname{Cov}(x,u)}{\text{Var}(x)}$ even if both biases equal `+1.0`! Sargan tests equality of implied local IV slopes across instruments — blind if all instruments share proportional bias (requires $\ge r$ valid instruments as an untestable maintained hypothesis).
- **Rubric (100 pts)**: Multivariate measurement error derivation (35) | Forbidden Regression vs 2SLS consistency proof (35) | Explicit DWH & Sargan counterexamples (30).

---

#### Q08 · Over-Identified 2SLS Invalid-IV Detection & Exact BHJ (2021) Bartik `ssaggregate` Equivalence
- **Metadata**: `Chapter 4` (`Chap4` P24–37: 2SLS, DWH, Sargan/Hansen J, Bartik 1991, Autor-Dorn-Hanson 2013, BHJ 2021 *ReStud* `ssaggregate`) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `iv_firms.csv` (1,000 firms, 50 clusters), `bartik_regions.csv` (120 regions), `bartik_shares.csv` (120×20), `bartik_shocks.csv` (20 industries)
- **Exam Prompt**:
  **Part A (Over-Identified 2SLS & Instrument Conflict — `iv_firms.csv`)**:
  1. Using `iv_firms.csv` (`y, x, z1, z2, w`, clustered by `cluster_id`), estimate: (a) OLS of `y` on `x, w`; (b) just-identified 2SLS using `z1`; (c) just-identified 2SLS using `z2`; and (d) over-identified 2SLS using `(z1, z2)` with cluster-robust SEs. Report First-Stage F, Olea-Pflueger Effective F, Anderson-Rubin 95% CI, DWH endogeneity test, and Sargan / cluster-robust Hansen $J$ overidentification test.
  2. Diagnose the massive conflict between `2SLS(z1)` and `2SLS(z2)` flagged by Hansen $J$/Sargan ($p < 0.001$), explaining clearly why overidentification $J$ proves *at least one* instrument is invalid yet **cannot by itself tell which of `z1` or `z2` is invalid** without institutional/economic exclusion reasoning!
  **Part B (Bartik Shift-Share IV & Exact BHJ `ssaggregate` Equivalence — `bartik_*.csv`)**:
  3. Using `bartik_regions.csv` ($L=120$, weights `weight_e`), `bartik_shares.csv` ($s_{\ell n}, \sum_n s_{\ell n} = 1$), and `bartik_shocks.csv` ($K=20$ national shocks $g_n$), estimate region-level weighted 2SLS of `y` on `x` (controlling for `w`, weighted by `weight_e`) instrumented by `z_bartik` $= \sum_n s_{\ell n} g_n$.
  4. Implement Borusyak, Hull & Jaravel's (2021 *ReStud*, Ch4 P37) `ssaggregate` shock-level aggregation: residualize $(y_\ell, x_\ell)$ on `(1, w)` with weights $e_\ell$, compute shock-level averages $\bar{v}_n = \frac{\sum_\ell e_\ell s_{\ell n} v_\ell^\perp}{\sum_\ell e_\ell s_{\ell n}}$ with shock weights $s_n = \sum_\ell e_\ell s_{\ell n}$, and estimate the 20-industry shock-level weighted IV regression of $\bar{y}_n$ on $\bar{x}_n$ instrumented by $g_n$. Verify numerically that **`|\hat\beta_{\text{region}} - \hat\beta_{\text{shock}}| < 10^{-10}`**, and explain why conventional region-level HC1 SEs ($L=120$) understate true uncertainty when identification comes from only $K=20$ industry shocks!
- **Exact Python-Verified Ground Truth**:
  - **Part A**: $\hat\beta_{\text{OLS}} = \mathbf{2.1517}$; $\hat\beta_{\text{2SLS}(z_1)} = \mathbf{1.4695}$ (First-Stage $F_{z_1} = \mathbf{432.85}$, close to true `1.50`!); $\hat\beta_{\text{2SLS}(z_2)} = \mathbf{2.3541}$ (contaminated!); $\hat\beta_{\text{2SLS}(z_1,z_2)} = \mathbf{1.8682}$; **Sargan $\chi^2(1) = \mathbf{200.57}$** ($p < 10^{-40}$, cluster-robust Hansen $J$ also strongly rejects!).
  - **Part B**: Region-level weighted 2SLS $\hat\beta_{\text{region}} = \mathbf{1.757601}$, BHJ shock-level IV $\hat\beta_{\text{shock}} = \mathbf{1.757601}$, exact numerical difference **`4.62 × 10⁻¹² < 10⁻¹⁰`**! Effective sample size is governed by $K=20$ industry shocks (exposure-robust BHJ SEs >> naive region HC1 SEs).
- **Rubric (100 pts)**: Part A 4-model 2SLS + F/DWH/Hansen-J execution (35) | Overid non-uniqueness logic (15) | Part B exact `ssaggregate` `<1e-10` numerical proof (35) | BHJ shock-level SE & exposure-share intuition (15).

---

### Chapter 5 — Panel Data and OLS

#### Q09 · $T=2$ FE≡FD Identity, $T>2$ Efficiency Reversal, Wooldridge Table 14.2 Collinearity & Zhou (2001) Attenuation
- **Metadata**: `Chapter 5` (`Chap5` S25–27, S35, S37) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  Prove four core panel-econometrics results explicitly featured in Chapter 5:
  1. **Exact $T = 2$ Identity (Ch5 S25)**: In a balanced two-period panel $y_{it} = \alpha_i + \beta x_{it} + u_{it}$ ($t \in \{1, 2\}$), prove algebraically that the Within Fixed-Effects estimator $\hat{\beta}_{\text{FE}}$ and the First-Difference estimator $\hat{\beta}_{\text{FD}}$ are **identically equal** ($\hat{\beta}_{\text{FE}} \equiv \hat{\beta}_{\text{FD}}$) using $\ddot{x}_{i1} = -\frac{1}{2}\Delta x_{i2}$ and $\ddot{x}_{i2} = +\frac{1}{2}\Delta x_{i2}$.
  2. **$T > 2$ Efficiency Reversal**: For $T > 2$, prove that: (i) when $u_{it} \stackrel{\text{i.i.d.}}{\sim} (0, \sigma^2)$, $\operatorname{Corr}(\Delta u_{it}, \Delta u_{i,t-1}) = -0.50$ and $\hat\beta_{\text{FE}}$ is BLUE (strictly more efficient than $\hat\beta_{\text{FD}}$); whereas (ii) when $u_{it} = u_{i,t-1} + \eta_{it}$ ($\eta_{it}$ i.i.d. random walk), $\Delta u_{it} = \eta_{it}$ is i.i.d. so $\hat\beta_{\text{FD}}$ is BLUE and strictly more efficient than $\hat\beta_{\text{FE}}$.
  3. **Wooldridge Table 14.2 TWFE Collinearity (Ch5 S35)**: In a Two-Way FE (Entity + Year FE) wage model $\ln(\text{wage}_{it}) = \alpha_i + \gamma_t + \beta_1 \text{educ}_i + \beta_2 \text{black}_i + \beta_3 \text{exper}_{it} + \beta_4 \text{exper}_{it}^2 + u_{it}$ for continuously employed workers ($\text{exper}_{it} = \text{exper}_{i,t-1} + 1$), prove algebraically why `educ`, `black`, **AND linear `exper`** are ALL dropped under TWFE, **yet quadratic `exper^2` remains cleanly identified**!
  4. **Zhou (2001 *JFE*) Firm-FE Attenuation Critique (Ch5 S37)**: Given classical measurement error $x_{it} = x_{it}^* + e_{it}$ ($\text{Var}(e_{it}) = \sigma_e^2$) and high firm-level persistence in $x_{it}^*$ (such as managerial ownership, where $\text{Var}_{\text{within}}(x^*) \ll \text{Var}_{\text{total}}(x^*)$), prove mathematically that Fixed Effects **amplifies attenuation bias** strictly beyond Pooled OLS:
     $$\left|\text{plim }\hat\beta_{\text{FE}} - \beta\right| = |\beta|\frac{\sigma_e^2}{\text{Var}_{\text{within}}(x^*) + \sigma_e^2} > |\beta|\frac{\sigma_e^2}{\text{Var}_{\text{total}}(x^*) + \sigma_e^2} = \left|\text{plim }\hat\beta_{\text{OLS}} - \beta\right|$$
- **Verified Ground Truth & Trap Assertions**:
  - $T=2$: $\sum_{i,t}\ddot{x}_{it}\ddot{y}_{it} = \sum_i [(-\frac{1}{2}\Delta x_i)(-\frac{1}{2}\Delta y_i) + (+\frac{1}{2}\Delta x_i)(+\frac{1}{2}\Delta y_i)] = \frac{1}{2}\sum_i \Delta x_i \Delta y_i$, and $\sum_{i,t}\ddot{x}_{it}^2 = \frac{1}{2}\sum_i (\Delta x_i)^2$ → ratio $\equiv \hat\beta_{\text{FD}}$.
  - $\operatorname{Cov}(u_t - u_{t-1}, u_{t-1} - u_{t-2}) = -\sigma^2$, $\text{Var}(\Delta u_t) = 2\sigma^2 \implies \rho = -0.50$.
  - $\text{exper}_{it} = (\text{exper}_{i,0} - t_0) + t = c_i + t$, an exact linear combination of Entity FE + Year FE → dropped! Meanwhile $\Delta(\text{exper}_{it}^2) = 2\,\text{exper}_{i,t-1} + 1$ varies across individuals of different cohorts/initial experience within the same year → NOT collinear with Entity + Year FE!
  - Since $\text{Var}_{\text{total}}(x^*) = \text{Var}_{\text{between}}(x^*) + \text{Var}_{\text{within}}(x^*) > \text{Var}_{\text{within}}(x^*)$, stripping between-firm signal leaves noise $\sigma_e^2$ dominating within-firm variance!
- **Rubric (100 pts)**: Exact $T=2$ FE≡FD proof (25) | $T>2$ reversal & $\rho=-0.5$ proof (25) | Exact `exper` vs `exper^2` TWFE proof (25) | Zhou (2001) within-attenuation proof (25).

---

#### Q10 · Full Panel Model Selection Decision Tree: OLS/RE/FE/FD, 3 $R^2$s, Hausman → BP-LM & 4-SE Comparison
- **Metadata**: `Chapter 5` (`Chap5` S10–36) | **Type**: **Empirical CSV** | **Difficulty**: Hard | **Attachments**: `panel_fe_corr.csv` (100 firms × 6 yrs), `panel_re_pure.csv` (100 firms × 6 yrs)
- **Exam Prompt**:
  You are given two balanced corporate panels (`N = 100, T = 6`): `panel_fe_corr.csv` (`firm_id, year, y, x, D`) and `panel_re_pure.csv` (`firm_id, year, y, x`). Execute the complete Chapter 5 estimation and model-selection pipeline:
  1. **Four-Estimator & Three-$R^2$ Decomposition on `panel_fe_corr.csv`**: Estimate **Pooled OLS**, **Random Effects GLS (`re`)**, **Two-Way Fixed Effects (`fe` entity+year)**, and **First Difference (`fd`)**. Report **Within $R^2$, Between $R^2$, and Overall $R^2$** (Ch5 S26), verifying the classic upward-bias ordering $\hat\beta_{\text{OLS}} > \hat\beta_{\text{RE}} > \hat\beta_{\text{FE}} \approx 2.0$ (matching Wooldridge Table 14.2 on Ch5 S35!).
  2. **General-to-Restricted Selection Tree (Ch5 S36) on BOTH Panels**:
     - Run **Hausman (1978) FE-vs-RE** (plus cluster-robust **Mundlak CRE** check) on `panel_fe_corr.csv` AND on `panel_re_pure.csv`.
     - Run **Breusch-Pagan (1980) LM test** ($H_0: \sigma_u^2 = 0$) on `panel_re_pure.csv`.
     - State the exact final model selected for each panel (Panel A → FE; Panel B → RE GLS, NOT Pooled OLS!) and explain why.
  3. **Four-Way Standard Error Comparison on `panel_fe_corr.csv` FE**: Compare SEs for `x` and `D` across **Classical Homoskedastic**, **White (1980) HC1**, **1-Way Firm Cluster**, and **Two-Way Cluster (`[firm_id, year]`)**, quantifying why White HC1 still understates SE under persistent firm serial correlation (Ch5 S28–30).
- **Exact Python-Verified Ground Truth**:
  - `panel_fe_corr.csv`: $\hat\beta_{x,\text{OLS}} = \mathbf{2.8189}$ (severely biased upward!), $\hat\beta_{x,\text{TWFE}} = \mathbf{2.1048}$, $\hat\beta_{D,\text{TWFE}} = \mathbf{1.6157}$; Hausman / Mundlak CRE strongly rejects RE ($p = \mathbf{3.32 \times 10^{-37}} < 0.001 \implies$ **select FE**!).
  - `panel_re_pure.csv`: Hausman / Mundlak CRE fails to reject RE ($p = \mathbf{0.3357} > 0.10$); **Breusch-Pagan LM = `820.90`** ($p < 10^{-100} \implies$ **reject Pooled OLS, select RE GLS**!).
  - SE ordering on Panel A FE: Firm-clustered & Two-Way clustered SEs exceed White HC1 due to AR(1) $\rho=0.6$ within-firm serial correlation & year shocks.
- **Rubric (100 pts)**: 4 estimators + 3 $R^2$s (35) | Exact Hausman/Mundlak + BP-LM selection tree on both panels (35) | 4-SE comparison & serial-correlation diagnosis (20) | Clean summary table (10).

---

### Chapter 6 — Fama-MacBeth Regression

#### Q11 · Petersen (2009 *RFS* §1.3 Eq. 8–12) Exact Fama-MacBeth Variance Bias Under Firm Effects vs Time Effects
- **Metadata**: `Chapter 6` (`Chap6` P21–26: Petersen 2009 *RFS* Eq. 8, 9, 10, 12) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  Consider a balanced panel ($N$ firms, $T$ periods) with zero-mean scalar regressor $X_{it}$ and Fama-MacBeth (1973) estimator $\hat\beta_{\text{FM}} = \frac{1}{T}\sum_{t=1}^T \hat\beta_t$, where $\hat\beta_t = \frac{\sum_{i=1}^N X_{it}Y_{it}}{\sum_{i=1}^N X_{it}^2}$ and standard FM variance estimator $S^2(\hat\beta_{\text{FM}}) = \frac{1}{T(T-1)}\sum_{t=1}^T (\hat\beta_t - \hat\beta_{\text{FM}})^2$:
  1. **Unbiasedness Under Pure Time Effects**: Assume $\varepsilon_{it} = \gamma_t + \eta_{it}$ where $\gamma_t$ is an arbitrary cross-sectionally common shock i.i.d. across $t$ and $\eta_{it}$ is i.i.d. across $(i,t)$. Prove mathematically that $\operatorname{Cov}(\hat\beta_t, \hat\beta_s) = 0$ for all $t \ne s$, and hence $E[S^2(\hat\beta_{\text{FM}})] = \operatorname{Var}(\hat\beta_{\text{FM}})$ — confirming that FM standard errors are **unbiased** under arbitrary cross-sectional dependence!
  2. **Exact Firm-Effect Failure Derivation (Petersen 2009 Eq. 10 & Eq. 12, Ch6 P25)**: Now assume a pure persistent **firm effect**: $X_{it} = \mu_i + \xi_{it}$ ($\operatorname{Corr}(X_{it}, X_{is}) = \rho_X$) and $\varepsilon_{it} = u_i + \eta_{it}$ ($\operatorname{Corr}(\varepsilon_{it}, \varepsilon_{is}) = \rho_\varepsilon$) for all $t \ne s$. Derive step by step:
     $$\operatorname{AVar}(\hat\beta_{\text{FM}}) = \frac{\operatorname{AVar}(\hat\beta_t)}{T} + \frac{T(T-1)}{T^2}\operatorname{ACov}(\hat\beta_t, \hat\beta_s) = \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}\bigl(1 + (T-1)\rho_X\rho_\varepsilon\bigr)$$
     and prove that $E[S^2(\hat\beta_{\text{FM}})] \approx \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}(1 - \rho_X\rho_\varepsilon)$, which is downward-biased identically (in fact slightly worse in finite $T$!) to naive Pooled OLS!
  3. **Exact Numerical $t$-Inflation & Remedy Comparison**: Evaluate at $T = 20, \rho_X = 0.80, \rho_\varepsilon = 0.50$: compute the exact asymptotic variance inflation factor $1 + (T-1)\rho_X\rho_\varepsilon$, the asymptotic SE ratio $\sqrt{1+(T-1)\rho_X\rho_\varepsilon}$, AND the exact finite-sample $t$-statistic inflation factor $\sqrt{\frac{1 + (T-1)\rho_X\rho_\varepsilon}{1 - \rho_X\rho_\varepsilon}}$. Explain why Newey-West HAC applied to $\hat\beta_t$ with fixed short lag $L$ only partially corrects a permanent firm effect (whereas Petersen Two-Way Clustered Pooled OLS handles both firm and time effects simultaneously!).
- **Verified Ground Truth & Trap Assertions**:
  - Pure time effect: independent cross-sections across $t \implies \operatorname{Cov}(\hat\beta_t,\hat\beta_s)=0 \implies E[\frac{1}{T(T-1)}\sum(\hat\beta_t - \bar\beta)^2] = \operatorname{Var}(\hat\beta_t)/T = \operatorname{Var}(\hat\beta_{\text{FM}})$.
  - Pure firm effect: $\operatorname{ACov}(\hat\beta_t, \hat\beta_s) = \frac{\sigma_\varepsilon^2}{N\sigma_X^2}\rho_X\rho_\varepsilon \implies \operatorname{AVar}(\hat\beta_{\text{FM}}) = \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}[1 + (T-1)\rho_X\rho_\varepsilon]$, while $E[S^2(\hat\beta_{\text{FM}})] = \frac{\operatorname{Var}(\hat\beta_t) - \operatorname{Cov}(\hat\beta_t, \hat\beta_s)}{T} = \frac{\sigma_\varepsilon^2}{NT\sigma_X^2}(1 - \rho_X\rho_\varepsilon)$!
  - At $T=20, \rho_X=0.80, \rho_\varepsilon=0.50$: $\rho_X\rho_\varepsilon = 0.40$; variance factor $= 1 + 19(0.40) = \mathbf{8.6000}$; asymptotic SE inflation $= \sqrt{8.60} = \mathbf{2.9326\times}$; exact finite-sample $t$-inflation $= \sqrt{8.60 / 0.60} = \mathbf{3.7859\times}$!
- **Rubric (100 pts)**: Time-effect unbiasedness proof (25) | Exact Petersen Eq. 10 & 12 + $E[S^2]$ derivation (40) | Exact `8.60`, `2.9326×`, `3.7859×` calculations + NW vs Two-Way Cluster synthesis (35).

---

#### Q12 · 1D/2D Sequential vs Independent 5×5 Portfolio Sorts, FF3/GRS & Fama-MacBeth + Shanken vs Two-Way Cluster
- **Metadata**: `Chapter 6` (`Chap6` P15–32: Fama-French 1992/1993; Lee & So 2017 *JFE* Table 4; Petersen 2009) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `ap_monthly_panel.csv` (100 stocks × 60 months = 6,000 rows)
- **Exam Prompt**:
  Using `ap_monthly_panel.csv` (`asset_id, month, ret_ex, me, log_me, bm, abn_cov, disp, abn_cov_x_disp, mkt_rf, smb, hml`), execute a complete empirical asset-pricing test modeled on Chapter 6 & Lee & So (2017):
  1. **1D Decile Portfolio Sorts**: Sort stocks into 10 portfolios on `abn_cov` under BOTH **Equal-Weighted (EW)** and **Value-Weighted (VW, weighted by `me`)** schemes; report the High-Minus-Low (`P10 - P1`) monthly excess return, **FF3 Alpha** with Newey-West HAC $t$-stat, and the exact **GRS $F$-test** across the 10 decile portfolios.
  2. **2D 5×5 Sequential (顺序分组) vs Independent (交叉分组) Double Sorts**: First compute $\operatorname{Corr}(\text{log\_me}, \text{abn\_cov})$. Then execute BOTH a **5×5 Sequential sort** (`me` first, then `abn_cov` within each size quintile) and a **5×5 Independent sort** (`me` and `abn_cov` independently). Quantify the exact corner-cell sparsity imbalance (`S1-HighCov` and `S5-LowCov` average stock counts) in Independent sorting vs Sequential sorting, and report the size-neutral conditional `H-L` spread on `abn_cov`.
  3. **Characteristic & Two-Pass Fama-MacBeth vs Petersen Two-Way Cluster**: Estimate characteristic FM (`ret_ex ~ abn_cov + disp + abn_cov_x_disp + log_me + bm`) AND two-pass factor-beta FM (`mkt_rf, smb, hml`), reporting **Standard FM SE**, **Newey-West HAC SE**, **Shanken (1992) EIV SE**, AND **Petersen Two-Way Clustered Pooled OLS SE (`[asset_id, month]`)**. Quantify the SE inflation ratio (`SE_2way / SE_FM`) driven by persistent firm effects and interpret the negative `abn_cov_x_disp` interaction economically (echoing Lee & So 2017 Ch6 P31!).
- **Exact Python-Verified Ground Truth**:
  - $\operatorname{Corr}(\text{log\_me}, \text{abn\_cov}) = \mathbf{0.6188}$ (strong positive correlation creating sparse corner cells in Independent 5×5 vs balanced 4-stock cells in Sequential 5×5!).
  - Characteristic FM: $\hat\gamma_{\text{abn\_cov}} = \mathbf{+0.01010}$ (FM SE = `0.00044`, **Two-Way Cluster SE = `0.00112`**, **`SE_2way / SE_FM = 2.55×`** — confirming Petersen 2009 firm-effect FM bias live!), $\hat\gamma_{\text{abn\_cov}\times\text{disp}} = \mathbf{-0.00559}$ (strongest abnormal coverage premium when analyst forecast dispersion is LOW!).
  - 1D decile `P10 - P1` spread & FF3 Alpha positive and statistically significant ($p < 0.01$).
- **Rubric (100 pts)**: 1D EW/VW sorts + FF3 alpha + GRS (25) | 2D Sequential vs Independent corner-cell quantification (30) | FM/NW/Shanken vs Petersen 2-way cluster (`2.55×`) + `abn_cov×disp` mechanism (35) | Reporting clarity (10).

---

### Chapter 7 — Event Study

#### Q13 · Common-Date Event Clustering ($2.44\times$ Inflation), Kaplanski-Levy Eq. 1 & Daily AR Path Diagnostics
- **Metadata**: `Chapter 7` (`Chap7` P4–6, P12–16, P20–39: 邹文理等 2020; Kaplanski & Levy 2010 *JFE*; Nguyen & Nielsen 2010 *JFE*) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  Address three core econometric challenges of financial event studies taught in Chapter 7:
  1. **Common-Date Cross-Sectional Correlation Proof (Ch7 P14–16)**: Suppose a market-wide shock affects $N = 100$ stocks on the **exact same calendar date** $\tau = 0$. Assume $\operatorname{Var}(AR_{i,0}) = \sigma^2$ for all $i$ and pairwise cross-sectional correlation $\operatorname{Corr}(AR_{i,0}, AR_{j,0}) = \bar{r} = 0.05$ for all $i \ne j$. Prove analytically:
     $$\operatorname{Var}(\overline{AR}_0) = \frac{\sigma^2}{N}\bigl[1 + (N - 1)\bar{r}\bigr]$$
     Compute the exact variance inflation factor and the exact $|t|$-statistic inflation factor, demonstrating numerically how a true null ($|t_{\text{true}}| = 1.00$) turns into a spurious 5% rejection ($|t_{\text{naive}}| > 2.40$)!
  2. **Three Syllabus Remedies Contrasted**: Compare the econometric identification and inference mechanics of:
     - (a) **Kolari & Pynnonen (2010) Adj-BMP / Calendar-Time Portfolio**;
     - (b) **Kaplanski & Levy (2010 *JFE*, Ch7 P30)** time-series market regression $R_t = \gamma_0 + \sum_{i=1}^5 \gamma_{1i}R_{t-i} + \sum_{i=1}^4 \gamma_{2i}D_{it} + \gamma_3 H_t + \gamma_4 T_t + \sum_{i=1}^3 \gamma_{5i}E_{it} + \varepsilon_t$ — explicitly identifying the exact economic role of every regressor ($R_{t-i}, D_{it}, H_t, T_t$, and $E_1, E_2, E_3$ reversal dummies!);
     - (c) **Control-Group Event Study (Nguyen & Nielsen, 2010 *JFE*, Ch7 P39)**: contrasting sudden deaths of independent directors vs inside/gray directors to separate causal governance value from general disruption.
  3. **Daily AAR Path & Event-Date Selection Diagnostics (Ch7 P5, P12)**: Given a daily AAR sequence showing `AAR(-3) = +0.85% (p = 0.01)`, `AAR(0) = +1.40% (p < 0.001)`, `AAR(+2) = +0.55% (p = 0.03)`, and `AAR(+5) = -1.60% (p = 0.004)`, diagnose each of the three non-zero post/pre anomalies (`day -3`, `day +2`, `day +5`) per Ch7 P12, and explain why choosing `预案公布日` vs `决议公告日` vs `有效截止日` (Ch7 P5) can completely distort event-day CAR!
- **Verified Ground Truth & Trap Assertions**:
  - $\operatorname{Var}(\overline{AR}_0) = \frac{1}{N^2}[N\sigma^2 + N(N-1)\bar{r}\sigma^2] = \frac{\sigma^2}{N}[1 + (N-1)\bar{r}]$.
  - At $N=100, \bar{r}=0.05$: Variance inflation $= 1 + 99(0.05) = \mathbf{5.9500}$; $|t|$-inflation $= \sqrt{5.95} = \mathbf{2.4393\times}$ → $|t_{\text{true}}|=1.00$ becomes $|t_{\text{naive}}| = \mathbf{2.4393}$ ($p = 0.0147$, spurious 5% rejection!).
  - Kaplanski-Levy controls: $R_{t-1..t-5}$ (5-day serial correlation/microstructure), $D_{1..4}$ (day-of-week/Monday effect), $H_t$ (post-holiday/long-weekend effect), $T_t$ (tax-loss selling / first 5 days of tax year), $E_1$ (event-day sentiment shock), $E_2, E_3$ (subsequent-day sentiment reversal test: $\gamma_{52}/\gamma_{53}$ opposite sign to $\gamma_{51}$!).
  - Daily AAR path: `day -3` = information leakage or mis-specified late event date (e.g., using `决议公告日` instead of `预案公布日`); `day +2` same sign = lagged reaction / investor underreaction; `day +5` opposite sign (`-1.60%`) = sentiment overreaction & price reversal (non-fundamental noise!).
- **Rubric (100 pts)**: Exact variance & `2.4393×` proof (35) | Exact contrast of KP/Calendar-time, Kaplanski-Levy Eq. 1 variables, and Nguyen-Nielsen control group (40) | Daily AAR leak/lag/reversal + event-date diagnosis (25).

---

#### Q14 · Multi-Model Event Study (Constant-Mean / Market / FF3), Event-Induced Variance Trap & Cross-Sectional CAR
- **Metadata**: `Chapter 7` (`Chap7` P8–14, P34–36, P44–48: Liu et al. 2017; Jegadeesh & Wu 2013) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `event_daily_returns.csv` (40 firms × 161 days = 6,440 rows), `event_firms_meta.csv` (40 firms)
- **Exam Prompt**:
  Using `event_daily_returns.csv` (`firm_id, date, rel_day, event_date, ret, mkt_ret, smb, hml`) and `event_firms_meta.csv` (`firm_id, event_date, ToneScore, PolConn, Size, BM`), conduct a multi-model event study over the 2 clustered calendar event dates:
  1. **Strict Window Hygiene & Four Normal-Return Models**: Enforce non-overlapping estimation window `[-150, -20]` and estimate `CAAR[-1, +1]`, `CAAR[-5, +5]`, and `BHAR[-5, +5]` across **Constant-Mean Return (`constantMean`, Ch7 Model #1!)**, **Market-Adjusted**, **Market Model**, and **FF3**, comparing CAR vs BHAR compounding differences.
  2. **Event-Induced Variance Doubling & Cross-Correlation Test Battery**: On the Market Model `CAR[-1, +1]`, compare **Patell (1976) $Z$**, **Boehmer-Musumeci-Poulsen (BMP 1991) $t$**, **Kolari-Pynnonen (2010) Adj-BMP**, **Corrado (1989) Rank $Z$**, and **Cowan (1992) Generalized Sign $Z$**. Explain numerically why **Patell $Z$ severely overstates significance** (`> 5.0` vs BMP `~2.6`) under $2\times$ event-induced variance doubling, and why **KP Adj-BMP** further adjusts for common-date cross-sectional correlation! Also check daily `AAR(-2)` for pre-event leakage.
  3. **Cross-Sectional CAR Heterogeneity (Liu et al. 2017 & Jegadeesh-Wu 2013)**: Extract per-firm Market-Model `CAR[-1, +1]`, merge with `event_firms_meta.csv`, compute the `ToneScore` tercile spread (`T3 - T1`) $t$-test, and run HC1-robust cross-sectional OLS `CAR[-1, +1] ~ ToneScore + PolConn + Size + BM`!
- **Exact Python-Verified Ground Truth**:
  - Market Model `CAAR[-1, +1]` = **`+0.01616`** (`+1.62%`); Constant-Mean `CAAR[-1, +1]` = **`+0.01204`** (`+1.20%`).
  - Event-induced variance trap: **Patell $Z = \mathbf{5.290}$** vs **BMP $t = \mathbf{2.576}$** (Patell inflated **`2.05×`** because it uses pre-event estimation SD instead of cross-sectional event-window SCAR SD!). KP Adj-BMP further deflates BMP for common-date correlation.
  - Cross-sectional OLS (HC1): $\hat\beta_{\text{ToneScore}} = \mathbf{+0.0240}$ ($p < 0.0001$, highly significant positive tone effect!); `ToneScore` tercile spread `T3 - T1` positive & strongly significant.
- **Rubric (100 pts)**: All 4 normal-return models incl. `constantMean` + CAR/BHAR (30) | Exact Patell vs BMP (`5.29` vs `2.58`) vs KP/Corrado/Cowan diagnosis (35) | Firm-level CAR merge, tercile $t$-test & HC1 OLS (`b_tone ≈ 0.024`) (25) | Clean tables & leak check (10).

---

### Chapter 9 — Limited Dependent Variable Models

#### Q15 · Binary Choice (LPM / Logit / Probit): Exact LR Test, Scale/Tail Divergence & 5% Fraud Classification Trap
- **Metadata**: `Chapter 9` (`Chap 9：Limited Dependent Variable-(1).pdf` pp. 13–29) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  A corporate governance study models whether an A-share firm hires a top-tier auditor (`big8 = 1`) as a function of firm size (`lnta`) and leverage (`debt`) across $N = 5,000$ observations. Restricted (intercept-only) Logit yields $\ell_r = -3423.9655$; unrestricted Logit (`lnta`, `debt`) yields $\ell_{ur} = -3335.2520$, with $\hat{\beta}_{\text{lnta}} = 0.367$.
  1. **Three Structural LPM Failures**: Prove analytically why the Linear Probability Model ($y = X\beta + e$) suffers from (a) out-of-bounds fitted probabilities outside $[0,1]$, (b) exact heteroscedasticity $\text{Var}(e|X) = p(1-p)$, and (c) constant marginal effects — explaining why HC1/White SE fixes (b) for inference yet CANNOT fix (a) or (c).
  2. **McFadden Pseudo-$R^2$ & Exact LR Test**: Compute exact **McFadden Pseudo-$R^2$**, the overall **Likelihood Ratio statistic $LR$** ($\text{df} = 2$), and its $p$-value. Explain why a modest `0.0259` Pseudo-$R^2$ is fully compatible with overwhelming joint significance ($p < 10^{-38}$).
  3. **Logit vs Probit Scale & Tail Divergence Trap**: Refute the claim *"Logit and Probit give identical probabilities at raw index $X\beta = -2.5$"*: evaluate exact $\Lambda(-2.5)$ vs $\Phi(-2.5)$ (raw index, `12.22×` discrepancy!), compare after variance-matching scaling ($\sigma_{\text{logistic}} = \pi/\sqrt{3} \approx 1.8138$), and compute the Logit marginal effect $\partial p/\partial\text{lnta}$ at $X\beta = 0$ vs $X\beta = -2.5$ (proving diminishing marginal effect!).
  4. **Imbalanced Classification Trap (`estat classification`)**: In a financial fraud detection sample with 5% fraud (`y=1`, 95% `y=0`), a trivial model achieves **95.0% accuracy (PCP)** by predicting `0` for every firm. Compute exact **Sensitivity (TPR)**, **Specificity (TNR)**, and **ROC-AUC** of that trivial classifier, proving why raw PCP fails under class imbalance and recommending exact remedies (ROC-AUC, precision/recall, cutoff tuning).
- **Exact Python-Verified Ground Truth**:
  - McFadden $\text{Pseudo-}R^2 = 1 - \frac{-3335.2520}{-3423.9655} = \mathbf{0.025910}$ (`2.59%`).
  - $LR = 2(-3335.2520 - (-3423.9655)) = \mathbf{177.4270} \sim \chi^2(2)$, $p = \mathbf{2.97 \times 10^{-39}}$.
  - Raw $X\beta = -2.5$: $\Lambda(-2.5) = \mathbf{0.075858}$ vs $\Phi(-2.5) = \mathbf{0.006210}$ (**`12.22×`** discrepancy — raw Logit/Probit $\beta$ are on different latent scales!); variance-matched $z = -2.5/(\pi/\sqrt{3}) = -1.3783 \implies \Phi(-1.3783) = \mathbf{0.084052}$ (and Logistic retains strictly heavier extreme tails for $|z|>3$!).
  - Logit $\partial p/\partial\text{lnta}$: at $X\beta = 0$: $0.367 \times 0.25 = \mathbf{0.091750}$; at $X\beta = -2.5$: $0.367 \times 0.075858 \times 0.924142 = \mathbf{0.025728}$ (**−72.0%** diminishing effect!).
  - Trivial classifier: PCP = `95.0%`, **Sensitivity (TPR) = `0.0%`**, Specificity (TNR) = `100.0%`, ROC-AUC = `0.50`.
- **Rubric (100 pts)**: LPM 3 defects + HC1 limit (20) | Exact Pseudo-$R^2$ & LR test (25) | Exact Logit/Probit scale/tail (`12.22×`) & diminishing ME (35) | 5% fraud classification trap (20).

---

#### Q16 · Left-Censored Tobit MLE (`ll(0)`): Exact 3-Way Marginal Effects, McDonald-Moffitt Split & OLS Attenuation
- **Metadata**: `Chapter 9` (`Chap 9` pp. 30–41: Tobin 1958, `MROZ.DTA`, `mfx, predict(e(0,.))` vs `predict(ystar(0,.))`) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `dividend_tobit.csv` (800 firms, 43.0% zero dividends)
- **Exam Prompt**:
  **Part A (Exact 3-Way Marginal Effects & McDonald-Moffitt Analytical Benchmark)**:
  In a left-censored Tobit model `tobit div_ratio roa size leverage, ll(0)` ($y^* = X\beta + e,\ e \sim N(0,\sigma^2),\ y = \max(0, y^*)$), suppose MLE yields $\hat\beta_{\text{roa}} = 0.80$, $\hat\sigma = 2.0$, and we evaluate at $X\hat\beta = 1.0$:
  1. Write the exact Tobit log-likelihood separating censored ($y_i=0$) and uncensored ($y_i>0$) observations, and prove why both full-sample OLS and OLS restricted to positive payers ($y_i>0$) are attenuated toward zero relative to $\beta$.
  2. Compute to 4 decimals **ALL THREE Tobit marginal effects** at $X\hat\beta = 1.0$: (a) latent $\partial E[y^*|X]/\partial\text{roa}$, (b) unconditional observed $\partial E[y|X]/\partial\text{roa}$, and (c) conditional positive $\partial E[y|y>0, X]/\partial\text{roa}$ — explicitly refuting the Chap 9 p. 38 trap claiming $\partial E[y|y>0, X]/\partial x = \beta$!
  3. Perform the exact **McDonald-Moffitt (1980)** decomposition of the unconditional marginal effect into **intensive margin** ($P(y>0)\frac{\partial E[y|y>0]}{\partial x}$) and **extensive margin** ($E[y|y>0]\frac{\partial P(y>0)}{\partial x}$) with exact % shares, mapping each marginal effect to **corner-solution** vs **pure data-censoring** research questions.
  **Part B (Hands-On Estimation on `dividend_tobit.csv`)**:
  4. Estimate BOTH **Tobit MLE (`ll = 0`)** and **full-sample OLS** of `div_ratio` on `roa, size, leverage` using `dividend_tobit.csv` (`N = 800`), reporting exact % left-censored zeros, Tobit $(\hat\beta_{\text{roa}}, \hat\sigma)$ vs attenuated OLS $\hat\beta_{\text{roa}}$, and empirical 3-way marginal effects!
- **Exact Python-Verified Ground Truth**:
  - **Part A ($z = 0.50$)**: $\Phi(0.5) = \mathbf{0.691462}$, $\phi(0.5) = \mathbf{0.352065}$, IMR $\lambda(0.5) = \mathbf{0.509160}$; (a) Latent $= \mathbf{0.8000}$ (pure data censoring); (b) Unconditional $= \mathbf{0.553170}$; (c) Conditional positive $= 0.80 \times 0.486175 = \mathbf{0.388940}$ (strictly $< 0.80$!). McDonald-Moffitt: Intensive $= \mathbf{0.268937}$ (**48.62%**) + Extensive $= \mathbf{0.284233}$ (**51.38%**) $= \mathbf{0.553170}$!
  - **Part B (`dividend_tobit.csv`)**: `43.0%` left-censored (`344/800` zeros); **Tobit MLE** $\hat\beta_{\text{roa}} = \mathbf{0.8860}$, $\hat\sigma = \mathbf{2.1370}$; **Naive OLS** $\hat\beta_{\text{roa}} = \mathbf{0.4935}$ (**−44.3%** downward attenuation bias, right near $\Phi(\bar{z})\hat\beta_{\text{Tobit}}$!).
- **Rubric (100 pts)**: Likelihood & OLS bias proof (20) | Exact 3-way ME & trap refutation (30) | McDonald-Moffitt split & corner vs censoring mapping (20) | Exact `dividend_tobit.csv` Tobit vs OLS execution (30).

---

#### Q17 · Upper-Truncated Regression (`truncreg`) IMR Trap & Multinomial Logit (`mlogit`) Sign-Reversal Paradox
- **Metadata**: `Chapter 9` (`Chap 9` pp. 42–57: `truncreg salary roe, ul(1600)`; `mlogit, rrr, margins`) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `ceo_trunc_salary.csv` (600 obs, `salary < 1600`), `listing_venue_mlogit.csv` (900 obs, 3 venues)
- **Exam Prompt**:
  **Part A (Upper-Truncated CEO Compensation — Analytical + `ceo_trunc_salary.csv`)**:
  1. Distinguish upper truncation ($y < 1600$, excluded records completely missing) from Tobit upper censoring, write the exact truncated log-likelihood, and prove why you CANNOT simply include the Inverse Mills Ratio $\lambda(\alpha)$ as an OLS regressor (Chap 9 p. 44).
  2. For true `salary* = 800 + 40·roe + u` ($\sigma = 400$) evaluated at $X\beta = 1400$, compute exact $\alpha = (1600-1400)/400$, $\lambda(\alpha)$, attenuation factor $1 - \lambda(\alpha)(\alpha+\lambda(\alpha))$, and truncated slope $\partial E[y|y<1600, X]/\partial\text{roe}$. Then estimate BOTH **OLS** and **`truncreg(ul=1600)`** on `ceo_trunc_salary.csv` (`N = 600`), confirming massive OLS downward attenuation vs MLE recovery!
  **Part B (Multinomial Logit Sign-Reversal Paradox — Analytical + `listing_venue_mlogit.csv`)**:
  3. Firms choose among `0 = A_Share` (base), `1 = HK` ($\eta_{\text{HK}} = -0.5 + 0.6 x$), and `2 = NASDAQ` ($\eta_{\text{US}} = -1.2 + 1.5 x$). At $x = 1.5$, compute exact **Relative Risk Ratios (`rrr`)**, predicted probabilities $(P_A, P_{\text{HK}}, P_{\text{US}})$, and exact marginal effects $\partial P_j/\partial x$ — **proving mathematically why $\partial P_{\text{HK}}/\partial x < 0$ EVEN THOUGH $\beta_{\text{HK}} = +0.60 > 0$**!
  4. Estimate **`mlogit`** of `venue` on `overseas_rev` (base `0`) using `listing_venue_mlogit.csv` (`N = 900`), reporting estimated $\hat\beta$, RRR, and confirming the sign reversal empirically!
- **Exact Python-Verified Ground Truth**:
  - **Part A Analytical**: $\alpha = 0.50$, $\lambda(0.5) = \mathbf{0.509160}$, attenuation factor $= \mathbf{0.486175}$, truncated slope $= \mathbf{19.4470}$ (**−51.38%** downward attenuation!). **On `ceo_trunc_salary.csv`**: Naive OLS $\hat\beta_{\text{roe}} = \mathbf{16.643}$ vs **`truncreg(ul=1600)`** $\hat\beta_{\text{roe}} = \mathbf{31.572}$ ($\hat\sigma = \mathbf{398.27}$)!
  - **Part B Analytical ($x = 1.5$)**: $\text{RRR}_{\text{HK}} = \mathbf{1.822119}$, $\text{RRR}_{\text{US}} = \mathbf{4.481689}$; $P_A = \mathbf{0.186934}$, $P_{\text{HK}} = \mathbf{0.278873}$, $P_{\text{US}} = \mathbf{0.534193}$; $\bar\beta = \mathbf{0.968613}$; **$\partial P_{\text{HK}}/\partial x = \mathbf{-0.102796} < 0$** (NEGATIVE despite $\beta_{\text{HK}} = +0.60 > 0$!), $\partial P_{\text{US}}/\partial x = \mathbf{+0.283863}$, $\partial P_A/\partial x = \mathbf{-0.181067}$ (sum `0.0000`). **On `listing_venue_mlogit.csv`**: $\hat\beta_{\text{HK}} = \mathbf{0.7280}$, $\hat\beta_{\text{US}} = \mathbf{1.5340}$.
- **Rubric (100 pts)**: Truncation likelihood & IMR non-OLS proof (20) | Part A analytical + `ceo_trunc_salary.csv` estimation (30) | Part B exact RRR/probs/sign-reversal proof (30) | `listing_venue_mlogit.csv` estimation (20).

---

### Chapter 10 — Matching Models: PSM & Synthetic Control

#### Q18 · PSM Selection-Bias Decomposition, Exact ROC-AUC & the Over-Prediction Positivity Paradox
- **Metadata**: `Chapter 10` (`Chap 10：Matching Models.pdf` pp. 8–40: Rosenbaum & Rubin 1983, ROC/AUC, `psmatch2`) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  In an observational green-bond study ($N = 400$ firms; $D = 1$ certified, $Y =$ spread reduction bps), firm size ($S \in \{0, 1\}$, 200 large & 200 small) confounds selection:
  - Large ($S = 1, n = 200$): `160` treated ($\bar{Y}_1 = 12.0$), `40` control ($\bar{Y}_0 = 10.0$).
  - Small ($S = 0, n = 200$): `40` treated ($\bar{Y}_1 = 6.0$), `160` control ($\bar{Y}_0 = 4.0$).
  1. **Bias Decomposition**: Compute naive $\bar{Y}_1 - \bar{Y}_0$, exact propensity scores $e(S) = P(D=1|S)$, exact 1:1 NN with-replacement matched **ATT**, and exact selection bias eliminated.
  2. **Covariate Balance**: Compute exact pre-match and post-match Standardized Mean Difference ($\text{SMD}\%$) of $S$ and % bias reduction.
  3. **Exact ROC-AUC Calculation**: Derive the exact **ROC-AUC** of $e(S)$ directly from concordant/tied/discordant treated-control pairs AND via the 3-point ROC curve `(0,0) → (FPR,TPR) → (1,1)`.
  4. **Over-Prediction Positivity Paradox (`AUC = 0.99`)**: A machine-learning student adds 25 collinear predictors (including strong instruments predicting $D$ with zero direct effect on $Y$) to push first-stage Logit **AUC from `0.80` to `0.99`**. Prove rigorously why maximizing PS AUC is **COUNTERPRODUCTIVE** in PSM (positivity / common-support collapse $e(X) \to \{0,1\}$, extreme control reuse weights inflating variance, and Z-bias amplification under any remaining unobserved confounding!). Summarize the bias-variance trade-offs of `caliper()`, `noreplacement`, `common`, and `ate` in `psmatch2`.
- **Exact Python-Verified Ground Truth**:
  - Naive $\bar{Y}_1 = \mathbf{10.80}$, $\bar{Y}_0 = \mathbf{5.20}$, naive diff $= \mathbf{+5.60}$; $e(1) = \mathbf{0.80}$, $e(0) = \mathbf{0.20}$; matched $\widehat{\text{ATT}} = \frac{160}{200}(2) + \frac{40}{200}(2) = \mathbf{+2.00}$; selection bias eliminated $= \mathbf{+3.60}$.
  - Pre-match $\text{SMD} = \frac{0.80 - 0.20}{\sqrt{(0.16+0.16)/2}} \times 100\% = \mathbf{+150.0\%}$ → Post-match $\text{SMD} = \mathbf{0.0\%}$ (`100%` reduction).
  - Exact **ROC-AUC** $= \frac{160\times 160 + 0.5(160\times 40 + 40\times 160)}{200\times 200} = \mathbf{0.8000}$ (ROC vertex `(FPR=0.20, TPR=0.80)` → area $= 0.08 + 0.72 = 0.8000$).
  - `AUC = 0.99` separates treated and control PS distributions almost completely → violates overlap/common support $0 < e(X) < 1$, discards treated units under `common`/`caliper` (changing estimand), inflates weights on a handful of controls, and amplifies bias from instruments (Z-bias)!
- **Rubric (100 pts)**: Naive vs ATT & bias decomposition (25) | SMD balance math (20) | Exact ROC-AUC derivation (25) | `AUC=0.99` positivity/Z-bias paradox & `psmatch2` options (30).

---

#### Q19 · Synthetic Control: Simplex Weighting, Donor Contamination, Feature Scaling & Pre-RMSPE Placebo
- **Metadata**: `Chapter 10` (`Chap 10` pp. 41–61: Abadie et al. 2010 California Prop 99) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  A regional fintech-tax pilot hits Region $A$ at $t = 5$ (pre $t=1..4$, post $t=5,6$):
  - Treated Region $A$: pre $= [100.4,\ 104.8,\ 110.2,\ 114.6]$, post $= [90.0,\ 88.0]$.
  - Clean Donor $D_1$: pre $= [120,\ 125,\ 130,\ 135]$, post $= [140,\ 145]$.
  - Clean Donor $D_2$: pre $= [80,\ 85,\ 90,\ 95]$, post $= [100,\ 105]$.
  - **Contaminated Donor $D_3$** (quietly passed a similar local tax at $t=5$): pre $= [100,\ 105,\ 110,\ 115]$, post $= [92,\ 90]$.
  1. **Donor Pool Contamination Trap**: Prove why retaining $D_3$ yields an apparently pristine `pre-RMSPE = 0.316` with $w_3 = 1.0$, yet collapses $\widehat{\text{ATT}}$ to `-2.0` (a **94% attenuation error!**), connecting directly to Abadie et al. (2010) pruning 12 states with competing anti-smoking policies from California Prop 99's donor pool.
  2. **Clean Simplex Solution**: After excluding $D_3$, solve exact simplex weights $(w_1, w_2)$ ($w_j \ge 0, w_1+w_2=1$), **pre-RMSPE**, post gaps at $t=5,6$, **ATT**, **post-RMSPE**, **post/pre RMSPE ratio**, and squared **MSPE ratio**.
  3. **Feature Scaling Distortion (Ch10 p. 48)**: If an analyst adds `avg_tax_rate` (`0.02–0.05`) alongside `cigsale` (`80–140`) without standardizing predictors, prove mathematically why unweighted Euclidean distance virtually ignores `avg_tax_rate` (by factor $\sim 10^7$ in squared units!) and how standardization resolves it.
  4. **Fisher In-Space Placebo & Pre-RMSPE Filter (Ch10 pp. 54–60)**: Across 20 regions (1 treated + 19 clean donors), 4 donors exceed $5\times \text{preRMSPE}_A$ and are filtered out. If Region $A$ ranks #1 in post/pre RMSPE ratio among the 16 remaining regions, compute exact Fisher permutation $p$-value and explain why the **post/pre RMSPE ratio** dominates raw unscaled post-period gaps.
- **Exact Python-Verified Ground Truth**:
  - Contaminated ($D_3$ kept): $w_3=1 \implies \text{gaps}=[-2,-2] \implies \widehat{\text{ATT}} = \mathbf{-2.00}$ (94.0% attenuation!).
  - Clean ($D_1, D_2$): $w_1 = \mathbf{0.50}, w_2 = \mathbf{0.50}$; pre-MSPE $= \mathbf{0.1000}$, **pre-RMSPE $= \mathbf{0.316228}$**; synthetic post $= [120, 125]$; post gaps $= \mathbf{[-30.0, -37.0]}$; **$\widehat{\text{ATT}} = \mathbf{-33.50}$**; post-RMSPE $= \mathbf{33.6823}$; **RMSPE ratio $= \mathbf{106.5129}$** (MSPE ratio $= \mathbf{11,345.0}$).
  - Filtered Fisher exact $p$-value $= 1/16 = \mathbf{0.0625}$.
- **Rubric (100 pts)**: Donor contamination diagnosis & Prop 99 link (20) | Exact simplex weights, ATT, RMSPE ratio (35) | Feature scaling proof (20) | Pre-RMSPE filter & Fisher $p=0.0625$ rationale (25).

---

#### Q20 · Non-Random Selection Breaking DID → End-to-End PSM vs Synthetic Control Comparative Execution
- **Metadata**: `Chapter 10` (`Chap 10` pp. 3–61) + `Chapter 14` (pp. 23–28) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `policy_selection_panel.csv` (40 units × 10 yrs = 400 rows; true `ATT = -2.50`)
- **Exam Prompt**:
  Using `policy_selection_panel.csv` (`unit_id, year, treated, post, treat_post, y, x_size, x_growth`), where units `U01–U10` self-select into a policy starting in `year = 2021` (`post = 1`) based on larger `x_size` & `x_growth` (inducing an upward differential pre-trend), execute a full comparative causal pipeline:
  1. **Diagnose Raw DID Failure**: Inspect panel structure (`panel`), estimate naive DID (`y ~ treated + post + treat_post`), and test pre-treatment parallel trends (`eventStudy` or pre-period interaction `treated × year` with FE). Document the exact **wrong-sign naive DID** and statistically significant parallel-trend violation ($p < 0.001$)!
  2. **Propensity Score Matching (`psm`)**: Collapse or evaluate post-vs-pre outcome change $\Delta y_i = \bar{y}_{i,\text{post}} - \bar{y}_{i,\text{pre}}$ (or post outcome controlling for pre-levels) using `robustness(kind:"psm")` on `(x_size, x_growth)`, reporting first-stage **ROC-AUC**, overlap bounds, pre/post covariate **SMD%**, Rubin's B/R, and matched ATT (recovering the negative treatment effect near `-2.50`!).
  3. **Synthetic Control (`synth`)**: Run `robustness(kind:"synth")` on flagship treated unit `U01` against clean donor pool `U11–U40` (excluding contaminated treated units `U02–U10`!), reporting simplex weights ($\sum w_j = 1$), pre/post RMSPE, MSPE ratio, filtered placebo $p$-value, and recovered ATT near `-2.50`!
  4. **Methodological Synthesis**: Contrast exact identifying assumptions and ideal use cases of **DID**, **PSM (+DID)**, and **Synthetic Control** (many vs single/few aggregate treated units, selection on observables vs interactive factor loadings).
- **Exact Python-Verified Ground Truth**:
  - Raw naive DID: $\widehat{\text{ATT}}_{\text{DID}} = \mathbf{+4.0951}$ (**WRONG SIGN** vs true `-2.50`!!).
  - Pre-period FE differential slope (`treated × year`): **`+1.1944` ($p = \mathbf{2.18 \times 10^{-6}}$)** — overwhelming parallel-trends violation!
  - Clean PSM (on $\Delta y$ matching `x_size, x_growth` / pre-outcomes) and Synthetic Control on `U01` (using strictly clean donors `U11–U40`) both overturn the wrong-sign `+4.10` naive DID and recover negative $\widehat{\text{ATT}} \approx \mathbf{-2.50}$ (within `±0.6`) with `|SMD|` sharply reduced and simplex $\sum w_j = 1.000$!
- **Rubric (100 pts)**: Raw DID wrong-sign & pre-trend $p<0.001$ proof (25) | PSM execution (`psRocAuc`, SMD balance, ATT) (25) | SCM execution (clean donor pool, simplex weights, ATT, placebo) (30) | Methodological synthesis (20).

---

### Chapter 11 — MLE, PCA, Value-at-Risk & Multivariate GARCH (`Chap 11：GMM - only.pptx`)

#### Q21 · MLE Fisher Information, Exact Wald vs LR vs LM Triple Test & Wald Reparameterization Non-Invariance
- **Metadata**: `Chapter 11` (`Chap 11：GMM - only.pptx` Slides 3–14) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  In high-frequency market microstructure, inter-trade durations $x_1, \dots, x_n$ are i.i.d. Exponential with density $f(x; \lambda) = \lambda e^{-\lambda x}$ ($x > 0, \lambda > 0$). Across $n = 100$ trades, $\sum_{i=1}^{100} x_i = 40.0$ seconds. Test $H_0: \lambda = \lambda_0 = 2.0$ trades/sec:
  1. **MLE & Cramér-Rao Bound**: Derive analytically the log-likelihood $\ell(\lambda)$, Score $S(\lambda)$, Fisher Information $I(\lambda) = -E[\ell''(\lambda)]$, Cramér-Rao variance lower bound, and MLE $\hat\lambda_{\text{MLE}}$.
  2. **Exact Triple Test Comparison**: Compute to 4 decimals **Wald ($W_\lambda$)**, **Likelihood Ratio ($LR$)**, and **Lagrange Multiplier ($LM$)** $\chi^2(1)$ statistics and $p$-values, explaining their geometric interpretations (horizontal distance, vertical log-likelihood height, restricted score slope).
  3. **PhD Reparameterization Non-Invariance Trap**: Rewrite the exact same economic null in terms of mean waiting time $\mu = 1/\lambda$, i.e., $H_0': \mu = 0.50$ sec ($\hat\mu_{\text{MLE}} = 0.40$). Compute **$W_\mu$** and **$LR_\mu$**! Prove mathematically why **$LR$ is strictly invariant** while **$W_\mu$ jumps from `4.0000` to `6.2500`** ($p$ drops from `0.0455` to `0.0124`), flipping a 2%-level test decision purely from an algebraic rewrite!
  4. **Computational Selection Rule (Ch11 S13)**: State clearly when econometricians prefer LM over Wald/LR in practice (e.g., testing homoskedasticity / no-ARCH / no-serial-correlation where only the restricted model is simple to estimate!).
- **Exact Python-Verified Ground Truth**:
  - $\hat\lambda_{\text{MLE}} = 100/40 = \mathbf{2.5000}$; $I(\lambda) = n/\lambda^2 \implies I(\hat\lambda) = \mathbf{16.0}$, $I(\lambda_0) = \mathbf{25.0}$; $S(\lambda_0) = 100/2 - 40 = \mathbf{10.0}$.
  - $W_\lambda = (2.5 - 2.0)^2 \times 16 = \mathbf{4.0000}$ ($p = \mathbf{0.0455}$); $LM = 10^2 / 25 = \mathbf{4.0000}$ ($p = \mathbf{0.0455}$); $LR = 2(100\ln 1.25 - 20) = \mathbf{4.628710}$ ($p = \mathbf{0.031441}$).
  - Reparameterized $\mu = 1/\lambda$: $I(\hat\mu) = n/\hat\mu^2 = 625 \implies W_\mu = (0.40 - 0.50)^2 \times 625 = \mathbf{6.2500}$ ($p = \mathbf{0.012419}$!), whereas $LR_\mu = \mathbf{4.628710}$ (strictly invariant!).
- **Rubric (100 pts)**: Score/Information/MLE derivation (25) | Exact W/LR/LM & geometry (30) | Reparameterization non-invariance proof (`4.00 -> 6.25`) (30) | Practical LM selection rule (15).

---

#### Q22 · PCA Eigen-Decomposition, Exact Bartlett & KMO Gate, Kaiser-vs-80% Tension & Composite Innovation Index
- **Metadata**: `Chapter 11` (`Chap 11` Slides 16–31) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `innovation_pca_200.csv` (200 firms × 4 indicators, exact target correlation matrix $R$)
- **Exam Prompt**:
  Using `innovation_pca_200.csv` ($N = 200$ listed companies: `rd_spend` in RMB millions SD=500, `rd_staff` SD=80, `patents` SD=35, `hightech_share` decimal SD=0.15), construct an **Enterprise Innovation Index** following Chapter 11 Slides 25–31:
  1. **Standardization Trap (Covariance vs Correlation PCA)**: Run/compare PCA on the **unstandardized covariance matrix** vs the **standardized correlation matrix $R$**, proving quantitatively why raw covariance PCA collapses onto `rd_spend` alone (`>98%` variance share!), destroying the multi-indicator index.
  2. **Exact Suitability Pre-Tests**: Compute $\det(R)$, **Bartlett's Test of Sphericity** ($\chi^2$, $\text{df} = 6$, $p$-value), and exact **Kaiser-Meyer-Olkin (KMO)** (from $R^{-1}$ partial correlations), classifying KMO on Kaiser's rubric (`>0.9` / `0.8` / `0.7` / `0.6` / `<0.5`).
  3. **Eigenvalues & Kaiser-vs-80% Retention Conflict**: Report all 4 correlation eigenvalues $(\lambda_1, \lambda_2, \lambda_3, \lambda_4)$, individual shares, and cumulative shares. Diagnose the exact tension between **Kaiser's $\lambda > 1$ rule** (retains only 1 PC!) vs the **$\ge 80\%$ cumulative variance rule** (requires 2 PCs!).
  4. **Variance-Weighted Composite Index**: Retaining 2 PCs, compute exact normalized composite weights $(w_1, w_2)$ summing to 1, explain how component scores combine into $I = w_1 F_1 + w_2 F_2$, and critique PCA's interpretability vs dimensionality-reduction trade-off (Ch11 S23).
- **Exact Python-Verified Ground Truth**:
  - Raw covariance PC1 variance share $= \mathbf{98.88\%}$ (completely dominated by `rd_spend` scale!).
  - Exact correlation matrix $R$ (`maxErr = 1.89e-7`): $\det(R) = \mathbf{0.146925}$; **Bartlett $\chi^2 = \mathbf{377.4935}$** ($\text{df} = 6, p = \mathbf{1.92 \times 10^{-78}}$); **$\text{KMO} = \mathbf{0.7603}$** (`0.7–0.8`, middling/suitable).
  - Eigenvalues: $\lambda_1 = \mathbf{2.6583}$ (`66.46%`), $\lambda_2 = \mathbf{0.7823}$ (`19.56%`, cum **`86.01%`**), $\lambda_3 = \mathbf{0.3669}$ (`9.17%`), $\lambda_4 = \mathbf{0.1926}$ (`4.81%`).
  - Conflict: Kaiser ($\lambda>1$) → **1 PC** (`66.46% < 80%`); $\ge 80\%$ rule → **2 PCs** (`86.01%`). Exact 2-PC composite weights: $w_1 = \mathbf{0.7726}$ (`77.26%`), $w_2 = \mathbf{0.2274}$ (`22.74%`).
- **Rubric (100 pts)**: Raw-cov `98.88%` standardization proof (20) | Exact Bartlett `377.49` & KMO `0.7603` (30) | Eigenvalues & Kaiser-vs-80% tension (25) | Exact `77.26%/22.74%` composite weights & critique (25).

---

#### Q23 · Conditional GARCH-VaR vs Static VaR Breach Explosion & Multivariate GARCH (DCC-MGARCH) Correlation Spike
- **Metadata**: `Chapter 11` (`Chap 11` Slides 33–38) + `Chapter 14` (`Module 01 & 07`) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `portfolio_dcc_returns.csv` (600 days: 450 calm + 150 crisis)
- **Exam Prompt**:
  **Part A (Analytical Regime Shift & Variance Decomposition)**:
  A 60/40 equity-credit portfolio ($w_1=0.60, w_2=0.40, \mu_p=0$) shifts from **Calm** ($\sigma_1=1.20\%, \sigma_2=0.50\%, \rho_{12}=0.25$) to **MGARCH Crisis** ($\sigma_{1,t}=2.40\%, \sigma_{2,t}=0.80\%, \rho_{12,t}=0.80$):
  1. Compute exact portfolio daily $\sigma_p$, **95% VaR**, and **99% VaR** under BOTH regimes (conditional Normal $z_{0.95}=1.6449, z_{0.99}=2.3263$).
  2. Compute the exact 99% VaR underestimation ratio ($\text{VaR}_{99,\text{MGARCH}} / \text{VaR}_{99,\text{Static}}$) and decompose the crisis variance jump into (i) univariate GARCH volatility doubling (holding $\rho=0.25$) vs (ii) MGARCH dynamic correlation contagion ($\rho: 0.25 \to 0.80$).
  3. Compute the **exact true daily breach probability** during the crisis if the desk keeps the Static 99% VaR limit (comparing to 1.0% nominal!), and explain why even conditional Normal GARCH-VaR still understates 99.9% tail risk under fat-tailed, left-skewed returns.
  **Part B (Hands-On Estimation on `portfolio_dcc_returns.csv`)**:
  4. Using `portfolio_dcc_returns.csv` (`day, regime, r_equity, r_credit, r_port6040`), estimate **2-step DCC-GARCH (`dcc_garch`)** and backtest **Static 99% VaR** (calibrated on calm days `1..450`) vs **Dynamic DCC-GARCH VaR** during crisis days `451..600`, reporting exact dynamic correlation jump, crisis breach counts/rates, and Kupiec POF backtest verdict!
- **Exact Python-Verified Ground Truth**:
  - **Part A Analytical**: Calm $\sigma_p = \mathbf{0.7940\%}$, $\text{VaR}_{95} = \mathbf{1.3060\%}$, $\text{VaR}_{99} = \mathbf{1.8471\%}$; Crisis $\sigma_{p,t} = \mathbf{1.7068\%}$, $\text{VaR}_{95} = \mathbf{2.8075\%}$, $\text{VaR}_{99} = \mathbf{3.9707\%}$; underestimation ratio $= \mathbf{2.1497\times}$; Vol-only ($\rho=0.25$) gives $\sigma_p = \mathbf{1.5471\%}$, so correlation jump adds **`+10.3%` vol / `+21.7%` variance**! True crisis breach probability of Static 99% VaR $= P(Z > 1.8471/1.7068) = P(Z > 1.0822) = \mathbf{13.96\%}$ (**`14.0×` nominal 1%**!).
  - **Part B (`portfolio_dcc_returns.csv`)**: Sample correlation jumps from $\hat\rho_{\text{calm}} = \mathbf{0.2902}$ to $\hat\rho_{\text{crisis}} = \mathbf{0.8156}$; calm-calibrated Static 99% VaR $= \mathbf{1.9757\%}$; Static 99% breach rate explodes from **`0.67%`** in calm to **`17.33%`** (`26/150` days!) in crisis (Kupiec POF strongly rejects!), while DCC-GARCH tracks both conditional vol and rising correlation!
- **Rubric (100 pts)**: Exact Calm/Crisis vol & VaR math (25) | Vol vs correlation variance decomposition (20) | Exact `13.96%` crisis breach proof & fat-tail critique (25) | Live `dcc_garch` + Static-vs-DCC backtest on CSV (30).

---

### Chapter 12 — Time Series Models 1

#### Q24 · Time-Series OLS Long-Run Variance Inflation, Newey-West Bandwidth & Seasonal Dummy Trap
- **Metadata**: `Chapter 12` (`Chap 12` Slides 7–20 + `Chap12` Modules 01–02) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  **Part A (Time-Series OLS LRV Inflation)**: An analyst estimates $R_{i,t} = \alpha + \beta X_t + u_t$ over $T = 250$ trading days where both $X_t = \rho_m X_{t-1} + v_t$ ($\rho_m = 0.70$) and $u_t = \rho_u u_{t-1} + \varepsilon_t$ ($\rho_u = 0.80$) are stationary AR(1) processes ($v_t \perp \varepsilon_s$).
  1. Prove why $\hat\beta_{\text{OLS}}$ remains **consistent** (yet NOT BLUE) while classical OLS variance is downward-biased by the exact long-run variance factor $\text{LRV}/\sigma^2 \approx \frac{1 + \rho_m\rho_u}{1 - \rho_m\rho_u}$.
  2. Compute exact variance inflation factor, SE inflation factor, the distorted naive $t_{\text{OLS}}$ when true $t_{\text{HAC}} = 1.40$ (insignificant at 5%), the **exact true Type-I error rate** of a nominal 5% two-sided naive OLS test, and the Newey-West rule-of-thumb bandwidth $L = \lfloor 4(T/100)^{2/9} \rfloor$.
  3. **Zero-Persistence Edge Case (Module 01)**: Evaluate the formula when $\rho_m = 0$ even if $\rho_u = 0.90$, proving why *both* regressor persistence and residual autocorrelation are required to inflate OLS $t$-stats!
  **Part B (Seasonal Dummy Variable Trap, Slides 19–20)**:
  4. In quarterly revenue regression $y_t = \beta_0 + \beta_1 t + \gamma_2 S_{2,t} + \gamma_3 S_{3,t} + \gamma_4 S_{4,t} + u_t$ (omitting Q1), prove why adding $S_{1,t}$ makes $X'X$ singular, prove that switching the omitted base from Q1 to Q4 leaves $\hat{y}_t$ and $R^2$ strictly invariant while shifting $(\hat\beta_0, \hat\gamma_j)$, and state precisely what $H_0: \gamma_4 = 0$ tests!
- **Exact Python-Verified Ground Truth**:
  - LRV factor $= \frac{1 + 0.56}{1 - 0.56} = \frac{1.56}{0.44} = \mathbf{3.545455}$; SE inflation $= \sqrt{3.545455} = \mathbf{1.882938\times}$.
  - Naive $t_{\text{OLS}} = 1.40 \times 1.882938 = \mathbf{2.6361}$ (spurious $p < 0.01$!); true 5% Type-I error $= 2\Phi(-1.959964 / 1.882938) = \mathbf{29.79\%}$ (`~6×` nominal!).
  - Newey-West bandwidth $L = \lfloor 4 \times 2.5^{2/9} \rfloor = \lfloor 4.903 \rfloor = \mathbf{4}$.
  - When $\rho_m = 0$: LRV factor $= \mathbf{1.0000}$ (zero asymptotic inflation because $\operatorname{Cov}(X_t u_t, X_{t-k} u_{t-k}) = \gamma_X(k)\gamma_u(k) = 0$ for all $k \ge 1$!).
  - $S_1+S_2+S_3+S_4 \equiv \mathbf{1}$ (exact collinearity with intercept); $H_0: \gamma_4 = 0$ tests **difference between Q4 and omitted baseline Q1**, NOT whether Q4 mean equals zero!
- **Rubric (100 pts)**: Consistency vs BLUE & LRV proof (25) | Exact `3.5455`, `1.8829×`, `2.6361`, `29.79%`, `L=4` (35) | $\rho_m=0$ proof (15) | Seasonal dummy singularity, invariance & hypothesis test (25).

---

#### Q25 · AR(3) Complex-Root Business Cycle (`10.83` Qtrs), AR(1) Forecast Variance Fan & MA(1) Invertibility Duality
- **Metadata**: `Chapter 12` (`Chap 12` Slides 31–62 + `Chap12` Modules 04–06: US GNP AR(3) Slide 41) | **Type**: Theory/ID | **Difficulty**: Hard | **Attachments**: None
- **Exam Prompt**:
  **Part A (AR(3) Characteristic Roots & Business Cycle)**: Matching the US GNP example on Chapter 12 Slide 41, a stationary AR(3) growth series has characteristic roots: one real root $\lambda_1 = -0.52$ and one complex conjugate pair $r e^{\pm i\theta}$ with modulus $r = 0.75$ and endogenous cycle period $P = 10.83$ quarters.
  1. Derive exact AR(3) coefficients $(\phi_1, \phi_2, \phi_3)$ from $(1 - \lambda_1 L)(1 - r e^{i\theta}L)(1 - r e^{-i\theta}L) = 1 - \phi_1 L - \phi_2 L^2 - \phi_3 L^3$, verify stationarity ($|\lambda_i|<1$), and compute the **oscillation damping half-life** $\ln(0.5)/\ln(r)$.
  2. Compare AR(1) $\phi = +0.85$ vs $\phi = -0.60$ ($\sigma^2 = 1.0$): compute exact 1-step, 5-step, and $\infty$-step forecast error variances for $\phi = +0.85$, explain why expanding forecast fans reflect honest uncertainty rather than model breakdown, and contrast the damped alternating oscillation of $\phi = -0.60$.
  **Part B (MA(1) Invertibility Duality)**:
  3. Prove that two distinct MA(1) models — $y_t = \varepsilon_t + 0.5\varepsilon_{t-1}$ and $y_t = \tilde\varepsilon_t + 2.0\tilde\varepsilon_{t-1}$ — produce the **exact same autocorrelation function** ($\rho_1 = 0.4000,\ \rho_k = 0\ \forall k \ge 2$).
  4. Derive the AR($\infty$) inversion $\varepsilon_t = \sum_{j=0}^\infty (-\theta)^j y_{t-j}$ for both models, proving why $|\theta| < 1$ (**invertibility**) is mandatory for unique identification and conditional MLE stability!
- **Exact Python-Verified Ground Truth**:
  - $\theta = 2\pi / 10.83 = \mathbf{0.580165}\text{ rad}$, $\cos\theta = \mathbf{0.836371}$.
  - $\phi_1 = 2(0.75)(0.836371) - 0.52 = \mathbf{0.734558}$; $\phi_2 = -(0.75^2 + 2(0.75)(0.836371)(-0.52)) = \mathbf{0.089870}$; $\phi_3 = (-0.52)(0.75^2) = \mathbf{-0.292500}$.
  - Oscillation half-life $= \ln(0.5)/\ln(0.75) = \mathbf{2.4094}$ quarters.
  - AR(1) $\phi=0.85$ FEV: $h=1 \implies \mathbf{1.0000}$; $h=5 \implies (1-0.85^{10})/(1-0.85^2) = \mathbf{2.894146}$; $h=\infty \implies 1/(1-0.85^2) = \mathbf{3.603604}$.
  - MA(1): $\rho_1(0.5) = 0.5/1.25 = \mathbf{0.4000} = 2.0/5.0 = \rho_1(2.0)$; for $\theta=2.0$, weights $(-2)^j$ explode exponentially (non-invertible!).
- **Rubric (100 pts)**: Exact AR(3) coefficients & half-life (35) | AR(1) FEV fan & negative-$\phi$ contrast (25) | MA(1) $\theta$ vs $1/\theta$ ACF proof (20) | Invertibility AR($\infty$) convergence & identification role (20).

---

### Chapter 13 — Time Series Models 2

#### Q26 · Two-Step Trend Diagnosis Order Trap, Over-Differencing MA(1) Unit Root & Spurious Regression
- **Metadata**: `Chapter 13` (`Chap 13` Slides 7–9 + Modules 02–03) + `Chapter 12` (`Module 03`) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `macro_trend_export.csv` (360 months: `t, export_level, log_export, rw_equity, y_wn, overdiff_wn`)
- **Exam Prompt**:
  Using `macro_trend_export.csv` ($T = 360$), execute and prove all four core non-stationarity diagnostics from Chapters 12–13:
  1. **Strict 2-Step Trend Diagnosis Order (Ch13 S7, Module 02)**: Prove mathematically why checking variance-vs-time *before* taking logarithms misclassifies a **log-linear deterministic trend** ($\ln Y_t = a + bt + u_t$) as a stochastic trend ($\text{SD}(Y_t) \approx \sigma E[Y_t]$). Verify empirically on `export_level` vs `log_export` by splitting into 8 time blocks and computing `corr(blockMean, blockSD)` on raw `export_level` (`>0.95` → log first!) vs `log_export` (detrended residuals stationary → deterministic trend, NOT random walk!).
  2. **Over-Differencing Proof & Live Verification (Module 03)**: Prove analytically for white noise $x_t = \varepsilon_t$ that over-differencing $w_t = \Delta x_t = \varepsilon_t - \varepsilon_{t-1}$ yields exact $\text{Var}(w_t) = 2\sigma^2$, $\rho_1 = -0.5000$, and a **non-invertible MA(1) unit root ($\theta = -1$)**. Confirm empirically on `y_wn` vs `overdiff_wn` using univariate `acf_pacf` / `arima`!
  3. **ADF Null-Reversal & Low-Power Critique**: Refute a junior analyst who gets `ADF = -2.10` ($p = 0.24 > 0.05$, vs 5% CV `-2.86`) on a persistent interest rate ($\phi = 0.96, T = 100$) and concludes *"ADF proves the interest rate is a random walk."*
  4. **Spurious Regression vs Cointegration**: Regress `log_export` on independent random walk `rw_equity` in `macro_trend_export.csv`, documenting the massive spurious $|t|$ and $R^2$, and contrast (i) independent $I(1)$ on $I(1)$, (ii) $I(1)$ on $I(0)$, and (iii) **cointegrated** $I(1)$ series with ECM!
- **Exact Python-Verified Ground Truth**:
  - Block `corr(mean, SD)` on raw `export_level` $= \mathbf{0.9895}$ (proportional variance → MUST log first!), whereas on `log_export` residual variance stays flat (`corr = -0.65`, no exponential growth!).
  - Over-differencing: Analytical $\rho_1 = \mathbf{-0.5000}$, variance ratio $= \mathbf{2.0000}$, MA root $\theta = -1$; Empirical on `macro_trend_export.csv`: $\hat\rho_1(\text{overdiff\_wn}) = \mathbf{-0.5091}$, $\text{Var}(\text{overdiff\_wn})/\text{Var}(\text{y\_wn}) = \mathbf{2.1416}$!
  - ADF $H_0$: unit root (non-stationary); failing to reject ($p=0.24$) NEVER proves $H_0$ is true (severe low power when $\phi=0.96$ at $T=100$; 5% CV with constant = `-2.86`).
  - Spurious OLS `log_export ~ rw_equity`: **$t = \mathbf{39.29}$**, **$R^2 = \mathbf{0.8118}$** despite total independence!
- **Rubric (100 pts)**: 2-step log-then-detrend proof & live `0.9895` check (30) | Over-differencing analytical + live `-0.509`/`2.14×` check (30) | ADF null-direction/power critique (20) | Live spurious regression (`t=39.29, R2=0.81`) & cointegration contrast (20).

---

#### Q27 · ARMA(1,1) Yule-Walker Break at $k \le q$, $\psi$-Weight Forecast Variance & Box-Jenkins AIC/BIC vs OOS RMSE
- **Metadata**: `Chapter 13` (`Chap 13` Slides 3–27 + Modules 01 & 04) | **Type**: Theory/ID | **Difficulty**: Hard | **Attachments**: None
- **Exam Prompt**:
  Consider the stationary, invertible ARMA(1,1) process $y_t = 0.4 + 0.7 y_{t-1} + \varepsilon_t + 0.5 \varepsilon_{t-1}$ with $\varepsilon_t \sim \text{WN}(0, \sigma^2 = 1.0)$:
  1. **Unconditional Mean, Wold $\psi$-Weights & Variance**: Compute exact unconditional mean $\mu$, MA($\infty$) Wold weights $(\psi_0, \psi_1, \psi_2, \psi_3)$, and exact unconditional variance $\gamma_0 = \sigma^2\sum_{j=0}^\infty \psi_j^2$.
  2. **Yule-Walker Break Proof ($k \le q$ vs $k > q$)**: Compute exact $\gamma_1$ and lag-1, lag-2, lag-3 autocorrelations $(\rho_1, \rho_2, \rho_3)$. Prove explicitly why the pure-AR Yule-Walker recursion **fails at $k = 1 \le q$** ($\rho_1 \ne \phi\rho_0 = 0.70$) yet **holds strictly for all $k > q$** ($\rho_2 = 0.7\rho_1$, $\rho_3 = 0.7\rho_2$)!
  3. **Multi-Step Forecast Error Variance**: Compute exact 1-step and 3-step ahead forecast error variances ($\text{FEV}_1, \text{FEV}_3$) via $\sigma^2 \sum_{j=0}^{h-1} \psi_j^2$.
  4. **Box-Jenkins 5-Step Discipline**: Summarize the exact ACF/PACF cutoff vs tail-off matrix (`AR(p)` / `MA(q)` / `ARMA(p,q)` / `WN`), explain why fitting AR(1) leaves significant residual Ljung-Box autocorrelation, prove mathematically why BIC penalizes extra parameters strictly more than AIC whenever $T \ge 8$ ($\ln T > 2$), and explain why Step 5 (80/20 out-of-sample RMSE) overrides in-sample RMSE!
- **Exact Python-Verified Ground Truth**:
  - $\mu = 0.4/(1-0.7) = \mathbf{1.333333}$; $\psi_0 = \mathbf{1.0}, \psi_1 = \mathbf{1.20}, \psi_2 = \mathbf{0.84}, \psi_3 = \mathbf{0.588}$.
  - $\gamma_0 = \frac{1 + 2(0.7)(0.5) + 0.25}{1 - 0.49} = \frac{1.95}{0.51} = \mathbf{3.823529}$; $\gamma_1 = \frac{(1.2)(1.35)}{0.51} = \mathbf{3.176471}$.
  - **$\rho_1 = \mathbf{0.830769} \ne 0.70$** (breaks Yule-Walker at $k=1 \le q$ because $\operatorname{Cov}(y_{t-1}, \theta\varepsilon_{t-1}) = \theta\sigma^2 \ne 0$!); $\rho_2 = \mathbf{0.581538} = 0.7\rho_1$; $\rho_3 = \mathbf{0.407077} = 0.7\rho_2$.
  - $\text{FEV}_1 = \mathbf{1.0000}$; $\text{FEV}_3 = 1^2 + 1.2^2 + 0.84^2 = \mathbf{3.1456}$.
  - BIC penalty $k\ln T$ vs AIC penalty $2k$: $\ln T > 2 \iff T > e^2 \approx 7.389 \implies T \ge 8$.
- **Rubric (100 pts)**: Exact $\mu, \psi_j, \gamma_0$ (30) | Exact $\rho_1,\rho_2,\rho_3$ & Yule-Walker break proof (30) | Exact $\text{FEV}_1, \text{FEV}_3$ (15) | Box-Jenkins ACF/PACF + BIC($T\ge 8$) + OOS RMSE (25).

---

#### Q28 · Bivariate VAR(1) Stability, Cholesky IRF Ordering Sensitivity, Cumulative IRF, FEVD & Granger $F$-Test
- **Metadata**: `Chapter 13` (`Chap 13` Slides 28–79 + Modules 05–07: China Export vs VIX) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `vix_export_var.csv` (200 monthly observations)
- **Exam Prompt**:
  **Part A (Exact Analytical Bivariate VAR(1) Proof)**:
  Given $y_t = [\text{VIX}_t,\ \text{Export}_t]'$ with $A_1 = \begin{pmatrix} 0.70 & -0.10 \\ -0.40 & 0.50 \end{pmatrix}$ and $\Sigma = \begin{pmatrix} 4.00 & -1.80 \\ -1.80 & 2.25 \end{pmatrix}$ ($\rho_{12} = -0.60$):
  1. Compute exact eigenvalues of $A_1$ and spectral radius $\rho(A_1)$ (explaining why IRF/FEVD break down if $\rho \ge 1$).
  2. Compute exact lower-triangular Cholesky factors $P_A$ (**Ordering A `[VIX, Export]`**) AND $P_B$ (**Ordering B `[Export, VIX]`**). Under Ordering A, compute 0-step, 1-step, 2-step, and **2-step cumulative orthogonalized IRF** of Export to a +1 SD VIX shock.
  3. Compute Export's **FEVD share from VIX shocks** at $h=1$ and $h=2$ under **BOTH Ordering A and Ordering B**, quantifying the massive `47 pp` Cholesky ordering sensitivity swing!
  4. **Exact Granger $F$-Test**: In a VAR(2) ($T_{\text{eff}} = 120$), regressing Export on its own 2 lags yields $SSR_R = 285.0$; adding 2 lags of VIX yields $SSR_U = 250.0$. Compute exact Granger $F$, $(\text{df}_1, \text{df}_2)$, $p$-value, and explain why Granger causality means **predictive precedence, NOT structural causality**!
  **Part B (Hands-On VAR Execution on `vix_export_var.csv`)**:
  5. Estimate `VAR` on `vix_export_var.csv` (`T = 200`) using `timeseries` / `robustness(kind:"var")`: report lag selection (AIC/BIC/HQIC), stability spectral radius, Granger causality `VIX -> Export`, cumulative IRF, and empirical Cholesky FEVD ordering sensitivity (`[vix, export_yoy]` vs `[export_yoy, vix]`)!
- **Exact Python-Verified Ground Truth**:
  - **Part A Analytical**: Eigenvalues $= 0.6 \pm \sqrt{0.05} = \mathbf{0.823607, 0.376393} \implies \rho(A_1) = \mathbf{0.823607} < 1$ (stable!). $P_A = \begin{pmatrix} 2.0 & 0 \\ -0.9 & 1.2 \end{pmatrix}$; $\text{IRF}_0 = \mathbf{-0.90}, \text{IRF}_1 = \mathbf{-1.25}, \text{IRF}_2 = \mathbf{-1.221}$, **2-step Cumulative IRF $= \mathbf{-3.371}$**! FEVD(Exp ← VIX) Ordering A: $h=1 \implies \mathbf{36.00\%}$, $h=2 \implies \mathbf{56.86\%}$; Ordering B ($P_B = \begin{pmatrix} 1.5 & 0 \\ -1.2 & 1.6 \end{pmatrix}$): $h=1 \implies \mathbf{0.00\%}$, $h=2 \implies \mathbf{9.82\%}$ (**`47.04 pp` Cholesky swing!**). Granger $F = \frac{35/2}{250/115} = \mathbf{8.0500}$ ($\text{df} = (2, 115)$, $p = \mathbf{0.000535}$).
  - **Part B (`vix_export_var.csv`)**: Stable $\max|\lambda| = \mathbf{0.8363} < 1$; empirical FEVD($h=2$) swings from **`48.81%`** (`[vix, export_yoy]`) to **`14.09%`** (`[export_yoy, vix]`) — **`34.72 pp` live Cholesky swing!**; Granger `VIX -> export_yoy` $F = \mathbf{57.744}$ ($p = \mathbf{2.22 \times 10^{-13}}$).
- **Rubric (100 pts)**: Eigenvalues & Cholesky $P_A, P_B$ (25) | Exact IRF/cum-IRF `-3.371` & `47 pp` analytical FEVD swing (25) | Exact Granger $F=8.05$ & non-structural caveat (20) | Live `vix_export_var.csv` VAR & ordering sensitivity (30).

---

### Chapter 14 — Time Series Models 3: Volatility & GARCH Family

#### Q29 · Volatility Triplet (`Vol1/Vol2/Vol3`), Excess/IVOL Puzzles & Foucault-Sraer-Thesmar (2011) Euronext Natural Experiment
- **Metadata**: `Chapter 14` (`Chap 14` Slides 3–30 + Modules 01–03) | **Type**: Theory/ID | **Difficulty**: PhD-Trap | **Attachments**: None
- **Exam Prompt**:
  **Part A (Volatility Triplet Math & Puzzles)**: Stock $i$ follows CAPM $r_{i,t} = \alpha_i + \beta_i r_{m,t} + \varepsilon_{i,t}$ with $\beta_i = 1.25$, daily market vol $\sigma_m = 1.20\%$, and daily raw return vol `Vol1` $= 2.50\%$:
  1. Compute exact systematic daily vol, CAPM idiosyncratic vol **`Vol3`**, market-adjusted vol **`Vol2`** $= \text{SD}(r_{i,t} - r_{m,t})$, and CAPM $R^2$. Prove mathematically why **`Vol2 > Vol3` whenever $\beta_i \ne 1$**, and contrast Return Vol, IVOL, and Implied Vol (VIX).
  2. Synthesize the **Excess Volatility Puzzle** (Shiller 1981; Wachter 2013; Rietz/Barro) and the three competing findings of the **Idiosyncratic Volatility Puzzle** (Ang et al. 2006 vs Merton 1987 vs Bali & Cakici 2008).
  **Part B (Foucault, Sraer & Thesmar 2011 *JF* Euronext RM Natural Experiment)**:
  Prior to Sep 25, 2000, RM stocks had monthly settlement (high retail speculation) while Spot stocks had 5-day settlement. Mean daily `Vol3`:
  - **RM (Treated)**: Pre $= 2.45\%$, Post $= 2.10\%$.
  - **Spot (Control)**: Pre $= 1.80\%$, Post $= 1.65\%$.
  3. Explain why cross-sectional OLS of volatility on retail trading suffers reverse causality & OVB, and how the Sep 25, 2000 abolition of RM solves endogeneity (OLS → DID → Matching+DID).
  4. Compute: (a) naive post-reform cross-sectional diff (`RM_post - Spot_post`), (b) naive RM before-after diff (`RM_post - RM_pre`), and (c) exact **DID effect**, proving how naive cross-section gets the **WRONG SIGN** while before-after overstates by **75%**! Write the exact **Amihud (2002) Illiquidity Ratio** formula and state all 3 empirical predictions of the paper!
- **Exact Python-Verified Ground Truth**:
  - **Part A**: Systematic vol $= 1.25 \times 1.20\% = \mathbf{1.50\%}$; **`Vol3` $= \sqrt{2.50^2 - 1.50^2} = \mathbf{2.00\%}$**; CAPM $R^2 = \mathbf{36.0\%}$; **`Vol2` $= \sqrt{(1.25-1)^2(1.20\%)^2 + 2.00\%^2} = \mathbf{2.0224\%} > \text{Vol3}$** (leaks $(\beta-1)^2\sigma_m^2$!).
  - **Part B**: Naive cross-section $= 2.10\% - 1.65\% = \mathbf{+45\text{ bps}}$ (**WRONG SIGN!**); Naive before-after $= 2.10\% - 2.45\% = \mathbf{-35\text{ bps}}$ (**+75% overstatement!**); Exact **DID $= (-35) - (-15) = \mathbf{-20\text{ bps}}$**!
  - **Amihud (2002)**: $\text{ILLIQ}_{i,m} = \frac{1}{D_{i,m}}\sum_{t=1}^{D_{i,m}} \frac{|r_{i,t}|}{\text{Volume€}_{i,t}}$; 3 predictions: (1) volatility ↓ (`-20 bps`), (2) |return autocovariance| (price reversals) ↓, (3) Amihud price impact ↓.
- **Rubric (100 pts)**: Exact Vol1/Vol2/Vol3/$R^2$ math & proof (30) | Excess & IVOL puzzles synthesis (20) | Euronext identification, Amihud & 3 predictions (25) | Exact `+45bp`/`-35bp`/`-20bp` DID trap proof (25).

---

#### Q30 · ARCH-LM, GARCH(1,1) = ARCH(∞) Multi-Step Forecast & GJR ($\gamma>0$) vs EGARCH ($\gamma<0$) Sign-Convention Trap
- **Metadata**: `Chapter 14` (`Chap 14` Slides 32–56 + Modules 04–07) | **Type**: **Empirical CSV** | **Difficulty**: PhD-Trap | **Attachments**: `stock_vol_leverage.csv` (1,000 daily % returns)
- **Exam Prompt**:
  **Part A (Exact Analytical ARCH-LM, GARCH(1,1) & Asymmetric GARCH Proof)**:
  1. On $T = 500$ residuals, regressing $\hat{u}_t^2$ on $q = 5$ lags gives $R^2 = 0.064$. Compute exact **ARCH-LM** statistic and $p$-value, and explain the 3 structural drawbacks of ARCH($q$) motivating GARCH(1,1).
  2. For GARCH(1,1) with $\hat\omega = 0.000012, \hat\alpha = 0.08, \hat\beta = 0.88$ and $\hat\sigma_{T+1}^2 = 0.000900$ ($\hat\sigma_{T+1} = 3.00\%$/day), compute: (a) persistence $\hat\alpha+\hat\beta$; (b) **lag-5 ARCH($\infty$) shock weight** $\alpha\beta^4$; (c) unconditional variance $\bar\sigma^2$ & annualized vol ($\times\sqrt{252}$); (d) shock **half-life** (days); (e) exact **10-day ahead forecast $\hat\sigma_{T+10}^2$** (note exponent $h-1=9$!) & annualized vol; (f) 1-day 95% & 99% Normal VaR; and (g) post-estimation standardized-residual diagnostic.
  3. **Asymmetric Leverage Sign-Convention & Stationarity Trap**: Compare **GJR-GARCH** ($\sigma_{t+1}^2 = 0.05 + 0.04 u_t^2 + 0.12 u_t^2 \mathbf{1}[u_t<0] + 0.85 \sigma_t^2$) vs **EGARCH(1,1,1)** ($\ln\sigma_{t+1}^2 = 0.15(|z_t|-\sqrt{2/\pi}) - 0.10 z_t + 0.90\ln\sigma_t^2$) at $\sigma_t = 1$:
     - Verify GJR covariance stationarity ($\alpha + \frac{1}{2}\gamma + \beta < 1$ — trap: do NOT sum $\alpha+\gamma+\beta = 1.01$!).
     - Compute exact **News Impact Curve asymmetry ratios** $\sigma_{t+1}^2(z=-2)/\sigma_{t+1}^2(z=+2)$ for BOTH GJR and EGARCH, highlighting their **OPPOSITE leverage sign conventions** ($\gamma_{\text{GJR}} > 0$ vs $\gamma_{\text{EGARCH}} < 0$), and briefly define **IGARCH** & **GARCH-M**.
  **Part B (Hands-On Estimation on `stock_vol_leverage.csv`)**:
  4. Using `stock_vol_leverage.csv` ($T = 1,000$ daily % returns), run **ARCH-LM(5)** and estimate BOTH **`garch_family(variant:"gjr")`** and **`garch_family(variant:"egarch")`**! Confirm empirically that **GJR yields $\hat\gamma > 0$** while **EGARCH yields $\hat\gamma < 0$** on the exact same return series, with News Impact Curve asymmetry ratio `> 1.3`!
- **Exact Python-Verified Ground Truth**:
  - **Part A Analytical**: ARCH-LM $= \mathbf{32.00}$ ($p = \mathbf{5.94 \times 10^{-6}}$); persistence $= \mathbf{0.96} < 1$; lag-5 weight $= \mathbf{0.047976}$; $\bar\sigma^2 = \mathbf{0.000300}$ (ann. vol $= \mathbf{27.4955\%}$); half-life $= \mathbf{16.9797}$ days; $h=10$ ($0.96^9$): $\hat\sigma_{T+10}^2 = \mathbf{0.000716}$ (ann. vol $= \mathbf{42.4631\%}$); 1d VaR95 $= \mathbf{4.9346\%}$, VaR99 $= \mathbf{6.9790\%}$. GJR stationarity $= 0.04 + 0.5(0.12) + 0.85 = \mathbf{0.95} < 1$ (**STATIONARY!**); GJR NIC $= 1.54/1.06 = \mathbf{1.4528\times}$; EGARCH NIC $= e^{0.40} = \mathbf{1.4918\times}$.
  - **Part B (`stock_vol_leverage.csv`)**: **ARCH-LM(5) $= \mathbf{188.41}$** ($p < 10^{-35}$); negative-shock next-day variance (`3.454`) vs positive-shock (`1.989`, `1.74×`); live `garch_family` yields **$\hat\gamma_{\text{GJR}} > 0$** and **$\hat\gamma_{\text{EGARCH}} < 0$** (opposite signs confirming exact leverage effect!).
- **Rubric (100 pts)**: ARCH-LM & GARCH(1,1) dynamics/10d forecast/VaR (30) | GJR `0.95` stationarity trap & exact NIC ratios `1.45×/1.49×` (25) | Opposite sign conventions + IGARCH/GARCH-M (15) | Live `stock_vol_leverage.csv` GJR + EGARCH execution (30).
