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
  animalId: number
): Promise<AnimalDescription | null> {
  const description = await apiRequest<AnimalDescription>(
    `/description/get_suitable_description?animal_id=${encodeURIComponent(animalId)}`
  );

  return description ?? null;
}
