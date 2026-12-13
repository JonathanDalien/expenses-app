from app.db.session import connect

from .models import Category
from .repository import CategoryRepository


class CategoryService:
    def exists(self, category_id: int) -> bool:
        with connect() as connection:
            return CategoryRepository(connection).exists(category_id)

    def list(self) -> list[Category]:
        with connect() as connection:
            return CategoryRepository(connection).list()
