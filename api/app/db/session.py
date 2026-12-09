import psycopg
from psycopg.rows import TupleRow

from app.core.config import get_settings


def connect() -> psycopg.Connection[TupleRow]:
    return psycopg.connect(get_settings().require_database_url())
