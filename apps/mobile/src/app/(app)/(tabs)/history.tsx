import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { TransactionRow } from '@/components/TransactionRow';
import { AppButton } from '@/components/ui/AppButton';
import { cardStyles } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { formatMonthYear } from '@/utils/format';

type Filter = 'all' | 'in' | 'out' | 'pending';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'in', label: 'Money in' },
  { id: 'out', label: 'Money out' },
  { id: 'pending', label: 'Pending' },
];

export default function HistoryScreen() {
  const router = useRouter();
  const { transactions, loading, refreshing, error, refresh, reload } = useWallet();
  const [filter, setFilter] = useState<Filter>('all');

  const filtered = useMemo(() => {
    switch (filter) {
      case 'in':
        return transactions.filter((tx) => tx.direction === 'in');
      case 'out':
        return transactions.filter((tx) => tx.direction === 'out');
      case 'pending':
        return transactions.filter((tx) => tx.status === 'pending');
      default:
        return transactions;
    }
  }, [transactions, filter]);

  const monthLabel = transactions.length > 0 ? formatMonthYear(transactions[0].createdAt) : '';

  return (
    <Screen
      contentStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <TestModeBanner compact />

      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Transactions
        </Text>
        {monthLabel ? <Text style={styles.month}>{monthLabel}</Text> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setFilter(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Filter: ${item.label}`}
              accessibilityState={{ selected: active }}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading && transactions.length === 0 ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.section }} />
      ) : error && transactions.length === 0 ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <AppButton title="Try again" onPress={reload} small />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title="No transactions here"
          message={
            transactions.length === 0
              ? 'Your payments and transfers will show here after your first transaction.'
              : 'No transactions match this filter. Try a different filter.'
          }
          actionLabel={transactions.length === 0 ? 'Send money' : 'Show all'}
          onAction={() => (transactions.length === 0 ? router.push('/send') : setFilter('all'))}
        />
      ) : (
        <View style={cardStyles.list}>
          {filtered.map((tx, index) => (
            <View key={tx.id}>
              {index > 0 ? <View style={cardStyles.divider} /> : null}
              <TransactionRow tx={tx} onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: tx.id } })} />
            </View>
          ))}
        </View>
      )}

      <Text style={styles.footNote}>Pull down to refresh. Balances and statuses come from the backend.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 108, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.h1, fontSize: 27 },
  month: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.textMuted },
  filters: { gap: spacing.sm, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.textMuted },
  filterTextActive: { color: colors.white },
  errorWrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.section },
  errorText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  footNote: { ...typography.small, textAlign: 'center', marginTop: spacing.sm },
});
