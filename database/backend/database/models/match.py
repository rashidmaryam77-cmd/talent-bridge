"""SQLAlchemy ORM model for the `matches` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, REAL, ForeignKey, Integer, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application import Application
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.match_evidence import MatchEvidence
    from backend.database.models.vacancy import Vacancy


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class Match(Base):
    """Stores the latest AI matching result for each profile-vacancy pair (`matches` table)."""

    __tablename__ = "matches"
    __table_args__ = (
        # Enforce storing only one latest match result per (profile_id, vacancy_id) pair.
        UniqueConstraint(
            "profile_id",
            "vacancy_id",
            name="uq_matches_profile_id_vacancy_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the match result.
    match_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to the evaluated job seeker profile and vacancy.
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

    # Mandatory-criteria eligibility outcome (e.g., eligible, not_eligible) and numeric score.
    eligibility_status: Mapped[str] = mapped_column(Text, nullable=False)
    match_score: Mapped[Optional[float]] = mapped_column(REAL, nullable=True)

    # Timestamp when the latest matching result was generated.
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationships with profile, vacancy, evidence items, and applications.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="matches",
    )
    vacancy: Mapped["Vacancy"] = relationship(
        "Vacancy",
        back_populates="matches",
    )
    evidence_items: Mapped[list["MatchEvidence"]] = relationship(
        "MatchEvidence",
        back_populates="match",
    )
    applications: Mapped[list["Application"]] = relationship(
        "Application",
        back_populates="match",
    )
