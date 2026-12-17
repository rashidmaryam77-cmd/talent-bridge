const STORAGE_PREFIX = 'talentbridge_user_cache_v1';

export const getUserScopedStorageKey = (
  key: string,
  userId?: string | number
): string | null => {
  if (typeof userId === 'number' && (!Number.isSafeInteger(userId) || userId <= 0)) return null;
  if (typeof userId !== 'string' && typeof userId !== 'number') return null;
  const normalizedId = String(userId).trim();
  if (!normalizedId || normalizedId === 'undefined' || normalizedId === 'null') return null;
  return `${STORAGE_PREFIX}:${encodeURIComponent(normalizedId)}:${key}`;
};
