import os

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.migrate import migrate


@pytest.fixture(autouse=True)
def migrated_test_database():
    migrate(os.environ["TEST_DATABASE_URL"])


def test_categories_are_listed_in_fixed_order():
    with TestClient(app) as client:
        response = client.get("/api/categories")

    assert response.status_code == 200
    categories = response.json()
    assert [category["name"] for category in categories] == [
        "Lebensmittel",
        "Wohnen",
        "Mobilität",
        "Freizeit",
        "Gesundheit",
        "Sonstiges",
    ]
    assert all(set(category) == {"id", "name"} for category in categories)
    assert all(isinstance(category["id"], int) for category in categories)


def test_openapi_describes_the_categories_list():
    with TestClient(app) as client:
        openapi = client.get("/openapi.json").json()

    schema = openapi["paths"]["/api/categories"]["get"]["responses"]["200"]["content"][
        "application/json"
    ]["schema"]
    assert schema["type"] == "array"
    name = schema["items"]["$ref"].rsplit("/", 1)[-1]
    response_schema = openapi["components"]["schemas"][name]
    assert set(response_schema["required"]) == {"id", "name"}
    assert response_schema["properties"]["id"]["type"] == "integer"
    assert response_schema["properties"]["name"]["type"] == "string"


def test_existing_expense_rows_stay_without_category():
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as connection:
        connection.execute("TRUNCATE expenses RESTART IDENTITY")
        connection.execute(
            "INSERT INTO expenses (name, amount_cents, paid_on) VALUES (%s, %s, %s)",
            ("Altausgabe", 100, "2026-01-01"),
        )
        row = connection.execute("SELECT category_id FROM expenses").fetchone()

    assert row == (None,)
