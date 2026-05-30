import type { AuthProvider } from 'react-admin';
import { apiRequest } from './http';
import {
  AdminUser,
  clearSession,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  setTokens,
} from './session';

interface LoginResponse {
  access_token: string;
  refresh_token: string;
  session_id?: number;
}

async function loadCurrentUser(): Promise<AdminUser> {
  const user = await apiRequest<AdminUser>('/user/me/');
  setStoredUser(user);
  return user;
}

export const authProvider: AuthProvider = {
  async login(params) {
    const email = params.email || params.username;
    const password = params.password;

    const response = await apiRequest<LoginResponse>('/user/login/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });

    setTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      sessionId: response.session_id,
    });

    const user = await loadCurrentUser();
    if (user.role !== 'admin') {
      clearSession();
      throw new Error('Недостаточно прав для входа в админ-панель');
    }
  },

  async logout() {
    if (getAccessToken()) {
      try {
        await apiRequest('/user/logout/', { method: 'POST', retryOnUnauthorized: false });
      } catch {
        // Локальный выход важнее сетевой ошибки.
      }
    }

    clearSession();
  },

  async checkAuth() {
    if (!getAccessToken()) {
      throw new Error('Требуется вход');
    }

    const user = await loadCurrentUser();
    if (user.role !== 'admin') {
      clearSession();
      throw new Error('Недостаточно прав');
    }
  },

  async checkError(error) {
    const status = error?.status;
    if (status === 401 || status === 403) {
      clearSession();
      throw new Error('Сессия завершена');
    }
  },

  async getIdentity() {
    const user = getStoredUser() || (await loadCurrentUser());
    return {
      id: user.id,
      fullName: user.username || user.email,
    };
  },

  async getPermissions() {
    const user = getStoredUser() || (await loadCurrentUser());
    return user.role;
  },
};
