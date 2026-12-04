"""SQLAlchemy ORM model for the `notifications` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.user import User


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class Notification(Base):
    """Stores interview email notification records for users (`notifications` table)."""

    __tablename__ = "notifications"

    # Primary key: auto-incrementing integer identifier for the notification.
    notification_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the recipient user account.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=False,
        index=True,
    )

    # Notification category and message body.
    event_type: Mapped[str] = mapped_column(Text, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)

    # Delivery tracking for interview email notifications (PENDING, SENT, or FAILED).
    delivery_status: Mapped[str] = mapped_column(
        Text,
        default="PENDING",
        server_default="PENDING",
        nullable=False,
    )
    sent_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # SQLite Boolean (0 or 1) indicating whether the notification was read; defaults to 0.
    is_read: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False,
    )

    # Creation timestamp: defaults to current UTC time on insert.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationship to the recipient user account.
    user: Mapped["User"] = relationship(
        "User",
        back_populates="notifications",
    )
