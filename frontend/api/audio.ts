import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';

export interface AudioGuide {
  id: number;
  animal_id: number;
  name: string;
  age_category_id: number;
  description: string | null;
  audio_filepath: string | null;
  order: number | null;
  created_at: string;
}

export async function fetchAnimalAudioGuides(
  animalId: number,
  ageCategoryId: number
): Promise<AudioGuide[]> {
  const guides = await apiRequest<AudioGuide[]>(
    `/audio/?animal_id=${animalId}&age_category_id=${ageCategoryId}`
  );

  return [...guides].sort((left, right) => {
    const leftOrder = left.order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.order ?? Number.MAX_SAFE_INTEGER;

    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }

    return left.name.localeCompare(right.name, 'ru');
  });
}

export function getAudioGuideStreamUrl(audioId: number): string {
  return `${API_URL}/audio/${audioId}/stream`;
}
