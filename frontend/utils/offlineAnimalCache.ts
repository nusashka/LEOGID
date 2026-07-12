import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

import { apiRequest } from '@/api/apiClient';
import { AudioGuide, fetchAnimalAudioGuides, getAudioGuideStreamUrl } from '@/api/audio';
import { getToken } from '@/api/auth';
import {
  AnimalCharacteristicValue,
  fetchAnimalCharacteristics,
} from '@/api/characteristics';
import { AnimalDescription, fetchAnimalDescription } from '@/api/description';
import { getUploadUrl, isDirectMediaUri } from '@/api/media';
import { fetchObjectPhotos, getObjectPhotoUrl, ObjectPhoto } from '@/api/photos';
import { fetchAnimalQuizzes } from '@/api/quiz';
import { fetchCurrentAgeCategoryId } from '@/api/user';
import { Animal, Zoo } from '@/types/animal';
import type { Quiz } from '@/types/quiz';

const CACHE_VERSION = 1;
const CACHE_INDEX_KEY = 'leogid_offline_animal_cache_index_v1';
const CACHE_PACKAGE_KEY_PREFIX = 'leogid_offline_animal_cache_package_v1_';
const ZOO_CACHE_INDEX_KEY = 'leogid_offline_zoo_cache_index_v1';
const ZOO_CACHE_PACKAGE_KEY_PREFIX = 'leogid_offline_zoo_cache_package_v1_';
const CACHE_ROOT_DIR_NAME = 'leogid/offline-animals/';

type CachedMediaType =
  | 'animal_icon'
  | 'zoo_icon'
  | 'zoo_photo'
  | 'photo'
  | 'audio'
  | 'characteristic_icon'
  | 'quiz_icon';

interface CachedMediaFile {
  type: CachedMediaType;
  key: string;
  remoteUri: string;
  localUri: string;
  sizeBytes: number;
}

export interface CachedAnimalPackage {
  version: typeof CACHE_VERSION;
  animal: Animal;
  description: AnimalDescription | null;
  audioGuides: AudioGuide[];
  photos: ObjectPhoto[];
  characteristics: AnimalCharacteristicValue[];
  quizzes: Quiz[];
  mediaFiles: CachedMediaFile[];
  sizeBytes: number;
  cachedAt: string;
}

export interface CachedZooPackage {
  version: typeof CACHE_VERSION;
  zoo: Zoo;
  animals: Animal[];
  animalIds: number[];
  photos: ObjectPhoto[];
  mediaFiles: CachedMediaFile[];
  sizeBytes: number;
  cachedAt: string;
}

export interface OfflineAnimalCacheSummary {
  animalId: number;
  name: string;
  sizeBytes: number;
  cachedAt: string;
}

export interface OfflineZooCacheSummary {
  zooId: number;
  name: string;
  animalCount: number;
  sizeBytes: number;
  cachedAt: string;
}

export interface OfflineAnimalCacheStats {
  animalCount: number;
  zooCount: number;
  sizeBytes: number;
  packages: OfflineAnimalCacheSummary[];
  zooPackages: OfflineZooCacheSummary[];
}

interface OfflineAnimalCacheIndex {
  version: typeof CACHE_VERSION;
  animals: Record<string, OfflineAnimalCacheSummary>;
}

interface OfflineZooCacheIndex {
  version: typeof CACHE_VERSION;
  zoos: Record<string, OfflineZooCacheSummary>;
}

interface MediaTarget {
  type: CachedMediaType;
  key: string;
  remoteUri: string;
  fallbackExtension: string;
  headers?: Record<string, string>;
  applyLocalUri: (uri: string) => void;
}

const inFlightCacheJobs = new Map<number, Promise<CachedAnimalPackage | null>>();
const inFlightZooCacheJobs = new Map<number, Promise<CachedZooPackage | null>>();

const getPackageKey = (animalId: number) => `${CACHE_PACKAGE_KEY_PREFIX}${animalId}`;

const getZooPackageKey = (zooId: number) => `${ZOO_CACHE_PACKAGE_KEY_PREFIX}${zooId}`;

const buildCacheRootDir = (baseDir: string | null | undefined) =>
  baseDir ? `${baseDir}${CACHE_ROOT_DIR_NAME}` : null;

const getCacheRootDir = () => {
  const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  return buildCacheRootDir(baseDir);
};

const getCacheRootDirs = () => {
  const dirs = [
    getCacheRootDir(),
    buildCacheRootDir(FileSystem.cacheDirectory),
  ];

  return dirs.filter((dir, index): dir is string => (
    Boolean(dir) && dirs.indexOf(dir) === index
  ));
};

const getAnimalCacheDir = (animalId: number) => {
  const rootDir = getCacheRootDir();
  return rootDir ? `${rootDir}${animalId}/` : null;
};

const getAnimalCacheDirs = (animalId: number) => (
  getCacheRootDirs().map((rootDir) => `${rootDir}${animalId}/`)
);

const getAnimalFilesDir = (animalId: number) => {
  const animalDir = getAnimalCacheDir(animalId);
  return animalDir ? `${animalDir}files/` : null;
};

const getZooCacheDir = (zooId: number) => {
  const rootDir = getCacheRootDir();
  return rootDir ? `${rootDir}zoos/${zooId}/` : null;
};

const getZooCacheDirs = (zooId: number) => (
  getCacheRootDirs().map((rootDir) => `${rootDir}zoos/${zooId}/`)
);

const getZooFilesDir = (zooId: number) => {
  const zooDir = getZooCacheDir(zooId);
  return zooDir ? `${zooDir}files/` : null;
};

