"""Shared paths, schema constants, feature lists, and churn-reason mapping."""

from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_XLSX_PATH = ROOT_DIR / "data" / "raw" / "Telco_customer_churn.xlsx"
RAW_SHEET_NAME = "Telco_Churn"
PROCESSED_DIR = ROOT_DIR / "data" / "processed"
DB_PATH = PROCESSED_DIR / "telco_churn.db"
LOOKER_CSV_PATH = PROCESSED_DIR / "looker_studio_export.csv"
SQL_DIR = ROOT_DIR / "sql"
WEB_DATA_DIR = ROOT_DIR / "web" / "public" / "data"

RANDOM_SEED = 42
TEST_SIZE = 0.2
CV_FOLDS = 5

EXPECTED_ROWS = 7043
EXPECTED_CHURNERS = 1869
EXPECTED_TOTAL_CHARGES_BLANKS = 11

EXPECTED_COLUMNS = [
    "CustomerID",
    "Count",
    "Country",
    "State",
    "City",
    "Zip Code",
    "Lat Long",
    "Latitude",
    "Longitude",
    "Gender",
    "Senior Citizen",
    "Partner",
    "Dependents",
    "Tenure Months",
    "Phone Service",
    "Multiple Lines",
    "Internet Service",
    "Online Security",
    "Online Backup",
    "Device Protection",
    "Tech Support",
    "Streaming TV",
    "Streaming Movies",
    "Contract",
    "Paperless Billing",
    "Payment Method",
    "Monthly Charges",
    "Total Charges",
    "Churn Label",
    "Churn Value",
    "Churn Score",
    "CLTV",
    "Churn Reason",
]

# Exact 16 features permitted in the churn model.
MODEL_NUMERIC_FEATURES = [
    "Tenure Months",
    "Monthly Charges",
]

MODEL_CATEGORICAL_FEATURES = [
    "Partner",
    "Dependents",
    "Phone Service",
    "Multiple Lines",
    "Internet Service",
    "Online Security",
    "Online Backup",
    "Device Protection",
    "Tech Support",
    "Streaming TV",
    "Streaming Movies",
    "Contract",
    "Paperless Billing",
    "Payment Method",
]

MODEL_FEATURES = MODEL_NUMERIC_FEATURES + MODEL_CATEGORICAL_FEATURES

# Explicitly excluded columns (target, leakage, unclear origin, IDs, location,
# redundant total charges, and demographic attributes excluded from offer logic).
EXCLUDED_FEATURES = [
    "CustomerID",
    "Count",
    "Country",
    "State",
    "City",
    "Zip Code",
    "Lat Long",
    "Latitude",
    "Longitude",
    "Gender",
    "Senior Citizen",
    "Total Charges",
    "Churn Label",
    "Churn Value",
    "Churn Score",
    "CLTV",
    "Churn Reason",
]

TARGET_COLUMN = "Churn Value"

# Mapping from Excel column names to clean snake_case SQLite column names.
SQLITE_COLUMN_MAP = {
    "CustomerID": "customer_id",
    "Count": "count",
    "Country": "country",
    "State": "state",
    "City": "city",
    "Zip Code": "zip_code",
    "Lat Long": "lat_long",
    "Latitude": "latitude",
    "Longitude": "longitude",
    "Gender": "gender",
    "Senior Citizen": "senior_citizen",
    "Partner": "partner",
    "Dependents": "dependents",
    "Tenure Months": "tenure_months",
    "Phone Service": "phone_service",
    "Multiple Lines": "multiple_lines",
    "Internet Service": "internet_service",
    "Online Security": "online_security",
    "Online Backup": "online_backup",
    "Device Protection": "device_protection",
    "Tech Support": "tech_support",
    "Streaming TV": "streaming_tv",
    "Streaming Movies": "streaming_movies",
    "Contract": "contract",
    "Paperless Billing": "paperless_billing",
    "Payment Method": "payment_method",
    "Monthly Charges": "monthly_charges",
    "Total Charges": "total_charges",
    "Churn Label": "churn_label",
    "Churn Value": "churn_value",
    "Churn Score": "churn_score",
    "CLTV": "cltv",
    "Churn Reason": "churn_reason",
}

# Explicit mapping for SQL query #7.
# Borderline note: "Lack of affordable download/upload speed" mentions both
# affordability and speed; it is mapped to Price because "affordable" frames
# the complaint around value/pricing.
CHURN_REASON_MAP = [
    ("Competitor offered higher download speeds", "Competitor", "Direct competitor advantage"),
    ("Competitor offered more data", "Competitor", "Direct competitor advantage"),
    ("Competitor made better offer", "Competitor", "Direct competitor advantage"),
    ("Competitor had better devices", "Competitor", "Direct competitor advantage"),
    ("Attitude of support person", "Service or Support", "Support interaction quality"),
    ("Attitude of service provider", "Service or Support", "Provider attitude"),
    ("Network reliability", "Service or Support", "Service quality and uptime"),
    ("Product dissatisfaction", "Service or Support", "Overall product experience"),
    ("Service dissatisfaction", "Service or Support", "Overall service experience"),
    ("Lack of self-service on Website", "Service or Support", "Digital support gap"),
    ("Limited range of services", "Service or Support", "Service catalog gap"),
    ("Poor expertise of phone support", "Service or Support", "Support capability"),
    ("Poor expertise of online support", "Service or Support", "Support capability"),
    ("Price too high", "Price", "Base pricing complaint"),
    ("Extra data charges", "Price", "Usage or overage charge"),
    ("Long distance charges", "Price", "Usage charge"),
    (
        "Lack of affordable download/upload speed",
        "Price",
        "Borderline (price vs. speed); mapped to Price because 'affordable' frames it as value/pricing",
    ),
    ("Don't know", "Other", "Unspecified reason"),
    ("Moved", "Other", "Relocation (mostly non-addressable)"),
    ("Deceased", "Other", "Subscriber passed away (non-addressable)"),
]
