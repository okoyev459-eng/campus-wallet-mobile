import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { KeyValueRow } from '@/components/ui/Basics';
import { Screen } from '@/components/ui/Screen';
import { StatusView, type ResultStatus } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, spacing, typography } from '@/constants/theme';

const COPY: Record<Exclude<ResultStatus, 'processing'>, { title: string; fallback: string }> = {
  success: {
    title: 'Verification successful',
    fallback: 'Your identity is verified. Tier 2 limits are now active (test).',
  },
  pending: {
    title: 'Verification pending',
    fallback: 'Your NIN matched. The liveness check is waiting for review.',
  },
  failed: {
    title: 'Verification failed',
    fallback: 'We could not match your NIN. Check the number and try again.',
  },
};

export default function KycResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string; message?: string }>();
  const rawStatus = typeof params.status === 'string' ? params.status : 'pending';
  const status: Exclude<ResultStatus, 'processing'> =
    rawStatus === 'success' || rawStatus === 'failed' ? rawStatus : 'pending';
  const message = typeof params.message === 'string' && params.message ? params.message : COPY[status].fallback;
  const copy = COPY[status];

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {status === 'failed' ? (
            <>
              <AppButton title="Try again" onPress={() => router.replace('/kyc')} icon="refresh" />
              <AppButton title="Back to dashboard" onPress={() => router.replace('/home')} variant="secondary" />
            </>
          ) : (
            <>
              <AppButton title="Go to dashboard" onPress={() => router.replace('/home')} icon="arrow-right" />
              {status === 'pending' ? (
                <AppButton title="Try verification again" onPress={() => router.replace('/kyc')} variant="secondary" />
              ) : null}
            </>
          )}
        </View>
      }
    >
      <AppHeader title="Identity verification" />

      <TestModeBanner compact text="TEST MODE · Simulated KYC result." />

      <StatusView status={status} title={copy.title} message={message} />

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>What this means</Text>
        {status === 'success' ? (
          <>
            <KeyValueRow label="Tier" value="Tier 2 (test)" tint={colors.primary} />
            <KeyValueRow label="Wallet limits" value="Full test limits unlocked" />
            <KeyValueRow label="Offline QR" value="Can create QR codes" />
          </>
        ) : status === 'pending' ? (
          <>
            <KeyValueRow label="Tier" value="Tier 1 (test)" tint={colors.warning} />
            <KeyValueRow label="Review time" value="Usually within 24 hours (test)" />
            <KeyValueRow label="Offline QR" value="Available after review" tint={colors.warning} />
          </>
        ) : (
          <>
            <KeyValueRow label="Tier" value="Not verified" tint={colors.error} />
            <KeyValueRow label="Common cause" value="Wrong NIN or unclear selfie" />
            <KeyValueRow label="Next step" value="Check the NIN and try again" />
          </>
        )}
        <Text style={styles.note}>No real identity check was made. This result comes from the test server.</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.sm, paddingTop: spacing.md },
  card: { marginTop: spacing.lg },
  cardTitle: { ...typography.h3, fontSize: 16, marginBottom: spacing.xs },
  note: { ...typography.small, marginTop: spacing.md, lineHeight: 17 },
});
