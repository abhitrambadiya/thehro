-- 01_churn_by_contract.sql
-- Purpose: Measure customer count, churners, and churn rate by contract type.
-- Note: Associations only, not proof of causation.

SELECT
    contract,
    COUNT(*) AS customer_count,
    SUM(churn_value) AS churned_customers,
    ROUND(100.0 * AVG(churn_value), 2) AS churn_rate_pct
FROM customers
GROUP BY contract
ORDER BY churn_rate_pct DESC;
