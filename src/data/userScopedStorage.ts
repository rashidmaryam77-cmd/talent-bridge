const STORAGE_PREFIX = 'talentbridge_user_cache_v1';

export const getUserScopedStorageKey = (
  key: string,
  userId?: string
): string | null =>
  userId ? `${STORAGE_PREFIX}:${encodeURIComponent(userId)}:${key}` : null;
