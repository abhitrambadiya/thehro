# Resume Bullets (Verified Pipeline Outputs Only)

Copy any bullet below into your resume — every figure comes directly from `pipeline/run.py`, `pytest`, `tests/test_parity.mjs`, and the default simulator scenario (`$50` offer cost, `30%` success rate, `12` months saved).

- Built an end-to-end **telecom churn and revenue-risk pipeline** (Python, SQLite, 8 standalone SQL queries with CTEs, `CASE` bands, window functions, and `RANK()`) on IBM's 7,043-row California sample, isolating that **month-to-month contracts (42.7% churn)** drive **86.9% ($120,847/mo) of $139,131/mo in lost revenue**, first-year customers generate **55.5% of churners from 31.0% of the base**, and **service/support reasons (42.4%) exceed competitor offers (33.2%)**.

- Trained and compared **Logistic Regression, Random Forest, and Histogram Gradient Boosting** inside leakage-guarded scikit-learn `Pipeline`s (stratified 80/20 split, 5-fold CV, un-weighted calibrated probabilities, excluding `Churn Score`, `CLTV`, `Churn Reason`, and demographic features), shipping **Logistic Regression (0.8465 test ROC-AUC, 0.6422 PR-AUC, 0.1368 Brier)** with **0.0031** AUC gap to gradient boosting for full odds-ratio explainability.

- Deployed a **zero-backend React + TypeScript + Recharts dashboard** on Cloudflare Workers static assets featuring live browser churn inference (**20-case parity test vs. scikit-learn, max error `1.11e-16`**) and an out-of-sample **revenue-risk simulator** over all 5,174 retained customers (default scenario: **1,519 targeted**, **$189,259** expected gross revenue saved vs. **$75,950** offer cost, **$113,309** net gain).
