from datetime import date

from psycopg import Connection
from psycopg.rows import TupleRow, class_row

from .models import Expense


class ExpenseRepository:
    def __init__(self, connection: Connection[TupleRow]) -> None:
        self.connection = connection

    def delete(self, expense_id: int) -> bool:
        deleted = self.connection.execute(
            "DELETE FROM expenses WHERE id = %s RETURNING id", (expense_id,)
        ).fetchone()
        return deleted is not None

    def list(self) -> list[Expense]:
        with self.connection.cursor(row_factory=class_row(Expense)) as cursor:
            cursor.execute(
                """SELECT id, name, amount_cents, paid_on, created_at
                   FROM expenses
                   ORDER BY paid_on DESC, created_at DESC, id DESC"""
            )
            return cursor.fetchall()

    def create(self, name: str, amount_cents: int, paid_on: date) -> Expense:
        with self.connection.cursor(row_factory=class_row(Expense)) as cursor:
            cursor.execute(
                """INSERT INTO expenses (name, amount_cents, paid_on)
                   VALUES (%s, %s, %s)
                   RETURNING id, name, amount_cents, paid_on, created_at""",
                (name, amount_cents, paid_on),
            )
            expense = cursor.fetchone()
        if expense is None:
            raise RuntimeError("Die neu angelegte Ausgabe konnte nicht gelesen werden.")
        return expense
