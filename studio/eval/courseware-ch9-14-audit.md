# Findex Financial Econometrics Specialization — Courseware Extraction, Gap Audit & PhD-Grade Exam Seeds (Chapters 9–14)

> **Course Source**: 中南财经政法大学 金融工程系 · 许泳昊老师 (Xu Yonghao) 《Financial Econometrics / 金融计量学》 (`./课件`)  
> **Scope Audited**: Chapters 9–14 (`2` PDFs + `4` PPTXs incl. SmartArt XML + `1` Interactive HTML Dynamic Courseware Archive containing `32` files across Chap 12–14)  
> **Compliance**: 100% strictly within the actual courseware syllabus (`#260`) · Graduate / PhD Qualifying Exam & Top-Journal (JF/JFE/RFS/金融研究) Referee Rigor (`#259`) · All numerical ground truths independently verified via Python (`numpy 2.3.5` / `scipy 1.18.1`)  
> **Ownership**: Strictly read-only on production code; deliverable written exclusively to `studio/eval/courseware-ch9-14-audit.md`.

---

## §0. Critical Courseware Discovery Alert (Read Before Specialization!)

Extracting EVERY PDF page, PPTX slide, SmartArt XML (`ppt/diagrams/data*.xml`), and all 32 files inside `Chap14-时间序列模型3-动态课件.zip` uncovered **three crucial syllabus facts** that would be missed from filenames alone:

1. **`Chap 11：GMM - only.pptx` is NOT Hansen C-CAPM Euler-Equation GMM!**
   - Slide 1 title reads `Chapter 15. GMM - SUPPLEMENT`, and SmartArt `data1.xml` reveals its actual 3-part outline (**`MLE | PCA | Value at Risk`**) plus Slide 38 (**`Multivariate GARCH / MGARCH`**):
     - **Part 1 (Slides 3–14)**: **MLE** (Likelihood, Score, Fisher Information Matrix, Asymptotic Normality, and **Wald vs LR vs LM** multi-constraint hypothesis tests).
     - **Part 2 (Slides 16–31)**: **PCA** (Variance maximization = projection error minimization, Covariance matrix & **SVD**, Economics composite index construction e.g. Enterprise Innovation Index, **Kaiser eigenvalue > 1 & cumulative variance ≥ 80%**, **Bartlett's Test of Sphericity**, and **Kaiser-Meyer-Olkin KMO**).
     - **Part 3 (Slides 33–37)**: **Value-at-Risk (VaR)** & **GARCH-VaR** conditional loss quantile forecasting.
     - **Part 4 (Slide 38)**: **Multivariate GARCH (MGARCH)** dynamic conditional covariance matrix.
   - Per `#260` (`"出题就在课件范围内即可"`), ALL Chapter 11 gaps and exam questions MUST cover **MLE (Wald/LR/LM), PCA (KMO/Bartlett/SVD/Composite Index), VaR/GARCH-VaR, and MGARCH** — NOT out-of-syllabus C-CAPM Euler GMM!
2. **`Chap14-时间序列模型3-动态课件.zip` bundles THREE complete interactive HTML dynamic courseware suites**:
   - `Chap12-时间序列模型-动态课件/` (`7` modules + `index.html`, exact OLS long-run variance inflation formula `(1 + ρ_m·ρ_u)/(1 − ρ_m·ρ_u)`, Newey-West `L = ⌊4(T/100)^(2/9)⌋`, seasonal dummy trap, Granger-Newbold spurious regression, AR(3) GNP `10.83`-quarter complex roots, MA(1) `θ` vs `1/θ` invertibility).
   - `Chap13-时间序列模型2-动态课件/` (`7` modules + `index.html`, ARMA(p,q) Yule-Walker `k > q` vs `k ≤ q`, 2-step trend diagnosis order `log first → detrend vs difference`, over-differencing `ρ_1 = -0.5` MA unit root, Box-Jenkins 5-step workflow + 80/20 out-of-sample RMSE, VAR companion spectral radius, Cholesky IRF ordering sensitivity, cumulative IRF, FEVD, Granger `F`-test, China Export vs VIX case).
   - `Chap14-时间序列模型3-动态课件/` (`7` modules + `index.html`, 3 volatilities + tail risk, Wachter 2013 excess volatility, Ang et al. 2006 vs Merton 1987 vs Bali & Cakici 2008 IVOL puzzle, Foucault-Sraer-Thesmar 2011 Euronext RM reform DID + Matching + Amihud illiquidity, ARCH-LM `TR²`, GARCH(1,1) = ARCH(∞), EGARCH/GJR/T-ARCH/IGARCH/GARCH-M News Impact Curve & opposite leverage sign conventions, analytical multi-step volatility forecast & GARCH-VaR vs Static-VaR backtest).
3. **`Chap 10：Matching Models.pdf`** teaches **PSM** (Rosenbaum & Rubin 1983, ROC/AUC, `psmatch2` options, covariate balance, ATT) AND **Synthetic Control Method (SCM)** (Abadie & Gardeazabal 2003; Abadie et al. 2010 California Prop 99, donor exclusion, feature scaling, Fisher in-space placebo permutation, pre-RMSPE filtering, one-sided p-value) — it does **not** teach Rosenbaum Gamma bounds or IPW/AIPW.

---

## §1. Chapter-by-Chapter Syllabus Extraction & Code Gap Audit (Chapters 9–14)

### Chapter 9 — Limited Dependent Variable Models (`Chap 9：Limited Dependent Variable-(1).pdf`, 59 pages)

#### 1.1 Exact Syllabus, Formulas, Stata Commands & Empirical Examples
- **Textbook References**: Wooldridge *Introductory Econometrics* Chap 17; Greene *Econometric Analysis* Chap 17–19.
- **Motivating Examples**: US military aid & anti-American terrorism (174 countries, 1968–2018); graduate school attendance; listing venue choice (`A股 / HK / NASDAQ` → Multinomial Logit); bond credit ratings / analyst ratings / financing pecking order (`Ordinal Logit`); regulatory penalty counts (`Poisson`); corporate dividend payout & household stock market participation (`Tobit`); low-consumption exclusion in household surveys (`Truncated Regression`).
- **Sec 2 — Binary Choice Models (pp. 13–29)**:
  - **LPM** ($y = \beta_0 + X\beta + e$): 3 structural defects emphasized — (1) fitted probabilities outside $[0,1]$; (2) inherent heteroscedasticity $\text{Var}(e|X) = p(1-p)$ invalidating classical SE; (3) constant marginal effect (cannot capture diminishing marginal effect).
  - **Logit**: $p = \Lambda(X\beta) = \frac{e^{X\beta}}{1+e^{X\beta}}$ (note slide p. 17 contains a classic typo `1-exp(Xb)` in denominator — Findex must strictly enforce `+`!), log-odds $L = \ln\frac{p}{1-p} = X\beta$, nonlinear marginal effect $\frac{\partial p}{\partial x_j} = \Lambda(X\beta)[1-\Lambda(X\beta)]\beta_j$.
  - **Probit**: $p = \Phi(X\beta)$, inverse $\Phi^{-1}(p) = X\beta$. Tail comparison (p. 27): raw $\beta$ coefficients are NOT directly comparable across Logit/Probit, though marginal effects & significance match closely in $X\beta \in [-1.2, 1.2]$; Logistic has heavier tails than Standard Normal.
  - **Latent Variable Framework (p. 29)**: $y^* = X\beta + e$, $y = \mathbf{1}[y^* > 0]$.
  - **Inference & Goodness-of-Fit (pp. 19–23)**: Asymptotic $z$-test, **Wald / LR / LM** multi-constraint tests (`test lnta=debt`), classification accuracy (`estat classification`, cutoff 0.5), **McFadden Pseudo-$R^2$** $= (\ell_{ur} - \ell_r)/|\ell_r| = 1 - \ell_{ur}/\ell_r$ (slide p. 22 example: `0.0259 = (3423.9655 - 3335.252)/3423.9655`), overall LR $\chi^2$ (`Prob > chi2`), `logit big8 lnta, robust cluster(id)`.
- **Sec 3 — Tobit Model (pp. 30–41, Tobin 1958)**:
  - Distinguishes **Corner Solution** (e.g., zero dividends, cigarette demand, non-audit fees) vs **Data Censoring** (top-coding wealth $> \$500\text{k}$).
  - Latent model: $y^* = X\beta + e,\ e \sim N(0,\sigma^2)$; $y = \max(0, y^*)$ (`ll(0)`), or right/two-sided censoring (`ll(a) ul(b)`).
  - **MLE Log-Likelihood (p. 34)**: $\sum_{y_i=0}\ln\left[1-\Phi\left(\frac{X_i\beta}{\sigma}\right)\right] + \sum_{y_i>0}\ln\left[\frac{1}{\sigma}\phi\left(\frac{y_i - X_i\beta}{\sigma}\right)\right]$.
  - **Exact 3-Way Marginal Effect Hierarchy (pp. 37–40)** — core exam focus:
    1. Latent $y^*$ (pure data censoring): $\frac{\partial E[y^*|X]}{\partial x_j} = \beta_j$.
    2. Unconditional observed $y$ (`mfx, predict(e(0,.))`): $\frac{\partial E[y|X]}{\partial x_j} = \Phi(z)\beta_j$ where $z = X\beta/\sigma$ (strictly smaller than $|\beta_j|$; similar in magnitude to naive full-sample OLS!).
    3. Conditional positive $y|y>0$ (corner solution, `mfx, predict(ystar(0,.))`): $\frac{\partial E[y|y>0, X]}{\partial x_j} = \beta_j\left[1 - \lambda(z)(z + \lambda(z))\right]$, where $\lambda(z) = \phi(z)/\Phi(z)$ is the Inverse Mills Ratio (strictly smaller than $|\beta_j|$!).
  - **Stata Example**: `MROZ.DTA` (`tobit hours nwifeinc educ exper expersq age kidslt6 kidsge6, ll(0)` vs `reg`). OLS is biased toward zero relative to $\beta$.
- **Sec 4 — Truncated Regression Model (pp. 42–49)**:
  - Unlike Tobit, observations beyond the threshold ($y \ge c$ or $y \le a$) are **completely deleted** (count unknown).
  - Conditional density $f(y|y>a) = \frac{\frac{1}{\sigma}\phi((y-X\beta)/\sigma)}{1 - \Phi((a-X\beta)/\sigma)}$; conditional mean $E[y|X, y>a] = X\beta + \sigma\lambda(\alpha)$ (or $X\beta - \sigma\lambda(\alpha)$ for upper truncation $y < c$).
  - Why you cannot run OLS with $\lambda(\alpha)$ (p. 44): $\alpha$ itself depends nonlinearly on unknown $(\beta, \sigma)$, so MLE (`truncreg`) is required!
  - **Stata Example**: `reg salary roe` vs `reg salary roe if salary<1600` (underestimates!) vs `truncreg salary roe, ul(1600)` vs `tobit salary roe, ul(1600)`.
- **Sec 5 — Multinomial Logit Model (pp. 50–57)**:
  - Additive log-ratio (`alr`) normalization against base outcome $j=0$: $\ln\frac{P(Y=j|X)}{P(Y=0|X)} = X\beta_j$; $P(Y=j|X) = \frac{\exp(X\beta_j)}{1 + \sum_{m=1}^{J-1}\exp(X\beta_m)}$.
  - **Relative Risk Ratio (`mlogit, rrr`)**: $\text{RRR}_{jk} = \exp(\beta_{jk})$; predicted probabilities via `margins`; marginal effect $\frac{\partial P_j}{\partial x_k} = P_j(\beta_{jk} - \sum_m P_m \beta_{mk})$ can have the **opposite sign** to $\beta_{jk}$!
- **Sec 6 — Endogeneity in LDV (p. 58)**: 3 structural cases (Y dummy/X continuous; Y continuous/X dummy; both dummy).

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 9)
- **Already Implemented**: `fitGLM(model: "logit" | "probit" | "ppml")` (`analytics.js:6790`) with HC1/Cluster/Two-way SE, FE dummies, McFadden Pseudo-$R^2$, LogLik/NullLogLik, AIC/BIC, Wald $\chi^2$, ROC-AUC, AME & MEM.
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] Missing `tobit` MLE estimator** (`analytics.js` + `desk-tools.js` `estimate(model:"tobit", ll?, ul?)`): Must estimate $(\hat{\beta}, \hat{\sigma})$ by Newton-Raphson / BFGS MLE, return log-likelihood, LR $\chi^2$, left/right/uncensored counts, **all 3 marginal effects** (`meLatent`, `meUnconditional`, `meConditionalPositive`) + McDonald-Moffitt intensive/extensive share + OLS attenuation comparison!
  - **[P0 — CRITICAL] Missing `truncreg` MLE estimator** (`estimate(model:"truncreg", ll?, ul?)`): Truncated normal MLE returning $(\hat{\beta}, \hat{\sigma})$, mean IMR $\bar{\lambda}$, attenuation factor $1 - \lambda(\alpha)(\alpha+\lambda(\alpha))$, and OLS-on-truncated comparison!
  - **[P0 — CRITICAL] Missing `mlogit` MLE estimator** (`estimate(model:"mlogit", baseCategory?)`): Multi-class Newton-Raphson / IRLS MLE returning per-category coefficients, **Relative Risk Ratios (`rrr = exp(beta)`)**, McFadden Pseudo-$R^2$, LR $\chi^2$, predicted probabilities at means, and exact marginal effects $\partial P_j/\partial x_k$ (flagging any sign reversal relative to $\beta_{jk}$)!
  - **[P1 — HIGH] `fitGLM` missing `lrChi2` / `lrP` & `classification` table (`estat classification`)**: `fitGLM` already computes `logLik` & `nullLogLik` (`analytics.js:7280`) — add `lrChi2 = 2*(logLik - nullLogLik)`, `lrP`, and `{ tp, fp, tn, fn, sensitivity, specificity, pcp }` at cutoff `0.5`!
  - **[P2 — MEDIUM] `ologit` (Ordered Logit)** proportional-odds MLE for credit/analyst ratings (mentioned pp. 11–12) & LPM out-of-bounds `[0,1]` count diagnostic when OLS is run on binary `y`.

---

### Chapter 10 — Matching Models: PSM & Synthetic Control (`Chap 10：Matching Models.pdf`, 61 pages)

