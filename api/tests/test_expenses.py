import os

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.migrate import migrate


@pytest.fixture(autouse=True)
def empty_test_database():
    database_url = os.environ["TEST_DATABASE_URL"]
    migrate(database_url)
    with psycopg.connect(database_url) as connection:
        connection.execute("TRUNCATE expenses RESTART IDENTITY")
    yield


def test_empty_expense_list_comes_from_postgresql():
    with TestClient(app) as client:
        response = client.get("/api/expenses")

    assert response.status_code == 200
    assert response.json() == []


def test_expense_list_reads_existing_postgresql_rows():
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as connection:
        connection.execute(
            """INSERT INTO expenses (name, amount_cents, paid_on)
               VALUES (%s, %s, %s)""",
            ("Bahnticket", 1234, "2026-12-01"),
        )

    with TestClient(app) as client:
        response = client.get("/api/expenses")

    assert response.status_code == 200
    assert response.json()[0]["name"] == "Bahnticket"
    assert response.json()[0]["amount_cents"] == 1234
    assert response.json()[0]["paid_on"] == "2026-12-01"
