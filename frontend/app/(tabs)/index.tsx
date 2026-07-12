import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  ScrollView,
  Alert,
  TextInput,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { apiRequest } from '@/api/apiClient';
import { getUploadUrl } from '@/api/media';
import { useFavorites } from '@/context/FavoritesContext';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { isAuthenticated } from '@/api/auth';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { useLoading } from '@/context/LoadingContext';
import { useZooSelection } from '@/context/ZooSelectionContext';

import { FadeInContent } from '@/components/FadeInContent';
import { TabAppBar } from '@/components/TabAppBar';
import { Animal } from '@/types/animal';
import { getEnterNavigationProps } from '@/utils/inputNavigation';
import { getCachedAnimalsForZoo, saveCachedAnimalsForZoo } from '@/utils/offlineAnimalCache';
import { ALL_ZOOS_ID } from '@/utils/zooSelection';


const ANDROID_NO_RIPPLE = { color: 'transparent' };
const TAB_LIST_BOTTOM_PADDING = 112;

type QuietPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  iosActiveOpacity?: number;
};

const QuietPressable: React.FC<QuietPressableProps> = ({
  style,
  iosActiveOpacity = 0.7,
  disabled,
  ...props
}) => (
  <Pressable
    {...props}
    disabled={disabled}
    android_ripple={Platform.OS === 'android' ? ANDROID_NO_RIPPLE : undefined}
    style={({ pressed }) => [
      style,
      Platform.OS === 'ios' && pressed && !disabled ? { opacity: iosActiveOpacity } : null,
    ]}
  />
);


