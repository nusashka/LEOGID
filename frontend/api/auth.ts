import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '@/constants/Config';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  username: string;
  age_category_id: number;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
}

const TOKEN_KEY = 'access_token';

function formatError(error: any): string {
  if (!error) return 'Неизвестная ошибка';
  
  if (typeof error.detail === 'string') {
    return error.detail;
  }
  
  if (Array.isArray(error.detail)) {
    return error.detail
      .map((err: any) => {
        const path = err.path?.join('.') || '';
        const msg = err.msg || '';
        return path ? `${path}: ${msg}` : msg;
      })
      .join('; ');
  }
  
  if (typeof error.detail === 'object' && error.detail !== null) {
    const messages: string[] = [];
    for (const key in error.detail) {
      const value = error.detail[key];
      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      }
    }
    if (messages.length > 0) {
      return messages.join('; ');
    }
  }
  
  return error.message || 'Неизвестная ошибка';
}

export async function login(data: LoginRequest): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/user/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(formatError(error));
  }

  const result = await response.json();
  return {
    access_token: result.access_token,
    token_type: 'bearer',
  };
}

export async function register(data: RegisterRequest): Promise<void> {
  const response = await fetch(`${API_URL}/user/register/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(formatError(error));
  }
}

export async function saveToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function removeToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getToken();
  return token !== null;
}
