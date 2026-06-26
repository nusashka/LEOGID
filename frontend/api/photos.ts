import { apiRequest } from '@/api/apiClient';
import { isDirectMediaUri } from '@/api/media';
import { API_URL } from '@/constants/Config';

export type PhotoContentType = 'animal' | 'zoo';

export interface ObjectPhoto {
  id?: number | string;
  name?: string | null;
  description?: string | null;
  filename?: string | null;
  filepath?: string | null;
  file_path?: string | null;
  photo_filepath?: string | null;
  image_filepath?: string | null;
  url?: string | null;
  photo_url?: string | null;
}

export async function fetchObjectPhotos(
  contentType: PhotoContentType,
  objectId: number | string
): Promise<ObjectPhoto[]> {
  const endpoint = `/photos/by_obj_and_animal?content_type=${encodeURIComponent(
    contentType
  )}&object_id=${encodeURIComponent(objectId)}`;

  const response = await apiRequest<
    ObjectPhoto | ObjectPhoto[] | { items?: ObjectPhoto[]; photos?: ObjectPhoto[] }
  >(endpoint);

  if (Array.isArray(response)) {
    return response;
  }

  if (hasPhotoItems(response)) {
    return response.items;
  }

  if (hasPhotos(response)) {
    return response.photos;
  }

  return hasPhotoPath(response as ObjectPhoto) ? [response as ObjectPhoto] : [];
}

export function getObjectPhotoUrl(photo: ObjectPhoto): string | null {
  const filepath =
    photo.photo_url ||
    photo.url ||
    photo.filepath ||
    photo.file_path ||
    photo.photo_filepath ||
    photo.image_filepath;

  if (!filepath) {
    return null;
  }

  if (isDirectMediaUri(filepath)) {
    return filepath;
  }

  const normalizedPath = filepath.startsWith('/') ? filepath : `/${filepath}`;

  if (normalizedPath.startsWith('/uploads/')) {
    return `${API_URL}${encodePath(normalizedPath)}`;
  }

  if (normalizedPath.startsWith('/photos/')) {
    return `${API_URL}/uploads${encodePath(normalizedPath)}`;
  }

  return `${API_URL}/uploads/photos${encodePath(normalizedPath)}`;
}

function encodePath(path: string): string {
  return path
    .split('/')
    .map((pathPart) => encodeURIComponent(pathPart))
    .join('/');
}

function hasPhotoPath(photo: ObjectPhoto): boolean {
  return Boolean(
    photo.photo_url ||
      photo.url ||
      photo.filepath ||
      photo.file_path ||
      photo.photo_filepath ||
      photo.image_filepath
  );
}

function hasPhotoItems(response: unknown): response is { items: ObjectPhoto[] } {
  return Boolean(
    response &&
      typeof response === 'object' &&
      'items' in response &&
      Array.isArray((response as { items?: unknown }).items)
  );
}

function hasPhotos(response: unknown): response is { photos: ObjectPhoto[] } {
  return Boolean(
    response &&
      typeof response === 'object' &&
      'photos' in response &&
      Array.isArray((response as { photos?: unknown }).photos)
  );
}
