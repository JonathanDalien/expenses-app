from app.db.session import connect

from .models import Expense
from .repository import ExpenseRepository


class ExpenseService:
    def list(self) -> list[Expense]:
        with connect() as connection:
            return ExpenseRepository(connection).list()