const isDownloadableUri = (uri: string) => /^https?:\/\//i.test(uri);

const isLocalFileUri = (uri: string | null | undefined) => /^file:\/\//i.test(uri?.trim() ?? '');

const rebaseLocalFileUri = (uri: string | null | undefined) => {
  if (!isLocalFileUri(uri) || !uri) {
    return uri ?? null;
  }

  if (getCacheRootDirs().some((rootDir) => uri.startsWith(rootDir))) {
    return uri;
  }

  const rootDir = uri.toLowerCase().includes('/caches/')
    ? buildCacheRootDir(FileSystem.cacheDirectory) ?? getCacheRootDir()
    : getCacheRootDir();
  const cacheRootIndex = uri.indexOf(CACHE_ROOT_DIR_NAME);

  if (!rootDir || cacheRootIndex < 0) {
    return uri;
  }

  return `${rootDir}${uri.slice(cacheRootIndex + CACHE_ROOT_DIR_NAME.length)}`;
};

const rebasePhotoLocalUris = (photo: ObjectPhoto) => {
  const uriFields = [
    'filepath',
    'file_path',
    'photo_filepath',
    'image_filepath',
    'url',
    'photo_url',
  ] as const;

  uriFields.forEach((field) => {
    const value = photo[field];

    if (isLocalFileUri(value)) {
      photo[field] = rebaseLocalFileUri(value);
    }
  });
};

const rebaseAnimalLocalUris = (animal: Animal) => {
  if (isLocalFileUri(animal.icon_filepath)) {
    animal.icon_filepath = rebaseLocalFileUri(animal.icon_filepath);
  }

  if (animal.zoo) {
    rebaseZooLocalUris(animal.zoo);
  }
};

const rebaseZooLocalUris = (zoo: Zoo) => {
  if (isLocalFileUri(zoo.icon_filepath)) {
    zoo.icon_filepath = rebaseLocalFileUri(zoo.icon_filepath);
  }

  if (isLocalFileUri(zoo.icon_url)) {
    zoo.icon_url = rebaseLocalFileUri(zoo.icon_url);
  }
};

const normalizeCachedAnimalPackageLocalUris = (cachedPackage: CachedAnimalPackage) => {
  rebaseAnimalLocalUris(cachedPackage.animal);

  cachedPackage.mediaFiles.forEach((mediaFile) => {
    if (isLocalFileUri(mediaFile.localUri)) {
      mediaFile.localUri = rebaseLocalFileUri(mediaFile.localUri) ?? mediaFile.localUri;
    }
  });

  cachedPackage.audioGuides.forEach((guide) => {
    if (isLocalFileUri(guide.audio_filepath)) {
      guide.audio_filepath = rebaseLocalFileUri(guide.audio_filepath);
    }
  });

  cachedPackage.photos.forEach(rebasePhotoLocalUris);
  cachedPackage.characteristics.forEach((item) => {
    if (isLocalFileUri(item.characteristic.icon_url)) {
      item.characteristic.icon_url = rebaseLocalFileUri(item.characteristic.icon_url);
    }

    if (isLocalFileUri(item.characteristic.icon_filepath)) {
      item.characteristic.icon_filepath = rebaseLocalFileUri(item.characteristic.icon_filepath);
    }
  });
  cachedPackage.quizzes.forEach((quiz) => {
    if (isLocalFileUri(quiz.icon_url)) {
      quiz.icon_url = rebaseLocalFileUri(quiz.icon_url);
    }

    if (isLocalFileUri(quiz.icon_filepath)) {
      quiz.icon_filepath = rebaseLocalFileUri(quiz.icon_filepath);
    }
  });

  return cachedPackage;
};

const normalizeCachedZooPackageLocalUris = (cachedPackage: CachedZooPackage) => {
  rebaseZooLocalUris(cachedPackage.zoo);

  cachedPackage.mediaFiles.forEach((mediaFile) => {
    if (isLocalFileUri(mediaFile.localUri)) {
      mediaFile.localUri = rebaseLocalFileUri(mediaFile.localUri) ?? mediaFile.localUri;
    }
  });

  cachedPackage.photos.forEach(rebasePhotoLocalUris);
  cachedPackage.animals.forEach(rebaseAnimalLocalUris);

  return cachedPackage;
};

const safeString = (value: string) =>
  value
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'asset';

const hashString = (value: string) => {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(31, hash) + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash).toString(36);
};

const getExtensionFromUri = (uri: string, fallback: string) => {
  try {
    const parsedUrl = new URL(uri);
    const match = parsedUrl.pathname.match(/\.([a-zA-Z0-9]{1,8})$/);
    return match?.[1]?.toLowerCase() ?? fallback;
  } catch {
    const cleanUri = uri.split('?')[0]?.split('#')[0] ?? uri;
    const match = cleanUri.match(/\.([a-zA-Z0-9]{1,8})$/);
    return match?.[1]?.toLowerCase() ?? fallback;
  }
};

const getUtf8ByteLength = (value: string) => {
  let bytes = 0;

  for (let index = 0; index < value.length; index += 1) {
    const codePoint = value.charCodeAt(index);

    if (codePoint < 0x80) {
      bytes += 1;
    } else if (codePoint < 0x800) {
      bytes += 2;
    } else if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
      bytes += 4;
      index += 1;
    } else {
      bytes += 3;
    }
  }

  return bytes;
};

