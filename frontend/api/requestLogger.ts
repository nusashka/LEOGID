import { API_URL } from '@/constants/Config';

function maskSensitiveQuery(url: string): string {
  return url.replace(/([?&](?:password|token|code)=)[^&]+/gi, '$1***');
}

export function logApiRequest(method: string, endpoint: string) {
  const path = endpoint.startsWith(API_URL) ? endpoint.slice(API_URL.length) : endpoint;
  console.log(`[API] ${method.toUpperCase()} ${maskSensitiveQuery(path)}`);
}

export function logApiResponse(method: string, endpoint: string, status: number) {
  const path = endpoint.startsWith(API_URL) ? endpoint.slice(API_URL.length) : endpoint;
  console.log(`[API] ${method.toUpperCase()} ${maskSensitiveQuery(path)} -> ${status}`);
}

export function logApiError(method: string, endpoint: string, error: unknown) {
  const path = endpoint.startsWith(API_URL) ? endpoint.slice(API_URL.length) : endpoint;
  const message = error instanceof Error ? error.message : String(error);
  console.log(`[API] ${method.toUpperCase()} ${maskSensitiveQuery(path)} -> NETWORK_ERROR: ${message}`);
}
