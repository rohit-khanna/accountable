"""Runs the migrations: on the app's own connection at start, or from the `alembic` command."""

from alembic import context

# main loads every area's tables onto the metadata, for when the `alembic` command runs on its own.
from backend.app import db, main  # noqa: F401


def run(**options) -> None:
    context.configure(target_metadata=db.metadata, **options)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    # `alembic upgrade head --sql` prints the SQL for Postgres and needs no database.
    run(dialect_name="postgresql")
elif (connection := context.config.attributes.get("connection")) is not None:
    run(connection=connection)
else:
    with db.get_engine().begin() as conn:
        run(connection=conn)
