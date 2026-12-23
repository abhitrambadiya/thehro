# Interview Notes: Telecom Churn & Revenue Risk

15 likely data analytics / ML interview questions with crisp, honest answers grounded in this project's actual pipeline outputs.

---

### 1. Walk me through the problem and your main takeaway in 30 seconds.
In IBM's fictional California telecom sample (7,043 customers), **1,869 left (26.5%)**, representing **$139,131 of $456,117 in monthly charges (30.5%)**. Churn concentrates heavily in **month-to-month contracts (42.7% churn; 86.9% of lost monthly revenue)** and **first-year subscribers (31.0% of customers, 55.5% of churners)**, while **Service or Support** reasons (**42.4%**) outweigh **Competitor** offers (**33.2%**). I built a reproducible Python/SQLite pipeline, an explainable Logistic Regression model (**0.8465 test ROC-AUC**), and an interactive retention simulator to prioritize offers by expected net revenue gain.

### 2. Why did you ship Logistic Regression instead of Random Forest or Histogram Gradient Boosting?
On 5-fold stratified CV and the held-out test set, all three models were nearly tied:
- **Logistic Regression:** CV AUC `0.8582 ± 0.0125`, Test AUC `0.8465`, Brier `0.1368`
- **Random Forest:** CV AUC `0.8586 ± 0.0078`, Test AUC `0.8488`, Brier `0.1348`
- **Histogram Gradient Boosting:** CV AUC `0.8583 ± 0.0081`, Test AUC `0.8496`, Brier `0.1349`

Giving up **0.0031 ROC-AUC** buys full explainability (coefficients & odds ratios), well-calibrated probabilities out of the box, and exact in-browser TypeScript scoring (`max |TS - sklearn| = 1.11e-16`) with zero server runtime.

### 3. What is data leakage, and how did you prevent it?
Leakage happens when information unavailable at prediction time — or derived from the target — sneaks into model features or preprocessing. In this dataset:
- `Churn Score` (values 65–100 for churners vs. 5–80 for retained), `Churn Label`, and `Churn Reason` directly reflect or encode the outcome.
- `CLTV` has unclear post-hoc derivation.
- Preprocessing (`StandardScaler`, `OneHotEncoder`) is fitted **strictly inside a scikit-learn `Pipeline`** on training folds only.
- A unit test asserts zero overlap with `EXCLUDED_FEATURES`, and a guard fails loudly if Logistic Regression test ROC-AUC exceeds `0.90`.

### 4. Why is accuracy not enough for churn modeling?
A naive model that predicts "stay" for everyone gets **73.5% accuracy** (5,174 / 7,043) while catching **0% of churners**. That's why I report **ROC-AUC (0.8465)**, **PR-AUC (0.6422)**, **Precision (64.4%)**, **Recall (56.7%)**, the **confusion matrix** (TN=918, FP=117, FN=162, TP=212 at 0.50), and **Brier score (0.1368)** for probability quality. Even more importantly, the business cutoff isn't `0.50` — it's expected net gain `> $0`.

### 5. Why didn't you use SMOTE, oversampling, or `class_weight='balanced'`?
Oversampling and class weights distort predicted base-rate probabilities, pushing scores artificially upward. Because the simulator plugs predicted probability directly into a **dollar equation** (`p × success_rate × monthly_charge × months − offer_cost`), I need **calibrated probabilities** matching real churn rates (checked via the Brier score and 10-bin calibration chart), not distorted risk scores.

### 6. How did you avoid scoring customers with a model trained on them in the simulator?
I split the 5,174 retained customers cleanly:
- **4,139** retained customers in the 80% training split were scored using **5-fold stratified CV out-of-fold predictions** (`cross_val_predict`).
- **1,035** retained customers in the 20% test split were scored using the final Logistic Regression fitted on the **training split only**.
Every single customer in the simulator has a strictly out-of-sample probability without contaminating the test set.

