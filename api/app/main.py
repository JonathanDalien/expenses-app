import os
from datetime import date, datetime
from zoneinfo import ZoneInfo

import psycopg
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, StrictInt, field_validator
from psycopg.rows import dict_row

app = FastAPI()


class NewExpense(BaseModel):
    name: str
    amount_cents: StrictInt
    paid_on: date

    @field_validator("name")
    @classmethod
    def valid_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Bezeichnung darf nicht leer sein.")
        return value

    @field_validator("amount_cents", mode="before")
    @classmethod
    def whole_cents(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("Betrag muss in ganzen Cent angegeben werden.")
        return value

    @field_validator("amount_cents")
    @classmethod
    def positive_amount(cls, value: int) -> int:
        if value <= 0:
            raise ValueError("Betrag muss größer als null sein.")
        if value > 9_007_199_254_740_991:
            raise ValueError("Betrag ist zu groß.")
        return value

    @field_validator("paid_on")
    @classmethod
    def paid_not_in_future(cls, value: date) -> date:
        today = datetime.now(ZoneInfo(os.getenv("APP_TIMEZONE", "Europe/Berlin"))).date()
        if value > today:
            raise ValueError("Zahlungsdatum darf nicht in der Zukunft liegen.")
        return value


@app.post("/api/expenses", status_code=201)
def create_expense(expense: NewExpense):
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as connection:
        return connection.execute(
            """INSERT INTO expenses (name, amount_cents, paid_on)
               VALUES (%s, %s, %s)
               RETURNING id, name, amount_cents, paid_on, created_at""",
            (expense.name, expense.amount_cents, expense.paid_on),
        ).fetchone()


@app.get("/api/expenses")
def list_expenses():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as connection:
        rows = connection.execute(
            """SELECT id, name, amount_cents, paid_on, created_at
               FROM expenses
               ORDER BY paid_on DESC, created_at DESC, id DESC"""
        ).fetchall()
    return rows


@app.delete("/api/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int):
    with psycopg.connect(os.environ["DATABASE_URL"]) as connection:
        deleted = connection.execute(
            "DELETE FROM expenses WHERE id = %s RETURNING id", (expense_id,)
        ).fetchone()
        if deleted is None:
            raise HTTPException(status_code=404, detail="Ausgabe nicht gefunden.")
    return Response(status_code=204)