#### 1.1 Exact Syllabus, Formulas, Stata Commands & Empirical Examples
- **Core References**: Rosenbaum & Rubin (1983); Abadie & Gardeazabal (2003); Abadie, Diamond & Hainmueller (2010); Cunningham *Causal Inference: The Mixtape* (`smoking.dta` California Prop 99).
- **Motivation (pp. 3–7)**: Infrastructure (`高铁`, `南水北调`, `电力系统`) & `大创 → 保研` involve non-random self-selection that violates DID parallel trends → motivates PSM and SCM.
- **Sec 2 — Propensity Score Matching (pp. 8–40)**:
  - Experimental (A/B test, random assignment → no selection bias) vs Observational data (confounders affect both treatment & outcome).
  - **5-Step Pipeline**: (1) Collect confounders → (2) Estimate PS via Logit (+ logit transformation of PS) → (3) Evaluate PS classifier via **Confusion Matrix, TPR/FPR, ROC Curve & AUC** (`0.85–0.95` very good, `0.7–0.85` fair, `0.5–0.7` low/stock-prediction, `0.5` random) → (4) Match records (1:1 NN with replacement; Stata **`psmatch2`** options: `outcome()`, `pscore()`, `ai(k)`, `mahalanobis()`, `caliper()`, `noreplacement`, `common`, `trim()`, `odds`, `index`, `logit`, `ties`, `ate`) → (5) Evaluate covariate balance before/after & estimate **ATT** ($\widehat{\text{ATT}} = \frac{1}{N_1}\sum_{i \in T}(Y_i - \hat{Y}_{0i})$).
  - **Empirical Example**: Titanic 3rd-class cabin survival (raw 24% vs 57%, confounded by age & gender).
- **Sec 3 — Synthetic Control Method (pp. 41–61)**:
  - **Case Study**: California Proposition 99 (1988 tobacco tax +25¢/pack); donor pool cleaned from 51 → **39 states** (excluding states that adopted competing tobacco taxes/programs — **no donor contamination**).
  - **Optimization**: Construct simplex weights $w_j \ge 0,\ \sum_j w_j = 1$ minimizing pre-intervention distance across predictors (`cigsale`, `retprice`); **mandatory feature scaling** when predictors differ in units/magnitudes (p. 48).
  - **Inference (pp. 54–60)**: **Fisher's Exact In-Space Placebo Permutation** (iteratively reassign treatment to every donor unit) → **Pre-intervention RMSPE error threshold filtering** (drop poorly fitted placebos before inference, p. 57) → **One-sided p-value** (California gap `-31` packs in 2000 beats all 34 valid placebos → `p = 0/35`!).

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 10)
- **Already Implemented**: `psmMatch` (`analytics.js:4376`: Logit PS, k-NN w/ or w/o replacement, caliper `0.2*SD(logit PS)`, common support, exact strata, SMD balance, Rubin's B/R, ATT); `entropyBalance` (`analytics.js:4541`); `synthControl` (`analytics.js:6499`: simplex weights, pre/post RMSPE, MSPE ratio, in-space placebo test).
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] `psmMatch` missing First-Stage ROC-AUC, Common-Support Overlap Stats & ATE (`ate: true`)**: Chap 10 devotes 9 slides to PS ROC/AUC & overlap diagnostics, yet `psmMatch` only returns `logitPseudoR2` (`analytics.js:4525`)! Must add `psRocAuc`, `psOverlap: { treatedMin, treatedMax, controlMin, controlMax, commonMin, commonMax, offSupportTreated, offSupportControl }`, and optional `estimand: "att" | "ate"` (plus `mahalanobis` distance matching option for `psmatch2 ..., mahalanobis()`).
  - **[P0 — CRITICAL] `synthControl` missing Pre-RMSPE Placebo Filter, Feature Standardization & One-Sided Gap P-Value**: Add `standardize: true` (z-score scaling of predictors `cigsale`/`retprice` per p. 48), `preRmspeFilterRatio = 2` or `5` (dropping placebos with $\text{preRMSPE}_j > k \cdot \text{preRMSPE}_{\text{treated}}$ per p. 57), and return BOTH `mspeRatioPValue` (filtered & unfiltered) AND `oneSidedGapPValue` (per p. 60)!

---

### Chapter 11 — MLE, PCA, Value-at-Risk & Multivariate GARCH (`Chap 11：GMM - only.pptx`, 38 slides)

#### 1.1 Exact Syllabus, Formulas & Diagnostics (Confirmed via Slide XML + SmartArt `data1–4.xml`)
- **Sec 1 — Maximum Likelihood Estimation (Slides 3–14)**:
  - Likelihood function $L(\theta)$, log-likelihood $\ell(\theta)$, score $S(\theta) = \partial\ell/\partial\theta = 0$, **Fisher Information Matrix** $I(\theta) = -E[\partial^2\ell/\partial\theta\partial\theta']$, asymptotic normality $\sqrt{n}(\hat{\theta}-\theta_0) \xrightarrow{d} N(0, I_1(\theta_0)^{-1})$ achieving Cramér-Rao efficiency.
  - **Multi-Constraint Hypothesis Tests (Slides 10–13)**:
    - **Wald Test** (horizontal distance; needs **unrestricted** MLE only): $W = (R\hat{\theta}-r)'[R\hat{V}(\hat{\theta})R']^{-1}(R\hat{\theta}-r) \xrightarrow{d} \chi^2(q)$.
    - **Likelihood Ratio (LR) Test** (vertical height; needs **both** restricted & unrestricted): $LR = 2[\ell(\hat{\theta}_{UR}) - \ell(\hat{\theta}_R)] \xrightarrow{d} \chi^2(q)$ (invariant to nonlinear reparameterization!).
    - **Lagrange Multiplier / Score (LM) Test** (slope at restricted point; needs **restricted** MLE only — ideal when relaxing $H_0$ is complex e.g. heteroscedasticity/serial correlation/non-normality): $LM = S(\tilde{\theta}_R)' I(\tilde{\theta}_R)^{-1} S(\tilde{\theta}_R) \xrightarrow{d} \chi^2(q)$.
    - Asymptotically equivalent under $H_0$, but can differ materially in finite samples!
- **Sec 2 — Principal Component Analysis / PCA (Slides 16–31)**:
  - Equivalent objectives: maximize projected variance $\max_{\|w\|=1} w'\Sigma w$ $\iff$ minimize squared orthogonal projection error.
  - Solved via eigen-decomposition of Covariance/Correlation matrix or **SVD** ($X = UDV'$).
  - **Suitability Pre-Tests (Slide 27)**:
    - **Bartlett's Test of Sphericity**: $H_0: R = I_p$; $\chi^2 = -\left[N - 1 - \frac{2p+5}{6}\right]\ln|R| \sim \chi^2(p(p-1)/2)$.
    - **Kaiser-Meyer-Olkin (KMO)**: $\text{KMO} = \frac{\sum_{i\ne j} r_{ij}^2}{\sum_{i\ne j} r_{ij}^2 + \sum_{i\ne j} p_{ij}^2}$ where $p_{ij}$ are partial correlations from $R^{-1}$. Thresholds: `>0.9` very suitable, `0.8` suitable, `0.7` fair, `0.6` mediocre, `<0.5` unacceptable.
  - **Economics Composite Index Workflow (Slides 25–31, e.g., Enterprise Innovation Index)**:
    1. Standardize variables & compute correlation matrix $R$ + check KMO & Bartlett.
    2. Extract loadings & eigenvalues; retain PCs using **eigenvalue > 1** (Kaiser) and **cumulative variance ≥ 80%**.
    3. Compute component scores $F_1, \dots, F_m$.
    4. Construct composite index weighting each retained PC by its share of extracted cumulative variance: $I = \sum_{k=1}^m \frac{\lambda_k}{\sum_{j=1}^m \lambda_j} F_k$.
- **Sec 3 — Value-at-Risk & GARCH-VaR (Slides 33–37)**:
  - Conditional loss distribution quantile: 5% VaR (95% confidence) = worst 5% threshold; forecasting VaR by combining conditional mean + GARCH conditional standard deviation $\hat{\sigma}_{t+1}$ + distribution quantile.
- **Sec 4 — Multivariate GARCH / MGARCH (Slide 38)**:
  - Dynamic conditional covariance matrix $H_t = \text{Cov}(r_t|\mathcal{F}_{t-1})$ across multiple assets (`Stata mgarch`), enabling time-varying portfolio variance and crisis correlation spikes.

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 11)
- **Already Implemented**: `jacobiEigenSymmetric` (internal helper in `analytics.js`); `garch11` returns 1-day Normal `var1d95Pct` & `var1d99Pct`; `fitGLM` computes `waldChi2` and `logLik`/`nullLogLik`.
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] Missing `pca` Engine (`analytics.js` `pcaAnalysis` + `desk-tools.js` `describe` or `robustness(kind:"pca")`)**: Reuse existing `jacobiEigenSymmetric` to compute standardized correlation matrix $R$, **exact Bartlett's Sphericity $\chi^2$/df/p**, **exact KMO (overall + per-variable MSA)** via $R^{-1}$, eigenvalues, variance shares, cumulative shares, factor loadings, retained PC count (Kaiser $>1$ & $\ge 80\%$), **variance-contribution-weighted composite index**, and optional `saveAs` new column/table!
  - **[P1 — HIGH] Missing Unified Wald / LR / LM Triple Test Helper**: Add `lrChi2`/`lrP` and restricted-score `lmChi2`/`lmP` alongside `waldChi2` in `fitGLM` (and expose a clean `mle_tests` calculator/routine so Findex never hand-computes Wald/LR/LM!).
  - **[P1 — HIGH] Missing `mgarch` (2-Step DCC(1,1)-GARCH) & GARCH-VaR Backtester**: Estimate univariate GARCH(1,1) per asset + DCC(1,1) recursion $Q_t = (1-a-b)\bar{Q} + a z_{t-1}z_{t-1}' + b Q_{t-1}$ returning dynamic correlations $\rho_{ij,t}$, portfolio conditional vol, and **GARCH-VaR vs Static-Vol VaR backtest** (breach count, breach rate, max consecutive breaches, high-vol breach rate, Kupiec POF $\chi^2(1)$)!

---

### Chapter 12 — Time Series Models 1 (`Chap 12：Time Series Model 1.pptx`, 62 slides + 7 Interactive HTML Modules)

#### 1.1 Exact Syllabus, Formulas & Diagnostics
- **Sec 1 — Why Time Series Breaks OLS (Slides 7–10, Module 01)**:
  - Time series violates **Assumption 2 (random sampling / i.i.d.)**; OLS remains unbiased/consistent under contemporaneous exogeneity + weak dependence, **NOT BLUE**, and standard errors/$t$/$F$ are invalid under serial correlation.
  - **Exact Long-Run Variance Inflation Formula (Module 01)**: When $x_t$ has AR(1) persistence $\rho_m$ and error $u_t$ has AR(1) persistence $\rho_u$, the variance of $\hat{\beta}_{OLS}$ is inflated by $\approx \frac{1 + \rho_m\rho_u}{1 - \rho_m\rho_u}$! **Crucial subtlety**: if $\rho_m = 0$ (uncorrelated regressor), error serial correlation does NOT inflate OLS $t$-stats!
  - **Remedies**: **Newey-West HAC** (`L = ⌊4(T/100)^(2/9)⌋`), **GLS (Cochrane-Orcutt / Prais-Winsten)**, AR/ARMA error modeling, GMM.
- **Sec 2 — Decomposition & Stationarity (Slides 11–29, Modules 02–03)**:
  - Periodicity, Cycles (Fourier/trigonometric — warning against data-mining without economic mechanism e.g. hog cycle vs election cycle!), **Seasonality** (Mauna Loa CO2; seasonal dummy regression — **must omit 1 baseline season** to avoid dummy variable trap; slope $t$-tests test difference from omitted baseline, NOT from zero!).
  - **Weak vs Strict Stationarity** ($E[y_t]=\mu,\ \text{Var}(y_t)=\sigma^2 < \infty,\ \text{Cov}(y_t,y_{t-k})=\gamma_k$); for Gaussian processes, weak $\iff$ strong. Economic intuition (mean-reverting interest rates vs random-walk stock prices).
  - Trend, Drift, **Random Walk** (pure vs with drift), **Granger & Newbold Spurious Regression** (two independent random walks give $R^2 \approx 0.25$ and ~80% spurious 5% $t$-rejections; $I(1)$ on $I(0)$ does NOT).
- **Sec 3 — AR(p) Models (Slides 30–56, Modules 04–05)**:
  - Difference equations & characteristic roots: stationarity iff all roots $|\lambda_i| < 1$ (equivalently inverse roots outside unit circle).
  - **Complex Conjugate Roots → Endogenous Cycles**: Classic **US GNP AR(3)** example (Slide 41): real root `-0.52` + complex conjugate pair yielding cycle length **`10.83` quarters** ($\text{period} = 2\pi/\theta$, coefficients $\phi_1 = 2r\cos\theta + \lambda_1,\ \phi_2 = -(r^2 + 2r\cos\theta\,\lambda_1),\ \phi_3 = \lambda_1 r^2$).
  - Negative $\phi_1 \in (-1,0)$ oscillates while mean-reverting (no smooth persistence); positive $\phi_1 \in (0,1)$ decays monotonically with half-life $\ln(0.5)/\ln(\phi_1)$.
  - Estimation: OLS = conditional MLE under normality; **ADF Unit Root Test** ($H_0$: unit root/non-stationary; $p \le 0.05$ rejects $H_0$ → stationary; low power when $\phi$ is close to 1!).
  - **Order Selection**: $\text{AIC} = -2\ln\hat{L} + 2k$ vs $\text{BIC} = -2\ln\hat{L} + k\ln T$ (BIC penalizes harder → more parsimonious).
  - **Multi-Step Forecast**: AR(1) $\hat{y}_{T+h} = \mu + \phi^h(y_T - \mu)$, forecast error variance $\sigma^2\frac{1-\phi^{2h}}{1-\phi^2}$ grows monotonically with $h$ toward unconditional variance $\sigma^2/(1-\phi^2)$!
