-- Ensure saved_jobs exists with the canonical schema, foreign keys, unique constraint, and indexes.
CREATE TABLE IF NOT EXISTS "saved_jobs" (
  "saved_job_id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "profile_id" INTEGER NOT NULL,
  "vacancy_id" INTEGER NOT NULL,
  "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE("profile_id", "vacancy_id")
);

CREATE TABLE "saved_jobs_new" (
  "saved_job_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "profile_id" INTEGER NOT NULL,
  "vacancy_id" INTEGER NOT NULL,
  "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "saved_jobs_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "job_seeker_profiles" ("profile_id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT "saved_jobs_vacancy_id_fkey" FOREIGN KEY ("vacancy_id") REFERENCES "vacancies" ("vacancy_id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT "uq_saved_jobs_profile_id_vacancy_id" UNIQUE ("profile_id", "vacancy_id")
);

INSERT INTO "saved_jobs_new" ("saved_job_id", "profile_id", "vacancy_id", "created_at")
SELECT "saved_job_id", "profile_id", "vacancy_id", "created_at" FROM "saved_jobs";

DROP TABLE "saved_jobs";
ALTER TABLE "saved_jobs_new" RENAME TO "saved_jobs";

CREATE INDEX "ix_saved_jobs_profile_id" ON "saved_jobs"("profile_id");
CREATE INDEX "ix_saved_jobs_vacancy_id" ON "saved_jobs"("vacancy_id");
