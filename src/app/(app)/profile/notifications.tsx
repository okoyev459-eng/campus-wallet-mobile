import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card, cardStyles } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { services } from '@/services';
import type { UserSettings } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';

const ROWS: {
  key: keyof UserSettings;
  title: string;
  subtitle: string;
  icon: 'swap-horizontal' | 'school-outline' | 'calendar-clock';
}[] = [
  {
    key: 'notifyTransactions',
    title: 'Transaction alerts',
    subtitle: 'Money sent, money received and QR payments',
    icon: 'swap-horizontal',
  },
  {
    key: 'notifyDues',
    title: 'Campus dues reminders',
    subtitle: 'Reminders before a collection is due',
    icon: 'school-outline',
  },
  {
    key: 'notifyReminders',
    title: 'Payment reminders',
    subtitle: 'Reminders for bills and subscriptions',
    icon: 'calendar-clock',
  },
];

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    services.profile
      .getSettings()
      .then((result) => {
        if (!active) return;
        setSettings(result);
        setError(null);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load notification settings.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (key: keyof UserSettings, value: boolean) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, [key]: value });
    setSaving(true);
    setError(null);
    try {
      setSettings(await services.profile.updateSettings({ [key]: value }));
    } catch (e) {
      setSettings(previous);
      setError(getErrorMessage(e, 'Could not save the setting.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <AppHeader
        back
        title="Notification settings"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />

      <TestModeBanner compact />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.section }} />
      ) : settings ? (
        <>
          <View style={cardStyles.list}>
            {ROWS.map((row, index) => (
              <View key={row.key}>
                {index > 0 ? <View style={cardStyles.divider} /> : null}
                <SwitchRow
                  icon={row.icon}
                  title={row.title}
                  subtitle={row.subtitle}
                  value={settings[row.key]}
                  onValueChange={(value) => toggle(row.key, value)}
                  disabled={saving}
                />
              </View>
            ))}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Card variant="tinted" style={styles.note}>
            <Text style={styles.noteText}>
              Test mode: these switches are saved by the mock backend only. Push notification delivery is not wired to
              a provider. The backend needs a device push token endpoint for real notifications.
            </Text>
          </Card>
        </>
      ) : (
        <Text style={styles.error}>{error ?? 'Notification settings are not available.'}</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { ...typography.small, color: colors.error, marginTop: spacing.sm },
  note: { marginTop: spacing.lg },
  noteText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