const createMediaFilename = (target: MediaTarget) => {
  const extension = getExtensionFromUri(target.remoteUri, target.fallbackExtension);
  return `${target.type}-${safeString(target.key)}-${hashString(target.remoteUri)}.${extension}`;
};

const ensureDirectory = async (directoryUri: string) => {
  await FileSystem.makeDirectoryAsync(directoryUri, { intermediates: true }).catch(() => undefined);
};

const calculateDirectorySize = async (uri: string): Promise<number> => {
  try {
    const info = await FileSystem.getInfoAsync(uri);

    if (!info.exists) {
      return 0;
    }

    if (!info.isDirectory) {
      return info.size ?? 0;
    }

    const directoryUri = uri.endsWith('/') ? uri : `${uri}/`;
    const children = await FileSystem.readDirectoryAsync(directoryUri);
    let size = 0;

    for (const child of children) {
      size += await calculateDirectorySize(`${directoryUri}${child}`);
    }

    return size;
  } catch {
    return 0;
  }
};

const getCachedPackageLocalUris = (cachedPackage: CachedAnimalPackage) => {
  const localUris = new Set<string>();

  cachedPackage.mediaFiles.forEach((mediaFile) => {
    if (isLocalFileUri(mediaFile.localUri)) {
      localUris.add(mediaFile.localUri);
    }
  });

  cachedPackage.audioGuides.forEach((guide) => {
    const audioUri = guide.audio_filepath;

    if (isLocalFileUri(audioUri) && audioUri) {
      localUris.add(audioUri);
    }
  });

  cachedPackage.photos.forEach((photo) => {
    const photoUrl = getObjectPhotoUrl(photo);

    if (isLocalFileUri(photoUrl) && photoUrl) {
      localUris.add(photoUrl);
    }
  });

  return Array.from(localUris);
};

const hasAvailableLocalFiles = async (cachedPackage: CachedAnimalPackage) => {
  const localUris = getCachedPackageLocalUris(cachedPackage);

  for (const uri of localUris) {
    const info = await FileSystem.getInfoAsync(uri).catch(() => null);

    if (!info?.exists || info.isDirectory) {
      return false;
    }
  }

  return true;
};

const getCachedZooPackageLocalUris = (cachedPackage: CachedZooPackage) => {
  const localUris = new Set<string>();

  cachedPackage.mediaFiles.forEach((mediaFile) => {
    if (isLocalFileUri(mediaFile.localUri)) {
      localUris.add(mediaFile.localUri);
    }
  });

  const zooIconUrl = getUploadUrl(
    cachedPackage.zoo.icon_url || cachedPackage.zoo.icon_filepath,
    'zoo_icons'
  );

  if (isLocalFileUri(zooIconUrl) && zooIconUrl) {
    localUris.add(zooIconUrl);
  }

  cachedPackage.photos.forEach((photo) => {
    const photoUrl = getObjectPhotoUrl(photo);

    if (isLocalFileUri(photoUrl) && photoUrl) {
      localUris.add(photoUrl);
    }
  });

  return Array.from(localUris);
};

const hasAvailableZooLocalFiles = async (cachedPackage: CachedZooPackage) => {
  const localUris = getCachedZooPackageLocalUris(cachedPackage);

  for (const uri of localUris) {
    const info = await FileSystem.getInfoAsync(uri).catch(() => null);

    if (!info?.exists || info.isDirectory) {
      return false;
    }
  }

  for (const animalId of cachedPackage.animalIds) {
    const cachedAnimal = await getCachedAnimalPackage(animalId).catch(() => null);

    if (!cachedAnimal) {
      return false;
    }
  }

  return true;
};

const readIndex = async (): Promise<OfflineAnimalCacheIndex> => {
  const rawIndex = await AsyncStorage.getItem(CACHE_INDEX_KEY);

  if (!rawIndex) {
    return {
      version: CACHE_VERSION,
      animals: {},
    };
  }

  try {
    const parsed = JSON.parse(rawIndex) as OfflineAnimalCacheIndex;

    if (parsed.version === CACHE_VERSION && parsed.animals && typeof parsed.animals === 'object') {
      return parsed;
    }
  } catch {
  }

  return {
    version: CACHE_VERSION,
    animals: {},
  };
};

const readZooIndex = async (): Promise<OfflineZooCacheIndex> => {
  const rawIndex = await AsyncStorage.getItem(ZOO_CACHE_INDEX_KEY);

  if (!rawIndex) {
    return {
      version: CACHE_VERSION,
      zoos: {},
    };
  }

  try {
    const parsed = JSON.parse(rawIndex) as OfflineZooCacheIndex;

    if (parsed.version === CACHE_VERSION && parsed.zoos && typeof parsed.zoos === 'object') {
      return parsed;
    }
  } catch {
  }

  return {
    version: CACHE_VERSION,
    zoos: {},
  };
};

const writeIndex = async (index: OfflineAnimalCacheIndex) => {
  await AsyncStorage.setItem(CACHE_INDEX_KEY, JSON.stringify(index));
};

const writeZooIndex = async (index: OfflineZooCacheIndex) => {
  await AsyncStorage.setItem(ZOO_CACHE_INDEX_KEY, JSON.stringify(index));
};

const updateIndexSummary = async (summary: OfflineAnimalCacheSummary) => {
  const index = await readIndex();
  index.animals[String(summary.animalId)] = summary;
  await writeIndex(index);
};

const updateZooIndexSummary = async (summary: OfflineZooCacheSummary) => {
  const index = await readZooIndex();
  index.zoos[String(summary.zooId)] = summary;
  await writeZooIndex(index);
};

