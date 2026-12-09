import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SubscriptionProvider, useSubscription } from '@/context/SubscriptionContext';
import { ScreenSecurityProvider } from '@/context/ScreenSecurityContext';
import { FounderFeedbackFab } from '@/components/FounderFeedbackFab';
import { useWebRelease } from '@/hooks/useWebRelease';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useWebRelease();
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...Ionicons.font,
  });

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded || !hydrated) {
    return null;
  }

  return (
    <AuthProvider>
      <SubscriptionProvider>
        <ScreenSecurityProvider>
          <RootLayoutNav />
        </ScreenSecurityProvider>
      </SubscriptionProvider>
    </AuthProvider>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const { accessToken, isLoading: authLoading } = useAuth();
  const { accessChecked, hasAppAccess } = useSubscription();
  const signedIn = Boolean(accessToken);
  if (authLoading || (signedIn && !accessChecked)) {
    return <View style={{ flex: 1, backgroundColor: '#1D2E42', alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator accessibilityLabel="Verificando acesso" size="large" color="#D4BA80" />
    </View>;
  }

  const CustomDarkTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: '#1D2E42',
      card: '#1D2E42',
      text: '#FFFFFF',
      border: 'rgba(255,255,255,0.08)',
      primary: '#D4BA80',
    },
  };

  return (
    <ThemeProvider value={CustomDarkTheme}>
      <Stack
        screenOptions={{
          title: 'NeloreHub',
          headerStyle: { backgroundColor: '#1D2E42' },
          headerTintColor: '#D4BA80',
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: '#1D2E42' },
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && hasAppAccess}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="animal/[id]" options={{ headerTitle: '', headerBackVisible: true }} />
          <Stack.Screen name="breeder/[id]" options={{ headerTitle: '', headerBackVisible: true }} />
          <Stack.Screen name="collection/[id]" options={{ headerTitle: '', headerBackVisible: true }} />
          <Stack.Screen name="quiz/index" />
          <Stack.Screen name="quiz/play" />
          <Stack.Screen name="quiz/leaderboard" />
          <Stack.Screen name="modal" options={{ presentation: 'modal', headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="plans" options={{ headerTitle: 'Planos & Assinaturas', headerBackVisible: hasAppAccess, gestureEnabled: hasAppAccess }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn || hasAppAccess}>
          <Stack.Screen name="+not-found" />
        </Stack.Protected>
      </Stack>
      {hasAppAccess && <FounderFeedbackFab />}
    </ThemeProvider>
  );
}
