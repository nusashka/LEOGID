import React, { useCallback, useEffect, useState } from 'react';
import {
    Image,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Platform,
    Pressable,
    Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, Stack, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from '@/components/Themed';
import { apiRequest } from '@/api/apiClient';
import { fetchObjectPhotos, ObjectPhoto } from '@/api/photos';
import { PhotoGallery } from '@/components/PhotoGallery';
import { getUploadUrl } from '@/api/media';
import { useFavorites } from '@/context/FavoritesContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCachedAnimalsForZoo, getCachedZooPackage } from '@/utils/offlineAnimalCache';

import { Animal, Zoo, Classifier } from '@/types/animal';


const MAX_DESCRIPTION_LENGTH = 100;
const HEADER_ACTION_SIZE = 44;
const HEADER_ACTION_ICON_SIZE = 31;

function truncateDescription(text: string | null): string {
    if (!text) return '';
    if (text.length <= MAX_DESCRIPTION_LENGTH) return text;
    return text.slice(0, MAX_DESCRIPTION_LENGTH) + '…';
}

export default function ZooDetailsScreen() {
    const { id, zooData } = useLocalSearchParams<{ id: string; zooData?: string }>();
    const router = useRouter();
    const insets = useSafeAreaInsets();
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
            const data = await apiRequest<Zoo>(`/zoo/${id}/`);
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

    const fetchAnimals = async () => {
        let hasCachedData = false;
        try {
            const zooId = Number(id);
            const cachedAnimals = Number.isFinite(zooId)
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
            await AsyncStorage.setItem(`zoo_animals_${id}`, JSON.stringify(data));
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

    const zooFavorite = zoo ? isFavoriteZoo(zoo.id) : false;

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
            <TouchableOpacity
                key={animal.id}
                onPress={() => handleOpenAnimal(animal)}
                activeOpacity={0.7}
            >
                <View style={styles.animalCard}>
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
                            {animal.description_short ? (
                                <Text style={styles.animalDescription}>
                                    {truncateDescription(animal.description_short)}
                                </Text>
                            ) : null}
                        </View>
                        {!isGuest ? (
                            <TouchableOpacity onPress={toggleFavorite} style={styles.favoriteButton}>
                                <FontAwesome name={isFav ? "heart" : "heart-o"} size={24} color={isFav ? "#e74c3c" : "#ccc"} />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={styles.centerContent}>
                <ActivityIndicator size="large" color="#2f95dc" />
            </View>
        );
    }

    if (error || !zoo) {
        return (
            <View style={styles.centerContent}>
                <Text style={styles.errorText}>{error || 'Зоопарк не найден'}</Text>
                <TouchableOpacity style={styles.retryButton} onPress={fetchZooDetails}>
                    <Text style={styles.retryButtonText}>Повторить</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['left', 'right']}>
            <Stack.Screen
                options={{
                    headerShown: false,
                }}
            />

            <View style={[styles.header, { paddingTop: insets.top }]}>
                <View style={styles.headerContent}>
                    <View style={styles.headerLeftSlot}>
                        <HeaderIconButton
                            accessibilityLabel="Назад"
                            iconName="chevron-back"
                            iconColor="#111"
                            onPress={() => router.back()}
                        />
                    </View>

                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {zoo?.name || 'Зоопарк'}
                    </Text>

                    {!isGuest ? (
                        <View style={styles.headerRightSlot}>
                            <HeaderIconButton
                                accessibilityLabel={zooFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                                iconName={zooFavorite ? 'heart' : 'heart-outline'}
                                iconColor={zooFavorite ? '#e74c3c' : '#C9CDD2'}
                                onPress={handleToggleZooFavorite}
                            />
                        </View>
                    ) : null}
                </View>
            </View>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {zooPhotos.length > 0 ? (
                    <View style={styles.gallerySection}>
                        <PhotoGallery photos={zooPhotos} height={240} />
                    </View>
                ) : null}

                {/* Zoo Info */}
                <View style={styles.zooInfoSection}>
                    {zoo.icon_filepath && (
                        <Image
                            source={{ uri: getZooIconUrl(zoo.icon_filepath)! }}
                            style={styles.zooDetailIcon}
                        />
                    )}

                    <Text style={styles.detailCity}>{zoo.city.name}</Text>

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

                </View>

                {/* Animals Section */}
                <View style={styles.animalsSection}>
                    <Text style={styles.animalsSectionTitle}>Животные</Text>

                    {animalsLoading ? (
                        <ActivityIndicator size="large" color="#2f95dc" style={styles.loader} />
                    ) : animalsError ? (
                        <View style={styles.centerContent}>
                            <Text style={styles.errorText}>{animalsError}</Text>
                            <TouchableOpacity
                                style={styles.retryButton}
                                onPress={fetchAnimals}
                            >
                                <Text style={styles.retryButtonText}>Повторить</Text>
                            </TouchableOpacity>
                        </View>
                    ) : animals.length === 0 ? (
                        <Text style={styles.emptyText}>Животных пока нет</Text>
                    ) : (
                        animals.map(renderAnimalItem)
                    )}
                </View>
            </ScrollView>

        </SafeAreaView>
    );
}

interface HeaderIconButtonProps {
    accessibilityLabel: string;
    iconName: React.ComponentProps<typeof Ionicons>['name'];
    iconColor: string;
    onPress: () => void;
}

const HeaderIconButton: React.FC<HeaderIconButtonProps> = ({
    accessibilityLabel,
    iconName,
    iconColor,
    onPress,
}) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
        onPress={onPress}
        style={({ pressed }) => [
            styles.headerGlassButton,
            Platform.OS === 'ios' && styles.headerGlassButtonIos,
            pressed && styles.headerGlassButtonPressed,
        ]}
    >
        <Ionicons name={iconName} size={HEADER_ACTION_ICON_SIZE} color={iconColor} />
    </Pressable>
);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    centerContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    header: {
        backgroundColor: '#fff',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(0,0,0,0.16)',
    },
    headerContent: {
        height: 64,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 76,
    },
    headerLeftSlot: {
        position: 'absolute',
        left: 14,
        top: 10,
        backgroundColor: 'transparent',
    },
    headerRightSlot: {
        position: 'absolute',
        right: 14,
        top: 10,
        backgroundColor: 'transparent',
    },
    headerTitle: {
        color: '#111',
        fontSize: 21,
        lineHeight: 26,
        fontFamily: 'SNPro-SemiBold',
        textAlign: 'center',
    },
    headerGlassButton: {
        width: HEADER_ACTION_SIZE,
        height: HEADER_ACTION_SIZE,
        borderRadius: HEADER_ACTION_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.92)',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: 'rgba(255,255,255,0.58)',
    },
    headerGlassButtonIos: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
    },
    headerGlassButtonPressed: {
        opacity: 0.78,
        transform: [{ scale: 0.97 }],
    },
    zooInfoSection: {
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(150,150,150,0.15)',
    },
    gallerySection: {
        paddingHorizontal: 16,
        paddingTop: 16,
        backgroundColor: '#fff',
    },
    zooDetailIcon: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignSelf: 'center',
        marginBottom: 16,
    },
    detailCity: {
        fontSize: 16,
        color: '#888',
        marginBottom: 12,
        textAlign: 'center',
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
    animalsSection: {
        padding: 16,
    },
    animalsSectionTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#000',
        marginBottom: 16,
    },
    animalCard: {
        padding: 14,
        marginBottom: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(150,150,150,0.2)',
        backgroundColor: '#fff',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    cardRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardInfo: {
        flex: 1,
    },
    favoriteButton: {
        padding: 8,
        marginLeft: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    animalIcon: {
        width: 60,
        height: 60,
        borderRadius: 30,
        marginRight: 15,
    },
    iconPlaceholder: {
        backgroundColor: 'rgba(150,150,150,0.15)',
    },
    animalName: {
        fontSize: 18,
        fontFamily: 'SNPro-Bold',
        marginBottom: 2,
        color: '#000',
    },
    animalKind: {
        fontSize: 14,
        color: '#888',
        marginBottom: 4,
    },
    animalDescription: {
        fontSize: 14,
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