const removeIndexSummary = async (animalId: number) => {
  const index = await readIndex();
  delete index.animals[String(animalId)];
  await writeIndex(index);
};

const removeZooIndexSummary = async (zooId: number) => {
  const index = await readZooIndex();
  delete index.zoos[String(zooId)];
  await writeZooIndex(index);
};

const cloneAnimal = (animal: Animal): Animal => ({
  ...animal,
  zoo: animal.zoo ? { ...animal.zoo } : animal.zoo,
});

const cloneZoo = (zoo: Zoo): Zoo => ({
  ...zoo,
  city: { ...zoo.city },
  street: zoo.street ? { ...zoo.street } : zoo.street,
  house: zoo.house ? { ...zoo.house } : zoo.house,
});

const clonePhotos = (photos: ObjectPhoto[]) => photos.map((photo) => ({ ...photo }));

const cloneAudioGuides = (guides: AudioGuide[]) => guides.map((guide) => ({ ...guide }));

const cloneCharacteristics = (items: AnimalCharacteristicValue[]) =>
  items.map((item) => ({
    ...item,
    characteristic: {
      ...item.characteristic,
    },
  }));

const cloneQuizzes = (quizzes: Quiz[]) => quizzes.map((quiz) => ({ ...quiz }));

const addTarget = (targets: MediaTarget[], target: MediaTarget | null) => {
  if (!target || !isDownloadableUri(target.remoteUri)) {
    return;
  }

  targets.push(target);
};

const getCharacteristicIconUrl = (item: AnimalCharacteristicValue) => {
  const rawIconUrl = item.characteristic.icon_url?.trim();
  const rawIconFilepath = item.characteristic.icon_filepath?.trim();

  if (rawIconUrl) {
    return isDirectMediaUri(rawIconUrl)
      ? rawIconUrl
      : getUploadUrl(rawIconUrl, 'characteristic_icons');
  }

  return getUploadUrl(rawIconFilepath, 'characteristic_icons');
};

const getQuizIconUrl = (quiz: Quiz) => {
  const rawIconUrl = quiz.icon_url?.trim();
  const rawIconFilepath = quiz.icon_filepath?.trim();

  if (rawIconUrl) {
    return isDirectMediaUri(rawIconUrl)
      ? rawIconUrl
      : getUploadUrl(rawIconUrl, 'quiz_icons');
  }

  return getUploadUrl(rawIconFilepath, 'quiz_icons');
};

const createZooMediaTargets = (
  zoo: Zoo,
  photos: ObjectPhoto[]
) => {
  const targets: MediaTarget[] = [];
  const zooIconUrl = getUploadUrl(zoo.icon_url || zoo.icon_filepath, 'zoo_icons');

  addTarget(
    targets,
    zooIconUrl
      ? {
          type: 'zoo_icon',
          key: `${zoo.id}-icon`,
          remoteUri: zooIconUrl,
          fallbackExtension: 'png',
          applyLocalUri: (uri) => {
            zoo.icon_url = uri;
            zoo.icon_filepath = uri;
          },
        }
      : null
  );

  photos.forEach((photo, index) => {
    const photoUrl = getObjectPhotoUrl(photo);

    addTarget(
      targets,
      photoUrl
        ? {
            type: 'zoo_photo',
            key: `${photo.id ?? index}`,
            remoteUri: photoUrl,
            fallbackExtension: 'jpg',
            applyLocalUri: (uri) => {
              photo.photo_url = uri;
              photo.url = uri;
            },
          }
        : null
    );
  });

  return targets;
};

const createMediaTargets = (
  animal: Animal,
  audioGuides: AudioGuide[],
  photos: ObjectPhoto[],
  characteristics: AnimalCharacteristicValue[],
  quizzes: Quiz[],
  token: string | null
) => {
  const targets: MediaTarget[] = [];
  const animalIconUrl = getUploadUrl(animal.icon_filepath, 'animal_icons');

  addTarget(
    targets,
    animalIconUrl
      ? {
          type: 'animal_icon',
          key: `${animal.id}-icon`,
          remoteUri: animalIconUrl,
          fallbackExtension: 'png',
          applyLocalUri: (uri) => {
            animal.icon_filepath = uri;
          },
        }
      : null
  );

  photos.forEach((photo, index) => {
    const photoUrl = getObjectPhotoUrl(photo);

    addTarget(
      targets,
      photoUrl
        ? {
            type: 'photo',
            key: `${photo.id ?? index}`,
            remoteUri: photoUrl,
            fallbackExtension: 'jpg',
            applyLocalUri: (uri) => {
              photo.photo_url = uri;
              photo.url = uri;
            },
          }
        : null
    );
  });

  audioGuides.forEach((guide) => {
    const guideUrl = getAudioGuideStreamUrl(guide);

    addTarget(targets, {
      type: 'audio',
      key: `${guide.id}`,
      remoteUri: guideUrl,
      fallbackExtension: 'mp3',
      headers: token && !guide.audio_filepath ? { Authorization: `Bearer ${token}` } : undefined,
      applyLocalUri: (uri) => {
        guide.audio_filepath = uri;
      },
    });
  });

  characteristics.forEach((item) => {
    const iconUrl = getCharacteristicIconUrl(item);

    addTarget(
      targets,
      iconUrl
        ? {
            type: 'characteristic_icon',
            key: `${item.characteristic.id}`,
            remoteUri: iconUrl,
            fallbackExtension: 'png',
            applyLocalUri: (uri) => {
              item.characteristic.icon_url = uri;
              item.characteristic.icon_filepath = uri;
            },
          }
        : null
    );
  });

  quizzes.forEach((quiz) => {
    const iconUrl = getQuizIconUrl(quiz);

    addTarget(
      targets,
      iconUrl
        ? {
            type: 'quiz_icon',
            key: `${quiz.id}`,
            remoteUri: iconUrl,
            fallbackExtension: 'png',
            applyLocalUri: (uri) => {
              quiz.icon_url = uri;
              quiz.icon_filepath = uri;
            },
          }
        : null
    );
  });

  return targets;
};

