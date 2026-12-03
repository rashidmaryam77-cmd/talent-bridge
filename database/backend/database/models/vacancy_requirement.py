"""SQLAlchemy ORM model for the `vacancy_requirements` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.match_evidence import MatchEvidence
    from backend.database.models.skill import Skill
    from backend.database.models.vacancy import Vacancy


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class VacancyRequirement(Base):
    """Represents a mandatory or preferred requirement for a vacancy (`vacancy_requirements` table)."""

    __tablename__ = "vacancy_requirements"

    # Primary key: auto-incrementing integer identifier for the requirement.
    requirement_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the owning vacancy.
    vacancy_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("vacancies.vacancy_id"),
        nullable=False,
        index=True,
    )

    # Optional foreign key to `skills.skill_id`; NULL supports non-skill criteria.
    skill_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("skills.skill_id"),
        nullable=True,
        index=True,
    )

    # Human-readable requirement description and type (e.g., mandatory or preferred).
    requirement_text: Mapped[str] = mapped_column(Text, nullable=False)
    requirement_type: Mapped[str] = mapped_column(Text, nullable=False)

    # Creation timestamp: defaults to current UTC time on insert.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Bidirectional relationship to the owning vacancy.
    vacancy: Mapped["Vacancy"] = relationship(
        "Vacancy",
        back_populates="requirements",
    )

    # Bidirectional optional relationship to `Skill`.
    skill: Mapped[Optional["Skill"]] = relationship(
        "Skill",
        back_populates="vacancy_requirements",
    )

    # Bidirectional relationship to match evidence items referencing this requirement.
    match_evidence_items: Mapped[list["MatchEvidence"]] = relationship(
        "MatchEvidence",
        back_populates="requirement",
    )
