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
import { formatAccountNumber, formatDateTime, formatKobo } from '@/utils/format';

type ResultCopy = { status: ResultStatus; title: string; message: string };

function describeResult(tx: Transaction): ResultCopy {
  const amount = formatKobo(tx.amountKobo);
  if (tx.status === 'pending') {
    return {
      status: 'pending',
      title: 'Transfer pending',
      message:
        'We are waiting for the bank to confirm this transfer. The status updates when the backend confirms it.',
    };
  }
  if (tx.status === 'failed') {
    return {
      status: 'failed',
      title: 'Transfer failed',
      message: tx.statusNote ?? 'The transfer did not go through. No money left your wallet.',
    };
  }
  if (tx.type === 'vault_move') {
    return {
      status: 'success',
      title: 'Moved to Offline Vault',
      message: `${amount} is now in your Offline Vault.`,
    };
  }
  if (tx.type === 'qr_receive') {
    return {
      status: 'success',
      title: 'Money added to Offline Vault',
      message: `${amount} from ${tx.counterpartyName ?? 'the sender'} entered your Offline Vault.`,
    };
  }
  return {
    status: 'success',
    title: 'Transfer successful',
    message: `${amount} was sent to ${tx.counterpartyName ?? 'the recipient'}. (Test transaction)`,
  };
}

function statusBadge(tx: Transaction): { label: string; tone: BadgeTone } {
  if (tx.status === 'completed') return { label: 'Completed', tone: 'success' };
  if (tx.status === 'pending') return { label: 'Pending', tone: 'warning' };
  return { label: 'Failed', tone: 'error' };
}

export default function TransferResultScreen() {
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
        if (active) setError(getErrorMessage(e, 'Could not load this transaction.'));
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
        <Text style={typography.small}>Checking the transaction status…</Text>
      </Screen>
    );
  }

  if (error || !tx) {
    return (
      <Screen footer={<AppButton title="Done" onPress={() => router.replace('/home')} />}>
        <AppHeader title="Result" />
        <StatusView
          status="failed"
          title="Transaction not found"
          message={error ?? (txId ? 'This transaction is not available.' : 'No transaction was selected.')}
        />
      </Screen>
    );
  }

  const copy = describeResult(tx);
  const badge = statusBadge(tx);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {copy.status === 'failed' ? (
            <>
              <AppButton title="Try again" onPress={() => router.replace('/send')} icon="refresh" />
              <AppButton title="Done" onPress={() => router.replace('/home')} variant="secondary" />
            </>
          ) : (
            <>
              <AppButton title="Done" onPress={() => router.replace('/home')} />
              <AppButton
                title="View receipt"
                onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: tx.id } })}
                variant="secondary"
              />
            </>
          )}
        </View>
      }
    >
      <AppHeader
        title={tx.type === 'transfer' ? 'Transfer' : 'Result'}
        onBack={() => router.replace('/home')}
        right={<Text style={styles.close} onPress={() => router.replace('/home')} accessibilityRole="button">Close</Text>}
      />

      <TestModeBanner compact />

      <StatusView status={copy.status} title={copy.title} message={copy.message} />

      <DetailList>
        <KeyValueRow label="Amount" value={formatKobo(tx.amountKobo)} />
        {tx.counterpartyName ? (
          <KeyValueRow label={tx.type === 'qr_receive' ? 'Sender' : 'Recipient'} value={tx.counterpartyName} />
        ) : null}
        {tx.counterpartyBank ? <KeyValueRow label="Bank" value={tx.counterpartyBank} /> : null}
        {tx.counterpartyAccount ? (
          <KeyValueRow label="Account number" value={formatAccountNumber(tx.counterpartyAccount)} mono />
        ) : null}
        {tx.remark ? <KeyValueRow label="Remark" value={tx.remark} /> : null}
        <KeyValueRow label="Transfer fee" value={formatKobo(tx.feeKobo)} />
        <KeyValueRow label="Date" value={formatDateTime(tx.createdAt)} />
        <KeyValueRow label="Reference" value={tx.reference} mono />
        <View style={styles.badgeRow}>
          <Text style={styles.badgeLabel}>Status</Text>
          <Badge label={badge.label} tone={badge.tone} dot />
        </View>
      </DetailList>

      {tx.simulated ? <Text style={styles.simNote}>Simulated test transaction. No real money moved.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  footer: { gap: spacing.sm, paddingTop: spacing.md },
  close: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: colors.textMuted, paddingHorizontal: 4 },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  badgeLabel: { fontFamily: 'Manrope_400Regular', fontSize: 12, color: colors.textMuted },
  simNote: { ...typography.small, textAlign: 'center', marginTop: spacing.md },
});
