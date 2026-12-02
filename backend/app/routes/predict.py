"""Categorisation endpoints. No sign-in needed, so anyone can try the model."""

from fastapi import APIRouter

from ..classifier import categories, classify, classify_many
from ..schemas import ClassifyIn, PredictIn, PredictionOut

router = APIRouter(prefix="/api", tags=["classifier"])


@router.get("/categories", response_model=list[str])
def list_categories():
    return categories()


@router.post("/predict", response_model=PredictionOut)
def predict(body: PredictIn):
    return classify(body.description).as_dict()


@router.post("/classify", response_model=list[PredictionOut])
def classify_batch(body: ClassifyIn):
    """Categorise many descriptions at once (used by the CSV import)."""
    return [p.as_dict() for p in classify_many(body.descriptions)]
