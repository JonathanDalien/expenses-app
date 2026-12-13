from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.exceptions import RequestValidationError

from .models import Expense
from .schemas import ExpenseResponse, NewExpense
from .service import (
    ExpenseNotFoundError,
    ExpenseService,
    UnknownCategoryError,
)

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
    try:
        return service.create(
            expense.name, expense.amount_cents, expense.paid_on, expense.category_id
        )
    except UnknownCategoryError as error:
        raise RequestValidationError(
            [
                {
                    "type": "value_error",
                    "loc": ("body", "category_id"),
                    "msg": "Value error, Kategorie ist unbekannt.",
                    "input": expense.category_id,
                    "ctx": {"error": {}},
                }
            ]
        ) from error
