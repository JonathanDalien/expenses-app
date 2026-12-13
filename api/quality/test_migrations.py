import subprocess
import sys
from pathlib import Path

CHECKER = Path(__file__).with_name("check_migrations.py").resolve()


def test_repository_migration_numbers_are_unique():
    result = subprocess.run(
        [sys.executable, str(CHECKER)],
        cwd=CHECKER.parents[1],
        capture_output=True,
        text=True,
    )

    assert result.returncode == 0, result.stderr


def test_migration_check_rejects_repeated_numbers(tmp_path):
    migrations = tmp_path / "app" / "migrations"
    migrations.mkdir(parents=True)
    (migrations / "003_add_budget.sql").touch()
    (migrations / "003_add_currency.sql").touch()

    result = subprocess.run(
        [sys.executable, str(CHECKER)],
        cwd=tmp_path,
        capture_output=True,
        text=True,
    )

    assert result.returncode == 1, result.stderr
    assert "Duplicate migration number 3: 003_add_budget.sql, 003_add_currency.sql" in (
        result.stderr
    )
