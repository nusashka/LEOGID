import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  ListRenderItemInfo,
  Platform,
  Pressable,
  StyleSheet,
  StatusBar,
  Text,
  TextInput,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { apiRequest } from '@/api/apiClient';
import { getUploadUrl } from '@/api/media';
import { FadeInContent } from '@/components/FadeInContent';
import { TabAppBar } from '@/components/TabAppBar';
import { OfflineVisitLink } from '@/components/OfflineVisitLink';
import Colors from '@/constants/Colors';
import { useFavorites } from '@/context/FavoritesContext';
import { useZooSelection } from '@/context/ZooSelectionContext';
import type { Classifier, Zoo } from '@/types/animal';
import { getEnterNavigationProps } from '@/utils/inputNavigation';
import { ALL_ZOOS_ID, ALL_ZOOS_SELECTION } from '@/utils/zooSelection';

type ZooPickerMode = 'browse' | 'select';

interface ZooPickerProps {
  mode: ZooPickerMode;
  title?: string;
  selectedZoo?: Zoo | null;
  onConfirmSelection?: (zoo: Zoo) => Promise<void> | void;
  onOpenZoo?: (zoo: Zoo) => void;
}

const ZOOS_CACHE_KEY = 'zoos_cache';
const MAX_DESCRIPTION_LENGTH = 100;
const EARTH_RADIUS_KM = 6371;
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

type Coordinates = {
  latitude: number;
  longitude: number;
};

function parseCoordinate(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string' && value.trim().length > 0) {
    const parsedValue = Number(value);
    return Number.isFinite(parsedValue) ? parsedValue : null;
  }

  return null;
}

function getCoordinates(
  latitude: number | string | null | undefined,
  longitude: number | string | null | undefined
): Coordinates | null {
  const parsedLatitude = parseCoordinate(latitude);
  const parsedLongitude = parseCoordinate(longitude);

  if (
    parsedLatitude === null
    || parsedLongitude === null
    || parsedLatitude < -90
    || parsedLatitude > 90
    || parsedLongitude < -180
    || parsedLongitude > 180
  ) {
    return null;
  }

  return {
    latitude: parsedLatitude,
    longitude: parsedLongitude,
  };
}

function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const latitudeDelta = degreesToRadians(to.latitude - from.latitude);
  const longitudeDelta = degreesToRadians(to.longitude - from.longitude);
  const fromLatitude = degreesToRadians(from.latitude);
  const toLatitude = degreesToRadians(to.latitude);

  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').trim();
}

function sameCity(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = normalizeText(a);
  const right = normalizeText(b);
  return left.length > 0 && left === right;
}

function compareZoosByCityAndName(a: Zoo, b: Zoo, detectedCity: string | null): number {
  const aCityScore = sameCity(a.city?.name, detectedCity) ? 0 : 1;
  const bCityScore = sameCity(b.city?.name, detectedCity) ? 0 : 1;

  if (aCityScore !== bCityScore) {
    return aCityScore - bCityScore;
  }

  return a.name.localeCompare(b.name, 'ru');
}

function truncateDescription(text: string | null | undefined): string {
  if (!text) {
    return '';
  }

  if (text.length <= MAX_DESCRIPTION_LENGTH) {
    return text;
  }

  return `${text.slice(0, MAX_DESCRIPTION_LENGTH)}…`;
}