- **Sec 4 — MA(q) Models & Invertibility (Slides 57–62, Module 06)**:
  - Always stationary; finite memory ($q$ lags); MA(1) variance $\sigma^2(1+\theta^2)$, $\rho_1 = \theta/(1+\theta^2)$, $\rho_k = 0\ (k>1)$.
  - **Invertibility Duality**: $\theta$ and $1/\theta$ yield the **exact same ACF $\rho_1$**! Requiring $|\theta| < 1$ ensures convergent AR($\infty$) representation $\varepsilon_t = \sum_{j=0}^\infty (-\theta)^j(y_{t-j}-\mu)$ and unique identification (directly linked to GARCH!). Conditional MLE ($\varepsilon_0 = 0$) vs exact MLE.

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 12)
- **Already Implemented**: `timeSeriesAnalysis` (`analytics.js:2533`: OLS/HC1/Newey-West HAC, DW, lag-1 autocorr, Ljung-Box $Q$, ARCH-LM, ADF, Granger — **BUT requires explanatory variable `x`!**).
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] Univariate Time Series Diagnostic Engine (`acf`, `pacf` via Durbin-Levinson, `±1.96/√T` bands, Ljung-Box $Q$, ADF across `nc`/`c`/`ct` specs)** without requiring a regressor `x`!
  - **[P0 — CRITICAL] Univariate `arima` / `arma` / `ar` / `ma` Estimator + Characteristic Root / Cycle Period Solver + Multi-Step Forecast Fan**: Must support `ar(p)`, `ma(q)`, `arma(p,q)`, `arima(p,d,q)` via conditional MLE / CSS, return AR characteristic roots + complex-root cycle period ($2\pi/\theta$), invertibility check ($|\theta|<1$), half-life, AIC/BIC grid, residual Ljung-Box white-noise test, and $h$-step point forecasts + expanding 95% confidence bands!
  - **[P1 — HIGH] GLS AR(1) Estimator (Prais-Winsten / Cochrane-Orcutt)** in `timeseries` / `estimate` as the finite-sample complement to Newey-West HAC!

---

### Chapter 13 — Time Series Models 2 (`Chap 13：Time Series Model 2.pptx`, 79 slides + 7 Interactive HTML Modules)

#### 1.1 Exact Syllabus, Formulas & Empirical Cases
- **Sec 1 — ARMA(p,q), Trend Diagnosis, ARIMA(p,d,q) & Box-Jenkins Workflow (Slides 3–27, Modules 01–04)**:
  - **ARMA(p,q) Properties**: Stationarity & unconditional mean depend solely on AR($p$); variance $\sigma^2\sum_{j=0}^\infty \psi_j^2$ via MA($\infty$) Wold weights ($\psi_0=1, \psi_1 = \phi+\theta, \psi_j = \phi^{j-1}(\phi+\theta)$ for ARMA(1,1)); **Yule-Walker recursion holds strictly for $k > q$** ($\rho_k = \phi\rho_{k-1}$ for $k>1$ in ARMA(1,1)), while **$k \le q$ breaks Yule-Walker**!
  - **Critical 2-Step Trend Diagnosis Rule (Slide 7, `export` data, Module 02)** — order CANNOT be reversed:
    1. **Step 1 (Log or not?)**: Check `corr(groupMean, groupSD)` (variance vs *mean*, NOT variance vs time!). Proportional shocks (exports, nominal GDP, stock prices) → **take `log` first**; additive shocks (interest rates, yields, unemployment) → do NOT take log.
    2. **Step 2 (Deterministic Trend vs Stochastic Trend / Random Walk with Drift?)**: After removing time-varying mean, check whether residual variance stays constant (**deterministic trend → detrend / include `t`**) or grows with time (**random walk with drift → difference, ARIMA**).
  - **ARIMA(p,d,q) & Over-Differencing Trap (Module 03)**: Over-differencing a stationary series ($d=1$ on I(0) or $d=2$ on I(1)) generates $\Delta\varepsilon_t = \varepsilon_t - \varepsilon_{t-1}$ with exact **$\rho_1 = -0.5$**, variance **doubled ($2\sigma^2$)**, and a **non-invertible MA(1) unit root ($\theta=-1$)**! ARIMA only fixes *mean* non-stationarity, NEVER variance non-stationarity (GARCH).
  - **Box-Jenkins 5-Step Pipeline (Slides 16–27, Module 04)**: (1) Visual/log → (2) Difference + ADF → (3) **ACF/PACF cutoff vs tail-off** (AR: PACF cuts off at $p$, ACF tails off; MA: ACF cuts off at $q$, PACF tails off; ARMA: both tail off) → (4) **AIC/BIC grid + parsimony** → (5) **In-sample vs Out-of-sample (80/20 split) RMSE validation**!
- **Sec 2 — Vector Autoregression / VAR (Slides 28–79, Modules 05–07, Sims 1980)**:
  - Reduced-form VAR($p$): $y_t = c + A_1 y_{t-1} + \dots + A_p y_{t-p} + u_t,\ E[u_t u_t'] = \Sigma$. Equation-by-equation OLS = Kronecker-product system GLS because regressors are identical.
  - **Stability**: Companion matrix spectral radius $\rho(\mathbf{A}) < 1$ (mandatory prerequisite for IRF, FEVD, Granger!).
  - **Lag Selection**: AIC, BIC, **HQIC** (parameters $= k(kp+1)$ grow quadratically with $k$).
  - **Impulse Response Functions (IRF)**: VMA($\infty$) recursion $\Psi_0 = I,\ \Psi_h = \sum_{l=1}^p A_l \Psi_{h-l}$; **Cholesky Orthogonalization** ($\Sigma = PP'$) isolates orthogonal shocks **at the cost of variable-ordering sensitivity** (must test alternative orderings!); both **instantaneous & cumulative IRF** (Slide 62).
  - **Forecast Error Variance Decomposition (FEVD)**: Share of $h$-step MSE of variable $i$ driven by orthogonal shock $j$ ("short-run dominated by own shock, long-run shows cross-variable spillovers").
  - **Granger Causality** (Wiener 1956, Granger 1969, Geweke 1982): Nested $F$-test $F = \frac{(SSR_R - SSR_U)/q}{SSR_U/(n-k)} \sim F(q, n-k)$; **strict caveat**: predictive precedence $\ne$ structural causality! Parameter order check: first arg = effect, second arg = cause (Slide 63).
  - **Classworks**: (1) **China Total Export YoY Growth vs VIX** (counter-cyclical uncertainty shock); (2) **Stock Index vs Investor Sentiment VAR**.

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 13)
- **Already Implemented**: `varAnalysis` (`analytics.js:7475`: multi-eq OLS, AIC/BIC lag grid, companion `maxEigenModulus` & `isStable`, orthogonalized Cholesky IRF + bootstrap CIs, FEVD, pairwise Granger F-tests) + `cointegration` (`analytics.js:5917`: Engle-Granger MacKinnon 2010 + ECM).
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] Missing `arima` / `arma` + 2-Step Trend Diagnostic + Over-Differencing Detector + 80/20 Out-of-Sample RMSE Grid** (`analytics.js` + `desk-tools.js` `timeseries` / `robustness(kind:"arima")`).
  - **[P1 — HIGH] `varAnalysis` enhancements**: Add **HQIC** to `lagSelection`, add **`cumulativeIrf`**, add **Cholesky ordering sensitivity summary** (or optional `ordering` parameter + reduced-form IRF toggle), and add **`forecast`** ($h$-step ahead VAR point predictions per Slide 57–58)!

---

### Chapter 14 — Time Series Models 3 (`Chap 14：Time Series Model 3.pptx`, 56 slides + 7 Interactive HTML Modules)

#### 1.1 Exact Syllabus, Formulas, Papers & Diagnostics
- **Sec 1 — Volatility Taxonomy & Tail Risk (Slides 3–7, Module 01)**:
  - **Return Volatility** (SD of returns), **Idiosyncratic Volatility (IVOL)** (SD of asset-pricing model residuals), **Implied Volatility (IV)** (option-implied forward expectation e.g. VIX), **Tail Risk** (fat tails / excess kurtosis + left skewness → Normal VaR severely underestimates 99% & 99.9% extreme losses).
- **Sec 2 — Volatility Puzzles & Empirical Natural Experiment (Slides 9–30, Modules 02–03)**:
  - **Excess Volatility Puzzle** (Wachter 2013; Shiller 1981; LeRoy & Porter 1981; Campbell & Shiller 1988; Cochrane 1992; Hodrick 1992; Rietz 1988; Barro 2006): Stock return volatility far exceeds dividend volatility due to time-varying cash-flow/discount-rate expectation revisions.
  - **7 Determinants of Volatility (Slide 10)**: Past Vol (+), Turnover (+), Leverage/Debt (+), Innovation (+), Trading Cost (+) vs Profitability (−), Asset Size (−).
  - **Idiosyncratic Volatility Puzzle (Slide 11)**: Negative relation (**Ang et al. 2006**, Chen et al. 2012) vs No relation (**Bali & Cakici 2008**) vs Positive theory (**Merton 1987**, Barberis & Huang 2001, Malkiel & Xu 2002, Ewens et al. 2013).
  - **Deep Paper Case — Foucault, Sraer & Thesmar (2011, JF), *"Individual Investors and Volatility"*** (Slides 12–30):
    - Endogeneity: retail trading and IVOL have reverse causality.
    - Natural experiment: **September 25, 2000 Euronext Paris** abolition of monthly settlement market (*Règlement Mensuel*, RM) → spot market (*Marché au Comptant*, 5-day lag), raising retail speculative trading cost exclusively for RM stocks.
    - **3 Volatility Measures (Slide 17)**: `Vol1` = monthly SD of daily raw returns; `Vol2` = monthly SD of daily $(r_{it} - r_{mt})$; `Vol3` = monthly SD of daily CAPM excess-return regression residuals (true IVOL!).
    - **3 Hypotheses & Results**: (1) RM daily volatility drops **−20 bps** (~¼ of sample SD); (2) absolute return autocovariance (price reversals) decreases; (3) price impact measured by **Amihud (2002) Illiquidity Ratio** ($\text{mean}(|r_{it}|/\text{EuroVolume}_{it})$) decreases. Identification progression: Simple OLS → DID → Matching + DID!
- **Sec 3 — ARCH(1) & ARCH(q) (Slides 32–39, Module 04, Engle 1982; Chris Brooks 2002)**:
  - $\sigma_t^2 = \alpha_0 + \sum_{i=1}^q \alpha_i u_{t-i}^2$; ARCH(1) stationary iff $\alpha_1 < 1$, unconditional variance $\alpha_0/(1-\alpha_1)$, shock decay $\alpha_1^h$.
  - **Engle ARCH-LM Test (Slides 37–38)**: Save mean residuals $\hat{u}_t$ → regress $\hat{u}_t^2$ on $q$ lags → $LM = T \cdot R^2 \sim \chi^2(q)$ under $H_0: \gamma_1 = \dots = \gamma_q = 0$.
  - **3 Problems with ARCH(q) (Slide 39)**: (1) arbitrary lag $q$; (2) required $q$ very large for persistent volatility; (3) frequent violation of non-negativity $\alpha_i \ge 0$.
- **Sec 4 — GARCH Family & Volatility Forecasting (Slides 41–56, Modules 05–07)**:
  - **GARCH(1,1) = ARCH($\infty$)**: $\sigma_t^2 = \omega + \alpha u_{t-1}^2 + \beta \sigma_{t-1}^2 = \frac{\omega}{1-\beta} + \alpha\sum_{j=1}^\infty \beta^{j-1}u_{t-j}^2$ (3 parameters capture infinite geometric decay; stationary iff $\alpha+\beta < 1$; unconditional variance $\bar{\sigma}^2 = \omega/(1-\alpha-\beta)$; shock half-life $\ln(0.5)/\ln(\alpha+\beta)$; diagnostic: standardized residuals $\hat{z}_t = \hat{u}_t/\hat{\sigma}_t$ must have **no remaining ARCH effect**!).
  - **Asymmetric GARCH & Leverage Effect (Slides 46–52, Module 06)**:
    - **EGARCH(1,1,1)** (Nelson 1991): $\ln\sigma_t^2 = \omega + \alpha(|z_{t-1}| - \sqrt{2/\pi}) + \gamma z_{t-1} + \beta\ln\sigma_{t-1}^2$ — guarantees $\sigma_t^2 > 0$ unconditionally; **leverage effect $\iff \gamma < 0$**!
    - **GJR-GARCH** (Glosten, Jagannathan & Runkle 1993) / **T-ARCH(1,1,1)**: $\sigma_t^2 = \omega + \alpha u_{t-1}^2 + \gamma u_{t-1}^2 \mathbf{1}[u_{t-1}<0] + \beta \sigma_{t-1}^2$ — **leverage effect $\iff \gamma > 0$** (**OPPOSITE SIGN CONVENTION vs EGARCH!**); covariance stationarity under symmetric zero-mean $z_t$: $\alpha + \frac{1}{2}\gamma + \beta < 1$.
    - **News Impact Curve (NIC)**: Compares $\sigma_{t+1}^2(z=-2)$ vs $\sigma_{t+1}^2(z=+2)$ holding $\sigma_t = 1$.
  - **Other ARCH Extensions (Slide 53)**: **IGARCH** ($\alpha + \beta = 1$, variance unit root, permanent shock), **GARCH-M** ($y_t = \mu + \delta\sigma_t^2 + u_t$, risk-return premium), **P-ARCH** (Higgins & Bera 1992), **SA-ARCH** (Engle 1990).
  - **Multi-Step Analytical Volatility Forecast & VaR Backtest (Slides 54–56, Module 07)**:
    - $\hat{\sigma}_{T+h}^2 = \frac{\omega}{1-\alpha-\beta} + (\alpha+\beta)^{h-1}\left(\hat{\sigma}_{T+1}^2 - \frac{\omega}{1-\alpha-\beta}\right)$ ($h \ge 1$).
    - GARCH-VaR vs Static-Vol VaR backtesting (crisis breach clustering, consecutive breaches, Basel internal-model rationale).

