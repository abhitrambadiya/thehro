-- 04_churn_by_payment_method.sql
-- Purpose: Compare churn rate, counts, and average monthly bill by payment method.

SELECT
    payment_method,
    COUNT(*) AS customer_count,
    SUM(churn_value) AS churned_customers,
    ROUND(100.0 * AVG(churn_value), 2) AS churn_rate_pct,
    ROUND(AVG(monthly_charges), 2) AS avg_monthly_charges
FROM customers
GROUP BY payment_method
ORDER BY churn_rate_pct DESC;
