"""SQLAlchemy ORM model for the `job_seeker_profiles` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.application import Application
    from backend.database.models.certification import Certification
    from backend.database.models.cv_document import CvDocument
    from backend.database.models.education import Education
    from backend.database.models.experience import Experience
    from backend.database.models.match import Match
    from backend.database.models.profile_preferred_field import ProfilePreferredField
    from backend.database.models.profile_skill import ProfileSkill
    from backend.database.models.saved_job import SavedJob
    from backend.database.models.user import User


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class JobSeekerProfile(Base):
    """Represents a job seeker's professional profile (`job_seeker_profiles` table)."""

    __tablename__ = "job_seeker_profiles"

    # Primary key: auto-incrementing integer identifier for the profile.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # One-to-one foreign key to `users.user_id`; UNIQUE enforces at most one profile per user.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        unique=True,
        nullable=False,
    )

    # Professional name displayed on the job seeker profile.
    full_name: Mapped[str] = mapped_column(Text, nullable=False)

    # Candidates remain private until they explicitly enable employer discovery.
    isDiscoverable: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default='0',
        nullable=False,
    )

    # Optional stated location and summary details.
    location: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    professional_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferred_job_type: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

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

    # Bidirectional relationships with owning user and profile sub-records.
    user: Mapped["User"] = relationship(
        "User",
        back_populates="job_seeker_profile",
    )
    cv_document: Mapped[Optional["CvDocument"]] = relationship(
        "CvDocument",
        back_populates="profile",
        uselist=False,
    )
    profile_skills: Mapped[list["ProfileSkill"]] = relationship(
        "ProfileSkill",
        back_populates="profile",
    )
    education_records: Mapped[list["Education"]] = relationship(
        "Education",
        back_populates="profile",
    )
    experience_records: Mapped[list["Experience"]] = relationship(
        "Experience",
        back_populates="profile",
    )
    certifications: Mapped[list["Certification"]] = relationship(
        "Certification",
        back_populates="profile",
    )
    preferred_fields: Mapped[list["ProfilePreferredField"]] = relationship(
        "ProfilePreferredField",
        back_populates="profile",
    )
    matches: Mapped[list["Match"]] = relationship(
        "Match",
        back_populates="profile",
    )
    applications: Mapped[list["Application"]] = relationship(
        "Application",
        back_populates="profile",
    )
    saved_jobs: Mapped[list["SavedJob"]] = relationship(
        "SavedJob",
        back_populates="profile",
    )
