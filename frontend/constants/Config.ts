const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

if (!apiUrl) {
  console.warn('EXPO_PUBLIC_API_URL is not defined. API requests will fail until it is configured.');
}

export const API_URL = apiUrl ?? '';
