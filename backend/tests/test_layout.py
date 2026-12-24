"""Shared code never imports an area, and an area never imports another, so each area can be built alone.
See docs/specs/data.md.

Only import statements are checked. The code has no imports by name at run time, such as importlib.import_module.
"""

import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
AREAS = ["crm", "products", "company", "money"]
# The files that put the app together: the app itself, and the seed and empty commands.
ALLOWED = {BACKEND / "app" / "main.py", BACKEND / "app" / "commands.py"}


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


def area_imports(source: str, package: str, own_area: str | None) -> list[str]:
    """The imports of any area other than the file's own."""
    others = [f"backend.app.{area}" for area in AREAS if area != own_area]
    return [
        name
        for name in imported_modules(source, package)
        if any(name == area or name.startswith(f"{area}.") for area in others)
    ]


def area_of(path: Path) -> str | None:
    """The area a file is in, from its folder in backend/app/ or backend/tests/, or None for shared code."""
    for area in AREAS:
        if path.is_relative_to(BACKEND / "app" / area) or path.is_relative_to(BACKEND / "tests" / area):
            return area
    return None


def test_no_file_imports_an_area_it_is_not_in():
    found = {
        str(path.relative_to(ROOT)): names
        for path in BACKEND.rglob("*.py")
        if path not in ALLOWED
        and (names := area_imports(path.read_text(encoding="utf-8"), module_name(path), area_of(path)))
    }
    assert found == {}


def test_an_import_of_the_crm_is_caught():
    example = (
        "from backend.app.crm.rules import STAGES\nfrom .crm import tables\nfrom . import crm\nimport backend.app.crm\n"
    )
    assert area_imports(example, "backend.app", None) == [
        "backend.app.crm.rules",
        "backend.app.crm.rules.STAGES",
        "backend.app.crm",
        "backend.app.crm.tables",
        "backend.app.crm",
        "backend.app.crm",
    ]


def test_a_relative_import_from_a_deeper_folder_is_caught():
    assert area_imports("from ..crm.schemas import FRIENDLY\n", "backend.app.other", None) == [
        "backend.app.crm.schemas",
        "backend.app.crm.schemas.FRIENDLY",
    ]


def test_one_area_importing_another_is_caught():
    assert area_imports("from ..crm.tables import deals\n", "backend.app.products", "products") == [
        "backend.app.crm.tables",
        "backend.app.crm.tables.deals",
    ]


def test_an_area_importing_itself_and_shared_code_is_not_caught():
    source = "from .tables import products\nfrom ..records import ApiError\nimport ast\n"
    assert area_imports(source, "backend.app.products", "products") == []


def test_shared_imports_are_not_caught():
    assert area_imports("from .records import ApiError\nfrom . import checks\nimport ast\n", "backend.app", None) == []
