import { API_URL } from '@/constants/Config';

export function isDirectMediaUri(value: string | null | undefined): boolean {
  const rawValue = value?.trim();
  return Boolean(rawValue && /^[a-z][a-z0-9+.-]*:/i.test(rawValue));
}

export function getUploadUrl(value: string | null | undefined, folder: string): string | null {
  const rawValue = value?.trim();
  if (!rawValue) return null;
  if (isDirectMediaUri(rawValue)) return rawValue;

  const normalized = rawValue.replace(/\\/g, '/').replace(/^\/+/, '');
  const uploadsIndex = normalized.indexOf('uploads/');
  const uploadPath = uploadsIndex >= 0
    ? normalized.slice(uploadsIndex)
    : normalized.startsWith(`${folder}/`)
      ? `uploads/${normalized}`
      : `uploads/${folder}/${normalized}`;

  const encodedPath = uploadPath
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');

  return `${API_URL}/${encodedPath}`;
}
