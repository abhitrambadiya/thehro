-- 05_revenue_lost_by_contract.sql
-- Purpose: Measure monthly recurring revenue lost from churned subscribers
--          and each contract's share of total lost monthly charges.

SELECT
    contract,
    COUNT(*) AS customer_count,
    SUM(churn_value) AS churned_customers,
    ROUND(SUM(monthly_charges), 2) AS total_monthly_charges,
    ROUND(SUM(CASE WHEN churn_value = 1 THEN monthly_charges ELSE 0 END), 2) AS lost_monthly_charges,
    ROUND(
        100.0 * SUM(CASE WHEN churn_value = 1 THEN monthly_charges ELSE 0 END)
        / SUM(SUM(CASE WHEN churn_value = 1 THEN monthly_charges ELSE 0 END)) OVER (),
        2
    ) AS share_of_lost_revenue_pct
FROM customers
GROUP BY contract
ORDER BY lost_monthly_charges DESC;
