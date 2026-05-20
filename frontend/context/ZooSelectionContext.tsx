import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';

import type { Zoo } from '@/types/animal';
import {
  clearSelectedZooStorage,
  getSelectedZoo,
  getStoredUserLocation,
  saveSelectedZoo,
  saveUserLocation,
  type StoredUserLocation,
} from '@/utils/zooSelection';

type LocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'error';

interface ZooSelectionContextType {
  selectedZoo: Zoo | null;
  userLocation: StoredUserLocation | null;
  loading: boolean;
  locationStatus: LocationStatus;
  locationError: string | null;
  selectZoo: (zoo: Zoo) => Promise<void>;
  clearZooSelection: () => Promise<void>;
  refreshSelectedZoo: () => Promise<Zoo | null>;
  requestUserLocation: (options?: { force?: boolean }) => Promise<StoredUserLocation | null>;
}

const ZooSelectionContext = createContext<ZooSelectionContextType | undefined>(undefined);

const LOCATION_CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const LAST_KNOWN_LOCATION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function isFreshLocation(location: StoredUserLocation | null): boolean {
  if (!location?.updatedAt) {
    return false;
  }

  const updatedAt = new Date(location.updatedAt).getTime();
  return Number.isFinite(updatedAt) && Date.now() - updatedAt < LOCATION_CACHE_MAX_AGE_MS;
}

function getCityFromAddress(address: Location.LocationGeocodedAddress | undefined): string | null {
  if (!address) {
    return null;
  }

  return address.city || address.subregion || address.district || address.region || null;
}

async function createStoredUserLocation(latitude: number, longitude: number): Promise<StoredUserLocation> {
  const addresses = await Location.reverseGeocodeAsync({
    latitude,
    longitude,
  }).catch(() => []);

  const address = addresses[0];

  return {
    latitude,
    longitude,
    city: getCityFromAddress(address),
    region: address?.region ?? null,
    country: address?.country ?? null,
    updatedAt: new Date().toISOString(),
  };
}

export const ZooSelectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedZoo, setSelectedZoo] = useState<Zoo | null>(null);
  const [userLocation, setUserLocation] = useState<StoredUserLocation | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [locationError, setLocationError] = useState<string | null>(null);
  const locationRequestRef = useRef<Promise<StoredUserLocation | null> | null>(null);

  const refreshSelectedZoo = useCallback(async () => {
    const storedZoo = await getSelectedZoo();
    setSelectedZoo(storedZoo);
    return storedZoo;
  }, []);

  useEffect(() => {
    let mounted = true;

    const hydrate = async () => {
      try {
        const [storedZoo, storedLocation] = await Promise.all([
          getSelectedZoo(),
          getStoredUserLocation(),
        ]);

        if (!mounted) {
          return;
        }

        setSelectedZoo(storedZoo);
        setUserLocation(storedLocation);
        if (storedLocation) {
          setLocationStatus('granted');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    hydrate();

    return () => {
      mounted = false;
    };
  }, []);

  const selectZoo = useCallback(async (zoo: Zoo) => {
    await saveSelectedZoo(zoo);
    setSelectedZoo(zoo);
  }, []);

  const clearZooSelection = useCallback(async () => {
    await clearSelectedZooStorage();
    setSelectedZoo(null);
  }, []);

  const requestUserLocation = useCallback(async (options?: { force?: boolean }) => {
    const force = options?.force === true;

    if (!force && isFreshLocation(userLocation)) {
      setLocationStatus('granted');
      return userLocation;
    }

    if (!force && (locationStatus === 'requesting' || locationStatus === 'denied')) {
      return userLocation;
    }

    if (locationRequestRef.current) {
      return locationRequestRef.current;
    }

    const requestPromise = (async () => {
      setLocationStatus('requesting');
      setLocationError(null);

      try {
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          setLocationStatus('unavailable');
          setLocationError('Геолокация недоступна');
          return null;
        }

        let permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          if (permission.status === 'denied' && !permission.canAskAgain) {
            setLocationStatus('denied');
            return null;
          }

          permission = await Location.requestForegroundPermissionsAsync();
        }

        if (permission.status !== 'granted') {
          setLocationStatus('denied');
          return null;
        }

        const persistPosition = async (
          position: Location.LocationObject
        ): Promise<StoredUserLocation> => {
          const nextLocation = await createStoredUserLocation(
            position.coords.latitude,
            position.coords.longitude
          );

          await saveUserLocation(nextLocation);
          setUserLocation(nextLocation);
          setLocationStatus('granted');
          return nextLocation;
        };

        let approximateLocation: StoredUserLocation | null = null;

        const lastKnownPosition = await Location.getLastKnownPositionAsync({
          maxAge: LAST_KNOWN_LOCATION_MAX_AGE_MS,
        }).catch(() => null);

        if (lastKnownPosition) {
          approximateLocation = await persistPosition(lastKnownPosition);
        }

        try {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Low,
          });

          return persistPosition(position);
        } catch (error) {
          if (approximateLocation) {
            return approximateLocation;
          }

          throw error;
        }
      } catch (error) {
        setLocationStatus('error');
        setLocationError(error instanceof Error ? error.message : 'Не удалось получить геопозицию');
        return null;
      } finally {
        locationRequestRef.current = null;
      }
    })();

    locationRequestRef.current = requestPromise;
    return requestPromise;
  }, [locationStatus, userLocation]);

  return (
    <ZooSelectionContext.Provider
      value={{
        selectedZoo,
        userLocation,
        loading,
        locationStatus,
        locationError,
        selectZoo,
        clearZooSelection,
        refreshSelectedZoo,
        requestUserLocation,
      }}
    >
      {children}
    </ZooSelectionContext.Provider>
  );
};

export const useZooSelection = () => {
  const context = useContext(ZooSelectionContext);
  if (!context) {
    throw new Error('useZooSelection must be used within a ZooSelectionProvider');
  }

  return context;
};
