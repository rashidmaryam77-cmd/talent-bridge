"""SQLAlchemy ORM model for the `experience` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile


class Experience(Base):
    """Represents a work-experience record belonging to a job seeker profile (`experience` table)."""

    __tablename__ = "experience"

    # Primary key: auto-incrementing integer identifier for the experience entry.
    experience_id: Mapped[int] = mapped_column(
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

    # Role details and optional employer/description fields.
    job_title: Mapped[str] = mapped_column(Text, nullable=False)
    company_name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Employment dates stored as consistent TEXT (e.g., YYYY-MM-DD) per the data dictionary.
    start_date: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    end_date: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # SQLite Boolean (0 or 1) indicating whether this is the job seeker's current role.
    is_current: Mapped[int] = mapped_column(Integer, nullable=False)

    # Bidirectional relationship to the owning job seeker profile.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="experience_records",
    )
