"""Export compact JSON artifacts consumed by the static React dashboard."""

from datetime import datetime, timezone
import json
from pathlib import Path

from pipeline.config import (
    EXCLUDED_FEATURES,
    MODEL_FEATURES,
    WEB_DATA_DIR,
)


def _write_json(path: Path, payload: object, indent: int | None = 2) -> int:
    text = json.dumps(payload, indent=indent, separators=(",", ":") if indent is None else None)
    path.write_text(text, encoding="utf-8")
    return path.stat().st_size


def export_all_json(
    sanity_checks: dict,
    sql_results: list[dict],
    reason_mapping: list[dict],
    model_artifacts: dict,
) -> dict[str, int]:
    """Write all JSON files to web/public/data/ and return file sizes in bytes."""
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)

    logreg = next(
        m for m in model_artifacts["comparison"] if m["id"] == "logistic_regression"
    )
    sql_by_id = {q["id"]: q["rows"] for q in sql_results}

    summary = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "kpis": {
            "totalCustomers": sanity_checks["rows"],
            "churnedCustomers": sanity_checks["churners"],
            "retainedCustomers": sanity_checks["retained"],
            "churnRatePct": round(sanity_checks["churn_rate"] * 100, 1),
            "churnRateExact": sanity_checks["churn_rate"],
            "lostMonthlyCharges": sanity_checks["lost_monthly_charges"],
            "totalMonthlyCharges": sanity_checks["total_monthly_charges"],
            "lostMonthlySharePct": round(sanity_checks["lost_monthly_share"] * 100, 1),
            "testRocAuc": logreg["test"]["rocAuc"],
            "testPrAuc": logreg["test"]["prAuc"],
            "testBrier": logreg["test"]["brierScore"],
        },
        "findings": {
            "contractChurn": sql_by_id["01_churn_by_contract"],
            "revenueLostByContract": sql_by_id["05_revenue_lost_by_contract"],
            "tenureBands": sql_by_id["02_churn_by_tenure_band"],
            "internetTechSupport": sql_by_id["03_churn_by_internet_tech_support"],
            "reasonGroups": sql_by_id["07_churn_reason_groups"],
            "first12ShareCustomersPct": round(sanity_checks["first_12_share_customers"] * 100, 1),
            "first12ShareChurnersPct": round(sanity_checks["first_12_share_churners"] * 100, 1),
            "byInternet": sanity_checks["by_internet"],
        },
        "dataChecks": {
            "totalChargesNullsAfterClean": sanity_checks["total_charges_nulls_after_clean"],
            "rawTotalChargesBlanks": 11,
            "modelFeatureCount": len(MODEL_FEATURES),
            "modelFeatures": MODEL_FEATURES,
            "excludedFeatures": EXCLUDED_FEATURES,
        },
    }

    sql_payload = {
        "queries": sql_results,
        "reasonMapping": reason_mapping,
    }

    model_metrics_payload = {
        "splitInfo": model_artifacts["splitInfo"],
        "features": model_artifacts["features"],
        "excludedFeatures": model_artifacts["excludedFeatures"],
        "comparison": model_artifacts["comparison"],
        "drivers": model_artifacts["drivers"],
        "encodedFeatureCount": model_artifacts["modelParams"]["encodedFeatureCount"],
    }

    sizes = {
        "summary.json": _write_json(WEB_DATA_DIR / "summary.json", summary, indent=2),
        "sql_results.json": _write_json(WEB_DATA_DIR / "sql_results.json", sql_payload, indent=2),
        "model_metrics.json": _write_json(WEB_DATA_DIR / "model_metrics.json", model_metrics_payload, indent=2),
        "model_params.json": _write_json(WEB_DATA_DIR / "model_params.json", model_artifacts["modelParams"], indent=2),
        "parity_cases.json": _write_json(WEB_DATA_DIR / "parity_cases.json", model_artifacts["parityCases"], indent=2),
        # Compact JSON for the 5,174 retained customers to keep static downloads small.
        "simulator_customers.json": _write_json(
            WEB_DATA_DIR / "simulator_customers.json",
            model_artifacts["simulatorCustomers"],
            indent=None,
        ),
    }
    return sizes
