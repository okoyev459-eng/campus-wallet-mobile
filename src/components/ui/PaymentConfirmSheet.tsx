import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { config, testCredentials } from '@/constants/config';
import { colors, fonts, radius, shadow, spacing, typography } from '@/constants/theme';
import { formatKobo } from '@/utils/format';
import { getErrorMessage } from '@/utils/errors';
import { AppButton } from './AppButton';
import { PinInput } from './PinInput';

export type ConfirmRow = { label: string; value: string };

type PaymentConfirmSheetProps = {
  visible: boolean;
  title: string;
  amountKobo: number;
  rows: ConfirmRow[];
  confirmLabel: string;
  onCancel: () => void;
  /** The screen calls its service here. Throw an error to show it inside the sheet. */
  onConfirm: (pin: string) => Promise<void>;
  note?: string;
};

/** Bottom sheet with a summary and transaction PIN entry for payments. */
export function PaymentConfirmSheet({
  visible,
  title,
  amountKobo,
  rows,
  confirmLabel,
  onCancel,
  onConfirm,
  note,
}: PaymentConfirmSheetProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCancel = () => {
    if (loading) return;
    setPin('');
    setError(null);
    onCancel();
  };

  const handleConfirm = async () => {
    if (pin.length !== 4) {
      setError('Enter your 4-digit transaction PIN.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await onConfirm(pin);
      setPin('');
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e, 'The payment was not completed. Try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleCancel}>
      <KeyboardAvoidingView
        style={styles.wrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={handleCancel} accessibilityLabel="Close confirmation" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.amount}>{formatKobo(amountKobo)}</Text>

            <View style={styles.summary}>
              {rows.map((row, index) => (
                <View key={`${row.label}-${index}`} style={styles.row}>
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  <Text style={styles.rowValue}>{row.value}</Text>
                </View>
              ))}
            </View>

            {note ? <Text style={styles.note}>{note}</Text> : null}

            <Text style={styles.pinLabel}>Enter transaction PIN</Text>
            <PinInput
              value={pin}
              onChangeText={(value) => {
                setPin(value);
                if (error) setError(null);
              }}
              error={error ?? undefined}
              autoFocus={visible}
              testID="confirm-pin-input"
            />
            {config.testMode ? <Text style={styles.testHint}>Test mode PIN: {testCredentials.pin}</Text> : null}

            <View style={styles.actions}>
              <AppButton title={confirmLabel} onPress={handleConfirm} loading={loading} icon="shield-check-outline" />
              <AppButton title="Cancel" onPress={handleCancel} variant="secondary" disabled={loading} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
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
  title: { ...typography.h3, textAlign: 'center' },
  amount: { ...typography.h1, fontSize: 30, textAlign: 'center', marginTop: 4, marginBottom: spacing.md },
  summary: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowLabel: { ...typography.small, fontSize: 12.5 },
  rowValue: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.text, flexShrink: 1, textAlign: 'right' },
  note: { ...typography.small, marginBottom: spacing.sm, lineHeight: 18 },
  pinLabel: { ...typography.labelLarge, fontSize: 13, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.xs },
  testHint: {
    textAlign: 'center',
    marginTop: spacing.sm,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.info,
  },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
});