#### 1.2 Exact Findex v5.0 Gap Analysis (Chap 14)
- **Already Implemented**: `garch11` (`analytics.js:5628`: constant/AR(1) mean, QML GARCH(1,1), numerical Hessian SE/t/p, persistence, half-life, unconditional vol, standardized residual Ljung-Box & ARCH-LM, multi-step analytical forecast, 1-day Normal 95%/99% VaR).
- **Concrete Gaps to Close in Stage 2**:
  - **[P0 — CRITICAL] Missing Asymmetric GARCH (`gjr_garch` / `tarch`, `egarch`) + `garch_m` + `igarch` + News Impact Curve (`nic`)**: Extend `garch11` (or add `garchFamily(dataset, { variant: "garch" | "gjr" | "tarch" | "egarch" | "garch_m" | "igarch" })`) returning `leverageParam`, `leverageDetected`, **explicit sign convention note**, News Impact Curve `nicRatio(-2/+2)`, and GJR stationarity check `alpha + 0.5*gamma + beta < 1`!
  - **[P1 — HIGH] Missing Volatility Triplet (`Vol1`/`Vol2`/`Vol3`) + Amihud Illiquidity + Tail Risk Skewness/Kurtosis/VaR Backtester**: Support computing `Vol1/Vol2/Vol3`, Amihud illiquidity, Normal vs Empirical 95%/99% VaR comparison, and rolling GARCH-VaR vs Static-VaR breach rate + max consecutive breach + Kupiec POF test!
  - **[P1 — HIGH] New Dedicated Skills (`desk-skills.js`) & Deterministic Audit Invariants (`desk-harness.js`)**:
    - Add `econ-ldv-matching` (Chap 9–10) & `econ-timeseries-volatility` (Chap 11–14) Tier-1/Tier-2 skill cards!
    - Add Engine 15 deterministic courseware econometrics invariants in `desk-harness.js`: (1) Tobit $|\beta| > |\partial E[Y|X]/\partial X|$ & $|\beta| > |\partial E[Y|Y>0]/\partial X|$; (2) EGARCH ($\gamma<0$) vs GJR ($\gamma>0$) leverage sign consistency; (3) ADF $H_0$ direction check (flag claiming "$p > 0.05$ proves stationary"); (4) PCA KMO/Bartlett & variance-weight sum = 100%; (5) MA invertibility $|\theta|<1$ & AR/VAR unit-root checks; (6) GARCH multi-step forecast monotonicity toward $\bar{\sigma}^2$.

---

## §2. Sixteen PhD-Qualifying-Exam & Top-Journal Referee-Grade Exam Seeds (Chapters 9–14, Q15–Q30)

> **Design Guarantee**: Every seed is **100% traced to exact chapters & slides in `./课件`**, avoids ALL out-of-syllabus methods, includes a **non-trivial identification trap or quantitative pitfall**, specifies **exact Python-verified ground-truth numbers**, and provides a **100-point rubric**.

### Chapter 9 — Limited Dependent Variable Models (3 Seeds: Q15–Q17)

#### Q15 — Binary Choice: Logit vs Probit Scale/Tail Divergence, Exact LR Test & Imbalanced Classification Trap
- **Courseware Trace**: `Chap 9：Limited Dependent Variable-(1).pdf` pp. 13–29 (`LPM`, `Logit`, `Probit`, `big8` auditor choice, `estat classification`, McFadden Pseudo-$R^2$, LR $\chi^2$).
- **Prompt Seed**:
  A corporate governance study models whether an A-share firm hires a top-tier auditor (`big8 = 1`) as a function of firm size (`lnta`) and leverage (`debt`), comparing LPM, Logit, and Probit (`N = 5,000`). The restricted Logit (intercept only) gives $\ell_r = -3423.9655$, and the unrestricted Logit (`lnta`, `debt`) gives $\ell_{ur} = -3335.2520$, with $\hat{\beta}_{\text{lnta}} = 0.367$.
  1. Derive analytically the three structural failures of LPM (out-of-bounds probabilities, exact heteroscedasticity $\text{Var}(e|X) = p(1-p)$, constant marginal effect) and explain why HC1 robust SE fixes inference but NOT the functional-form flaw.
  2. Compute exact **McFadden Pseudo-$R^2$**, the overall **Likelihood Ratio statistic $LR$** ($\text{df} = 2$) and its $p$-value, and explain why a `0.0259` Pseudo-$R^2$ can coexist with overwhelming joint statistical significance.
  3. **Tail & Scale Trap**: A student claims *"Logit and Probit give identical probabilities everywhere, so at $X\beta = -2.5$ both predict the same probability."* Evaluate $\Lambda(-2.5)$ vs $\Phi(-2.5)$ (raw index) AND compare after matching variance scale ($\sigma_{\text{logistic}} = \pi/\sqrt{3} \approx 1.8138$). Compute the Logit marginal effect of `lnta` ($\hat{\beta}=0.367$) at $X\beta = 0$ vs $X\beta = -2.5$, proving diminishing marginal effects.
  4. **Classification Trap**: In a financial fraud detection sample with 5% fraud (`y=1`, 95% `y=0`), a model achieves **95.0% `estat classification` accuracy** by predicting `0` for every firm. Diagnose why Percent Correctly Predicted (PCP) fails under class imbalance and specify exact Sensitivity (TPR), Specificity (TNR), and ROC-AUC remedies.
- **Exact Ground Truth (Python Verified)**:
  - $\text{Pseudo-}R^2 = 1 - \frac{-3335.2520}{-3423.9655} = \mathbf{0.025910}$ (`2.59%`).
  - $LR = 2(-3335.2520 - (-3423.9655)) = \mathbf{177.4270} \sim \chi^2(2)$, $p = \mathbf{2.97 \times 10^{-39}} < 0.0001$.
  - At raw $X\beta = -2.5$: $\Lambda(-2.5) = \mathbf{0.075858}$ vs $\Phi(-2.5) = \mathbf{0.006210}$ (**12.22×** discrepancy because raw Logit/Probit $\beta$ are not scale-comparable!). Under variance-matched scaling ($z = -2.5 / (\pi/\sqrt{3}) = -1.3783$), $\Phi(-1.3783) = \mathbf{0.084052}$ (showing raw $\beta_{\text{Logit}} \approx 1.6\text{–}1.81 \times \beta_{\text{Probit}}$; at even deeper tails $|z|>3$, Logistic retains strictly heavier tails!).
  - Logit $\partial p/\partial\text{lnta}$: at $X\beta = 0$: $0.367 \times 0.25 = \mathbf{0.091750}$; at $X\beta = -2.5$: $0.367 \times 0.075858 \times 0.924142 = \mathbf{0.025728}$ (drops by 72.0%!).
  - Imbalanced trivial classifier: PCP = `95.0%`, **Sensitivity (TPR) = `0.0%`**, Specificity (TNR) = `100.0%`, ROC-AUC = `0.50` (useless!).
- **Required Tools**: `calculate` / `run_script` (and `estimate(model:"logit"|"probit")` if paired with dataset).
- **Rubric (100 pts)**: LPM theory (20) + exact Pseudo-$R^2$/LR calculation (25) + Logit/Probit scale & tail calculation + diminishing ME (35) + classification imbalance trap (20).

#### Q16 — Tobit Model: Corner Solution vs Data Censoring, Exact 3-Way Marginal Effect & McDonald-Moffitt Decomposition
- **Courseware Trace**: `Chap 9：Limited Dependent Variable-(1).pdf` pp. 30–41 (Tobin 1958, `MROZ.DTA`, dividend payout / non-audit fees `ll(0)`, `mfx, predict(e(0,.))` vs `predict(ystar(0,.))`).
- **Prompt Seed**:
  A corporate finance study models firm cash dividend payout ratio $y \ge 0$ (40% of A-share firms pay zero dividends) using a left-censored Tobit model `tobit div_ratio roa size leverage, ll(0)`: $y^* = X\beta + e,\ e \sim N(0,\sigma^2),\ y = \max(0, y^*)$. Maximum likelihood yields $\hat{\beta}_{\text{roa}} = 0.80$ and $\hat{\sigma} = 2.0$. Consider a firm with linear index $X\hat{\beta} = 1.0$.
  1. Write the exact Tobit log-likelihood separating censored ($y_i=0$) and uncensored ($y_i>0$) observations, and prove why OLS on the full sample AND OLS restricted to dividend-payers ($y_i>0$) are both biased toward zero relative to $\beta$.
  2. Derive and compute to 4 decimal places **ALL THREE Tobit marginal effects** at $X\hat{\beta} = 1.0$: (a) latent $\partial E[y^*|X]/\partial\text{roa}$, (b) unconditional observed $\partial E[y|X]/\partial\text{roa}$ (`predict(e(0,.))`), and (c) conditional positive $\partial E[y|y>0, X]/\partial\text{roa}$ (`predict(ystar(0,.))`), verifying the exact ordering $|\beta| > |\partial E[y|X]/\partial x|$ and $|\beta| > |\partial E[y|y>0, X]/\partial x|$.
  3. Decompose the unconditional marginal effect into the **intensive margin** ($P(y>0)\cdot\frac{\partial E[y|y>0,X]}{\partial x}$) and **extensive margin** ($E[y|y>0,X]\cdot\frac{\partial P(y>0|X)}{\partial x}$) with exact percentage shares, and state clearly which marginal effect answers (i) a **corner-solution** dividend question vs (ii) a **pure top/bottom-coded data censoring** survey question (Chap 9 p. 38)!
- **Exact Ground Truth (Python Verified)**:
  - $z = X\hat{\beta}/\hat{\sigma} = 1.0/2.0 = \mathbf{0.50}$; $\Phi(0.5) = \mathbf{0.691462}$; $\phi(0.5) = \mathbf{0.352065}$; Inverse Mills Ratio $\lambda(0.5) = \phi(0.5)/\Phi(0.5) = \mathbf{0.509160}$.
  - (a) Latent: $\partial E[y^*|X]/\partial\text{roa} = \mathbf{0.8000}$ (applies to **pure data censoring**).
  - (b) Unconditional observed: $\Phi(0.5)\cdot 0.80 = \mathbf{0.553170}$ (what full-sample OLS approximates!).
  - (c) Conditional positive ($y>0$): $\beta[1 - \lambda(0.5)(0.5 + \lambda(0.5))] = 0.80 \times \mathbf{0.486175} = \mathbf{0.388940}$ (applies to **corner-solution** effect among payers; strictly smaller than `0.8000`!).
  - Conditional expectation $E[y|y>0, X] = 1.0 + 2.0(0.509160) = \mathbf{2.018321}$; $\partial P(y>0)/\partial x = (\phi(0.5)/2.0)\cdot 0.80 = \mathbf{0.140826}$.
  - Exact McDonald-Moffitt decomposition: Intensive $= 0.691462 \times 0.388940 = \mathbf{0.268937}$ (**48.62%**); Extensive $= 2.018321 \times 0.140826 = \mathbf{0.284233}$ (**51.38%**); sum $= \mathbf{0.553170}$ (exact!).
- **Diagnostic Trap**: Claiming that conditional on $y>0$, $y = y^*$ so $\partial E[y|y>0,X]/\partial x = \beta = 0.80$ (the exact trap warned against on Chap 9 p. 38!).
- **Rubric (100 pts)**: Exact Tobit MLE likelihood & OLS bias proof (25) + 3-way marginal effects exact math (35) + McDonald-Moffitt intensive/extensive split (20) + corner-solution vs data-censoring policy mapping (20).

#### Q17 — Truncated Regression IMR Non-Linearity Trap & Multinomial Logit Sign-Reversal Paradox
- **Courseware Trace**: `Chap 9：Limited Dependent Variable-(1).pdf` pp. 42–57 (`truncreg salary roe, ul(1600)` vs `tobit` vs `reg`; `mlogit`, `alr`, `rrr`, `margins`, listing venue choice `A股 / HK / NASDAQ`).
- **Prompt Seed**:
  **Part A (Upper-Truncated CEO Compensation)**: In a CEO compensation study `salary = β0 + β1·roe + u` ($u \sim N(0, \sigma^2)$), observations with `salary >= 1600` are completely deleted from the database (unknown count). Suppose true $\beta_1 = 40$, $\sigma = 400$, and at sample mean $X\beta = 1400$.
  1. Distinguish data truncation from Tobit censoring (likelihood denominator $\Phi((c-X\beta)/\sigma)$ vs mass point) and explain why an analyst CANNOT simply include the Inverse Mills Ratio $\lambda(\alpha)$ as an OLS regressor (Chap 9 p. 44).
  2. Compute exact standardized threshold $\alpha = (1600 - 1400)/400$, $\lambda(\alpha)$, the exact slope attenuation factor $1 - \lambda(\alpha)(\alpha+\lambda(\alpha))$, and the resulting observed slope $\partial E[y|y<1600, X]/\partial\text{roe}$ (showing the exact % downward bias of naive OLS!).
  **Part B (Multinomial Logit Listing Venue Choice)**: Firms choose among `A股` (base category $j=0$), `HK` ($j=1$: $\eta_{\text{HK}} = -0.5 + 0.6 x$), and `NASDAQ` ($j=2$: $\eta_{\text{US}} = -1.2 + 1.5 x$), where $x$ is overseas revenue share (standardized). Evaluate at $x = 1.5$:
  3. Compute exact **Relative Risk Ratios (`rrr`)** for HK vs A-share and NASDAQ vs A-share, and exact predicted probabilities $(P_A, P_{\text{HK}}, P_{\text{NASDAQ}})$ summing to 1.
  4. **Sign-Reversal Paradox**: Compute exact marginal effects $\partial P_j/\partial x$ for all three venues at $x = 1.5$, proving mathematically why **$\partial P_{\text{HK}}/\partial x < 0$ EVEN THOUGH $\beta_{\text{HK}} = +0.60 > 0$**!
- **Exact Ground Truth (Python Verified)**:
  - **Part A**: $\alpha = 0.50$, $\lambda(0.5) = \mathbf{0.509160}$, attenuation factor $= 1 - 0.509160(0.5 + 0.509160) = \mathbf{0.486175}$, observed slope $= 40 \times 0.486175 = \mathbf{19.4470}$ (**−51.38% downward OLS attenuation bias**!).
  - **Part B**: $\text{RRR}_{\text{HK}} = e^{0.6} = \mathbf{1.822119}$, $\text{RRR}_{\text{NASDAQ}} = e^{1.5} = \mathbf{4.481689}$. At $x=1.5$: $\eta_{\text{HK}}=0.40$, $\eta_{\text{US}}=1.05$, denominator $= 1 + e^{0.4} + e^{1.05} = 5.349488$; $P_A = \mathbf{0.186934}$, $P_{\text{HK}} = \mathbf{0.278873}$, $P_{\text{NASDAQ}} = \mathbf{0.534193}$ (sum = `1.000000`).
  - Weighted mean slope $\bar{\beta} = P_{\text{HK}}(0.6) + P_{\text{NASDAQ}}(1.5) = \mathbf{0.968613}$.
  - Exact marginal effects: $\partial P_{\text{HK}}/\partial x = 0.278873(0.6 - 0.968613) = \mathbf{-0.102796}$ (**NEGATIVE despite $\beta_{\text{HK}} > 0$!**), $\partial P_{\text{NASDAQ}}/\partial x = \mathbf{+0.283863}$, $\partial P_A/\partial x = \mathbf{-0.181067}$ (sum = `0.000000`!).
