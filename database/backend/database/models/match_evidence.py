"""SQLAlchemy ORM model for the `match_evidence` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.match import Match
    from backend.database.models.vacancy_requirement import VacancyRequirement


class MatchEvidence(Base):
    """Stores explainability evidence for a match result (`match_evidence` table)."""

    __tablename__ = "match_evidence"

    # Primary key: auto-incrementing integer identifier for the evidence record.
    evidence_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to the parent match result.
    match_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("matches.match_id"),
        nullable=False,
        index=True,
    )

    # Optional foreign key to the specific vacancy requirement explained by this evidence.
    requirement_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("vacancy_requirements.requirement_id"),
        nullable=True,
        index=True,
    )

    # Evidence classification (e.g., matched, missing, uncertain), explanation, and source reference.
    evidence_type: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_text: Mapped[str] = mapped_column(Text, nullable=False)
    source_reference: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Bidirectional relationships with parent match and optional vacancy requirement.
    match: Mapped["Match"] = relationship(
        "Match",
        back_populates="evidence_items",
    )
    requirement: Mapped[Optional["VacancyRequirement"]] = relationship(
        "VacancyRequirement",
        back_populates="match_evidence_items",
    )
