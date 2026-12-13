from app.db.session import connect

from .models import Category
from .repository import CategoryRepository


class CategoryService:
    def list(self) -> list[Category]:
        with connect() as connection:
            return CategoryRepository(connection).list()
