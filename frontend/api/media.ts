import { API_URL } from '@/constants/Config';
import { Image, type ImageURISource } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

const cachedImageSources = new Map<string, ImageURISource>();
const prefetchedImageUris = new Set<string>();
const loadedImageUris = new Set<string>();
const imagePrefetches = new Map<string, Promise<boolean>>();
const localImageUris = new Map<string, string>();
const imageFileCacheRequests = new Map<string, Promise<string>>();
const IMAGE_CACHE_DIR = 'leogid/runtime-images/';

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

export function getCachedImageSource(uri: string): ImageURISource {
  const localUri = getCachedLocalImageUri(uri);
  const sourceUri = localUri ?? uri;
  const cachedSource = cachedImageSources.get(uri);

  if (cachedSource && cachedSource.uri === sourceUri) {
    return cachedSource;
  }

  const source = {
    uri: sourceUri,
    cache: 'force-cache' as const,
  };

  cachedImageSources.set(uri, source);
  return source;
}

export function isCachedImageLoaded(uri: string | null | undefined): boolean {
  return Boolean(uri && (
    loadedImageUris.has(uri) ||
    prefetchedImageUris.has(uri) ||
    localImageUris.has(uri)
  ));
}

export function isCachedImageFileReady(uri: string | null | undefined): boolean {
  if (!uri) {
    return false;
  }

  return !isRemoteCacheableUri(uri) || localImageUris.has(uri);
}

export function markCachedImageLoaded(uri: string): void {
  loadedImageUris.add(uri);
  prefetchedImageUris.add(uri);
}

export function getCachedLocalImageUri(uri: string | null | undefined): string | null {
  if (!uri) {
    return null;
  }

  return localImageUris.get(uri) ?? null;
}

function isRemoteCacheableUri(uri: string): boolean {
  return /^https?:\/\//i.test(uri);
}

function getImageCacheRootDir(): string | null {
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  return baseDir ? `${baseDir}${IMAGE_CACHE_DIR}` : null;
}

function hashString(value: string): string {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(31, hash) + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash).toString(36);
}

function getImageExtension(uri: string): string {
  const cleanUri = uri.split('?')[0]?.split('#')[0] ?? uri;
  const match = cleanUri.match(/\.([a-zA-Z0-9]{1,8})$/);
  return match?.[1]?.toLowerCase() ?? 'img';
}

async function ensureImageCacheDir(directory: string): Promise<void> {
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true }).catch(() => undefined);
}

function getLocalCacheUri(uri: string): string | null {
  const rootDir = getImageCacheRootDir();

  if (!rootDir) {
    return null;
  }

  return `${rootDir}${hashString(uri)}.${getImageExtension(uri)}`;
}

export async function cacheImageUri(uri: string): Promise<string> {
  if (!isRemoteCacheableUri(uri)) {
    markCachedImageLoaded(uri);
    return uri;
  }

  const cachedLocalUri = localImageUris.get(uri);

  if (cachedLocalUri) {
    return cachedLocalUri;
  }

  const pendingRequest = imageFileCacheRequests.get(uri);

  if (pendingRequest) {
    return pendingRequest;
  }

  const localUri = getLocalCacheUri(uri);

  if (!localUri) {
    return uri;
  }

  const request = (async () => {
    await ensureImageCacheDir(localUri.slice(0, localUri.lastIndexOf('/') + 1));

    const existingInfo = await FileSystem.getInfoAsync(localUri).catch(() => null);

    if (existingInfo?.exists && !existingInfo.isDirectory) {
      localImageUris.set(uri, localUri);
      markCachedImageLoaded(uri);
      return localUri;
    }

    const result = await FileSystem.downloadAsync(uri, localUri);

    if (result.status >= 400) {
      await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => undefined);
      throw new Error(`Image download failed with status ${result.status}`);
    }

    localImageUris.set(uri, result.uri);
    markCachedImageLoaded(uri);
    return result.uri;
  })()
    .finally(() => {
      imageFileCacheRequests.delete(uri);
    });

  imageFileCacheRequests.set(uri, request);
  return request;
}

export function prefetchCachedImage(uri: string): Promise<boolean> {
  if (localImageUris.has(uri)) {
    return Promise.resolve(true);
  }

  if (!isRemoteCacheableUri(uri) && isCachedImageLoaded(uri)) {
    return Promise.resolve(true);
  }

  const pendingPrefetch = imagePrefetches.get(uri);

  if (pendingPrefetch) {
    return pendingPrefetch;
  }

  const prefetch = cacheImageUri(uri)
    .then(() => true)
    .catch(() => Image.prefetch(uri))
    .then((loaded) => {
      if (loaded) {
        markCachedImageLoaded(uri);
      }

      return loaded;
    })
    .finally(() => {
      imagePrefetches.delete(uri);
    });

  imagePrefetches.set(uri, prefetch);
  return prefetch;
}
