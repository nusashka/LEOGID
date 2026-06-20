function normalizeApiUrl(value: string | undefined): string {
  const trimmed = value?.trim();

  if (!trimmed) {
    return '';
  }

  const withProtocol = /^[a-z][a-z\d+\-.]*:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;

  return withProtocol.replace(/\/+$/, '');
}

const apiUrl = normalizeApiUrl(process.env.EXPO_PUBLIC_API_URL);

if (!apiUrl) {
  console.warn('EXPO_PUBLIC_API_URL is not defined. API requests will fail until it is configured.');
}

export const API_URL = apiUrl;
