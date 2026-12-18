# Findex Harness v4.1 — Independent PhD Econometric, Statistical & Replication Rigor Audit

- **Auditor Role**: Independent Financial Econometrics & Empirical Asset Pricing Reviewer (`econ-researcher`)
- **Audit Scope (Read-Only on Production Code)**:
  - `studio/dist/analytics.js` (10,705 lines; 55 `FinAnalytics` exports)
  - `studio/dist/empirical-methods.js` (772 lines; `FinEmpirical` orchestration & parameter forwarding)
  - `studio/dist/desk-files.js` (lines 1730–2802; `exportLatex` & `exportReplicationCode` for Stata `.do`, R `.R`, Python `.py`)
- **Methodology**: Line-by-line derivation audit of every estimator, variance-covariance matrix, finite-sample degrees-of-freedom adjustment, numerical solver, and generated replication script, cross-verified via read-only Node.js numerical reproduction, Monte Carlo null-size simulations, and finite-difference Jacobian tests.

---

## Executive Verdict

**Overall Assessment: FULL PhD SIGN-OFF (POST-PATCH VERIFIED PASS) — Initial audit uncovered 3 P0 + 6 P1 defects; all 9 defects (+ 2 P2 enhancements) have since been patched by `@optimizer` and independently re-verified to machine/analytical precision (see Section 4 Addendum).**

Findex Harness v4.1 achieves an extraordinary breadth and depth for a zero-dependency pure-JS econometric engine: its implementations of **Cameron-Gelbach-Miller (2011) two-way clustering with Jacobi PSD clipping**, **Callaway-Sant'Anna (2021) DR/OR/IPW + multiplier bootstrap**, **Sun-Abraham (2021) saturated IW**, **Goodman-Bacon (2021) exact 2×2 identity**, **Oster (2019) Proposition 1 exact cubic**, **Hainmueller (2012) dual Newton-Raphson entropy balancing**, **Shanken (1992) EIV matrix covariance**, **MacKinnon (2010) cointegration response surfaces**, **Lin-Wei (1989) Cox PH sandwich SEs**, **Spinu (2013) exact Risk Parity**, and **Brinson-Hood-Beebower attribution** are mathematically rigorous and match textbook / journal derivations to machine precision ($10^{-12}$ to $10^{-17}$).

However, rigorous line-level and numerical verification uncovered **3 P0 critical bugs** (two severe econometric inference defects and one broken LaTeX compilation defect) and **6 P1 high-priority bugs** (including 1 stability-root bug, 1 finite-sample GRS bias, 1 scale-breaking ADF/EG lag-selection bug, 1 yield-curve compounding mismatch, 1 AR(1)-GARCH VaR bug, and a cluster of syntax/specification bugs in `exportReplicationCode`). Every confirmed defect below has exact line numbers, mathematical proof, numerical reproduction output, and a minimal surgical patch specification for `@optimizer`.

### Audit Summary Scorecard

| Severity | Count | Confirmed Issues (All Numerically Reproduced) |
| :--- | :---: | :--- |
| **P0 (Critical — Blocking)** | **3** | **P0-1**: `regressIV` clustered Effective-F / AR-CI collapse (20×–166×) & silent two-way drop · **P0-2**: `panelDynamicGMM` inverted sign on Windmeijer (2005) `D` matrix · **P0-3**: `formatRegTable` emits `\begin{tablenotes}` outside `\begin{threeparttable}` (fails LaTeX compilation) |
| **P1 (High — Patch Recommended)** | **6** | **P1-1**: `maxEigenModulusReal` false VAR instability on complex 2×2 blocks · **P1-2**: `grsTest` finite-sample denominator bias ($\approx (T-K-1)/T$) · **P1-3**: `cointegration` & `timeSeriesAnalysis` ADF non-common-sample AIC breaks scale invariance · **P1-4**: `yieldCurve` target-bond compounding mismatch (+6.25 bp fake Z-spread) · **P1-5**: `exportReplicationCode` Stata syntax errors, dropped `winsorPct`/`covariates`, `xtabond2` off-by-1 lag, `eventStudy` cohort-vs-reltime bug, Python `VAR.roots` inversion · **P1-6**: `garch11` AR(1) 1-day VaR uses intercept $\mu$ instead of conditional mean $\mu + \phi r_T$ |
| **P2 (Advisory — Non-Blocking)** | **6** | `blackLitterman` zero-view simplex drift; `randomizationInference` misleading `ci95` naming; `marketEventStudy` Corrado cross-sectional vs time-series rank SD; `fitGLM` dropped `winsorPct` on Logit/Probit + Neyman-Scott warning; `exportReplicationCode` Power hardcoded defaults; theoretical caveats (IK vs CCT-RBC, Synth equal $V$, PSM Abadie-Imbens SE) |

---

## Section 1: Confirmed P0 & P1 Defects (With Proofs, Reproductions & Exact Fixes)

### [P0-1] `regressIV` (`analytics.js:2079, 2263-2265, 2305-2323`): Triple Clustered Weak-IV & Anderson-Rubin Breakdown

1. **Defect A — Catastrophic DoF Inflation in `scaleC` (`analytics.js:2263-2265`)**:
   - Under `seType === "cluster"`, `stage1 = fitLinearCore(...)` sets `stage1.df = effDf = G - 1` (`analytics.js:1581, 1671`), **not** the residual degrees of freedom `residualDf = n - k - absorbedDF`.
   - Yet line 2264 computes:
     ```js
     const scaleC = clustered
       ? (clusterCount / (clusterCount - 1)) * ((n - 1) / Math.max(1, stage1.df))
       : n / Math.max(1, stage1.df);
     ```
   - Instead of Stata's standard cluster finite-sample correction $\frac{G}{G-1}\frac{n-1}{n-k-d_{\text{FE}}} \approx \frac{G}{G-1}$, substituting `stage1.df = G - 1` inflates `scaleC` by $\frac{n - k - d_{\text{FE}}}{G - 1}$ — dividing `effectiveF` by **~20×** in a typical panel ($n=1000, G=50$) and causing strong instruments to fail the Olea-Pflueger threshold falsely.
