-- 06_top_10_churn_reasons.sql
-- Purpose: List the 10 most frequently cited churn reasons and each reason's
--          share of all churned customers using a SQL window function.

SELECT
    churn_reason,
    COUNT(*) AS churned_customers,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_of_churners_pct,
    ROUND(
        100.0 * SUM(COUNT(*)) OVER (ORDER BY COUNT(*) DESC, churn_reason)
        / SUM(COUNT(*)) OVER (),
        2
    ) AS cumulative_share_pct
FROM customers
WHERE churn_value = 1
  AND churn_reason IS NOT NULL
GROUP BY churn_reason
ORDER BY churned_customers DESC, churn_reason
LIMIT 10;
