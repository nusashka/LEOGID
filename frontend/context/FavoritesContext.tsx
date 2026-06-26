import React, { createContext, useCallback, useState, useEffect, useContext } from 'react';
import { Alert } from 'react-native';

import { getRefreshToken, isGuestSession } from '@/api/auth';
import {
    addFavoriteAnimal,
    addFavoriteZoo,
    fetchFavoritesSummary,
    removeFavoriteAnimal,
    removeFavoriteZoo,
} from '@/api/favorites';
import { Animal, Zoo } from '@/types/animal';
import {
    cacheAnimalForOffline,
    cacheZooForOffline,
    deleteCachedAnimalPackage,
    deleteCachedZooPackage,
    getCachedAnimalPackages,
    getCachedZooPackages,
    reconcileFavoriteAnimalCache,
} from '@/utils/offlineAnimalCache';

interface FavoritesContextType {
    favorites: Animal[];
    favoriteZoos: Zoo[];
    loading: boolean;
    isGuest: boolean;
    addFavorite: (animal: Animal) => Promise<boolean>;
    removeFavorite: (animalId: number) => Promise<boolean>;
    isFavorite: (animalId: number) => boolean;
    addFavoriteZoo: (zoo: Zoo) => Promise<boolean>;
    removeFavoriteZoo: (zooId: number) => Promise<boolean>;
    isFavoriteZoo: (zooId: number) => boolean;
    refreshFavorites: () => Promise<void>;
    clearFavorites: () => void;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

const promptZooOfflineCache = (zoo: Zoo) => (
    new Promise<boolean>((resolve) => {
        Alert.alert(
            'Сохранить зоопарк офлайн?',
            `Скачать "${zoo.name}" и всех животных этого зоопарка: описания, фото и аудиогиды?`,
            [
                {
                    text: 'Позже',
                    style: 'cancel',
                    onPress: () => resolve(false),
                },
                {
                    text: 'Скачать',
                    onPress: () => resolve(true),
                },
            ]
        );
    })
);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [favorites, setFavorites] = useState<Animal[]>([]);
    const [favoriteZoos, setFavoriteZoos] = useState<Zoo[]>([]);
    const [loading, setLoading] = useState(false);
    const [isGuest, setIsGuest] = useState(false);

    const clearFavorites = useCallback(() => {
        setFavorites([]);
        setFavoriteZoos([]);
    }, []);

    const refreshFavorites = useCallback(async () => {
        try {
            const guestSession = await isGuestSession();
            setIsGuest(guestSession);
            if (guestSession) {
                clearFavorites();
                setLoading(false);
                return;
            }

            const refreshToken = await getRefreshToken();
            if (!refreshToken) {
                clearFavorites();
                setLoading(false);
                return;
            }

            setLoading(true);
            const summary = await fetchFavoritesSummary();
            const serverFavorites = (summary.animals_by_zoo ?? []).flatMap((section) => (
                (section.animals ?? []).map((animal) => ({
                    ...animal,
                    zoo: animal.zoo ?? section.zoo,
                    zoo_id: animal.zoo_id ?? section.zoo.id,
                }))
            ));

            setFavorites(serverFavorites);
            setFavoriteZoos(summary.zooes ?? []);
            reconcileFavoriteAnimalCache(serverFavorites, summary.zooes ?? []).catch((cacheError) => {
                console.error('Failed to reconcile favorite animal cache', cacheError);
            });
        } catch (e) {
            console.error('Failed to load favorites', e);
            const refreshToken = await getRefreshToken();

            if (!refreshToken) {
                clearFavorites();
                return;
            }

            const cachedPackages = await getCachedAnimalPackages().catch(() => []);
            const cachedZooPackages = await getCachedZooPackages().catch(() => []);

            if (cachedPackages.length > 0) {
                setFavorites(cachedPackages.map((cachedPackage) => cachedPackage.animal));
                setFavoriteZoos(cachedZooPackages.map((cachedPackage) => cachedPackage.zoo));
            } else if (cachedZooPackages.length > 0) {
                setFavorites(cachedZooPackages.flatMap((cachedPackage) => cachedPackage.animals));
                setFavoriteZoos(cachedZooPackages.map((cachedPackage) => cachedPackage.zoo));
            } else {
                clearFavorites();
            }
        } finally {
            setLoading(false);
        }
    }, [clearFavorites]);

    useEffect(() => {
        refreshFavorites();
    }, [refreshFavorites]);

