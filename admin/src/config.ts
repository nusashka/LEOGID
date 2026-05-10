const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

export const API_URL = trimTrailingSlash(import.meta.env.VITE_API_URL || '/api');
export const OPENAPI_URL = `${API_URL}/openapi.json`;

export const STORAGE_KEYS = {
  accessToken: 'leogid_admin_access_token',
  refreshToken: 'leogid_admin_refresh_token',
  sessionId: 'leogid_admin_session_id',
  user: 'leogid_admin_user',
};
