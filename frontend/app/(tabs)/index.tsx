import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Alert,
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';
import { useFavorites } from '@/context/FavoritesContext';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { isAuthenticated } from '@/api/auth';
import { useRouter, Stack } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useLoading } from '@/context/LoadingContext';

import { AnimalDetailModal } from '@/components/AnimalDetailModal';
import { Animal } from '@/types/animal';



export default function AnimalsScreen() {
  const router = useRouter();
  const { isFavorite, addFavorite, removeFavorite } = useFavorites();
  const { hideLoading } = useLoading();


  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const auth = await isAuthenticated();
    if (!auth) {
      hideLoading();
      router.replace('/welcome');
    } else {
      fetchAnimals();
    }
  };

  const fetchAnimals = async () => {
    let hasCachedData = false;
    try {
      const cached = await AsyncStorage.getItem('all_animals_cache');
      if (cached) {
        setAnimals(JSON.parse(cached));
        hasCachedData = true;
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await apiRequest<Animal[]>('/animals/');
      setAnimals(data);
      await AsyncStorage.setItem('all_animals_cache', JSON.stringify(data));
    } catch (e: any) {
      if (!hasCachedData) {
        setError(e.message || 'Не удалось загрузить животных');
      }
    } finally {
      setLoading(false);
      // Give it a tiny bit of time to render the list before hiding the global overlay
      setTimeout(() => {
        hideLoading();
      }, 500);
    }
  };

  const getAnimalIconUrl = (filename: string | null) => {
    if (!filename) return null;
    return `${API_URL}/uploads/animal_icons/${filename}`;
  };

  

  const renderAnimalItem = ({ item }: { item: Animal }) => {
    const isFav = isFavorite(item.id);
    const kindName = typeof item.kind === 'object' ? item.kind.name : item.kind;

    const toggleFavorite = () => {
      if (isFav) {
        removeFavorite(item.id);
      } else {
        const added = addFavorite(item);
        if (!added) {
          Alert.alert('Лимит избранного', 'в избранном может храниться максимум 20 животных');
        }
      }
    };

    return (
      <TouchableOpacity onPress={() => setSelectedAnimal(item)} activeOpacity={0.7}>
        <View style={styles.card}>
          <View style={styles.cardRow}>
            {item.icon_filepath ? (
              <Image
                source={{ uri: getAnimalIconUrl(item.icon_filepath)! }}
                style={styles.animalIcon}
              />
            ) : (
              <View style={[styles.animalIcon, styles.iconPlaceholder]} />
            )}
            <View style={styles.cardInfo}>
              <Text style={styles.animalName}>{item.name}</Text>
              <Text style={styles.animalKind}>{kindName}</Text>
              <View style={styles.zooBadge}>
                <FontAwesome name="map-marker" size={12} color="#888" />
                <Text style={styles.zooName}>{item.zoo?.name || 'Н/Д'}</Text>
              </View>
              {item.description_short ? (
                <Text style={styles.descriptionShort} numberOfLines={2}>
                  {item.description_short}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={toggleFavorite} style={styles.favoriteButton}>
              <FontAwesome name={isFav ? "heart" : "heart-o"} size={22} color={isFav ? "#e74c3c" : "#ccc"} />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Животные',
        }}
      />
      {loading && animals.length === 0 ? (
        <ActivityIndicator size="large" style={styles.loader} color={Colors.light.tint} />

      ) : error && animals.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchAnimals}>
            <Text style={styles.retryButtonText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={animals}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderAnimalItem}
          contentContainerStyle={styles.list}
          style={styles.flatList}
          onRefresh={fetchAnimals}
          refreshing={loading}
        />
      )}

      {/* Detail Modal */}
      <AnimalDetailModal
        animal={selectedAnimal}
        visible={selectedAnimal !== null}
        onClose={() => setSelectedAnimal(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loader: {
    marginTop: 50,
  },
  flatList: {
    width: '100%',
  },
  list: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.1)',
  },
  cardRow: {
    flexDirection: 'row',
  },
  animalIcon: {
    width: 80,
    height: 80,
    borderRadius: 15,
    marginRight: 16,
  },
  iconPlaceholder: {
    backgroundColor: '#f0f0f0',
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  animalName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 2,
  },
  animalKind: {
    fontSize: 14,
    color: '#888',
    marginBottom: 6,
  },
  zooBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: '#f8f9fa',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  zooName: {
    fontSize: 12,
    color: '#666',
    marginLeft: 6,
    fontWeight: '500',
  },
  descriptionShort: {
    fontSize: 13,
    color: '#555',
    lineHeight: 18,
  },
  favoriteButton: {
    padding: 8,
    paddingRight: 0,
    alignSelf: 'flex-start',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: '#dc3545',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#2f95dc',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  closeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },

});
