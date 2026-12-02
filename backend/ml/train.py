"""
Train the transaction-category classifier.

    python -m ml.train            (from backend/)

Model: TF-IDF over word n-grams + character n-grams -> logistic regression.
Character n-grams let it cope with bank-statement text it has never seen
("STARBUCKS STORE 08123", "AMZN MKTP"), and the whole model is a few MB, so
it loads instantly and runs anywhere (no GPU / PyTorch needed).

Evaluation: the base dataset repeats each description many times, so a random
split would only measure memorisation. Accuracy is measured with GroupKFold,
grouping by description, i.e. on descriptions the model never saw in training.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import FeatureUnion, Pipeline

from app.text import normalize

ML_DIR = Path(__file__).resolve().parent
DATA_FILES = [ML_DIR / "expenses.csv", ML_DIR / "extra_examples.csv"]
MODEL_PATH = ML_DIR / "model.joblib"
METRICS_PATH = ML_DIR / "metrics.json"


def load_data() -> pd.DataFrame:
    frames = [pd.read_csv(p, usecols=["Category", "Description"]) for p in DATA_FILES]
    df = pd.concat(frames, ignore_index=True).dropna()
    df["text"] = df["Description"].astype(str).map(normalize)
    df["label"] = df["Category"].str.strip().str.lower()
    return df[df["text"] != ""].reset_index(drop=True)


def build_pipeline() -> Pipeline:
    features = FeatureUnion(
        [
            ("words", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("chars", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2)),
        ]
    )
    clf = LogisticRegression(C=10.0, max_iter=2000, class_weight="balanced")
    return Pipeline([("features", features), ("clf", clf)])


def evaluate(df: pd.DataFrame, n_splits: int = 5) -> dict:
    """Accuracy on unseen descriptions (GroupKFold by description)."""
    y_true, y_pred = [], []
    for train_idx, test_idx in GroupKFold(n_splits=n_splits).split(df, groups=df["text"]):
        model = build_pipeline().fit(df["text"].iloc[train_idx], df["label"].iloc[train_idx])
        # Score each unseen description once, so frequent descriptions don't dominate.
        test = df.iloc[test_idx].drop_duplicates("text")
        y_true.extend(test["label"])
        y_pred.extend(model.predict(test["text"]))
    return {
        "eval": f"{n_splits}-fold GroupKFold, grouped by description (unseen descriptions only)",
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "macro_f1": round(f1_score(y_true, y_pred, average="macro"), 4),
        "per_class": classification_report(y_true, y_pred, output_dict=True, zero_division=0),
    }


def main() -> None:
    df = load_data()
    metrics = evaluate(df)
    print(f"Unseen-description accuracy: {metrics['accuracy']:.3f}  macro F1: {metrics['macro_f1']:.3f}")

    model = build_pipeline().fit(df["text"], df["label"])
    joblib.dump(model, MODEL_PATH, compress=3)

    metrics.update(
        {
            "trained_on": str(date.today()),
            "n_rows": int(len(df)),
            "n_unique_descriptions": int(df["text"].nunique()),
            "classes": sorted(df["label"].unique().tolist()),
        }
    )
    metrics["per_class"] = {
        k: {m: round(float(v), 3) for m, v in d.items()} if isinstance(d, dict) else round(float(d), 3)
        for k, d in metrics["per_class"].items()
    }
    METRICS_PATH.write_text(json.dumps(metrics, indent=2) + "\n")
    size_kb = MODEL_PATH.stat().st_size / 1024
    print(f"Saved {MODEL_PATH.name} ({size_kb:.0f} KB) and {METRICS_PATH.name}")


if __name__ == "__main__":
    main()
