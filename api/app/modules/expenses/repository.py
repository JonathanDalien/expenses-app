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
