"""SQLAlchemy ORM model for the `organizations` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.user import User
    from backend.database.models.vacancy import Vacancy


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class Organization(Base):
    """Represents an employer-owned organization (`organizations` table)."""

    __tablename__ = "organizations"
    __table_args__ = (
        CheckConstraint("status IN ('ACTIVE', 'INACTIVE')", name="ck_organizations_status"),
    )

    # Primary key: auto-incrementing integer identifier for the organization.
    organization_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the owning employer account in `users`.
    owner_user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=False,
        index=True,
    )

    # Organization profile details.
    organization_name: Mapped[str] = mapped_column(Text, nullable=False)
    organization_type: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, server_default="ACTIVE", nullable=False)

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

    # Bidirectional relationships to owning employer user and published vacancies.
    owner: Mapped["User"] = relationship(
        "User",
        back_populates="organizations",
    )
    vacancies: Mapped[list["Vacancy"]] = relationship(
        "Vacancy",
        back_populates="organization",
    )
