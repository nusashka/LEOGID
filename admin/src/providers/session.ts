import { STORAGE_KEYS } from '../config';

export interface AdminUser {
  id: number;
  email: string;
  username: string;
  role: string;
  age_category_id?: number | null;
  email_verified?: boolean | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId?: number | null;
}

export function getAccessToken(): string | null {
  return window.localStorage.getItem(STORAGE_KEYS.accessToken);
}

export function getRefreshToken(): string | null {
  return window.localStorage.getItem(STORAGE_KEYS.refreshToken);
}

export function setTokens(tokens: AuthTokens): void {
  window.localStorage.setItem(STORAGE_KEYS.accessToken, tokens.accessToken);
  window.localStorage.setItem(STORAGE_KEYS.refreshToken, tokens.refreshToken);

  if (tokens.sessionId != null) {
    window.localStorage.setItem(STORAGE_KEYS.sessionId, String(tokens.sessionId));
  }
}

export function getStoredUser(): AdminUser | null {
  const raw = window.localStorage.getItem(STORAGE_KEYS.user);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AdminUser): void {
  window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
}

export function clearSession(): void {
  Object.values(STORAGE_KEYS).forEach((key) => window.localStorage.removeItem(key));
}
