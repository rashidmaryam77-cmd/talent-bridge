"""SQLAlchemy ORM model for the `saved_jobs` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.vacancy import Vacancy


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class SavedJob(Base):
    """Stores job seeker vacancy bookmarks (`saved_jobs` table)."""

    __tablename__ = "saved_jobs"
    __table_args__ = (
        UniqueConstraint(
            "profile_id",
            "vacancy_id",
            name="uq_saved_jobs_profile_id_vacancy_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the saved job entry.
    saved_job_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to the saving job seeker profile and bookmarked vacancy.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_seeker_profiles.profile_id"),
        nullable=False,
        index=True,
    )
    vacancy_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("vacancies.vacancy_id"),
        nullable=False,
        index=True,
    )

    # Creation timestamp: defaults to current UTC time on insert.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationships with owning profile and bookmarked vacancy.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="saved_jobs",
    )
    vacancy: Mapped["Vacancy"] = relationship(
        "Vacancy",
        back_populates="saved_jobs",
    )
