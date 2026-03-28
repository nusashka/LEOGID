import 'react-native-gesture-handler';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';

import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { isAuthenticated, getToken, getRefreshToken } from '@/api/auth';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { LoadingProvider, useLoading } from '@/context/LoadingContext';
import { LoadingOverlay } from '@/components/LoadingOverlay';


export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    'SNPro-Regular': require('../assets/fonts/SNPro-Regular.ttf'),
    'SNPro-Medium': require('../assets/fonts/SNPro-Medium.ttf'),
    'SNPro-SemiBold': require('../assets/fonts/SNPro-SemiBold.ttf'),
    'SNPro-Bold': require('../assets/fonts/SNPro-Bold.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  if (!loaded) {
    return null;
  }

  return (
    <LoadingProvider>
      <RootLayoutNav />
    </LoadingProvider>
  );
}

function RootLayoutNav() {
  const router = useRouter();
  const { hideLoading } = useLoading();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    checkAuthAndNavigate();
  }, []);

  const checkAuthAndNavigate = async () => {
    try {
      const auth = await isAuthenticated();
      let hasAuth = auth;
      if (!auth) {
        const refreshToken = await getRefreshToken();
        hasAuth = !!refreshToken;
      }

      if (hasAuth) {
        router.replace('/(tabs)');
      }
    } catch (e) {
    } finally {
      setIsReady(true);
      await SplashScreen.hideAsync();
      hideLoading();
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <LoadingOverlay />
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
                name="(tabs)"
                options={{
                  headerShown: false,
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
            </Stack>
        </ThemeProvider>
      </FavoritesProvider>
    </GestureHandlerRootView>
  );
}
