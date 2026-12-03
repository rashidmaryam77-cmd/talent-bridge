"""SQLAlchemy ORM model for the `applications` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application_status_history import ApplicationStatusHistory
    from backend.database.models.interview import Interview
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.match import Match
    from backend.database.models.vacancy import Vacancy


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class Application(Base):
    """Stores job seeker applications to vacancies and their current stage (`applications` table)."""

    __tablename__ = "applications"
    __table_args__ = (
        # Prevent a job seeker profile from applying more than once to the same vacancy.
        UniqueConstraint(
            "profile_id",
            "vacancy_id",
            name="uq_applications_profile_id_vacancy_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the application.
    application_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to the applying profile, target vacancy, and optional linked match result.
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
    match_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("matches.match_id"),
        nullable=True,
        index=True,
    )

    # Current application stage. SRS stages: Recommended, Applied, Under Review,
    # Shortlisted, Interview, Offer, Hired, Rejected, Withdrawn.
    current_status: Mapped[str] = mapped_column(Text, nullable=False)

    # Submission timestamp: defaults to current UTC time on insert.
    applied_at: Mapped[datetime] = mapped_column(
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

    # Bidirectional relationships across parent and child records.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="applications",
    )
    vacancy: Mapped["Vacancy"] = relationship(
        "Vacancy",
        back_populates="applications",
    )
    match: Mapped[Optional["Match"]] = relationship(
        "Match",
        back_populates="applications",
    )
    status_history: Mapped[list["ApplicationStatusHistory"]] = relationship(
        "ApplicationStatusHistory",
        back_populates="application",
    )
    interviews: Mapped[list["Interview"]] = relationship(
        "Interview",
        back_populates="application",
    )
