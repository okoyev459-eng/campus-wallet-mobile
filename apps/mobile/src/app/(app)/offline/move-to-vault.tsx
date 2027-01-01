import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { VAULT_AMOUNTS } from '@/constants/services';
import { colors, fonts, gradients, radius, spacing } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import { formatAccountNumber, formatKobo, parseNairaToKobo } from '@/utils/format';
import { amountError } from '@/utils/validation';

export default function MoveToVaultScreen() {
  const router = useRouter();
  const { wallet } = useWallet();
  const sheet = useConfirmPayment();
  const [amount, setAmount] = useState('1000');
  const [error, setError] = useState<string | null>(null);

  const mainKobo = wallet?.mainKobo ?? 0;
  const vaultKobo = wallet?.vaultKobo ?? 0;
  const amountKobo = parseNairaToKobo(amount) ?? 0;
  const vaultAfter = vaultKobo + amountKobo;

  const handleOpen = () => {
    const nextError = amountError(amount, { minKobo: 10000, maxKobo: mainKobo, label: 'Amount' });
    setError(nextError);
    if (nextError) return;
    sheet.open();
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title={`Move ${formatKobo(amountKobo)} to Offline Vault`}
            onPress={handleOpen}
            icon="arrow-down"
          />
          <Text style={styles.secureNote}>No fee. You confirm with your transaction PIN.</Text>
        </View>
      }
    >
      <AppHeader
        back
        title="Move to Offline Vault"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/offline'))}
        right={<Icon name="lock-outline" size={19} color={colors.primary} />}
      />

      <TestModeBanner compact />

      {/* Summary */}
      <Card style={styles.summary}>
        <View style={styles.accountRow}>
          <View style={styles.mainIcon}>
            <Icon name="wallet-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.accountLabel}>From · Main Wallet</Text>
            <Text style={styles.accountAmount}>{wallet ? formatKobo(mainKobo) : '—'}</Text>
            <Text style={styles.accountNumber}>{formatAccountNumber(wallet?.accountNumber ?? '0123456789')}</Text>
          </View>
        </View>

        <View style={styles.arrowRow}>
          <Icon name="arrow-down" size={20} color={colors.primary} />
          <View style={styles.arrowLine} />
        </View>

        <LinearGradient colors={[...gradients.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.vaultRow}>
          <View style={styles.vaultIcon}>
            <Icon name="wifi-off" size={18} color={colors.heroMid} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.vaultLabel}>To · Offline Vault</Text>
            <Text style={styles.vaultAmount}>{wallet ? formatKobo(vaultKobo) : '—'}</Text>
          </View>
        </LinearGradient>
      </Card>

      {/* Amount */}
      <Card style={styles.amountCard}>
        <AmountField
          label="Amount to move"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (error) setError(null);
          }}
          error={error ?? undefined}
          quickAmounts={VAULT_AMOUNTS}
        />
        <Text style={styles.afterText}>
          Offline Vault after this move: {formatKobo(vaultAfter)}
        </Text>
      </Card>

      <Card variant="tinted">
        <View style={styles.infoRow}>
          <Icon name="information-outline" size={18} color={colors.info} />
          <Text style={styles.infoText}>
            QR money always enters the Offline Vault. Moving money from your Main Wallet to the vault is the only way
            to add money to the vault.
          </Text>
        </View>
      </Card>

      <PaymentConfirmSheet
        visible={sheet.visible}
        title="Confirm vault move"
        amountKobo={amountKobo}
        confirmLabel={`Move ${formatKobo(amountKobo)}`}
        rows={[
          { label: 'From', value: 'Main Wallet' },
          { label: 'To', value: 'Offline Vault' },
          { label: 'Fee', value: '₦0.00' },
          { label: 'Vault after move', value: formatKobo(vaultAfter) },
        ]}
        note="QR money received enters this vault. You can still use it for QR payments only."
        onCancel={sheet.close}
        onConfirm={(pin) =>
          sheet.confirm(pin, (p) => services.wallet.moveToVault({ amountKobo, pin: p }), '/transfer/result')
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  summary: { marginBottom: spacing.md, padding: spacing.lg },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mainIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountLabel: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  accountAmount: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.text, marginTop: 1 },
  accountNumber: { fontFamily: fonts.mono, fontSize: 10.5, color: colors.textMuted, marginTop: 1 },
  arrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingLeft: 12 },
  arrowLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.outline },
  vaultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
  vaultIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultLabel: { fontFamily: fonts.body, fontSize: 11.5, color: '#DDD6FE' },
  vaultAmount: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.white, marginTop: 1 },
  amountCard: { marginBottom: spacing.md },
  afterText: { marginTop: spacing.md, fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  infoText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
