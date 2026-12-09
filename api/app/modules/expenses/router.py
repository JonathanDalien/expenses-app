from typing import Annotated

from fastapi import APIRouter, Depends

from .models import Expense
from .schemas import ExpenseResponse
from .service import ExpenseService

router = APIRouter(prefix="/api/expenses")
Service = Annotated[ExpenseService, Depends()]


@router.get("", response_model=list[ExpenseResponse])
def list_expenses(service: Service) -> list[Expense]:
    return service.list()
