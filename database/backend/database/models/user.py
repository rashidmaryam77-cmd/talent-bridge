"""SQLAlchemy ORM model for the `users` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application_status_history import ApplicationStatusHistory
    from backend.database.models.audit_event import AuditEvent
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.notification import Notification
    from backend.database.models.organization import Organization


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class User(Base):
    """Represents a registered platform user account (`users` table)."""

    __tablename__ = "users"

    # Primary key: SQLite INTEGER PRIMARY KEY auto-generates unique integer IDs.
    user_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Display or employer contact name associated with the account.
    name: Mapped[str] = mapped_column(Text, nullable=False)

    # Unique email address used for account identification and sign-in.
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)

    # Stores only the cryptographic password hash (never a plain-text password).
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)

    # Account-level platform role (validated by backend application logic).
    role: Mapped[str] = mapped_column(Text, nullable=False)

    # Account lifecycle state (validated by backend application logic).
    status: Mapped[str] = mapped_column(Text, nullable=False)

    # Creation timestamp: defaults to current UTC time on insert.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Last-modified timestamp: defaults on insert and auto-updates on record modification.
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        onupdate=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationships across the platform schema.
    job_seeker_profile: Mapped[Optional["JobSeekerProfile"]] = relationship(
        "JobSeekerProfile",
        back_populates="user",
        uselist=False,
    )
    organizations: Mapped[list["Organization"]] = relationship(
        "Organization",
        back_populates="owner",
    )
    status_changes: Mapped[list["ApplicationStatusHistory"]] = relationship(
        "ApplicationStatusHistory",
        back_populates="changed_by_user",
    )
    notifications: Mapped[list["Notification"]] = relationship(
        "Notification",
        back_populates="user",
    )
    audit_events: Mapped[list["AuditEvent"]] = relationship(
        "AuditEvent",
        back_populates="actor_user",
    )
