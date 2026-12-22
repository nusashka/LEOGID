const FILE_CACHE_PREFIX = 'leogid-walk-media-v1-';

function address(name: string) {
  return new URL(`/__leogid_saved__/${name}`, location.origin).href;
}

const storageUnavailable = 'Офлайн-пакеты недоступны в этом режиме браузера.';

export async function prepareOfflineShell() {
  if (!('serviceWorker' in navigator) || !('caches' in window) || !isSecureContext) {
    throw new Error(storageUnavailable);
  }
  if (__DEV__) throw new Error('Офлайн после закрытия браузера доступен в собранной версии.');
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      (async () => {
        const base = (process.env.EXPO_BASE_URL || '').replace(/\/$/, '');
        await navigator.serviceWorker.register(`${base}/offline-worker.js`, { updateViaCache: 'none' });
        await navigator.serviceWorker.ready;
      })(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Не удалось сохранить приложение для офлайна.')), 20000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

export async function putOfflineFile(id: string, name: string, response: Response, size: number, mime: string) {
  const blob = await response.blob();
  if (blob.size !== size) throw new Error('Файл изменился во время загрузки.');
  const cache = await caches.open(FILE_CACHE_PREFIX + id);
  await cache.put(address(name), new Response(blob, { headers: { 'Content-Type': mime } }));
}

export async function getOfflineFile(id: string, name: string): Promise<string | null> {
  if (!('caches' in window) || !await caches.has(FILE_CACHE_PREFIX + id)) return null;
  const cache = await caches.open(FILE_CACHE_PREFIX + id);
  const file = await cache.match(address(name));
  return file ? URL.createObjectURL(await file.blob()) : null;
}

export function releaseOfflineFile(uri: string) {
  URL.revokeObjectURL(uri);
}

export async function deleteOfflineFiles(id: string) {
  if ('caches' in window) await caches.delete(FILE_CACHE_PREFIX + id);
}

export function offlineAppLaunch() {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}
