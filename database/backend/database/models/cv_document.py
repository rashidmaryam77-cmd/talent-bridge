"""SQLAlchemy ORM model for the `cv_documents` table."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.connection import Base

if TYPE_CHECKING:
    from backend.database.models.job_seeker_profile import JobSeekerProfile


def _utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp (Python 3.12+ safe)."""
    return datetime.now(timezone.utc)


class CvDocument(Base):
    """Represents the latest uploaded CV record for a job seeker profile (`cv_documents` table)."""

    __tablename__ = "cv_documents"

    # Primary key: auto-incrementing integer identifier for the CV record.
    cv_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        nullable=False,
    )

    # Foreign key to `job_seeker_profiles.profile_id`; UNIQUE enforces only one latest CV per profile.
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_seeker_profiles.profile_id"),
        unique=True,
        nullable=False,
    )

    # Original file metadata and storage reference (binary file is stored outside SQLite).
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    file_path: Mapped[str] = mapped_column(Text, nullable=False)
    file_type: Mapped[str] = mapped_column(Text, nullable=False)

    # Extracted text content (nullable if extraction has not run or failed).
    extracted_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Extraction processing status (e.g., pending, completed, failed).
    extraction_status: Mapped[str] = mapped_column(Text, nullable=False)

    # Timestamp when the current CV was uploaded.
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # Owning job seeker profile (1:0..1 relationship).
    profile: Mapped["JobSeekerProfile"] = relationship(
        "JobSeekerProfile",
        back_populates="cv_document",
    )
