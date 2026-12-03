"""SQLAlchemy ORM model for the `interviews` table."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application import Application


class Interview(Base):
    """Stores interview rounds and meeting metadata for an application (`interviews` table)."""

    __tablename__ = "interviews"
    __table_args__ = (
        # Enforce unique interview round numbers within a single application.
        UniqueConstraint(
            "application_id",
            "round_number",
            name="uq_interviews_application_id_round_number",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the interview record.
    interview_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the parent application; multiple rounds are supported per application.
    application_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("applications.application_id"),
        nullable=False,
        index=True,
    )

    # Sequential interview round number (e.g., 1, 2, 3).
    round_number: Mapped[int] = mapped_column(Integer, nullable=False)

    # Scheduled date/time, online meeting link, interview state, and notes.
    scheduled_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    meeting_link: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # External video-meeting automation tracking fields (from data dictionary Section 3.18).
    meeting_provider: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    meeting_external_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    meeting_creation_status: Mapped[str] = mapped_column(
        Text,
        default="PENDING",
        server_default="PENDING",
        nullable=False,
    )

    # Bidirectional relationship to the parent application.
    application: Mapped["Application"] = relationship(
        "Application",
        back_populates="interviews",
    )
