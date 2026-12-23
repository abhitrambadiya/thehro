"""Train, compare, explain, and extract browser parameters for churn models."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from pipeline.config import (
    CV_FOLDS,
    EXCLUDED_FEATURES,
    MODEL_CATEGORICAL_FEATURES,
    MODEL_FEATURES,
    MODEL_NUMERIC_FEATURES,
    RANDOM_SEED,
    TARGET_COLUMN,
    TEST_SIZE,
)

CLASSIFICATION_THRESHOLD = 0.5


def verify_no_excluded_features(features: list[str]) -> None:
    """Fail loudly if any excluded or leakage column enters the model."""
    overlap = sorted(set(features) & set(EXCLUDED_FEATURES))
    if overlap:
        raise ValueError(f"Excluded/leakage features found in model input: {overlap}")
    if len(features) != 16:
        raise ValueError(f"Expected exactly 16 model features, got {len(features)}.")


def build_pipelines() -> dict[str, Pipeline]:
    """Create scikit-learn Pipelines with all preprocessing inside each Pipeline."""
    logreg_pre = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), MODEL_NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(
                    drop="first", handle_unknown="ignore", sparse_output=False
                ),
                MODEL_CATEGORICAL_FEATURES,
            ),
        ]
    )

    tree_pre = ColumnTransformer(
        transformers=[
            ("num", "passthrough", MODEL_NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                MODEL_CATEGORICAL_FEATURES,
            ),
        ]
    )

    return {
        "logistic_regression": Pipeline(
            [
                ("preprocess", logreg_pre),
                ("model", LogisticRegression(max_iter=1000, random_state=RANDOM_SEED)),
            ]
        ),
        "random_forest": Pipeline(
            [
                ("preprocess", tree_pre),
                (
                    "model",
                    RandomForestClassifier(
                        n_estimators=300,
                        min_samples_leaf=5,
                        random_state=RANDOM_SEED,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "hist_gradient_boosting": Pipeline(
            [
                ("preprocess", tree_pre),
                (
                    "model",
                    HistGradientBoostingClassifier(
                        max_iter=200,
                        learning_rate=0.05,
                        max_leaf_nodes=15,
                        random_state=RANDOM_SEED,
                    ),
                ),
            ]
        ),
    }


MODEL_LABELS = {
    "logistic_regression": "Logistic Regression (Shipped)",
    "random_forest": "Random Forest",
    "hist_gradient_boosting": "Histogram Gradient Boosting",
}


def compute_calibration_bins(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> list[dict]:
    """Compute uniform-width calibration bins from 0.0 to 1.0."""
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    bins = []
    for i in range(n_bins):
        low, high = edges[i], edges[i + 1]
        if i == n_bins - 1:
            mask = (y_prob >= low) & (y_prob <= high)
        else:
            mask = (y_prob >= low) & (y_prob < high)
        count = int(mask.sum())
        bins.append(
            {
                "binLabel": f"{int(low * 100)}–{int(high * 100)}%",
                "binLow": round(float(low), 2),
                "binHigh": round(float(high), 2),
                "count": count,
                "meanPredicted": round(float(y_prob[mask].mean()), 4) if count > 0 else None,
                "observedRate": round(float(y_true[mask].mean()), 4) if count > 0 else None,
            }
        )
    return bins


def evaluate_predictions(y_true: np.ndarray, y_prob: np.ndarray) -> dict:
    """Compute classification, ranking, and probability-calibration metrics on test."""
    y_pred = (y_prob >= CLASSIFICATION_THRESHOLD).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    return {
        "threshold": CLASSIFICATION_THRESHOLD,
        "rocAuc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "prAuc": round(float(average_precision_score(y_true, y_prob)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "brierScore": round(float(brier_score_loss(y_true, y_prob)), 4),
        "confusionMatrix": {
            "tn": int(tn),
            "fp": int(fp),
            "fn": int(fn),
            "tp": int(tp),
        },
        "calibrationBins": compute_calibration_bins(y_true, y_prob, n_bins=10),
    }


def extract_logreg_params_and_drivers(pipe: Pipeline) -> tuple[dict, list[dict]]:
    """Extract full-precision Logistic Regression parameters and readable driver stats."""
    pre: ColumnTransformer = pipe.named_steps["preprocess"]
    scaler: StandardScaler = pre.named_transformers_["num"]
    ohe: OneHotEncoder = pre.named_transformers_["cat"]
    clf: LogisticRegression = pipe.named_steps["model"]

    coefs = clf.coef_[0]
    intercept = float(clf.intercept_[0])

    # Numeric block comes first in the ColumnTransformer.
    numeric_params = []
    drivers = []
    idx = 0
    for col, mean, scale in zip(MODEL_NUMERIC_FEATURES, scaler.mean_, scaler.scale_):
        coef = float(coefs[idx])
        idx += 1
        numeric_params.append(
            {
                "name": col,
                "mean": float(mean),
                "scale": float(scale),
                "coef": coef,
            }
        )
        odds_ratio_sd = float(np.exp(coef))
        if col == "Tenure Months":
            unit_note = f"Per +1 SD (+{scale:.1f} months)"
            per_step_label = "per +12 months"
            per_step_or = float(np.exp(coef * (12.0 / scale)))
            summary = (
                f"Each additional 12 months of tenure is associated with "
                f"{abs(per_step_or - 1) * 100:.0f}% "
                f"{'lower' if per_step_or < 1 else 'higher'} odds of churn, "
                f"holding other listed features constant."
            )
        else:
            unit_note = f"Per +1 SD (+${scale:.2f}/mo)"
            per_step_label = "per +$10/mo"
            per_step_or = float(np.exp(coef * (10.0 / scale)))
            summary = (
                f"Each additional $10 in monthly charges is associated with "
                f"{abs(per_step_or - 1) * 100:.0f}% "
                f"{'lower' if per_step_or < 1 else 'higher'} odds of churn, "
                f"holding other service flags constant (note: overlaps strongly with service mix)."
            )

        drivers.append(
            {
                "feature": col,
                "category": "Numeric (+1 SD)",
                "reference": f"Mean ({mean:.1f})",
                "coef": round(coef, 4),
                "oddsRatio": round(odds_ratio_sd, 4),
                "direction": "higher_churn" if coef > 0 else "lower_churn",
                "unitNote": unit_note,
                "altStepLabel": per_step_label,
                "altStepOddsRatio": round(per_step_or, 4),
                "summary": summary,
            }
        )

    # Categorical block follows, with drop='first' setting index 0 as reference.
    categorical_params = []
    for col, cats in zip(MODEL_CATEGORICAL_FEATURES, ohe.categories_):
        ref = str(cats[0])
        active_cats = [str(c) for c in cats[1:]]
        cat_entries = []
        for cat_value in active_cats:
            coef = float(coefs[idx])
            idx += 1
            cat_entries.append({"value": cat_value, "coef": coef})
            odds_ratio = float(np.exp(coef))
            pct_diff = abs(odds_ratio - 1.0) * 100.0
            if odds_ratio >= 1.0:
                summary = (
                    f"{cat_value} is associated with {odds_ratio:.2f}x the odds of churn "
                    f"compared with {ref}, holding other listed features constant."
                )
            else:
                summary = (
                    f"{cat_value} is associated with {pct_diff:.0f}% lower odds of churn "
                    f"({odds_ratio:.2f}x) compared with {ref}, holding other listed features constant."
                )
            drivers.append(
                {
                    "feature": col,
                    "category": cat_value,
                    "reference": ref,
                    "coef": round(coef, 4),
                    "oddsRatio": round(odds_ratio, 4),
                    "direction": "higher_churn" if coef > 0 else "lower_churn",
                    "unitNote": f"vs. {ref}",
                    "altStepLabel": None,
                    "altStepOddsRatio": None,
                    "summary": summary,
                }
            )
        categorical_params.append(
            {
                "name": col,
                "referenceCategory": ref,
                "categories": cat_entries,
            }
        )

    if idx != len(coefs):
        raise RuntimeError(f"Parameter alignment error: consumed {idx} of {len(coefs)} coefs.")

    drivers.sort(key=lambda d: abs(d["coef"]), reverse=True)

    params = {
        "modelType": "logistic_regression",
        "intercept": intercept,
        "numericFeatures": numeric_params,
        "categoricalFeatures": categorical_params,
        "encodedFeatureCount": len(coefs),
    }
    return params, drivers


def build_parity_cases(
    df: pd.DataFrame, pipe: Pipeline, n_cases: int = 20
) -> list[dict]:
    """Select 20 diverse customers and attach exact sklearn probabilities."""
    # Always include Tenure Months = 0 plus spread across predicted risk quantiles.
    all_probs = pipe.predict_proba(df[MODEL_FEATURES])[:, 1]
    selected_indices: list[int] = []

    zero_tenure = df.index[df["Tenure Months"] == 0].tolist()
    if zero_tenure:
        selected_indices.append(int(zero_tenure[0]))

    # Include examples of No internet service and No phone service.
    no_internet = df.index[df["Internet Service"] == "No"].tolist()
    if no_internet and no_internet[0] not in selected_indices:
        selected_indices.append(int(no_internet[0]))
    no_phone = df.index[df["Phone Service"] == "No"].tolist()
    if no_phone and no_phone[0] not in selected_indices:
        selected_indices.append(int(no_phone[0]))

    order = np.argsort(all_probs)
    quantile_positions = np.linspace(0, len(order) - 1, n_cases * 2, dtype=int)
    for pos in quantile_positions:
        idx = int(df.index[order[pos]])
        if idx not in selected_indices:
            selected_indices.append(idx)
        if len(selected_indices) >= n_cases:
            break

    cases = []
    for idx in selected_indices[:n_cases]:
        row = df.loc[idx]
        features = {
            col: float(row[col]) if col in MODEL_NUMERIC_FEATURES else str(row[col])
            for col in MODEL_FEATURES
        }
        prob = float(pipe.predict_proba(df.loc[[idx], MODEL_FEATURES])[0, 1])
        cases.append(
            {
                "customerId": str(row["CustomerID"]),
                "features": features,
                "sklearnProb": prob,
            }
        )
    return cases


def train_and_evaluate(clean_df: pd.DataFrame) -> dict:
    """Run the full modeling, CV comparison, explanation, and OOF scoring workflow."""
    verify_no_excluded_features(MODEL_FEATURES)

    X = clean_df[MODEL_FEATURES].copy()
    y = clean_df[TARGET_COLUMN].to_numpy(dtype=int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, stratify=y, random_state=RANDOM_SEED
    )

    cv = StratifiedKFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_SEED)
    pipelines = build_pipelines()

    comparison = []
    shipped_pipe: Pipeline | None = None

    for key, pipe in pipelines.items():
        cv_scores = cross_validate(
            pipe,
            X_train,
            y_train,
            cv=cv,
            scoring={
                "roc_auc": "roc_auc",
                "pr_auc": "average_precision",
                "brier": "neg_brier_score",
            },
            n_jobs=-1,
        )
        pipe.fit(X_train, y_train)
        test_prob = pipe.predict_proba(X_test)[:, 1]
        test_metrics = evaluate_predictions(y_test, test_prob)

        comparison.append(
            {
                "id": key,
                "name": MODEL_LABELS[key],
                "isShipped": key == "logistic_regression",
                "cvRocAucMean": round(float(cv_scores["test_roc_auc"].mean()), 4),
                "cvRocAucStd": round(float(cv_scores["test_roc_auc"].std()), 4),
                "cvPrAucMean": round(float(cv_scores["test_pr_auc"].mean()), 4),
                "cvPrAucStd": round(float(cv_scores["test_pr_auc"].std()), 4),
                "cvBrierMean": round(float(-cv_scores["test_brier"].mean()), 4),
                "cvBrierStd": round(float(cv_scores["test_brier"].std()), 4),
                "test": test_metrics,
            }
        )

        if key == "logistic_regression":
            shipped_pipe = pipe
            # Leakage guard per build specification.
            if test_metrics["rocAuc"] > 0.90:
                raise RuntimeError(
                    f"Leakage warning: Logistic Regression test ROC-AUC={test_metrics['rocAuc']} > 0.90."
                )

    assert shipped_pipe is not None

    model_params, drivers = extract_logreg_params_and_drivers(shipped_pipe)
    parity_cases = build_parity_cases(clean_df, shipped_pipe, n_cases=20)

    # Score all 5,174 retained customers strictly out-of-sample:
    # - train-split retained customers via 5-fold CV OOF on X_train
    # - test-split retained customers via shipped_pipe fitted on X_train only
    train_oof_prob = cross_val_predict(
        build_pipelines()["logistic_regression"],
        X_train,
        y_train,
        cv=cv,
        method="predict_proba",
        n_jobs=-1,
    )[:, 1]
    test_holdout_prob = shipped_pipe.predict_proba(X_test)[:, 1]

    oof_series = pd.Series(index=X_train.index, data=train_oof_prob, dtype=float)
    test_series = pd.Series(index=X_test.index, data=test_holdout_prob, dtype=float)

    simulator_customers = []
    for idx in clean_df.index:
        row = clean_df.loc[idx]
        if int(row[TARGET_COLUMN]) != 0:
            continue
        if idx in oof_series.index:
            prob = float(oof_series.loc[idx])
            source = "oof_cv"
        else:
            prob = float(test_series.loc[idx])
            source = "test_holdout"
        simulator_customers.append(
            {
                "id": str(row["CustomerID"]),
                "prob": round(prob, 6),
                "monthlyCharges": round(float(row["Monthly Charges"]), 2),
                "tenureMonths": int(row["Tenure Months"]),
                "contract": str(row["Contract"]),
                "internetService": str(row["Internet Service"]),
                "cltv": int(row["CLTV"]),
                "scoreSource": source,
            }
        )

    simulator_customers.sort(key=lambda c: c["prob"], reverse=True)

    return {
        "splitInfo": {
            "seed": RANDOM_SEED,
            "testSize": TEST_SIZE,
            "cvFolds": CV_FOLDS,
            "trainRows": len(X_train),
            "testRows": len(X_test),
            "trainChurnRate": round(float(y_train.mean()), 4),
            "testChurnRate": round(float(y_test.mean()), 4),
            "retainedScoredCount": len(simulator_customers),
            "retainedOofCvCount": sum(1 for c in simulator_customers if c["scoreSource"] == "oof_cv"),
            "retainedTestHoldoutCount": sum(1 for c in simulator_customers if c["scoreSource"] == "test_holdout"),
        },
        "features": MODEL_FEATURES,
        "excludedFeatures": EXCLUDED_FEATURES,
        "comparison": comparison,
        "drivers": drivers,
        "modelParams": model_params,
        "parityCases": parity_cases,
        "simulatorCustomers": simulator_customers,
    }


def main() -> None:
    from pipeline.clean import clean_dataframe
    from pipeline.validate import load_raw_excel, validate_raw_df

    raw_df = load_raw_excel()
    validate_raw_df(raw_df)
    clean_df = clean_dataframe(raw_df)
    artifacts = train_and_evaluate(clean_df)

    print("Split:", artifacts["splitInfo"])
    print("\nModel comparison (5-fold CV on train; held-out test @ threshold 0.50):")
    for m in artifacts["comparison"]:
        t = m["test"]
        print(
            f"  {m['name']:32s} | CV AUC={m['cvRocAucMean']:.4f}±{m['cvRocAucStd']:.4f} "
            f"| Test AUC={t['rocAuc']:.4f} PR-AUC={t['prAuc']:.4f} "
            f"Prec={t['precision']:.4f} Rec={t['recall']:.4f} "
            f"Brier={t['brierScore']:.4f} CM={t['confusionMatrix']}"
        )

    print("\nTop 10 Logistic Regression drivers by |coef|:")
    for d in artifacts["drivers"][:10]:
        print(
            f"  {d['feature']}={d['category']} (ref={d['reference']}): "
            f"coef={d['coef']:+.4f}, OR={d['oddsRatio']:.3f}"
        )


if __name__ == "__main__":
    main()
