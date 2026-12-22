import { apiRequest } from './http';

interface ZooOption {
  id: number;
  name: string;
}

interface AgeOption {
  id: number;
  code: string;
  name: string | null;
}

export interface ContentQualityRow {
  animal_id: number;
  animal_name: string;
  kind_id: number;
  zoo_id: number;
  age_category_id: number;
  quiz_id: number | null;
  quiz_is_active: boolean | null;
  active_questions: number;
  question_status: 'none' | 'insufficient' | 'ready';
  description_id: number | null;
  description_source: 'animal' | 'kind' | null;
  has_description: boolean;
  audio_id: number | null;
  has_playable_audio: boolean;
}

interface ContentQualityResponse {
  zoos: ZooOption[];
  age_categories: AgeOption[];
  rows: ContentQualityRow[];
}

export function getContentQuality(zooId: string, ageId: string, signal: AbortSignal) {
  const search = new URLSearchParams();
  if (zooId) search.set('zoo_id', zooId);
  if (ageId) search.set('age_category_id', ageId);
  const query = search.toString();
  return apiRequest<ContentQualityResponse>(`/admin/content-quality${query ? `?${query}` : ''}`, { signal });
}