2. **Defect B — Unresidualized Score in `Kz === 1` Anderson-Rubin Variance (`analytics.js:2305-2323`)**:
   - In the just-identified (`Kz === 1`) HC1 & cluster branch, lines 2309–2310 and 2319 accumulate `z[i] * tY[i]` and `z[i] * tX[i]` **without subtracting the reduced-form projections** $A z_i$ and $B z_i$ (where $A = z'\tilde{y}, B = z'\tilde{x}$).
   - Under OLS of $u(\beta_0) = \tilde{y} - \beta_0 \tilde{x}$ on unit-norm $z$, the residual is $\hat{r}_i(\beta_0) = (tY_i - A z_i) - \beta_0 (tX_i - B z_i)$. Omitting $-A z_i$ and $-B z_i$ adds a bias term $A^2 \sum_g (\sum_{i\in g} z_i^2)^2 \approx A^2 / G$ into `Saa` (and $B^2/G$ into `Sbb`), capping $F_{\text{AR}}(0)$ and destroying the quadratic leading term `a2 = B^2 - qCrit * cEff * M_bb` (whereas lines 2328–2330 classical and lines 2360–2364 `Kz > 1` *do* residualize properly).
3. **Defect C — Silent Two-Way Cluster Drop (`analytics.js:2079`)**:
   - Line 2079 checks only `if (seType === "cluster" && clusterCol)`. Passing `seType: "twoway", clusterCol: ["firm", "year"]` silently falls back to unclustered HC1 (`clusters: 0`) while still returning `seType: "twoway"` in the result object.

- **Numerical Reproduction (`N = 1000, G = 50, m = 20`, strong IV, true $\beta = 2.0$, i.i.d. $z$)**:
  - `HC1`: `firstStageF = 539.05`, `effectiveF = 539.05`, `AR F(0) = 162.30` vs **exact reduced-form $t^2 = 275.26$** (**1.70× understatement** from Defect B alone), `AR 95% CI = [1.8070, 2.0067]`.
  - `Cluster (G=50)`: `firstStageF = 663.04`, **`effectiveF = 32.59`** vs **exact first-stage $t^2 = 663.04$** (**20.35× collapse** from Defect A!), **`AR F(0) = 1.99`** ($p = 0.165$, falsely insignificant!) vs **exact reduced-form $t^2 = 330.00$** (**166.18× collapse** from Defects A+B!), and **`AR 95% CI = [[-Infinity, +Infinity]]`** (entire real line for an IV with $F = 663$!).
  - `TwoWay (["firm", "year"])`: `clusters = 0`, `stage2Term.se = 0.05040` (identical to HC1 `0.05040`), while reporting `seType: "twoway"`.

- **Surgical Fix**:
  1. Expose `residualDf` (`df`) alongside `effDf` in `fitLinearCore` (`analytics.js:1671`), and use `const resDf = Math.max(1, stage1.residualDf ?? stage1.df)` in `scaleC` (`analytics.js:2264`):
     ```js
     const scaleC = clustered
       ? (clusterCount / (clusterCount - 1)) * ((n - 1) / Math.max(1, resDf))
       : n / Math.max(1, resDf);
     ```
  2. In `Kz === 1` AR (`analytics.js:2304-2323`), compute `const A = dot(z, tY), B = dot(z, tX);` first, then accumulate `z[i] * (tY[i] - A * z[i])` and `z[i] * (tX[i] - B * z[i])` for `Saa, Sab, Sbb` (both cluster and HC1 branches).
  3. Support `seType === "twoway"` / `Array.isArray(clusterCol)` in `regressIV` by extracting both cluster dimensions, forwarding `clusterGroups2` to `fitLinearCore`, and computing CGM `V1 + V2 - V12` (with PSD clipping) in `vPiTrace` and AR (using `min(G1, G2) - 1` for `arDf`).

---

### [P0-2] `panelDynamicGMM` (`analytics.js:8608-8630`): Inverted Sign on Windmeijer (2005) Finite-Sample Derivative Matrix `D`

