from datetime import date
from typing import Any

from psycopg import Connection
from psycopg.rows import TupleRow

from .models import Expense, ExpenseCategory


class ExpenseRepository:
    def __init__(self, connection: Connection[TupleRow]) -> None:
        self.connection = connection

    def delete(self, expense_id: int) -> bool:
        deleted = self.connection.execute(
            "DELETE FROM expenses WHERE id = %s RETURNING id", (expense_id,)
        ).fetchone()
        return deleted is not None

    def list(self) -> list[Expense]:
        rows = self.connection.execute(
            """SELECT e.id, e.name, e.amount_cents, e.paid_on, e.created_at,
                      c.id, c.name
               FROM expenses e
               LEFT JOIN categories c ON c.id = e.category_id
               ORDER BY e.paid_on DESC, e.created_at DESC, e.id DESC"""
        ).fetchall()
        return [_to_expense(row) for row in rows]

    def create(
        self, name: str, amount_cents: int, paid_on: date, category_id: int
    ) -> Expense:
        row = self.connection.execute(
            """WITH inserted AS (
                   INSERT INTO expenses (name, amount_cents, paid_on, category_id)
                   VALUES (%s, %s, %s, %s)
                   RETURNING id, name, amount_cents, paid_on, created_at, category_id
               )
               SELECT i.id, i.name, i.amount_cents, i.paid_on, i.created_at,
                      c.id, c.name
               FROM inserted i
               LEFT JOIN categories c ON c.id = i.category_id""",
            (name, amount_cents, paid_on, category_id),
        ).fetchone()
        if row is None:
            raise RuntimeError("Die neu angelegte Ausgabe konnte nicht gelesen werden.")
        return _to_expense(row)


def _to_expense(row: tuple[Any, ...]) -> Expense:
    category = None if row[5] is None else ExpenseCategory(id=row[5], name=row[6])
    return Expense(
        id=row[0],
        name=row[1],
        amount_cents=row[2],
        paid_on=row[3],
        created_at=row[4],
        category=category,
    )
