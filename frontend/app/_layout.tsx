import 'react-native-gesture-handler';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';

import { useFonts } from 'expo-font';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import 'react-native-reanimated';

import { clearExpiredGuestSession, isAuthenticated, getRefreshToken, subscribeToUnauthorized } from '@/api/auth';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { AudioPlayerProvider } from '@/context/AudioPlayerContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { LoadingProvider, useLoading } from '@/context/LoadingContext';
import { ZooSelectionProvider } from '@/context/ZooSelectionContext';
import { StatusBar } from 'expo-status-bar';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getSelectedZoo } from '@/utils/zooSelection';
import { offlineAppLaunch } from '@/utils/offlineFiles';
import { readVisits } from '@/utils/offlineVisit';

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootLayout() {
  const [loaded, error] = useFonts({
    'SNPro-Regular': require('../assets/fonts/SNPro-Regular.ttf'),
    'SNPro-Medium': require('../assets/fonts/SNPro-Medium.ttf'),
    'SNPro-SemiBold': require('../assets/fonts/SNPro-SemiBold.ttf'),
    'SNPro-Bold': require('../assets/fonts/SNPro-Bold.ttf'),
    ...FontAwesome.font,
    ...Ionicons.font,
  });

  useEffect(() => {
    if (error) {
      throw error;
    }
  }, [error]);

  if (!loaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <LoadingProvider>
        <ZooSelectionProvider>
          <AudioPlayerProvider>
            <RootLayoutNav />
          </AudioPlayerProvider>
        </ZooSelectionProvider>
      </LoadingProvider>
    </SafeAreaProvider>
  );
}

function RootLayoutNav() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const { hideLoading } = useLoading();
  const [, setIsReady] = useState(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const replaceRoute = (route: '/welcome' | '/select-zoo' | '/(tabs)' | '/offline-walks') => {
    if (pathnameRef.current === route) {
      return;
    }

    router.replace(route);
  };

  useEffect(() => {
    checkAuthAndNavigate();
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToUnauthorized(() => {
      replaceRoute('/welcome');
    });

    return unsubscribe;
  }, [router]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        clearExpiredGuestAndNavigate();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const clearExpiredGuestAndNavigate = async () => {
    const clearedExpiredGuest = await clearExpiredGuestSession();
    if (clearedExpiredGuest) {
      replaceRoute('/welcome');
    }

    return clearedExpiredGuest;
  };

  const checkAuthAndNavigate = async () => {
    try {
      if (pathnameRef.current === '/offline-walks') return;
      if (offlineAppLaunch() && (await readVisits().catch(() => [])).length) {
        replaceRoute('/offline-walks');
        return;
      }
      const clearedExpiredGuest = await clearExpiredGuestAndNavigate();
      if (clearedExpiredGuest) {
        return;
      }

      const auth = await isAuthenticated();
      let hasAuth = auth;

      if (!auth) {
        const refreshToken = await getRefreshToken();
        hasAuth = !!refreshToken;
      }

      if (hasAuth) {
        const selectedZoo = await getSelectedZoo();
        replaceRoute(selectedZoo ? '/(tabs)' : '/select-zoo');
      } else {
        replaceRoute('/welcome');
      }
    } catch (error) {
      Sentry.captureException(error, {
        tags: {
          startup_step: 'auth_navigation',
        },
      });
    } finally {
      setIsReady(true);
      await SplashScreen.hideAsync().catch(() => undefined);
      hideLoading();
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <FavoritesProvider>
        <ThemeProvider value={DefaultTheme}>
          <Stack>
            <Stack.Screen
              name="welcome"
              options={{
                headerShown: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="login"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="register"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="verify-email"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="forgot-password"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="forgot-password-code"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="reset-password"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="select-zoo"
              options={{
                headerShown: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="animal/[id]"
              options={{
                headerShown: false,
                gestureEnabled: true,
              }}
            />
            <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
            <Stack.Screen name="offline-walks" options={{ headerShown: false }} />
          </Stack>
        </ThemeProvider>
      </FavoritesProvider>
      <LoadingOverlay />
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