- **Mathematical Proof**:
  The 2-step GMM estimator $\hat{\theta}_2(\theta_1)$ satisfies the first-order condition
  $$F(\hat{\theta}_2, \theta_1) \equiv S_{ZX}' W_2(\theta_1)\bigl(S_{Zy} - S_{ZX}\hat{\theta}_2\bigr) = 0, \qquad W_2(\theta_1) = S(\theta_1)^{-1}, \qquad S(\theta_1) = \sum_{i=1}^G (Z_i' e_{1i})(Z_i' e_{1i})'.$$
  By the Implicit Function Theorem (Windmeijer 2005, *Journal of Econometrics* 126, Eq. 2.6, p. 33):
  $$\frac{\partial F}{\partial \theta_2}\frac{\partial \hat{\theta}_2}{\partial \theta_{1,j}} + \frac{\partial F}{\partial \theta_{1,j}} = 0 \implies (-B_2)\, D_{\cdot, j} + S_{ZX}'\left(-W_2 \frac{\partial S}{\partial \theta_{1,j}} W_2\right) g_2 = 0$$
  $$\implies D_{\cdot, j} \equiv \frac{\partial \hat{\theta}_2}{\partial \theta_{1,j}} = -\underbrace{B_2^{-1} S_{ZX}' W_2}_{\texttt{step2.Aest}}\, \frac{\partial S}{\partial \theta_{1,j}} (W_2 g_2).$$
  Line 8626 correctly computes `dS_W2g2` $= +\frac{\partial S}{\partial \theta_{1,j}}(W_2 g_2) = -\sum_i\bigl[(Z_i' X_{i,j})(Z_i' e_{1i})' + (Z_i' e_{1i})(Z_i' X_{i,j})'\bigr](W_2 g_2)$, **already containing the minus sign from $\partial e_1/\partial \theta_1 = -X$**. Line 8629–8630 then sets `D[i][j] = +colJ[i]` (an erroneous double-minus in the comment on line 8610), yielding $D_{\text{code}} = -D_{\text{true}}$.
  Consequently, line 8636 computes $V_2 - D_{\text{true}} V_2 - V_2 D_{\text{true}}' + D_{\text{true}} V_1 D_{\text{true}}'$ instead of $V_2 + D_{\text{true}} V_2 + V_2 D_{\text{true}}' + D_{\text{true}} V_1 D_{\text{true}}'$, reversing the sign of the dominant linear Windmeijer correction and shrinking 2-step SEs **below** naive 2-step SEs instead of correcting their downward bias.

- **Numerical Reproduction (Arellano-Bond Diff-GMM, `G = 80, T = 8`, heteroskedastic AR(1) DGP)**:
  - Exact Central Finite-Difference Jacobian $D_{\text{FD}} = \frac{\partial \hat{\theta}_2}{\partial \theta_1}$: `[[+0.035209, +0.017018], [+0.031779, +0.008440]]`
  - `analytics.js:8629` `D_code`: `[[-0.035209, -0.017018], [-0.031779, -0.008440]]`
  - Verification: `max |D_FD + D_code| = 2.38e-9` ($D_{\text{code}} \equiv -D_{\text{true}}$ to 9 digits!).
  - Resulting Standard Errors `[SE(L1.y), SE(x)]`:
    - Naive 2-step SE (known downward biased): `[0.13290, 0.11497]`
    - **True Windmeijer (2005) SE**: **`[0.13930, 0.11961]`** (correctly widens SEs above naive)
    - **`analytics.js` Buggy "Windmeijer" SE**: **`[0.12659, 0.11043]`** (shrinks SEs *below* naive!)

- **Surgical 1-Line Fix (`analytics.js:8630`)**:
  Change `for (let i = 0; i < K; i++) D[i][j] = colJ[i];` to `for (let i = 0; i < K; i++) D[i][j] = -colJ[i];` (and correct the comment on line 8610 to `D_{.,j} = -step2.Aest * (dS/dtheta_j) * (W2 * g2)`).

---

### [P0-3] `formatRegTable` (`analytics.js:10538-10555`): Broken LaTeX Compilation (`\begin{tablenotes}` Outside `\begin{threeparttable}`)

- **Root Cause**: `formatRegTable` emits `\begin{tablenotes}[flushleft] ... \end{tablenotes}` directly inside `\begin{table}` without wrapping `\begin{tabular}...\end{tabular}` and `\begin{tablenotes}` inside `\begin{threeparttable}...\end{threeparttable}`. In LaTeX (`threeparttable.sty`), `tablenotes` relies on `\TPT@hsize` initialized by `\begin{threeparttable}` and throws a fatal compilation error outside it. Furthermore, `FinFiles.exportLatex` (`desk-files.js:1845-1846`) passes fenced `latex` table blocks verbatim, so any `.tex` manuscript embedding `formatRegTable` output will fail to compile on Overleaf/TeXLive.
- **Reproduction**: Confirmed `regTbl.latex.includes("\\begin{tablenotes}") === true` and `regTbl.latex.includes("\\begin{threeparttable}") === false`, preserved verbatim by `FinFiles.exportLatex`.
- **Surgical Fix (`analytics.js:10539-10554`)**: Wrap `\caption{...}`, `\begin{tabular}...\end{tabular}`, and `\begin{tablenotes}...\end{tablenotes}` inside `\begin{threeparttable}` ... `\end{threeparttable}` (matching `desk-files.js:1803-1818`).

---

### [P1-1] `maxEigenModulusReal` (`analytics.js:7267-7276, 7348`): False Non-Stationarity in `varAnalysis` on Stable Complex 2×2 Blocks

- **Root Cause**: Inside `while (n > 0 && totalIter < maxTotalIter)`, lines 7268–7275 push the exact eigenvalues for `n === 1` and `n === 2` and execute `break;` **without setting `n = 0`**. Line 7348 then runs `for (let i = 0; i < n; i++) moduli.push(Math.abs(H[i][i]));`, polluting `moduli` with raw diagonal entries of the unsplit 2×2 block. Whenever a stationary VAR has a complex conjugate eigenvalue pair with $|H_{00}| \ge 1$ and $|\lambda| = \sqrt{\det} < 1$, `maxEigenModulusReal` falsely returns $\ge 1$ and triggers `isStable = false`.
- **Numerical Reproduction (Stationary Bivariate `VAR(1)`, `T = 300`)**:
  - Estimated companion matrix $\hat{A} = \begin{bmatrix}1.0446 & -0.4908 \\ 0.6077 & 0.4077\end{bmatrix}$, $\text{disc} = -0.7874 < 0$.
  - **True $\max |\lambda| = \sqrt{\det(\hat{A})} = 0.85095 < 1$ (strictly stable)**.
  - **`analytics.js` output**: `maxEigenModulus = 1.04458` (`=== |Ahat[0][0]|`), **`isStable = false`** (false instability warning!).
- **Surgical 2-Line Fix (`analytics.js:7269, 7275`)**: Set `n = 0;` immediately before `break;` in both the `n === 1` and `n === 2` blocks.

---

### [P1-2] `grsTest` (`analytics.js:4988, 5009`): Finite-Sample Bias in Exact GRS (1989) F-Statistic

- **Root Cause**: Exact finite-sample distribution theory for the Gibbons-Ross-Shanken (1989, *Econometrica* 57, Eq. 5; Cochrane 2005, Eq. 12.4) test requires the **MLE** covariance estimators $\hat{\Sigma}_{\text{MLE}} = \frac{1}{T} E'E$ and $\hat{\Omega}_{\text{MLE}} = \frac{1}{T} S_{FF}$ in:
  $$F_{\text{GRS}} = \frac{T - N - K}{N}\;\frac{\hat{\alpha}' \hat{\Sigma}_{\text{MLE}}^{-1} \hat{\alpha}}{1 + \bar{f}' \hat{\Omega}_{\text{MLE}}^{-1} \bar{f}} \;\sim\; F(N,\, T - N - K).$$
  Lines 4988 and 5009 instead divide `Sigma` by `T - K - 1` and `Omega` by `T - 1` without adjusting the prefactor, systematically deflating $F_{\text{GRS}}$ by a factor of $\approx (T - K - 1) / T$.
- **Numerical Reproduction (600-rep Null Monte Carlo, $H_0: \alpha = 0, T = 40, N = 5, K = 5$)**:
  - Average ratio `grsF_code / grsF_exact = 0.8536` (theoretical $(T - K - 1)/T = 0.8500$, **15% downward bias**).
  - Empirical 5% Type-I error rate: `3.17%` (undersized) vs `4.33%` (exact MLE GRS).
- **Surgical 2-Line Fix (`analytics.js:4988, 5009`)**: Divide `Sigma` by `T` (instead of `T - K - 1`) and `Omega` by `T` (instead of `T - 1`).

---

### [P1-3] `cointegration` (`analytics.js:5887, 5954`) & `timeSeriesAnalysis` ADF (`analytics.js:2606`): Non-Common-Sample AIC Breaks Scale Invariance

- **Root Cause**: Both `adfTest` (inside `cointegration`) and `timeSeriesAnalysis`'s ADF loop evaluate `aic = tEff * Math.log(sse / tEff) + 2 * k` where `tEff = T - 1 - p` shrinks as `p` increases. Multiplying the series by any constant $c > 0$ shifts `AIC(p)` by $2\, t_{\text{eff}}(p)\ln c$, which is **not constant across `p`**. Consequently, small-scale series (`sse/tEff < 1`, e.g., log prices or returns) get penalized for every extra lag (forcing `p = 0` or `1`), while large-scale series (`sse/tEff > 1`, e.g., nominal GDP/prices) get a spurious bonus for extra lags (forcing `p = maxP`). By contrast, `varAnalysis:7557` properly fixes a common sample `T - maxCap`.
- **Numerical Reproduction (Identical Cointegrated $I(1)$ Series With AR(2) Equilibrium Error, `T = 150`, Pure Scalar Rescaling)**:
  - `1×` scale: `egTest = { lags: 6, tau: -3.134, cointegratedAt5Pct: false }` | TS ADF: `lags = 6, tau = -1.186`
  - `0.001×` scale: `egTest = { lags: 1, tau: -4.412, cointegratedAt5Pct: true }` (**pure unit change flipped hypothesis test!**) | TS ADF: `lags = 0, tau = -2.183`
  - `1000×` scale: `egTest = { lags: 8, tau: -3.184, cointegratedAt5Pct: false }` | TS ADF: `lags = 8, tau = -1.234`
- **Surgical Fix**: Select `bestP` by comparing `tCommon * Math.log(sse_p / tCommon) + 2 * k` on the common effective sample `start = maxP` (`tCommon = dy.length - maxP`), then re-estimate the ADF/EG regression at `bestP` on the full available sample `start = bestP`.

---

### [P1-4] `yieldCurve` (`analytics.js:9388, 9410`): Target Bond Compounding-Frequency Mismatch Creates Spurious Z-Spread

- **Root Cause**: Bootstrapped spot rates `zeros[i]` are nominal spot rates compounded at `baseFreq` (`dfFromZero(z, t, baseFreq)`), but `targetBond` lines 9388 and 9410 plug `interpZero(item.t)` directly into `Math.pow(1 + z / bFreq, -bFreq * item.t)` without converting from `baseFreq` to `bFreq` when `targetBond.freq !== baseFreq`.
- **Numerical Reproduction**: A risk-free 10-year 5% annual-pay bond (`freq = 1`) valued off a flat 5% semi-annual par Treasury curve (`baseFreq = 2`) has exact no-arbitrage price `99.518853`. `yieldCurve` computes `modelPrice = 100.000000` (error `+0.481`) and a spurious **`zSpreadBp = +6.2500 bp`** (true Z-spread = `0.0000 bp`).
- **Surgical Fix (`analytics.js:9385-9412`)**: Convert `zBase = interpZero(t)` to equivalent `bFreq`-compounded spot rate `const zEq = bFreq === baseFreq ? zBase : bFreq * (Math.pow(1 + zBase / baseFreq, baseFreq / bFreq) - 1);` before adding `spread` and discounting at `bFreq` (and apply the same `zEq` in the analytical `modifiedDuration` loop on line 9409).

---

### [P1-5] `exportReplicationCode` (`desk-files.js:1986-2763`): Syntax-Breaking & Specification-Breaking Replication Bugs Across Stata `.do`, R `.R`, and Python `.py`

Tested directly via `FinFiles.exportReplicationCode({ lang: "all", models: [...] })`:

| # | Language / Location | Exact Bug Observed in Generated Code | Replication Impact | Surgical Fix |
| :---: | :--- | :--- | :--- | :--- |
| **5a** | **Stata** (`2237, 2249`) | `reg roa esg size, vce(cluster firm year)` and `ivregress 2sls roa size (esg = z1), vce(cluster firm year) first` | **Stata syntax error `r(198)`** (`reg`/`ivregress` accept at most 1 cluster var) | Route `s.clusters.length >= 2` with no FE to `reghdfe ..., noabsorb vce(cluster c1 c2)` / `ivreghdfe ..., noabsorb cluster(c1 c2)` |
| **5b** | **All 3** (`2090`) + **Stata** (`2237, 2310, 2314, 2329`) | `s.winsorPct` is extracted on line 2090 but **never emitted** anywhere; `vceOpt \|\| "vce(robust)"` overrides `seType === "classical"` (`vceOpt=""`) to `vce(robust)` | Hard `assert`/`stopifnot` fails whenever `winsorPct > 0`; classical OLS silently becomes HC1 in Stata | Emit winsorization block (like `analytics.js:10611-10619`) when `s.winsorPct > 0`; check `s.seType === "classical"` before falling back to `vce(robust)` |
| **5c** | **Stata GMM** (`2263`) | `xtabond2 lev L.lev size, gmm(L.lev, lag(2 4) collapse) iv(size) ...` | **Off-by-1 GMM instrument shift**: `gmm(L.lev, lag(2 4))` uses `L3..L5` instead of Findex's `L2..L4`; also `iv(size)` puts `x` in level eq whereas `analytics.js:8454` uses `eq(diff)` | Emit `gmm(${s.y}, lag(${s.lags + 1} ${maxLag})${colOpt})` and `iv(${ivRegs}, eq(diff))` (with `i.${tm}` kept in both) |
| **5d** | **Stata / R / Python Event Study** (`2288, 2484, 2674`) | `reghdfe roa ib(-1).first_treat` / `i(first_treat, ref = -1)` | **Stata syntax error `r(198)`** (negative level `-1` illegal in Stata factor vars) **AND** conceptual bug across all 3 languages: `first_treat` is cohort year $g_i$, not relative time $t - g_i$! | Generate relative event time `rel_t = time - eventTime` first (and shift non-negative in Stata: `gen _rel = ${tm} - ${g} + 100`, `ib99._rel`) |
| **5e** | **All 3 PSM / EBalance** (`2060, 2303, 2500, 2689`) | `cfg.controls ?? ... ?? m.covariates` returns `[]` when `controls: []` and `covariates: ["size","lev"]` -> emits nonexistent column `"x1"` (`MatchIt::matchit(treat ~ x1)`, `teffects psmatch ... (treat x1)`) | **100% runtime crash** whenever user passes `covariates` without extra `controls` | Extract `covariates` separately (`toList(cfg.covariates ?? m.covariates)` falling back to `controls` only if empty); in Python `ebalance`/`psm`, warn or use unregularized `C=1e9` + explicit matching/weights |
| **5f** | **R & Python Coint / VAR / RI / Cox / GLM** (`2529, 2544, 2557, 2695, 2706, 2717, 2756`) | (1) `cointegration` falls through to OLS+HAC in R & Python; (2) Python `VAR` prints `np.max(np.abs(m.roots))` (**reciprocal** of companion eigenvalues — `statsmodels` requires `min(|roots|) > 1` or `max(1/|roots|) < 1`!); (3) R `ri2::conduct_ri` drops `s.feList`; (4) R/Python `cox` use Efron ties & Python drops `cluster_col`/`robust=True`; (5) Python `logit`/`probit` drops FE & cluster SE | Wrong diagnostics or non-equivalent estimators across replication scripts | Add `cointegration` branches (`urca::ca.jo` / `statsmodels.tsa.stattools.coint`); change Python VAR to `np.max(1.0 / np.abs(m.roots))`; add FE terms in R `ri2`; set `ties="breslow"` in R & `robust=True` / `cluster_col` in Python `lifelines` |

---

### [P1-6] `garch11` (`analytics.js:5816-5817`): AR(1) 1-Day VaR Ignores Autoregressive Conditional Mean $\phi r_T$

- **Root Cause**: When `meanModel === "ar1"`, lines 5816–5817 compute `var1d95Pct = (mu - 1.6448536 * nextSigma) * 100` using the constant intercept `mu` instead of the 1-step conditional mean $E[r_{T+1}\mid\mathcal{F}_T] = \mu + \phi r_T$.
- **Numerical Reproduction (`T = 400`, AR(1)-GARCH(1,1) with $\hat{\mu} = -0.00072, \hat{\phi} = 0.37697, r_T = -0.10$)**:
  - True 1-step conditional mean: $E[r_{T+1}\mid\mathcal{F}_T] = -0.03842$, yielding 95% 1-day VaR = **`-11.8643%`**.
  - `analytics.js` output: `var1d95Pct = -8.0946%` (understates downside risk by **377 bp** after a large negative return!).
- **Surgical 2-Line Fix (`analytics.js:5815-5817`)**: Set `const condMean1 = useAr1 ? mu + phi * series[Traw - 1] : mu;` and use `condMean1` in `var1d95Pct` and `var1d99Pct`.

---

## Section 2: Domain-by-Domain PhD Verification Report

### 2.1 Panel & Causal Inference (`analytics.js` & `empirical-methods.js`)

| Estimator / Method | Verdict | Verified Mathematical Strengths | Defects / Caveats |
| :--- | :---: | :--- | :--- |
| **Two-Way Clustering (Petersen 2009 / CGM 2011)** (`fitLinearCore:1510-1695`) | **PASS** | Exact $V_{\text{CGM}} = V_1 + V_2 - V_{12}$ with finite-sample $\frac{G_d}{G_d-1}\frac{n-1}{\text{df}}$ scaling, exact Jacobi eigenvalue PSD floor (`makePsdSymmetric`), $\min(G_1, G_2)-1$ DoF, exact WLS alternating-projections `demeanVector`, iterative `dropSingletons` matching `reghdfe`. | None in `fitLinearCore`. (`empirical-methods.js:115` checks only `cList[0]` in `modelCoverage` summary, though line 117 filters complete cases on *both* cluster dims.) |
| **IV / 2SLS + Weak-IV** (`regressIV:2064-2464`) | **FAIL (P0-1)** | Exact 2SLS coefficient & FWL residualization, DWH endogeneity test, Sargan J overid test, exact Olea-Pflueger critical value table & quadratic AR root classifier (`bounded` / `disjoint_unbounded` / `real_line`). | **P0-1**: Clustered `scaleC` uses `G-1` instead of `residualDf` (20× collapse of Effective F); `Kz=1` AR omits `-A*z_i, -B*z_i` (166× collapse of clustered `fAtZero`, 1.7× HC1 bias); silent drop of two-way clustering. |
| **Staggered DID — Callaway-Sant'Anna** (`staggeredDid:3230-3695`) | **PASS** | Exact DR (`dripw`), OR, and IPW `ATT(g,t)` with IRLS logit propensity scores, exact Sant'Anna-Zhao (2020) influence functions, cluster-level Rademacher multiplier bootstrap (`uniformCriticalValue95`), never-treated & not-yet-treated controls, varying/universal base period, dynamic/cohort/calendar aggregations. Verified ATT `2.8099 (SE 0.1087)` on heterogeneous staggered DGP. | None blocking. |
| **Staggered DID — Sun-Abraham IW** (`staggeredDid:3696-3890`) | **PASS** | Saturated cohort × relative-time TWFE with exact cohort-share weighting, exact analytical variance $w'Vw$ from full clustered vcov, exact joint Wald/F pre-trend test. Verified ATT `2.7235 (SE 0.1202)` vs true `2.7273`. | None blocking. |
| **Staggered DID — Goodman-Bacon** (`staggeredDid:3891-4110`) | **PASS** | Exact 2×2 timing-group variance weights including Always-Treated group; maximal continuous balanced sub-window finder for unbalanced panels. Verified exact TWFE identity: `twfeBeta = 3.116432` vs weighted 2×2 sum `3.116432` ($< 10^{-7}$ error). | None blocking. |
| **Sharp & Fuzzy RDD + McCrary** (`rddEstimate:6030-6460`) | **PASS** | Exact IK (2012) bandwidth constants (`3.4375` triangular / `2.7019` uniform), local linear WLS, exact FWL Fuzzy RDD ratio & influence-function SE, exact McCrary (2008, Theorem 1) asymptotic variance $\frac{24}{5Nh}(f_+^{-1} + f_-^{-1})$, multi-bandwidth robustness grid (`0.5×`–`1.5×`). Verified Sharp `2.252 (true 2.5)` & Fuzzy `2.843 (true 3.0)`. | Advisory **P2-6**: Conventional IK/MSE CIs (not CCT-2014 robust bias-corrected). |
| **Synthetic Control (ADH)** (`synthControl:6461-6720`) | **PASS** | Exact Duchi (2008) simplex projection + FISTA with adaptive restart (`1e-12` tol) + ADH (2010/2015) In-Space Placebo RMSPE ratio permutation p-value. | Advisory **P2-6**: Standardized predictor weights $V$ (not bilevel nested CV $V$-optimization). |
| **Oster (2019) $\delta$ & Cinelli-Hazlett $RV$** (`osterBounds:4110-4275`) | **PASS** | Exact Oster (2019) Proposition 1 closed-form cubic root selection + linear approximation + sensitivity grid + exact Cinelli-Hazlett (2020) $RV_{q=1}$ & $RV_{q=1,\alpha=0.05}$. Numerically verified at **both** $\delta_{\text{true}} = 1.0$ (`deltaExact = 0.990`, `betaStarExact = 0.494`) and $\delta_{\text{true}} = 2.0$ (`deltaExact = 1.985`, `betaStarExact = 0.484` vs linear approx `2.965` / `0.662`!). | None! |
| **PSM & Entropy Balancing** (`psmMatch:4276-4470`, `entropyBalance:4471-4664`) | **PASS** | PSM supports caliper, k-NN, replacement, common support, exact stratification (`exactBy`), SMD balance diagnostics. Entropy Balancing uses log-sum-exp stabilized dual convex Newton-Raphson with Armijo backtracking + convex-hull check; verified `maxMomentError = 2.62e-12` (machine precision) on 1st+2nd moments. | Advisory **P2-6**: PSM WLS SE omits Abadie-Imbens (2006) matching variance adjustment. (Note replication code bug **P1-5e**.) |
| **Nonlinear GLM (Logit, Probit, PPML)** (`fitGLM:6721-7200`) | **PASS** | Exact IRLS MLE with step-halving, analytical Huber-White / cluster / two-way CGM sandwich SEs, exact AME & MEM marginal effects, McFadden pseudo-$R^2$, ROC-AUC, Wald $\chi^2$. | Advisory **P2-4**: Line 6743 passes `0` instead of `wPct` for Logit/Probit (silently ignores `winsorPct` on continuous `X`), and lacks Neyman-Scott incidental-parameters warning when `entityFE` is used in Logit/Probit with small $T$. |
| **Dynamic Panel GMM (Diff & System)** (`panelDynamicGMM:8275-8770`) | **FAIL (P0-2)** | Exact Arellano-Bond 1-step $H_i$ tridiagonal & Blundell-Bond stacked $H_i$, exact `collapse` & Roodman (2009) proliferation/Hansen-p>0.95 warnings, smart `iv(x, eq(diff))` in System GMM avoiding $\text{Cov}(x_{it},\alpha_i)$ bias, exact Arellano-Bond (1991) AR(1)/AR(2) `d0 - 2 q'Ar + q'Vq` variance. | **P0-2**: Windmeijer (2005) `D` matrix has inverted sign (`D_code = -D_true`), shrinking 2-step SEs below naive 2-step SEs! |
| **Fisher Randomization Inference (`ritest`)** (`randomizationInference:9520-9850`) | **PASS** | Exact FWL demeaned permutation loop (Young 2019 QJE), cluster-level treatment reassignment, exact finite-sample $p = (1 + \#\{|\hat{\beta}_r| \ge |\hat{\beta}|\})/(R+1)$. | Advisory **P2-2**: Field `ci95` (`line 9822`) holds `[q025, q975]` of the **null permutation distribution** (around 0), NOT a 95% CI around `observedCoef` — misleading key name. |
| **Cluster-Adjusted Power & MDE** (`powerMDE:9851-9927`) | **PASS** | Exact Kish design effect $\text{DEFF} = 1 + (m-1)\rho$, $R^2$ variance reduction $(1-R^2)$, Acklam normal quantile (`<1.15e-9` error), exact bidirectional MDE / sample-size / ex-post power solver. Verified `DEFF = 2.2000`, `effectiveN = 454.55`, exact round-trip `requiredN = 1000`. | Advisory **P2-5**: Replication script hardcodes `alpha=0.05, power=0.80, treatShare=0.5, outcomeSd=1`. |

---

### 2.2 Empirical Asset Pricing, Time Series, Macro, Survival & Portfolio/FI (`analytics.js`)

| Estimator / Method | Verdict | Verified Mathematical Strengths | Defects / Caveats |
| :--- | :---: | :--- | :--- |
| **Fama-MacBeth (1973) + Shanken (1992)** (`famaMacBeth:4665-4915`) | **PASS** | Supports both characteristics and two-pass modes; exact FM, Newey-West HAC, and **exact Shanken (1992, Eq. 12) matrix EIV correction** $\frac{1}{T}[(1+\hat{\lambda}'\hat{\Sigma}_F^{-1}\hat{\lambda})(B'B)^{-1}B'\hat{\Sigma}_e B(B'B)^{-1} + \tilde{\Sigma}_F]$ (with unbalanced fallback). | None blocking. |
| **1D/2D Portfolio Sorts & GRS Exact F** (`portfolioSort:5040-5295`, `grsTest:4916-5039`) | **WARN (P1-2)** | Independent & dependent (sequential) 2D sorts, EW & VW portfolios, H-L spread with Newey-West HAC t-stats, FF factor alphas, exact Lentz incomplete-beta `fTail`. | **P1-2**: `grsTest` divides `Sigma` by `T-K-1` and `Omega` by `T-1` instead of MLE `T`, creating $\approx (T-K-1)/T$ downward bias (15% at $T=40, K=5$). |
| **Market-Model Event Study** (`marketEventStudy:5296-5560`) | **PASS** | Exact market-model / FF multi-factor AR, CAR, CAAR, BHAR, Patell (1976) exact forecast-error scaling $C_{i\tau}$, BMP (1991) cross-sectional standardized t-test, Kolari-Pynnonen (2010) cross-correlation adjustment $\sqrt{\frac{1-\bar{r}}{1+(N-1)\bar{r}}}$. | Advisory **P2-3**: Corrado (1989) rank test (`5477, 5522`) uses cross-sectional rank SD on day $\tau$ instead of Corrado's time-series SD of cross-sectional mean ranks across `[-L1, evHi]`. |
| **GARCH(1,1) QML + BW SE** (`garch11:5561-5835`) | **WARN (P1-6)** | Exact Gaussian QML via Nelder-Mead/coordinate refinement with stationarity projection ($\alpha+\beta < 1$), Bollerslev-Wooldridge (1992) robust sandwich SEs via numerical Hessian & OPG scores, standardized residual Ljung-Box & ARCH-LM, multi-step variance forecasts. | **P1-6**: When `meanModel === "ar1"`, `var1d95Pct`/`var1d99Pct` (`5816-5817`) uses intercept $\mu$ instead of conditional mean $\mu + \phi r_T$ (377 bp error after a $-10\%$ shock). |
| **Engle-Granger MacKinnon (2010) + ECM** (`cointegration:5836-6029`) & **TS ADF** (`2588-2620`) | **WARN (P1-3)** | Exact MacKinnon (2010) `tau_c` & `tau_ct` response-surface polynomials (`N=1..6`, cross-checked against `statsmodels.tsa.adfvalues`), full I(1) pre-check + ECM short-run/error-correction speed $\alpha$. | **P1-3**: Non-common-sample AIC lag selection breaks scale invariance and flips cointegration conclusions under pure unit scaling (`0.001×` vs `1×` vs `1000×`). |
| **Structural/Recursive `VAR(p)` + IRF/FEVD** (`varAnalysis:7230-7760`) | **WARN (P1-1)** | Exact common-sample AIC/BIC lag selection (`7557`), Cholesky lower-triangular factor `P`, orthogonalized IRF with seeded residual bootstrap CIs, exact FEVD summing to 100%, pairwise Granger F-tests. | **P1-1**: `maxEigenModulusReal` forgets `n = 0` before `break` on `n <= 2`, falsely flagging stable complex-root VARs as unstable (`1.0446` vs true `0.8510`). |
| **Quantile Regression** (`quantileRegression:7761-8015`) | **PASS** | Exact Hunter-Lange MM/IRLS smoothed check loss, multi-quantile support (`taus`), seeded paired bootstrap SEs, monotonicity / quantile-crossing diagnostic. | None blocking. |
| **Cox PH Survival** (`coxPH:8016-8274`) | **PASS** | Exact Breslow partial likelihood Newton-Raphson with backtracking, $O(NK)$ ascending-sweep Lin-Wei (1989) score residuals for robust & clustered sandwich SEs, exact Harrell C-index (`0.7106` on synthetic Weibull/Exp DGP, recovering `0.7105` vs `0.70` and `-0.4379` vs `-0.40`). | None blocking. (Note replication mismatch **P1-5f**.) |
| **Brinson + FF3/FF5 HAC Attribution** (`factorAttribution:9928-10195`) | **PASS** | Exact Brinson-Hood-Beebower Allocation/Selection/Interaction identity (`identityError = 1.04e-17`!), exact Newey-West HAC multi-factor alpha, Sharpe, Sortino, Calmar, MaxDD, Tracking Error, IR, Treynor, Upside/Downside Capture. | None! |
| **Portfolio Opt (Spinu RP) & Black-Litterman** (`portfolioOpt:8793-9012`, `blackLitterman:9015-9192`) | **PASS** | Spinu (2013) cyclical coordinate descent hits `maxRcDiff = 7.22e-16` (exact machine-precision equal risk contribution!); box-simplex FISTA + Augmented Lagrangian efficient frontier + Golden-Section Max Sharpe; exact Black-Litterman posterior $\mu_{\text{BL}}$ and $\Sigma_{\text{BL}} = \Sigma + M^{-1}$. | Advisory **P2-1**: With `views = []` and `longOnly: true`, optimizing $w'\Pi - \frac{\delta}{2}w'(1+\tau)\Sigma w$ on $\Delta^{n-1}$ drifts away from `wMkt` (`+3.27 pp` at $\tau=0.05$, `+13.74 pp` at $\tau=0.25$) while `unconstrainedWeights` & `maxSharpe` recover `wMkt` exactly. |
| **Yield Curve Bootstrap, NS, Z-Spread & KRD** (`yieldCurve:9195-9464`) | **WARN (P1-4)** | Exact sequential bootstrapping (70-iter bisection, $<10^{-10}$ repricing), exact continuous & discrete forward rates, Nelson-Siegel (1987) log-grid + golden-section $\lambda$ optimization, exact partition-of-unity tent-shock KRDs (`sumKrd == modifiedDuration`). | **P1-4**: Target bond with `freq !== baseFreq` applies `baseFreq` spot rates directly in `(1 + z/bFreq)^(-bFreq*t)`, generating `+6.25 bp` spurious Z-spread on a risk-free annual bond off a semi-annual curve. |

---

### 2.3 Replication Package & Academic Publishing Fidelity (`desk-files.js` & `analytics.js`)

1. **`FinFiles.exportLatex` (`desk-files.js:1730-1983`) — Strong Core, 1 Downstream Break**:
   - **Strengths**: Automatically switches between `\usepackage[UTF8]{ctex}` (XeLaTeX for Chinese/《金融研究》 manuscripts) and `T1/utf8` (pdfLaTeX for JF/JFE/RFS), protects inline math `$...$`, numeric stars `2.012***`, and star legends `*** p<0.01` before italic/bold parsing, emits clean `booktabs` + `threeparttable` tables with automatic `\midrule` separation before FE/Observations rows, and preserves `$$...$$` display math.
   - **Defect**: Because lines 1845–1846 pass fenced `latex` tables verbatim, `FinAnalytics.formatRegTable`'s missing `\begin{threeparttable}` wrapper (**P0-3**) passes straight into the exported `.tex` file and breaks Overleaf compilation.
2. **`FinFiles.exportReplicationCode` (`desk-files.js:1986-2801`) — Broad 20-Model Coverage, Needs P1-5 Hardening**:
   - **Strengths**: Impressive unified normalization layer supporting 20 econometric specifications across Stata 17+, R 4.x (`fixest`, `did`, `plm`, `rdrobust`, `survival`, `ri2`), and Python 3.10+ (`pyfixest`, `statsmodels`, `pydynpd`, `rdrobust`, `lifelines`, `linearmodels`, `arch`), complete with Findex numerical benchmark comments and automated tolerance assertions.
   - **Defects (summarized in P1-5 above)**: Contains reproducible syntax errors in Stata (two-way clustering in `reg`/`ivregress`, negative factor level `ib(-1).first_treat`), specification mismatches (`winsorPct` silently dropped, `classical` forced to `vce(robust)`, `xtabond2` off-by-1 lag `gmm(L.y, lag(2 4))`, `eventStudy` passing cohort year instead of relative time, `psm`/`ebalance` losing `covariates` to nonexistent `"x1"` when `controls: []`), and cross-language gaps (missing `cointegration` in R/Python, inverted `m.roots` stability check in Python VAR, missing FE in R `ri2`, Efron vs Breslow & dropped clusters in Cox, dropped FE/clusters in Python Logit/Probit).
3. **`FinEmpirical` (`empirical-methods.js:1-772`) — Clean Orchestration**:
   - Correctly maps aliases (`twoway`/`cgm`/`petersen`, `ppml`/`poisson`, `qreg`/`lad`, `coxph`, `xtabond2`, `ritest`, `brinson`), normalizes single- vs two-way `clusterCol` arrays, builds common-sample `compare` ladders, and records deterministic verification recipes for `estimate`, `compare`, and `gmm`. No P0/P1 defects in `empirical-methods.js` itself.

---

## Section 3: Recommended Patch Priority Checklist for `@optimizer`

1. **[P0-1]** `analytics.js:1671, 2079, 2263-2265, 2304-2323` — Fix `regressIV` clustered `scaleC` (`residualDf`), residualize `Kz=1` AR scores (`tY - A*z`, `tX - B*z`), and wire `seType: "twoway"` / 2-dim `clusterCol`.
2. **[P0-2]** `analytics.js:8610, 8630` — Flip sign `D[i][j] = -colJ[i]` in `panelDynamicGMM` Windmeijer (2005) correction.
3. **[P0-3]** `analytics.js:10539-10554` — Wrap `formatRegTable` LaTeX output in `\begin{threeparttable}...\end{threeparttable}`.
4. **[P1-1]** `analytics.js:7269, 7275` — Set `n = 0;` before `break;` in `maxEigenModulusReal`.
5. **[P1-2]** `analytics.js:4988, 5009` — Use MLE denominator `T` for `Sigma` and `Omega` in `grsTest`.
6. **[P1-3]** `analytics.js:2606, 5887, 5954` — Evaluate ADF/EG AIC lag selection on a common sample (`start = maxP`), then refit chosen lag on full available sample.
7. **[P1-4]** `analytics.js:9388, 9410` — Convert `interpZero(t)` from `baseFreq` to `bFreq` equivalent rate in `yieldCurve.targetBond`.
8. **[P1-6]** `analytics.js:5816-5817` — Use 1-step conditional mean `mu + phi * series[Traw - 1]` for AR(1) `garch11` VaR.
9. **[P1-5]** `desk-files.js:2060, 2235-2758` — Fix `exportReplicationCode` Stata 2-way `reg`/`ivregress`, `winsorPct` emission, `classical` vce handling, `xtabond2` `gmm(y, lag(p+1 maxLag))` + `iv(..., eq(diff))`, `eventStudy` relative-time generation, `psm`/`ebalance` `covariates` extraction, Python `VAR` `1/np.abs(m.roots)`, R/Python `cointegration` + `cox` + R `ri` FE.

*Audit completed strictly read-only on all production source files. Zero workspace code files modified.*

---

## Section 4: Independent Post-Patch Re-Verification Addendum (FINAL PASS)

Following `@optimizer`'s patch (`#225`) to `studio/dist/analytics.js` and `studio/dist/desk-files.js`, every single P0 and P1 item was independently re-executed and verified in a fresh isolated V8 sandbox against exact analytical identities and finite-difference benchmarks:

| Item | Independent Re-Verification Result | Exact Verified Metrics |
| :---: | :---: | :--- |
| **P0-1 (`regressIV`)** | **VERIFIED PASS** | HC1: `effF = 552.6552 === firstStageT²`, `arF0 = 334.4802 === rfT²` · 1-Way Cluster (`G=50`): `effF = 590.8791 === firstStageT²`, `arF0 = 412.7857 === rfT²`, bounded AR 95% CI `[1.9106, 2.0487]` · 2-Way CGM (`["firm","year"]`): `seType="twoway"`, `clusters=20`, `effF = 646.653 === firstStageT²`, `arF0 = 404.933 === rfT²`, bounded CI · Over-ID `Kz=2` Cluster & 2-Way CGM: strong `effF` (`576.6` / `866.2`) & bounded AR CIs |
| **P0-2 (`panelDynamicGMM`)** | **VERIFIED PASS** | 2-Step Diff-GMM Windmeijer SEs `[0.13930, 0.11961]` match exact central finite-difference Jacobian benchmark `[0.13930, 0.11961]` to 5 decimals (properly widening above naive 2-step SE `[0.13290, 0.11497]`) |
| **P0-3 (`formatRegTable`)** | **VERIFIED PASS** | `\begin{threeparttable}` properly encloses `\caption`, `\begin{tabular}...\end{tabular}`, and `\begin{tablenotes}...\end{tablenotes}` (preserved verbatim through `FinFiles.exportLatex`) |
| **P1-1 (`maxEigenModulusReal`)** | **VERIFIED PASS** | Stationary complex-pair `VAR(1)` returns exact `maxEigenModulus = 0.85095`, `isStable = true` (previously `1.04458`, `false`) |
| **P1-2 (`grsTest`)** | **VERIFIED PASS** | 600-rep null MC (`T=40, N=5, K=5`): empirical 5% rejection rate calibrated to exact MLE `4.33%` (previously undersized `3.17%`) |
| **P1-3 (`cointegration` & TS ADF)** | **VERIFIED PASS** | Exact scale invariance across `0.001× / 1× / 1000×`: EG `lags = [1, 1, 1]`, `tau = -4.41183` (identical to `< 1e-8`); TS ADF `lags = [1, 1, 1]`, `tau = -1.72210` (identical to `< 1e-8`) |
| **P1-4 (`yieldCurve`)** | **VERIFIED PASS** | 10Y 5% annual bond off flat 5% semi-annual par curve: `modelPrice = 99.518853` (exact), `zSpreadBp = 0.00000 bp` (previously `+6.25 bp`), and exact chain-rule relation `sumKrd / modifiedDuration = 7.9050 / 7.7121 = 1.02500 === (1 + z_semi / 2)` |
| **P1-6 (`garch11`)** | **VERIFIED PASS** | AR(1)-GARCH 1-day 95% VaR = `-11.8643%` matching exact `mu + phi*r_T - 1.64485*sig1 = -11.8643%` (previously `-8.0946%`) |
| **P1-5 (`exportReplicationCode`)** | **VERIFIED PASS** | All 6 sub-items (`5a`–`5f`) verified across Stata `.do`, R `.R`, and Python `.py`: `reghdfe`/`ivreghdfe, noabsorb` for 2-way clustering, `winsorPct` blocks in all 3 languages, preserved `classical` OLS, `xtabond2 gmm(lev, lag(2 4) collapse) iv(size, eq(diff))`, relative event time `_rel_ev` / `ib99._rel_ev`, preserved PSM `covariates`, R/Py `cointegration`, Py VAR `1.0 / np.abs(m.roots)`, R `ri2` FE factors, R/Py Cox `breslow` + `cluster_col`, Py Logit FE + cluster, dynamic Power params |

**Final PhD Econometric Verdict: PASS (0 Open P0, 0 Open P1).** Production code remains untouched by this auditor.

