import type {
  AdminUserView,
  AuthSessionResponse,
  UpdateAdminUserInput,
} from '../types/auth';

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

// Held in memory only — always obtained from API JSON responses, never from document.cookie.
let csrfToken: string | null = null;

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string[]>;
  public readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: {
      fieldErrors?: Record<string, string[]>;
      retryAfterSeconds?: number;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = options?.fieldErrors;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export function clearSessionState(): void {
  csrfToken = null;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const retryAfterHeader = response.headers.get('Retry-After');
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;
  try {
    const data = (await response.json()) as {
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string[]>;
    };
    return new ApiError(
      response.status,
      data.code ?? 'REQUEST_FAILED',
      data.message ?? 'The request could not be completed.',
      {
        fieldErrors: data.fieldErrors,
        retryAfterSeconds:
          retryAfterSeconds && Number.isFinite(retryAfterSeconds)
            ? retryAfterSeconds
            : undefined,
      },
    );
  } catch {
    return new ApiError(
      response.status,
      'REQUEST_FAILED',
      'Unable to reach the server. Please try again shortly.',
      {
        retryAfterSeconds:
          retryAfterSeconds && Number.isFinite(retryAfterSeconds)
            ? retryAfterSeconds
            : undefined,
      },
    );
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    includeCsrf?: boolean;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.includeCsrf && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  return authenticatedRequest<T>(path, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

async function authenticatedRequest<T>(path: string, options: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, options);
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection or try again shortly.',
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      csrfToken = null;
    }
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as T;
}

export function requestAuthenticatedJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    includeCsrf?: boolean;
  } = {},
): Promise<T> {
  return requestJson<T>(path, options);
}

export function requestAuthenticatedBinary<T>(
  path: string,
  body: BodyInit,
  headers: Record<string, string>,
): Promise<T> {
  if (!csrfToken) {
    throw new ApiError(403, 'CSRF_TOKEN_MISSING', 'Your session has expired. Please sign in again.');
  }
  return authenticatedRequest<T>(path, {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'X-CSRF-Token': csrfToken },
    body,
  });
}

export async function getCurrentSession(): Promise<AuthSessionResponse | null> {
  try {
    const data = await requestJson<AuthSessionResponse>('/auth/me');
    csrfToken = data.csrfToken;
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      csrfToken = null;
      return null;
    }
    throw error;
  }
}

export async function signIn(email: string, password: string): Promise<AdminUserView> {
  const data = await requestJson<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  csrfToken = data.csrfToken;
  return data.user;
}

export async function signOut(): Promise<void> {
  try {
    await requestJson<{ status: string }>('/auth/logout', {
      method: 'POST',
      includeCsrf: true,
    });
  } finally {
    csrfToken = null;
  }
}

export async function listAdminUsers(): Promise<AdminUserView[]> {
  const data = await requestJson<{ users: AdminUserView[] }>('/admin/users');
  return data.users;
}

export async function updateAdminUser(
  userId: string,
  input: UpdateAdminUserInput,
): Promise<{ user: AdminUserView; sessionsRevoked: boolean }> {
  return requestJson<{ user: AdminUserView; sessionsRevoked: boolean }>(
    `/admin/users/${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      body: input,
      includeCsrf: true,
    },
  );
}
