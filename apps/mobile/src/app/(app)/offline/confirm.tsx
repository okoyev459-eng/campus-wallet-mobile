import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Avatar, DetailList, KeyValueRow } from '@/components/ui/Basics';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { StatusView } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, gradients, radius, shadow, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { services } from '@/services';
import type { QrPreview } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime, formatKobo } from '@/utils/format';

export default function OfflineConfirmScreen() {
  const router = useRouter();
  const { refresh } = useWallet();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : '';
  const [preview, setPreview] = useState<QrPreview | null>(null);
  const [loading, setLoading] = useState(Boolean(code));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!code) return;
    services.qr
      .resolveIncoming(code)
      .then((result) => {
        if (active) setPreview(result);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'This QR code is not valid.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const handleReceive = useCallback(async () => {
    if (!preview) return;
    setSubmitting(true);
    setError(null);
    try {
      const tx = await services.qr.receive({ code: preview.code });
      await refresh().catch(() => undefined);
      router.replace({ pathname: '/transfer/result', params: { txId: tx.id } });
    } catch (e) {
      setError(getErrorMessage(e, 'Could not receive this QR payment.'));
    } finally {
      setSubmitting(false);
    }
  }, [preview, refresh, router]);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={typography.small}>Checking the QR code…</Text>
      </Screen>
    );
  }

  if (!preview) {
    return (
      <Screen footer={<AppButton title="Scan again" onPress={() => router.replace('/offline/scan')} icon="camera-outline" />}>
        <AppHeader title="QR payment" onBack={() => router.replace('/offline')} />
        <StatusView
          status="failed"
          title="QR code not valid"
          message={error ?? (code ? 'This QR code cannot be used.' : 'No QR code was provided.')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title={`Receive ${formatKobo(preview.amountKobo)}`}
            onPress={handleReceive}
            loading={submitting}
            icon="check-circle-outline"
          />
          <AppButton title="Cancel" onPress={() => router.replace('/offline')} variant="secondary" disabled={submitting} />
        </View>
      }
    >
      <AppHeader
        back
        title="Confirm QR payment"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/offline/scan'))}
        right={<Icon name="qrcode-scan" size={19} color={colors.primary} />}
      />

      <TestModeBanner compact text="TEST MODE · Confirming only simulates the offline QR flow. No cryptographic validation is done on this phone." />

      {/* Sender card */}
      <LinearGradient colors={[...gradients.hero]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroLabel}>You will receive</Text>
        <Text style={styles.heroAmount}>{formatKobo(preview.amountKobo)}</Text>
        <View style={styles.senderRow}>
          <Avatar name={preview.senderName} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={styles.senderName}>{preview.senderName}</Text>
            <Text style={styles.senderSub}>Sender · QR code {preview.code}</Text>
          </View>
        </View>
      </LinearGradient>

      <Card style={styles.destination}>
        <View style={styles.destIcon}>
          <Icon name="wifi-off" size={20} color={colors.onSuccessContainer} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.destTitle}>Money enters your Offline Vault</Text>
          <Text style={styles.destText}>
            All QR money goes to the Offline Vault. You can move it to QR payments later.
          </Text>
        </View>
      </Card>

      <DetailList>
        <KeyValueRow label="Amount" value={formatKobo(preview.amountKobo)} />
        <KeyValueRow label="From" value={preview.senderName} />
        {preview.note ? <KeyValueRow label="Note" value={preview.note} /> : null}
        <KeyValueRow label="QR code" value={preview.code} mono />
        <KeyValueRow label="Code expires" value={formatDateTime(preview.expiresAt)} />
        <KeyValueRow label="Fee" value="₦0.00" />
      </DetailList>

      {error ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.footNote}>
        The sender already approved this payment with their PIN. You do not need to enter a PIN to receive.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  footer: { gap: spacing.sm, paddingTop: spacing.md },
  hero: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.sm, marginBottom: spacing.md, ...shadow.hero },
  heroLabel: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#DDD6FE' },
  heroAmount: { fontFamily: fonts.displayExtraBold, fontSize: 34, lineHeight: 40, color: colors.white },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  senderName: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.white },
  senderSub: { fontFamily: fonts.mono, fontSize: 10.5, color: '#DDD6FE', marginTop: 1 },
  destination: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  destIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  destText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16.5, color: colors.textMuted, marginTop: 2 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorContainer,
    borderRadius: 8,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18, color: colors.onErrorContainer },
  footNote: { ...typography.small, textAlign: 'center', marginTop: spacing.md, lineHeight: 17 },
});
