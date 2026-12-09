from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response

from .models import Expense
from .schemas import ExpenseResponse, NewExpense
from .service import ExpenseNotFoundError, ExpenseService

router = APIRouter(prefix="/api/expenses")
Service = Annotated[ExpenseService, Depends()]


@router.delete("/{expense_id}", status_code=204)
def delete_expense(expense_id: int, service: Service) -> Response:
    try:
        service.delete(expense_id)
    except ExpenseNotFoundError as error:
        raise HTTPException(
            status_code=404, detail="Ausgabe nicht gefunden."
        ) from error
    return Response(status_code=204)


@router.get("", response_model=list[ExpenseResponse])
def list_expenses(service: Service) -> list[Expense]:
    return service.list()


@router.post("", status_code=201, response_model=ExpenseResponse)
def create_expense(expense: NewExpense, service: Service) -> Expense:
    return service.create(expense.name, expense.amount_cents, expense.paid_on)
