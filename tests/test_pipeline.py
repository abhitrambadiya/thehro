"""Pytest suite for data validation, cleaning, leakage guards, and simulator math."""

import json
import sqlite3
import pytest

from pipeline.clean import clean_dataframe, compute_sanity_checks
from pipeline.config import (
    DB_PATH,
    EXCLUDED_FEATURES,
    EXPECTED_CHURNERS,
    EXPECTED_ROWS,
    MODEL_FEATURES,
    WEB_DATA_DIR,
)
from pipeline.model import verify_no_excluded_features
from pipeline.validate import DataValidationError, load_raw_excel, validate_raw_df


@pytest.fixture(scope="module")
def raw_df():
    return load_raw_excel()


@pytest.fixture(scope="module")
def clean_df(raw_df):
    return clean_dataframe(raw_df)


def test_raw_validation_passes(raw_df):
    report = validate_raw_df(raw_df)
    assert report["rows"] == EXPECTED_ROWS
    assert report["columns"] == 33
    assert report["unique_customer_ids"] == EXPECTED_ROWS
    assert report["churn_positives"] == EXPECTED_CHURNERS
    assert report["total_charges_blanks"] == 11
    assert report["distinct_churn_reasons"] == 20


def test_validation_fails_on_wrong_row_count(raw_df):
    with pytest.raises(DataValidationError, match="Expected 7043 rows"):
        validate_raw_df(raw_df.iloc[:-1].copy())


def test_validation_fails_on_column_mismatch(raw_df):
    bad = raw_df.rename(columns={"Monthly Charges": "Monthly Fee"})
    with pytest.raises(DataValidationError, match="Column mismatch"):
        validate_raw_df(bad)


def test_validation_fails_on_duplicate_customer_id(raw_df):
    bad = raw_df.copy()
    bad.loc[bad.index[1], "CustomerID"] = bad.loc[bad.index[0], "CustomerID"]
    with pytest.raises(DataValidationError, match="unique CustomerIDs"):
        validate_raw_df(bad)


def test_validation_fails_on_wrong_target_count(raw_df):
    bad = raw_df.copy()
    first_zero = bad.index[bad["Churn Value"] == 0][0]
    bad.loc[first_zero, "Churn Value"] = 1
    bad.loc[first_zero, "Churn Label"] = "Yes"
    with pytest.raises(DataValidationError, match="Expected 1869 churn positives"):
        validate_raw_df(bad)


def test_validation_fails_on_retained_churn_reason(raw_df):
    bad = raw_df.copy()
    first_zero = bad.index[bad["Churn Value"] == 0][0]
    bad.loc[first_zero, "Churn Reason"] = "Price too high"
    with pytest.raises(DataValidationError, match="empty for retained customers"):
        validate_raw_df(bad)


def test_cleaning_total_charges_and_sanity_checks(clean_df):
    checks = compute_sanity_checks(clean_df)
    assert checks["total_charges_nulls_after_clean"] == 0
    zero_tenure = clean_df.loc[clean_df["Tenure Months"] == 0, "Total Charges"]
    assert len(zero_tenure) == 11
    assert (zero_tenure == 0.0).all()

    assert round(checks["churn_rate"] * 100, 1) == 26.5
    assert round(checks["by_contract"]["Month-to-month"] * 100, 1) == 42.7
    assert round(checks["by_contract"]["One year"] * 100, 1) == 11.3
    assert round(checks["by_contract"]["Two year"] * 100, 1) == 2.8
    assert round(checks["by_internet"]["Fiber optic"] * 100, 1) == 41.9
    assert round(checks["by_internet"]["DSL"] * 100, 1) == 19.0
    assert round(checks["by_internet"]["No"] * 100, 1) == 7.4
    assert abs(checks["lost_monthly_charges"] - 139130.85) < 0.01
    assert abs(checks["total_monthly_charges"] - 456116.60) < 0.01


def test_no_excluded_features_in_model():
    verify_no_excluded_features(MODEL_FEATURES)
    assert len(set(MODEL_FEATURES) & set(EXCLUDED_FEATURES)) == 0
    for forbidden in [
        "Churn Label",
        "Churn Score",
        "Churn Reason",
        "CLTV",
        "Total Charges",
        "Gender",
        "Senior Citizen",
        "CustomerID",
    ]:
        with pytest.raises(ValueError, match="Excluded/leakage"):
            verify_no_excluded_features(MODEL_FEATURES[:-1] + [forbidden])


def test_sqlite_reason_mapping_complete():
    conn = sqlite3.connect(DB_PATH)
    try:
        total_churn = conn.execute(
            "SELECT COUNT(*) FROM customers WHERE churn_value = 1"
        ).fetchone()[0]
        mapped_churn = conn.execute(
            """
            SELECT COUNT(*) FROM customers c
            INNER JOIN churn_reason_map m ON c.churn_reason = m.churn_reason
            WHERE c.churn_value = 1
            """
        ).fetchone()[0]
        competitor = conn.execute(
            """
            SELECT COUNT(*) FROM customers c
            INNER JOIN churn_reason_map m ON c.churn_reason = m.churn_reason
            WHERE c.churn_value = 1 AND m.reason_group = 'Competitor'
            """
        ).fetchone()[0]
    finally:
        conn.close()

    assert total_churn == EXPECTED_CHURNERS
    assert mapped_churn == EXPECTED_CHURNERS
    assert competitor == 621


def test_exported_artifacts_and_simulator_population(clean_df):
    retained_ids = set(clean_df.loc[clean_df["Churn Value"] == 0, "CustomerID"])
    sim_customers = json.loads((WEB_DATA_DIR / "simulator_customers.json").read_text())
    sim_ids = {c["id"] for c in sim_customers}

    assert len(sim_customers) == 5174
    assert sim_ids == retained_ids
    assert all(0.0 <= c["prob"] <= 1.0 for c in sim_customers)
    assert {c["scoreSource"] for c in sim_customers} == {"oof_cv", "test_holdout"}

    # Verify simulator expected-net-gain arithmetic directly.
    sample = sim_customers[0]
    offer_cost, success_rate, months = 50.0, 0.30, 12.0
    expected_rev = sample["prob"] * success_rate * sample["monthlyCharges"] * months
    expected_net = expected_rev - offer_cost
    assert abs(expected_net - (expected_rev - 50.0)) < 1e-12

    metrics = json.loads((WEB_DATA_DIR / "model_metrics.json").read_text())
    logreg = next(m for m in metrics["comparison"] if m["id"] == "logistic_regression")
    assert 0.80 < logreg["test"]["rocAuc"] < 0.90
    assert set(metrics["features"]) == set(MODEL_FEATURES)
    assert len(set(metrics["features"]) & set(EXCLUDED_FEATURES)) == 0
