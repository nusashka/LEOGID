import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Zoo } from '@/types/animal';

export interface StoredUserLocation {
  latitude: number;
  longitude: number;
  city: string | null;
  region?: string | null;
  country?: string | null;
  updatedAt: string;
}

const SELECTED_ZOO_KEY = 'selected_zoo';
const USER_LOCATION_KEY = 'user_location';

function parseStoredJson<T>(value: string | null): T | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function getSelectedZoo(): Promise<Zoo | null> {
  const stored = await AsyncStorage.getItem(SELECTED_ZOO_KEY);
  return parseStoredJson<Zoo>(stored);
}

export async function saveSelectedZoo(zoo: Zoo): Promise<void> {
  await AsyncStorage.setItem(SELECTED_ZOO_KEY, JSON.stringify(zoo));
}

export async function clearSelectedZooStorage(): Promise<void> {
  await AsyncStorage.removeItem(SELECTED_ZOO_KEY);
}

export async function getStoredUserLocation(): Promise<StoredUserLocation | null> {
  const stored = await AsyncStorage.getItem(USER_LOCATION_KEY);
  return parseStoredJson<StoredUserLocation>(stored);
}

export async function saveUserLocation(location: StoredUserLocation): Promise<void> {
  await AsyncStorage.setItem(USER_LOCATION_KEY, JSON.stringify(location));
}
