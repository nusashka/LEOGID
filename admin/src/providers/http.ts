import { API_URL } from '../config';
import { runWithoutBackendRequestLogger } from './backendRequestLogger';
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

const SENSITIVE_LOG_FIELD = /(password|token|code)/i;

function toUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (
    API_URL &&
    API_URL !== '/' &&
    (normalizedPath === API_URL || normalizedPath.startsWith(`${API_URL}/`))
  ) {
    return normalizedPath;
  }

  return `${API_URL}${normalizedPath}`;
}

function maskSensitiveBody(value: unknown, key = ''): unknown {
  if (key && SENSITIVE_LOG_FIELD.test(key)) {
    return '[masked]';
  }

  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveBody(item));
  }

  if (value && typeof value === 'object') {
    const masked: Record<string, unknown> = {};

    Object.entries(value as Record<string, unknown>).forEach(([entryKey, entryValue]) => {
      masked[entryKey] = maskSensitiveBody(entryValue, entryKey);
    });

    return masked;
  }

  return value;
}

function serializeHeaders(headersInit?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {};

  new Headers(headersInit).forEach((value, key) => {
    headers[key] = key.toLowerCase() === 'authorization' ? '[masked]' : value;
  });

  return headers;
}

function serializeFormDataValue(value: FormDataEntryValue): unknown {
  if (typeof File !== 'undefined' && value instanceof File) {
    return {
      fileName: value.name,
      fileSize: value.size,
      fileType: value.type,
    };
  }

  return value;
}

function appendLoggedFormValue(
  target: Record<string, unknown>,
  key: string,
  value: FormDataEntryValue,
): void {
  const serializedValue = maskSensitiveBody(serializeFormDataValue(value), key);
  const currentValue = target[key];

  if (currentValue === undefined) {
    target[key] = serializedValue;
    return;
  }

  target[key] = Array.isArray(currentValue)
    ? [...currentValue, serializedValue]
    : [currentValue, serializedValue];
}

function serializeRequestBody(body?: BodyInit | null): unknown {
  if (!body) {
    return null;
  }

  if (body instanceof FormData) {
    const formBody: Record<string, unknown> = {};
    body.forEach((value, key) => appendLoggedFormValue(formBody, key, value));
    return formBody;
  }

  if (body instanceof URLSearchParams) {
    return maskSensitiveBody(Object.fromEntries(body.entries()));
  }

  if (typeof body === 'string') {
    try {
      return maskSensitiveBody(JSON.parse(body));
    } catch {
      return body;
    }
  }

  if (body instanceof Blob) {
    return {
      blobSize: body.size,
      blobType: body.type,
    };
  }

  if (body instanceof ArrayBuffer) {
    return {
      arrayBufferBytes: body.byteLength,
    };
  }

  if (ArrayBuffer.isView(body)) {
    return {
      bufferBytes: body.byteLength,
    };
  }

  return '[stream body]';
}

function logBackendResponse(
  request: {
    method: string;
    path: string;
    url: string;
    headers: Record<string, string>;
    body: unknown;
  },
  response: Response,
  responseBody: unknown,
  durationMs: number,
): void {
  const level = response.ok ? 'log' : 'error';
  const responseLog = {
    status: response.status,
    statusText: response.statusText,
    headers: serializeHeaders(response.headers),
    body: maskSensitiveBody(responseBody),
  };
  const title = [
    '[LEOGID API]',
    request.method,
    request.path,
    '->',
    response.status,
    response.statusText,
    `(${durationMs}ms)`,
  ].join(' ');

  console[level](`[LEOGID API] <- ${request.method} ${request.path} ${response.status} ${durationMs}ms`, {
    response: responseLog,
  });
  console.groupCollapsed(title);
  console.log('request', request);
  console[level]('response', responseLog);
  console.groupEnd();
}

function logBackendFailure(
  request: {
    method: string;
    path: string;
    url: string;
    headers: Record<string, string>;
    body: unknown;
  },
  error: unknown,
  durationMs: number,
): void {
  console.error(
    `[LEOGID API] <- ${request.method} ${request.path} request failed ${durationMs}ms`,
    error,
  );
  console.groupCollapsed(
    `[LEOGID API] ${request.method} ${request.path} -> request failed (${durationMs}ms)`,
  );
  console.log('request', request);
  console.error('error', error);
  console.groupEnd();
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

async function fetchWithLog(
  path: string,
  options: RequestInit = {},
): Promise<{ response: Response; body: unknown }> {
  const url = toUrl(path);
  const startedAt = Date.now();
  const request = {
    method: (options.method || 'GET').toUpperCase(),
    path,
    url,
    headers: serializeHeaders(options.headers),
    body: serializeRequestBody(options.body),
  };

  console.log(`[LEOGID API] -> ${request.method} ${request.path}`, { request });

  try {
    const response = await runWithoutBackendRequestLogger(() => fetch(url, options));
    const body = await parseJson(response);
    logBackendResponse(request, response, body, Date.now() - startedAt);

    return { response, body };
  } catch (error) {
    logBackendFailure(request, error, Date.now() - startedAt);
    throw error;
  }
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

    const { response, body } = await fetchWithLog('/user/refresh/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${refreshToken}`,
      },
    });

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

  const { response, body } = await fetchWithLog(path, {
    ...options,
    headers,
  });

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
  const { response, body } = await fetchWithLog(url);

  if (!response.ok) {
    throw createError(response.status, body);
  }

  return body as T;
}
