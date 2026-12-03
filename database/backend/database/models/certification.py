"""SQLAlchemy ORM model for the `certifications` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile


class Certification(Base):
    """Represents a certification earned by a job seeker (`certifications` table)."""

    __tablename__ = "certifications"

    # Primary key: auto-incrementing integer identifier for the certification record.
    certification_id: Mapped[int] = mapped_column(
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

    # Certification name and optional issuing organization.
    certification_name: Mapped[str] = mapped_column(Text, nullable=False)
    issuing_organization: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Issue and expiry dates stored as consistent TEXT per the data dictionary.
    issue_date: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expiry_date: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Bidirectional relationship to the owning job seeker profile.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="certifications",
    )
