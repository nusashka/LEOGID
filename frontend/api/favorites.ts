import { apiRequest } from '@/api/apiClient';
import { Animal } from '@/types/animal';

interface FavoritesResponse {
  message: string;
  favorites: Animal[];
}

export async function fetchFavorites(): Promise<Animal[]> {
  const response = await apiRequest<FavoritesResponse>('/favorites/');
  return response.favorites ?? [];
}

export async function addFavoriteAnimal(animalId: number): Promise<void> {
  await apiRequest(`/favorites/${animalId}`, {
    method: 'POST',
  });
}

export async function removeFavoriteAnimal(animalId: number): Promise<void> {
  await apiRequest(`/favorites/${animalId}`, {
    method: 'DELETE',
  });
}
