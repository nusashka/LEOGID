import { apiRequest } from '@/api/apiClient';

export interface AnimalDescription {
  id: number;
  animal_id: number;
  name: string;
  age_category_id: number;
  text: string;
  created_at?: string | null;
}

export async function fetchAnimalDescription(
  animalId: number,
  ageCategoryId: number
): Promise<AnimalDescription | null> {
  const descriptions = await apiRequest<AnimalDescription[]>(
    `/description/?animal_id=${animalId}&age_category_id=${ageCategoryId}`
  );

  return descriptions[0] ?? null;
}
