"""Shared code never imports an area, so a new area can be built without the CRM. See docs/specs/data.md.

Only import statements are checked. The code has no imports by name at run time, such as importlib.import_module.
"""

import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
CRM = "backend.app.crm"
CRM_FOLDERS = [BACKEND / "app" / "crm", BACKEND / "tests" / "crm"]
# The file that puts the app together adds the CRM's routes and start-up.
ALLOWED = {BACKEND / "app" / "main.py"}


def module_name(path: Path) -> str:
    """The dotted name of a file's package, such as backend.app for backend/app/main.py."""
    return ".".join(path.relative_to(ROOT).parent.parts)


def imported_modules(source: str, package: str) -> list[str]:
    """The full name of every module a file imports. A relative import is worked out from the file's package."""
    names = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            names += [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            # `from .. import x` goes up one package for each dot after the first.
            parts = package.split(".")
            base = parts[: len(parts) - node.level + 1] if node.level else []
            module = ".".join([*base, *([node.module] if node.module else [])])
            # `from backend.app import crm` imports the CRM too, so count each imported name as well.
            names += [module, *(f"{module}.{alias.name}" for alias in node.names)]
    return names


def crm_imports(source: str, package: str) -> list[str]:
    return [name for name in imported_modules(source, package) if name == CRM or name.startswith(f"{CRM}.")]


def shared_files() -> list[Path]:
    return [
        path
        for path in BACKEND.rglob("*.py")
        if not any(path.is_relative_to(folder) for folder in CRM_FOLDERS) and path not in ALLOWED
    ]


def test_shared_code_does_not_import_the_crm():
    found = {
        str(path.relative_to(ROOT)): names
        for path in shared_files()
        if (names := crm_imports(path.read_text(encoding="utf-8"), module_name(path)))
    }
    assert found == {}


def test_an_import_of_the_crm_is_caught():
    example = (
        "from backend.app.crm.rules import STAGES\nfrom .crm import tables\nfrom . import crm\nimport backend.app.crm\n"
    )
    assert crm_imports(example, "backend.app") == [
        "backend.app.crm.rules",
        "backend.app.crm.rules.STAGES",
        "backend.app.crm",
        "backend.app.crm.tables",
        "backend.app.crm",
        "backend.app.crm",
    ]


def test_a_relative_import_from_a_deeper_folder_is_caught():
    assert crm_imports("from ..crm.schemas import FRIENDLY\n", "backend.app.other") == [
        "backend.app.crm.schemas",
        "backend.app.crm.schemas.FRIENDLY",
    ]


def test_shared_imports_are_not_caught():
    assert crm_imports("from .records import ApiError\nfrom . import checks\nimport ast\n", "backend.app") == []
