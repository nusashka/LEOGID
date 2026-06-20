import { getToken, getRefreshToken, getSessionId, saveAuthData, logoutOnUnauthorized } from '@/api/auth';
import { API_URL } from '@/constants/Config';
import { logApiError, logApiRequest, logApiResponse } from '@/api/requestLogger';

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: string) => void;
  reject: (reason?: any) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });

  failedQueue = [];
};

export class ApiRequestError extends Error {
  status: number;
  endpoint: string;
  method: string;

  constructor(message: string, status: number, endpoint: string, method: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.endpoint = endpoint;
    this.method = method;
  }
}

const formatApiError = (error: any, fallback: string): string => {
  const detail = error?.detail;

  if (typeof detail === 'string') {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }

        if (item?.msg) {
          const location = Array.isArray(item.loc) ? item.loc.join('.') : item.loc;
          return location ? `${location}: ${item.msg}` : item.msg;
        }

        return JSON.stringify(item);
      })
      .join('\n');
  }

  return error?.message || fallback;
};

const getStatusFallbackMessage = (status: number, fallback: string): string => {
  if (status === 504) {
    return 'Сервер не успел ответить. Попробуйте еще раз чуть позже.';
  }

  if (status === 502 || status === 503) {
    return 'Сервер временно недоступен. Попробуйте еще раз чуть позже.';
  }

  return fallback;
};

const readResponsePayload = async (response: Response): Promise<any | null> => {
  const text = await response.text();

  if (!text) {
    return null;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('json')) {
    return text.trim().startsWith('<') ? null : { message: text.trim().slice(0, 300) };
  }

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const createApiRequestError = async (
  response: Response,
  endpoint: string,
  method: string,
  fallback: string
) => {
  const statusFallback = getStatusFallbackMessage(response.status, fallback);
  const payload = await readResponsePayload(response);
  const message = formatApiError(payload, statusFallback);

  return new ApiRequestError(message, response.status, endpoint, method);
};

const readSuccessResponse = async <T>(response: Response): Promise<T> => {
  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();

  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
};

async function refreshAccessToken(): Promise<string> {
  const refreshToken = await getRefreshToken();
  const sessionId = await getSessionId();

  if (!refreshToken || sessionId === null) {
    throw new Error('No refresh token or session ID available');
  }

  const endpoint = `/sessions/${sessionId}`;
  logApiRequest('PUT', endpoint);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${refreshToken}`,
      },
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
    });
  } catch (error) {
    logApiError('PUT', endpoint, error);
    throw error;
  }
  logApiResponse('PUT', endpoint, response.status);

  if (!response.ok) {
    if (response.status === 401) {
      await logoutOnUnauthorized();
      throw new Error('Session expired. Please login again.');
    }
    throw await createApiRequestError(response, endpoint, 'PUT', 'Failed to refresh token');
  }

  const result = await response.json();
  await saveAuthData(result.access_token, result.refresh_token, sessionId);
  return result.access_token;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, ...fetchOptions } = options;

  let token = !skipAuth ? await getToken() : null;

  const makeRequest = async (authToken: string | null): Promise<T> => {
    const method = fetchOptions.method || 'GET';
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
      ...fetchOptions.headers,
    };

    logApiRequest(method, endpoint);
    let response: Response;
    try {
      response = await fetch(`${API_URL}${endpoint}`, {
        ...fetchOptions,
        headers,
      });
    } catch (error) {
      logApiError(method, endpoint, error);
      throw error;
    }
    logApiResponse(method, endpoint, response.status);

    if (response.status === 401 && !skipAuth) {
      if (isRefreshing) {
        throw new Error('Token refresh in progress');
      }

      isRefreshing = true;

      try {
        const newToken = await refreshAccessToken();
        processQueue(null, newToken);

        const retryHeaders: HeadersInit = {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${newToken}`,
          ...fetchOptions.headers,
        };

        logApiRequest(method, `${endpoint} (retry)`);
        let retryResponse: Response;
        try {
          retryResponse = await fetch(`${API_URL}${endpoint}`, {
            ...fetchOptions,
            headers: retryHeaders,
          });
        } catch (error) {
          logApiError(method, `${endpoint} (retry)`, error);
          throw error;
        }
        logApiResponse(method, `${endpoint} (retry)`, retryResponse.status);

        if (!retryResponse.ok) {
          throw await createApiRequestError(
            retryResponse,
            endpoint,
            method,
            'Request failed after token refresh'
          );
        }

        return readSuccessResponse<T>(retryResponse);
      } catch (refreshError) {
        processQueue(refreshError as Error, null);
        await logoutOnUnauthorized();
        throw refreshError;
      } finally {
        isRefreshing = false;
      }
    }

    if (!response.ok) {
      throw await createApiRequestError(response, endpoint, method, 'Request failed');
    }

    return readSuccessResponse<T>(response);
  };

  return makeRequest(token);
}

export default apiRequest;
