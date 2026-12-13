from psycopg import Connection
from psycopg.rows import TupleRow, class_row

from .models import Category


class CategoryRepository:
    def __init__(self, connection: Connection[TupleRow]) -> None:
        self.connection = connection

    def list(self) -> list[Category]:
        with self.connection.cursor(row_factory=class_row(Category)) as cursor:
            cursor.execute("SELECT id, name FROM categories ORDER BY position")
            return cursor.fetchall()
