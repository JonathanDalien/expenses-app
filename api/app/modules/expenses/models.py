from dataclasses import dataclass
from datetime import date, datetime


@dataclass(frozen=True)
class ExpenseCategory:
    id: int
    name: str


@dataclass(frozen=True)
class Expense:
    id: int
    name: str
    amount_cents: int
    paid_on: date
    created_at: datetime
    category: ExpenseCategory | None = None
