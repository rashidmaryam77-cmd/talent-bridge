"""SQLAlchemy ORM model for the `profile_skills` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Integer, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.skill import Skill


class ProfileSkill(Base):
    """Junction model associating job seeker profiles with skills (`profile_skills` table)."""

    __tablename__ = "profile_skills"
    __table_args__ = (
        # Prevent the same skill from being attached to the same profile more than once.
        UniqueConstraint(
            "profile_id",
            "skill_id",
            name="uq_profile_skills_profile_id_skill_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the association row.
    profile_skill_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to `job_seeker_profiles` and `skills`.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_seeker_profiles.profile_id"),
        nullable=False,
        index=True,
    )
    skill_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("skills.skill_id"),
        nullable=False,
        index=True,
    )

    # Optional proficiency level and provenance (e.g., user-entered or CV-extracted).
    proficiency_level: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Matching bidirectional relationships to parent profile and skill.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="profile_skills",
    )
    skill: Mapped["Skill"] = relationship(
        "Skill",
        back_populates="profile_skills",
    )