- **Rubric (100 pts)**: Truncation vs censoring + IMR OLS non-identifiability (25) + exact Part A attenuation math (25) + exact Part B RRR & probabilities (25) + sign-reversal marginal effect derivation & economic intuition (25).

---

### Chapter 10 — Matching Models: PSM & Synthetic Control (3 Seeds: Q18–Q20)

#### Q18 — PSM Selection-Bias Decomposition, Exact ROC-AUC & the Over-Prediction Positivity Paradox
- **Courseware Trace**: `Chap 10：Matching Models.pdf` pp. 8–40 (Rosenbaum & Rubin 1983, observational selection bias, ROC/AUC, `psmatch2` 1:1 NN with replacement/caliper/common support, covariate balance SMD, ATT).
- **Prompt Seed**:
  In an observational study of $N = 400$ firms testing whether green-bond certification ($D=1$) lowers financing spread reduction ($Y$, higher = better), firm size ($S \in \{0,1\}$, 200 large & 200 small) confounds selection:
  - Large firms ($S=1$, $n=200$): `160` treated ($\bar{Y}_1 = 12.0$), `40` control ($\bar{Y}_0 = 10.0$).
  - Small firms ($S=0$, $n=200$): `40` treated ($\bar{Y}_1 = 6.0$), `160` control ($\bar{Y}_0 = 4.0$).
  1. Compute the naive mean difference $\bar{Y}_1 - \bar{Y}_0$, exact propensity scores $e(S) = P(D=1|S)$, exact **1:1 NN matched ATT (with replacement)**, and the exact **selection bias** eliminated by matching.
  2. Compute exact **pre-match and post-match Standardized Mean Difference ($\text{SMD}\%$)** of $S$ and percentage bias reduction.
  3. Compute the exact **ROC-AUC** of the propensity score classifier $e(S)$ directly from concordant/tied/discordant treated-control pairs (and sketch the 3-point ROC vertices `(0,0) → (FPR,TPR) → (1,1)`).
  4. **Graduate Identification Trap**: A machine-learning student adds 25 collinear firm variables (including instruments that predict $D$ strongly but have zero effect on $Y$) to push first-stage Logit **AUC from `0.80` to `0.99`**. Explain rigorously why maximizing PS AUC is **COUNTERPRODUCTIVE** in PSM (violating common support / overlap $0 < e(X) < 1$, inflating control reuse weights/variance, and amplifying bias under unobserved confounding — Z-bias!). Also explain the bias-variance trade-off of `caliper()`, `noreplacement`, and `common` in `psmatch2`.
- **Exact Ground Truth (Python Verified)**:
  - Naive: $\bar{Y}_1 = \mathbf{10.80}$, $\bar{Y}_0 = \mathbf{5.20}$, naive difference $= \mathbf{+5.60}$ (upward selection bias $= \mathbf{+3.60}$!).
  - Propensity scores: $e(S=1) = \mathbf{0.80}$, $e(S=0) = \mathbf{0.20}$; exact 1:1 NN with-replacement $\widehat{\text{ATT}} = \frac{160}{200}(12-10) + \frac{40}{200}(6-4) = \mathbf{+2.00}$!
  - Pre-match SMD of $S$: $\frac{0.80 - 0.20}{\sqrt{(0.16+0.16)/2}} \times 100\% = \mathbf{+150.0\%}$; Post-match SMD $= \mathbf{0.0\%}$ (**100% bias reduction**).
  - Exact ROC-AUC: $(160\times 160 + 0.5\times(160\times 40 + 40\times 160))/(200\times 200) = \mathbf{0.8000}$ (ROC vertex at threshold $0.5$: $\text{FPR}=40/200=0.20,\ \text{TPR}=160/200=0.80$, trapezoid area $= 0.5(0.2)(0.8) + 0.5(0.8+1)(0.8) = 0.08 + 0.72 = \mathbf{0.8000}$!).
- **Rubric (100 pts)**: Naive vs matched ATT & bias decomposition (25) + SMD balance math (20) + exact ROC-AUC derivation (25) + AUC=0.99 overlap/positivity/Z-bias paradox & `psmatch2` options (30).

#### Q19 — Synthetic Control Method: Simplex Weighting, Donor Contamination, Feature Scaling & Pre-RMSPE Placebo Inference
- **Courseware Trace**: `Chap 10：Matching Models.pdf` pp. 41–61 (Abadie & Gardeazabal 2003; Abadie et al. 2010 California Prop 99, donor pool pruning, feature scaling p. 48, Fisher exact in-space placebo, pre-RMSPE cutoff p. 57, one-sided p-value p. 60).
- **Prompt Seed**:
  A regional fintech-tax pilot affects Region $A$ starting at $t=5$ (pre-periods $t=1..4$, post-periods $t=5,6$):
  - Treated Region $A$: pre $= [100.4,\ 104.8,\ 110.2,\ 114.6]$, post $= [90.0,\ 88.0]$.
  - Clean Donor $D_1$: pre $= [120,\ 125,\ 130,\ 135]$, post $= [140,\ 145]$.
  - Clean Donor $D_2$: pre $= [80,\ 85,\ 90,\ 95]$, post $= [100,\ 105]$.
  - **Contaminated Donor $D_3$** (quietly enacted a similar local tax at $t=5$): pre $= [100,\ 105,\ 110,\ 115]$, post $= [92,\ 90]$.
  1. **Donor Pool Contamination Trap**: Explain why keeping $D_3$ in the donor pool gives `pre-RMSPE = 0.316` with $w_3 = 1.0$, yet completely destroys causal identification (`ATT ≈ -2.0` instead of true effect — referencing California Prop 99 dropping 12 states with anti-smoking taxes!).
  2. After excluding $D_3$, solve the exact simplex synthetic control weights $(w_1, w_2)$ ($w_j \ge 0,\ w_1+w_2=1$), compute **pre-RMSPE**, **post-treatment gaps** at $t=5,6$, **ATT**, **post-RMSPE**, and the **post/pre RMSPE ratio** (and squared MSPE ratio).
  3. **Feature Scaling Distortion (p. 48)**: Suppose you add a second predictor `avg_tax_rate` measured in decimals (`0.02–0.05`) alongside `cigsale` (`80–140`) without standardizing. Show mathematically why the unscaled objective ignores `avg_tax_rate` and how standardization fixes the predictor weighting matrix $V$.
  4. **Fisher Placebo & Pre-RMSPE Filtering (pp. 54–60)**: Across 20 regions (1 treated + 19 clean donors), 4 donors have poor pre-treatment fit ($\text{preRMSPE}_j > 5 \times \text{preRMSPE}_A$) and are removed per Abadie et al. (2010). If Region $A$ has the largest post/pre RMSPE ratio among all 16 remaining regions, compute the exact Fisher permutation $p$-value and explain why the **post/pre RMSPE ratio** is more robust than raw unscaled post-period gaps!
- **Exact Ground Truth (Python Verified)**:
  - Clean simplex weights: $w_1 = \mathbf{0.50},\ w_2 = \mathbf{0.50}$ (gives synthetic pre $= [100, 105, 110, 115]$, residuals $[+0.4, -0.2, +0.2, -0.4]$).
  - $\text{pre-MSPE} = (0.16+0.04+0.04+0.16)/4 = \mathbf{0.1000}$, $\text{pre-RMSPE} = \sqrt{0.10} = \mathbf{0.316228}$.
  - Synthetic post $= [120.0,\ 125.0]$; post gaps $= \mathbf{[-30.0,\ -37.0]}$; $\widehat{\text{ATT}} = \mathbf{-33.50}$!
  - $\text{post-MSPE} = (900+1369)/2 = \mathbf{1134.50}$, $\text{post-RMSPE} = \mathbf{33.6823}$; $\text{RMSPE Ratio} = \mathbf{106.5129}$ (squared $\text{MSPE Ratio} = \mathbf{11,345.0}$).
  - Filtered Fisher $p$-value $= 1/16 = \mathbf{0.0625}$ (if $D_3$ were wrongly kept, $\widehat{\text{ATT}}$ collapses to $-2.0$ — a 94% attenuation error!).
- **Rubric (100 pts)**: Donor contamination diagnosis (20) + exact simplex weights/ATT/RMSPE ratio math (35) + feature scaling proof (20) + Fisher placebo filtering & MSPE-ratio inference (25).

#### Q20 — Hands-On Empirical Design: Non-Random Selection Breaking DID → PSM vs Synthetic Control Comparative Execution
- **Courseware Trace**: `Chap 10：Matching Models.pdf` pp. 3–7, 31, 47 + `Chap 14` pp. 23–28 (matching + DID vs SCM).
- **Prompt Seed (Hands-On Empirical Dataset Question)**:
  Given an attached synthetic panel (`T1`, 40 firms/regions × 10 years, policy at $t=6$) where treated units self-select based on pre-treatment growth trends & size (so parallel trends fails for raw DID, with true $\text{ATT} = -2.50$):
  1. Run panel structure check (`panel`) + naive OLS & unweighted DID (`estimate`) + pre-trend event-study check (`robustness(kind:"eventStudy")`), documenting exact parallel-trend violation.
  2. Execute **PSM** (`robustness(kind:"psm", caliper:0.05)`) reporting first-stage Pseudo-$R^2$ & ROC-AUC, pre/post covariate SMD% table (checking all $|\text{SMD}|<10\%$), Rubin's B/R, and matched ATT.
  3. Execute **Synthetic Control** (`robustness(kind:"synth")`) on the treated aggregate/flagship unit, reporting simplex donor weights ($\sum w_j=1$), pre/post RMSPE, MSPE ratio, and placebo $p$-value.
  4. Synthesize the identification conditions under which **PSM** (selection on observables + common support, many treated units) outperforms **SCM** (single/few aggregate treated units + time-varying factor loadings) and vice versa!
- **Required Tools**: `panel`, `estimate`, `robustness(kind:"eventStudy")`, `robustness(kind:"psm")`, `robustness(kind:"synth")`, `reg_table`.
- **Rubric (100 pts)**: Pre-trend failure proof (20) + PSM balance & ATT execution (30) + SCM weights & placebo execution (30) + methodological synthesis & assumptions comparison (20).

---

### Chapter 11 — MLE, PCA, VaR & Multivariate GARCH (3 Seeds: Q21–Q23)

#### Q21 — MLE Fisher Information Matrix, Exact Wald vs LR vs LM Tests & Wald Reparameterization Non-Invariance
- **Courseware Trace**: `Chap 11：GMM - only.pptx` Slides 3–14 (`MLE - Information Matrix`, `Wald / LR / LM` distance vs height vs slope, asymptotic equivalence vs finite-sample divergence).
- **Prompt Seed**:
  In high-frequency market microstructure, inter-trade waiting durations $x_1, \dots, x_n$ follow an Exponential distribution $f(x;\lambda) = \lambda e^{-\lambda x}\ (x>0,\ \lambda>0)$. Across $n = 100$ trades, $\sum_{i=1}^{100} x_i = 40.0$ seconds. We test $H_0: \lambda = \lambda_0 = 2.0$ trades/sec.
  1. Derive analytically the log-likelihood $\ell(\lambda)$, Score $S(\lambda)$, Fisher Information $I(\lambda)$, Cramér-Rao variance lower bound, and MLE $\hat{\lambda}_{MLE}$.
  2. Compute to 4 decimal places ALL THREE asymptotic $\chi^2(1)$ test statistics and their $p$-values: **Wald ($W_\lambda$)**, **Likelihood Ratio ($LR$)**, and **Lagrange Multiplier ($LM$)**, explaining their geometric meanings (horizontal distance, vertical height, slope at $H_0$).
  3. **PhD Reparameterization Trap**: Rewrite the exact same economic null hypothesis in terms of mean waiting time $\mu = 1/\lambda$, i.e., $H_0': \mu = 0.50$ sec ($\hat{\mu}_{MLE} = 0.40$). Recompute **Wald ($W_\mu$)** and **$LR_\mu$**! Prove mathematically why **$LR$ is strictly invariant** while **$W_\mu$ jumps from `4.0000` to `6.2500`** ($p$ drops from `0.0455` to `0.0124`), reversing a 2%-level decision purely from an algebraic rewrite!
  4. State the exact computational selection rule across Wald, LR, and LM from Chap 11 Slide 13 (when the unrestricted model is hard to estimate, e.g., ARCH/heteroscedasticity/serial correlation → prefer LM!).
- **Exact Ground Truth (Python Verified)**:
  - $\hat{\lambda}_{MLE} = 100/40 = \mathbf{2.5000}$; $I(\lambda) = n/\lambda^2 \implies I(\hat{\lambda}) = \mathbf{16.0}$, $I(\lambda_0) = \mathbf{25.0}$; $S(\lambda_0) = 100/2 - 40 = \mathbf{10.0}$.
  - $W_\lambda = (2.5 - 2.0)^2 \times 16 = \mathbf{4.0000}$ ($p = \mathbf{0.0455}$).
  - $LM = 10^2 / 25 = \mathbf{4.0000}$ ($p = \mathbf{0.0455}$).
  - $LR = 2\big[(100\ln 2.5 - 100) - (100\ln 2.0 - 80)\big] = 2(100\ln 1.25 - 20) = \mathbf{4.628710}$ ($p = \mathbf{0.031441}$).
  - Reparameterized $\mu = 1/\lambda$: $I(\hat{\mu}) = 100/0.40^2 = 625 \implies W_\mu = (0.40 - 0.50)^2 \times 625 = \mathbf{6.2500}$ ($p = \mathbf{0.012419}$), while $LR_\mu = \mathbf{4.628710}$ (strictly invariant!).
- **Rubric (100 pts)**: Score/Information/MLE derivation (25) + exact W/LR/LM computation & geometry (30) + reparameterization non-invariance proof (30) + LM computational preference rule (15).

