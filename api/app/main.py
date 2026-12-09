import os

import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI

app = FastAPI()


@app.get("/api/expenses")
def list_expenses():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as connection:
        rows = connection.execute(
            """SELECT id, name, amount_cents, paid_on, created_at
               FROM expenses
               ORDER BY paid_on DESC, created_at DESC, id DESC"""
        ).fetchall()
    return rows
