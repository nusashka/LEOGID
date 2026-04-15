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
