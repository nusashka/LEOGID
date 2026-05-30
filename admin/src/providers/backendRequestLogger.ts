import { API_URL } from '../config';

const LOGGER_INSTALLED_KEY = '__leogidAdminBackendRequestLoggerInstalled';
const LOGGER_SILENCED_DEPTH_KEY = '__leogidAdminBackendRequestLoggerSilencedDepth';
const SENSITIVE_QUERY_PARAM = /(password|token|code)/i;

type LoggedWindow = Window &
  typeof globalThis & {
    [LOGGER_INSTALLED_KEY]?: boolean;
    [LOGGER_SILENCED_DEPTH_KEY]?: number;
  };

function getRequestUrl(input: RequestInfo | URL): string {
  if (input instanceof Request) {
    return input.url;
  }

  return String(input);
}

function getRequestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  return (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
}

function toUrl(value: string): URL | null {
  try {
    return new URL(value, window.location.origin);
  } catch {
    return null;
  }
}

function getApiUrl(): URL {
  return new URL(API_URL || '/', window.location.origin);
}

function isBackendRequest(url: URL, apiUrl: URL): boolean {
  if (url.origin !== apiUrl.origin) {
    return false;
  }

  if (apiUrl.pathname === '/') {
    return true;
  }

  return url.pathname === apiUrl.pathname || url.pathname.startsWith(`${apiUrl.pathname}/`);
}

function maskSearchParams(search: string): string {
  if (!search) {
    return '';
  }

  const params = new URLSearchParams(search);
  params.forEach((_, key) => {
    if (SENSITIVE_QUERY_PARAM.test(key)) {
      params.set(key, '***');
    }
  });

  const maskedSearch = params.toString();
  return maskedSearch ? `?${maskedSearch}` : '';
}

function formatBackendPath(url: URL, apiUrl: URL): string {
  const prefix = apiUrl.pathname === '/' ? '' : apiUrl.pathname;
  const path = prefix && url.pathname.startsWith(prefix)
    ? url.pathname.slice(prefix.length) || '/'
    : url.pathname;

  return `${path}${maskSearchParams(url.search)}`;
}

function isLoggerSilenced(): boolean {
  return ((window as LoggedWindow)[LOGGER_SILENCED_DEPTH_KEY] || 0) > 0;
}

export async function runWithoutBackendRequestLogger<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof window === 'undefined') {
    return operation();
  }

  const loggedWindow = window as LoggedWindow;
  loggedWindow[LOGGER_SILENCED_DEPTH_KEY] = (loggedWindow[LOGGER_SILENCED_DEPTH_KEY] || 0) + 1;

  try {
    return await operation();
  } finally {
    loggedWindow[LOGGER_SILENCED_DEPTH_KEY] = Math.max(
      (loggedWindow[LOGGER_SILENCED_DEPTH_KEY] || 1) - 1,
      0,
    );
  }
}

function installBackendRequestLogger(): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }

  const loggedWindow = window as LoggedWindow;
  if (loggedWindow[LOGGER_INSTALLED_KEY]) {
    return;
  }

  loggedWindow[LOGGER_INSTALLED_KEY] = true;
  console.log(`[LEOGID API] request logging enabled for ${API_URL || '/'}`);

  const originalFetch = window.fetch.bind(window);
  const loggedFetch: typeof fetch = async (input, init) => {
    const requestUrl = toUrl(getRequestUrl(input));
    const apiUrl = getApiUrl();

    if (isLoggerSilenced() || !requestUrl || !isBackendRequest(requestUrl, apiUrl)) {
      return originalFetch(input, init);
    }

    const method = getRequestMethod(input, init);
    const path = formatBackendPath(requestUrl, apiUrl);
    const startedAt = performance.now();

    console.log(`[LEOGID API] -> ${method} ${path}`);

    try {
      const response = await originalFetch(input, init);
      const durationMs = Math.round(performance.now() - startedAt);

      console.log(`[LEOGID API] <- ${method} ${path} ${response.status} ${durationMs}ms`);

      return response;
    } catch (error) {
      const durationMs = Math.round(performance.now() - startedAt);

      console.warn(`[LEOGID API] <- ${method} ${path} network error ${durationMs}ms`, error);

      throw error;
    }
  };

  window.fetch = loggedFetch;
}

installBackendRequestLogger();
