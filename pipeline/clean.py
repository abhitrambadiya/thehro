"""Clean validated raw Telco churn data and verify headline sanity checks."""

import pandas as pd

from pipeline.config import CHURN_REASON_MAP
from pipeline.validate import load_raw_excel, validate_raw_df


def clean_dataframe(raw_df: pd.DataFrame) -> pd.DataFrame:
    """Return a clean copy with proper numeric types and trimmed text fields."""
    df = raw_df.copy()

    # Trim whitespace on string columns while keeping genuine NaNs as missing.
    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].where(df[col].isna(), df[col].astype(str).str.strip())

    # Total Charges arrives as text with 11 blanks, all where Tenure Months = 0.
    df["Total Charges"] = pd.to_numeric(df["Total Charges"], errors="coerce")
    tenure_zero_mask = pd.to_numeric(df["Tenure Months"], errors="raise") == 0
    df.loc[tenure_zero_mask & df["Total Charges"].isna(), "Total Charges"] = 0.0

    if df["Total Charges"].isna().any():
        remaining = int(df["Total Charges"].isna().sum())
        raise ValueError(
            f"{remaining} Total Charges values remain missing after Tenure Months = 0 fill."
        )

    # Enforce explicit numeric column types.
    int_cols = ["Count", "Zip Code", "Tenure Months", "Churn Value", "Churn Score", "CLTV"]
    float_cols = ["Latitude", "Longitude", "Monthly Charges", "Total Charges"]
    for col in int_cols:
        df[col] = pd.to_numeric(df[col], errors="raise").astype(int)
    for col in float_cols:
        df[col] = pd.to_numeric(df[col], errors="raise").astype(float)

    # Verify every recorded churn reason is covered by the explicit mapping table.
    known_reasons = {reason for reason, _, _ in CHURN_REASON_MAP}
    actual_reasons = set(df["Churn Reason"].dropna().unique())
    unmapped = sorted(actual_reasons - known_reasons)
    if unmapped:
        raise ValueError(f"Unmapped Churn Reason values found: {unmapped}")

    return df


def compute_sanity_checks(df: pd.DataFrame) -> dict:
    """Compute the headline metrics used to verify the cleaned dataset."""
    churn_rate = float(df["Churn Value"].mean())
    by_contract = (
        df.groupby("Contract")["Churn Value"].mean().round(4).to_dict()
    )
    by_internet = (
        df.groupby("Internet Service")["Churn Value"].mean().round(4).to_dict()
    )
    total_monthly = float(df["Monthly Charges"].sum())
    lost_monthly = float(df.loc[df["Churn Value"] == 1, "Monthly Charges"].sum())
    first_12 = df["Tenure Months"] <= 12
    first_12_share_customers = float(first_12.mean())
    first_12_share_churners = float(
        df.loc[df["Churn Value"] == 1, "Tenure Months"].le(12).mean()
    )

    return {
        "rows": len(df),
        "churners": int(df["Churn Value"].sum()),
        "retained": int((df["Churn Value"] == 0).sum()),
        "churn_rate": round(churn_rate, 4),
        "by_contract": by_contract,
        "by_internet": by_internet,
        "total_monthly_charges": round(total_monthly, 2),
        "lost_monthly_charges": round(lost_monthly, 2),
        "lost_monthly_share": round(lost_monthly / total_monthly, 4),
        "total_charges_nulls_after_clean": int(df["Total Charges"].isna().sum()),
        "first_12_share_customers": round(first_12_share_customers, 4),
        "first_12_share_churners": round(first_12_share_churners, 4),
    }


def main() -> None:
    raw_df = load_raw_excel()
    validation = validate_raw_df(raw_df)
    clean_df = clean_dataframe(raw_df)
    checks = compute_sanity_checks(clean_df)

    print("Validation PASSED:", validation)
    print("\nCleaning sanity checks:")
    print(f"  Rows: {checks['rows']} (churners={checks['churners']}, retained={checks['retained']})")
    print(f"  Churn rate: {checks['churn_rate']:.2%}")
    print(f"  Total Charges nulls after cleaning: {checks['total_charges_nulls_after_clean']}")
    print("  By contract:", {k: f"{v:.1%}" for k, v in checks["by_contract"].items()})
    print("  By internet:", {k: f"{v:.1%}" for k, v in checks["by_internet"].items()})
    print(
        f"  Lost monthly charges: ${checks['lost_monthly_charges']:,.2f} "
        f"of ${checks['total_monthly_charges']:,.2f} ({checks['lost_monthly_share']:.2%})"
    )
    print(
        f"  Tenure 0-12 months: {checks['first_12_share_customers']:.1%} of customers, "
        f"{checks['first_12_share_churners']:.1%} of churners"
    )


if __name__ == "__main__":
    main()
