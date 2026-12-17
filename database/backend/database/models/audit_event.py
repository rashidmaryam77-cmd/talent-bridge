"""SQLAlchemy ORM model for the `audit_events` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Index, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.user import User


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class AuditEvent(Base):
    """Stores accountability audit records for user and AI-agent actions (`audit_events` table)."""

    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_audit_events_created_at_audit_id", "created_at", "audit_id"),
        Index(
            "ix_audit_events_target_created_at_audit_id",
            "target_type",
            "target_id",
            "created_at",
            "audit_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the audit event.
    audit_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Actor classification (e.g., user or AI agent) and optional user foreign key
    # (NULL when the action is performed autonomously by an AI agent).
    actor_type: Mapped[str] = mapped_column(Text, nullable=False)
    actor_user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=True,
        index=True,
    )

    # Action performed and target resource metadata (target_id is not a fixed FK across tables).
    action: Mapped[str] = mapped_column(Text, nullable=False)
    target_type: Mapped[str] = mapped_column(Text, nullable=False)
    target_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Timestamp when the audit event occurred.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional optional relationship to the acting user.
    actor_user: Mapped[Optional["User"]] = relationship(
        "User",
        back_populates="audit_events",
    )
