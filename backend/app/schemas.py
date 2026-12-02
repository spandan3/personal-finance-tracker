from datetime import date as Date
from datetime import timedelta
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

Description = Annotated[str, Field(min_length=1, max_length=500)]


def _clean_description(v: str | None) -> str | None:
    if v is None:
        return v
    v = v.strip()
    if not v:
        raise ValueError("Description can't be empty")
    return v


def _check_date(v: Date | None) -> Date | None:
    if v is not None and not (Date(1970, 1, 1) <= v <= Date.today() + timedelta(days=366)):
        raise ValueError("Date must be between 1970 and one year from today")
    return v


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Enter a valid email address")
        return v


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    is_demo: bool = False


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PredictIn(BaseModel):
    description: Description


class Alternative(BaseModel):
    category: str
    confidence: float


class PredictionOut(BaseModel):
    category: str
    confidence: float
    source: str
    needs_review: bool
    alternatives: list[Alternative]


class ClassifyIn(BaseModel):
    descriptions: list[Annotated[str, Field(max_length=500)]] = Field(max_length=5000)


class TransactionIn(BaseModel):
    description: Description
    amount: float = Field(gt=0, lt=1e9)
    date: Date
    # Leave empty to let the classifier choose.
    category: str | None = None

    _desc = field_validator("description")(_clean_description)
    _date = field_validator("date")(_check_date)


class TransactionUpdate(BaseModel):
    # Omitted or null fields are left unchanged.
    description: Description | None = None
    amount: float | None = Field(default=None, gt=0, lt=1e9)
    date: Date | None = None
    category: str | None = None

    _desc = field_validator("description")(_clean_description)
    _date = field_validator("date")(_check_date)


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    description: str
    amount: float
    date: Date
    category: str
    predicted_category: str
    confidence: float


class BulkIn(BaseModel):
    transactions: list[TransactionIn] = Field(max_length=5000)


class CategoryTotal(BaseModel):
    category: str
    total: float
    count: int


class MonthTotal(BaseModel):
    month: str  # YYYY-MM
    total: float


class SummaryOut(BaseModel):
    total_spent: float
    transaction_count: int
    average_transaction: float
    top_category: str | None
    by_category: list[CategoryTotal]
    by_month: list[MonthTotal]
    start: Date | None
    end: Date | None