    const addFavorite = useCallback(async (animal: Animal): Promise<boolean> => {
        const isGuest = await isGuestSession();
        if (isGuest) {
            clearFavorites();
            return false;
        }

        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
            clearFavorites();
            return false;
        }

        if (favorites.some((a) => a.id === animal.id)) {
            return true;
        }

        setFavorites((prev) => [...prev, animal]);

        try {
            await addFavoriteAnimal(animal.id);
            await cacheAnimalForOffline(animal, { force: true }).catch((cacheError) => {
                console.error('Failed to cache favorite animal', cacheError);
                return null;
            });
            await refreshFavorites();
            return true;
        } catch (e) {
            console.error('Failed to add favorite', e);
            setFavorites((prev) => prev.filter((a) => a.id !== animal.id));
            return false;
        }
    }, [clearFavorites, favorites, refreshFavorites]);

    const removeFavorite = useCallback(async (animalId: number): Promise<boolean> => {
        const isGuest = await isGuestSession();
        if (isGuest) {
            clearFavorites();
            return false;
        }

        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
            clearFavorites();
            return false;
        }

        const removedAnimal = favorites.find((animal) => animal.id === animalId);

        setFavorites((prev) => prev.filter((a) => a.id !== animalId));

        try {
            await removeFavoriteAnimal(animalId);
            const cachedZooPackages = await getCachedZooPackages().catch(() => []);
            const shouldPreserveCache = cachedZooPackages.some((cachedPackage) => (
                favoriteZoos.some((zoo) => zoo.id === cachedPackage.zoo.id) &&
                cachedPackage.animalIds.includes(animalId)
            ));

            if (!shouldPreserveCache) {
                await deleteCachedAnimalPackage(animalId).catch((cacheError) => {
                    console.error('Failed to delete favorite animal cache', cacheError);
                });
            }
            await refreshFavorites();
            return true;
        } catch (e) {
            console.error('Failed to remove favorite', e);
            await refreshFavorites();

            if (removedAnimal) {
                setFavorites((prev) => (
                    prev.some((animal) => animal.id === animalId)
                        ? prev
                        : [...prev, removedAnimal]
                ));
            }

            return false;
        }
    }, [clearFavorites, favoriteZoos, favorites, refreshFavorites]);

    const isFavorite = useCallback((animalId: number) => {
        return favorites.some((a) => a.id === animalId);
    }, [favorites]);

    const addZooToFavorites = useCallback(async (zoo: Zoo): Promise<boolean> => {
        const isGuest = await isGuestSession();
        if (isGuest) {
            clearFavorites();
            return false;
        }

        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
            clearFavorites();
            return false;
        }

        if (favoriteZoos.some((item) => item.id === zoo.id)) {
            return true;
        }

        setFavoriteZoos((prev) => [...prev, zoo]);

        try {
            await addFavoriteZoo(zoo.id);
            await refreshFavorites();
            const shouldCache = await promptZooOfflineCache(zoo);

            if (shouldCache) {
                cacheZooForOffline(zoo, { force: true }).catch((cacheError) => {
                    console.error('Failed to cache favorite zoo', cacheError);
                    Alert.alert('Ошибка', 'Не удалось сохранить зоопарк для офлайна');
                    return null;
                });
            }

            return true;
        } catch (e) {
            console.error('Failed to add favorite zoo', e);
            setFavoriteZoos((prev) => prev.filter((item) => item.id !== zoo.id));
            return false;
        }
    }, [clearFavorites, favoriteZoos, favorites, refreshFavorites]);

    const removeZooFromFavorites = useCallback(async (zooId: number): Promise<boolean> => {
        const isGuest = await isGuestSession();
        if (isGuest) {
            clearFavorites();
            return false;
        }

        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
            clearFavorites();
            return false;
        }

        const removedZoo = favoriteZoos.find((zoo) => zoo.id === zooId);
        const preservedFavoriteAnimalIds = favorites.map((animal) => animal.id);

        setFavoriteZoos((prev) => prev.filter((zoo) => zoo.id !== zooId));

        try {
            await removeFavoriteZoo(zooId);
            await deleteCachedZooPackage(zooId, {
                preserveAnimalIds: preservedFavoriteAnimalIds,
            }).catch((cacheError) => {
                console.error('Failed to delete favorite zoo cache', cacheError);
            });
            await refreshFavorites();
            return true;
        } catch (e) {
            console.error('Failed to remove favorite zoo', e);
            await refreshFavorites();

            if (removedZoo) {
                setFavoriteZoos((prev) => (
                    prev.some((zoo) => zoo.id === zooId)
                        ? prev
                        : [...prev, removedZoo]
                ));
            }

            return false;
        }
    }, [clearFavorites, favoriteZoos, refreshFavorites]);

    const isFavoriteZoo = useCallback((zooId: number) => {
        return favoriteZoos.some((zoo) => zoo.id === zooId);
    }, [favoriteZoos]);

    return (
        <FavoritesContext.Provider
            value={{
                favorites,
                favoriteZoos,
                loading,
                isGuest,
                addFavorite,
                removeFavorite,
                isFavorite,
                addFavoriteZoo: addZooToFavorites,
                removeFavoriteZoo: removeZooFromFavorites,
                isFavoriteZoo,
                refreshFavorites,
                clearFavorites,
            }}
        >
            {children}
        </FavoritesContext.Provider>
    );
};

export const useFavorites = () => {
    const context = useContext(FavoritesContext);
    if (!context) {
        throw new Error('useFavorites must be used within a FavoritesProvider');
    }
    return context;
};
