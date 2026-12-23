"""Strict raw dataset validation that fails loudly on any schema or count drift."""

from pathlib import Path
import pandas as pd

from pipeline.config import (
    EXPECTED_CHURNERS,
    EXPECTED_COLUMNS,
    EXPECTED_ROWS,
    EXPECTED_TOTAL_CHARGES_BLANKS,
    RAW_SHEET_NAME,
    RAW_XLSX_PATH,
)


class DataValidationError(ValueError):
    """Raised when the raw Telco churn file fails validation checks."""


def load_raw_excel(path: Path = RAW_XLSX_PATH) -> pd.DataFrame:
    """Read the raw IBM Telco churn Excel workbook without coercing types early."""
    if not path.exists():
        raise DataValidationError(f"Raw dataset not found at: {path}")
    return pd.read_excel(path, sheet_name=RAW_SHEET_NAME, engine="openpyxl")


def validate_raw_df(df: pd.DataFrame) -> dict:
    """Validate row count, column names, unique CustomerID, target counts, and blanks."""
    if len(df) != EXPECTED_ROWS:
        raise DataValidationError(
            f"Expected {EXPECTED_ROWS} rows, found {len(df)}."
        )

    actual_columns = list(df.columns)
    if actual_columns != EXPECTED_COLUMNS:
        missing = [c for c in EXPECTED_COLUMNS if c not in actual_columns]
        extra = [c for c in actual_columns if c not in EXPECTED_COLUMNS]
        raise DataValidationError(
            f"Column mismatch. Missing={missing}, Extra={extra}, "
            f"OrderMatches={actual_columns == EXPECTED_COLUMNS}."
        )

    if df["CustomerID"].isna().any():
        raise DataValidationError("CustomerID contains missing values.")

    unique_ids = df["CustomerID"].astype(str).str.strip().nunique()
    if unique_ids != EXPECTED_ROWS:
        raise DataValidationError(
            f"Expected {EXPECTED_ROWS} unique CustomerIDs, found {unique_ids}."
        )

    churn_values = pd.to_numeric(df["Churn Value"], errors="coerce")
    if churn_values.isna().any() or not set(churn_values.unique()).issubset({0, 1}):
        raise DataValidationError(
            f"Churn Value must contain only 0 and 1, found: {churn_values.unique().tolist()}."
        )

    churn_count = int(churn_values.sum())
    if churn_count != EXPECTED_CHURNERS:
        raise DataValidationError(
            f"Expected {EXPECTED_CHURNERS} churn positives, found {churn_count}."
        )

    label_expected = churn_values.map({1: "Yes", 0: "No"})
    if (df["Churn Label"].astype(str).str.strip() != label_expected).any():
        raise DataValidationError("Churn Label does not match Churn Value on all rows.")

    tc_text = df["Total Charges"].astype(str).str.strip()
    tc_blank_mask = df["Total Charges"].isna() | (tc_text == "")
    blank_count = int(tc_blank_mask.sum())
    if blank_count != EXPECTED_TOTAL_CHARGES_BLANKS:
        raise DataValidationError(
            f"Expected {EXPECTED_TOTAL_CHARGES_BLANKS} blank Total Charges, found {blank_count}."
        )

    tc_numeric = pd.to_numeric(df["Total Charges"], errors="coerce")
    unexpected_non_numeric = int((tc_numeric.isna() & ~tc_blank_mask).sum())
    if unexpected_non_numeric > 0:
        raise DataValidationError(
            f"Found {unexpected_non_numeric} unexpected non-numeric Total Charges values."
        )

    retained_with_reason = int(
        ((churn_values == 0) & df["Churn Reason"].notna()).sum()
    )
    if retained_with_reason > 0:
        raise DataValidationError(
            f"Expected Churn Reason to be empty for retained customers; found {retained_with_reason} filled."
        )

    churned_without_reason = int(
        ((churn_values == 1) & df["Churn Reason"].isna()).sum()
    )
    if churned_without_reason > 0:
        raise DataValidationError(
            f"Found {churned_without_reason} churned customers missing Churn Reason."
        )

    return {
        "rows": len(df),
        "columns": len(actual_columns),
        "unique_customer_ids": unique_ids,
        "churn_positives": churn_count,
        "churn_rate": churn_count / len(df),
        "total_charges_blanks": blank_count,
        "distinct_churn_reasons": int(df["Churn Reason"].dropna().nunique()),
    }


def main() -> None:
    df = load_raw_excel()
    report = validate_raw_df(df)
    print("Raw validation PASSED:")
    for key, value in report.items():
        print(f"  {key}: {value}")


if __name__ == "__main__":
    main()
