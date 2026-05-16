import React, { useCallback, useEffect, useState } from 'react';
import {
    Image,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Modal,
    Pressable,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, Stack, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Text, View } from '@/components/Themed';
import { apiRequest } from '@/api/apiClient';
import { fetchObjectPhotos, ObjectPhoto } from '@/api/photos';
import { PhotoGallery } from '@/components/PhotoGallery';
import { API_URL } from '@/constants/Config';
import { useFavorites } from '@/context/FavoritesContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Animal, Zoo, Classifier } from '@/types/animal';
import { AnimalDetailModal } from '@/components/AnimalDetailModal';


const MAX_DESCRIPTION_LENGTH = 100;

function truncateDescription(text: string | null): string {
    if (!text) return '';
    if (text.length <= MAX_DESCRIPTION_LENGTH) return text;
    return text.slice(0, MAX_DESCRIPTION_LENGTH) + '…';
}

export default function ZooDetailsScreen() {
    const { id, zooData } = useLocalSearchParams<{ id: string; zooData?: string }>();
    const router = useRouter();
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

    const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);

    useEffect(() => {
        if (zooData) {
            try {
                const parsedZoo = JSON.parse(zooData);
                setZoo(parsedZoo);
                setLoading(false);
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
            const cached = await AsyncStorage.getItem(`zoo_details_${id}`);
            if (cached) {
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
            const cached = await AsyncStorage.getItem(`zoo_animals_${id}`);
            if (cached) {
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
        try {
            const data = await fetchObjectPhotos('zoo', id);
            setZooPhotos(data);
        } catch {
            setZooPhotos([]);
        }
    };

    const getZooIconUrl = (filename: string | null) => {
        if (!filename) return null;
        return `${API_URL}/uploads/zoo_icons/${filename}`;
    };

    const getAnimalIconUrl = (filename: string | null) => {
        if (!filename) return null;
        return `${API_URL}/uploads/animal_icons/${filename}`;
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
            <TouchableOpacity key={animal.id} onPress={() => setSelectedAnimal(animal)} activeOpacity={0.7}>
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
                    headerShown: true,
                    title: zoo?.name || 'Зоопарк',
                    headerBackButtonDisplayMode: 'minimal',
                    headerRight: () => !isGuest ? (
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={zooFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                            activeOpacity={0.75}
                            onPress={handleToggleZooFavorite}
                            style={[
                                styles.headerFavoriteButton,
                                zooFavorite && styles.headerFavoriteButtonActive,
                            ]}
                        >
                            <FontAwesome
                                name={zooFavorite ? 'heart' : 'heart-o'}
                                size={22}
                                color={zooFavorite ? '#e74c3c' : '#C9CDD2'}
                            />
                        </TouchableOpacity>
                    ) : null,
                }}
            />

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

            {/* Animal Detail Modal */}
            <AnimalDetailModal
                animal={selectedAnimal}
                visible={selectedAnimal !== null}
                onClose={() => setSelectedAnimal(null)}
            />

        </SafeAreaView>
    );
}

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
    backButton: {
        paddingLeft: 10,
    },
    backButtonText: {
        fontSize: 24,
        color: '#2f95dc',
        fontWeight: 'bold',
    },
    headerFavoriteButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        marginRight: 4,
    },
    headerFavoriteButtonActive: {
        backgroundColor: 'transparent',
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
        fontWeight: 'bold',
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
