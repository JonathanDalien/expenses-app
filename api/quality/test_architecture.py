import subprocess
import sys
from pathlib import Path

import pytest

CHECKER = Path(__file__).with_name("check_architecture.py").resolve()

SOURCES = {
    "app/__init__.py": "",
    "app/main.py": "from app.modules.expenses import expenses_router",
    "app/modules/__init__.py": "",
    "app/modules/expenses/__init__.py": (
        'from .router import router as expenses_router\n__all__ = ["expenses_router"]'
    ),
    "app/modules/expenses/router.py": "from .service import ExpenseService\nrouter = None",
    "app/modules/expenses/service.py": (
        "from . import repository\nfrom ..budgets import Budget\nclass ExpenseService: pass"
    ),
    "app/modules/expenses/repository.py": "",
    "app/modules/budgets/__init__.py": (
        'from .models import Budget\n__all__ = ["Budget"]'
    ),
    "app/modules/budgets/models.py": "class Budget: pass",
    "app/modules/budgets/repository.py": "",
}


@pytest.mark.parametrize(
    ("overrides", "diagnostic"),
    [
        ({}, None),
        (
            {"app/modules/expenses/router.py": "from . import repository"},
            "layer: app.modules.expenses.router -> app.modules.expenses.repository",
        ),
        (
            {
                "app/modules/expenses/repository.py": "from .service import ExpenseService"
            },
            "layer: app.modules.expenses.repository -> app.modules.expenses.service",
        ),
        (
            {
                "app/modules/expenses/service.py": (
                    "from typing import TYPE_CHECKING\n"
                    "if TYPE_CHECKING:\n    from ..budgets import repository"
                ),
            },
            "private module: app.modules.expenses.service -> app.modules.budgets.repository",
        ),
        (
            {
                "app/modules/budgets/public.py": "service = None",
                "app/main.py": "from app.modules.budgets.public import service",
            },
            "private module: app.main -> app.modules.budgets.public",
        ),
        (
            {
                "app/modules/budgets/public/__init__.py": "",
                "app/modules/budgets/public/internal.py": "service = None",
                "app/main.py": "from app.modules.budgets.public.internal import service",
            },
            "private module: app.main -> app.modules.budgets.public.internal",
        ),
        (
            {
                "app/modules/expenses/service.py": (
                    "import app.modules.budgets as budgets\n"
                    "repository = budgets.repository"
                ),
            },
            "public export: app.modules.expenses.service -> app.modules.budgets",
        ),
        (
            {
                "app/modules/expenses/service.py": (
                    "from .. import budgets\nrepository = budgets.repository"
                ),
            },
            "public export: app.modules.expenses.service -> app.modules.budgets",
        ),
        (
            {
                "app/modules/budgets/__init__.py": (
                    'from .models import Budget\n__all__ = ["Budget"]\ninternal = None'
                ),
                "app/modules/expenses/service.py": "from ..budgets import internal",
            },
            "public export: app.modules.expenses.service -> app.modules.budgets.internal",
        ),
        (
            {
                "app/modules/expenses/models/__init__.py": "",
                "app/modules/expenses/models/first.py": "from . import second",
                "app/modules/expenses/models/second.py": "from . import first",
            },
            "cycle: app.modules.expenses.models.first -> app.modules.expenses.models.second "
            "-> app.modules.expenses.models.first",
        ),
        (
            {
                "app/modules/budgets/service.py": "from ..expenses import expenses_router"
            },
            "module cycle: app.modules.budgets -> app.modules.expenses -> app.modules.budgets",
        ),
    ],
    ids=[
        "allowed",
        "layer-skip",
        "layer-up",
        "private-type-import",
        "public-named-file",
        "public-named-package",
        "foreign-package-import",
        "foreign-package-from-import",
        "undeclared-export",
        "file-cycle",
        "module-cycle",
    ],
)
def test_architecture_check(tmp_path, overrides, diagnostic):
    for name, source in (SOURCES | overrides).items():
        target = tmp_path / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(source)
    result = subprocess.run(
        [sys.executable, str(CHECKER)],
        cwd=tmp_path,
        capture_output=True,
        text=True,
    )
    if diagnostic is None:
        assert result.returncode == 0, result.stderr
    else:
        assert result.returncode == 1, result.stderr
        assert diagnostic in result.stderr
