import React, { createContext, useCallback, useState, useEffect, useContext } from 'react';

import { getRefreshToken, isGuestSession } from '@/api/auth';
import { addFavoriteAnimal, fetchFavorites, removeFavoriteAnimal } from '@/api/favorites';
import { Animal } from '@/types/animal';

interface FavoritesContextType {
    favorites: Animal[];
    loading: boolean;
    isGuest: boolean;
    addFavorite: (animal: Animal) => Promise<boolean>;
    removeFavorite: (animalId: number) => Promise<boolean>;
    isFavorite: (animalId: number) => boolean;
    refreshFavorites: () => Promise<void>;
    clearFavorites: () => void;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [favorites, setFavorites] = useState<Animal[]>([]);
    const [loading, setLoading] = useState(false);
    const [isGuest, setIsGuest] = useState(false);

    const clearFavorites = useCallback(() => {
        setFavorites([]);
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
            const serverFavorites = await fetchFavorites();
            setFavorites(serverFavorites);
        } catch (e) {
            console.error('Failed to load favorites', e);
            clearFavorites();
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
    }, [clearFavorites, favorites, refreshFavorites]);

    const isFavorite = useCallback((animalId: number) => {
        return favorites.some((a) => a.id === animalId);
    }, [favorites]);

    return (
        <FavoritesContext.Provider
            value={{
                favorites,
                loading,
                isGuest,
                addFavorite,
                removeFavorite,
                isFavorite,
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
