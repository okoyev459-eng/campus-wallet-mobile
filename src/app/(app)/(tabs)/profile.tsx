import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { Avatar, SectionTitle } from '@/components/ui/Basics';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { cardStyles } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import type { KycStatus, UserSettings } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatAccountNumber, formatPhone } from '@/utils/format';

const KYC_BADGE: Record<KycStatus, { label: string; tone: BadgeTone }> = {
  verified: { label: 'KYC Verified', tone: 'success' },
  pending: { label: 'KYC Pending', tone: 'warning' },
  failed: { label: 'KYC Failed', tone: 'error' },
  unverified: { label: 'Not verified', tone: 'neutral' },
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    services.profile
      .getSettings()
      .then((result) => {
        if (active) setSettings(result);
      })
      .catch((error) => {
        if (active) setSettingsError(getErrorMessage(error, 'Could not load settings.'));
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleSetting = async (key: keyof UserSettings, value: boolean) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, [key]: value });
    setSaving(true);
    setSettingsError(null);
    try {
      const updated = await services.profile.updateSettings({ [key]: value });
      setSettings(updated);
    } catch (error) {
      setSettings(previous);
      setSettingsError(getErrorMessage(error, 'Could not save the setting.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutOpen(false);
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const name = user?.fullName ?? 'Student';
  const kyc = KYC_BADGE[user?.kycStatus ?? 'unverified'];

  return (
    <Screen contentStyle={styles.content}>
      <TestModeBanner compact />

      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Profile & Security
        </Text>
        <Badge label={kyc.label} tone={kyc.tone} dot />
      </View>

      {/* Personal card */}
      <View style={styles.personalCard}>
        <Avatar name={name} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.account}>Account · {formatAccountNumber(user?.accountNumber ?? '')}</Text>
          <Text style={styles.contact} numberOfLines={1}>
            {user?.phone ? formatPhone(user.phone) : ''} · {user?.email ?? ''}
          </Text>
        </View>
      </View>

      {/* Account */}
      <View>
        <SectionTitle title="Account" />
        <View style={cardStyles.list}>
          <ListRow
            icon="account-edit-outline"
            title="Personal information"
            subtitle="Name, phone, email and university"
            showChevron
            onPress={() => router.push('/profile/personal')}
          />
          <View style={cardStyles.divider} />
          <ListRow
            icon="plus-circle-outline"
            title="Add money to wallet"
            subtitle="Fund your Main Wallet (test funding)"
            showChevron
            onPress={() => router.push('/wallet/fund')}
          />
          <View style={cardStyles.divider} />
          <ListRow
            icon="bell-ring-outline"
            title="Notification settings"
            subtitle="Choose the alerts you receive"
            showChevron
            onPress={() => router.push('/profile/notifications')}
          />
          <View style={cardStyles.divider} />
          <ListRow
            icon="help-circle-outline"
            title="Help and support"
            subtitle="FAQs and contact options"
            showChevron
            onPress={() => router.push('/profile/help')}
          />
        </View>
      </View>

      {/* Security */}
      <View>
        <SectionTitle title="Security settings" actionLabel="Manage" onAction={() => router.push('/profile/security')} />
        <View style={cardStyles.list}>
          {settings ? (
            <>
              <SwitchRow
                icon="fingerprint"
                title="Biometric login"
                subtitle="Use Face ID or fingerprint to open the app"
                value={settings.biometricLogin}
                onValueChange={(value) => toggleSetting('biometricLogin', value)}
                disabled={saving}
              />
              <View style={cardStyles.divider} />
              <SwitchRow
                icon="shield-account-outline"
                title="Biometric for transfers"
                subtitle="Confirm payments with Face ID or fingerprint"
                value={settings.biometricTransfers}
                onValueChange={(value) => toggleSetting('biometricTransfers', value)}
                disabled={saving}
              />
              <View style={cardStyles.divider} />
            </>
          ) : null}
          <ListRow
            icon="lock-outline"
            title="Transaction PIN"
            subtitle="Change your 4-digit payment PIN"
            showChevron
            onPress={() => router.push('/profile/security')}
          />
          <View style={cardStyles.divider} />
          <ListRow
            icon="lock-reset"
            title="Change password"
            subtitle="Update your login password"
            showChevron
            onPress={() => router.push('/profile/security')}
          />
          <View style={cardStyles.divider} />
          <ListRow
            icon="badge-account-outline"
            title={`Verification status (Tier ${user?.kycTier ?? 0})`}
            showChevron
            onPress={() => router.push('/kyc')}
          />
        </View>
        {settingsError ? <Text style={styles.settingsError}>{settingsError}</Text> : null}
      </View>

      {/* Device preview */}
      <View>
        <SectionTitle title="Device management" actionLabel="View devices" onAction={() => router.push('/profile/security')} />
        <View style={styles.deviceCard}>
          <View style={styles.deviceIcon}>
            <Icon name="cellphone" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.deviceTitle}>This device</Text>
            <Text style={styles.deviceSub}>Active now · Lagos</Text>
          </View>
          <Badge label="Current" tone="neutral" />
        </View>
      </View>

      <AppButton title="Log out" onPress={() => setLogoutOpen(true)} variant="danger" icon="logout" />

      <ConfirmDialog
        visible={logoutOpen}
        title="Log out of Campus Wallet?"
        message="You will need your password and PIN to log in again."
        confirmLabel="Log out"
        tone="danger"
        loading={loggingOut}
        onConfirm={confirmLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 108, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.h1, fontSize: 26, flexShrink: 1 },
  personalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  name: { ...typography.h3, fontSize: 17 },
  account: { fontFamily: fonts.mono, fontSize: 12, color: colors.primary, marginTop: 2 },
  contact: { ...typography.small, marginTop: 3, fontSize: 11.5 },
  settingsError: { ...typography.small, color: colors.error, marginTop: spacing.xs },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  deviceIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceTitle: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.text },
  deviceSub: { ...typography.small, marginTop: 1 },
});