export default function AnimalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isFavorite, addFavorite, removeFavorite, refreshFavorites, isGuest } = useFavorites();
  const { hideLoading } = useLoading();
  const { selectedZoo, loading: isZooSelectionLoading } = useZooSelection();
  const selectedZooId = selectedZoo?.id ?? null;


  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const searchInputRef = useRef<TextInput>(null);
  const animalsRequestIdRef = useRef(0);

  const [selectedKindId, setSelectedKindId] = useState<number | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const isAllZoosSelected = selectedZooId === ALL_ZOOS_ID;

  const handleChangeZoo = () => {
    router.push({
      pathname: '/select-zoo',
      params: { returnTo: 'animals' },
    });
  };

  useEffect(() => {
    animalsRequestIdRef.current += 1;
    setSelectedKindId(null);
    setAnimals([]);
    setError(null);
    if (selectedZooId !== null) {
      setLoading(true);
    }
  }, [selectedZooId]);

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
      setAuthChecked(true);
    }
  };

  const fetchAnimals = async (
    query = '',
    options: { forceRefresh?: boolean } = {}
  ) => {
    const requestId = animalsRequestIdRef.current + 1;
    animalsRequestIdRef.current = requestId;
    const isCurrentRequest = () => requestId === animalsRequestIdRef.current;
    const activeZooId = selectedZoo?.id ?? null;
    const shouldLoadAllZoos = activeZooId === ALL_ZOOS_ID;
    const forceRefresh = options.forceRefresh === true;
    let hasCachedData = false;

    try {
      if (activeZooId === null) {
        if (isCurrentRequest()) {
          setAnimals([]);
          setLoading(false);
        }
        return;
      }

      if (query.length === 0 && !forceRefresh) {
        const offlineAnimals = shouldLoadAllZoos
          ? []
          : await getCachedAnimalsForZoo(activeZooId).catch(() => []);
        const cacheKey = shouldLoadAllZoos
          ? 'animals_cache_all_zoos'
          : `animals_cache_zoo_${activeZooId}`;

        if (!isCurrentRequest()) {
          return;
        }

        if (offlineAnimals.length > 0) {
          setAnimals(offlineAnimals);
          hasCachedData = true;
          setError(null);
          setLoading(false);

          if (!shouldLoadAllZoos) {
            return;
          }
        } else {
          const cached = await AsyncStorage.getItem(cacheKey);

          if (!isCurrentRequest()) {
            return;
          }

          if (cached) {
            setAnimals(JSON.parse(cached));
            hasCachedData = true;
            setLoading(false);
          } else {
            setLoading(true);
          }
        }
      } else {
        setIsSearching(true);
      }

      if (!isCurrentRequest()) {
        return;
      }
      
      setError(null);
      let data: Animal[];
      if (query.length >= 2) {
        data = await apiRequest<Animal[]>(`/animals/search?query=${encodeURIComponent(query)}`);
        if (!shouldLoadAllZoos) {
          data = data.filter((animal) => (animal.zoo?.id ?? animal.zoo_id) === activeZooId);
        }
      } else {
        data = await apiRequest<Animal[]>(
          shouldLoadAllZoos ? '/animals/' : `/animals/?zoo_id=${activeZooId}`
        );
      }

      if (!isCurrentRequest()) {
        return;
      }
      
      setAnimals(data);
      if (query.length === 0) {
        if (shouldLoadAllZoos) {
          await AsyncStorage.setItem('animals_cache_all_zoos', JSON.stringify(data));
        } else {
          await saveCachedAnimalsForZoo(activeZooId, data);
        }
      }
    } catch (e: any) {
      if (isCurrentRequest() && !hasCachedData) {
        setError(e.message || 'Не удалось загрузить животных');
      }
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
        setIsSearching(false);
        // Give it a tiny bit of time to render the list before hiding the global overlay
        setTimeout(() => {
          hideLoading();
        }, 500);
      }
    }
  };

  useEffect(() => {
    if (!authChecked || isZooSelectionLoading) {
      return;
    }

    const delayDebounceFn = setTimeout(() => {
      if (searchQuery.length >= 2) {
        fetchAnimals(searchQuery);
      } else if (searchQuery.length === 0) {
        fetchAnimals();
      }
    }, 200);

    return () => clearTimeout(delayDebounceFn);
  }, [authChecked, isZooSelectionLoading, searchQuery, selectedZooId]);

  const zooAnimals = useMemo(() => {
    if (selectedZooId === null) {
      return [];
    }

    if (isAllZoosSelected) {
      return animals;
    }

    return animals.filter((animal) => (animal.zoo?.id ?? animal.zoo_id) === selectedZooId);
  }, [animals, isAllZoosSelected, selectedZooId]);

  const kinds = useMemo(() => {
    const uniqueKinds = new Map<number, any>();
    zooAnimals.forEach(a => {
      if (a.kind && a.kind.id) {
        uniqueKinds.set(a.kind.id, a.kind);
      }
    });
    return Array.from(uniqueKinds.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [zooAnimals]);

  const filteredAnimals = useMemo(() => {
    return zooAnimals.filter(a => {
      const matchKind = selectedKindId ? a.kind?.id === selectedKindId : true;
      return matchKind;
    });
  }, [zooAnimals, selectedKindId]);
  const animalResultsAnimationKey = [
    selectedZooId ?? 'none',
    selectedKindId ?? 'all',
    searchQuery,
    filteredAnimals.length,
  ].join(':');

  const getAnimalIconUrl = (filename: string | null) => {
    return getUploadUrl(filename, 'animal_icons');
  };

  const openAnimalDetails = (animal: Animal) => {
    router.push({
      pathname: '/animal/[id]',
      params: {
        id: animal.id.toString(),
        animalData: JSON.stringify(animal),
      },
    });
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
      <QuietPressable onPress={() => openAnimalDetails(item)} iosActiveOpacity={0.7}>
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
              <QuietPressable
                accessibilityRole="button"
                accessibilityLabel={isFav ? 'Убрать из избранного' : 'Добавить в избранное'}
                iosActiveOpacity={0.75}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={(event) => {
                  event.stopPropagation();
                  toggleFavorite();
                }}
                style={[styles.favoriteButton, isFav && styles.favoriteButtonActive]}
              >
                <FontAwesome name={isFav ? "heart" : "heart-o"} size={22} color={isFav ? "#e74c3c" : "#C9CDD2"} />
              </QuietPressable>
            ) : null}
          </View>
        </View>
      </QuietPressable>
    );
  };

  return (
    <View style={styles.container}>
      <TabAppBar
        title="Животные"
        right={(
          <QuietPressable
            style={styles.selectedZooButton}
            onPress={handleChangeZoo}
            iosActiveOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Сменить зоопарк"
          >
            <FontAwesome name="map-marker" size={13} color={Colors.light.tint} />
            <Text style={styles.selectedZooButtonText} numberOfLines={1}>
              {selectedZoo?.name ?? 'Зоопарк'}
            </Text>
          </QuietPressable>
        )}
      />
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
              <QuietPressable onPress={() => setSearchQuery('')} style={styles.clearButton}>
                <FontAwesome name="times-circle" size={18} color="#ccc" />
              </QuietPressable>
            ) : null}
          </View>
        </View>

        <View style={styles.filtersContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            <QuietPressable
              style={[styles.filterChip, selectedKindId === null && styles.filterChipActive]}
              onPress={() => setSelectedKindId(null)}
            >
              <Text style={[styles.filterChipText, selectedKindId === null && styles.filterChipTextActive]}>Все виды</Text>
            </QuietPressable>
            {kinds.map(k => (
              <QuietPressable
                key={k.id}
                style={[styles.filterChip, selectedKindId === k.id && styles.filterChipActive]}
                onPress={() => setSelectedKindId(k.id)}
              >
                <Text style={[styles.filterChipText, selectedKindId === k.id && styles.filterChipTextActive]}>{k.name}</Text>
              </QuietPressable>
            ))}
          </ScrollView>

        </View>
      </View>


      {loading && animals.length === 0 ? (
        <ActivityIndicator size="large" style={styles.loader} color={Colors.light.tint} />

      ) : error && animals.length === 0 ? (
        <FadeInContent triggerKey={`error:${animalResultsAnimationKey}`}>
          <View style={styles.centerContent}>
            <Text style={styles.errorText}>{error}</Text>
            <QuietPressable
              style={styles.retryButton}
              onPress={() => fetchAnimals(searchQuery, { forceRefresh: true })}
            >
              <Text style={styles.retryButtonText}>Повторить</Text>
            </QuietPressable>
          </View>
        </FadeInContent>
      ) : filteredAnimals.length === 0 && !loading ? (
        <FadeInContent triggerKey={`empty:${animalResultsAnimationKey}`}>
          <View style={styles.centerContent}>
            <FontAwesome name="search" size={50} color="#eee" style={{ marginBottom: 16 }} />
            <Text style={styles.noResultsText}>Животные не найдены</Text>
            <Text style={styles.noResultsSubText}>Попробуйте изменить вид, запрос или зоопарк</Text>
          </View>
        </FadeInContent>
      ) : (
        <FadeInContent triggerKey={`list:${animalResultsAnimationKey}`}>
          <FlatList
            data={filteredAnimals}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderAnimalItem}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: TAB_LIST_BOTTOM_PADDING + insets.bottom },
            ]}
            style={styles.flatList}
            onRefresh={() => fetchAnimals(searchQuery, { forceRefresh: true })}
            refreshing={loading}
            keyboardShouldPersistTaps="handled"
          />
        </FadeInContent>
      )}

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
    fontFamily: 'SNPro-SemiBold',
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
  selectedZooButton: {
    minHeight: 30,
    maxWidth: 132,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(45, 183, 68, 0.1)',
    borderColor: 'rgba(45, 183, 68, 0.22)',
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 8,
  },
  selectedZooButtonText: {
    maxWidth: 96,
    marginLeft: 5,
    color: Colors.light.tint,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'SNPro-SemiBold',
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
    fontFamily: 'SNPro-SemiBold',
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
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    marginLeft: 6,
    alignSelf: 'center',
  },
  favoriteButtonActive: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)',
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
