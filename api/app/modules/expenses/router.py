from typing import Annotated

from fastapi import APIRouter, Depends

from .models import Expense
from .schemas import ExpenseResponse, NewExpense
from .service import ExpenseService

router = APIRouter(prefix="/api/expenses")
Service = Annotated[ExpenseService, Depends()]


@router.get("", response_model=list[ExpenseResponse])
def list_expenses(service: Service) -> list[Expense]:
    return service.list()


@router.post("", status_code=201, response_model=ExpenseResponse)
def create_expense(expense: NewExpense, service: Service) -> Expense:
    return service.create(expense.name, expense.amount_cents, expense.paid_on)
