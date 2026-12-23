"""Load cleaned Telco churn data into SQLite, run all 8 SQL files, and export Looker CSV."""

import sqlite3
import pandas as pd

from pipeline.config import (
    CHURN_REASON_MAP,
    DB_PATH,
    LOOKER_CSV_PATH,
    PROCESSED_DIR,
    SQLITE_COLUMN_MAP,
    SQL_DIR,
)

SQL_METADATA = {
    "01_churn_by_contract.sql": {
        "title": "Churn by contract type",
        "question": "Which contract types have the highest churn rate?",
    },
    "02_churn_by_tenure_band.sql": {
        "title": "Churn by tenure band",
        "question": "When in their tenure do customers leave? (CASE bands)",
    },
    "03_churn_by_internet_tech_support.sql": {
        "title": "Internet service and tech support",
        "question": "How does churn vary across internet type and tech support status?",
    },
    "04_churn_by_payment_method.sql": {
        "title": "Churn by payment method",
        "question": "Which payment methods are associated with higher churn?",
    },
    "05_revenue_lost_by_contract.sql": {
        "title": "Monthly revenue lost by contract",
        "question": "Where is lost monthly recurring revenue concentrated?",
    },
    "06_top_10_churn_reasons.sql": {
        "title": "Top 10 churn reasons",
        "question": "Which specific reasons account for most churners? (Window function)",
    },
    "07_churn_reason_groups.sql": {
        "title": "Churn reasons by group",
        "question": "How do reasons group into Competitor, Service/Support, Price, and Other?",
    },
    "08_highest_churn_segments.sql": {
        "title": "Highest-churn segments (n >= 100)",
        "question": "Which contract x internet x tenure segments rank highest? (CTE + RANK)",
    },
}