#### Q22 — PCA Eigen-Decomposition, Exact Bartlett's Sphericity & KMO Gate, Kaiser-vs-80% Tension & Composite Financial Index
- **Courseware Trace**: `Chap 11：GMM - only.pptx` Slides 16–31 (`PCA`, `SVD`, `Enterprise Innovation Index`, `eigenvalue > 1`, `>= 80%`, `Bartlett's Test of Sphericity`, `KMO` thresholds).
- **Prompt Seed**:
  A researcher constructs an **Enterprise Innovation Index** from $p = 4$ standardized indicators (`R&D Spend`, `R&D Staff`, `Patents`, `High-Tech Revenue Share`) across $N = 200$ listed companies. The sample correlation matrix is:
  $$R = \begin{pmatrix} 1.00 & 0.80 & 0.70 & 0.40 \\ 0.80 & 1.00 & 0.65 & 0.35 \\ 0.70 & 0.65 & 1.00 & 0.30 \\ 0.40 & 0.35 & 0.30 & 1.00 \end{pmatrix}$$
  1. **Standardization Trap**: Prove why running PCA on the raw **covariance matrix** when `R&D Spend` is in RMB millions (`SD = 500`) and `High-Tech Revenue Share` is a decimal (`SD = 0.15`) causes PC1 to collapse onto `R&D Spend` alone, destroying the composite index.
  2. Compute exact $\det(R)$, **Bartlett's Sphericity statistic $\chi^2$**, degrees of freedom, and $p$-value, AND compute the exact **Kaiser-Meyer-Olkin (KMO)** statistic from the inverse correlation matrix $R^{-1}$ (classifying it on Kaiser's exact rubric!).
  3. Solve all 4 eigenvalues $(\lambda_1, \lambda_2, \lambda_3, \lambda_4)$, individual variance shares, and cumulative variance shares. Diagnose the **retention conflict** between the **Kaiser criterion ($\lambda > 1$)** vs the **80% cumulative variance rule**!
  4. Retaining 2 PCs to exceed 80% cumulative variance, compute exact **variance-contribution composite weights** $(w_1, w_2)$ summing to 1, and discuss the interpretability vs dimensionality-reduction trade-off of PCA (Slide 23).
- **Exact Ground Truth (Python Verified)**:
  - $\det(R) = \mathbf{0.146925}$; Bartlett $\chi^2 = -(200 - 1 - 13/6)\ln(0.146925) = \mathbf{377.4935}$ ($\text{df} = 6$, $p = \mathbf{1.92 \times 10^{-78}}$ → strongly rejects $R = I_4$).
  - Exact $\mathbf{KMO = 0.7603}$ (Kaiser rubric: `0.7–0.8` = middling/一般, suitable for PCA!).
  - Eigenvalues: $\lambda_1 = \mathbf{2.6583}$ (`66.46%`), $\lambda_2 = \mathbf{0.7823}$ (`19.56%`, cum **`86.01%`**), $\lambda_3 = \mathbf{0.3669}$ (`9.17%`), $\lambda_4 = \mathbf{0.1926}$ (`4.81%`).
  - **Retention Conflict**: Kaiser ($\lambda > 1$) retains only **1 PC** (`66.46% < 80%`), whereas the $\ge 80\%$ cumulative variance rule requires **2 PCs** (`86.01%`, capturing the orthogonal `High-Tech Revenue Share` dimension!).
  - Exact 2-PC composite weights: $w_1 = 2.6583/(2.6583+0.7823) = \mathbf{0.7726}$ (`77.26%`), $w_2 = \mathbf{0.2274}$ (`22.74%`).
- **Required Tools**: `run_script` (or new `pca` tool).
- **Rubric (100 pts)**: Standardization proof (15) + exact Bartlett & KMO computation (35) + eigenvalues & Kaiser-vs-80% tension (25) + exact composite weights & pros/cons critique (25).

#### Q23 — Conditional GARCH-VaR vs Static VaR Breach Explosion & Multivariate GARCH (MGARCH) Crisis Correlation Spike
- **Courseware Trace**: `Chap 11：GMM - only.pptx` Slides 33–38 (`VaR`, `GARCH and VaR`, `Multivariate GARCH`) + `Chap 14` Modules 01 & 07 (`tail-risk`, `var-backtest`).
- **Prompt Seed**:
  A 60/40 equity-credit portfolio ($w_1=0.60, w_2=0.40$, daily mean $\mu_p=0$) is monitored by a risk desk.
  - **Static / Calm Regime**: $\sigma_1 = 1.20\%$, $\sigma_2 = 0.50\%$, $\rho_{12} = 0.25$.
  - **MGARCH Crisis Regime**: Conditional volatilities spike to $\sigma_{1,t} = 2.40\%$, $\sigma_{2,t} = 0.80\%$, AND dynamic conditional correlation jumps to $\rho_{12,t} = 0.80$ (flight-to-liquidity / contagion).
  1. Compute exact portfolio daily volatility $\sigma_p$, **95% VaR**, and **99% VaR** under BOTH the Static/Calm model and the MGARCH Crisis model (assuming conditional normality $z_{0.95}=1.6449,\ z_{0.99}=2.3263$).
  2. Quantify the exact **99% VaR underestimation ratio** ($\text{VaR}_{99,\text{MGARCH}} / \text{VaR}_{99,\text{Static}}$) and decompose how much of the crisis variance jump comes from **univariate GARCH volatility surge** vs **MGARCH correlation spike** ($\rho: 0.25 \to 0.80$).
  3. **Breach Clustering Proof**: If the risk desk keeps the Static 99% VaR limit during the crisis regime, compute the **exact true daily probability of breaching the Static 99% VaR threshold** (comparing against the 1.00% nominal rate!), explaining why Basel accords mandate conditional volatility models and why normal quantiles STILL understate 99.9% tail risk under fat-tailed, left-skewed returns!
- **Exact Ground Truth (Python Verified)**:
  - Calm/Static: $\sigma_p = \mathbf{0.7940\%}$; $\text{VaR}_{95} = \mathbf{1.3060\%}$, $\text{VaR}_{99} = \mathbf{1.8471\%}$.
  - Crisis MGARCH: $\sigma_{p,t} = \mathbf{1.7068\%}$; $\text{VaR}_{95} = \mathbf{2.8075\%}$, $\text{VaR}_{99} = \mathbf{3.9707\%}$.
  - Underestimation ratio $= 3.9707/1.8471 = \mathbf{2.1497\times}$! (Holding $\rho=0.25$ with crisis vols gives $\sigma_p = 1.5471\%$; correlation jump $0.25 \to 0.80$ adds an extra `+10.3%` portfolio vol / `+21.7%` variance!).
  - **True Crisis Breach Rate of Static 99% VaR**: $P(Z > 1.8471 / 1.7068) = P(Z > 1.0822) = \mathbf{13.96\%}$ (**14× the 1.0% nominal rate**, causing severe consecutive breach clustering!).
- **Rubric (100 pts)**: Exact portfolio vol & VaR calculations (35) + vol vs correlation variance decomposition (25) + exact crisis breach probability & Basel/fat-tail critique (40).

---

### Chapter 12 — Time Series Models 1 (2 Seeds: Q24–Q25)

