import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Manrope_700Bold } from '@expo-google-fonts/manrope';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Heebo_400Regular, Heebo_500Medium, Heebo_600SemiBold, Heebo_700Bold } from '@expo-google-fonts/heebo';
import { AuthProvider, useAuth } from '../src/store/auth';
import { LanguageProvider } from '../src/i18n';
import { ItemsProvider, useItems } from '../src/store/items';
import { AccessibilityButton } from '../src/components/AccessibilityButton';
import { BannerProvider } from '../src/components/Banner';
import { prepareSounds } from '../src/lib/sounds';
import { colors } from '../src/theme';

function Routes() {
  const { checking, user } = useAuth();
  const { loaded } = useItems();
  if (checking || !loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="accessibility" />
        {/* Signed-out users only reach the terms gate and the sign-in screen. */}
        <Stack.Protected guard={!user}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="home" />
          <Stack.Screen name="account" />
          <Stack.Screen name="add" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="verify" />
          <Stack.Screen name="reminders" options={{ presentation: 'modal' }} />
          <Stack.Screen name="item/[id]" />
          <Stack.Screen name="assistant/[id]" />
        </Stack.Protected>
      </Stack>
      <AccessibilityButton />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    // Hebrew text (see src/theme.ts).
    Heebo_400Regular,
    Heebo_500Medium,
    Heebo_600SemiBold,
    Heebo_700Bold,
  });
  useEffect(prepareSounds, []);
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ItemsProvider>
          <StatusBar style="dark" />
          <LanguageProvider>
            <BannerProvider>
              <Routes />
            </BannerProvider>
          </LanguageProvider>
        </ItemsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
