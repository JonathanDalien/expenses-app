from app.db.session import connect

from .models import Expense
from .repository import ExpenseRepository


class ExpenseNotFoundError(Exception):
    pass


class ExpenseService:
    def delete(self, expense_id: int) -> None:
        with connect() as connection:
            if not ExpenseRepository(connection).delete(expense_id):
                raise ExpenseNotFoundError(expense_id)

    def list(self) -> list[Expense]:
        with connect() as connection:
            return ExpenseRepository(connection).list()
