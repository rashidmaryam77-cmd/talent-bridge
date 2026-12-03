"""SQLAlchemy ORM model for the `profile_preferred_fields` table."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile
    from backend.database.models.professional_field import ProfessionalField


class ProfilePreferredField(Base):
    """Junction model linking job seeker profiles to preferred fields (`profile_preferred_fields` table)."""

    __tablename__ = "profile_preferred_fields"
    __table_args__ = (
        # Prevent the same professional field from being selected more than once per profile.
        UniqueConstraint(
            "profile_id",
            "field_id",
            name="uq_profile_preferred_fields_profile_id_field_id",
        ),
    )

    # Primary key: auto-incrementing integer identifier for the preference entry.
    preference_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign keys to `job_seeker_profiles` and `professional_fields`.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_seeker_profiles.profile_id"),
        nullable=False,
        index=True,
    )
    field_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("professional_fields.field_id"),
        nullable=False,
        index=True,
    )

    # Bidirectional relationships to the owning profile and selected professional field.
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="preferred_fields",
    )
    field: Mapped["ProfessionalField"] = relationship(
        "ProfessionalField",
        back_populates="profile_preferences",
    )
