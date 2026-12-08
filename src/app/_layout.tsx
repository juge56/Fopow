/**
 * Root layout: loads fonts, restores the session (useApp.hydrate), and declares every
 * screen in the app's stack with how it opens (modal, full screen, fade...).
 * While a signed-in rider's data is loading it shows <Loading>, or a retry screen if
 * the database can't be reached. App-wide overlays live here too: the toast, the
 * "Join FoPOW" prompt for guests, and the CAPTCHA check used by sign-in.
 */
import {
  Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold,
  Montserrat_900Black, useFonts,
} from '@expo-google-fonts/montserrat';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toast } from '@/components/Chrome';
import { CaptchaHost } from '@/components/CaptchaHost';
import { JoinPrompt } from '@/components/JoinPrompt';
import { Button, T } from '@/components/ui';
import { useApp } from '@/store/useApp';
import { colors, fonts } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Shown while a signed-in rider's data loads, or if it failed to load. */
function Loading() {
  const error = useApp((s) => s.loadError);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      {error ? (
        <>
          <T w={700} size={16} style={{ textAlign: 'center' }}>Couldn’t reach the mountain</T>
          <T size={13} color={colors.muted} style={{ textAlign: 'center', marginVertical: 10 }}>{error}</T>
          <Button label="Try again" onPress={() => useApp.getState().refresh()} />
          <Button label="Sign out" variant="ghost" style={{ marginTop: 10 }} onPress={() => useApp.getState().signOut()} />
        </>
      ) : <ActivityIndicator color={colors.accent} size="large" />}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold, Montserrat_900Black, Caveat_600SemiBold,
  });
  const ready = useApp((s) => s.ready);
  const signedIn = useApp((s) => s.auth === 'signedIn');
  const loaded = useApp((s) => !!s.me && !!s.users);

  useEffect(() => { useApp.getState().hydrate(); }, []);
  useEffect(() => { if (fontsLoaded && ready) SplashScreen.hideAsync().catch(() => {}); }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const sheet = { presentation: 'modal' as const, headerShown: true, headerStyle: { backgroundColor: colors.surface }, headerTitleStyle: { fontFamily: fonts[800], fontSize: 18, color: colors.ink }, headerTintColor: colors.ink, headerShadowVisible: false };
  const overlay = { presentation: 'transparentModal' as const, animation: 'fade' as const, headerShown: false };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {signedIn && !loaded ? <Loading /> : (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
            <Stack.Screen name="reset-password" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="composer" options={{ ...sheet, title: 'New post' }} />
            <Stack.Screen name="hub/[id]" options={{ ...sheet, presentation: 'card', title: '' }} />
            <Stack.Screen name="stats" options={{ ...sheet, presentation: 'card', title: 'Season stats' }} />
            <Stack.Screen name="chats" options={{ ...sheet, presentation: 'card', animation: 'slide_from_right', title: 'Chats' }} />
            <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="video/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade', headerShown: false }} />
            <Stack.Screen name="story/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade', headerShown: false }} />
            <Stack.Screen name="badge/[id]" options={overlay} />
            <Stack.Screen name="scrapbook/[id]" options={overlay} />
            <Stack.Screen name="match/[id]" options={overlay} />
            <Stack.Screen name="rider/[id]" options={overlay} />
          </Stack>
        )}
        <Toast />
        <JoinPrompt />
        <CaptchaHost />
      </View>
    </SafeAreaProvider>
  );
}
