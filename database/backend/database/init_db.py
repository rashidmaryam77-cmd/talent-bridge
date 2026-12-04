"""Initialize the SQLite database schema from registered SQLAlchemy ORM models."""

from pathlib import Path
import sys

# Ensure the project root is importable when executed directly as a script.
if __package__ in (None, ""):
    _PROJECT_ROOT = Path(__file__).resolve().parents[2]
    if str(_PROJECT_ROOT) not in sys.path:
        sys.path.insert(0, str(_PROJECT_ROOT))

import backend.database.models  # noqa: F401, E402  # Register all 20 ORM models on Base.metadata.
from backend.database.connection import DATABASE_PATH, Base, engine  # noqa: E402


def init_db() -> list[str]:
    """Create any missing database tables without altering existing tables or data."""
    Base.metadata.create_all(bind=engine)
    table_names = sorted(Base.metadata.tables.keys())
    print(f"Database initialized successfully at: {DATABASE_PATH}")
    print(f"Registered tables ({len(table_names)}):")
    for name in table_names:
        print(f"  - {name}")
    return table_names


if __name__ == "__main__":
    init_db()
