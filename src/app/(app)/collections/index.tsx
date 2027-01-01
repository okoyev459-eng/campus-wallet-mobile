import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { services } from '@/services';
import type { Collection } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatDate, formatKobo } from '@/utils/format';

export default function CollectionsScreen() {
  const router = useRouter();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCollections(await services.collections.list());
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load campus collections.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const unpaid = collections.filter((c) => c.status === 'unpaid').length;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <AppHeader
        back
        title="Campus collections"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        right={
          <Pressable onPress={() => router.push('/collections/history')} accessibilityRole="button" accessibilityLabel="Payment history">
            <Text style={styles.historyLink}>History</Text>
          </Pressable>
        }
      />

      <TestModeBanner compact />

      <Text style={styles.lead}>
        {unpaid > 0
          ? `${unpaid} collection${unpaid === 1 ? '' : 's'} still open for payment.`
          : 'All campus collections are paid.'}
      </Text>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.section }} />
      ) : error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <AppButton title="Try again" onPress={load} small />
        </View>
      ) : collections.length === 0 ? (
        <EmptyState
          icon="school-outline"
          title="No campus collections yet"
          message="When your school publishes dues or levies, they will show here."
        />
      ) : (
        <View style={styles.list}>
          {collections.map((collection) => {
            const paid = collection.status === 'paid';
            return (
              <Card
                key={collection.id}
                onPress={() => router.push({ pathname: '/collections/[id]', params: { id: collection.id } })}
                accessibilityLabel={`${collection.title}, ${formatKobo(collection.amountKobo)}, ${paid ? 'paid' : 'unpaid'}`}
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  <Badge label={collection.category} tone="brand" />
                  <Badge label={paid ? 'Paid' : 'Unpaid'} tone={paid ? 'success' : 'warning'} dot />
                </View>
                <Text style={styles.title}>{collection.title}</Text>
                <View style={styles.cardBottom}>
                  <View>
                    <Text style={styles.amount}>{formatKobo(collection.amountKobo)}</Text>
                    <Text style={styles.due}>
                      {paid && collection.paidAt
                        ? `Paid on ${formatDate(collection.paidAt)}`
                        : `Due ${formatDate(collection.dueDate)}`}
                    </Text>
                  </View>
                  <View style={[styles.arrow, paid && styles.arrowPaid]}>
                    <Text style={styles.arrowText}>{paid ? 'View' : 'Pay'}</Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  historyLink: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primary, paddingHorizontal: 2 },
  lead: { ...typography.body, color: colors.textMuted, marginBottom: spacing.md },
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h3, fontSize: 16, lineHeight: 22 },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: spacing.xs },
  amount: { fontFamily: fonts.displayExtraBold, fontSize: 22, lineHeight: 28, color: colors.text },
  due: { ...typography.small, marginTop: 2 },
  arrow: {
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  arrowPaid: { backgroundColor: colors.secondaryContainer },
  arrowText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.white },
  errorWrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.section },
  errorText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
