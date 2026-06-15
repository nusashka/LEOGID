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
    const error = await response.json();
    throw new Error(formatApiError(error, 'Failed to refresh token'));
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
          const error = await retryResponse.json();
          throw new Error(formatApiError(error, 'Request failed after token refresh'));
        }

        return retryResponse.json();
      } catch (refreshError) {
        processQueue(refreshError as Error, null);
        await logoutOnUnauthorized();
        throw refreshError;
      } finally {
        isRefreshing = false;
      }
    }

    if (!response.ok) {
      const error = await response.json();
      throw new Error(formatApiError(error, 'Request failed'));
    }

    return response.json();
  };

  return makeRequest(token);
}

export default apiRequest;
