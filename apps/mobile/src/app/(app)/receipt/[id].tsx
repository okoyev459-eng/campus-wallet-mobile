import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { DetailList, KeyValueRow } from '@/components/ui/Basics';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { StatusView, type ResultStatus } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import type { Transaction } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatAccountNumber, formatDateTime, formatKobo, formatSignedKobo } from '@/utils/format';

function statusView(tx: Transaction): { status: ResultStatus; title: string; tone: BadgeTone; label: string } {
  if (tx.status === 'pending') return { status: 'pending', title: 'Transaction pending', tone: 'warning', label: 'Pending' };
  if (tx.status === 'failed') return { status: 'failed', title: 'Transaction failed', tone: 'error', label: 'Failed' };
  return { status: 'success', title: tx.title, tone: 'success', label: 'Completed' };
}

export default function ReceiptScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { getTransaction } = useWallet();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    // Always ask the service for the latest status. The receipt must not show a
    // stale pending state after the backend has confirmed the payment.
    getTransaction(id)
      .then((result) => {
        if (!active) return;
        setTx(result);
        setError(null);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load this receipt.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, getTransaction]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const copyReference = async () => {
    if (!tx) return;
    await Clipboard.setStringAsync(tx.reference);
    setNotice('Reference copied.');
  };

  const shareReceipt = async () => {
    if (!tx) return;
    const lines = [
      `Campus Wallet receipt${tx.simulated ? ' (TEST)' : ''}`,
      `Amount: ${formatSignedKobo(tx.amountKobo, tx.direction)}`,
      tx.counterpartyName ? `Counterparty: ${tx.counterpartyName}` : null,
      `Date: ${formatDateTime(tx.createdAt)}`,
      `Reference: ${tx.reference}`,
      `Status: ${tx.status}`,
      tx.simulated ? 'Simulated test transaction. No real money moved.' : null,
    ].filter(Boolean);
    try {
      await Share.share({ message: lines.join('\n'), title: 'Campus Wallet receipt' });
    } catch {
      await Clipboard.setStringAsync(lines.join('\n'));
      setNotice('Receipt copied. Sharing is not available on this device.');
    }
  };

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </Screen>
    );
  }

  if (error || !tx) {
    return (
      <Screen footer={<AppButton title="Back" onPress={close} />}>
        <AppHeader title="Receipt" onBack={close} />
        <StatusView
          status="failed"
          title="Receipt not found"
          message={error ?? (id ? 'This receipt is not available.' : 'No receipt was selected.')}
        />
      </Screen>
    );
  }

  const view = statusView(tx);
  const isIn = tx.direction === 'in';

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Done" onPress={() => router.replace('/home')} />
        </View>
      }
    >
      <AppHeader
        title="Receipt"
        onBack={close}
        right={
          <Pressable onPress={() => router.replace('/home')} accessibilityRole="button" accessibilityLabel="Close receipt">
            <Text style={styles.close}>Close</Text>
          </Pressable>
        }
      />

      <TestModeBanner compact />

      <StatusView
        status={view.status}
        title={view.title}
        message={`${formatSignedKobo(tx.amountKobo, tx.direction)} · ${formatDateTime(tx.createdAt)}`}
      />

      {/* Receipt card */}
      <View style={styles.receipt}>
        <View style={styles.receiptTop}>
          <View style={styles.brandRow}>
            <View style={styles.logoBox}>
              <Icon name="wallet" size={16} color={colors.white} />
            </View>
            <View>
              <Text style={styles.brandName}>Campus Wallet</Text>
              <Text style={styles.brandSub}>Transaction receipt</Text>
            </View>
          </View>
          <Badge label={view.label} tone={view.tone} dot />
        </View>

        <DetailList>
          <KeyValueRow label="Amount" value={formatSignedKobo(tx.amountKobo, tx.direction)} tint={isIn ? colors.onSuccessContainer : colors.text} />
          <KeyValueRow label="Type" value={tx.wallet === 'vault' ? 'Offline Vault' : 'Main Wallet'} />
          {tx.counterpartyName ? (
            <KeyValueRow label={tx.type === 'qr_receive' ? 'Sender' : 'Recipient'} value={tx.counterpartyName} />
          ) : null}
          {tx.counterpartyBank ? <KeyValueRow label="Bank" value={tx.counterpartyBank} /> : null}
          {tx.counterpartyAccount ? (
            <KeyValueRow label="Account number" value={formatAccountNumber(tx.counterpartyAccount)} mono />
          ) : null}
          {tx.remark ? <KeyValueRow label="Remark" value={tx.remark} /> : null}
          {(tx.details ?? []).map((row, index) => (
            <KeyValueRow key={`${row.label}-${index}`} label={row.label} value={row.value} />
          ))}
          <KeyValueRow label="Fee" value={formatKobo(tx.feeKobo)} />
          <KeyValueRow label="Date" value={formatDateTime(tx.createdAt)} />
          <KeyValueRow label="Reference" value={tx.reference} mono />
          {tx.statusNote ? <KeyValueRow label="Status note" value={tx.statusNote} /> : null}
        </DetailList>

        <View style={styles.perforation}>
          <View style={styles.notchLeft} />
          <View style={styles.dashLine} />
          <View style={styles.notchRight} />
        </View>

        <Text style={styles.receiptNote}>
          {tx.simulated
            ? 'Simulated test transaction. No real money moved. This receipt is not proof of payment.'
            : 'Keep this receipt for your records.'}
        </Text>
      </View>

      {notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <AppButton title="Copy reference" onPress={copyReference} variant="secondary" icon="content-copy" small />
        <AppButton title="Share receipt" onPress={shareReceipt} variant="secondary" icon="share-variant-outline" small />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center' },
  footer: { paddingTop: spacing.md },
  close: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.textMuted, paddingHorizontal: 4 },
  receipt: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.md,
  },
  receiptTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.text },
  brandSub: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textMuted },
  perforation: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -spacing.lg },
  notchLeft: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.background, marginLeft: -9 },
  notchRight: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.background, marginRight: -9 },
  dashLine: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.outline, marginHorizontal: spacing.sm },
  receiptNote: { ...typography.small, textAlign: 'center', lineHeight: 17 },
  notice: { ...typography.small, color: colors.onSuccessContainer, textAlign: 'center', marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
