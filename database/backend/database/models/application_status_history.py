"""SQLAlchemy ORM model for the `application_status_history` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application import Application
    from backend.database.models.user import User


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class ApplicationStatusHistory(Base):
    """Tracks status transitions for job applications (`application_status_history` table)."""

    __tablename__ = "application_status_history"

    # Primary key: auto-incrementing integer identifier for the status-history entry.
    history_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the application whose status changed.
    application_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("applications.application_id"),
        nullable=False,
        index=True,
    )

    # Previous and updated application status values (old_status may be NULL for initial entry).
    old_status: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    new_status: Mapped[str] = mapped_column(Text, nullable=False)

    # Foreign key to the user who performed the status change.
    changed_by_user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=False,
        index=True,
    )

    # Timestamp when the status transition occurred.
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationships with parent application and acting user.
    application: Mapped["Application"] = relationship(
        "Application",
        back_populates="status_history",
    )
    changed_by_user: Mapped["User"] = relationship(
        "User",
        back_populates="status_changes",
    )
