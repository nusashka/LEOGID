import { API_URL } from '../config';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from './session';

export interface ApiError extends Error {
  status?: number;
  body?: unknown;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

function toUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_URL}${normalizedPath}`;
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

export function formatApiError(body: unknown, fallback = 'Ошибка запроса'): string {
  if (!body || typeof body !== 'object') {
    return fallback;
  }

  const detail = (body as { detail?: unknown }).detail;

  if (typeof detail === 'string') {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }

        if (item && typeof item === 'object') {
          const message = 'msg' in item ? String(item.msg) : JSON.stringify(item);
          const location = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.join('.')
            : '';
          return location ? `${location}: ${message}` : message;
        }

        return String(item);
      })
      .join('; ');
  }

  if ('message' in body && typeof (body as { message?: unknown }).message === 'string') {
    return String((body as { message: string }).message);
  }

  return fallback;
}

function createError(status: number, body: unknown): ApiError {
  const error = new Error(formatApiError(body, `HTTP ${status}`)) as ApiError;
  error.status = status;
  error.body = body;
  return error;
}

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      throw new Error('Нет refresh token');
    }

    const response = await fetch(toUrl('/user/refresh/'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${refreshToken}`,
      },
    });
    const body = await parseJson(response);

    if (!response.ok) {
      clearSession();
      throw createError(response.status, body);
    }

    const result = body as { access_token?: string; refresh_token?: string };
    if (!result.access_token || !result.refresh_token) {
      clearSession();
      throw new Error('Backend не вернул новые токены');
    }

    setTokens({
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    });

    return result.access_token;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

async function doRequest<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(toUrl(path), {
    ...options,
    headers,
  });
  const body = await parseJson(response);

  if (!response.ok) {
    throw createError(response.status, body);
  }

  return body as T;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, retryOnUnauthorized = true, ...fetchOptions } = options;
  const token = skipAuth ? null : getAccessToken();

  try {
    return await doRequest<T>(path, fetchOptions, token);
  } catch (error) {
    const apiError = error as ApiError;
    if (!skipAuth && retryOnUnauthorized && apiError.status === 401) {
      const newToken = await refreshAccessToken();
      return doRequest<T>(path, fetchOptions, newToken);
    }

    throw error;
  }
}

export async function fetchPublicJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = await parseJson(response);

  if (!response.ok) {
    throw createError(response.status, body);
  }

  return body as T;
}
