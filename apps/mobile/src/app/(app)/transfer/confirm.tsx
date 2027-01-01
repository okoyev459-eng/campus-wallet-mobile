import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { KeyValueRow } from '@/components/ui/Basics';
import { Icon } from '@/components/ui/Icon';
import { PinInput } from '@/components/ui/PinInput';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { bankName } from '@/constants/banks';
import { config, testCredentials } from '@/constants/config';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { formatAccountNumber, formatKobo, initials } from '@/utils/format';
import { isPin, isTenDigits } from '@/utils/validation';

export default function ConfirmTransferScreen() {
  const router = useRouter();
  const { refresh } = useWallet();
  const params = useLocalSearchParams<{
    bankCode?: string;
    accountNumber?: string;
    accountName?: string;
    amountKobo?: string;
    remark?: string;
  }>();

  const bankCode = typeof params.bankCode === 'string' ? params.bankCode : '';
  const accountNumber = typeof params.accountNumber === 'string' ? params.accountNumber : '';
  const accountName = typeof params.accountName === 'string' ? params.accountName : '';
  const amountKobo = Number(typeof params.amountKobo === 'string' ? params.amountKobo : '0');
  const remark = typeof params.remark === 'string' ? params.remark : '';

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bioSubmitting, setBioSubmitting] = useState(false);

  const validDraft = Boolean(bankCode) && isTenDigits(accountNumber) && accountName.length > 0 && amountKobo > 0;
  const busy = submitting || bioSubmitting;

  const runTransfer = async (authMethod: 'pin' | 'biometric_test') => {
    if (authMethod === 'pin' && !isPin(pin)) {
      setError('Enter your 4-digit transaction PIN.');
      return;
    }
    setError(null);
    if (authMethod === 'pin') setSubmitting(true);
    else setBioSubmitting(true);
    try {
      const tx = await services.wallet.transfer({
        bankCode,
        accountNumber,
        accountName,
        amountKobo,
        remark: remark || undefined,
        pin: authMethod === 'pin' ? pin : undefined,
        authMethod,
        idempotencyKey: `cw-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      await refresh().catch(() => undefined);
      router.replace({ pathname: '/transfer/result', params: { txId: tx.id } });
    } catch (e) {
      setError(getErrorMessage(e, 'The transfer was not completed. Try again.'));
    } finally {
      setSubmitting(false);
      setBioSubmitting(false);
    }
  };

  if (!validDraft) {
    return (
      <Screen>
        <AppHeader back title="Confirm transfer" onBack={() => router.replace('/send')} />
        <Card style={{ gap: spacing.md }}>
          <Text style={typography.h3}>Transfer details are missing</Text>
          <Text style={typography.small}>Go back to the send money form and enter the recipient and amount again.</Text>
          <AppButton title="Back to send money" onPress={() => router.replace('/send')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title={`Confirm and pay ${formatKobo(amountKobo)}`}
            onPress={() => runTransfer('pin')}
            loading={submitting}
            disabled={busy}
          />
          <Text style={styles.secureNote}>Secured with your transaction PIN. Never share your PIN.</Text>
        </View>
      }
    >
      <AppHeader
        back
        title="Confirm transfer"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/send'))}
        right={
          <View style={styles.lockCircle}>
            <Icon name="shield-check-outline" size={20} color={colors.primary} />
          </View>
        }
      />

      <TestModeBanner compact />

      {/* Amount summary */}
      <Card style={styles.summary}>
        <Text style={styles.summaryLabel}>You are sending</Text>
        <Text style={styles.summaryAmount}>{formatKobo(amountKobo)}</Text>
        <View style={styles.recipientChip}>
          <View style={styles.recipientAvatar}>
            <Text style={styles.recipientInitials}>{initials(accountName)}</Text>
          </View>
          <Text style={styles.recipientName}>
            {accountName} · {bankName(bankCode)}
          </Text>
        </View>
        <Text style={styles.recipientAccount}>{formatAccountNumber(accountNumber)}</Text>
      </Card>

      {/* Details */}
      <Card style={styles.details}>
        <KeyValueRow label="From" value="Main Wallet" />
        <KeyValueRow label="Remark" value={remark || 'None'} />
        <KeyValueRow label="Transfer fee" value="₦0.00" tint={colors.onSuccessContainer} />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total debit</Text>
          <Text style={styles.totalValue}>{formatKobo(amountKobo)}</Text>
        </View>
      </Card>

      {/* PIN */}
      <Card style={styles.pinCard}>
        <View style={styles.pinHeader}>
          <Text style={styles.pinTitle}>Enter transaction PIN</Text>
          <Text style={styles.forgot} onPress={() => router.push('/profile/security')} accessibilityRole="button">
            Forgot PIN?
          </Text>
        </View>
        <PinInput
          value={pin}
          onChangeText={(value) => {
            setPin(value);
            if (error) setError(null);
          }}
          error={error ?? undefined}
          label="Transaction PIN"
        />
        {config.testMode ? (
          <Text style={styles.testHint}>
            Test PIN: {testCredentials.pin}. Tip: add [pending] or [failed] to the remark on the send form to preview
            those results.
          </Text>
        ) : null}

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <Pressable
          onPress={() => runTransfer('biometric_test')}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Confirm with Face ID or fingerprint"
          style={({ pressed }) => [styles.biometricBtn, pressed && { opacity: 0.8 }, busy && { opacity: 0.5 }]}
        >
          <Icon name="fingerprint" size={22} color={colors.primary} />
          <Text style={styles.biometricText}>{bioSubmitting ? 'Checking biometrics…' : 'Confirm with Face ID / fingerprint'}</Text>
        </Pressable>
        {config.testMode ? <Text style={styles.bioHint}>Test mode: the biometric check is simulated.</Text> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  lockCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { alignItems: 'center', gap: spacing.xs, marginBottom: spacing.md },
  summaryLabel: { ...typography.small },
  summaryAmount: { fontFamily: fonts.displayExtraBold, fontSize: 36, lineHeight: 42, color: colors.text },
  recipientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.full,
    paddingLeft: 4,
    paddingRight: spacing.md,
    paddingVertical: 4,
    marginTop: spacing.xs,
    maxWidth: '100%',
  },
  recipientAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientInitials: { fontFamily: fonts.displayBold, fontSize: 10, color: colors.primary },
  recipientName: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.text, flexShrink: 1 },
  recipientAccount: { fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted },
  details: { marginBottom: spacing.md, paddingVertical: spacing.sm },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm },
  totalLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  totalValue: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.primary },
  pinCard: { gap: spacing.md },
  pinHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pinTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.text },
  forgot: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary },
  testHint: { textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 16, color: colors.info },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.outline },
  dividerText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.textMuted },
  biometricBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
    paddingHorizontal: spacing.md,
  },
  biometricText: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.primary, flexShrink: 1 },
  bioHint: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
});
