import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    Image,
    NativeScrollEvent,
    NativeSyntheticEvent,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    FlatList,
    ActivityIndicator,
    Platform,
    Pressable,
    Alert,
    useWindowDimensions,
    View as NativeView,
    type PressableProps,
    type StyleProp,
    type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, Stack, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text, View } from '@/components/Themed';
import { ZooVisit } from '@/components/ZooVisit';
import { apiRequest } from '@/api/apiClient';
import { fetchObjectPhotos, getObjectPhotoUrl, ObjectPhoto } from '@/api/photos';
import { PhotoViewerItem, PhotoViewerModal } from '@/components/PhotoViewerModal';
import {
    getCachedImageSource,
    getUploadUrl,
    isCachedImageFileReady,
    markCachedImageLoaded,
    prefetchCachedImage,
} from '@/api/media';
import { useFavorites } from '@/context/FavoritesContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    getCachedAnimalsForZoo,
    getCachedZooPackage,
    saveCachedAnimalsForZoo,
} from '@/utils/offlineAnimalCache';

import { Animal, Zoo } from '@/types/animal';


const HEADER_ACTION_SIZE = 44;
const HEADER_ACTION_ICON_SIZE = 31;
const SHEET_RADIUS = 30;
const HERO_OVERLAP = 28;
const STRONG_DOWN_TRANSLATION = 170;
const STRONG_DOWN_VELOCITY = 1250;
const PHOTO_VIEWER_CLOSE_DURATION = 160;
const ZOO_ANIMALS_LIST_BOTTOM_PADDING = 248;
const ANDROID_NO_RIPPLE = { color: 'transparent' };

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

const clampValue = (value: number, min: number, max: number) => {
    'worklet';
    return Math.min(Math.max(value, min), max);
};

const getNearestSnapPoint = (value: number, snapPoints: number[]) => {
    'worklet';

    let nearestPoint = snapPoints[0];
    let nearestDistance = Math.abs(value - nearestPoint);

    for (let index = 1; index < snapPoints.length; index += 1) {
        const distance = Math.abs(value - snapPoints[index]);

        if (distance < nearestDistance) {
            nearestPoint = snapPoints[index];
            nearestDistance = distance;
        }
    }

    return nearestPoint;
};

const springConfig = {
    damping: 28,
    stiffness: 240,
    mass: 0.9,
};

