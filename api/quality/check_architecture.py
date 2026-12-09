"""Check static imports in the API's app package."""

import ast
import sys
from functools import cache
from graphlib import CycleError, TopologicalSorter
from importlib.util import resolve_name
from pathlib import Path

import grimp

FEATURE_PREFIX = "app.modules."
FEATURE_LAYERS = {
    "": {"router", "service", "models"},
    "router": {"schemas", "service", "models"},
    "schemas": {"service", "models"},
    "service": {"repository", "models"},
    "repository": {"models"},
    "models": set(),
}
APP_LAYERS = {"migrate": {"core"}, "db": {"core"}}
FRAMEWORK_LAYERS = {
    "fastapi": {"main", "router"},
    "pydantic": {"schemas"},
    "psycopg": {"db", "migrate", "repository"},
}


def module_position(module: str) -> tuple[str | None, str]:
    if module.startswith(FEATURE_PREFIX):
        feature, _, remainder = module.removeprefix(FEATURE_PREFIX).partition(".")
        return FEATURE_PREFIX + feature, remainder.partition(".")[0]
    return None, module.removeprefix("app.").partition(".")[0]


def check_import(source: str, target: str) -> str | None:
    source_feature, source_layer = module_position(source)
    target_feature, target_layer = module_position(target)
    if target != "app" and not target.startswith("app."):
        if target in FRAMEWORK_LAYERS and source_layer not in FRAMEWORK_LAYERS[target]:
            return "layer"
        return None

    if target_feature and source_feature != target_feature:
        if target != target_feature:
            return "private module"
        if source_layer in {"main", "service"}:
            return None
    elif target_feature and source_feature == target_feature:
        if target_layer == source_layer or target_layer in FEATURE_LAYERS.get(
            source_layer, ()
        ):
            return None
    elif source_feature:
        if source_layer == "service" and target_layer in {"core", "db"}:
            return None
    elif source_layer == target_layer or target_layer in APP_LAYERS.get(
        source_layer, ()
    ):
        return None
    return "layer"


@cache
def module_syntax(module: str) -> tuple[ast.Module, str]:
    path = Path(*module.split("."))
    initializer = path / "__init__.py"
    if initializer.is_file():
        return ast.parse(initializer.read_bytes(), filename=str(initializer)), module
    path = path.with_suffix(".py")
    return ast.parse(path.read_bytes(), filename=str(path)), module.rpartition(".")[0]


@cache
def public_exports(module: str) -> set[str]:
    syntax, _ = module_syntax(module)
    for node in syntax.body:
        match node:
            case ast.Assign(
                targets=[ast.Name(id="__all__")],
                value=ast.List(elts=names) | ast.Tuple(elts=names),
            ):
                return {
                    name.value
                    for name in names
                    if isinstance(name, ast.Constant) and isinstance(name.value, str)
                }
    return set()


def invalid_public_imports(source: str, target: str) -> set[str]:
    syntax, package = module_syntax(source)
    exports = public_exports(target)
    invalid: set[str] = set()
    for node in ast.walk(syntax):
        if isinstance(node, ast.Import):
            invalid.update(alias.name for alias in node.names if alias.name == target)
        elif isinstance(node, ast.ImportFrom):
            imported_module = resolve_name(
                "." * node.level + (node.module or ""), package
            )
            for alias in node.names:
                name = f"{imported_module}.{alias.name}"
                if name == target or (
                    imported_module == target and alias.name not in exports
                ):
                    invalid.add(name)
    return invalid


def find_cycle(dependencies: dict[str, set[str]]) -> str | None:
    ordered = {
        module: sorted(targets) for module, targets in sorted(dependencies.items())
    }
    try:
        TopologicalSorter(ordered).prepare()
    except CycleError as error:
        # TopologicalSorter reports prerequisite edges in the opposite direction.
        cycle = error.args[1][-2::-1]
        start = cycle.index(min(cycle))
        cycle = cycle[start:] + cycle[:start]
        return " -> ".join([*cycle, cycle[0]])
    return None


def main() -> int:
    sys.path.insert(0, str(Path.cwd()))
    graph = grimp.build_graph("app", include_external_packages=True, cache_dir=None)
    imports: dict[str, set[str]] = {
        source: set()
        for source in graph.modules
        if not graph.is_module_squashed(source)
    }
    feature_imports: dict[str, set[str]] = {}
    violations = []
    for source in sorted(imports):
        source_feature, _ = module_position(source)
        for target in sorted(graph.find_modules_directly_imported_by(source)):
            target_feature, _ = module_position(target)
            if rule := check_import(source, target):
                violations.append(f"{rule}: {source} -> {target}")
            elif target == target_feature and source_feature != target_feature:
                violations.extend(
                    f"public export: {source} -> {name}"
                    for name in sorted(invalid_public_imports(source, target))
                )

            if target in imports:
                imports[source].add(target)
            if source_feature and target_feature and source_feature != target_feature:
                feature_imports.setdefault(source_feature, set()).add(target_feature)

    if cycle := find_cycle(imports):
        violations.append(f"cycle: {cycle}")
    if cycle := find_cycle(feature_imports):
        violations.append(f"module cycle: {cycle}")
    if violations:
        print("\n".join(violations), file=sys.stderr)
        return 1
    print(f"API architecture passed ({len(imports)} Python modules).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
