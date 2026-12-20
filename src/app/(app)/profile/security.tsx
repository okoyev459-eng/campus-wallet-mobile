import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputProps,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { cardStyles } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, radius, shadow, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import type { DeviceSession, KycStatus, UserSettings } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';
import { isPin } from '@/utils/validation';

const KYC_BADGE: Record<KycStatus, { label: string; tone: BadgeTone }> = {
  verified: { label: 'Verified', tone: 'success' },
  pending: { label: 'Pending', tone: 'warning' },
  failed: { label: 'Failed', tone: 'error' },
  unverified: { label: 'Not verified', tone: 'neutral' },
};

type DialogField = {
  key: string;
  label: string;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  maxLength?: number;
};

const PIN_FIELDS: DialogField[] = [
  { key: 'currentPin', label: 'Current PIN', placeholder: '4 digits', secure: true, keyboardType: 'number-pad', maxLength: 4 },
  { key: 'newPin', label: 'New PIN', placeholder: '4 digits', secure: true, keyboardType: 'number-pad', maxLength: 4 },
  { key: 'confirmPin', label: 'Confirm new PIN', placeholder: '4 digits', secure: true, keyboardType: 'number-pad', maxLength: 4 },
];

const PASSWORD_FIELDS: DialogField[] = [
  { key: 'currentPassword', label: 'Current password', placeholder: 'Enter current password', secure: true },
  { key: 'newPassword', label: 'New password', placeholder: 'Minimum 8 characters', secure: true },
  { key: 'confirmPassword', label: 'Confirm new password', placeholder: 'Repeat new password', secure: true },
];

type FormDialogProps = {
  visible: boolean;
  title: string;
  description: string;
  fields: DialogField[];
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void>;
};

