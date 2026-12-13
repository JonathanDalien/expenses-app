from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.core.config import get_settings
from app.db.session import connect
from app.modules.categories import CategoryService

from .models import Expense
from .repository import ExpenseRepository


class ExpenseNotFoundError(Exception):
    pass


class UnknownCategoryError(Exception):
    pass


def validate_name(value: str) -> str:
    name = value.strip()
    if not name:
        raise ValueError("Bezeichnung darf nicht leer sein.")
    return name


def validate_whole_cents(value: object) -> int:
    if type(value) is not int:
        raise ValueError("Betrag muss in ganzen Cent angegeben werden.")
    return value


def validate_amount_range(value: int) -> int:
    if value <= 0:
        raise ValueError("Betrag muss größer als null sein.")
    if value > 9_007_199_254_740_991:
        raise ValueError("Betrag ist zu groß.")
    return value


def validate_payment_date(value: date) -> date:
    today = datetime.now(ZoneInfo(get_settings().app_timezone)).date()
    if value > today:
        raise ValueError("Zahlungsdatum darf nicht in der Zukunft liegen.")
    return value


class ExpenseService:
    def delete(self, expense_id: int) -> None:
        with connect() as connection:
            if not ExpenseRepository(connection).delete(expense_id):
                raise ExpenseNotFoundError(expense_id)

    def list(self) -> list[Expense]:
        with connect() as connection:
            return ExpenseRepository(connection).list()

    def create(
        self, name: str, amount_cents: int, paid_on: date, category_id: int
    ) -> Expense:
        """Persist values that have passed the expense validators."""
        with connect() as connection:
            if not CategoryService().exists(category_id):
                raise UnknownCategoryError(category_id)
            return ExpenseRepository(connection).create(
                name, amount_cents, paid_on, category_id
            )
