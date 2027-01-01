import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { DetailList, KeyValueRow } from '@/components/ui/Basics';
import { Screen } from '@/components/ui/Screen';
import { StatusView, type ResultStatus } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import type { Transaction } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime, formatKobo } from '@/utils/format';

const SUCCESS_TITLE: Record<string, string> = {
  airtime: 'Airtime purchase successful',
  data: 'Data purchase successful',
  electricity: 'Electricity payment successful',
  tv: 'TV subscription successful',
  internet: 'Internet payment successful',
  collection: 'Campus dues paid',
  deposit: 'Wallet funded (test)',
};

function describe(tx: Transaction): { status: ResultStatus; title: string; message: string } {
  if (tx.status === 'pending') {
    return {
      status: 'pending',
      title: 'Payment pending',
      message: tx.statusNote ?? 'The payment is waiting for confirmation from the provider.',
    };
  }
  if (tx.status === 'failed') {
    return { status: 'failed', title: 'Payment failed', message: tx.statusNote ?? 'The payment did not go through.' };
  }
  const amount = formatKobo(tx.amountKobo);
  if (tx.type === 'deposit') {
    return {
      status: 'success',
      title: 'Wallet funded (test)',
      message: `${amount} was added to your Main Wallet as a simulated test credit. No real money moved.`,
    };
  }
  return {
    status: 'success',
    title: SUCCESS_TITLE[tx.type] ?? 'Payment successful',
    message: `${amount} paid for ${tx.title}. (Test transaction)`,
  };
}

export default function PaymentResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ txId?: string }>();
  const txId = typeof params.txId === 'string' ? params.txId : '';
  const { getTransaction, reload } = useWallet();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(Boolean(txId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!txId) return;
    let active = true;
    getTransaction(txId)
      .then((result) => {
        if (!active) return;
        setTx(result);
        setError(null);
        reload().catch(() => undefined);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load this payment.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [txId, getTransaction, reload]);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={typography.small}>Checking the payment status…</Text>
      </Screen>
    );
  }

  if (error || !tx) {
    return (
      <Screen footer={<AppButton title="Done" onPress={() => router.replace('/home')} />}>
        <AppHeader title="Payment" onBack={() => router.replace('/home')} />
        <StatusView
          status="failed"
          title="Payment not found"
          message={error ?? (txId ? 'This payment is not available.' : 'No payment was selected.')}
        />
      </Screen>
    );
  }

  const copy = describe(tx);
  const badge: { label: string; tone: BadgeTone } =
    tx.status === 'completed'
      ? { label: 'Completed', tone: 'success' }
      : tx.status === 'pending'
        ? { label: 'Pending', tone: 'warning' }
        : { label: 'Failed', tone: 'error' };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {copy.status === 'failed' ? (
            <AppButton title="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} icon="arrow-left" />
          ) : (
            <AppButton title="Done" onPress={() => router.replace('/home')} />
          )}
          <AppButton
            title="View receipt"
            onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: tx.id } })}
            variant="secondary"
          />
        </View>
      }
    >
      <AppHeader
        title="Payment"
        onBack={() => router.replace('/home')}
        right={
          <Text style={styles.close} onPress={() => router.replace('/home')} accessibilityRole="button">
            Close
          </Text>
        }
      />

      <TestModeBanner compact />

      <StatusView status={copy.status} title={copy.title} message={copy.message} />

      <DetailList>
        <KeyValueRow label="Amount" value={formatKobo(tx.amountKobo)} />
        <KeyValueRow label="Description" value={tx.title} />
        {(tx.details ?? []).map((row, index) => (
          <KeyValueRow key={`${row.label}-${index}`} label={row.label} value={row.value} />
        ))}
        <KeyValueRow label="Fee" value={formatKobo(tx.feeKobo)} />
        <KeyValueRow label="Date" value={formatDateTime(tx.createdAt)} />
        <KeyValueRow label="Reference" value={tx.reference} mono />
        <View style={styles.badgeRow}>
          <Text style={styles.badgeLabel}>Status</Text>
          <Badge label={badge.label} tone={badge.tone} dot />
        </View>
      </DetailList>

      {tx.simulated ? <Text style={styles.simNote}>Simulated test payment. No real money moved.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  footer: { gap: spacing.sm, paddingTop: spacing.md },
  close: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: colors.textMuted, paddingHorizontal: 4 },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
  badgeLabel: { fontFamily: 'Manrope_400Regular', fontSize: 12, color: colors.textMuted },
  simNote: { ...typography.small, textAlign: 'center', marginTop: spacing.md },
});