const downloadMediaTarget = async (
  filesDir: string,
  target: MediaTarget
): Promise<CachedMediaFile | null> => {
  const localUri = `${filesDir}${createMediaFilename(target)}`;

  try {
    const existingInfo = await FileSystem.getInfoAsync(localUri);

    if (existingInfo.exists && !existingInfo.isDirectory && (existingInfo.size ?? 0) > 0) {
      target.applyLocalUri(localUri);
      return {
        type: target.type,
        key: target.key,
        remoteUri: target.remoteUri,
        localUri,
        sizeBytes: existingInfo.size ?? 0,
      };
    }

    const result = await FileSystem.downloadAsync(target.remoteUri, localUri, {
      headers: target.headers,
    });

    if (result.status >= 400) {
      await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => undefined);
      return null;
    }

    const downloadedInfo = await FileSystem.getInfoAsync(result.uri);
    const sizeBytes = downloadedInfo.exists && !downloadedInfo.isDirectory
      ? downloadedInfo.size ?? 0
      : 0;

    target.applyLocalUri(result.uri);

    return {
      type: target.type,
      key: target.key,
      remoteUri: target.remoteUri,
      localUri: result.uri,
      sizeBytes,
    };
  } catch {
    await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => undefined);
    return null;
  }
};

const fetchAnimalContentForCache = async (animal: Animal) => {
  const animalId = animal.id;
  const ageCategoryId = await fetchCurrentAgeCategoryId().catch(() => null);

  const [
    fullAnimal,
    description,
    audioGuides,
    photos,
    characteristics,
    quizzes,
  ] = await Promise.all([
    apiRequest<Animal>(`/animals/${encodeURIComponent(animalId)}`).catch(() => animal),
    fetchAnimalDescription(animalId).catch(() => null),
    fetchAnimalAudioGuides(animalId).catch(() => []),
    fetchObjectPhotos('animal', animalId, { force: true }).catch(() => []),
    fetchAnimalCharacteristics(animalId).catch(() => []),
    fetchAnimalQuizzes(animalId, ageCategoryId).catch(() => []),
  ]);

  return {
    animal: cloneAnimal(fullAnimal),
    description,
    audioGuides: cloneAudioGuides(audioGuides.filter(Boolean)),
    photos: clonePhotos(photos),
    characteristics: cloneCharacteristics(characteristics),
    quizzes: cloneQuizzes(quizzes),
  };
};

const buildAnimalCachePackage = async (animal: Animal): Promise<CachedAnimalPackage | null> => {
  const animalDir = getAnimalCacheDir(animal.id);
  const filesDir = getAnimalFilesDir(animal.id);

  if (!animalDir || !filesDir) {
    return null;
  }

  await Promise.all(
    getAnimalCacheDirs(animal.id).map((cacheDir) => (
      FileSystem.deleteAsync(cacheDir, { idempotent: true }).catch(() => undefined)
    ))
  );
  await ensureDirectory(filesDir);

  const content = await fetchAnimalContentForCache(animal);
  const token = await getToken().catch(() => null);
  const mediaTargets = createMediaTargets(
    content.animal,
    content.audioGuides,
    content.photos,
    content.characteristics,
    content.quizzes,
    token
  );
  const mediaFiles: CachedMediaFile[] = [];

  for (const target of mediaTargets) {
    const mediaFile = await downloadMediaTarget(filesDir, target);

    if (mediaFile) {
      mediaFiles.push(mediaFile);
    }
  }

  const offlineAudioGuides = content.audioGuides.filter((guide) => (
    isLocalFileUri(guide.audio_filepath)
  ));
  const offlinePhotos = content.photos.filter((photo) => (
    isLocalFileUri(getObjectPhotoUrl(photo))
  ));

  const filesSizeBytes = await calculateDirectorySize(animalDir);
  const cachedAt = new Date().toISOString();
  const packageDraft: CachedAnimalPackage = {
    version: CACHE_VERSION,
    ...content,
    audioGuides: offlineAudioGuides,
    photos: offlinePhotos,
    mediaFiles,
    sizeBytes: filesSizeBytes,
    cachedAt,
  };
  const draftJson = JSON.stringify(packageDraft);
  const packageToStore: CachedAnimalPackage = {
    ...packageDraft,
    sizeBytes: filesSizeBytes + getUtf8ByteLength(draftJson),
  };
  const packageJson = JSON.stringify(packageToStore);

  await AsyncStorage.setItem(getPackageKey(animal.id), packageJson);
  await updateIndexSummary({
    animalId: animal.id,
    name: packageToStore.animal.name,
    sizeBytes: packageToStore.sizeBytes,
    cachedAt,
  });

  return packageToStore;
};