### 7. What did you find in the calibration chart?
Most bins track the `y = x` diagonal closely (e.g., 0–10%: mean predicted 3.5% vs. observed 4.3%; 70–80%: 74.6% vs. 73.1%). There is a small dip in the 40–50% bin (45.0% predicted vs. 35.0% observed, `n = 103`), which is normal finite-sample variance on a 1,409-row test set. The 90–100% bin is empty (0 test rows). Overall Brier score is `0.1368`.

### 8. Can you conclude that adding Tech Support to Fiber optic customers *causes* churn to drop from 49.4% to 22.6%?
**No.** That's an observational association, not proof of cause. Customers with tech support also pay higher average bills ($101.18 vs. $87.74) and may differ in tenure, digital comfort, or loyalty (selection bias). To measure causal retention lift, you would run a randomized A/B holdout experiment.

### 9. Why did you exclude `Gender`, `Senior Citizen`, and `Total Charges`?
- `Gender` and `Senior Citizen`: retention offers should not discriminate or depend on demographic attributes (they may be inspected during exploratory analysis only).
- `Total Charges`: roughly equals `Tenure Months × Monthly Charges`, adding collinearity without independent signal. I still cleaned its 11 blank rows (all at `Tenure Months = 0` → `0.0`) for SQL integrity.

### 10. Wait — what about `Dependents` and `Partner`? Aren't those sensitive too?
Great catch — yes. `Dependents = Yes` actually has the **largest negative coefficient (−1.63; 6.5% churn vs. 32.6% for No)**, a well-known artifact of IBM's extended dataset. I kept them per project spec and documented the fairness/proxy review explicitly in Limitations. In production, legal/compliance should review whether household-status signals are permitted for offer targeting.

### 11. Explain the collinearity among `No internet service`, `Internet Service`, and `Monthly Charges`.
Six add-on columns carry `"No internet service"` whenever `Internet Service = "No"`, and `Multiple Lines` carries `"No phone service"` when `Phone Service = "No"`. Also `Monthly Charges` is largely determined by service selections. L2-regularized Logistic Regression still predicts and calibrates accurately (`0.8465` AUC), so I flagged that individual odds ratios must be read as **joint conditional associations**, not standalone marginal changes.

### 12. What are the biggest flaws in your revenue-risk simulator formula?
Three honest caveats:
1. It measures **gross incremental revenue**, not profit (ignores gross margin and service costs).
2. It assumes a **uniform success rate** (default 30%) regardless of risk tier or offer type.
3. It multiplies by a fixed window (default 12 months) with **no post-save hazard decay or discounting**.
Under defaults ($50 cost, 30% success, 12 mo), it targets **1,519 of 5,174 retained customers (29.4%)** for **$189,259** expected gross revenue saved, **$75,950** offer cost, and **$113,309** expected net gain — strictly labeled as assumption-driven scenario estimates.

### 13. Why is CLTV shown in the Top 100 table but excluded from totals?
IBM's sample file gives `CLTV` values from `2003` to `6500`, but the unit, time horizon, and calculation formula aren't documented. Adding an undefined score to USD revenue totals would be misleading, so it appears strictly as extra context.

### 14. How did you map the 20 raw churn reasons into 4 groups?
Using an explicit SQLite lookup table (`churn_reason_map`) joined in SQL Query #7 and rendered in full on the site:
- **Service or Support:** 792 (42.4%)
- **Competitor:** 621 (33.2%)
- **Price:** 243 (13.0%)
- **Other:** 213 (11.4%)
I explicitly documented the borderline mapping: `"Lack of affordable download/upload speed"` (44 rows) went to **Price** because "affordable" frames it as value/pricing. I also flagged `"Moved"` (53) and `"Deceased"` (6) as mostly non-addressable churn.

### 15. How did you verify the browser dashboard matches the Python model?
`pipeline/export_json.py` exports exact full-precision `StandardScaler` means/scales, intercept, coefficients, and 20 diverse customer fixtures (`parity_cases.json`, including `Tenure Months = 0`, `No internet service`, and `No phone service`). `tests/test_parity.mjs` executes the exact TypeScript module (`web/src/lib/churnModel.ts`) used by the UI in Node and asserts `|TS - sklearn| < 1e-6`. Actual max difference is **`1.110e-16`**.
