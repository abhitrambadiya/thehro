-- 03_churn_by_internet_tech_support.sql
-- Purpose: Compare churn rate across Internet Service and Tech Support status.
-- Note: Tech Support is 'No internet service' when internet_service = 'No'.

SELECT
    internet_service,
    tech_support,
    COUNT(*) AS customer_count,
    SUM(churn_value) AS churned_customers,
    ROUND(100.0 * AVG(churn_value), 2) AS churn_rate_pct,
    ROUND(AVG(monthly_charges), 2) AS avg_monthly_charges
FROM customers
GROUP BY internet_service, tech_support
ORDER BY churn_rate_pct DESC;
