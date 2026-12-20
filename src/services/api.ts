/**
 * Centralized HTTP API service for TalentBridge AI frontend.
 * Configured via VITE_API_BASE_URL (defaults to same-origin '/api', which Vite
 * proxies to the Express backend on port 5000 in development and Express serves
 * directly in production).
 * Uses HTTP-only cookies (`credentials: 'include'`) and double-submit CSRF tokens;
 * never stores authentication secrets in localStorage.
 */

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, '') || '/api';

const CSRF_COOKIE_NAME = 'tb_csrf_token';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const SESSION_EXPIRED_EVENT = 'talentbridge:session-expired';

export class ApiError extends Error {
  public readonly status: number;
  public readonly isNetworkError: boolean;
  public readonly fieldErrors?: Array<{ path: string; message: string }>;
  public readonly data?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    isNetworkError = false,
    fieldErrors?: Array<{ path: string; message: string }>,
    data?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.fieldErrors = fieldErrors;
    this.data = data;
  }
}

export interface ApiHealthResponse {
  status: string;
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface DatabaseHealthResponse {
  status: string;
  timestamp: string;
  database: {
    engine: string;
    connected: boolean;
    latencyMs?: number;
    tablesDetected?: number;
  };
  message?: string;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  suppressSessionExpiredEvent?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    body,
    headers: customHeaders,
    suppressSessionExpiredEvent = false,
    method = 'GET',
    ...rest
  } = options;
  const headers = new Headers(customHeaders);
  const upperMethod = method.toUpperCase();

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (STATE_CHANGING_METHODS.has(upperMethod)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME);
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...rest,
      method: upperMethod,
      credentials: 'include',
      headers,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the TalentBridge AI backend API. Ensure the Express server is running on port 5000.',
      0,
      true
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (
      response.status === 401 &&
      !suppressSessionExpiredEvent &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }

    const message =
      data && typeof data === 'object' && typeof data.message === 'string'
        ? data.message
        : data && typeof data === 'object' && typeof data.error === 'string'
          ? data.error
          : `Request failed with status ${response.status}.`;
    const fieldErrors =
      data && typeof data === 'object' && Array.isArray(data.errors)
        ? (data.errors as Array<{ path: string; message: string }>)
        : undefined;
    const responseData =
      data && typeof data === 'object'
        ? (data as Record<string, unknown>)
        : undefined;
    throw new ApiError(message, response.status, false, fieldErrors, responseData);
  }

  return data as T;
}

export const checkBackendHealth = (): Promise<ApiHealthResponse> =>
  apiRequest<ApiHealthResponse>('/health', {
    method: 'GET',
    suppressSessionExpiredEvent: true,
  });

export const checkDatabaseHealth = (): Promise<DatabaseHealthResponse> =>
  apiRequest<DatabaseHealthResponse>('/health/database', {
    method: 'GET',
    suppressSessionExpiredEvent: true,
  });
