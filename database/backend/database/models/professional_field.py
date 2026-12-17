"""SQLAlchemy ORM model for the `professional_fields` table."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import CheckConstraint, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.profile_preferred_field import ProfilePreferredField
    from backend.database.models.vacancy import Vacancy


class ProfessionalField(Base):
    """Represents a professional domain/field for vacancies and preferences (`professional_fields` table)."""

    __tablename__ = "professional_fields"
    __table_args__ = (
        CheckConstraint("status IN ('ACTIVE', 'INACTIVE')", name="ck_professional_fields_status"),
    )

    # Primary key: auto-incrementing integer identifier for the professional field.
    field_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Unique name of the professional field.
    field_name: Mapped[str] = mapped_column(Text, unique=True, nullable=False)

    # Optional field description and serialized field-specific matching/eligibility rules.
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    configured_rules: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, server_default="ACTIVE", nullable=False)

    # Bidirectional relationships with profile preferences and vacancies.
    profile_preferences: Mapped[list["ProfilePreferredField"]] = relationship(
        "ProfilePreferredField",
        back_populates="field",
    )
    vacancies: Mapped[list["Vacancy"]] = relationship(
        "Vacancy",
        back_populates="field",
    )
