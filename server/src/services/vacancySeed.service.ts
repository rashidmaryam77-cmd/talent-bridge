/**
 * @deprecated `saved_jobs` is now managed by Prisma migrations (`20261214000000_add_saved_jobs`)
 * and the SQLAlchemy `SavedJob` model. Kept as a no-op to avoid runtime DDL.
 */
export async function ensureSavedJobsTable(): Promise<void> {
  return;
}