const fetchZooContentForCache = async (zoo: Zoo) => {
  const zooId = zoo.id;
  const [
    fullZoo,
    animals,
    photos,
  ] = await Promise.all([
    apiRequest<Zoo>(`/zoo/${encodeURIComponent(zooId)}/`).catch(() => zoo),
    apiRequest<Animal[]>(`/animals/?zoo_id=${encodeURIComponent(zooId)}`),
    fetchObjectPhotos('zoo', zooId, { force: true }).catch(() => []),
  ]);
  const normalizedZoo = cloneZoo(fullZoo);

  return {
    zoo: normalizedZoo,
    animals: animals.map((animal) => ({
      ...cloneAnimal(animal),
      zoo: animal.zoo ?? normalizedZoo,
      zoo_id: animal.zoo_id ?? normalizedZoo.id,
    })),
    photos: clonePhotos(photos),
  };
};

const buildZooCachePackage = async (zoo: Zoo): Promise<CachedZooPackage | null> => {
  const zooDir = getZooCacheDir(zoo.id);
  const filesDir = getZooFilesDir(zoo.id);

  if (!zooDir || !filesDir) {
    return null;
  }

  await Promise.all(
    getZooCacheDirs(zoo.id).map((cacheDir) => (
      FileSystem.deleteAsync(cacheDir, { idempotent: true }).catch(() => undefined)
    ))
  );
  await ensureDirectory(filesDir);

  const content = await fetchZooContentForCache(zoo);
  const mediaTargets = createZooMediaTargets(content.zoo, content.photos);
  const mediaFiles: CachedMediaFile[] = [];

  for (const target of mediaTargets) {
    const mediaFile = await downloadMediaTarget(filesDir, target);

    if (mediaFile) {
      mediaFiles.push(mediaFile);
    }
  }

  const cachedAnimals: Animal[] = [];
  const animalIds: number[] = [];

  for (const animal of content.animals) {
    const cachedPackage = await cacheAnimalForOffline(animal, { force: true });

    if (cachedPackage) {
      cachedAnimals.push(cachedPackage.animal);
      animalIds.push(cachedPackage.animal.id);
    }
  }

  if (cachedAnimals.length !== content.animals.length) {
    throw new Error('Failed to cache all zoo animals');
  }

  const offlinePhotos = content.photos.filter((photo) => (
    isLocalFileUri(getObjectPhotoUrl(photo))
  ));
  const filesSizeBytes = await calculateDirectorySize(zooDir);
  const cachedAt = new Date().toISOString();
  const packageDraft: CachedZooPackage = {
    version: CACHE_VERSION,
    zoo: content.zoo,
    animals: cachedAnimals,
    animalIds,
    photos: offlinePhotos,
    mediaFiles,
    sizeBytes: filesSizeBytes,
    cachedAt,
  };
  const draftJson = JSON.stringify(packageDraft);
  const packageToStore: CachedZooPackage = {
    ...packageDraft,
    sizeBytes: filesSizeBytes + getUtf8ByteLength(draftJson),
  };
  const packageJson = JSON.stringify(packageToStore);

  await AsyncStorage.multiSet([
    [getZooPackageKey(zoo.id), packageJson],
    [`zoo_details_${zoo.id}`, JSON.stringify(packageToStore.zoo)],
    [`zoo_animals_${zoo.id}`, JSON.stringify(packageToStore.animals)],
    [`animals_cache_zoo_${zoo.id}`, JSON.stringify(packageToStore.animals)],
  ]);
  await updateZooIndexSummary({
    zooId: zoo.id,
    name: packageToStore.zoo.name,
    animalCount: packageToStore.animalIds.length,
    sizeBytes: packageToStore.sizeBytes,
    cachedAt,
  });

  return packageToStore;
};

export const getCachedAnimalPackage = async (
  animalId: number
): Promise<CachedAnimalPackage | null> => {
  const rawPackage = await AsyncStorage.getItem(getPackageKey(animalId));

  if (!rawPackage) {
    return null;
  }

  try {
    const parsed = normalizeCachedAnimalPackageLocalUris(
      JSON.parse(rawPackage) as CachedAnimalPackage
    );

    if (
      parsed.version === CACHE_VERSION &&
      parsed.animal?.id === animalId &&
      await hasAvailableLocalFiles(parsed)
    ) {
      const normalizedPackage = JSON.stringify(parsed);

      if (normalizedPackage !== rawPackage) {
        await AsyncStorage.setItem(getPackageKey(animalId), normalizedPackage);
      }

      return parsed;
    }
  } catch {
  }

  await deleteCachedAnimalPackage(animalId);
  return null;
};

export const getCachedZooPackage = async (
  zooId: number
): Promise<CachedZooPackage | null> => {
  const rawPackage = await AsyncStorage.getItem(getZooPackageKey(zooId));

  if (!rawPackage) {
    return null;
  }

  try {
    const parsed = normalizeCachedZooPackageLocalUris(
      JSON.parse(rawPackage) as CachedZooPackage
    );

    if (
      parsed.version === CACHE_VERSION &&
      parsed.zoo?.id === zooId &&
      await hasAvailableZooLocalFiles(parsed)
    ) {
      const normalizedPackage = JSON.stringify(parsed);

      if (normalizedPackage !== rawPackage) {
        await AsyncStorage.setItem(getZooPackageKey(zooId), normalizedPackage);
      }

      return parsed;
    }
  } catch {
  }

  await deleteCachedZooPackage(zooId, { deleteAnimals: false });
  return null;
};

