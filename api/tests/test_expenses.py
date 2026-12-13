import os
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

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


def test_openapi_describes_the_expenses_list_response():
    with TestClient(app) as client:
        openapi = client.get("/openapi.json").json()

    schema = openapi["paths"]["/api/expenses"]["get"]["responses"]["200"]["content"][
        "application/json"
    ]["schema"]
    assert schema["type"] == "array"
    response_name = schema["items"]["$ref"].rsplit("/", 1)[-1]
    response_schema = openapi["components"]["schemas"][response_name]
    properties = response_schema["properties"]
    expected = {
        "id": ("integer", None),
        "name": ("string", None),
        "amount_cents": ("integer", None),
        "paid_on": ("string", "date"),
        "created_at": ("string", "date-time"),
    }
    assert set(response_schema["required"]) == expected.keys() | {"category"}
    assert {
        name: (property_schema["type"], property_schema.get("format"))
        for name, property_schema in properties.items()
        if name != "category"
    } == expected
    category_options = properties["category"]["anyOf"]
    assert {"type": "null"} in category_options
    reference = next(option["$ref"] for option in category_options if "$ref" in option)
    category_schema = openapi["components"]["schemas"][reference.rsplit("/", 1)[-1]]
    assert set(category_schema["required"]) == {"id", "name"}


def test_expense_list_reads_existing_postgresql_rows():
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as connection:
        connection.execute(
            """INSERT INTO expenses (name, amount_cents, paid_on, created_at)
               VALUES (%s, %s, %s, %s)""",
            ("Bahnticket", 1234, "2026-12-01", "2026-12-01T10:00:00.123456+00:00"),
        )

    with TestClient(app) as client:
        response = client.get("/api/expenses")

    assert response.status_code == 200
    assert response.json() == [
        {
            "id": 1,
            "name": "Bahnticket",
            "amount_cents": 1234,
            "paid_on": "2026-12-01",
            "created_at": "2026-12-01T10:00:00.123456+00:00",
            "category": None,
        }
    ]


def test_expense_list_shows_the_category_of_a_categorized_row():
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as connection:
        connection.execute(
            """INSERT INTO expenses (name, amount_cents, paid_on, category_id)
               SELECT 'Wocheneinkauf', 4580, '2026-12-01', id
               FROM categories WHERE name = 'Lebensmittel'"""
        )

    with TestClient(app) as client:
        listed = client.get("/api/expenses").json()

    assert listed[0]["category"] == {"id": 1, "name": "Lebensmittel"}


