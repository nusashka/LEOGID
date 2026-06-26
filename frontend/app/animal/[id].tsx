import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { apiRequest } from '@/api/apiClient';
import { AnimalDetailContent } from '@/components/AnimalDetailModal';
import { Text, View } from '@/components/Themed';
import { Animal } from '@/types/animal';
import { getCachedAnimalPackage } from '@/utils/offlineAnimalCache';

export default function AnimalDetailsScreen() {
  const { id, animalData } = useLocalSearchParams<{ id: string; animalData?: string }>();
  const router = useRouter();
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadAnimal = async () => {
      const animalId = id ? Number(id) : null;

      if (animalData) {
        try {
          const parsedAnimal = JSON.parse(animalData) as Animal;
          const cachedPackage = Number.isFinite(animalId)
            ? await getCachedAnimalPackage(animalId as number).catch(() => null)
            : null;

          if (isActive) {
            setAnimal(cachedPackage?.animal ?? parsedAnimal);
            setError(null);
            setLoading(false);
          }
          return;
        } catch {
          // Fall through to network loading below.
        }
      }

      if (!id) {
        if (isActive) {
          setError('Животное не найдено');
          setLoading(false);
        }
        return;
      }

      const cachedPackage = Number.isFinite(animalId)
        ? await getCachedAnimalPackage(animalId as number).catch(() => null)
        : null;

      if (cachedPackage && isActive) {
        setAnimal(cachedPackage.animal);
        setError(null);
        setLoading(false);
        return;
      }

      try {
        if (isActive) {
          setLoading(!cachedPackage);
          setError(null);
        }
        const data = await apiRequest<Animal>(`/animals/${id}`);
        if (isActive) {
          setAnimal(data);
        }
      } catch (e: any) {
        if (isActive && !cachedPackage) {
          setError(e.message || 'Не удалось загрузить данные животного');
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    loadAnimal();

    return () => {
      isActive = false;
    };
  }, [animalData, id]);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          gestureEnabled: true,
        }}
      />

      {loading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#2DB744" />
        </View>
      ) : error || !animal ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error || 'Животное не найдено'}</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Назад</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <AnimalDetailContent animal={animal} onClose={() => router.back()} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 24,
  },
  errorText: {
    color: '#dc3545',
    fontFamily: 'SNPro-Regular',
    fontSize: 16,
    marginBottom: 16,
    textAlign: 'center',
  },
  backButton: {
    backgroundColor: '#2DB744',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backButtonText: {
    color: '#fff',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 16,
  },
});
