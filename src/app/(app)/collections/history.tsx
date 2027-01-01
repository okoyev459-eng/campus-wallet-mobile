import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { TransactionRow } from '@/components/TransactionRow';
import { AppHeader } from '@/components/ui/AppHeader';
import { cardStyles } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { formatKobo } from '@/utils/format';

export default function CollectionHistoryScreen() {
  const router = useRouter();
  const { transactions, loading } = useWallet();

  const payments = useMemo(() => transactions.filter((tx) => tx.type === 'collection'), [transactions]);
  const totalPaid = payments
    .filter((tx) => tx.status === 'completed')
    .reduce((sum, tx) => sum + tx.amountKobo, 0);

  return (
    <Screen>
      <AppHeader
        back
        title="Collection history"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/collections'))}
      />

      <TestModeBanner compact />

      {loading && payments.length === 0 ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.section }} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon="school-outline"
          title="No collection payments yet"
          message="Payments you make for campus dues will show here with their receipts."
          actionLabel="View collections"
          onAction={() => router.replace('/collections')}
        />
      ) : (
        <>
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>Total paid (test)</Text>
            <Text style={styles.summaryValue}>{formatKobo(totalPaid)}</Text>
            <Text style={styles.summaryCount}>
              {payments.length} payment{payments.length === 1 ? '' : 's'}
            </Text>
          </View>

          <View style={cardStyles.list}>
            {payments.map((tx, index) => (
              <View key={tx.id}>
                {index > 0 ? <View style={cardStyles.divider} /> : null}
                <TransactionRow tx={tx} onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: tx.id } })} />
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: {
    borderRadius: 16,
    backgroundColor: colors.secondaryContainer,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: 2,
  },
  summaryLabel: { ...typography.small, color: colors.info },
  summaryValue: { ...typography.h1, color: colors.primary, fontSize: 26 },
  summaryCount: { ...typography.small, color: colors.info },
});
