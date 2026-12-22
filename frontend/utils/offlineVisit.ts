import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';
import { deleteOfflineFiles, prepareOfflineShell, putOfflineFile } from '@/utils/offlineFiles';
import type { PackageAsset, SavedVisit, VisitManifest } from '@/utils/offlineVisitTypes';

const INDEX_KEY = 'leogid_offline_walks_v1';
export const MAX_SAVED_VISITS = 3;
const FILE_TIMEOUT_MS = 45000;
const STORAGE_ERROR = 'Не удалось сохранить пакет на устройстве.';
let changing = false;

export async function readVisits(): Promise<SavedVisit[]> {
  const raw = await AsyncStorage.getItem(INDEX_KEY);
  if (!raw) return [];
  try {
    const stored = JSON.parse(raw);
    if (Array.isArray(stored)) {
      return stored.filter(item =>
        item && /^\d+-\d+-[a-z0-9]+$/.test(item.id) && Array.isArray(item.stops)
      );
    }
  } catch {
    // An unreadable index is not presented as a completed download.
  }
  return [];
}

export async function prepareVisit(zooId: number, animalIds: number[], signal: AbortSignal) {
  return apiRequest<VisitManifest>(`/offline/zoos/${zooId}/package`, {
    method: 'POST',
    body: JSON.stringify({ animal_ids: animalIds }),
    signal,
  });
}

async function saveAsset(id: string, animalId: number, asset: PackageAsset, signal: AbortSignal) {
  const extension = asset.path.split('.').at(-1)?.toLowerCase();
  if (!/^[a-z0-9]{2,5}$/.test(extension ?? '') || !asset.path.startsWith('/uploads/')) {
    throw new Error(STORAGE_ERROR);
  }
  const name = `${animalId}-${asset.mime.split('/')[0]}.${extension}`;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, FILE_TIMEOUT_MS);
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  try {
    const response = await fetch(`${API_URL}${asset.path}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== asset.mime) {
      throw new Error('Медиафайл изменился. Обновите состав пакета.');
    }
    await putOfflineFile(id, name, response, asset.size, asset.mime);
    return name;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

export async function saveVisit(
  manifest: VisitManifest,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<SavedVisit> {
  if (changing) throw new Error('Дождитесь сохранения другого пакета.');
  changing = true;
  const id = `${manifest.zoo_id}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  try {
    const previous = await readVisits();
    const prior = previous.find(item => item.zooId === manifest.zoo_id);
    if (!prior && previous.length >= MAX_SAVED_VISITS) {
      throw new Error('На устройстве уже 3 пакета. Удалите один в «Офлайн-прогулках».');
    }
    await prepareOfflineShell();
    const total = manifest.stops.reduce((sum, item) => sum + Number(!!item.image) + Number(!!item.audio), 0);
    let done = 0;
    onProgress(done, total);
    const stops: SavedVisit['stops'] = [];
    for (const stop of manifest.stops) {
      if (signal.aborted) throw new Error('Загрузка отменена.');
      const image = stop.image ? await saveAsset(id, stop.animal_id, stop.image, signal) : null;
      if (image) onProgress(++done, total);
      const audio = stop.audio ? await saveAsset(id, stop.animal_id, stop.audio, signal) : null;
      if (audio) onProgress(++done, total);
      stops.push({ animalId: stop.animal_id, name: stop.name, text: stop.text, image, audio });
    }
    if (signal.aborted) throw new Error('Загрузка отменена.');
    const saved = {
      id, stops, zooId: manifest.zoo_id, zooName: manifest.zoo_name, ageCategoryId: manifest.age_category_id,
      savedAt: new Date().toISOString(), bytes: manifest.media_bytes,
    };
    // Publish the new reference only after all assets are available on the device.
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify([saved, ...previous.filter(item => item.id !== prior?.id)]));
    if (prior) await deleteOfflineFiles(prior.id).catch(() => undefined);
    return saved;
  } catch (error) {
    await deleteOfflineFiles(id).catch(() => undefined);
    throw error;
  } finally {
    changing = false;
  }
}

export async function removeVisit(id: string) {
  if (changing) throw new Error('Дождитесь завершения загрузки.');
  changing = true;
  try {
    const visits = await readVisits();
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(visits.filter(item => item.id !== id)));
    await deleteOfflineFiles(id).catch(() => undefined);
  } finally {
    changing = false;
  }
}
