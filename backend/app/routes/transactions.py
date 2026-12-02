import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import current_user
from ..classifier import categories, classify_many
from ..db import get_db
from ..models import Transaction, User
from ..schemas import BulkIn, CategoryTotal, MonthTotal, SummaryOut, TransactionIn, TransactionOut, TransactionUpdate

router = APIRouter(prefix="/api", tags=["transactions"])


def _check_category(category: str | None) -> str | None:
    if category is None:
        return None
    category = category.strip().lower()
    if category not in categories():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Unknown category '{category}'")
    return category


def _build(user: User, items: list[TransactionIn]) -> list[Transaction]:
    """Create rows, letting the classifier fill in categories the user didn't set."""
    predictions = classify_many([t.description for t in items])
    rows = []
    for item, pred in zip(items, predictions, strict=True):
        chosen = _check_category(item.category) or pred.category
        rows.append(
            Transaction(
                user_id=user.id,
                description=item.description.strip(),
                amount=round(item.amount, 2),
                date=item.date,
                category=chosen,
                predicted_category=pred.category,
                confidence=round(pred.confidence, 4),
            )
        )
    return rows


def _filtered(user: User, start: date | None, end: date | None, category: str | None, q: str | None):
    stmt = select(Transaction).where(Transaction.user_id == user.id)
    if start:
        stmt = stmt.where(Transaction.date >= start)
    if end:
        stmt = stmt.where(Transaction.date <= end)
    if category:
        stmt = stmt.where(Transaction.category == category.lower())
    if q:
        escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        stmt = stmt.where(Transaction.description.ilike(f"%{escaped}%", escape="\\"))
    return stmt


@router.get("/transactions", response_model=list[TransactionOut])
def list_transactions(
    start: date | None = None,
    end: date | None = None,
    category: str | None = None,
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=5000, ge=1, le=10000),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    stmt = _filtered(user, start, end, category, q).order_by(Transaction.date.desc(), Transaction.id.desc())
    return db.scalars(stmt.limit(limit)).all()


@router.post("/transactions", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(body: TransactionIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    [row] = _build(user, [body])
    db.add(row)
    db.commit()
    return row


@router.post("/transactions/bulk", response_model=list[TransactionOut], status_code=status.HTTP_201_CREATED)
def create_many(body: BulkIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = _build(user, body.transactions)
    db.add_all(rows)
    db.commit()
    return rows


def _owned(tx_id: int, user: User, db: Session) -> Transaction:
    tx = db.get(Transaction, tx_id)
    if tx is None or tx.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    return tx


@router.patch("/transactions/{tx_id}", response_model=TransactionOut)
def update_transaction(
    tx_id: int, body: TransactionUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    tx = _owned(tx_id, user, db)
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if "category" in changes:
        changes["category"] = _check_category(changes["category"]) or tx.category
    for field, value in changes.items():
        setattr(tx, field, value)
    db.commit()
    return tx


@router.delete("/transactions/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(tx_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(_owned(tx_id, user, db))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _csv_safe(text: str) -> str:
    """Stop spreadsheets from treating a description like "=HYPERLINK(...)" as a formula."""
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@router.get("/transactions/export")
def export_csv(
    start: date | None = None,
    end: date | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(_filtered(user, start, end, None, None).order_by(Transaction.date)).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["date", "description", "amount", "category"])
    for t in rows:
        writer.writerow([t.date.isoformat(), _csv_safe(t.description), f"{t.amount:.2f}", t.category])
    return Response(
        buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="transactions.csv"'},
    )


@router.get("/summary", response_model=SummaryOut)
def summary(
    start: date | None = None,
    end: date | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    base = _filtered(user, start, end, None, None).subquery()
    total, count, first, last = db.execute(
        select(func.coalesce(func.sum(base.c.amount), 0), func.count(), func.min(base.c.date), func.max(base.c.date))
    ).one()
    by_cat = db.execute(
        select(base.c.category, func.sum(base.c.amount), func.count())
        .group_by(base.c.category)
        .order_by(func.sum(base.c.amount).desc())
    ).all()

    # Month bucketing in Python keeps this portable between SQLite and Postgres.
    months: dict[str, float] = {}
    for d, amount in db.execute(select(base.c.date, base.c.amount)).all():
        key = d.strftime("%Y-%m")
        months[key] = months.get(key, 0.0) + amount

    return SummaryOut(
        total_spent=round(total, 2),
        transaction_count=count,
        average_transaction=round(total / count, 2) if count else 0.0,
        top_category=by_cat[0][0] if by_cat else None,
        by_category=[CategoryTotal(category=c, total=round(t, 2), count=n) for c, t, n in by_cat],
        by_month=[MonthTotal(month=m, total=round(v, 2)) for m, v in sorted(months.items())],
        start=first,
        end=last,
    )
