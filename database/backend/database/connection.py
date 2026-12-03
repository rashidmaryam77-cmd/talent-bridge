"""SQLite database connection, session factory, and declarative base setup."""

from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

# Resolve the database path relative to this file so it works regardless of the
# terminal's current working directory.
DATABASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = DATABASE_DIR / "talent_bridge_ai.db"
DATABASE_URL = f"sqlite:///{DATABASE_PATH.as_posix()}"

# Create the SQLAlchemy engine for SQLite.
# `check_same_thread=False` is required for FastAPI because request handling
# may use different threads for a connection across dependencies and endpoints.
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
    """Enforce SQLite foreign key constraints on every new database connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


# Session factory used to create per-request database sessions.
# Explicit commits and flushes keep transaction boundaries predictable.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session and closes it afterward."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
