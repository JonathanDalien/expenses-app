from typing import Annotated

from fastapi import APIRouter, Depends

from .models import Category
from .schemas import CategoryResponse
from .service import CategoryService

router = APIRouter(prefix="/api/categories")
Service = Annotated[CategoryService, Depends()]


@router.get("", response_model=list[CategoryResponse])
def list_categories(service: Service) -> list[Category]:
    return service.list()