const getStoredAnimalsForZoo = async (zooId: number): Promise<Animal[]> => {
  const storedLists = await AsyncStorage.multiGet([
    `animals_cache_zoo_${zooId}`,
    `zoo_animals_${zooId}`,
  ]);

  for (const [, rawList] of storedLists) {
    if (!rawList) {
      continue;
    }

    try {
      const parsed = JSON.parse(rawList);

      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((animal) => {
          const normalizedAnimal = cloneAnimal(animal as Animal);
          rebaseAnimalLocalUris(normalizedAnimal);
          return normalizedAnimal;
        });
      }
    } catch {
    }
  }

  return [];
};

export const saveCachedAnimalsForZoo = async (
  zooId: number,
  animals: Animal[]
): Promise<void> => {
  const serializedAnimals = JSON.stringify(animals);

  await AsyncStorage.multiSet([
    [`animals_cache_zoo_${zooId}`, serializedAnimals],
    [`zoo_animals_${zooId}`, serializedAnimals],
  ]);
};

export const getCachedAnimalsForZoo = async (zooId: number): Promise<Animal[]> => {
  const cachedZoo = await getCachedZooPackage(zooId);

  if (cachedZoo) {
    return cachedZoo.animals;
  }

  return getStoredAnimalsForZoo(zooId);
};

export const getCachedZooPackages = async (): Promise<CachedZooPackage[]> => {
  const index = await readZooIndex();
  const packages: CachedZooPackage[] = [];

  for (const summary of Object.values(index.zoos)) {
    const cachedPackage = await getCachedZooPackage(summary.zooId);

    if (cachedPackage) {
      packages.push(cachedPackage);
    }
  }

  return packages.sort((a, b) => a.zoo.name.localeCompare(b.zoo.name, 'ru'));
};

export const getCachedAnimalPackages = async (): Promise<CachedAnimalPackage[]> => {
  const index = await readIndex();
  const packages: CachedAnimalPackage[] = [];

  for (const summary of Object.values(index.animals)) {
    const cachedPackage = await getCachedAnimalPackage(summary.animalId);

    if (cachedPackage) {
      packages.push(cachedPackage);
    }
  }

  return packages.sort((a, b) => a.animal.name.localeCompare(b.animal.name, 'ru'));
};

export const cacheAnimalForOffline = async (
  animal: Animal,
  options: { force?: boolean } = {}
): Promise<CachedAnimalPackage | null> => {
  const existingJob = inFlightCacheJobs.get(animal.id);

  if (existingJob) {
    return existingJob;
  }

  if (!options.force) {
    const cachedPackage = await getCachedAnimalPackage(animal.id);

    if (cachedPackage) {
      return cachedPackage;
    }
  }

  const job = buildAnimalCachePackage(animal);
  inFlightCacheJobs.set(animal.id, job);

  try {
    return await job;
  } finally {
    inFlightCacheJobs.delete(animal.id);
  }
};

export const cacheZooForOffline = async (
  zoo: Zoo,
  options: { force?: boolean } = {}
): Promise<CachedZooPackage | null> => {
  const existingJob = inFlightZooCacheJobs.get(zoo.id);

  if (existingJob) {
    return existingJob;
  }

  if (!options.force) {
    const cachedPackage = await getCachedZooPackage(zoo.id);

    if (cachedPackage) {
      return cachedPackage;
    }
  }

  const job = buildZooCachePackage(zoo);
  inFlightZooCacheJobs.set(zoo.id, job);

  try {
    return await job;
  } catch (cacheError) {
    await Promise.all(
      getZooCacheDirs(zoo.id).map((zooDir) => (
        FileSystem.deleteAsync(zooDir, { idempotent: true }).catch(() => undefined)
      ))
    );
    throw cacheError;
  } finally {
    inFlightZooCacheJobs.delete(zoo.id);
  }
};

export const deleteCachedAnimalPackage = async (animalId: number): Promise<void> => {
  await Promise.all(
    getAnimalCacheDirs(animalId).map((animalDir) => (
      FileSystem.deleteAsync(animalDir, { idempotent: true }).catch(() => undefined)
    ))
  );

  await AsyncStorage.removeItem(getPackageKey(animalId));
  await removeIndexSummary(animalId);
};

export const deleteCachedZooPackage = async (
  zooId: number,
  options: {
    preserveAnimalIds?: Iterable<number>;
    deleteAnimals?: boolean;
  } = {}
): Promise<void> => {
  const rawPackage = await AsyncStorage.getItem(getZooPackageKey(zooId));
  const preserveAnimalIds = new Set(options.preserveAnimalIds ?? []);
  let animalIds: number[] = [];

  if (rawPackage) {
    try {
      const parsed = JSON.parse(rawPackage) as CachedZooPackage;
      animalIds = parsed.animalIds ?? parsed.animals?.map((animal) => animal.id) ?? [];
    } catch {
    }
  }

  await Promise.all(
    getZooCacheDirs(zooId).map((zooDir) => (
      FileSystem.deleteAsync(zooDir, { idempotent: true }).catch(() => undefined)
    ))
  );

  await AsyncStorage.multiRemove([
    getZooPackageKey(zooId),
    `zoo_details_${zooId}`,
    `zoo_animals_${zooId}`,
    `animals_cache_zoo_${zooId}`,
  ]);
  await removeZooIndexSummary(zooId);

  if (options.deleteAnimals !== false) {
    for (const animalId of animalIds) {
      if (!preserveAnimalIds.has(animalId)) {
        await deleteCachedAnimalPackage(animalId);
      }
    }
  }
};

