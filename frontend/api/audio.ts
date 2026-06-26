import { apiRequest } from '@/api/apiClient';
import { isDirectMediaUri } from '@/api/media';
import { API_URL } from '@/constants/Config';

export interface AudioGuide {
  id: number;
  animal_id: number;
  name: string;
  age_category_id?: number;
  age_category?: {
    id: number;
    name: string;
    code: number | string;
  };
  description: string | null;
  audio_filepath: string | null;
  order: number | null;
  created_at: string;
}

export async function fetchAnimalAudioGuides(
  animalId: number
): Promise<AudioGuide[]> {
  const guide = await apiRequest<AudioGuide>(
    `/audio/get_suitable_audio?animal_id=${encodeURIComponent(animalId)}`
  );

  return [guide];
}

function getAudioFileUrl(audioFilepath: string): string {
  if (isDirectMediaUri(audioFilepath)) {
    return audioFilepath;
  }

  const filepath = audioFilepath.replace(/^\/+/, '');

  if (filepath.startsWith('uploads/')) {
    return `${API_URL}/${filepath
      .split('/')
      .map((pathPart) => encodeURIComponent(pathPart))
      .join('/')}`;
  }

  const normalizedPath = filepath.startsWith('audio/')
    ? filepath
    : `audio/${filepath}`;

  return `${API_URL}/uploads/${normalizedPath
    .split('/')
    .map((pathPart) => encodeURIComponent(pathPart))
    .join('/')}`;
}

export function getAudioGuideStreamUrl(guide: AudioGuide): string {
  if (guide.audio_filepath) {
    return getAudioFileUrl(guide.audio_filepath);
  }

  return `${API_URL}/audio/${guide.id}/stream`;
}
