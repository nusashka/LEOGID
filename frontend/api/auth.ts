import * as SecureStore from 'expo-secure-store';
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
  refresh_token: string;
  session_id: number;
  token_type: string;
}

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const SESSION_ID_KEY = 'session_id';

const isWeb = typeof window !== 'undefined' && window.location;

const VALIDATION_ERROR_TRANSLATIONS: Record<string, string> = {
  'field_required': 'Поле обязательно для заполнения',
  'value_is_not_a_valid_email_address': 'Некорректный email адрес',
  'ensure_this_value_has_at_least': 'Значение должно быть не менее',
  'ensure_this_value_has_at_most': 'Значение должно быть не более',
  'ensure_that_there_are_at_most': 'Должно быть не более',
  'ensure_that_there_are_at_least': 'Должно быть не менее',
  'string_type': 'Должно быть строкой',
  'int_type': 'Должно быть числом',
  'float_type': 'Должно быть числом',
  'bool_type': 'Должно быть булевым значением',
  'list_type': 'Должно быть списком',
  'dict_type': 'Должно быть объектом',
  'greater_than': 'Должно быть больше',
  'greater_than_or_equal': 'Должно быть больше или равно',
  'less_than': 'Должно быть меньше',
  'less_than_or_equal': 'Должно быть меньше или равно',
  'too_short': 'Слишком короткое значение',
  'too_long': 'Слишком длинное значение',
  'string_pattern_mismatch': 'Не соответствует требуемому формату',
  'decimal_parsing': 'Некорректное десятичное число',
  'date_parsing': 'Некорректная дата',
  'date_from_datetime_parsing': 'Некорректная дата',
  'datetime_parsing': 'Некорректная дата и время',
  'time_parsing': 'Некорректное время',
  'timedelta_parsing': 'Некорректная продолжительность',
  'enum': 'Недопустимое значение',
  'uuid_parsing': 'Некорректный UUID',
  'url_parsing': 'Некорректный URL',
  'multi_host_url_parsing': 'Некорректный URL',
  'model_type': 'Некорректный объект',
  'model_attributes_type': 'Некорректные атрибуты модели',
  'extra_forbidden': 'Указано недопустимое поле',
  'missing': 'Обязательное поле отсутствует',
  'frozen': 'Поле доступно только для чтения',
  'value_error': 'Некорректное значение',
  'assertion_error': 'Ошибка проверки',
  'literal_error': 'Недопустимое значение',
  'finite_number': 'Должно быть конечным числом',
  'is_subclass_of': 'Должно быть подклассом',
  'is_instance_of': 'Должно быть экземпляром',
  'callable_type': 'Должно быть вызываемым объектом',
  'union_tag_invalid': 'Недопустимый тип объединения',
  'arguments_type': 'Некорректные аргументы',
  'url_scheme': 'Недопустимая схема URL',
  'url_host': 'Недопустимый хост URL',
  'url_port': 'Недопустимый порт URL',
  'url_path': 'Недопустимый путь URL',
};

function translateError(msg: string): string {
  const msgLower = msg.toLowerCase();

  for (const [key, translation] of Object.entries(VALIDATION_ERROR_TRANSLATIONS)) {
    if (key.replace(/_/g, ' ') === msgLower || key === msgLower) {
      return translation;
    }
  }

  if (msgLower.includes('value is not a valid email address')) {
    return 'Некорректный email адрес';
  }
  if (msgLower.includes('string should match pattern')) {
    return 'Строка должна соответствовать шаблону';
  }
  if (msgLower.includes('field required')) {
    return 'Поле обязательно для заполнения';
  }
  if (msgLower.includes('extra fields not permitted')) {
    return 'Дополнительные поля не разрешены';
  }
  if (msgLower.includes('none is not an allowed value')) {
    return 'Значение не может быть пустым';
  }
  if (msgLower.includes('unexpected value')) {
    return 'Неожиданное значение';
  }
  if (msgLower.includes('unknown error')) {
    return 'Неизвестная ошибка';
  }

  return msg;
}

function formatError(error: any): string {
  if (!error) return 'Неизвестная ошибка';

  if (typeof error.detail === 'string') {
    return error.detail;
  }

  if (Array.isArray(error.detail)) {
    return error.detail
      .map((err: any) => {
        const path = err.loc?.slice(1).join('.') || err.path?.join('.') || '';
        const msg = translateError(err.msg || '');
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
    refresh_token: result.refresh_token,
    session_id: result.session_id,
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

export interface GuestAuthResponse {
  ok: boolean;
  guest_token: string;
  message: string;
}

export async function guestLogin(): Promise<GuestAuthResponse> {
  const response = await fetch(`${API_URL}/user/guest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(formatError(error));
  }

  return response.json();
}

export async function saveGuestAuthData(token: string): Promise<void> {
  await saveToken(token);
}

export async function saveToken(token: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
  }
}

export async function saveRefreshToken(token: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  }
}

export async function saveSessionId(id: number): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(SESSION_ID_KEY, id.toString());
  } else {
    await SecureStore.setItemAsync(SESSION_ID_KEY, id.toString());
  }
}

export async function saveAuthData(token: string, refreshToken: string, sessionId: number): Promise<void> {
  await saveToken(token);
  await saveRefreshToken(refreshToken);
  await saveSessionId(sessionId);
}

export async function getToken(): Promise<string | null> {
  if (isWeb) {
    return AsyncStorage.getItem(ACCESS_TOKEN_KEY);
  } else {
    return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  }
}

export async function getRefreshToken(): Promise<string | null> {
  if (isWeb) {
    return AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  } else {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  }
}

export async function getSessionId(): Promise<number | null> {
  if (isWeb) {
    const id = await AsyncStorage.getItem(SESSION_ID_KEY);
    return id ? parseInt(id, 10) : null;
  } else {
    const id = await SecureStore.getItemAsync(SESSION_ID_KEY);
    return id ? parseInt(id, 10) : null;
  }
}

export async function removeToken(): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    await AsyncStorage.removeItem(SESSION_ID_KEY);
  } else {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_ID_KEY);
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getToken();
  return token !== null;
}

export interface RefreshSessionResponse {
  access_token: string;
  refresh_token: string;
}

export async function refreshSession(sessionId: number, refreshToken: string): Promise<RefreshSessionResponse> {
  const response = await fetch(`${API_URL}/sessions/${sessionId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${refreshToken}`,
    },
    body: JSON.stringify({
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(formatError(error));
  }

  const result = await response.json();
  return {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
  };
}
