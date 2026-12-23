-- 08_highest_churn_segments.sql
-- Purpose: Rank contract x internet service x tenure band segments with at least
--          100 customers by churn rate using a CTE and RANK().

WITH segment_stats AS (
    SELECT
        contract,
        internet_service,
        CASE
            WHEN tenure_months BETWEEN 0 AND 12 THEN '0-12 months'
            WHEN tenure_months BETWEEN 13 AND 24 THEN '13-24 months'
            WHEN tenure_months BETWEEN 25 AND 48 THEN '25-48 months'
            ELSE '49-72 months'
        END AS tenure_band,
        COUNT(*) AS customer_count,
        SUM(churn_value) AS churned_customers,
        ROUND(100.0 * AVG(churn_value), 2) AS churn_rate_pct,
        ROUND(SUM(CASE WHEN churn_value = 1 THEN monthly_charges ELSE 0 END), 2) AS lost_monthly_charges
    FROM customers
    GROUP BY contract, internet_service, tenure_band
    HAVING COUNT(*) >= 100
)
SELECT
    RANK() OVER (ORDER BY churn_rate_pct DESC, churned_customers DESC) AS churn_rank,
    contract,
    internet_service,
    tenure_band,
    customer_count,
    churned_customers,
    churn_rate_pct,
    lost_monthly_charges
FROM segment_stats
ORDER BY churn_rank, customer_count DESC;