def test_paid_expense_can_be_created_and_retrieved_from_postgresql():
    with TestClient(app) as client:
        created = client.post(
            "/api/expenses",
            json={
                "name": "  Bahnticket  ",
                "amount_cents": 1234,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert created.status_code == 201
    assert created.json()["name"] == "Bahnticket"
    assert created.json()["amount_cents"] == 1234
    assert created.json()["paid_on"] == "2020-12-01"
    assert isinstance(created.json()["id"], int)
    assert created.json()["category"] == {"id": 1, "name": "Lebensmittel"}
    assert listed.json() == [created.json()]


def test_created_expense_shows_its_category_for_a_new_client():
    with TestClient(app) as client:
        created = client.post(
            "/api/expenses",
            json={
                "name": "Wocheneinkauf",
                "amount_cents": 4580,
                "paid_on": "2020-12-01",
                "category_id": 2,
            },
        )
    with TestClient(app) as fresh_client:
        listed = fresh_client.get("/api/expenses").json()

    assert created.status_code == 201
    assert created.json()["category"] == {"id": 2, "name": "Wohnen"}
    assert listed[0]["category"] == {"id": 2, "name": "Wohnen"}


def test_missing_category_id_is_rejected_without_saving():
    body = {"name": "Ticket", "amount_cents": 100, "paid_on": "2020-12-01"}
    with TestClient(app) as client:
        response = client.post("/api/expenses", json=body)
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert response.json() == {
        "detail": [
            {
                "type": "missing",
                "loc": ["body", "category_id"],
                "msg": "Field required",
                "input": body,
            }
        ]
    }
    assert listed.json() == []


def test_unknown_category_id_is_rejected_without_saving():
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "Ticket",
                "amount_cents": 100,
                "paid_on": "2020-12-01",
                "category_id": 99,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert len(detail) == 1
    assert detail[0]["loc"] == ["body", "category_id"]
    assert detail[0]["type"] == "value_error"
    assert "Kategorie" in detail[0]["msg"]
    assert listed.json() == []


def test_openapi_describes_the_required_category_id():
    with TestClient(app) as client:
        openapi = client.get("/openapi.json").json()

    body = openapi["paths"]["/api/expenses"]["post"]["requestBody"]["content"][
        "application/json"
    ]["schema"]
    schema = openapi["components"]["schemas"][body["$ref"].rsplit("/", 1)[-1]]
    assert "category_id" in schema["required"]
    assert schema["properties"]["category_id"]["type"] == "integer"


def test_openapi_describes_the_created_expense_response():
    with TestClient(app) as client:
        openapi = client.get("/openapi.json").json()

    operations = openapi["paths"]["/api/expenses"]
    created = operations["post"]["responses"]["201"]["content"]["application/json"][
        "schema"
    ]
    listed = operations["get"]["responses"]["200"]["content"]["application/json"][
        "schema"
    ]
    assert "$ref" in created
    assert created == listed["items"]


def test_blank_expense_name_is_rejected_without_saving():
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "  ",
                "amount_cents": 1234,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert "Bezeichnung" in str(response.json())
    assert listed.json() == []


def test_invalid_fields_keep_their_422_details_and_order():
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "  ",
                "amount_cents": True,
                "paid_on": "2999-01-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert response.json() == {
        "detail": [
            {
                "type": "value_error",
                "loc": ["body", "name"],
                "msg": "Value error, Bezeichnung darf nicht leer sein.",
                "input": "  ",
                "ctx": {"error": {}},
            },
            {
                "type": "value_error",
                "loc": ["body", "amount_cents"],
                "msg": "Value error, Betrag muss in ganzen Cent angegeben werden.",
                "input": True,
                "ctx": {"error": {}},
            },
            {
                "type": "value_error",
                "loc": ["body", "paid_on"],
                "msg": "Value error, Zahlungsdatum darf nicht in der Zukunft liegen.",
                "input": "2999-01-01",
                "ctx": {"error": {}},
            },
        ]
    }
    assert listed.json() == []


def test_missing_payment_date_preserves_its_422_detail():
    body = {"name": "Ticket", "amount_cents": 1, "category_id": 1}
    with TestClient(app) as client:
        response = client.post("/api/expenses", json=body)

    assert response.status_code == 422
    assert response.json() == {
        "detail": [
            {
                "type": "missing",
                "loc": ["body", "paid_on"],
                "msg": "Field required",
                "input": body,
            }
        ]
    }


@pytest.mark.parametrize("amount_cents", [0, -1])
def test_nonpositive_amount_is_rejected_without_saving(amount_cents):
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "Ticket",
                "amount_cents": amount_cents,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert "Betrag" in str(response.json())
    assert listed.json() == []


def test_future_payment_date_is_rejected_without_saving():
    tomorrow = (datetime.now(ZoneInfo("Europe/Berlin")) + timedelta(days=1)).date()
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "Ticket",
                "amount_cents": 1234,
                "paid_on": tomorrow.isoformat(),
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert "Zahlungsdatum" in str(response.json())
    assert listed.json() == []


def test_configured_timezone_defines_today(monkeypatch):
    class FrozenDatetime(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 1, 1, 11, 30, tzinfo=UTC).astimezone(tz)

    monkeypatch.setenv("APP_TIMEZONE", "Pacific/Kiritimati")
    monkeypatch.setattr("app.modules.expenses.service.datetime", FrozenDatetime)

    with TestClient(app) as client:
        today = client.post(
            "/api/expenses",
            json={
                "name": "Heute",
                "amount_cents": 1,
                "paid_on": "2026-01-02",
                "category_id": 1,
            },
        )
        future = client.post(
            "/api/expenses",
            json={
                "name": "Morgen",
                "amount_cents": 1,
                "paid_on": "2026-01-03",
                "category_id": 1,
            },
        )

    assert today.status_code == 201
    assert future.status_code == 422


def test_expenses_are_stable_in_payment_date_order_across_clients():
    with TestClient(app) as client:
        for name, paid_on in [
            ("Alt", "2020-01-01"),
            ("Erste", "2020-01-03"),
            ("Zweite", "2020-01-03"),
            ("Mitte", "2020-01-02"),
        ]:
            assert (
                client.post(
                    "/api/expenses",
                    json={
                        "name": name,
                        "amount_cents": 100,
                        "paid_on": paid_on,
                        "category_id": 1,
                    },
                ).status_code
                == 201
            )

    with TestClient(app) as fresh_client:
        first = fresh_client.get("/api/expenses").json()
        second = fresh_client.get("/api/expenses").json()

    assert [expense["name"] for expense in first] == ["Zweite", "Erste", "Mitte", "Alt"]
    assert second == first


def test_expenses_with_the_same_payment_and_creation_time_are_sorted_by_id():
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as connection:
        connection.execute(
            """INSERT INTO expenses (name, amount_cents, paid_on)
               VALUES (%s, %s, %s), (%s, %s, %s)""",
            ("Erste", 100, "2020-01-03", "Zweite", 100, "2020-01-03"),
        )

    with TestClient(app) as client:
        response = client.get("/api/expenses")

    assert response.status_code == 200
    assert [expense["name"] for expense in response.json()] == ["Zweite", "Erste"]


def test_fractional_cent_amount_is_rejected():
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "Ticket",
                "amount_cents": 12.34,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert "Betrag" in str(response.json())
    assert listed.json() == []


@pytest.mark.parametrize("amount_cents", [2**53, 2**63])
def test_amount_beyond_exact_browser_range_is_rejected_without_saving(amount_cents):
    with TestClient(app) as client:
        response = client.post(
            "/api/expenses",
            json={
                "name": "Ticket",
                "amount_cents": amount_cents,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert response.status_code == 422
    assert "Betrag" in str(response.json())
    assert listed.json() == []


def test_largest_exact_browser_amount_round_trips_unchanged():
    with TestClient(app) as client:
        created = client.post(
            "/api/expenses",
            json={
                "name": "Grenzwert",
                "amount_cents": 2**53 - 1,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        )
        listed = client.get("/api/expenses")

    assert created.status_code == 201
    assert created.json()["amount_cents"] == 2**53 - 1
    assert listed.json()[0]["amount_cents"] == 2**53 - 1


def test_deleted_expense_is_gone_for_a_new_client():
    with TestClient(app) as client:
        created = client.post(
            "/api/expenses",
            json={
                "name": "Bahnticket",
                "amount_cents": 1234,
                "paid_on": "2020-12-01",
                "category_id": 1,
            },
        ).json()
        retained = client.post(
            "/api/expenses",
            json={
                "name": "Kaffee",
                "amount_cents": 100,
                "paid_on": "2020-12-02",
                "category_id": 1,
            },
        ).json()
        response = client.delete(f"/api/expenses/{created['id']}")

    with TestClient(app) as fresh_client:
        listed = fresh_client.get("/api/expenses")

    assert response.status_code == 204
    assert response.content == b""
    assert listed.json() == [retained]


def test_deleting_unknown_expense_returns_not_found():
    with TestClient(app) as client:
        response = client.delete("/api/expenses/12345")

    assert response.status_code == 404
    assert response.json() == {"detail": "Ausgabe nicht gefunden."}
