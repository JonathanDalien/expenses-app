from pathlib import Path

import psycopg

from app.core.config import get_settings


MIGRATIONS = Path(__file__).with_name("migrations")


def migrate(database_url: str) -> None:
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY)"
        )
        for path in sorted(MIGRATIONS.glob("*.sql")):
            already_applied = connection.execute(
                "SELECT 1 FROM schema_migrations WHERE version = %s", (path.name,)
            ).fetchone()
            if not already_applied:
                connection.execute(path.read_text())
                connection.execute(
                    "INSERT INTO schema_migrations (version) VALUES (%s)", (path.name,)
                )


if __name__ == "__main__":
    migrate(get_settings().require_database_url())
