import React, { createContext, useCallback, useState, useEffect, useContext, useRef } from 'react';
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
    const favoritesRef = useRef<Animal[]>([]);
    const favoriteZoosRef = useRef<Zoo[]>([]);
    const refreshRequestIdRef = useRef(0);
    const pendingAnimalAddsRef = useRef(new Map<number, Animal>());
    const pendingAnimalRemovesRef = useRef(new Set<number>());
    const pendingZooAddsRef = useRef(new Map<number, Zoo>());
    const pendingZooRemovesRef = useRef(new Set<number>());

    useEffect(() => {
        favoritesRef.current = favorites;
    }, [favorites]);

    useEffect(() => {
        favoriteZoosRef.current = favoriteZoos;
    }, [favoriteZoos]);

    const clearFavorites = useCallback(() => {
        pendingAnimalAddsRef.current.clear();
        pendingAnimalRemovesRef.current.clear();
        pendingZooAddsRef.current.clear();
        pendingZooRemovesRef.current.clear();
        setFavorites([]);
        setFavoriteZoos([]);
    }, []);

    const applyPendingAnimalMutations = useCallback((serverFavorites: Animal[]) => {
        const nextFavorites = new Map<number, Animal>();

        serverFavorites.forEach((animal) => {
            if (!pendingAnimalRemovesRef.current.has(animal.id)) {
                nextFavorites.set(animal.id, animal);
            }
        });

        pendingAnimalAddsRef.current.forEach((animal, animalId) => {
            if (!pendingAnimalRemovesRef.current.has(animalId)) {
                nextFavorites.set(animalId, animal);
            }
        });

        return Array.from(nextFavorites.values());
    }, []);

    const applyPendingZooMutations = useCallback((serverFavoriteZoos: Zoo[]) => {
        const nextFavoriteZoos = new Map<number, Zoo>();

        serverFavoriteZoos.forEach((zoo) => {
            if (!pendingZooRemovesRef.current.has(zoo.id)) {
                nextFavoriteZoos.set(zoo.id, zoo);
            }
        });

        pendingZooAddsRef.current.forEach((zoo, zooId) => {
            if (!pendingZooRemovesRef.current.has(zooId)) {
                nextFavoriteZoos.set(zooId, zoo);
            }
        });

        return Array.from(nextFavoriteZoos.values());
    }, []);

    const refreshFavorites = useCallback(async () => {
        const requestId = refreshRequestIdRef.current + 1;
        refreshRequestIdRef.current = requestId;
        const isLatestRequest = () => requestId === refreshRequestIdRef.current;

        try {
            const guestSession = await isGuestSession();
            if (!isLatestRequest()) {
                return;
            }

            setIsGuest(guestSession);
            if (guestSession) {
                clearFavorites();
                setLoading(false);
                return;
            }

            const refreshToken = await getRefreshToken();
            if (!isLatestRequest()) {
                return;
            }

            if (!refreshToken) {
                clearFavorites();
                setLoading(false);
                return;
            }

            setLoading(true);
            const summary = await fetchFavoritesSummary();
            if (!isLatestRequest()) {
                return;
            }

            const serverFavorites = (summary.animals_by_zoo ?? []).flatMap((section) => (
                (section.animals ?? []).map((animal) => ({
                    ...animal,
                    zoo: animal.zoo ?? section.zoo,
                    zoo_id: animal.zoo_id ?? section.zoo.id,
                }))
            ));
            const nextFavorites = applyPendingAnimalMutations(serverFavorites);
            const nextFavoriteZoos = applyPendingZooMutations(summary.zooes ?? []);

            setFavorites(nextFavorites);
            setFavoriteZoos(nextFavoriteZoos);
            reconcileFavoriteAnimalCache(nextFavorites, nextFavoriteZoos).catch((cacheError) => {
                console.error('Failed to reconcile favorite animal cache', cacheError);
            });
        } catch (e) {
            console.error('Failed to load favorites', e);
            const refreshToken = await getRefreshToken();

            if (!isLatestRequest()) {
                return;
            }

            if (!refreshToken) {
                clearFavorites();
                return;
            }

            const cachedPackages = await getCachedAnimalPackages().catch(() => []);
            const cachedZooPackages = await getCachedZooPackages().catch(() => []);

            if (cachedPackages.length > 0) {
                setFavorites(applyPendingAnimalMutations(cachedPackages.map((cachedPackage) => cachedPackage.animal)));
                setFavoriteZoos(applyPendingZooMutations(cachedZooPackages.map((cachedPackage) => cachedPackage.zoo)));
            } else if (cachedZooPackages.length > 0) {
                setFavorites(applyPendingAnimalMutations(cachedZooPackages.flatMap((cachedPackage) => cachedPackage.animals)));
                setFavoriteZoos(applyPendingZooMutations(cachedZooPackages.map((cachedPackage) => cachedPackage.zoo)));
            } else {
                setFavorites(applyPendingAnimalMutations([]));
                setFavoriteZoos(applyPendingZooMutations([]));
            }
        } finally {
            if (isLatestRequest()) {
                setLoading(false);
            }
        }
    }, [applyPendingAnimalMutations, applyPendingZooMutations, clearFavorites]);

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

        if (
            favoritesRef.current.some((a) => a.id === animal.id) ||
            pendingAnimalAddsRef.current.has(animal.id)
        ) {
            return true;
        }

        pendingAnimalRemovesRef.current.delete(animal.id);
        pendingAnimalAddsRef.current.set(animal.id, animal);
        setFavorites((prev) => (
            prev.some((a) => a.id === animal.id)
                ? prev
                : [...prev, animal]
        ));

        try {
            await addFavoriteAnimal(animal.id);
            await refreshFavorites();
            pendingAnimalAddsRef.current.delete(animal.id);
            cacheAnimalForOffline(animal, { force: true }).catch((cacheError) => {
                console.error('Failed to cache favorite animal', cacheError);
                return null;
            });
            return true;
        } catch (e) {
            console.error('Failed to add favorite', e);
            pendingAnimalAddsRef.current.delete(animal.id);
            setFavorites((prev) => prev.filter((a) => a.id !== animal.id));
            return false;
        }
    }, [clearFavorites, refreshFavorites]);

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

        const removedAnimal = favoritesRef.current.find((animal) => animal.id === animalId);

        pendingAnimalAddsRef.current.delete(animalId);
        pendingAnimalRemovesRef.current.add(animalId);
        setFavorites((prev) => prev.filter((a) => a.id !== animalId));

        try {
            await removeFavoriteAnimal(animalId);
            const cachedZooPackages = await getCachedZooPackages().catch(() => []);
            const shouldPreserveCache = cachedZooPackages.some((cachedPackage) => (
                favoriteZoosRef.current.some((zoo) => zoo.id === cachedPackage.zoo.id) &&
                cachedPackage.animalIds.includes(animalId)
            ));

            if (!shouldPreserveCache) {
                await deleteCachedAnimalPackage(animalId).catch((cacheError) => {
                    console.error('Failed to delete favorite animal cache', cacheError);
                });
            }
            await refreshFavorites();
            pendingAnimalRemovesRef.current.delete(animalId);
            return true;
        } catch (e) {
            console.error('Failed to remove favorite', e);
            pendingAnimalRemovesRef.current.delete(animalId);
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
    }, [clearFavorites, refreshFavorites]);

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

        if (
            favoriteZoosRef.current.some((item) => item.id === zoo.id) ||
            pendingZooAddsRef.current.has(zoo.id)
        ) {
            return true;
        }

        pendingZooRemovesRef.current.delete(zoo.id);
        pendingZooAddsRef.current.set(zoo.id, zoo);
        setFavoriteZoos((prev) => (
            prev.some((item) => item.id === zoo.id)
                ? prev
                : [...prev, zoo]
        ));

        try {
            await addFavoriteZoo(zoo.id);
            await refreshFavorites();
            pendingZooAddsRef.current.delete(zoo.id);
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
            pendingZooAddsRef.current.delete(zoo.id);
            setFavoriteZoos((prev) => prev.filter((item) => item.id !== zoo.id));
            return false;
        }
    }, [clearFavorites, refreshFavorites]);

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

        const removedZoo = favoriteZoosRef.current.find((zoo) => zoo.id === zooId);
        const preservedFavoriteAnimalIds = favoritesRef.current.map((animal) => animal.id);

        pendingZooAddsRef.current.delete(zooId);
        pendingZooRemovesRef.current.add(zooId);
        setFavoriteZoos((prev) => prev.filter((zoo) => zoo.id !== zooId));

        try {
            await removeFavoriteZoo(zooId);
            await deleteCachedZooPackage(zooId, {
                preserveAnimalIds: preservedFavoriteAnimalIds,
            }).catch((cacheError) => {
                console.error('Failed to delete favorite zoo cache', cacheError);
            });
            await refreshFavorites();
            pendingZooRemovesRef.current.delete(zooId);
            return true;
        } catch (e) {
            console.error('Failed to remove favorite zoo', e);
            pendingZooRemovesRef.current.delete(zooId);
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
    }, [clearFavorites, refreshFavorites]);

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