#### Q24 — Exact OLS Long-Run Variance Inflation Under Persistent Regressors & Seasonal Dummy Variable Trap
- **Courseware Trace**: `Chap 12：Time Series Model 1.pptx` Slides 7–20 + `Chap12` Modules 01–02 (`OLS fails`, `(1 + ρ_m·ρ_u)/(1 − ρ_m·ρ_u)`, Newey-West `L = ⌊4(T/100)^(2/9)⌋`, seasonal dummy trap).
- **Prompt Seed**:
  **Part A (Why Time-Series OLS Breaks Inference)**: An analyst estimates CAPM/factor exposure $R_{i,t} = \alpha + \beta X_t + u_t$ over $T = 250$ trading days where both the factor $X_t = \rho_m X_{t-1} + v_t$ ($\rho_m = 0.70$) and residual $u_t = \rho_u u_{t-1} + \varepsilon_t$ ($\rho_u = 0.80$) follow stationary AR(1) processes (with $v_t \perp \varepsilon_s$).
  1. Prove why $\hat{\beta}_{OLS}$ remains **consistent** (yet NOT BLUE) while classical OLS standard errors are severely downward-biased by the long-run variance factor $\text{LRV}/\sigma^2 \approx \frac{1 + \rho_m\rho_u}{1 - \rho_m\rho_u}$.
  2. Compute the exact variance inflation factor, exact SE inflation factor, the distorted naive $t_{OLS}$ when true $t_{HAC} = 1.40$ (insignificant at 5%), the **exact true Type-I error rate** of a nominal 5% two-sided naive OLS test, and the Newey-West rule-of-thumb bandwidth $L = \lfloor 4(T/100)^{2/9} \rfloor$.
  3. **Critical Edge Case (Module 01)**: Explain what happens to the variance inflation factor when $\rho_m = 0$ (even if $\rho_u = 0.90$!), proving why *both* regressor persistence and error serial correlation are required to distort OLS $t$-statistics!
  **Part B (Seasonal Dummy Trap & Interpretation, Slides 19–20)**:
  4. In quarterly revenue regression $y_t = \beta_0 + \beta_1 t + \gamma_2 S_{2,t} + \gamma_3 S_{3,t} + \gamma_4 S_{4,t} + u_t$ (omitting Q1), prove why including all 4 dummies causes exact singularity ($X'X$ non-invertible), prove that switching the omitted base from Q1 to Q4 leaves $\hat{y}_t$ and $R^2$ strictly invariant while shifting $\hat{\beta}_0$ and $\hat{\gamma}_j$, and explain what $H_0: \gamma_4 = 0$ actually tests!
- **Exact Ground Truth (Python Verified)**:
  - LRV factor $= (1 + 0.56)/(1 - 0.56) = 1.56/0.44 = \mathbf{3.545455}$; SE inflation $= \sqrt{3.545455} = \mathbf{1.882938\times}$.
  - Distorted naive $t_{OLS} = 1.40 \times 1.882938 = \mathbf{2.6361}$ (spurious $p < 0.01$!!).
  - True 5% Type-I error $= 2\Phi(-1.959964 / 1.882938) = \mathbf{29.79\%}$ (nearly 6× nominal!).
  - Newey-West bandwidth $L = \lfloor 4 \times 2.5^{2/9} \rfloor = \lfloor 4.903 \rfloor = \mathbf{4}$.
  - When $\rho_m = 0$: factor $= (1+0)/(1-0) = \mathbf{1.0000}$ (zero asymptotic inflation!).
- **Rubric (100 pts)**: Consistency vs BLUE & LRV proof (25) + exact numerical inflation/size/$L$ math (35) + $\rho_m=0$ edge-case proof (15) + seasonal dummy singularity & invariance proof (25).

#### Q25 — AR(3) Complex-Root Business Cycle Dynamics, Multi-Step Forecast Fan & MA(1) Invertibility Duality
- **Courseware Trace**: `Chap 12：Time Series Model 1.pptx` Slides 31–62 + `Chap12` Modules 04–06 (US GNP AR(3) `10.83` quarters, AR(1) negative $\phi$, closed-form forecast error variance, MA(1) $\theta$ vs $1/\theta$ duality).
- **Prompt Seed**:
  **Part A (AR(3) Characteristic Roots & Cycle Periodicity)**: Matching the US GNP example in Chap 12 Slide 41, a stationary AR(3) macroeconomic growth process has characteristic roots: one real root $\lambda_1 = -0.52$ and one complex conjugate pair $r e^{\pm i\theta}$ with modulus $r = 0.75$ and cycle period $P = 10.83$ quarters.
  1. Derive exact AR(3) coefficients $(\phi_1, \phi_2, \phi_3)$ from $(1 - \lambda_1 L)(1 - r e^{i\theta}L)(1 - r e^{-i\theta}L) = 1 - \phi_1 L - \phi_2 L^2 - \phi_3 L^3$, confirm stationarity ($|\lambda_i| < 1$), and compute the **oscillation half-life** $\ln(0.5)/\ln(r)$.
  2. Contrast an AR(1) with $\phi = +0.85$ vs $\phi = -0.60$ ($\sigma^2 = 1.0$): compute exact 1-step, 5-step, and $\infty$-step forecast error variances for $\phi = +0.85$, explaining why widening forecast intervals reflect honest uncertainty rather than model breakdown, and explain why $\phi = -0.60$ exhibits damped alternating oscillation rather than smooth persistence.
  **Part B (MA(1) Invertibility & Identification Duality)**:
  3. Prove that two different MA(1) processes, $y_t = \varepsilon_t + 0.5\varepsilon_{t-1}$ and $y_t = \tilde{\varepsilon}_t + 2.0\tilde{\varepsilon}_{t-1}$, produce the **exact same autocorrelation function** ($\rho_1 = 0.4000,\ \rho_k = 0\ \forall k \ge 2$).
  4. Derive the AR($\infty$) expansion $\varepsilon_t = \sum_{j=0}^\infty (-\theta)^j y_{t-j}$ for both models, proving why $|\theta| < 1$ (**invertibility**) is essential for unique identification and conditional MLE stability!
- **Exact Ground Truth (Python Verified)**:
  - $\theta = 2\pi / 10.83 = \mathbf{0.580165}\text{ rad}$; $\cos\theta = 0.836371$.
  - $\phi_1 = 2(0.75)(0.836371) + (-0.52) = \mathbf{0.734558}$; $\phi_2 = -(0.75^2 + 2(0.75)(0.836371)(-0.52)) = \mathbf{0.089870}$; $\phi_3 = (-0.52)(0.75^2) = \mathbf{-0.292500}$.
  - Oscillation half-life $= \ln(0.5)/\ln(0.75) = \mathbf{2.4094}$ quarters.
  - AR(1) $\phi = 0.85$ FEV: $h=1 \implies \mathbf{1.0000}$; $h=5 \implies (1-0.85^{10})/(1-0.85^2) = \mathbf{2.894146}$; $h=\infty \implies 1/(1-0.85^2) = \mathbf{3.603604}$.
  - MA(1): $\rho_1(0.5) = 0.5/1.25 = \mathbf{0.4000}$ and $\rho_1(2.0) = 2.0/5.0 = \mathbf{0.4000}$ (identical!). For $\theta=2.0$, AR($\infty$) weights $(-2)^j$ diverge exponentially!
- **Rubric (100 pts)**: Exact AR(3) coefficient & half-life derivation (35) + AR(1) forecast variance fan & negative-$\phi$ behavior (25) + MA(1) $\theta$ vs $1/\theta$ ACF proof (20) + invertibility AR($\infty$) convergence & identification role (20).

---

### Chapter 13 — Time Series Models 2 (3 Seeds: Q26–Q28)

#### Q26 — Two-Step Trend Diagnosis Order Trap, Over-Differencing MA(1) Unit Root & Spurious Regression
- **Courseware Trace**: `Chap 13：Time Series Model 2.pptx` Slides 7–9 + `Chap13` Modules 02–03 (`export` data, `det-vs-rw`, `over-differencing`) + `Chap12` Module 03 (`ADF`, `spurious-regression`).
- **Prompt Seed**:
  A macroeconomist analyzes 30 years of monthly China export value (`export_t`, growing 40× with visibly widening dollar swings) and blindly applies $d=2$ differencing on raw levels, then regresses raw `log(export_t)` on an independent random-walk index `log(equity_t)`.
  1. **Order-of-Operations Proof (Chap 13 Slide 7)**: Prove mathematically why checking variance-vs-time *before* taking logarithms misclassifies a **log-linear deterministic trend** ($\ln Y_t = a + bt + u_t,\ u_t \sim \text{iid}(0,\sigma^2)$) as a stochastic trend, since $\text{SD}(Y_t) \approx \sigma\cdot E[Y_t]$ grows exponentially with the mean! State the exact 2-step diagnostic rule (Step 1: `corr(groupMean, groupSD)` → log; Step 2: detrended residual variance vs time + ADF → detrend vs difference).
  2. **Over-Differencing Proof (Module 03)**: Suppose a series is already stationary white noise $x_t = \varepsilon_t \sim \text{WN}(0, \sigma^2)$ (or an I(1) random walk differenced twice, $d=2$). Compute the exact variance, exact lag-1 autocorrelation $\rho_1$, and exact MA(1) root of $w_t = \Delta x_t = \varepsilon_t - \varepsilon_{t-1}$, proving that over-differencing **doubles variance ($2\sigma^2$)**, induces **$\rho_1 = -0.5000$**, and injects a **non-invertible MA(1) unit root ($\theta = -1$)**!
  3. **ADF Low-Power & Null-Reversal Trap**: A junior analyst runs ADF on a persistent interest rate ($\phi = 0.96, T = 100$), gets `ADF = -2.10` ($p = 0.24 > 0.05$), and writes *"ADF proves the interest rate is a random walk."* Refute this rigorously (null hypothesis direction, finite-sample low power near unit root, role of economic theory).
  4. **Spurious Regression vs Cointegration**: Contrast regressing (i) two independent $I(1)$ random walks (Granger-Newbold spurious $R^2$ & $|t| \to \infty$), (ii) $I(1)$ on $I(0)$ vs $I(0)$ on $I(1)$, and (iii) two **cointegrated** $I(1)$ series (stationary error $\hat{u}_t \sim I(0)$ → super-consistent long-run relation + ECM!).
- **Exact Ground Truth (Python Verified)**:
  - Over-differenced $w_t = \varepsilon_t - \varepsilon_{t-1}$: $\text{Var}(w_t) = \mathbf{2\sigma^2}$ (100% variance inflation!), $\gamma_1 = -\sigma^2 \implies \rho_1 = -\sigma^2 / (2\sigma^2) = \mathbf{-0.5000}$, $\rho_k = 0\ (k \ge 2)$, MA(1) parameter $\theta = \mathbf{-1.0}$ (non-invertible unit root on unit circle!).
  - Exact ADF 5% asymptotic critical value (with constant, no trend): **`-2.86`** (`1% = -3.43`, `10% = -2.57`).
- **Rubric (100 pts)**: 2-step log-then-detrend-vs-difference proof (30) + exact over-differencing $\rho_1=-0.5$/$2\sigma^2$/non-invertible proof (30) + ADF power/null-direction critique (20) + spurious regression vs cointegration taxonomy (20).

#### Q27 — ARMA(1,1) Yule-Walker Break at $k \le q$, $\psi$-Weight Forecast Variance & Box-Jenkins AIC/BIC vs Out-of-Sample RMSE
- **Courseware Trace**: `Chap 13：Time Series Model 2.pptx` Slides 3–27 + `Chap13` Modules 01 & 04 (`ARMA`, `Yule-Walker`, `psi-weights`, `ACF/PACF`, `AIC/BIC`, `in/out-of-sample RMSE`).
- **Prompt Seed**:
  Consider the stationary, invertible ARMA(1,1) process $y_t = 0.4 + 0.7 y_{t-1} + \varepsilon_t + 0.5 \varepsilon_{t-1}$ with $\varepsilon_t \sim \text{WN}(0, \sigma^2 = 1.0)$.
  1. Compute exact unconditional mean $\mu$, exact MA($\infty$) Wold weights $(\psi_0, \psi_1, \psi_2, \psi_3)$, and exact unconditional variance $\gamma_0 = \sigma^2\sum_{j=0}^\infty \psi_j^2$.
  2. Compute exact lag-1, lag-2, and lag-3 autocorrelations $(\rho_1, \rho_2, \rho_3)$. Prove explicitly that **Yule-Walker fails at $k = 1 \le q$** ($\rho_1 \ne \phi\rho_0 = 0.70$) yet **holds strictly for all $k > q$** ($\rho_2 = 0.7\rho_1$, $\rho_3 = 0.7\rho_2$)!
  3. Compute exact 1-step and 3-step ahead forecast error variances ($\text{FEV}_1,\ \text{FEV}_3$) using $\sigma^2\sum_{j=0}^{h-1}\psi_j^2$.
  4. **Box-Jenkins & Overfitting Trap**: Explain why fitting AR(1) to ARMA(1,1) data fails residual Ljung-Box white-noise diagnostics, summarize the exact ACF/PACF cutoff vs tail-off signature table (`AR(p)` / `MA(q)` / `ARMA(p,q)` / `WN`), prove mathematically why BIC penalizes extra parameters more strictly than AIC whenever $T \ge 8$ ($\ln T > 2$), and explain why Step 5 (80/20 out-of-sample RMSE) overrides in-sample RMSE!
- **Exact Ground Truth (Python Verified)**:
  - $\mu = 0.4/(1-0.7) = \mathbf{1.333333}$.
  - Wold weights: $\psi_0 = \mathbf{1.0}$, $\psi_1 = 0.7 + 0.5 = \mathbf{1.20}$, $\psi_2 = 0.7(1.2) = \mathbf{0.84}$, $\psi_3 = 0.7(0.84) = \mathbf{0.588}$.
  - $\gamma_0 = \frac{1 + 2(0.7)(0.5) + 0.25}{1 - 0.49} = \frac{1.95}{0.51} = \mathbf{3.823529}$; $\gamma_1 = \frac{(1.2)(1.35)}{0.51} = \mathbf{3.176471}$.
  - $\rho_1 = \gamma_1/\gamma_0 = \mathbf{0.830769}$ ($\ne 0.70$!); $\rho_2 = 0.7 \times 0.830769 = \mathbf{0.581538}$; $\rho_3 = 0.7 \times 0.581538 = \mathbf{0.407077}$.
  - $\text{FEV}_1 = \mathbf{1.0000}$; $\text{FEV}_3 = 1.0^2 + 1.2^2 + 0.84^2 = 1 + 1.44 + 0.7056 = \mathbf{3.1456}$.
- **Rubric (100 pts)**: Exact $\mu$, $\psi_j$, $\gamma_0$ (30) + exact $\rho_1,\rho_2,\rho_3$ & Yule-Walker break proof (30) + exact $\text{FEV}_1/\text{FEV}_3$ (15) + Box-Jenkins ACF/PACF + AIC/BIC ($\ln T > 2$) + out-of-sample RMSE (25).

#### Q28 — Bivariate VAR(1) Stability, Cholesky IRF Ordering Sensitivity, FEVD & Granger Causality F-Test
- **Courseware Trace**: `Chap 13：Time Series Model 2.pptx` Slides 28–79 + `Chap13` Modules 05–07 (`VAR`, `companion eigenvalues`, `Cholesky IRF`, `cumulative IRF`, `FEVD`, `Granger F-test`, `China Export vs VIX`).
- **Prompt Seed**:
  A bivariate stationary VAR(1) models $y_t = [\text{VIX}_t,\ \text{Export}_t]'$ with estimated transition matrix and contemporaneous residual covariance:
  $$A_1 = \begin{pmatrix} 0.70 & -0.10 \\ -0.40 & 0.50 \end{pmatrix}, \qquad \Sigma = \begin{pmatrix} 4.00 & -1.80 \\ -1.80 & 2.25 \end{pmatrix}$$
  1. Compute exact eigenvalues of $A_1$ and its spectral radius $\rho(A_1)$, confirming whether the VAR(1) is covariance-stationary (and explaining why IRF & FEVD fail if $\rho(A_1) \ge 1$).
  2. **Cholesky Ordering Sensitivity Proof**: Compute the lower-triangular Cholesky factor $P$ ($\Sigma = PP'$) under **Ordering A (`[VIX, Export]`, VIX contemporaneously exogenous)** AND under **Ordering B (`[Export, VIX]`, Export contemporaneously exogenous)**.
  3. Under Ordering A, compute exact 0-step, 1-step, and **2-step cumulative orthogonalized IRF** of Export to a +1 SD VIX shock.
  4. Compute Export's **FEVD share attributable to VIX shocks** at horizons $h=1$ and $h=2$ under **BOTH Ordering A and Ordering B**, quantifying the dramatic swing driven by $\rho_{12} = -0.60$!
  5. **Granger Causality Test**: In a bivariate VAR(2) ($T_{\text{eff}} = 120$), regressing Export on its own 2 lags yields $SSR_R = 285.0$; adding 2 lags of VIX yields $SSR_U = 250.0$. Compute the exact Granger $F$-statistic, $(\text{df}_1, \text{df}_2)$, and $p$-value, AND explain rigorously why rejecting $H_0$ establishes **predictive precedence, NOT structural causality**!
- **Exact Ground Truth (Python Verified)**:
  - Eigenvalues of $A_1$: $\lambda = 0.6 \pm \sqrt{0.05} = \mathbf{0.823607},\ \mathbf{0.376393} \implies \rho(A_1) = \mathbf{0.823607} < 1$ (**stable!**).
  - **Ordering A `[VIX, Export]`**: $P_A = \begin{pmatrix} 2.0 & 0 \\ -0.9 & 1.2 \end{pmatrix}$; $\text{IRF}_0^{\text{Exp}\leftarrow\text{VIX}} = \mathbf{-0.90}$; $\text{IRF}_1 = A_1 P_A = \begin{pmatrix} 1.49 & -0.12 \\ -1.25 & 0.60 \end{pmatrix}$ ($\text{IRF}_1^{\text{Exp}\leftarrow\text{VIX}} = \mathbf{-1.25}$); $\text{IRF}_2^{\text{Exp}\leftarrow\text{VIX}} = \mathbf{-1.221}$; **2-step Cumulative IRF** $= -0.90 - 1.25 - 1.221 = \mathbf{-3.371}$!
  - **Ordering A FEVD (Export ← VIX)**: $h=1$: $0.9^2 / (0.9^2 + 1.2^2) = 0.81/2.25 = \mathbf{36.00\%}$; $h=2$: $(0.81 + 1.5625)/(2.25 + 1.5625 + 0.36) = \mathbf{56.86\%}$.
  - **Ordering B `[Export, VIX]`**: $P_B = \begin{pmatrix} 1.5 & 0 \\ -1.2 & 1.6 \end{pmatrix}$; **FEVD (Export ← VIX)** collapses to $h=1$: $\mathbf{0.00\%}$ and $h=2$: $\mathbf{9.82\%}$ (**a massive 47.0 pp sensitivity swing solely from Cholesky ordering because $\rho_{12} = -0.60$!**).
  - **Granger $F$-test**: $\text{df}_1 = 2$, $\text{df}_2 = 120 - 5 = 115$; $F = \frac{(285-250)/2}{250/115} = \mathbf{8.0500}$, $p = \mathbf{0.000535} < 0.001$ (rejects $H_0$: VIX Granger-causes Export, i.e., predictive precedence only).
- **Rubric (100 pts)**: Eigenvalues/stability (15) + Cholesky Ordering A vs B matrices (25) + IRF & cumulative IRF (20) + FEVD swing comparison (20) + exact Granger $F$-test & structural-causality caveat (20).

---

### Chapter 14 — Time Series Models 3: Volatility & GARCH Family (2 Seeds: Q29–Q30)

#### Q29 — Volatility Triplet Decomposition (`Vol1/Vol2/Vol3`), IVOL Puzzle & Foucault-Sraer-Thesmar (2011) Euronext Natural Experiment DID
- **Courseware Trace**: `Chap 14：Time Series Model 3.pptx` Slides 3–30 + `Chap14` Modules 01–03 (Return/IVOL/IV, Wachter 2013 excess volatility, Ang et al. 2006 vs Merton 1987 vs Bali & Cakici 2008, Foucault-Sraer-Thesmar 2011 Euronext RM reform, `Vol1/Vol2/Vol3`, Amihud illiquidity, OLS vs DID vs Matching-DID).
- **Prompt Seed**:
  **Part A (Volatility Triplet Math)**: Stock $i$ follows CAPM $r_{i,t} = \alpha_i + \beta_i r_{m,t} + \varepsilon_{i,t}$ with $\beta_i = 1.25$, daily market volatility $\sigma_m = 1.20\%$, and daily raw return volatility `Vol1` $= 2.50\%$.
  1. Compute exact systematic daily volatility, exact CAPM idiosyncratic volatility **`Vol3`**, market-adjusted volatility **`Vol2`** $= \text{SD}(r_{i,t} - r_{m,t})$, and CAPM $R^2$. Prove mathematically why `Vol2 > Vol3` whenever $\beta_i \ne 1$, and contrast Return Vol, IVOL, and Implied Vol (VIX) conceptually.
  2. Summarize the **Excess Volatility Puzzle** (Shiller 1981 / Wachter 2013 vs Rietz/Barro) and the three competing findings of the **Idiosyncratic Volatility Puzzle** (Ang et al. 2006 vs Merton 1987 vs Bali & Cakici 2008).
  **Part B (Foucault, Sraer & Thesmar 2011 Euronext Natural Experiment)**: Prior to September 25, 2000, RM stocks had monthly settlement (high retail speculation), whereas Spot stocks had 5-day settlement. Mean daily volatility (`Vol3`):
  - **RM (Treated)**: Pre $= 2.45\%$, Post $= 2.10\%$.
  - **Spot (Control)**: Pre $= 1.80\%$, Post $= 1.65\%$.
  3. Explain why cross-sectional OLS of volatility on retail trading fails (reverse causality + omitted firm traits), and how the Sep 25, 2000 abolition of RM solves endogeneity.
  4. Compute: (a) naive post-reform cross-sectional difference (`RM_post − Spot_post`), (b) naive RM before-after difference (`RM_post − RM_pre`), and (c) exact **DID treatment effect**, proving how naive cross-section gets the **WRONG SIGN** while naive before-after overstates by **75%**! Also write the **Amihud (2002) Illiquidity Ratio** formula and state all 3 empirical predictions of the paper!
- **Exact Ground Truth (Python Verified)**:
  - **Part A**: Systematic vol $= 1.25 \times 1.20\% = \mathbf{1.50\%}$; `Vol3` (IVOL) $= \sqrt{2.50^2 - 1.50^2} = \mathbf{2.00\%}$; CAPM $R^2 = 1.50^2/2.50^2 = \mathbf{36.0\%}$; `Vol2` $= \sqrt{(1.25-1)^2(1.20\%)^2 + (2.00\%)^2} = \sqrt{0.09 + 4.00}\% = \mathbf{2.0224\%} > \text{Vol3}$ (because `Vol2` implicitly restricts $\beta=1$, leaking $(\beta-1)^2\sigma_m^2$ into the residual!).
  - **Part B**: Naive post-reform cross-section $= 2.10\% - 1.65\% = \mathbf{+45\text{ bps}}$ (**WRONG SIGN!** Confounded by RM's `+65 bps` inherent pre-reform difference!); Naive RM before-after $= 2.10\% - 2.45\% = \mathbf{-35\text{ bps}}$ (**overstates magnitude by 75%** due to `-15 bps` common market trend!); Exact **DID** $= (-35) - (-15) = \mathbf{-20\text{ bps}}$!
  - **Amihud (2002)**: $\text{ILLIQ}_{i,m} = \frac{1}{D_{i,m}}\sum_{t=1}^{D_{i,m}} \frac{|r_{i,t}|}{\text{Volume€}_{i,t}}$; 3 hypotheses: (1) volatility ↓, (2) |return autocovariance| (reversals) ↓, (3) Amihud price impact ↓.
- **Rubric (100 pts)**: Exact Vol1/Vol2/Vol3/R² math & proof (30) + Puzzles literature synthesis (20) + Euronext identification & Amihud/3 hypotheses (25) + exact OLS/before-after/DID numerical trap (25).

#### Q30 — ARCH-LM Test, GARCH(1,1) = ARCH(∞) Forecast Dynamics & GJR vs EGARCH Leverage Sign-Convention Trap
- **Courseware Trace**: `Chap 14：Time Series Model 3.pptx` Slides 32–56 + `Chap14` Modules 04–07 (`ARCH-LM`, `GARCH(1,1) = ARCH(∞)`, `EGARCH` Nelson 1991, `GJR-GARCH` / `T-ARCH`, `IGARCH`, `GARCH-M`, `News Impact Curve`, `analytical h-step volatility forecast`).
- **Prompt Seed**:
  **Part A (ARCH-LM & GARCH(1,1) Multi-Step Dynamics)**:
  1. On $T = 500$ daily stock return residuals, regressing $\hat{u}_t^2$ on $q = 5$ own lags gives $R^2 = 0.064$. Compute the exact **Engle ARCH-LM statistic** and $p$-value, and explain the 3 structural flaws of ARCH($q$) that motivate GARCH(1,1).
  2. A QML GARCH(1,1) model yields $\hat{\omega} = 0.000012,\ \hat{\alpha} = 0.08,\ \hat{\beta} = 0.88$, with 1-day ahead conditional variance $\hat{\sigma}_{T+1}^2 = 0.000900$ ($\hat{\sigma}_{T+1} = 3.00\%$/day). Compute: (a) persistence $\hat{\alpha}+\hat{\beta}$ & stationarity verdict; (b) **lag-5 ARCH($\infty$) shock weight** $\alpha\beta^4$; (c) long-run unconditional variance $\bar{\sigma}^2$ & annualized vol ($\times\sqrt{252}$); (d) volatility shock **half-life** (days); (e) exact **10-day ahead analytical variance forecast $\hat{\sigma}_{T+10}^2$** and annualized vol; (f) 1-day 95% & 99% conditional Normal VaR; and (g) the exact post-estimation diagnostic on standardized residuals $\hat{z}_t = \hat{u}_t/\hat{\sigma}_t$.
  **Part B (Asymmetric Leverage Sign-Convention Trap & News Impact Curve)**:
  3. Compare **GJR-GARCH** ($\sigma_{t+1}^2 = 0.05 + 0.04 u_t^2 + 0.12 u_t^2 \mathbf{1}[u_t<0] + 0.85 \sigma_t^2$) vs **EGARCH(1,1,1)** ($\ln\sigma_{t+1}^2 = 0 + 0.15(|z_t|-\sqrt{2/\pi}) - 0.10 z_t + 0.90\ln\sigma_t^2$) starting at $\sigma_t = 1$:
     - Verify covariance stationarity for GJR-GARCH ($\alpha + \frac{1}{2}\gamma + \beta < 1$ under symmetric zero-mean $z_t$ — trap: do NOT sum $\alpha+\gamma+\beta = 1.01$ and falsely call it non-stationary!).
     - Compute the exact **News Impact Curve asymmetry ratio** $\sigma_{t+1}^2(z=-2) / \sigma_{t+1}^2(z=+2)$ for BOTH GJR-GARCH and EGARCH!
     - Highlight their **opposite leverage sign conventions** ($\gamma_{\text{GJR}} > 0$ vs $\gamma_{\text{EGARCH}} < 0$), explain EGARCH's automatic positivity advantage, and briefly define **IGARCH** ($\alpha+\beta=1$) and **GARCH-M** ($y_t = \mu + \delta\sigma_t^2 + u_t$).
- **Exact Ground Truth (Python Verified)**:
  - **Part A**: $\text{ARCH-LM} = 500 \times 0.064 = \mathbf{32.00} \sim \chi^2(5)$, $p = \mathbf{5.94 \times 10^{-6}}$ (strongly rejects homoscedasticity!).
  - Persistence $= \mathbf{0.96} < 1$ (stationary); lag-5 ARCH($\infty$) weight $= 0.08 \times 0.88^4 = \mathbf{0.047976}$; $\bar{\sigma}^2 = 0.000012 / 0.04 = \mathbf{0.000300}$ (annualized vol $= \sqrt{0.0003 \times 252} = \mathbf{27.4955\%}$); half-life $= \ln(0.5)/\ln(0.96) = \mathbf{16.9797}$ trading days.
  - 10-day ahead forecast ($h=10$, exponent $h-1 = \mathbf{9}$!): $\hat{\sigma}_{T+10}^2 = 0.000300 + 0.96^9(0.000900 - 0.000300) = \mathbf{0.000716}$ (annualized vol $= \mathbf{42.4631\%}$ — mean-reverting from `47.62%` toward `27.50%`!).
  - 1-day Normal VaR: 95% $= 1.644854 \times 3.00\% = \mathbf{4.9346\%}$; 99% $= 2.326348 \times 3.00\% = \mathbf{6.9790\%}$.
  - **Part B**: GJR stationarity $= 0.04 + 0.5(0.12) + 0.85 = \mathbf{0.95} < 1$ (**STATIONARY!** — naive $\alpha+\gamma+\beta = 1.01$ trap!).
  - GJR NIC at $\sigma_t = 1$: $\sigma^2(z=+2) = 0.05 + 0.16 + 0.85 = \mathbf{1.06}$; $\sigma^2(z=-2) = 0.05 + 0.64 + 0.85 = \mathbf{1.54}$; asymmetry ratio $= 1.54/1.06 = \mathbf{1.4528\times}$ (`+45.3%` higher variance on bad news!).
  - EGARCH NIC at $\sigma_t = 1$: $\ln[\sigma^2(-2)/\sigma^2(+2)] = \gamma(-2) - \gamma(+2) = -4(-0.10) = +0.40 \implies$ asymmetry ratio $= e^{0.40} = \mathbf{1.491825\times}$ (`+49.2%` higher variance on bad news!).
- **Rubric (100 pts)**: ARCH-LM & ARCH(q) flaws (15) + GARCH(1,1) persistence/ARCH(∞)/half-life/10-day forecast/VaR (40) + GJR stationarity trap ($\alpha + \frac{1}{2}\gamma + \beta$) & exact GJR/EGARCH NIC ratios (30) + opposite sign conventions + IGARCH/GARCH-M (15).

---

## §3. Priority Stage 2 Specialization Roadmap (Chapters 9–14)

| Priority | New/Upgraded Findex Engine | Exact Module | Courseware Chapters Unlocked |
|---|---|---|---|
| **P0** | `tobit` MLE + `truncreg` MLE + `mlogit` MLE (w/ 3-way ME, McDonald-Moffitt, IMR, RRR, sign-reversal flag) + `fitGLM` `lrChi2` & `estat classification` | `analytics.js` + `desk-tools.js` (`estimate`) | **Chap 9** (100% coverage) |
| **P0** | `arima` / `arma` / `ar` / `ma` + Univariate `acf`/`pacf` + AR complex-root cycle period + 2-step trend diagnostic + over-differencing detector + 80/20 OOS RMSE | `analytics.js` + `desk-tools.js` (`timeseries` / `robustness`) | **Chap 12 & Chap 13** (100% coverage) |
| **P0** | `garchFamily` (`gjr` / `tarch` / `egarch` / `garch_m` / `igarch`) + News Impact Curve + GARCH-VaR vs Static-VaR Backtest + `Vol1/Vol2/Vol3` & Amihud Illiquidity | `analytics.js` + `desk-tools.js` (`robustness` / `timeseries`) | **Chap 14** (100% coverage) |
| **P0** | `pcaAnalysis` (Correlation matrix, **Bartlett's Sphericity**, **KMO**, eigenvalues, loadings, Kaiser-vs-80%, variance-weighted composite index) + 2-step `dccGarch` (`mgarch`) | `analytics.js` + `desk-tools.js` (`describe` / `robustness`) | **Chap 11** (100% coverage) |
| **P0** | `psmMatch` (`psRocAuc`, overlap bounds, `ate`, `mahalanobis`) + `synthControl` (predictor standardization, pre-RMSPE placebo filter, one-sided gap p-value) + `varAnalysis` (`hqic`, `cumulativeIrf`, `forecast`, ordering check) | `analytics.js` + `desk-tools.js` | **Chap 10 & Chap 13** (100% coverage) |
| **P1** | 2 Courseware-Specialized Skill Cards (`econ-ldv-matching`, `econ-timeseries-volatility`) + Engine 15 Deterministic Audit Invariants in `desk-harness.js` | `desk-skills.js` + `desk-harness.js` | **Chap 9–14** zero-hallucination guardrails |

---

## §4. Environment, Rendering Tooling & Live API Readiness Probe

### 4.1 Local Python, CLI & Font Environment (Verified on Host)
- **Python**: `3.13.1` (MSC v.1942 64-bit AMD64).
- **Installed Python Libraries (ALL READY!)**:
  - Slides & Docs: **`python-pptx 1.0.2`**, **`pptx-designer 1.0.0b11`**, **`python-docx 1.2.0`**, **`Pillow (PIL) 12.2.0`**.
  - PDF Parsing: **`PyMuPDF (fitz) 1.27.2.3`**, **`pypdf 6.12.2`**, **`pdfplumber 0.11.9`**.
  - Scientific / Econometric Verification: **`numpy 2.3.5`**, **`scipy 1.18.1`**, **`statsmodels 0.15.0`**, **`pandas 3.0.3`**, **`matplotlib 3.11.0`**.
- **CLI & Rendering Tools**:
  - `node`: **INSTALLED** (`C:\Program Files\nodejs\node.EXE`, v24.15.0).
  - `soffice` / `libreoffice` / `pdftoppm` / `gs` / `xelatex`: **MISSING**.
  - **CRITICAL WORKAROUND VERIFIED**: **Microsoft PowerPoint COM (`PowerPoint.Application`) IS AVAILABLE** on this Windows host! Stage 4 PPT visual verification can export `.pptx` slides directly to crisp `1920×1080` PNGs via PowerPoint COM (`Presentation.Export(outDir, "PNG", 1920, 1080)`) without needing LibreOffice or `pdftoppm`!
- **Available Swiss Sans + Chinese Fonts (`83` matched fonts in `C:\Windows\Fonts` & user fonts)**:
  - **Chinese Modern Sans (Swiss-compatible)**: **`PingFangSC`** (`Regular`, `Medium`, `Semibold`), **`Noto Sans SC`** (`Regular`, `Medium`, `Bold`, `VF`), **`Microsoft YaHei` (`msyh.ttc`/`msyhbd.ttc`)**, **`DengXian` (`Deng.ttf`/`Dengb.ttf`)**.
  - **Chinese Editorial Serif (for DOCX report)**: **`Source Han Serif CN`** (all 7 weights: ExtraLight → Heavy), `NotoSerifSC-VF`.
  - **Latin Swiss Sans / Monospace**: **`Arial`** (`Regular`/`Bold`/`Narrow`), **`Bahnschrift`** (DIN-style Swiss geometric variable sans!), **`Calibri`**, **`Georgia`**, **`Cambria`**, **`Consolas`**.
  - *Recommendation for Stage 4 Swiss-Style 15-min PPT*: Pair **`Noto Sans SC`** or **`Microsoft YaHei`** (clean CJK) with **`Arial` / `Bahnschrift`** (Latin/tabular numbers) and **`Consolas`** (formulas/code).

### 4.2 Live LLM API Readiness Probe (Single 10-Token Ping, Zero Secret Exposure)
```json
{
  "provider": "api.deepseek.com",
  "model": "deepseek-flash",
  "keySource": "studio/.deepseek.local",
  "status": "OK",
  "httpStatus": 200,
  "usage": {
    "prompt_tokens": 6,
    "completion_tokens": 1,
    "total_tokens": 7,
    "prompt_cache_hit_tokens": 0,
    "prompt_cache_miss_tokens": 6
  },
  "detail": "Ready (OK)"
}
```
> **Verdict**: **`studio/.deepseek.local` is LIVE & FUNDED (`HTTP 200 OK`)**, returning exact `prompt_cache_hit_tokens` & `prompt_tokens_details.cached_tokens` telemetry — ready for the 30-question live API Financial Econometrics exam once Stage 2 specialization is complete!
