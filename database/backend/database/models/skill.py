"""SQLAlchemy ORM model for the `skills` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.profile_skill import ProfileSkill
    from backend.database.models.vacancy_requirement import VacancyRequirement


class Skill(Base):
    """Represents a reusable skill catalog entry (`skills` table)."""

    __tablename__ = "skills"

    # Primary key: auto-incrementing integer identifier for the skill.
    skill_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Unique skill name to prevent duplicate entries in the catalog.
    skill_name: Mapped[str] = mapped_column(Text, unique=True, nullable=False)

    # Optional explanation or definition of the skill.
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Bidirectional relationships with profile skills and vacancy requirements.
    profile_skills: Mapped[list["ProfileSkill"]] = relationship(
        "ProfileSkill",
        back_populates="skill",
    )
    vacancy_requirements: Mapped[list["VacancyRequirement"]] = relationship(
        "VacancyRequirement",
        back_populates="skill",
    )