const HeroCachedImage: React.FC<{ uri: string }> = ({ uri }) => {
    const initiallyReady = isCachedImageFileReady(uri);
    const fadeOpacity = useRef(new Animated.Value(initiallyReady ? 1 : 0)).current;
    const [loaded, setLoaded] = useState(initiallyReady);
    const [sourceReady, setSourceReady] = useState(initiallyReady);
    const [, setImageSourceVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        const ready = isCachedImageFileReady(uri);

        fadeOpacity.stopAnimation();
        fadeOpacity.setValue(ready ? 1 : 0);
        setLoaded(ready);
        setSourceReady(ready);

        prefetchCachedImage(uri)
            .then(() => {
                if (cancelled) {
                    return;
                }

                setSourceReady(true);
                setImageSourceVersion((version) => version + 1);
            })
            .catch(() => {
                if (!cancelled) {
                    setSourceReady(true);
                    setImageSourceVersion((version) => version + 1);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [fadeOpacity, uri]);

    const handleLoad = () => {
        markCachedImageLoaded(uri);
        setLoaded(true);
        Animated.timing(fadeOpacity, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
        }).start();
    };

    return (
        <NativeView style={styles.heroImageFrame}>
            {sourceReady ? (
                <Animated.Image
                    source={getCachedImageSource(uri)}
                    onLoad={handleLoad}
                    style={[styles.heroImage, { opacity: fadeOpacity }]}
                    resizeMode="cover"
                />
            ) : null}
            {!loaded ? (
                <NativeView pointerEvents="none" style={styles.heroImageLoader}>
                    <ActivityIndicator color="#fff" size="large" />
                </NativeView>
            ) : null}
        </NativeView>
    );
};

export default function ZooDetailsScreen() {
    const { id, zooData } = useLocalSearchParams<{ id: string; zooData?: string }>();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const heroScrollRef = useRef<ScrollView>(null);
    const {
        isFavorite,
        addFavorite,
        removeFavorite,
        refreshFavorites,
        isGuest,
        addFavoriteZoo,
        removeFavoriteZoo,
        isFavoriteZoo,
    } = useFavorites();

    const [zoo, setZoo] = useState<Zoo | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [animals, setAnimals] = useState<Animal[]>([]);
    const [animalsLoading, setAnimalsLoading] = useState(false);
    const [animalsError, setAnimalsError] = useState<string | null>(null);
    const [zooPhotos, setZooPhotos] = useState<ObjectPhoto[]>([]);
    const [photoIndex, setPhotoIndex] = useState(0);
    const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
    const [photoViewerInteractive, setPhotoViewerInteractive] = useState(false);
    const [photoViewerInitialIndex, setPhotoViewerInitialIndex] = useState(0);

    const minSheetTop = Math.max(insets.top + 92, 112);
    const maxSheetTop = Math.max(minSheetTop + 160, height - Math.max(232, insets.bottom + 222));
    const restingSheetTop = clampValue(height * 0.41, minSheetTop + 124, maxSheetTop - 44);

    const sheetTop = useSharedValue(restingSheetTop);
    const dragStartTop = useSharedValue(restingSheetTop);
    const viewerOpenRequested = useSharedValue(false);

    useEffect(() => {
        setPhotoViewerVisible(false);
        setPhotoViewerInteractive(false);
        setPhotoIndex(0);
        sheetTop.value = withTiming(restingSheetTop, { duration: 180 });
    }, [restingSheetTop, sheetTop, zoo?.id]);

    useEffect(() => {
        if (zooData) {
            try {
                const parsedZoo = JSON.parse(zooData) as Zoo;
                setZoo(parsedZoo);
                setLoading(false);
                getCachedZooPackage(parsedZoo.id).then((cachedZooPackage) => {
                    if (cachedZooPackage) {
                        setZoo(cachedZooPackage.zoo);
                        setAnimals(cachedZooPackage.animals);
                        setZooPhotos(cachedZooPackage.photos);
                        setAnimalsLoading(false);
                        setAnimalsError(null);
                    }
                }).catch(() => undefined);
            } catch (e) {
                console.error('Failed to parse zooData', e);
                // Fallback to fetching if parsing fails, but only if ID is available
                if (id) {
                    fetchZooDetails();
                } else {
                    setLoading(false); // If no ID and parsing failed, stop loading
                    setError('Не удалось загрузить данные зоопарка');
                }
            }
        } else if (id) {
            fetchZooDetails();
        }

        // Always fetch animals if ID is available
        if (id) {
            fetchAnimals();
            fetchZooPhotos();
        }
    }, [id, zooData]);

    useFocusEffect(
        useCallback(() => {
            refreshFavorites();
        }, [refreshFavorites])
    );

    const fetchZooDetails = async () => {
        let hasCachedData = false;
        try {
            const zooId = Number(id);
            const cachedZooPackage = Number.isFinite(zooId)
                ? await getCachedZooPackage(zooId).catch(() => null)
                : null;
            const cached = cachedZooPackage ? null : await AsyncStorage.getItem(`zoo_details_${id}`);

            if (cachedZooPackage) {
                setZoo(cachedZooPackage.zoo);
                setZooPhotos(cachedZooPackage.photos);
                hasCachedData = true;
                setError(null);
                setLoading(false);
                return;
            } else if (cached) {
                setZoo(JSON.parse(cached));
                hasCachedData = true;
                setLoading(false);
            } else {
                setLoading(true);
            }
            setError(null);
            const data = await apiRequest<Zoo>(`/zoo/${encodeURIComponent(id)}`);
            setZoo(data);
            await AsyncStorage.setItem(`zoo_details_${id}`, JSON.stringify(data));
        } catch (e: any) {
            if (!hasCachedData) {
                setError(e.message || 'Не удалось загрузить данные зоопарка');
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchAnimals = async (options: { forceRefresh?: boolean } = {}) => {
        let hasCachedData = false;
        const forceRefresh = options.forceRefresh === true;
        try {
            const zooId = Number(id);
            const cachedAnimals = !forceRefresh && Number.isFinite(zooId)
                ? await getCachedAnimalsForZoo(zooId).catch(() => [])
                : [];
            const cached = cachedAnimals.length > 0
                ? null
                : await AsyncStorage.getItem(`zoo_animals_${id}`);

            if (cachedAnimals.length > 0) {
                setAnimals(cachedAnimals);
                hasCachedData = true;
                setAnimalsError(null);
                setAnimalsLoading(false);
                return;
            } else if (cached) {
                setAnimals(JSON.parse(cached));
                hasCachedData = true;
                setAnimalsLoading(false);
            } else {
                setAnimalsLoading(true);
            }
            setAnimalsError(null);
            const data = await apiRequest<Animal[]>(`/animals/?zoo_id=${id}`);
            setAnimals(data);
            if (Number.isFinite(zooId)) {
                await saveCachedAnimalsForZoo(zooId, data);
            }
        } catch (e: any) {
            if (!hasCachedData) {
                setAnimalsError(e.message || 'Не удалось загрузить животных');
            }
        } finally {
            setAnimalsLoading(false);
        }
    };

    const fetchZooPhotos = async () => {
        let hasCachedData = false;
        try {
            const zooId = Number(id);
            const cachedZooPackage = Number.isFinite(zooId)
                ? await getCachedZooPackage(zooId).catch(() => null)
                : null;

            if (cachedZooPackage?.photos.length) {
                setZooPhotos(cachedZooPackage.photos);
                hasCachedData = true;
                return;
            }

            const data = await fetchObjectPhotos('zoo', id);
            setZooPhotos(data);
        } catch {
            if (!hasCachedData) {
                setZooPhotos([]);
            }
        }
    };

    const getZooIconUrl = (filename: string | null) => {
        return getUploadUrl(filename, 'zoo_icons');
    };

    const getAnimalIconUrl = (filename: string | null) => {
        return getUploadUrl(filename, 'animal_icons');
    };

    const zooIconUrl = getZooIconUrl(zoo?.icon_filepath ?? null);
    const photoItems = useMemo<PhotoViewerItem[]>(
        () => zooPhotos.reduce<PhotoViewerItem[]>((items, photo) => {
            const uri = getObjectPhotoUrl(photo);

            if (uri) {
                items.push({
                    id: photo.id,
                    uri,
                });
            }

            return items;
        }, []),
        [zooPhotos]
    );
    const fallbackHeroUri = photoItems[0]?.uri ?? zooIconUrl;
    const hasPhotoItems = photoItems.length > 0;
    const viewerItems = useMemo<PhotoViewerItem[]>(() => {
        if (photoItems.length > 0) {
            return photoItems;
        }

        if (zooIconUrl) {
            return [
                {
                    id: `zoo-icon-${zoo?.id ?? 'fallback'}`,
                    uri: zooIconUrl,
                },
            ];
        }

        return [];
    }, [photoItems, zoo?.id, zooIconUrl]);
    const hasViewerItems = viewerItems.length > 0;
    const zooFavorite = zoo ? isFavoriteZoo(zoo.id) : false;

    const openPhotoViewer = (index: number) => {
        if (!hasViewerItems) {
            return;
        }

        const boundedIndex = Math.max(0, Math.min(index, viewerItems.length - 1));
        const uri = viewerItems[boundedIndex]?.uri;

        if (!uri) {
            return;
        }

        setPhotoViewerInitialIndex(boundedIndex);
        setPhotoViewerInteractive(true);
        setPhotoViewerVisible(true);
        prefetchCachedImage(uri).catch(() => undefined);
    };

    const closePhotoViewer = () => {
        sheetTop.value = withTiming(restingSheetTop, { duration: PHOTO_VIEWER_CLOSE_DURATION });
        setPhotoViewerInteractive(false);
        setPhotoViewerVisible(false);
    };

    const handlePhotoViewerIndexChange = (nextIndex: number) => {
        if (photoItems.length > 0) {
            setPhotoIndex(nextIndex);
            heroScrollRef.current?.scrollTo({
                x: nextIndex * width,
                animated: false,
            });
        }
    };

    const handleHeroScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const nextIndex = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
        setPhotoIndex(Math.max(0, Math.min(nextIndex, photoItems.length - 1)));
    };

    const handleToggleZooFavorite = async () => {
        if (!zoo) return;

        const success = zooFavorite
            ? await removeFavoriteZoo(zoo.id)
            : await addFavoriteZoo(zoo);

        if (!success) {
            Alert.alert('Ошибка', 'Не удалось обновить избранное');
        }
    };

    const handleOpenAnimal = (animal: Animal) => {
        router.push({
            pathname: '/animal/[id]',
            params: {
                id: animal.id.toString(),
                animalData: JSON.stringify(animal),
            },
        });
    };

    const sheetPan = Gesture.Pan()
        .averageTouches(true)
        .onBegin(() => {
            dragStartTop.value = sheetTop.value;
            viewerOpenRequested.value = false;
        })
        .onUpdate((event) => {
            const nextTop = clampValue(
                dragStartTop.value + event.translationY,
                minSheetTop,
                maxSheetTop
            );
            const strongDownSwipe =
                event.translationY > STRONG_DOWN_TRANSLATION ||
                event.velocityY > STRONG_DOWN_VELOCITY;

            if (strongDownSwipe && hasViewerItems && !viewerOpenRequested.value) {
                viewerOpenRequested.value = true;
                sheetTop.value = nextTop;
                runOnJS(openPhotoViewer)(photoIndex);
                return;
            }

            sheetTop.value = nextTop;
        })
        .onEnd((event) => {
            if (viewerOpenRequested.value) {
                return;
            }

            const strongDownSwipe =
                event.translationY > STRONG_DOWN_TRANSLATION ||
                event.velocityY > STRONG_DOWN_VELOCITY;

            if (strongDownSwipe && hasViewerItems) {
                runOnJS(openPhotoViewer)(photoIndex);
                return;
            }

            const projectedTop = clampValue(
                sheetTop.value + event.velocityY * 0.08,
                minSheetTop,
                restingSheetTop
            );
            const snapPoint = getNearestSnapPoint(projectedTop, [
                minSheetTop,
                restingSheetTop,
            ]);

            sheetTop.value = withSpring(snapPoint, springConfig);
        });

    const heroAnimatedStyle = useAnimatedStyle(() => ({
        height: sheetTop.value + HERO_OVERLAP,
    }));

    const sheetAnimatedStyle = useAnimatedStyle(() => ({
        top: sheetTop.value,
    }));

    const renderAnimalItem = (animal: Animal) => {
        const isFav = isFavorite(animal.id);
        const kindName = typeof animal.kind === 'object' ? animal.kind.name : animal.kind;

        const toggleFavorite = async () => {
            if (isFav) {
                const removed = await removeFavorite(animal.id);
                if (!removed) {
                    Alert.alert('Ошибка', 'Не удалось обновить избранное');
                }
            } else {
                const added = await addFavorite(animal);
                if (!added) {
                    Alert.alert('Ошибка', 'Не удалось обновить избранное');
                }
            }
        };

        return (
            <QuietPressable
                key={animal.id}
                onPress={() => handleOpenAnimal(animal)}
                iosActiveOpacity={0.7}
            >
                <View style={styles.card}>
                    <View style={styles.cardRow}>
                        {animal.icon_filepath ? (
                            <Image
                                source={{ uri: getAnimalIconUrl(animal.icon_filepath)! }}
                                style={styles.animalIcon}
                            />
                        ) : (
                            <View style={[styles.animalIcon, styles.iconPlaceholder]} />
                        )}
                        <View style={styles.cardInfo}>
                            <Text style={styles.animalName}>{animal.name}</Text>
                            <Text style={styles.animalKind}>{kindName}</Text>
                            <View style={styles.zooBadge}>
                                <FontAwesome name="map-marker" size={12} color="#888" />
                                <Text style={styles.zooName}>{animal.zoo?.name || zoo?.name || 'Н/Д'}</Text>
                            </View>
                            {animal.description_short ? (
                                <Text style={styles.descriptionShort} numberOfLines={2}>
                                    {animal.description_short}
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

    if (loading) {
        return (
            <>
                <Stack.Screen
                    options={{
                        headerShown: false,
                        gestureEnabled: true,
                    }}
                />
                <View style={styles.centerContent}>
                    <ActivityIndicator size="large" color="#2DB744" />
                </View>
            </>
        );
    }

    if (error || !zoo) {
        return (
            <>
                <Stack.Screen
                    options={{
                        headerShown: false,
                        gestureEnabled: true,
                    }}
                />
                <View style={styles.centerContent}>
                    <Text style={styles.errorText}>{error || 'Зоопарк не найден'}</Text>
                    <TouchableOpacity style={styles.retryButton} onPress={fetchZooDetails}>
                        <Text style={styles.retryButtonText}>Повторить</Text>
                    </TouchableOpacity>
                </View>
            </>
        );
    }

    return (
        <>
            <Stack.Screen
                options={{
                    headerShown: false,
                    gestureEnabled: true,
                }}
            />
            <StatusBar style="light" />
            <NativeView style={styles.screen}>
                <BottomGreenGradient />

                <Reanimated.View
                    style={[
                        styles.hero,
                        heroAnimatedStyle,
                    ]}
                >
                    {hasPhotoItems ? (
                        <ScrollView
                            ref={heroScrollRef}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onMomentumScrollEnd={handleHeroScrollEnd}
                            scrollEventThrottle={16}
                            style={styles.heroScroller}
                        >
                            {photoItems.map((item, index) => (
                                <Pressable
                                    key={`${item.id ?? item.uri}-${index}`}
                                    onPress={() => openPhotoViewer(index)}
                                    style={[styles.heroPressable, { width }]}
                                >
                                    <HeroCachedImage uri={item.uri} />
                                </Pressable>
                            ))}
                        </ScrollView>
                    ) : fallbackHeroUri ? (
                        <Pressable
                            onPress={() => openPhotoViewer(0)}
                            style={[styles.heroPressable, { width }]}
                        >
                            <HeroCachedImage uri={fallbackHeroUri} />
                        </Pressable>
                    ) : (
                        <NativeView style={styles.heroFallback}>
                            <Ionicons name="business-outline" size={84} color="rgba(255,255,255,0.42)" />
                        </NativeView>
                    )}
                </Reanimated.View>

                <NativeView
                    pointerEvents="box-none"
                    style={[
                        styles.topButtons,
                        {
                            paddingTop: insets.top + 12,
                        },
                    ]}
                >
                    <GlassIconButton
                        accessibilityLabel="Назад"
                        iconName="chevron-back"
                        onPress={() => router.back()}
                    />

                    {!isGuest ? (
                        <GlassIconButton
                            accessibilityLabel={zooFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                            iconName={zooFavorite ? 'heart' : 'heart-outline'}
                            onPress={handleToggleZooFavorite}
                        />
                    ) : null}
                </NativeView>

                <Reanimated.View style={[styles.sheet, sheetAnimatedStyle]}>
                    <GestureDetector gesture={sheetPan}>
                        <NativeView style={styles.sheetGrabArea}>
                            <NativeView style={styles.sheetHandle} />
                            <NativeView style={styles.titleBlock}>
                                <Text style={styles.title} numberOfLines={2}>
                                    {zoo.name}
                                </Text>
                                <Text style={styles.kind} numberOfLines={1}>
                                    {zoo.city.name}
                                </Text>
                            </NativeView>
                        </NativeView>
                    </GestureDetector>

                    <FlatList
                        data={animals}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => renderAnimalItem(item)}
                        style={styles.sheetScroll}
                        contentContainerStyle={[
                            styles.sheetScrollContent,
                            {
                                paddingBottom: insets.bottom + ZOO_ANIMALS_LIST_BOTTOM_PADDING,
                            },
                        ]}
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="handled"
                        onRefresh={() => fetchAnimals({ forceRefresh: true })}
                        refreshing={animalsLoading}
                        ListHeaderComponent={(
                            <>
                                {/* Zoo Info */}
                                <NativeView style={styles.zooInfoSection}>
                                    {zoo.description ? (
                                        <Text style={styles.detailDescription}>
                                            {zoo.description}
                                        </Text>
                                    ) : null}

                                    <Text style={styles.detailLabel}>Контактная информация:</Text>
                                    <Text style={styles.detailValue}>{zoo.phone_num}</Text>

                                    <Text style={styles.detailLabel}>Адрес:</Text>
                                    <Text style={styles.detailValue}>
                                        {zoo.city.name}{zoo.street ? `, ${zoo.street.name}` : ''}{zoo.house ? `, ${zoo.house.name}` : ''}
                                    </Text>
                                    {animals.length > 0 && <ZooVisit zooId={String(zoo.id)}
                                        animals={animals} onOpenAnimal={handleOpenAnimal} />}
                                </NativeView>

                                {/* Animals Section */}
                                <NativeView style={styles.animalsSectionHeader}>
                                    <Text style={styles.animalsSectionTitle}>Животные</Text>
                                </NativeView>
                            </>
                        )}
                        ListEmptyComponent={
                            animalsLoading ? (
                                <ActivityIndicator size="large" color="#2DB744" style={styles.loader} />
                            ) : animalsError ? (
                                <NativeView style={styles.animalsErrorContent}>
                                    <Text style={styles.errorText}>{animalsError}</Text>
                                    <TouchableOpacity
                                        style={styles.retryButton}
                                        onPress={() => fetchAnimals({ forceRefresh: true })}
                                    >
                                        <Text style={styles.retryButtonText}>Повторить</Text>
                                    </TouchableOpacity>
                                </NativeView>
                            ) : (
                                <Text style={styles.emptyText}>Животных пока нет</Text>
                            )
                        }
                    />
                </Reanimated.View>

                <PhotoViewerModal
                    visible={photoViewerVisible}
                    items={viewerItems}
                    initialIndex={photoViewerInitialIndex}
                    onClose={closePhotoViewer}
                    controlsVisible={photoViewerInteractive}
                    onIndexChange={handlePhotoViewerIndexChange}
                />
            </NativeView>
        </>
    );
}

interface GlassIconButtonProps {
    accessibilityLabel: string;
    iconName: React.ComponentProps<typeof Ionicons>['name'];
    onPress: () => void;
}

const GlassIconButton: React.FC<GlassIconButtonProps> = ({
    accessibilityLabel,
    iconName,
    onPress,
}) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
        onPress={onPress}
        style={({ pressed }) => [
            styles.glassButton,
            Platform.OS === 'ios' && styles.glassButtonIos,
            pressed && styles.glassButtonPressed,
        ]}
    >
        <Ionicons name={iconName} size={HEADER_ACTION_ICON_SIZE} color="#fff" />
    </Pressable>
);

const BottomGreenGradient = () => (
    <NativeView pointerEvents="none" style={styles.bottomGradient}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
                <LinearGradient id="zoo-bottom-gradient" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                    <Stop offset="0.55" stopColor="#dff8e8" stopOpacity="0.64" />
                    <Stop offset="1" stopColor="#b8f6cf" stopOpacity="0.9" />
                </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#zoo-bottom-gradient)" />
        </Svg>
    </NativeView>
);

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#07110d',
        overflow: 'hidden',
    },
    centerContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 24,
    },
    bottomGradient: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 220,
        zIndex: 1,
    },
    hero: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 0,
        overflow: 'hidden',
        backgroundColor: '#111',
    },
    heroScroller: {
        flex: 1,
    },
    heroPressable: {
        height: '100%',
    },
    heroImageFrame: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111',
    },
    heroImage: {
        width: '100%',
        height: '100%',
    },
    heroImageLoader: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111',
    },
    heroFallback: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1a1d1b',
    },
    topButtons: {
        position: 'absolute',
        left: 0,
        right: 0,
        zIndex: 4,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
    },
    glassButton: {
        width: HEADER_ACTION_SIZE,
        height: HEADER_ACTION_SIZE,
        borderRadius: HEADER_ACTION_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(16,20,18,0.44)',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: 'rgba(255,255,255,0.58)',
    },
    glassButtonIos: {
        backgroundColor: 'rgba(255,255,255,0.16)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 16,
    },
    glassButtonPressed: {
        opacity: 0.78,
        transform: [{ scale: 0.97 }],
    },
    sheet: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: -120,
        zIndex: 3,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
        backgroundColor: '#fff',
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -12 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
        elevation: 16,
    },
    sheetGrabArea: {
        paddingTop: 14,
        paddingHorizontal: 15,
        paddingBottom: 8,
        backgroundColor: '#fff',
    },
    sheetHandle: {
        width: 36,
        height: 3,
        borderRadius: 2,
        alignSelf: 'center',
        backgroundColor: '#c9c9c9',
        marginBottom: 16,
    },
    titleBlock: {
        backgroundColor: '#fff',
    },
    title: {
        color: '#111',
        fontSize: 25,
        lineHeight: 31,
        fontFamily: 'SNPro-Bold',
    },
    kind: {
        marginTop: 2,
        color: '#8a9199',
        fontSize: 15,
        lineHeight: 20,
        fontFamily: 'SNPro-SemiBold',
    },
    sheetScroll: {
        flex: 1,
        backgroundColor: '#fff',
    },
    sheetScrollContent: {
        paddingHorizontal: 15,
        paddingTop: 12,
    },
    zooInfoSection: {
        paddingTop: 8,
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(150,150,150,0.15)',
    },
    detailDescription: {
        fontSize: 15,
        lineHeight: 22,
        color: '#333',
        marginBottom: 16,
    },
    detailLabel: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#000',
        marginTop: 8,
        marginBottom: 4,
    },
    detailValue: {
        fontSize: 15,
        color: '#333',
        marginBottom: 8,
    },
    animalsSectionHeader: {
        paddingTop: 16,
    },
    animalsErrorContent: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 20,
    },
    animalsSectionTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#000',
        marginBottom: 16,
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
    cardInfo: {
        flex: 1,
        justifyContent: 'center',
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
    animalIcon: {
        width: 80,
        height: 80,
        borderRadius: 15,
        marginRight: 16,
    },
    iconPlaceholder: {
        backgroundColor: '#f0f0f0',
    },
    animalName: {
        fontSize: 18,
        fontFamily: 'SNPro-SemiBold',
        marginBottom: 2,
        color: '#000',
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
        lineHeight: 18,
        color: '#555',
    },
    errorText: {
        fontSize: 16,
        color: '#dc3545',
        textAlign: 'center',
        marginBottom: 12,
        paddingHorizontal: 20,
    },
    retryButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        backgroundColor: '#2f95dc',
        borderRadius: 8,
    },
    retryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    emptyText: {
        fontSize: 16,
        color: '#888',
        textAlign: 'center',
        marginTop: 20,
    },
    loader: {
        marginTop: 40,
    },
    closeAnimalButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },

});