function FormDialog({ visible, title, description, fields, submitLabel, onCancel, onSubmit }: FormDialogProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // The parent mounts this dialog only while it is open, so every open starts
  // with empty fields and no error message.
  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      await onSubmit(values);
      setValues({});
    } catch (e) {
      setError(getErrorMessage(e, 'Could not save the change. Try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={loading ? () => undefined : onCancel}>
      <KeyboardAvoidingView style={styles.modalWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={loading ? undefined : onCancel} accessibilityLabel="Close dialog" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Text style={styles.sheetText}>{description}</Text>
            <View style={{ gap: spacing.md, marginTop: spacing.md }}>
              {fields.map((field) => (
                <TextField
                  key={field.key}
                  label={field.label}
                  placeholder={field.placeholder}
                  value={values[field.key] ?? ''}
                  onChangeText={(text) =>
                    setValues((prev) => ({
                      ...prev,
                      [field.key]: field.key.toLowerCase().includes('pin') ? text.replace(/\D/g, '').slice(0, 4) : text,
                    }))
                  }
                  secureTextEntry={field.secure}
                  keyboardType={field.keyboardType}
                  maxLength={field.maxLength}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                />
              ))}
            </View>
            {error ? (
              <Text style={styles.dialogError} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <View style={styles.dialogActions}>
              <AppButton title={submitLabel} onPress={handleSubmit} loading={loading} />
              <AppButton title="Cancel" onPress={onCancel} variant="secondary" disabled={loading} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function SecurityScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pinDialog, setPinDialog] = useState(false);
  const [passwordDialog, setPasswordDialog] = useState(false);
  const [deviceToRemove, setDeviceToRemove] = useState<DeviceSession | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([services.profile.getSettings(), services.profile.getDevices()])
      .then(([nextSettings, nextDevices]) => {
        if (!active) return;
        setSettings(nextSettings);
        setDevices(nextDevices);
        setError(null);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load security settings.'));
      })
      .finally(() => {
        if (active) setLoading(false);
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

  const submitPin = async (values: Record<string, string>) => {
    if (!isPin(values.currentPin) || !isPin(values.newPin) || !isPin(values.confirmPin)) {
      throw new Error('All PIN fields must have 4 digits.');
    }
    if (values.newPin !== values.confirmPin) throw new Error('The new PIN and the confirm PIN do not match.');
    await services.profile.changePin({ currentPin: values.currentPin, newPin: values.newPin });
    setPinDialog(false);
    setNotice('Test mode: PIN changed for this app session. It resets to the seeded PIN when the app restarts.');
  };

  const submitPassword = async (values: Record<string, string>) => {
    if (!values.currentPassword) throw new Error('Enter your current password.');
    if ((values.newPassword ?? '').length < 8) throw new Error('The new password must be at least 8 characters.');
    if (values.newPassword !== values.confirmPassword) throw new Error('The new passwords do not match.');
    await services.profile.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
    setPasswordDialog(false);
    setNotice('Test mode: password changed for this app session. It resets to the seeded password when the app restarts.');
  };

  const confirmRemoveDevice = async () => {
    if (!deviceToRemove) return;
    setRemoving(true);
    try {
      await services.profile.removeDevice(deviceToRemove.id);
      setDeviceToRemove(null);
      setDevices(await services.profile.getDevices());
    } catch (e) {
      setDeviceToRemove(null);
      setError(getErrorMessage(e, 'Could not remove the device.'));
    } finally {
      setRemoving(false);
    }
  };

  const kyc = KYC_BADGE[user?.kycStatus ?? 'unverified'];

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppHeader
        back
        title="Security settings"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />

      <TestModeBanner compact text="TEST MODE · Security changes are simulated and reset when the app restarts." />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? (
        <View style={styles.noticeBox} accessibilityLiveRegion="polite">
          <Icon name="check-circle" size={18} color={colors.onSuccessContainer} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {/* Toggles */}
      {settings ? (
        <View style={[cardStyles.list, { marginBottom: spacing.lg }]}>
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
        </View>
      ) : null}

      {/* Credentials */}
      <Text style={styles.sectionTitle}>Pin and password</Text>
      <View style={[cardStyles.list, { marginBottom: spacing.lg }]}>
        <Pressable
          onPress={() => {
            setNotice(null);
            setPinDialog(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Change transaction PIN"
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.rowIcon}>
            <Icon name="lock-outline" size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Transaction PIN</Text>
            <Text style={styles.rowSub}>Change your 4-digit payment PIN</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </Pressable>
        <View style={cardStyles.divider} />
        <Pressable
          onPress={() => {
            setNotice(null);
            setPasswordDialog(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Change password"
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.rowIcon}>
            <Icon name="lock-reset" size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Change password</Text>
            <Text style={styles.rowSub}>Update your login password</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* KYC */}
      <Text style={styles.sectionTitle}>Verification</Text>
      <View style={[cardStyles.list, { marginBottom: spacing.lg }]}>
        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Icon name="badge-account-outline" size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Verification status (Tier {user?.kycTier ?? 0})</Text>
            <Text style={styles.rowSub}>NIN and facial liveness check</Text>
          </View>
          <Badge label={kyc.label} tone={kyc.tone} dot />
        </View>
        <View style={cardStyles.divider} />
        <Pressable
          onPress={() => router.push('/kyc')}
          accessibilityRole="button"
          accessibilityLabel="Open identity verification"
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.rowIcon}>
            <Icon name="account-check-outline" size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Open identity verification</Text>
            <Text style={styles.rowSub}>Start or repeat the KYC check</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Devices */}
      <Text style={styles.sectionTitle}>Device management</Text>
      <View style={cardStyles.list}>
        {devices.map((device, index) => (
          <View key={device.id}>
            {index > 0 ? <View style={cardStyles.divider} /> : null}
            <View style={styles.row}>
              <View style={styles.rowIcon}>
                <Icon name={device.platform === 'web' ? 'laptop' : 'cellphone'} size={19} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{device.current ? 'This device' : device.name}</Text>
                <Text style={styles.rowSub}>
                  {device.current
                    ? `Active now · ${device.location}`
                    : `Last active ${formatDateTime(device.lastActive)}`}
                </Text>
              </View>
              {device.current ? (
                <Badge label="This device" tone="neutral" />
              ) : (
                <Pressable
                  onPress={() => setDeviceToRemove(device)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${device.name}`}
                  hitSlop={8}
                  style={styles.removeBtn}
                >
                  <Icon name="trash-can-outline" size={19} color={colors.error} />
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </View>

      {pinDialog ? (
        <FormDialog
          visible
          title="Change transaction PIN"
          description="Enter your current PIN, then your new 4-digit PIN. (Test mode: the seeded PIN is 1234.)"
          fields={PIN_FIELDS}
          submitLabel="Change PIN"
          onCancel={() => setPinDialog(false)}
          onSubmit={submitPin}
        />
      ) : null}
      {passwordDialog ? (
        <FormDialog
          visible
          title="Change password"
          description="Enter your current password, then a new password of at least 8 characters."
          fields={PASSWORD_FIELDS}
          submitLabel="Change password"
          onCancel={() => setPasswordDialog(false)}
          onSubmit={submitPassword}
        />
      ) : null}
      <ConfirmDialog
        visible={Boolean(deviceToRemove)}
        title="Remove this device?"
        message={`${deviceToRemove?.name ?? 'This device'} will be signed out of Campus Wallet.`}
        confirmLabel="Remove device"
        tone="danger"
        loading={removing}
        onConfirm={confirmRemoveDevice}
        onCancel={() => setDeviceToRemove(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center' },
  error: { ...typography.small, color: colors.error, marginBottom: spacing.sm },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successContainer,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.onSuccessContainer },
  sectionTitle: { ...typography.h3, fontSize: 15, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 60 },
  rowPressed: { backgroundColor: colors.surfaceLow },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text },
  rowSub: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16, color: colors.textMuted, marginTop: 2 },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorContainer,
  },
  modalWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    maxHeight: '92%',
    ...shadow.hero,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceHighest,
    marginBottom: spacing.md,
  },
  sheetTitle: { ...typography.h3, fontSize: 18 },
  sheetText: { ...typography.small, lineHeight: 18, marginTop: 4 },
  dialogError: { ...typography.small, color: colors.error, marginTop: spacing.md },
  dialogActions: { gap: spacing.sm, marginTop: spacing.lg },
});
