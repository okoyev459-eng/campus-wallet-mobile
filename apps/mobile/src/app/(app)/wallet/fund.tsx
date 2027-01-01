import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { config } from '@/constants/config';
import { colors, fonts, gradients, radius, shadow, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWallet } from '@/features/wallet/WalletProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { formatAccountNumber, formatKobo, parseNairaToKobo } from '@/utils/format';
import { amountError } from '@/utils/validation';

const TEST_ACCOUNT_NUMBER = '9988776654';

export default function FundWalletScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { wallet, refresh } = useWallet();
  const [amount, setAmount] = useState('1000');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const amountKobo = parseNairaToKobo(amount) ?? 0;

  const copyAccount = async () => {
    await Clipboard.setStringAsync(TEST_ACCOUNT_NUMBER);
    setNotice('Test account number copied.');
  };

  const handleOpen = () => {
    const next = amountError(amount, { minKobo: 10000, maxKobo: 50000000, label: 'Deposit' });
    setError(next);
    if (next) return;
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await services.wallet.fundWallet({ amountKobo });
      await refresh().catch(() => undefined);
      setConfirmOpen(false);
      router.replace({ pathname: '/payments/result', params: { txId: result.transaction.id } });
    } catch (e) {
      setConfirmOpen(false);
      setError(getErrorMessage(e, 'Could not add test funds.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <AppHeader back title="Add money" onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />

      <TestModeBanner />

      <Text style={styles.lead}>
        In production, deposits go to a bank account or virtual account given by the backend. The deposit endpoint is
        still an open question for the backend team.
      </Text>

      {/* Test funding account */}
      <LinearGradient colors={[...gradients.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.account}>
        <View style={styles.accountTop}>
          <Text style={styles.accountLabel}>TEST FUNDING ACCOUNT</Text>
          <Icon name="bank-outline" size={20} color="#DDD6FE" />
        </View>
        <Text style={styles.accountName}>CAMPUS WALLET / {(user?.fullName ?? 'STUDENT').toUpperCase()}</Text>
        <Text style={styles.accountNumber}>{formatAccountNumber(TEST_ACCOUNT_NUMBER)}</Text>
        <Text style={styles.accountBank}>Campus Wallet Test Bank (test data only)</Text>
        <Pressable
          onPress={copyAccount}
          accessibilityRole="button"
          accessibilityLabel="Copy test account number"
          style={({ pressed }) => [styles.copyBtn, pressed && { opacity: 0.85 }]}
        >
          <Icon name="content-copy" size={15} color={colors.heroMid} />
          <Text style={styles.copyText}>Copy account number</Text>
        </Pressable>
        <Text style={styles.warning}>Do not send real money to this test account.</Text>
      </LinearGradient>

      {notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <Card style={styles.currentCard}>
        <Text style={styles.currentLabel}>Main Wallet balance</Text>
        <Text style={styles.currentValue}>{wallet ? formatKobo(wallet.mainKobo) : '—'}</Text>
      </Card>

      {/* Test deposit */}
      <Card style={styles.simulateCard}>
        <Text style={styles.sectionTitle}>Simulate a test deposit</Text>
        <Text style={styles.sectionText}>
          Adds a clearly labelled test credit to your Main Wallet through the mock service. The balance never changes
          on the device; the mock backend owns the test ledger.
        </Text>
        <View style={{ marginTop: spacing.md }}>
          <AmountField
            label="Deposit amount (naira)"
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              if (error) setError(null);
            }}
            error={error ?? undefined}
            quickAmounts={[1000, 2500, 5000]}
          />
        </View>
        <AppButton
          title={`Add ${formatKobo(amountKobo)} test funds`}
          onPress={handleOpen}
          icon="plus-circle-outline"
          style={{ marginTop: spacing.lg }}
        />
        {config.testMode ? (
          <Text style={styles.hint}>Maximum test deposit: ₦500,000 per action.</Text>
        ) : null}
      </Card>

      <ConfirmDialog
        visible={confirmOpen}
        title="Add test funds?"
        message={`${formatKobo(amountKobo)} will be added to your Main Wallet as simulated test money. No real money moves.`}
        confirmLabel="Add test funds"
        loading={loading}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { ...typography.body, color: colors.textMuted, lineHeight: 21, marginBottom: spacing.md },
  account: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.xs, ...shadow.hero },
  accountTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  accountLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, letterSpacing: 1.1, color: '#C4B5FD' },
  accountName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.white },
  accountNumber: { fontFamily: fonts.displayExtraBold, fontSize: 28, lineHeight: 34, color: colors.white, marginTop: 2 },
  accountBank: { fontFamily: fonts.body, fontSize: 12, color: '#DDD6FE' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    backgroundColor: colors.lavender,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginTop: spacing.sm,
  },
  copyText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.heroMid },
  warning: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#FDE68A', marginTop: spacing.sm },
  notice: { ...typography.small, color: colors.onSuccessContainer, marginTop: spacing.sm, textAlign: 'center' },
  currentCard: { marginTop: spacing.md, marginBottom: spacing.md, padding: spacing.lg },
  currentLabel: { ...typography.small },
  currentValue: { fontFamily: fonts.displayExtraBold, fontSize: 24, color: colors.text, marginTop: 2 },
  simulateCard: { padding: spacing.lg },
  sectionTitle: { ...typography.h3, fontSize: 16 },
  sectionText: { ...typography.small, lineHeight: 18, marginTop: 4 },
  hint: { ...typography.small, textAlign: 'center', marginTop: spacing.sm },
});