export const ZooPicker: React.FC<ZooPickerProps> = ({
  mode,
  title = mode === 'select' ? 'Выберите зоопарк' : 'Зоопарки',
  selectedZoo,
  onConfirmSelection,
  onOpenZoo,
}) => {
  const insets = useSafeAreaInsets();
  const {
    selectedZoo: contextSelectedZoo,
    userLocation,
    locationStatus,
    selectZoo,
    requestUserLocation,
  } = useZooSelection();
  const {
    addFavoriteZoo,
    removeFavoriteZoo,
    isFavoriteZoo,
    refreshFavorites,
    isGuest,
  } = useFavorites();
  const activeSelectedZoo = selectedZoo !== undefined ? selectedZoo : contextSelectedZoo;
  const [zoos, setZoos] = useState<Zoo[]>([]);
  const [draftZoo, setDraftZoo] = useState<Zoo | null>(activeSelectedZoo ?? null);
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [manualCityPickerVisible, setManualCityPickerVisible] = useState(false);
  const [confirmedCityName, setConfirmedCityName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [selectingZooId, setSelectingZooId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchInputRef = useRef<TextInput>(null);
  const requestedLocationRef = useRef(false);

  useEffect(() => {
    if (mode === 'select') {
      setDraftZoo(activeSelectedZoo ?? null);
    }
  }, [activeSelectedZoo?.id, mode]);

  useEffect(() => {
    if (requestedLocationRef.current) {
      return;
    }

    requestedLocationRef.current = true;
    requestUserLocation().catch(() => undefined);
  }, [requestUserLocation]);

  const fetchZoos = useCallback(async () => {
    let hasCachedData = false;

    try {
      const cached = await AsyncStorage.getItem(ZOOS_CACHE_KEY);
      if (cached) {
        setZoos(JSON.parse(cached));
        hasCachedData = true;
        setLoading(false);
      } else {
        setLoading(true);
      }

      setError(null);
      const data = await apiRequest<Zoo[]>('/zoo/');
      setZoos(data);
      await AsyncStorage.setItem(ZOOS_CACHE_KEY, JSON.stringify(data));
    } catch (e: any) {
      if (!hasCachedData) {
        setError(e.message || 'Не удалось загрузить зоопарки');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZoos();
  }, [fetchZoos]);

  useFocusEffect(
    useCallback(() => {
      if (mode === 'browse') {
        refreshFavorites();
      }
    }, [mode, refreshFavorites])
  );

  const cities = useMemo(() => {
    const uniqueCities = new Map<number, Classifier>();
    zoos.forEach((zoo) => {
      if (zoo.city?.id) {
        uniqueCities.set(zoo.city.id, zoo.city);
      }
    });

    return Array.from(uniqueCities.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [zoos]);

  const filteredZoos = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);
    const detectedCity = userLocation?.city ?? null;
    const userCoordinates = getCoordinates(userLocation?.latitude, userLocation?.longitude);

    return zoos
      .filter((zoo) => {
        const matchesCity = selectedCityId ? zoo.city?.id === selectedCityId : true;
        const matchesQuery = normalizedQuery.length === 0
          || normalizeText(zoo.name).includes(normalizedQuery)
          || normalizeText(zoo.city?.name).includes(normalizedQuery)
          || normalizeText(zoo.description).includes(normalizedQuery);

        return matchesCity && matchesQuery;
      })
      .sort((a, b) => {
        if (userCoordinates) {
          const aCoordinates = getCoordinates(a.latitude, a.longitude);
          const bCoordinates = getCoordinates(b.latitude, b.longitude);

          if (aCoordinates && bCoordinates) {
            const distanceDifference = calculateDistanceKm(userCoordinates, aCoordinates)
              - calculateDistanceKm(userCoordinates, bCoordinates);

            if (Math.abs(distanceDifference) > 0.001) {
              return distanceDifference;
            }
          }

          if (aCoordinates || bCoordinates) {
            return aCoordinates ? -1 : 1;
          }
        }

        return compareZoosByCityAndName(a, b, detectedCity);
      });
  }, [
    searchQuery,
    selectedCityId,
    userLocation?.city,
    userLocation?.latitude,
    userLocation?.longitude,
    zoos,
  ]);

  const detectedCityOption = useMemo(() => {
    if (!userLocation?.city) {
      return null;
    }

    return cities.find((city) => sameCity(city.name, userLocation.city)) ?? null;
  }, [cities, userLocation?.city]);

  const selectedCity = useMemo(() => {
    if (!selectedCityId) {
      return null;
    }

    return cities.find((city) => city.id === selectedCityId) ?? null;
  }, [cities, selectedCityId]);

  const getZooIconUrl = (zoo: Zoo) => {
    return getUploadUrl(zoo.icon_url || zoo.icon_filepath, 'zoo_icons');
  };

  const handlePressZoo = (zoo: Zoo) => {
    Keyboard.dismiss();

    if (mode === 'select') {
      setDraftZoo(zoo);
      return;
    }

    onOpenZoo?.(zoo);
  };

  const handleToggleFavoriteZoo = async (zoo: Zoo) => {
    const favorite = isFavoriteZoo(zoo.id);
    const success = favorite
      ? await removeFavoriteZoo(zoo.id)
      : await addFavoriteZoo(zoo);

    if (!success) {
      Alert.alert('Ошибка', 'Не удалось обновить избранное');
    }
  };

  const handleSelectBrowseZoo = async (zoo: Zoo, event: GestureResponderEvent) => {
    event.stopPropagation();

    if (activeSelectedZoo?.id === zoo.id || selectingZooId !== null) {
      return;
    }

    setSelectingZooId(zoo.id);
    try {
      await selectZoo(zoo);
    } catch {
      Alert.alert('Ошибка', 'Не удалось выбрать зоопарк');
    } finally {
      setSelectingZooId(null);
    }
  };

  const handleConfirm = async () => {
    if (!draftZoo || confirming) {
      return;
    }

    setConfirming(true);
    try {
      await onConfirmSelection?.(draftZoo);
    } finally {
      setConfirming(false);
    }
  };

  const handleConfirmDetectedCity = () => {
    Keyboard.dismiss();
    setSelectedCityId(detectedCityOption?.id ?? null);
    setConfirmedCityName(detectedCityOption?.name ?? userLocation?.city ?? null);
    setManualCityPickerVisible(false);
  };

  const handleShowManualCityPicker = () => {
    Keyboard.dismiss();
    setManualCityPickerVisible(true);
    setConfirmedCityName(null);
  };

  const handleSelectManualCity = (city: Classifier) => {
    Keyboard.dismiss();
    setSelectedCityId(city.id);
    setConfirmedCityName(city.name);
    setManualCityPickerVisible(false);
  };

  const handleUseAllCities = () => {
    Keyboard.dismiss();
    setSelectedCityId(null);
    setConfirmedCityName('Все города');
    setManualCityPickerVisible(false);
  };

  const handleDetectCityAgain = () => {
    Keyboard.dismiss();
    requestUserLocation({ force: true }).catch(() => undefined);
  };

  const activeZooId = mode === 'select' ? draftZoo?.id : activeSelectedZoo?.id;
  const buttonDisabled = !draftZoo || confirming;
  const zooResultsAnimationKey = [
    mode,
    selectedCityId ?? 'all',
    searchQuery,
    filteredZoos.length,
  ].join(':');

  const renderSearch = () => (
    <View style={styles.searchWrapper}>
      <FontAwesome name="search" size={15} color={Colors.light.tint} style={styles.searchIcon} />
      <TextInput
        ref={searchInputRef}
        style={styles.searchInput}
        placeholder="Поиск"
        placeholderTextColor="#9D9D9D"
        value={searchQuery}
        onChangeText={setSearchQuery}
        returnKeyType="search"
        {...getEnterNavigationProps({ currentRef: searchInputRef })}
      />
      {searchQuery.length > 0 ? (
        <QuietPressable
          onPress={() => setSearchQuery('')}
          style={styles.clearButton}
        >
          <FontAwesome name="times-circle" size={17} color="#C9CDD2" />
        </QuietPressable>
      ) : null}
    </View>
  );

  const renderCityFilters = () => {
    if (mode !== 'browse') {
      return null;
    }

    return (
      <FlatList
        horizontal
        data={cities}
        keyExtractor={(item) => item.id.toString()}
        showsHorizontalScrollIndicator={false}
        style={styles.filterList}
        contentContainerStyle={styles.filterScroll}
        ListHeaderComponent={(
          <QuietPressable
            style={[styles.filterChip, selectedCityId === null && styles.filterChipActive]}
            onPress={() => setSelectedCityId(null)}
          >
            <Text style={[styles.filterChipText, selectedCityId === null && styles.filterChipTextActive]}>
              Все города
            </Text>
          </QuietPressable>
        )}
        renderItem={({ item }) => (
          <QuietPressable
            style={[styles.filterChip, selectedCityId === item.id && styles.filterChipActive]}
            onPress={() => setSelectedCityId(item.id)}
          >
            <Text style={[styles.filterChipText, selectedCityId === item.id && styles.filterChipTextActive]}>
              {item.name}
            </Text>
          </QuietPressable>
        )}
      />
    );
  };

  const renderCityPrompt = () => {
    if (mode !== 'select') {
      return null;
    }

    const resolvedCityName = selectedCity?.name ?? confirmedCityName;

    if (resolvedCityName && !manualCityPickerVisible) {
      return (
        <View style={styles.cityPrompt}>
          <View style={styles.cityPromptTextBlock}>
            <Text style={styles.cityPromptLabel}>Город</Text>
            <Text style={styles.cityPromptText} numberOfLines={1}>{resolvedCityName}</Text>
          </View>
          <QuietPressable
            style={styles.cityGhostButton}
            onPress={handleShowManualCityPicker}
          >
            <Text style={styles.cityGhostButtonText}>Изменить</Text>
          </QuietPressable>
        </View>
      );
    }

    if (manualCityPickerVisible) {
      return (
        <View style={styles.manualCityBlock}>
          <View style={styles.manualCityHeader}>
            <Text style={styles.cityPromptText}>Выберите город</Text>
            <QuietPressable
              onPress={handleUseAllCities}
              style={styles.cityTextButton}
            >
              <Text style={styles.cityTextButtonText}>Все</Text>
            </QuietPressable>
          </View>
          <FlatList
            horizontal
            data={cities}
            keyExtractor={(item) => item.id.toString()}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.manualCityList}
            renderItem={({ item }) => (
              <QuietPressable
                style={[
                  styles.manualCityChip,
                  selectedCityId === item.id && styles.manualCityChipActive,
                ]}
                onPress={() => handleSelectManualCity(item)}
              >
                <Text
                  style={[
                    styles.manualCityChipText,
                    selectedCityId === item.id && styles.manualCityChipTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
              </QuietPressable>
            )}
          />
        </View>
      );
    }

    if (locationStatus === 'requesting') {
      return (
        <View style={styles.cityPrompt}>
          <ActivityIndicator size="small" color={Colors.light.tint} />
          <Text style={[styles.cityPromptText, styles.cityPromptLoadingText]}>
            Определяем ваш город...
          </Text>
        </View>
      );
    }

    if (userLocation?.city) {
      return (
        <View style={styles.cityPrompt}>
          <View style={styles.cityPromptTextBlock}>
            <Text style={styles.cityPromptLabel}>Ваш город?</Text>
            <Text style={styles.cityPromptText} numberOfLines={1}>{userLocation.city}</Text>
          </View>
          <View style={styles.cityPromptActions}>
            <QuietPressable
              style={styles.cityAcceptButton}
              onPress={handleConfirmDetectedCity}
            >
              <Text style={styles.cityAcceptButtonText}>Да</Text>
            </QuietPressable>
            <QuietPressable
              style={styles.cityGhostButton}
              onPress={handleShowManualCityPicker}
            >
              <Text style={styles.cityGhostButtonText}>Выбрать</Text>
            </QuietPressable>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.cityPrompt}>
        <View style={styles.cityPromptTextBlock}>
          <Text style={styles.cityPromptLabel}>Ваш город?</Text>
          <Text style={styles.cityPromptHint}>Определим по геопозиции или выберите вручную</Text>
        </View>
        <View style={styles.cityPromptActions}>
          <QuietPressable
            style={styles.cityAcceptButton}
            onPress={handleDetectCityAgain}
          >
            <Text style={styles.cityAcceptButtonText}>Определить</Text>
          </QuietPressable>
          <QuietPressable
            style={styles.cityGhostButton}
            onPress={handleShowManualCityPicker}
          >
            <Text style={styles.cityGhostButtonText}>Выбрать</Text>
          </QuietPressable>
        </View>
      </View>
    );
  };

  const renderHeader = () => (
    <View style={[styles.header, mode === 'select' && styles.selectionHeader]}>
      {mode === 'select' ? (
        <Text style={styles.selectionTitle}>{title}</Text>
      ) : null}
      {renderCityPrompt()}
      {renderSearch()}
      {renderCityFilters()}
    </View>
  );

  const renderAllZoosSelection = () => {
    if (mode !== 'select') {
      return null;
    }

    const isSelected = activeZooId === ALL_ZOOS_ID;

    return (
      <QuietPressable
        onPress={() => handlePressZoo(ALL_ZOOS_SELECTION)}
        iosActiveOpacity={0.78}
      >
        <View style={[styles.card, styles.selectionCard, isSelected && styles.cardSelected]}>
          <View style={styles.cardRow}>
            <View style={[styles.zooIcon, styles.allZoosIcon]}>
              <FontAwesome name="globe" size={42} color={Colors.light.tint} />
            </View>

            <View style={styles.cardInfo}>
              <Text style={styles.zooName} numberOfLines={2}>{ALL_ZOOS_SELECTION.name}</Text>
              <View style={styles.cityBadge}>
                <FontAwesome name="map-marker" size={10} color={Colors.light.tint} />
                <Text style={styles.cityBadgeText} numberOfLines={1}>
                  Без фильтра по зоопарку
                </Text>
              </View>
            </View>

            <View style={[styles.selectControl, isSelected && styles.selectControlActive]}>
              {isSelected ? (
                <FontAwesome name="check" size={15} color="#fff" />
              ) : null}
            </View>
          </View>
        </View>
      </QuietPressable>
    );
  };

  const renderZooItem = ({ item }: ListRenderItemInfo<Zoo>) => {
    const isSelected = activeZooId === item.id;
    const iconUrl = getZooIconUrl(item);
    const favorite = isFavoriteZoo(item.id);

    return (
      <QuietPressable
        onPress={() => handlePressZoo(item)}
        iosActiveOpacity={0.78}
      >
        <View style={[styles.card, mode === 'select' && styles.selectionCard, isSelected && styles.cardSelected]}>
          <View style={styles.cardRow}>
            {iconUrl ? (
              <Image source={{ uri: iconUrl }} style={[styles.zooIcon, mode === 'browse' && styles.browseZooIcon]} />
            ) : (
              <View style={[styles.zooIcon, mode === 'browse' && styles.browseZooIcon, styles.iconPlaceholder]} />
            )}

            <View style={styles.cardInfo}>
              <Text style={styles.zooName} numberOfLines={2}>{item.name}</Text>
              <View style={styles.cityBadge}>
                <FontAwesome name="location-arrow" size={10} color={Colors.light.tint} />
                <Text style={styles.cityBadgeText} numberOfLines={1}>{item.city?.name || 'Город не указан'}</Text>
              </View>
              {mode === 'browse' && item.description ? (
                <Text style={styles.zooDescription} numberOfLines={2}>
                  {truncateDescription(item.description)}
                </Text>
              ) : null}
            </View>

            {mode === 'select' ? (
              <View style={[styles.selectControl, isSelected && styles.selectControlActive]}>
                {isSelected ? (
                  <FontAwesome name="check" size={15} color="#fff" />
                ) : null}
              </View>
            ) : (
              <View style={styles.browseActions}>
                {isSelected ? (
                  <View style={styles.currentBadge}>
                    <Text style={styles.currentBadgeText}>Выбран</Text>
                  </View>
                ) : null}
                {!isGuest ? (
                  <QuietPressable
                    accessibilityRole="button"
                    accessibilityLabel={favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                    iosActiveOpacity={0.75}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    onPress={(event) => {
                      event.stopPropagation();
                      handleToggleFavoriteZoo(item);
                    }}
                    style={[styles.zooFavoriteButton, favorite && styles.zooFavoriteButtonActive]}
                  >
                    <FontAwesome
                      name={favorite ? 'heart' : 'heart-o'}
                      size={22}
                      color={favorite ? '#e74c3c' : '#C9CDD2'}
                    />
                  </QuietPressable>
                ) : null}
              </View>
            )}
          </View>
          {mode === 'browse' ? (
            <QuietPressable
              accessibilityRole="button"
              accessibilityLabel={isSelected ? 'Этот зоопарк выбран' : 'Выбрать этот зоопарк'}
              iosActiveOpacity={0.8}
              onPress={(event) => handleSelectBrowseZoo(item, event)}
              style={[
                styles.selectZooButton,
                isSelected && styles.selectZooButtonSelected,
              ]}
            >
              {selectingZooId === item.id ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text
                  style={[
                    styles.selectZooButtonText,
                    isSelected && styles.selectZooButtonTextSelected,
                  ]}
                >
                  {isSelected ? 'Этот зоопарк выбран' : 'Выбрать этот зоопарк'}
                </Text>
              )}
            </QuietPressable>
          ) : null}
        </View>
      </QuietPressable>
    );
  };

  const renderContent = () => {
    if (loading && zoos.length === 0) {
      return <ActivityIndicator size="large" style={styles.loader} color={Colors.light.tint} />;
    }

    if (error && zoos.length === 0) {
      return (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error}</Text>
          <QuietPressable
            style={styles.retryButton}
            onPress={fetchZoos}
          >
            <Text style={styles.retryButtonText}>Повторить</Text>
          </QuietPressable>
        </View>
      );
    }

    if (filteredZoos.length === 0 && mode !== 'select') {
      return (
        <View style={styles.centerContent}>
          <Text style={styles.emptyText}>Зоопарков не найдено</Text>
        </View>
      );
    }

    const zooList = (
      <FlatList
        data={filteredZoos}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderZooItem}
        ListHeaderComponent={renderAllZoosSelection}
        contentContainerStyle={[
          styles.list,
          mode === 'browse' && { paddingBottom: TAB_LIST_BOTTOM_PADDING + insets.bottom },
          mode === 'select' && { paddingBottom: 132 + insets.bottom },
        ]}
        style={styles.flatList}
        onRefresh={fetchZoos}
        refreshing={loading}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    );

    if (mode !== 'browse') {
      return zooList;
    }

    return (
      <FadeInContent triggerKey={zooResultsAnimationKey}>
        {zooList}
      </FadeInContent>
    );
  };

  return (
    <View style={styles.container}>
      {mode === 'browse' ? <TabAppBar title={title} right={<OfflineVisitLink iconOnly />} /> : null}
      {renderHeader()}
      {renderContent()}

      {mode === 'select' ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Text style={styles.footerHint}>Выбор можно изменить в настройках</Text>
          <QuietPressable
            style={[styles.continueButton, buttonDisabled && styles.continueButtonDisabled]}
            onPress={handleConfirm}
            disabled={buttonDisabled}
            iosActiveOpacity={0.8}
          >
            {confirming ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.continueButtonText}>Продолжить</Text>
            )}
          </QuietPressable>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  selectionHeader: {
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 40) + 20 : 80,
    paddingBottom: 12,
  },
  selectionTitle: {
    color: '#000',
    fontFamily: 'SNPro-Bold',
    fontSize: 30,
    lineHeight: 36,
    marginBottom: 14,
  },
  cityPrompt: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#F6F7F8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  cityPromptTextBlock: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  cityPromptLabel: {
    color: '#8B8B8B',
    fontFamily: 'SNPro-Medium',
    fontSize: 12,
    marginBottom: 2,
  },
  cityPromptText: {
    color: '#111',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  cityPromptHint: {
    color: '#8B8B8B',
    fontFamily: 'SNPro-Regular',
    fontSize: 13,
    lineHeight: 17,
  },
  cityPromptLoadingText: {
    flex: 1,
    marginLeft: 10,
  },
  cityPromptActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cityAcceptButton: {
    minHeight: 34,
    borderRadius: 10,
    backgroundColor: Colors.light.tint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  cityAcceptButtonText: {
    color: '#fff',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 13,
  },
  cityGhostButton: {
    minHeight: 34,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  cityGhostButtonText: {
    color: Colors.light.tint,
    fontFamily: 'SNPro-SemiBold',
    fontSize: 13,
  },
  cityTextButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cityTextButtonText: {
    color: Colors.light.tint,
    fontFamily: 'SNPro-SemiBold',
    fontSize: 13,
  },
  manualCityBlock: {
    borderRadius: 14,
    backgroundColor: '#F6F7F8',
    paddingTop: 10,
    paddingBottom: 8,
    marginBottom: 10,
  },
  manualCityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  manualCityList: {
    paddingHorizontal: 8,
    paddingRight: 12,
  },
  manualCityChip: {
    maxWidth: 180,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 4,
  },
  manualCityChipActive: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    borderColor: Colors.light.tint,
  },
  manualCityChipText: {
    color: '#6F6F6F',
    fontFamily: 'SNPro-Medium',
    fontSize: 13,
  },
  manualCityChipTextActive: {
    color: Colors.light.tint,
    fontFamily: 'SNPro-SemiBold',
  },
  searchWrapper: {
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F1F1',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#111',
    fontFamily: 'SNPro-Regular',
    fontSize: 15,
    paddingVertical: 0,
  },
  clearButton: {
    padding: 4,
  },
  filterList: {
    marginHorizontal: -16,
  },
  filterScroll: {
    paddingTop: 12,
    paddingLeft: 16,
    paddingRight: 16,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    borderColor: Colors.light.tint,
  },
  filterChipText: {
    color: '#666',
    fontFamily: 'SNPro-Medium',
    fontSize: 14,
  },
  filterChipTextActive: {
    color: Colors.light.tint,
    fontFamily: 'SNPro-SemiBold',
  },
  flatList: {
    flex: 1,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.1)',
    marginBottom: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  selectionCard: {
    minHeight: 138,
  },
  cardSelected: {
    borderColor: Colors.light.tint,
    borderWidth: 1.5,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  zooIcon: {
    width: 112,
    height: 112,
    borderRadius: 12,
    marginRight: 22,
  },
  browseZooIcon: {
    width: 70,
    height: 70,
    borderRadius: 14,
    marginRight: 16,
  },
  iconPlaceholder: {
    backgroundColor: '#D9D9D9',
  },
  allZoosIcon: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  zooName: {
    color: '#000',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 10,
  },
  cityBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F2',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cityBadgeText: {
    color: '#8B8B8B',
    fontFamily: 'SNPro-Medium',
    fontSize: 12,
    marginLeft: 5,
    flexShrink: 1,
  },
  zooDescription: {
    color: '#555',
    fontFamily: 'SNPro-Regular',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  selectControl: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  selectControlActive: {
    backgroundColor: Colors.light.tint,
    borderColor: Colors.light.tint,
  },
  browseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  zooFavoriteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    marginLeft: 6,
  },
  zooFavoriteButtonActive: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)',
  },
  currentBadge: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 8,
  },
  currentBadgeText: {
    color: Colors.light.tint,
    fontFamily: 'SNPro-SemiBold',
    fontSize: 12,
  },
  selectZooButton: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 14,
  },
  selectZooButtonSelected: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
  },
  selectZooButtonText: {
    color: '#fff',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 14,
    textAlign: 'center',
  },
  selectZooButtonTextSelected: {
    color: Colors.light.tint,
  },
  loader: {
    marginTop: 44,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    color: '#DC3545',
    fontFamily: 'SNPro-Regular',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: Colors.light.tint,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 15,
  },
  emptyText: {
    color: '#888',
    fontFamily: 'SNPro-Regular',
    fontSize: 16,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  footerHint: {
    color: '#D1D1D1',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 34,
  },
  continueButton: {
    height: 60,
    borderRadius: 14,
    backgroundColor: Colors.light.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButtonDisabled: {
    opacity: 0.55,
  },
  continueButtonText: {
    color: '#fff',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 16,
  },
});
