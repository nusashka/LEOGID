import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '@/constants/Config';
import { logApiRequest, logApiResponse } from '@/api/requestLogger';
import { clearSelectedZooStorage } from '@/utils/zooSelection';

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

export interface GuestLoginRequest {
  age_category_id: number;
}

export interface ResetPasswordRequest {
  email: string;
  password: string;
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
const RESET_TOKEN_KEY = 'reset_user_token';
const GUEST_AGE_CATEGORY_ID_KEY = 'guest_age_category_id';

const unauthorizedListeners = new Set<() => void>();
let unauthorizedLogoutPromise: Promise<void> | null = null;

const isWeb = typeof window !== 'undefined' && window.location;

const VALIDATION_ERROR_TRANSLATIONS: Record<string, string> = {
  'field_required': 'Поле обязательно для заполнения',
  'value_is_not_a_valid_email_address': 'Некорректный адрес',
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

const FIELD_NAME_TRANSLATIONS: Record<string, string> = {
  'password': 'Пароль',
  'username': 'Никнейм',
  'email': 'Электронная почта',
  'age_category_id': 'Возрастная категория',
};

function translateError(msg: string): string {
  const msgLower = msg.toLowerCase();

  // Regex matches for Pydantic v2 parameterized messages
  const atLeastMatch = msgLower.match(/string should have at least (\d+) characters/);
  if (atLeastMatch) {
    const count = atLeastMatch[1];
    return `должен содержать от ${count} символов`;
  }

  const atMostMatch = msgLower.match(/string should have at most (\d+) characters/);
  if (atMostMatch) {
    const count = atMostMatch[1];
    return `должен содержать не более ${count} символов`;
  }

  const minLengthMatch = msgLower.match(/ensure this value has at least (\d+)/);
  if (minLengthMatch) {
    const count = minLengthMatch[1];
    return `должен содержать от ${count} символов`;
  }

  for (const [key, translation] of Object.entries(VALIDATION_ERROR_TRANSLATIONS)) {
    if (key.replace(/_/g, ' ') === msgLower || key === msgLower) {
      return translation;
    }
  }

  if (msgLower.includes('value is not a valid email address') || msgLower.includes('input should be a valid email')) {
    return 'Некорректный адрес';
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
  if (msgLower.includes('user not found')) {
    return 'Пользователь не найден';
  }
  if (msgLower.includes('account already exists') || msgLower.includes('пользователь уже существует')) {
    return 'Почта занята';
  }
  if (msgLower.includes('invalid credentials') || msgLower.includes('incorrect email or password')) {
    return 'Неверная почта или пароль';
  }
  if (msgLower.includes('unknown error')) {
    return 'Неизвестная ошибка';
  }

  return msg;
}

async function safeJson(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    return { detail: text };
  }
}

function formatError(error: any): string {
  if (!error) return 'Неизвестная ошибка';

  if (typeof error.detail === 'string') {
    return translateError(error.detail);
  }

  if (Array.isArray(error.detail)) {
    return error.detail
      .map((err: any) => {
        const path = err.loc?.slice(1).join('.') || err.path?.join('.') || '';
        const field = path.toLowerCase();
        const translatedPath = FIELD_NAME_TRANSLATIONS[field] || path;
        const msg = translateError(err.msg || '');
        const sep = msg.startsWith('должен') ? ' ' : ': ';
        return path ? `${translatedPath}${sep}${msg}` : msg;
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

function encodeEmailQueryValue(email: string): string {
  return encodeURIComponent(email).replace(/%40/gi, '@');
}

function extractCookieValue(cookieHeader: string | null, cookieName: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  const match = cookieHeader.match(new RegExp(`${cookieName}=([^;]+)`));
  return match?.[1] ?? null;
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

  if (typeof atob !== 'function') {
    return '';
  }

  return atob(padded);
}

function getAgeCategoryIdFromToken(token: string | null): number | null {
  if (!token) {
    return null;
  }

  try {
    const payload = token.split('.')[1];
    if (!payload) {
      return null;
    }

    const decoded = JSON.parse(decodeBase64Url(payload));
    const ageCategoryId = decoded?.age_category_id;
    return typeof ageCategoryId === 'number' ? ageCategoryId : null;
  } catch {
    return null;
  }
}

function getTokenPayload(token: string | null): Record<string, any> | null {
  if (!token) {
    return null;
  }

  try {
    const payload = token.split('.')[1];
    if (!payload) {
      return null;
    }

    return JSON.parse(decodeBase64Url(payload));
  } catch {
    return null;
  }
}

function isTokenExpired(token: string | null): boolean {
  const payload = getTokenPayload(token);
  const exp = payload?.exp;

  if (typeof exp !== 'number') {
    return false;
  }

  return exp <= Math.floor(Date.now() / 1000);
}

export async function login(data: LoginRequest): Promise<AuthResponse> {
  const endpoint = '/user/login/';
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }

  const result = await safeJson(response);
  return {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    session_id: result.session_id,
    token_type: 'bearer',
  };
}

export async function sendVerificationCode(): Promise<void> {
  const token = await getToken();
  const endpoint = '/verification/send-code';
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
    },
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    if (response.status === 401) {
      await logoutOnUnauthorized();
      throw new Error('Session expired. Please login again.');
    }

    const error = await safeJson(response);
    throw new Error(formatError(error));
  }
}

export async function verifyEmail(code: string): Promise<void> {
  const token = await getToken();
  const endpoint = `/verification/verify?code=${encodeURIComponent(code)}`;
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
    },
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    if (response.status === 401) {
      await logoutOnUnauthorized();
      throw new Error('Session expired. Please login again.');
    }

    const error = await safeJson(response);
    throw new Error(formatError(error));
  }
}

export async function sendResetCode(email: string): Promise<void> {
  const endpoint = `/verification/send-reset-code?email=${encodeEmailQueryValue(email)}`;
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }
}

