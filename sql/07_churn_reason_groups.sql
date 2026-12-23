-- 07_churn_reason_groups.sql
-- Purpose: Roll up the 20 raw churn reasons into four explicit groups
--          (Competitor, Service or Support, Price, Other) via churn_reason_map.
-- Borderline note: 'Lack of affordable download/upload speed' (44 rows) is
--          mapped to Price because 'affordable' frames it as value/pricing.

SELECT
    m.reason_group,
    COUNT(*) AS churned_customers,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_of_churners_pct,
    ROUND(SUM(c.monthly_charges), 2) AS lost_monthly_charges
FROM customers c
INNER JOIN churn_reason_map m
    ON c.churn_reason = m.churn_reason
WHERE c.churn_value = 1
GROUP BY m.reason_group
ORDER BY churned_customers DESC;
