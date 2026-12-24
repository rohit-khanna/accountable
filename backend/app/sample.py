"""What the sample data of every area shares: the people who add it, and asking before a shared database is wiped."""

from sqlalchemy import URL

# Made-up people who "added" the sample records. They can't sign in.
PEOPLE = ["maria.lopez@example.com", "sam.taylor@example.com", "nina@example.com"]


def _project_ref(url: URL) -> str:
    """The Supabase project: the pooler's user is "postgres.<ref>". Another server has only its address."""
    return (url.username or "").partition(".")[2] or url.host or "unknown"


def confirm_wipe(url: URL, warning: str) -> bool:
    """Ask before wiping a shared database. The warning says what will happen. Only typing the project's ref goes on."""
    if url.get_backend_name() == "sqlite":
        return True
    ref = _project_ref(url)
    print(warning)
    print(f"  Host:     {url.host}")
    print(f"  Project:  {ref}")
    print(f"  Database: {url.database}")
    try:
        return input(f"To go on, type the project ref ({ref}): ").strip() == ref
    except EOFError:
        # No one is there to type.
        return False
