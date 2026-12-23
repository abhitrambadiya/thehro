# Telecom Churn & Revenue Risk Dashboard

Portfolio analytics and explainable ML project built on IBM's fictional California telecom sample dataset (7,043 subscribers, 1 quarter). Answers who leaves, when they leave, why they say they leave, how well churn can be predicted from account/service details, and which current subscribers warrant a retention offer under explicit cost assumptions.

- **Live dashboard:** _Pending first deploy — run `npm run build && npx wrangler deploy` in `web/` (see Deployment below)._
- **Screenshot:** _Pending first deploy — capture after deploying or from `npm run preview`._
- **Repository:** [github.com/abhitrambadiya/thehro](https://github.com/abhitrambadiya/thehro)

> **Scope warning:** The source dataset is fictional, covers a single US state (California) and one quarter, and contains no offer costs or satisfaction scores. It says nothing about Jio or Indian telecom customers.

---

## Problem

Retention budgets are limited. In IBM's sample, **1,869 of 7,043 customers left (26.5%)**, representing **$139,131 of $456,117 in monthly charges (30.5%)**. The goal is to separate churn drivers from noise, build a calibrated and explainable churn model, and rank current customers by expected net revenue gain under adjustable cost assumptions.

---

## Three Key Findings

*(All findings are observed associations in fictional sample data, not proof of cause.)*

1. **Month-to-month contracts concentrate lost revenue:** Month-to-month subscribers churn at **42.7%** (1,655 of 3,875) and account for **86.9% ($120,847/mo)** of lost monthly charges — vs. **11.3%** ($14,118/mo) on one-year contracts and **2.8%** ($4,165/mo) on two-year contracts.
2. **First-year subscribers & unassisted fiber optic drive departures:** Customers in months **0–12** are **31.0%** of the base (2,186) but **55.5%** of churners (1,037; **47.4%** churn rate). Fiber optic subscribers without tech support churn at **49.4%** vs. **22.6%** with tech support (note: bundled plans often skew toward longer tenure).
3. **Service or support reasons exceed competitor offers:** Using an explicit 20-to-4 mapping table (`sql/07_churn_reason_groups.sql`), **Service or Support** drives **792 exits (42.4%, $58,314/mo)** ahead of **Competitor** offers (**621, 33.2%, $46,601/mo**), **Price** (**243, 13.0%**), and **Other** (**213, 11.4%**). `"Lack of affordable download/upload speed"` (44) is borderline and mapped to Price; `"Moved"` (53) and `"Deceased"` (6) are largely non-addressable.

---

## Method & Model Results

- **Validation & cleaning (`pipeline/validate.py`, `pipeline/clean.py`):** Fails loudly on unexpected row count, column drift, duplicate `CustomerID`, wrong target count, or filled `Churn Reason` on retained rows. Converts `Total Charges` from text to float; fills all 11 blank values (all at `Tenure Months = 0`) with `0.0`.
- **SQLite & SQL (`sql/01`–`08`):** Loads `customers` and explicit `churn_reason_map` into `data/processed/telco_churn.db`, runs 8 standalone commented queries (`CASE` bands, window functions, `CTE` + `RANK()`), and exports `data/processed/looker_studio_export.csv`.
- **Modeling (`pipeline/model.py`):** Stratified 80/20 split (seed `42`), 5-fold stratified CV on training data, preprocessing strictly inside scikit-learn `Pipeline`s. Uses **16 account/service features** with **no oversampling or class weights** (preserving calibrated probabilities for money calculations). Excludes `Churn Label`, `Churn Score`, `Churn Reason`, `CLTV`, `Total Charges`, `Gender`, `Senior Citizen`, IDs, and location fields.

| Model | CV ROC-AUC | Test ROC-AUC | Test PR-AUC | Precision (@0.50) | Recall (@0.50) | Brier |
|---|---:|---:|---:|---:|---:|---:|
| **Logistic Regression (Shipped)** | **0.8582 ± 0.0125** | **0.8465** | **0.6422** | **64.4%** | **56.7%** | **0.1368** |
| Random Forest | 0.8586 ± 0.0078 | 0.8488 | 0.6544 | 65.8% | 52.4% | 0.1348 |
| Histogram Gradient Boosting | 0.8583 ± 0.0081 | 0.8496 | 0.6619 | 65.3% | 55.4% | 0.1349 |

- **Test confusion matrix (Logistic Regression @ 0.50):** TN = `918`, FP = `117`, FN = `162`, TP = `212`.
- **Out-of-sample simulator scoring:** Scores all **5,174** current customers (`Churn Value = 0`): **4,139** train-split retained rows via 5-fold CV OOF and **1,035** test-split retained rows via the train-fitted model.
- **Default simulator scenario** (`$50` offer cost, `30%` success rate, `12` months saved): targets **1,519** customers (**29.4%**), **$189,259** expected gross revenue saved, **$75,950** total offer cost, **$113,309** expected net gain.
- **Browser parity:** `web/src/lib/churnModel.ts` reproduces scikit-learn probabilities in TypeScript across 20 diverse test cases with max error **`1.110e-16`**.

---

## Limitations

- Fictional single-quarter California snapshot; do not generalize to real operators or India/Jio.
- Observational associations cannot prove causal retention lift (run a randomized holdout test before rolling out offers).
- Simulator estimates **gross incremental revenue, not profit** — it ignores margin, cannibalization, non-uniform offer conversion across risk tiers, and post-save survival decay.
- `CLTV` has no documented unit or derivation in the IBM file; shown as context only and excluded from totals.
- `Dependents` and `Partner` remain in the feature set per spec (`Dependents = Yes` carries the largest negative coefficient, `−1.63`, a known quirk of IBM's extended dataset); production teams should review household-status fairness policy.
- Six add-on columns duplicate `"No internet service"` and `Multiple Lines` duplicates `"No phone service"`, overlapping with `Internet Service`, `Phone Service`, and `Monthly Charges`.

---

## Data Setup (raw file not committed)

`data/raw/` is listed in `.gitignore`. Download IBM's extended **`Telco_customer_churn.xlsx`** sample (7,043 rows × 33 columns, sheet `Telco_Churn`) from IBM Community / Cognos Analytics sample datasets or a trusted Kaggle mirror of the IBM extended workbook, check the license terms on the download page before redistributing, and place it at:

```text
data/raw/Telco_customer_churn.xlsx
```

---

## How to Run Locally

```bash
# 1. Python environment & full pipeline
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python pipeline/run.py

# 2. Run verification tests
pytest -v
node tests/test_parity.mjs

# 3. Run or build the web dashboard
cd web
npm install
npm run dev      # local dev server
npm run build    # TypeScript check + production build in web/dist/
```

---

## Deployment (Cloudflare Workers Static Assets)

First-time deploy from `web/` (never paste tokens into source code):

```bash
cd web
npx wrangler login
npm run build && npx wrangler deploy
```

Configuration lives in `web/wrangler.jsonc` (`compatibility_date: "2026-12-23"`, `assets.directory: "./dist"`, `not_found_handling: "single-page-application"`).

---

## Repository Structure

```text
pipeline/   Python validation, cleaning, SQLite runner, modeling, JSON export (`run.py`)
sql/        8 standalone commented SQL analysis queries
web/        Vite + React + TypeScript + Recharts static dashboard + `wrangler.jsonc`
tests/      pytest pipeline/leakage tests + Node TypeScript parity & simulator tests
docs/       INTERVIEW_NOTES.md, RESUME_BULLETS.md, LOOKER_STUDIO.md
```
