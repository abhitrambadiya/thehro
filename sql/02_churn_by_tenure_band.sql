-- 02_churn_by_tenure_band.sql
-- Purpose: Group customers into tenure bands (0-12, 13-24, 25-48, 49-72 months)
--          using CASE to see when in their tenure subscribers leave.
--          Also reports each band's share of all customers and share of churners.

WITH banded AS (
    SELECT
        CASE
            WHEN tenure_months BETWEEN 0 AND 12 THEN '0-12 months'
            WHEN tenure_months BETWEEN 13 AND 24 THEN '13-24 months'
            WHEN tenure_months BETWEEN 25 AND 48 THEN '25-48 months'
            ELSE '49-72 months'
        END AS tenure_band,
        CASE
            WHEN tenure_months BETWEEN 0 AND 12 THEN 1
            WHEN tenure_months BETWEEN 13 AND 24 THEN 2
            WHEN tenure_months BETWEEN 25 AND 48 THEN 3
            ELSE 4
        END AS band_order,
        churn_value
    FROM customers
)
SELECT
    tenure_band,
    COUNT(*) AS customer_count,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_of_customers_pct,
    SUM(churn_value) AS churned_customers,
    ROUND(100.0 * SUM(churn_value) / SUM(SUM(churn_value)) OVER (), 2) AS share_of_churners_pct,
    ROUND(100.0 * AVG(churn_value), 2) AS churn_rate_pct
FROM banded
GROUP BY tenure_band, band_order
ORDER BY band_order;
