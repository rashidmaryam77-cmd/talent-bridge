"""SQLAlchemy ORM model for the `vacancies` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application import Application
    from backend.database.models.match import Match
    from backend.database.models.organization import Organization
    from backend.database.models.professional_field import ProfessionalField
    from backend.database.models.saved_job import SavedJob
    from backend.database.models.vacancy_requirement import VacancyRequirement


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class Vacancy(Base):
    """Represents a job or opportunity listing published by an organization (`vacancies` table)."""

    __tablename__ = "vacancies"

    # Primary key: auto-incrementing integer identifier for the vacancy.
    vacancy_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to the publishing organization and the single assigned professional field.
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.organization_id"),
        nullable=False,
        index=True,
    )
    field_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("professional_fields.field_id"),
        nullable=False,
        index=True,
    )

    # Core vacancy details.
    title: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    job_type: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)

    # Vacancy lifecycle state (e.g., draft, published, closed, reopened).
    status: Mapped[str] = mapped_column(Text, nullable=False)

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

    # Bidirectional parent relationships with owning organization and professional field.
    organization: Mapped["Organization"] = relationship(
        "Organization",
        back_populates="vacancies",
    )
    field: Mapped["ProfessionalField"] = relationship(
        "ProfessionalField",
        back_populates="vacancies",
    )

    # Bidirectional child relationships across vacancy requirements, matches, and applications.
    requirements: Mapped[list["VacancyRequirement"]] = relationship(
        "VacancyRequirement",
        back_populates="vacancy",
    )
    matches: Mapped[list["Match"]] = relationship(
        "Match",
        back_populates="vacancy",
    )
    applications: Mapped[list["Application"]] = relationship(
        "Application",
        back_populates="vacancy",
    )
    saved_jobs: Mapped[list["SavedJob"]] = relationship(
        "SavedJob",
        back_populates="vacancy",
    )
