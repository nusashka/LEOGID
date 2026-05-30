import { apiRequest } from '@/api/apiClient';

export interface Characteristic {
  id: number;
  name: string;
  unit: string | null;
  icon_filepath: string | null;
  icon_url: string | null;
  zoo_id: number | null;
  is_global: boolean;
  created_at: string;
}

export interface AnimalCharacteristicValue {
  id: number;
  animal_id: number;
  characteristic_id: number;
  value: string;
  characteristic: Characteristic;
  created_at: string;
}

export async function fetchAnimalCharacteristics(
  animalId: number
): Promise<AnimalCharacteristicValue[]> {
  return apiRequest<AnimalCharacteristicValue[]>(
    `/characteristics/animals/${encodeURIComponent(animalId)}`
  );
}
