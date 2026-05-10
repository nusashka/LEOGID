import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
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
  TextInput,
  View as DefaultView,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';
import { useFavorites } from '@/context/FavoritesContext';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { isAuthenticated } from '@/api/auth';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useLoading } from '@/context/LoadingContext';
import { useZooSelection } from '@/context/ZooSelectionContext';

import { AnimalDetailModal } from '@/components/AnimalDetailModal';
import { TabAppBar } from '@/components/TabAppBar';
import { Animal } from '@/types/animal';
import { getEnterNavigationProps } from '@/utils/inputNavigation';



export default function AnimalsScreen() {
  const router = useRouter();
  const { isFavorite, addFavorite, removeFavorite, refreshFavorites, isGuest } = useFavorites();
  const { hideLoading } = useLoading();
  const { selectedZoo } = useZooSelection();


  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const searchInputRef = useRef<TextInput>(null);

  const [selectedKindId, setSelectedKindId] = useState<number | null>(null);
  const [selectedZooId, setSelectedZooId] = useState<number | null>(null);

  useEffect(() => {
    setSelectedZooId(selectedZoo?.id ?? null);
  }, [selectedZoo?.id]);

  useEffect(() => {
    checkAuth();
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshFavorites();
    }, [refreshFavorites])
  );

  const checkAuth = async () => {
    const auth = await isAuthenticated();
    if (!auth) {
      hideLoading();
      router.replace('/welcome');
    } else {
      fetchAnimals();
    }
  };

  const fetchAnimals = async (query = '') => {
    let hasCachedData = false;
    try {
      if (query.length === 0) {
        const cached = await AsyncStorage.getItem('all_animals_cache');
        if (cached) {
          setAnimals(JSON.parse(cached));
          hasCachedData = true;
          setLoading(false);
        } else {
          setLoading(true);
        }
      } else {
        setIsSearching(true);
      }
      
      setError(null);
      let data: Animal[];
      if (query.length >= 2) {
        data = await apiRequest<Animal[]>(`/animals/search?query=${encodeURIComponent(query)}`);
      } else {
        data = await apiRequest<Animal[]>('/animals/');
      }
      
      setAnimals(data);
      if (query.length === 0) {
        await AsyncStorage.setItem('all_animals_cache', JSON.stringify(data));
      }
    } catch (e: any) {
      if (!hasCachedData) {
        setError(e.message || 'Не удалось загрузить животных');
      }
    } finally {
      setLoading(false);
      setIsSearching(false);
      // Give it a tiny bit of time to render the list before hiding the global overlay
      setTimeout(() => {
        hideLoading();
      }, 500);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (searchQuery.length >= 2) {
        fetchAnimals(searchQuery);
      } else if (searchQuery.length === 0) {
        fetchAnimals();
      }
    }, 200);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const kinds = useMemo(() => {
    const uniqueKinds = new Map<number, any>();
    animals.forEach(a => {
      if (a.kind && a.kind.id) {
        uniqueKinds.set(a.kind.id, a.kind);
      }
    });
    return Array.from(uniqueKinds.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [animals]);

  const zooOptions = useMemo(() => {
    const uniqueZoos = new Map<number, any>();
    animals.forEach(a => {
      if (a.zoo && a.zoo.id) {
        uniqueZoos.set(a.zoo.id, a.zoo);
      }
    });
    if (selectedZoo?.id) {
      uniqueZoos.set(selectedZoo.id, selectedZoo);
    }
    return Array.from(uniqueZoos.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [animals, selectedZoo]);

  const filteredAnimals = useMemo(() => {
    return animals.filter(a => {
      const matchKind = selectedKindId ? a.kind?.id === selectedKindId : true;
      const matchZoo = selectedZooId ? a.zoo?.id === selectedZooId : true;
      return matchKind && matchZoo;
    });
  }, [animals, selectedKindId, selectedZooId]);

  const getAnimalIconUrl = (filename: string | null) => {
    if (!filename) return null;
    return `${API_URL}/uploads/animal_icons/${filename}`;
  };

  

  const renderAnimalItem = ({ item }: { item: Animal }) => {
    const isFav = isFavorite(item.id);
    const kindName = typeof item.kind === 'object' ? item.kind.name : item.kind;

    const toggleFavorite = async () => {
      if (isFav) {
        const removed = await removeFavorite(item.id);
        if (!removed) {
          Alert.alert('Ошибка', 'Не удалось обновить избранное');
        }
      } else {
        const added = await addFavorite(item);
        if (!added) {
          Alert.alert('Ошибка', 'Не удалось обновить избранное');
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
            {!isGuest ? (
              <TouchableOpacity onPress={toggleFavorite} style={styles.favoriteButton}>
                <FontAwesome name={isFav ? "heart" : "heart-o"} size={22} color={isFav ? "#e74c3c" : "#ccc"} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <TabAppBar title="Животные" />
      <View style={styles.topSection}>
        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <FontAwesome name="search" size={18} color="#888" style={styles.searchIcon} />
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder="Поиск животных..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#888"
              {...getEnterNavigationProps({ currentRef: searchInputRef })}
            />
            {isSearching ? (
              <ActivityIndicator size="small" color={Colors.light.tint} style={styles.searchLoaderSmall} />
            ) : searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
                <FontAwesome name="times-circle" size={18} color="#ccc" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <View style={styles.filtersContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            <TouchableOpacity 
              style={[styles.filterChip, selectedKindId === null && styles.filterChipActive]}
              onPress={() => setSelectedKindId(null)}
            >
              <Text style={[styles.filterChipText, selectedKindId === null && styles.filterChipTextActive]}>Все виды</Text>
            </TouchableOpacity>
            {kinds.map(k => (
              <TouchableOpacity 
                key={k.id}
                style={[styles.filterChip, selectedKindId === k.id && styles.filterChipActive]}
                onPress={() => setSelectedKindId(k.id)}
              >
                <Text style={[styles.filterChipText, selectedKindId === k.id && styles.filterChipTextActive]}>{k.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.filterScroll, { paddingTop: 4 }]}>
            <TouchableOpacity 
              style={[styles.filterChip, selectedZooId === null && styles.filterChipActive]}
              onPress={() => setSelectedZooId(null)}
            >
              <Text style={[styles.filterChipText, selectedZooId === null && styles.filterChipTextActive]}>Все зоопарки</Text>
            </TouchableOpacity>
            {zooOptions.map(z => (
              <TouchableOpacity 
                key={z.id}
                style={[styles.filterChip, selectedZooId === z.id && styles.filterChipActive]}
                onPress={() => setSelectedZooId(z.id)}
              >
                <Text style={[styles.filterChipText, selectedZooId === z.id && styles.filterChipTextActive]}>{z.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>


      {loading && animals.length === 0 ? (
        <ActivityIndicator size="large" style={styles.loader} color={Colors.light.tint} />

      ) : error && animals.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => fetchAnimals(searchQuery)}>
            <Text style={styles.retryButtonText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      ) : filteredAnimals.length === 0 && !loading ? (
        <View style={styles.centerContent}>
          <FontAwesome name="search" size={50} color="#eee" style={{ marginBottom: 16 }} />
          <Text style={styles.noResultsText}>Животные не найдены</Text>
          <Text style={styles.noResultsSubText}>Попробуйте изменить фильтры или запрос</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAnimals}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderAnimalItem}
          contentContainerStyle={styles.list}
          style={styles.flatList}
          onRefresh={() => fetchAnimals(searchQuery)}
          refreshing={loading}
          keyboardShouldPersistTaps="handled"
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
    backgroundColor: '#f8f9fa',
  },
  topSection: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  filtersContainer: {
    paddingBottom: 12,
  },
  filterScroll: {
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    borderColor: Colors.light.tint,
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
    fontFamily: 'SNPro-Medium',
  },
  filterChipTextActive: {
    color: Colors.light.tint,
    fontWeight: '700',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    fontFamily: 'SNPro-Regular',
  },
  clearButton: {
    padding: 4,
  },
  searchLoaderSmall: {
    padding: 4,
  },
  noResultsText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  noResultsSubText: {
    fontSize: 14,
    color: '#888',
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
