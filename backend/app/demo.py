"""Seed a demo account with realistic, recent-looking transactions."""

import csv
import random
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import hash_password
from .config import DEMO_EMAIL, DEMO_PASSWORD
from .models import Transaction, User
from .schemas import TransactionIn

SAMPLE_CSV = Path(__file__).resolve().parents[1] / "ml" / "expenses.csv"
DEMO_DAYS = 180

# Typical monthly amounts per category, so demo totals look like a real budget
# (the training CSV's amounts are random and not meant for display).
AMOUNT_RANGES = {
    "food": (6, 120),
    "transportation": (3, 90),
    "housing": (40, 220),  # utilities, repairs; rent is added separately
    "healthcare": (10, 220),
    "entertainment": (8, 80),
    "shopping": (15, 260),
    "miscellaneous": (10, 200),
}
# Roughly how many transactions per month each category gets.
MONTHLY_FREQUENCY = {
    "food": 14,
    "transportation": 7,
    "housing": 2,
    "healthcare": 1.5,
    "entertainment": 4,
    "shopping": 4,
    "miscellaneous": 3,
}


def _descriptions_by_category() -> dict[str, list[str]]:
    by_cat: dict[str, list[str]] = {}
    with SAMPLE_CSV.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            by_cat.setdefault(row["Category"], []).append(row["Description"])
    return {c: sorted(set(d)) for c, d in by_cat.items()}


def demo_transactions(today: date | None = None, seed: int = 7) -> list[TransactionIn]:
    rng = random.Random(seed)
    today = today or date.today()
    start = today - timedelta(days=DEMO_DAYS)
    descriptions = _descriptions_by_category()
    items: list[TransactionIn] = []

    for category, per_month in MONTHLY_FREQUENCY.items():
        n = round(per_month * DEMO_DAYS / 30)
        low, high = AMOUNT_RANGES[category]
        for _ in range(n):
            desc = rng.choice(descriptions[category]).capitalize()
            amount = round(rng.triangular(low, high, low + (high - low) * 0.2), 2)
            day = start + timedelta(days=rng.randrange(DEMO_DAYS + 1))
            items.append(TransactionIn(description=desc, amount=amount, date=day, category=category))

    # Rent on the 1st of every month.
    month = date(start.year, start.month, 1)
    while month <= today:
        if month >= start:
            items.append(
                TransactionIn(description="Monthly rent payment", amount=1450.0, date=month, category="housing")
            )
        month = date(month.year + (month.month == 12), month.month % 12 + 1, 1)
    return items


def seed_demo_user(db: Session) -> None:
    """Create the demo user once; refresh its data if it is more than a month stale."""
    from .routes.transactions import _build

    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        user = User(email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD))
        db.add(user)
        db.flush()
    else:
        latest = db.scalar(
            select(Transaction.date).where(Transaction.user_id == user.id).order_by(Transaction.date.desc())
        )
        if latest and (date.today() - latest).days < 30:
            return
        for tx in list(user.transactions):
            db.delete(tx)
        db.flush()
    db.add_all(_build(user, demo_transactions()))
    db.commit()