const getCachedZooAnimalIds = async (favoriteZooIds: Set<number>) => {
  const zooIndex = await readZooIndex();
  const animalIds = new Set<number>();

  for (const summary of Object.values(zooIndex.zoos)) {
    if (!favoriteZooIds.has(summary.zooId)) {
      continue;
    }

    const cachedZoo = await getCachedZooPackage(summary.zooId);

    cachedZoo?.animalIds.forEach((animalId) => {
      animalIds.add(animalId);
    });
  }

  return animalIds;
};

export const reconcileFavoriteAnimalCache = async (
  favoriteAnimals: Animal[],
  favoriteZoos: Zoo[] = []
): Promise<void> => {
  const favoriteIds = new Set(favoriteAnimals.map((animal) => animal.id));
  const favoriteZooIds = new Set(favoriteZoos.map((zoo) => zoo.id));
  const zooIndex = await readZooIndex();

  for (const summary of Object.values(zooIndex.zoos)) {
    if (!favoriteZooIds.has(summary.zooId)) {
      await deleteCachedZooPackage(summary.zooId, {
        preserveAnimalIds: favoriteIds,
      });
    }
  }

  const cachedZooAnimalIds = await getCachedZooAnimalIds(favoriteZooIds);
  const index = await readIndex();

  for (const summary of Object.values(index.animals)) {
    if (!favoriteIds.has(summary.animalId) && !cachedZooAnimalIds.has(summary.animalId)) {
      await deleteCachedAnimalPackage(summary.animalId);
    }
  }
};

export const clearOfflineAnimalCache = async (): Promise<void> => {
  const index = await readIndex();
  const zooIndex = await readZooIndex();
  const rootDirs = getCacheRootDirs();

  await Promise.all(
    [
      ...Object.values(index.animals).map((summary) => (
        AsyncStorage.removeItem(getPackageKey(summary.animalId))
      )),
      ...Object.values(zooIndex.zoos).flatMap((summary) => [
        AsyncStorage.removeItem(getZooPackageKey(summary.zooId)),
        AsyncStorage.removeItem(`zoo_details_${summary.zooId}`),
        AsyncStorage.removeItem(`zoo_animals_${summary.zooId}`),
        AsyncStorage.removeItem(`animals_cache_zoo_${summary.zooId}`),
      ]),
    ]
  );

  await Promise.all(
    rootDirs.map((rootDir) => (
      FileSystem.deleteAsync(rootDir, { idempotent: true }).catch(() => undefined)
    ))
  );

  await AsyncStorage.removeItem(CACHE_INDEX_KEY);
  await AsyncStorage.removeItem(ZOO_CACHE_INDEX_KEY);
};

export const getOfflineAnimalCacheStats = async (): Promise<OfflineAnimalCacheStats> => {
  const index = await readIndex();
  const zooIndex = await readZooIndex();
  const packages: OfflineAnimalCacheSummary[] = [];
  const zooPackages: OfflineZooCacheSummary[] = [];
  const nextIndex: OfflineAnimalCacheIndex = {
    version: CACHE_VERSION,
    animals: {},
  };
  const nextZooIndex: OfflineZooCacheIndex = {
    version: CACHE_VERSION,
    zoos: {},
  };

  for (const summary of Object.values(index.animals)) {
    const animalDirs = getAnimalCacheDirs(summary.animalId);
    const rawPackage = await AsyncStorage.getItem(getPackageKey(summary.animalId));
    const filesSizeBytes = (
      await Promise.all(animalDirs.map((animalDir) => calculateDirectorySize(animalDir)))
    ).reduce((total, sizeBytes) => total + sizeBytes, 0);

    if (!rawPackage && filesSizeBytes === 0) {
      continue;
    }

    const sizeBytes = filesSizeBytes + (rawPackage ? getUtf8ByteLength(rawPackage) : 0);
    const normalizedSummary = {
      ...summary,
      sizeBytes,
    };

    packages.push(normalizedSummary);
    nextIndex.animals[String(summary.animalId)] = normalizedSummary;
  }

  for (const summary of Object.values(zooIndex.zoos)) {
    const zooDirs = getZooCacheDirs(summary.zooId);
    const rawPackage = await AsyncStorage.getItem(getZooPackageKey(summary.zooId));
    const filesSizeBytes = (
      await Promise.all(zooDirs.map((zooDir) => calculateDirectorySize(zooDir)))
    ).reduce((total, sizeBytes) => total + sizeBytes, 0);

    if (!rawPackage && filesSizeBytes === 0) {
      continue;
    }

    const sizeBytes = filesSizeBytes + (rawPackage ? getUtf8ByteLength(rawPackage) : 0);
    const normalizedSummary = {
      ...summary,
      sizeBytes,
    };

    zooPackages.push(normalizedSummary);
    nextZooIndex.zoos[String(summary.zooId)] = normalizedSummary;
  }

  await writeIndex(nextIndex);
  await writeZooIndex(nextZooIndex);

  return {
    animalCount: packages.length,
    zooCount: zooPackages.length,
    sizeBytes: [
      ...packages,
      ...zooPackages,
    ].reduce((total, item) => total + item.sizeBytes, 0),
    packages: packages.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    zooPackages: zooPackages.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
  };
};

export const formatOfflineCacheSize = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} Б`;
  }

  const kilobytes = bytes / 1024;

  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(kilobytes >= 10 ? 0 : 1)} КБ`;
  }

  const megabytes = kilobytes / 1024;

  if (megabytes < 1024) {
    return `${megabytes.toFixed(megabytes >= 10 ? 1 : 2)} МБ`;
  }

  const gigabytes = megabytes / 1024;
  return `${gigabytes.toFixed(2)} ГБ`;
};
