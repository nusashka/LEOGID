import { apiRequest } from '@/api/apiClient';
import { Animal, Zoo } from '@/types/animal';

interface FavoriteAnimalsResponse {
  message: string;
  favorites: Animal[];
}

interface FavoriteZoosResponse {
  message: string;
  favorites: Zoo[];
}

export interface FavoriteAnimalsByZoo {
  zoo: Zoo;
  animals: Animal[];
}

export interface FavoritesSummaryResponse {
  message: string;
  zooes: Zoo[];
  animals_by_zoo: FavoriteAnimalsByZoo[];
}

export async function fetchFavorites(): Promise<Animal[]> {
  const response = await apiRequest<FavoriteAnimalsResponse>('/favorites/');
  return response.favorites ?? [];
}

export async function fetchFavoriteZoos(): Promise<Zoo[]> {
  const response = await apiRequest<FavoriteZoosResponse>('/favorites/zooes');
  return response.favorites ?? [];
}

export async function fetchFavoritesSummary(): Promise<FavoritesSummaryResponse> {
  return apiRequest<FavoritesSummaryResponse>('/favorites/summary');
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

export async function addFavoriteZoo(zooId: number): Promise<void> {
  await apiRequest(`/favorites/zooes/${zooId}`, {
    method: 'POST',
  });
}

export async function removeFavoriteZoo(zooId: number): Promise<void> {
  await apiRequest(`/favorites/zooes/${zooId}`, {
    method: 'DELETE',
  });
}
