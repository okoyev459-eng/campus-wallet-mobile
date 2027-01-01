import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { DetailList, KeyValueRow } from '@/components/ui/Basics';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { StatusView } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, gradients, radius, shadow, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWallet } from '@/features/wallet/WalletProvider';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import type { Collection } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatDate, formatKobo } from '@/utils/format';

export default function CollectionDetailScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { transactions } = useWallet();
  const sheet = useConfirmPayment();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    services.collections
      .get(id)
      .then((result) => {
        if (!active) return;
        setCollection(result);
        setError(null);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load this collection.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </Screen>
    );
  }

  if (error || !collection) {
    return (
      <Screen footer={<AppButton title="Back to collections" onPress={() => router.replace('/collections')} />}>
        <AppHeader title="Collection" onBack={() => router.replace('/collections')} />
        <StatusView
          status="failed"
          title="Collection not found"
          message={error ?? (id ? 'This collection is not available.' : 'No collection was selected.')}
        />
      </Screen>
    );
  }

  const paid = collection.status === 'paid';
  const paidTx = paid
    ? transactions.find((t) => t.type === 'collection' && t.title === collection.title)
    : undefined;

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {paid ? (
            <>
              {paidTx ? (
                <AppButton
                  title="View receipt"
                  onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: paidTx.id } })}
                  icon="receipt-text-outline"
                />
              ) : null}
              <AppButton title="Back to collections" onPress={() => router.replace('/collections')} variant="secondary" />
            </>
          ) : (
            <>
              <AppButton title={`Pay ${formatKobo(collection.amountKobo)}`} onPress={sheet.open} icon="lock-outline" />
              <Text style={styles.secureNote}>You will confirm with your transaction PIN</Text>
            </>
          )}
        </View>
      }
    >
      <AppHeader
        back
        title="Collection details"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/collections'))}
      />

      <TestModeBanner compact />

      <LinearGradient colors={[...gradients.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{collection.category}</Text>
          </View>
          <Badge label={paid ? 'Paid' : 'Unpaid'} tone={paid ? 'dark' : 'warning'} dot />
        </View>
        <Text style={styles.heroTitle}>{collection.title}</Text>
        <Text style={styles.heroAmount}>{formatKobo(collection.amountKobo)}</Text>
        <Text style={styles.heroDue}>
          {paid && collection.paidAt ? `Paid on ${formatDate(collection.paidAt)}` : `Due on ${formatDate(collection.dueDate)}`}
        </Text>
      </LinearGradient>

      <Card style={styles.description}>
        <Text style={styles.sectionTitle}>About this collection</Text>
        <Text style={styles.descriptionText}>{collection.description}</Text>
      </Card>

      <DetailList>
        <KeyValueRow label="Session" value={collection.session} />
        <KeyValueRow label="Category" value={collection.category} />
        <KeyValueRow label="Payer" value={user?.fullName ?? 'Student'} />
        <KeyValueRow label="Due date" value={formatDate(collection.dueDate)} />
        <KeyValueRow label="Status" value={paid ? 'Paid' : 'Unpaid'} tint={paid ? colors.primary : colors.warning} />
      </DetailList>

      <Card variant="tinted" style={styles.note}>
        <Text style={styles.noteText}>
          Test mode: paying this collection is simulated. It does not clear any real school fee.
        </Text>
      </Card>

      <PaymentConfirmSheet
        visible={sheet.visible}
        title="Confirm collection payment"
        amountKobo={collection.amountKobo}
        confirmLabel={`Pay ${formatKobo(collection.amountKobo)}`}
        rows={[
          { label: 'Collection', value: collection.title },
          { label: 'Category', value: collection.category },
          { label: 'Session', value: collection.session },
          { label: 'Payer', value: user?.fullName ?? 'Student' },
          { label: 'Fee', value: '₦0.00' },
        ]}
        note="Test mode: no real school payment is made."
        onCancel={sheet.close}
        onConfirm={(pin) =>
          sheet.confirm(pin, (p) => services.collections.pay({ collectionId: collection.id, pin: p }))
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center' },
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  hero: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.xs, marginBottom: spacing.md, ...shadow.hero },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  heroBadge: {
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  heroBadgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.white },
  heroTitle: { fontFamily: fonts.displayBold, fontSize: 19, lineHeight: 25, color: colors.white },
  heroAmount: { fontFamily: fonts.displayExtraBold, fontSize: 32, lineHeight: 38, color: colors.white, marginTop: spacing.xs },
  heroDue: { fontFamily: fonts.body, fontSize: 12, color: '#DDD6FE' },
  description: { marginBottom: spacing.md },
  sectionTitle: { ...typography.h3, fontSize: 15, marginBottom: spacing.xs },
  descriptionText: { ...typography.body, color: colors.textMuted, lineHeight: 21 },
  note: { marginTop: spacing.md },
  noteText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
