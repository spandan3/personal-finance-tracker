"""Transaction categorisation: merchant keywords first, then the ML model."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import joblib

from .merchants import match_merchant
from .text import normalize

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "model.joblib"

# Below this probability the UI flags a prediction for review.
LOW_CONFIDENCE = 0.5


@dataclass(frozen=True)
class Prediction:
    category: str
    confidence: float  # 0-1
    source: str  # "merchant" (keyword rule) or "model"
    alternatives: list[tuple[str, float]]

    @property
    def needs_review(self) -> bool:
        return self.confidence < LOW_CONFIDENCE

    def as_dict(self) -> dict:
        return {
            "category": self.category,
            "confidence": round(self.confidence, 4),
            "source": self.source,
            "needs_review": self.needs_review,
            "alternatives": [{"category": c, "confidence": round(p, 4)} for c, p in self.alternatives],
        }


@lru_cache(maxsize=1)
def _model():
    return joblib.load(MODEL_PATH)


def categories() -> list[str]:
    return sorted(_model().classes_.tolist())


def classify_many(descriptions: list[str]) -> list[Prediction]:
    texts = [normalize(d) for d in descriptions]
    model = _model()
    probs = model.predict_proba(texts) if texts else []
    results = []
    for text, p in zip(texts, probs, strict=True):
        ranked = sorted(zip(model.classes_, p, strict=True), key=lambda x: -x[1])
        alternatives = [(str(c), float(s)) for c, s in ranked[:3]]
        merchant = match_merchant(text)
        if merchant:
            others = [a for a in alternatives if a[0] != merchant][:2]
            results.append(Prediction(merchant, 1.0, "merchant", [(merchant, 1.0), *others]))
        else:
            best, score = alternatives[0]
            results.append(Prediction(best, score, "model", alternatives))
    return results


def classify(description: str) -> Prediction:
    return classify_many([description])[0]
