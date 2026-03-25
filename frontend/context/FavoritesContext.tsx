import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Animal interface duplicated here for simplicity and to avoid circular deps if any.
// In a larger app, this would be imported from a common types file.
export interface Animal {
    id: number;
    kind: string;
    name: string;
    description: Record<string, any> | null;
    description_short: string | null;
    zoo_id: number;
    icon_filepath: string | null;
    created_at: string;
}

const MAX_FAVORITES = 20;

interface FavoritesContextType {
    favorites: Animal[];
    addFavorite: (animal: Animal) => boolean;
    removeFavorite: (animalId: number) => void;
    isFavorite: (animalId: number) => boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

const FAVORITES_STORAGE_KEY = '@favorites_v1';

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [favorites, setFavorites] = useState<Animal[]>([]);

    useEffect(() => {
        loadFavorites();
    }, []);

    const loadFavorites = async () => {
        try {
            const data = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
            if (data) {
                setFavorites(JSON.parse(data));
            }
        } catch (e) {
            console.error('Failed to load favorites', e);
        }
    };

    const saveFavorites = async (newFavorites: Animal[]) => {
        try {
            await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(newFavorites));
        } catch (e) {
            console.error('Failed to save favorites', e);
        }
    };

    const addFavorite = (animal: Animal): boolean => {
        if (favorites.length >= MAX_FAVORITES) {
            return false;
        }

        setFavorites((prev) => {
            if (prev.find((a) => a.id === animal.id)) {
                return prev;
            }
            const updated = [...prev, animal];
            saveFavorites(updated);
            return updated;
        });
        return true;
    };

    const removeFavorite = (animalId: number) => {
        setFavorites((prev) => {
            const updated = prev.filter((a) => a.id !== animalId);
            saveFavorites(updated);
            return updated;
        });
    };

    const isFavorite = (animalId: number) => {
        return favorites.some((a) => a.id === animalId);
    };

    return (
        <FavoritesContext.Provider value={{ favorites, addFavorite, removeFavorite, isFavorite }}>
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
