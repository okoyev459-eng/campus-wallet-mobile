import { useEffect, type ReactNode } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts as useManropeFonts,
} from '@expo-google-fonts/manrope';
import {
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
  HankenGrotesk_800ExtraBold,
  useFonts as useHankenFonts,
} from '@expo-google-fonts/hanken-grotesk';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { WalletProvider } from '@/features/wallet/WalletProvider';
import { colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Wallet state is keyed by user so it is wiped when the student logs out. */
function SessionWalletProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <WalletProvider key={user?.id ?? 'signed-out'}>{children}</WalletProvider>;
}

export default function RootLayout() {
  const [manropeLoaded, manropeError] = useManropeFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const [hankenLoaded, hankenError] = useHankenFonts({
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
  });

  const ready = (manropeLoaded && hankenLoaded) || Boolean(manropeError || hankenError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SessionWalletProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: 'slide_from_right',
            }}
          />
        </SessionWalletProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
