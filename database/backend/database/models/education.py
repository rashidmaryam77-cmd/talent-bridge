"""SQLAlchemy ORM model for the `education` table."""

from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Date, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile


class Education(Base):
    """Represents an education record belonging to a job seeker profile (`education` table)."""

    __tablename__ = "education"

    # Primary key: auto-incrementing integer identifier for the education entry.
    education_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the owning job seeker profile.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_seeker_profiles.profile_id"),
        nullable=False,
        index=True,
    )

    # Core educational details.
    institution: Mapped[str] = mapped_column(Text, nullable=False)
    qualification: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    field_of_study: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Study period dates (nullable when ongoing or not provided).
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Additional details about the education record.
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Owning job seeker profile.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="education_records",
    )
