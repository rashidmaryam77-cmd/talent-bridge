-- One-time update for the existing SQLAlchemy-created SQLite schema.
-- Fresh databases receive these definitions from the SQLAlchemy models.
PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;

ALTER TABLE organizations ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE'
    CONSTRAINT ck_organizations_status CHECK (status IN ('ACTIVE', 'INACTIVE'));

ALTER TABLE professional_fields ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE'
    CONSTRAINT ck_professional_fields_status CHECK (status IN ('ACTIVE', 'INACTIVE'));

ALTER TABLE audit_events ADD COLUMN details TEXT;

CREATE INDEX ix_audit_events_created_at_audit_id
    ON audit_events (created_at, audit_id);

CREATE INDEX ix_audit_events_target_created_at_audit_id
    ON audit_events (target_type, target_id, created_at, audit_id);

COMMIT;
