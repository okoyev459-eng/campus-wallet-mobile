import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PinInput } from '@/components/ui/PinInput';
import { Screen } from '@/components/ui/Screen';
import { config, testCredentials } from '@/constants/config';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { initials } from '@/utils/format';

const KEYS: { key: string; label?: string; icon?: IconName }[] = [
  { key: '1' },
  { key: '2' },
  { key: '3' },
  { key: '4' },
  { key: '5' },
  { key: '6' },
  { key: '7' },
  { key: '8' },
  { key: '9' },
  { key: 'bio', icon: 'fingerprint' },
  { key: '0' },
  { key: 'del', icon: 'backspace-outline' },
];

export default function AppLockScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [bioChecking, setBioChecking] = useState(false);

  const fullName = user?.fullName ?? 'Chinedu Okafor';
  const firstName = fullName.split(' ')[0];

  const unlockWithPin = async (value: string) => {
    setChecking(true);
    setError(null);
    try {
      await services.auth.unlock({ method: 'pin', pin: value });
      router.replace('/home');
    } catch (e) {
      setError(getErrorMessage(e, 'Incorrect PIN. Try again.'));
      setPin('');
    } finally {
      setChecking(false);
    }
  };

  const handlePinChange = (value: string) => {
    if (error) setError(null);
    setPin(value);
    if (value.length === 4 && !checking) {
      void unlockWithPin(value);
    }
  };

  const unlockWithBiometric = async () => {
    if (checking || bioChecking) return;
    setBioChecking(true);
    setError(null);
    try {
      // In the real app this must use the device biometric prompt plus a backend assertion.
      await services.auth.unlock({ method: 'biometric_test' });
      router.replace('/home');
    } catch (e) {
      setError(getErrorMessage(e, 'Biometric unlock is not available. Use your PIN.'));
    } finally {
      setBioChecking(false);
    }
  };

  const handleKey = (key: string) => {
    if (checking || bioChecking) return;
    if (error) setError(null);
    if (key === 'del') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (key === 'bio') {
      void unlockWithBiometric();
      return;
    }
    if (pin.length >= 4) return;
    const next = `${pin}${key}`;
    setPin(next);
    if (next.length === 4) {
      void unlockWithPin(next);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  return (
    <Screen gradient="dark" contentStyle={styles.content}>
      <StatusBar style="light" />

      <AppHeader
        back
        dark
        onBack={() => router.replace('/login')}
        right={
          <View style={styles.secureTag}>
            <Icon name="lock-outline" size={13} color="#E9D5FF" />
            <Text style={styles.secureText}>Secured</Text>
          </View>
        }
      />

      <View style={styles.center}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(fullName)}</Text>
        </View>
        <View style={styles.intro}>
          <Text style={styles.title} accessibilityRole="header">
            Welcome back, {firstName}
          </Text>
          <Text style={styles.subtitle}>Enter your 4-digit transaction PIN to open the app.</Text>
        </View>

        <PinInput
          value={pin}
          onChangeText={handlePinChange}
          length={4}
          dark
          error={error ?? undefined}
          label="App unlock PIN"
        />

        <View style={styles.keypad}>
          {KEYS.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => handleKey(item.key)}
              accessibilityRole="button"
              accessibilityLabel={
                item.key === 'del' ? 'Delete last digit' : item.key === 'bio' ? 'Unlock with Face ID' : item.key
              }
              style={({ pressed }) => [
                styles.key,
                item.icon ? styles.keyIcon : null,
                pressed && styles.keyPressed,
              ]}
            >
              {item.icon ? (
                <Icon name={item.icon} size={22} color="#E9D5FF" />
              ) : (
                <Text style={styles.keyText}>{item.key}</Text>
              )}
            </Pressable>
          ))}
        </View>

        <AppButton
          title={bioChecking ? 'Checking…' : 'Unlock with Face ID'}
          onPress={() => void unlockWithBiometric()}
          loading={bioChecking}
          variant="white"
          icon="fingerprint"
          style={styles.bioBtn}
        />

        {config.testMode ? (
          <Text style={styles.testHint}>
            TEST MODE · PIN {testCredentials.pin}. Face ID / fingerprint is simulated.
          </Text>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Transaction PIN keeps your money safe</Text>
        <Pressable onPress={handleLogout} accessibilityRole="button" accessibilityLabel="Log out">
          <Text style={styles.logout}>Log out</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  secureTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4 },
  secureText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#E9D5FF' },
  center: { alignItems: 'center', gap: spacing.md, marginVertical: spacing.md },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.primary },
  intro: { alignItems: 'center', gap: 4, marginBottom: spacing.xs },
  title: { ...typography.h2, color: colors.white, textAlign: 'center' },
  subtitle: { ...typography.body, color: '#DDD6FE', textAlign: 'center' },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    maxWidth: 300,
    marginTop: spacing.sm,
  },
  key: {
    width: 84,
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyIcon: { backgroundColor: 'rgba(216,199,255,0.12)' },
  keyPressed: { backgroundColor: 'rgba(255,255,255,0.22)' },
  keyText: { fontFamily: fonts.displayBold, fontSize: 21, color: colors.white },
  bioBtn: { marginTop: spacing.sm, alignSelf: 'stretch' },
  testHint: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: 'rgba(221,214,254,0.8)', textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: spacing.sm },
  footerText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: '#DDD6FE' },
  logout: { fontFamily: fonts.bodyBold, fontSize: 12, color: '#E9D5FF' },
});