export async function verifyResetCode(email: string, code: string): Promise<void> {
  const endpoint = `/verification/verify-reset-code?email=${encodeEmailQueryValue(email)}&code=${encodeURIComponent(code)}`;
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }

  const setCookieHeader = response.headers.get('set-cookie') || response.headers.get('Set-Cookie');
  const resetToken = extractCookieValue(setCookieHeader, RESET_TOKEN_KEY);

  if (resetToken) {
    await saveResetToken(resetToken);
  }
}

export async function resetPassword(data: ResetPasswordRequest): Promise<void> {
  const resetToken = await getResetToken();
  const endpoint = `/user/reset_password?password=${encodeURIComponent(data.password)}`;
  logApiRequest('PUT', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(resetToken && { 'Authorization': `Bearer ${resetToken}` }),
    },
    credentials: 'include',
  });
  logApiResponse('PUT', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }

  await removeResetToken();
}

export async function register(data: RegisterRequest): Promise<void> {
  const endpoint = '/user/register/';
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }
}

export interface GuestAuthResponse {
  ok: boolean;
  guest_token: string;
  message: string;
}

export async function guestLogin(data: GuestLoginRequest): Promise<GuestAuthResponse> {
  const endpoint = `/user/guest?age_category_id=${encodeURIComponent(data.age_category_id)}`;
  logApiRequest('POST', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  logApiResponse('POST', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }

  return safeJson(response);
}

export async function saveGuestAuthData(token: string, ageCategoryId?: number): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    await AsyncStorage.removeItem(SESSION_ID_KEY);
    await AsyncStorage.removeItem(RESET_TOKEN_KEY);
  } else {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_ID_KEY);
    await SecureStore.deleteItemAsync(RESET_TOKEN_KEY);
  }

  await saveToken(token);
  if (ageCategoryId != null) {
    await saveGuestAgeCategoryId(ageCategoryId);
  }
}

export async function saveGuestAgeCategoryId(ageCategoryId: number): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(GUEST_AGE_CATEGORY_ID_KEY, ageCategoryId.toString());
  } else {
    await SecureStore.setItemAsync(GUEST_AGE_CATEGORY_ID_KEY, ageCategoryId.toString());
  }
}

export async function getGuestAgeCategoryId(): Promise<number | null> {
  const id = isWeb
    ? await AsyncStorage.getItem(GUEST_AGE_CATEGORY_ID_KEY)
    : await SecureStore.getItemAsync(GUEST_AGE_CATEGORY_ID_KEY);

  if (id) {
    return parseInt(id, 10);
  }

  return getAgeCategoryIdFromToken(await getToken());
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

export async function saveResetToken(token: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(RESET_TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(RESET_TOKEN_KEY, token);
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

export async function isGuestSession(): Promise<boolean> {
  const payload = getTokenPayload(await getToken());
  return payload?.is_guest === true;
}

export async function clearExpiredGuestSession(): Promise<boolean> {
  const token = await getToken();
  const payload = getTokenPayload(token);

  if (payload?.is_guest !== true || !isTokenExpired(token)) {
    return false;
  }

  await removeToken();
  return true;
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

export async function getResetToken(): Promise<string | null> {
  if (isWeb) {
    return AsyncStorage.getItem(RESET_TOKEN_KEY);
  } else {
    return await SecureStore.getItemAsync(RESET_TOKEN_KEY);
  }
}

export async function removeToken(): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    await AsyncStorage.removeItem(SESSION_ID_KEY);
    await AsyncStorage.removeItem(RESET_TOKEN_KEY);
    await AsyncStorage.removeItem(GUEST_AGE_CATEGORY_ID_KEY);
  } else {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_ID_KEY);
    await SecureStore.deleteItemAsync(RESET_TOKEN_KEY);
    await SecureStore.deleteItemAsync(GUEST_AGE_CATEGORY_ID_KEY);
  }

  await clearSelectedZooStorage();
}

export function subscribeToUnauthorized(handler: () => void): () => void {
  unauthorizedListeners.add(handler);

  return () => {
    unauthorizedListeners.delete(handler);
  };
}

export async function logoutOnUnauthorized(): Promise<void> {
  if (unauthorizedLogoutPromise) {
    return unauthorizedLogoutPromise;
  }

  unauthorizedLogoutPromise = (async () => {
    await removeToken();
    unauthorizedListeners.forEach((listener) => {
      listener();
    });
  })();

  try {
    await unauthorizedLogoutPromise;
  } finally {
    unauthorizedLogoutPromise = null;
  }
}

export async function removeResetToken(): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(RESET_TOKEN_KEY);
  } else {
    await SecureStore.deleteItemAsync(RESET_TOKEN_KEY);
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getToken();
  if (isTokenExpired(token) && (await isGuestSession())) {
    await removeToken();
    return false;
  }

  return token !== null;
}

export interface RefreshSessionResponse {
  access_token: string;
  refresh_token: string;
}

export async function refreshSession(sessionId: number, refreshToken: string): Promise<RefreshSessionResponse> {
  const endpoint = `/sessions/${sessionId}`;
  logApiRequest('PUT', endpoint);
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${refreshToken}`,
    },
    body: JSON.stringify({
      refresh_token: refreshToken,
    }),
  });
  logApiResponse('PUT', endpoint, response.status);

  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(formatError(error));
  }

  const result = await safeJson(response);
  return {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
  };
}