def build_sqlite_db(clean_df: pd.DataFrame) -> None:
    """Recreate the SQLite database cleanly from the validated DataFrame."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()

    sql_df = clean_df.rename(columns=SQLITE_COLUMN_MAP).copy()

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            """
            CREATE TABLE customers (
                customer_id TEXT PRIMARY KEY,
                count INTEGER NOT NULL,
                country TEXT NOT NULL,
                state TEXT NOT NULL,
                city TEXT NOT NULL,
                zip_code INTEGER NOT NULL,
                lat_long TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                gender TEXT NOT NULL,
                senior_citizen TEXT NOT NULL,
                partner TEXT NOT NULL,
                dependents TEXT NOT NULL,
                tenure_months INTEGER NOT NULL,
                phone_service TEXT NOT NULL,
                multiple_lines TEXT NOT NULL,
                internet_service TEXT NOT NULL,
                online_security TEXT NOT NULL,
                online_backup TEXT NOT NULL,
                device_protection TEXT NOT NULL,
                tech_support TEXT NOT NULL,
                streaming_tv TEXT NOT NULL,
                streaming_movies TEXT NOT NULL,
                contract TEXT NOT NULL,
                paperless_billing TEXT NOT NULL,
                payment_method TEXT NOT NULL,
                monthly_charges REAL NOT NULL,
                total_charges REAL NOT NULL,
                churn_label TEXT NOT NULL,
                churn_value INTEGER NOT NULL CHECK (churn_value IN (0, 1)),
                churn_score INTEGER NOT NULL,
                cltv INTEGER NOT NULL,
                churn_reason TEXT
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE churn_reason_map (
                churn_reason TEXT PRIMARY KEY,
                reason_group TEXT NOT NULL CHECK (
                    reason_group IN ('Competitor', 'Service or Support', 'Price', 'Other')
                ),
                note TEXT NOT NULL
            );
            """
        )

        sql_df.to_sql("customers", conn, if_exists="append", index=False)
        conn.executemany(
            "INSERT INTO churn_reason_map (churn_reason, reason_group, note) VALUES (?, ?, ?)",
            CHURN_REASON_MAP,
        )
        conn.execute("CREATE INDEX idx_customers_contract ON customers(contract);")
        conn.execute("CREATE INDEX idx_customers_tenure ON customers(tenure_months);")
        conn.execute("CREATE INDEX idx_customers_churn ON customers(churn_value);")
        conn.commit()
    finally:
        conn.close()


def run_sql_queries() -> list[dict]:
    """Execute every .sql file in sql/ against SQLite and return structured results."""
    sql_files = sorted(SQL_DIR.glob("*.sql"))
    if len(sql_files) != 8:
        raise RuntimeError(f"Expected 8 SQL files in {SQL_DIR}, found {len(sql_files)}.")

    results = []
    conn = sqlite3.connect(DB_PATH)
    try:
        for path in sql_files:
            query_text = path.read_text(encoding="utf-8").strip()
            cursor = conn.execute(query_text)
            columns = [desc[0] for desc in cursor.description]
            rows = [
                {col: val for col, val in zip(columns, row)}
                for row in cursor.fetchall()
            ]
            meta = SQL_METADATA.get(
                path.name, {"title": path.stem, "question": ""}
            )
            results.append(
                {
                    "id": path.stem,
                    "filename": path.name,
                    "title": meta["title"],
                    "question": meta["question"],
                    "sql": query_text,
                    "columns": columns,
                    "rows": rows,
                }
            )
    finally:
        conn.close()

    return results


def get_reason_mapping_table() -> list[dict]:
    """Return the full explicit 20-row churn reason mapping with live counts."""
    conn = sqlite3.connect(DB_PATH)
    try:
        rows = conn.execute(
            """
            SELECT
                m.churn_reason,
                m.reason_group,
                m.note,
                COUNT(c.customer_id) AS churned_customers,
                ROUND(100.0 * COUNT(c.customer_id) / (SELECT COUNT(*) FROM customers WHERE churn_value = 1), 2) AS share_of_churners_pct
            FROM churn_reason_map m
            LEFT JOIN customers c
                ON c.churn_reason = m.churn_reason AND c.churn_value = 1
            GROUP BY m.churn_reason, m.reason_group, m.note
            ORDER BY m.reason_group, churned_customers DESC, m.churn_reason;
            """
        ).fetchall()
    finally:
        conn.close()

    return [
        {
            "churnReason": r[0],
            "reasonGroup": r[1],
            "note": r[2],
            "churnedCustomers": r[3],
            "shareOfChurnersPct": r[4],
        }
        for r in rows
    ]


def export_looker_csv() -> None:
    """Export a flat CSV joined with tenure bands and reason groups for Looker Studio."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        query = """
        SELECT
            c.customer_id,
            c.city,
            c.state,
            c.zip_code,
            c.latitude,
            c.longitude,
            c.gender,
            c.senior_citizen,
            c.partner,
            c.dependents,
            c.tenure_months,
            CASE
                WHEN c.tenure_months BETWEEN 0 AND 12 THEN '0-12 months'
                WHEN c.tenure_months BETWEEN 13 AND 24 THEN '13-24 months'
                WHEN c.tenure_months BETWEEN 25 AND 48 THEN '25-48 months'
                ELSE '49-72 months'
            END AS tenure_band,
            c.phone_service,
            c.multiple_lines,
            c.internet_service,
            c.online_security,
            c.online_backup,
            c.device_protection,
            c.tech_support,
            c.streaming_tv,
            c.streaming_movies,
            c.contract,
            c.paperless_billing,
            c.payment_method,
            c.monthly_charges,
            c.total_charges,
            c.churn_label,
            c.churn_value,
            c.cltv,
            c.churn_reason,
            COALESCE(m.reason_group, 'Retained') AS reason_group
        FROM customers c
        LEFT JOIN churn_reason_map m
            ON c.churn_reason = m.churn_reason
        ORDER BY c.customer_id;
        """
        df = pd.read_sql_query(query, conn)
        df.to_csv(LOOKER_CSV_PATH, index=False)
    finally:
        conn.close()


def main() -> None:
    from pipeline.clean import clean_dataframe
    from pipeline.validate import load_raw_excel, validate_raw_df

    raw_df = load_raw_excel()
    validate_raw_df(raw_df)
    clean_df = clean_dataframe(raw_df)
    build_sqlite_db(clean_df)
    export_looker_csv()
    results = run_sql_queries()

    print(f"SQLite DB written: {DB_PATH}")
    print(f"Looker CSV written: {LOOKER_CSV_PATH}")
    for q in results:
        print(f"\n=== {q['filename']} ({len(q['rows'])} rows) ===")
        for row in q["rows"]:
            print(" ", row)


if __name__ == "__main__":
    main()
