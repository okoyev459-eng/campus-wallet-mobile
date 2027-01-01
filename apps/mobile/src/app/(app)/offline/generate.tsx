import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { QR_AMOUNTS } from '@/constants/services';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { services } from '@/services';
import { formatKobo, parseNairaToKobo } from '@/utils/format';
import { amountError } from '@/utils/validation';

export default function GenerateQrScreen() {
  const router = useRouter();
  const { wallet, refresh } = useWallet();
  const [amount, setAmount] = useState('450');
  const [note, setNote] = useState('Canteen food');
  const [error, setError] = useState<string | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const amountKobo = parseNairaToKobo(amount) ?? 0;
  const vaultKobo = wallet?.vaultKobo ?? 0;
  const vaultAfter = Math.max(0, vaultKobo - amountKobo);

  const handleOpen = () => {
    const nextError = amountError(amount, { minKobo: 10000, maxKobo: vaultKobo, label: 'Amount' });
    setError(nextError);
    if (nextError) return;
    setSheetVisible(true);
  };

  const handleConfirm = async (pin: string) => {
    const voucher = await services.qr.createVoucher({ amountKobo, note: note.trim() || undefined, pin });
    await refresh().catch(() => undefined);
    setSheetVisible(false);
    router.push({ pathname: '/offline/qr-ready', params: { id: voucher.id } });
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Generate QR code" onPress={handleOpen} icon="qrcode" />
          <Text style={styles.secureNote}>Secured with your transaction PIN</Text>
        </View>
      }
    >
      <AppHeader
        back
        title="Generate QR code"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/offline'))}
        right={<Icon name="lock-outline" size={19} color={colors.primary} />}
      />

      <TestModeBanner compact />

      {/* From vault */}
      <Card style={styles.fromCard}>
        <View style={styles.fromLeft}>
          <View style={styles.vaultIcon}>
            <Icon name="wifi-off" size={18} color={colors.onSuccessContainer} />
          </View>
          <View>
            <Text style={styles.fromLabel}>From · Offline Vault</Text>
            <Text style={styles.fromAmount}>{wallet ? formatKobo(vaultKobo) : '—'}</Text>
          </View>
        </View>
        <Text style={styles.available}>Available</Text>
      </Card>

      <Card style={styles.amountCard}>
        <AmountField
          label="Amount to send"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (error) setError(null);
          }}
          error={error ?? undefined}
          quickAmounts={QR_AMOUNTS}
        />
        <Text style={styles.afterText}>
          Offline Vault after this code: {formatKobo(vaultAfter)}
        </Text>
      </Card>

      <TextField
        label="Note (optional)"
        placeholder="What is this for?"
        value={note}
        onChangeText={setNote}
        maxLength={60}
      />

      {/* Pre-authorise */}
      <Card style={styles.preAuth}>
        <View style={styles.preAuthLeft}>
          <View style={styles.pinIcon}>
            <Icon name="lock-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.preAuthTitle}>Pre-authorise with PIN</Text>
            <Text style={styles.preAuthSub}>You confirm the code now. The receiver does not need your PIN.</Text>
          </View>
        </View>
        <View style={styles.onChip}>
          <Icon name="check" size={13} color={colors.white} />
          <Text style={styles.onChipText}>On</Text>
        </View>
      </Card>

      <Card variant="tinted">
        <View style={styles.noteRow}>
          <Icon name="timer-outline" size={18} color={colors.info} />
          <Text style={styles.noteText}>
            The QR code works for 5 minutes. Money leaves your Offline Vault when the other person scans it. The
            transfer syncs when network returns.
          </Text>
        </View>
      </Card>

      <PaymentConfirmSheet
        visible={sheetVisible}
        title="Confirm QR code"
        amountKobo={amountKobo}
        confirmLabel={`Create QR code for ${formatKobo(amountKobo)}`}
        rows={[
          { label: 'From', value: 'Offline Vault' },
          { label: 'Note', value: note.trim() || 'None' },
          { label: 'Valid for', value: '5 minutes' },
          { label: 'Fee', value: '₦0.00' },
        ]}
        note="Money stays in your vault until the other person scans the code."
        onCancel={() => setSheetVisible(false)}
        onConfirm={handleConfirm}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  fromCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  fromLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vaultIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fromLabel: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  fromAmount: { fontFamily: fonts.displayBold, fontSize: 16, color: colors.text, marginTop: 1 },
  available: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.textMuted },
  amountCard: { marginBottom: spacing.md },
  afterText: { marginTop: spacing.md, fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  preAuth: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  preAuthLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  pinIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preAuthTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.text },
  preAuthSub: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16, color: colors.textMuted, marginTop: 1 },
  onChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  onChipText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.white },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noteText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
