"""Single-command orchestrator: validate -> clean -> SQLite/SQL -> model -> JSON/CSV."""

from pathlib import Path
import sys

# Ensure `python pipeline/run.py` works from the repo root without requiring `-m`.
if __package__ is None or __package__ == "":
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pipeline.clean import clean_dataframe, compute_sanity_checks
from pipeline.db import (
    build_sqlite_db,
    export_looker_csv,
    get_reason_mapping_table,
    run_sql_queries,
)
from pipeline.export_json import export_all_json
from pipeline.model import train_and_evaluate
from pipeline.validate import load_raw_excel, validate_raw_df
from pipeline.config import DB_PATH, LOOKER_CSV_PATH, WEB_DATA_DIR


def main() -> None:
    print("[1/4] Validating and cleaning raw Excel dataset...")
    raw_df = load_raw_excel()
    validation = validate_raw_df(raw_df)
    clean_df = clean_dataframe(raw_df)
    checks = compute_sanity_checks(clean_df)
    print(
        f"  Validated {validation['rows']} rows x {validation['columns']} cols | "
        f"churn={checks['churners']} ({checks['churn_rate']:.2%}) | "
        f"lost=${checks['lost_monthly_charges']:,.2f} / ${checks['total_monthly_charges']:,.2f}"
    )

    print("[2/4] Building SQLite database, running 8 SQL queries, exporting Looker CSV...")
    build_sqlite_db(clean_df)
    sql_results = run_sql_queries()
    reason_mapping = get_reason_mapping_table()
    export_looker_csv()
    print(f"  DB: {DB_PATH}")
    print(f"  Looker CSV: {LOOKER_CSV_PATH}")
    print(f"  Executed {len(sql_results)} SQL queries successfully.")

    print("[3/4] Training and evaluating churn models (5-fold CV + held-out test)...")
    model_artifacts = train_and_evaluate(clean_df)
    for m in model_artifacts["comparison"]:
        t = m["test"]
        print(
            f"  {m['name']}: CV AUC={m['cvRocAucMean']:.4f}±{m['cvRocAucStd']:.4f} | "
            f"Test AUC={t['rocAuc']:.4f}, PR-AUC={t['prAuc']:.4f}, Brier={t['brierScore']:.4f}"
        )

    print(f"[4/4] Exporting JSON artifacts to {WEB_DATA_DIR}...")
    sizes = export_all_json(checks, sql_results, reason_mapping, model_artifacts)
    for name, size in sizes.items():
        print(f"  {name:26s} {size / 1024:6.1f} KB")

    print("\nPipeline completed cleanly.")


if __name__ == "__main__":
    main()
