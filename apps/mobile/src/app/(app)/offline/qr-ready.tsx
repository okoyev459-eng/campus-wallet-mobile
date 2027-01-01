import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { StatusView } from '@/components/ui/StatusView';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, shadow, spacing, typography } from '@/constants/theme';
import { useCountdown } from '@/hooks/useCountdown';
import { services } from '@/services';
import type { QrVoucher } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { formatCountdown, formatKobo } from '@/utils/format';

export default function QrReadyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const [voucher, setVoucher] = useState<QrVoucher | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const remaining = useCountdown(voucher?.expiresAt);

  useEffect(() => {
    if (!id) return;
    let active = true;
    services.qr
      .getVoucher(id)
      .then((result) => {
        if (!active) return;
        setVoucher(result);
        setError(null);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load the QR code.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const isActive = voucher?.status === 'active' && remaining > 0;

  const shareCode = async () => {
    if (!voucher) return;
    const text = `Campus Wallet TEST QR code\nAmount: ${formatKobo(voucher.amountKobo)}\nCode: ${voucher.code}\nShow this code to receive the money in your Offline Vault. (Test mode, no real money.)`;
    try {
      await Share.share({ message: text, title: 'Campus Wallet QR code' });
    } catch {
      await Clipboard.setStringAsync(text);
      setNotice('QR details copied. Sharing is not available on this device.');
    }
  };

  const confirmCancel = async () => {
    if (!voucher) return;
    setCancelling(true);
    try {
      await services.qr.cancelVoucher(voucher.id);
      setCancelOpen(false);
      router.replace('/offline');
    } catch (e) {
      setCancelOpen(false);
      setNotice(getErrorMessage(e, 'Could not cancel the QR code.'));
      services.qr
        .getVoucher(voucher.id)
        .then(setVoucher)
        .catch(() => undefined);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Preparing your QR code…</Text>
      </Screen>
    );
  }

  if (error || !voucher) {
    return (
      <Screen footer={<AppButton title="Back to Offline Vault" onPress={() => router.replace('/offline')} />}>
        <AppHeader title="QR code" onBack={() => router.replace('/offline')} />
        <StatusView
          status="failed"
          title="QR code not available"
          message={error ?? (id ? 'This QR code is not available.' : 'No QR code was selected.')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {isActive ? (
            <>
              <AppButton title="Share QR code" onPress={shareCode} icon="share-variant-outline" />
              <AppButton title="Cancel this QR code" onPress={() => setCancelOpen(true)} variant="secondary" />
            </>
          ) : (
            <>
              <AppButton title="Create a new QR code" onPress={() => router.replace('/offline/generate')} icon="qrcode" />
              <AppButton title="Back to Offline Vault" onPress={() => router.replace('/offline')} variant="secondary" />
            </>
          )}
        </View>
      }
    >
      <AppHeader
        back
        title="QR code ready"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/offline'))}
        right={
          isActive ? (
            <Badge label="Ready to scan" tone="success" dot />
          ) : (
            <Badge label="Expired" tone="warning" dot />
          )
        }
      />

      <TestModeBanner compact text="TEST MODE · Test QR payload. The real offline QR format is not implemented here." />

      {/* Banner */}
      <Card variant="tinted" style={styles.banner}>
        <Icon name={isActive ? 'check-circle' : 'timer-off-outline'} size={20} color={colors.info} />
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>{isActive ? 'QR code generated' : 'This QR code has expired'}</Text>
          <Text style={styles.bannerText}>
            {isActive
              ? 'Show this code to the other person to scan.'
              : 'Create a new QR code to send money from your Offline Vault.'}
          </Text>
        </View>
      </Card>

      {/* QR card */}
      <Card style={[styles.qrCard, !isActive && { opacity: 0.55 }]}>
        <View style={styles.qrFrame}>
          <QRCode value={voucher.payload} size={190} color={colors.navy} backgroundColor={colors.white} />
        </View>
        <Text style={styles.code}>{voucher.code}</Text>
        <Text style={styles.amount}>{formatKobo(voucher.amountKobo)}</Text>
        {voucher.note ? <Text style={styles.note}>Note: {voucher.note}</Text> : null}

        <View style={styles.badges}>
          <Badge
            label={isActive ? `Expires in ${formatCountdown(remaining)}` : 'Expired'}
            tone="warning"
            icon="timer-outline"
          />
          <Badge label="From Offline Vault" tone="brand" icon="wifi-off" />
        </View>
      </Card>

      {/* Waiting */}
      <Card style={styles.waiting}>
        <View style={styles.waitingIcon}>
          <Icon name="qrcode-scan" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.waitingTitle}>
            {isActive ? 'Waiting for the other person to scan' : 'No longer valid'}
          </Text>
          <Text style={styles.waitingText}>
            {isActive
              ? 'The money enters their Offline Vault. The transfer syncs when network returns.'
              : 'Expired and cancelled codes cannot be scanned.'}
          </Text>
        </View>
      </Card>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <ConfirmDialog
        visible={cancelOpen}
        title="Cancel this QR code?"
        message="The other person will not be able to scan it. No money moves."
        confirmLabel="Cancel QR code"
        cancelLabel="Keep it"
        tone="danger"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  loadingText: { ...typography.small },
  footer: { gap: spacing.sm, paddingTop: spacing.md },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  bannerTitle: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.info },
  bannerText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16, color: colors.info },
  qrCard: { alignItems: 'center', paddingVertical: spacing.xl, ...shadow.card },
  qrFrame: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.white,
  },
  code: { fontFamily: fonts.mono, fontSize: 12.5, color: colors.textMuted, marginTop: spacing.lg },
  amount: { fontFamily: fonts.displayExtraBold, fontSize: 30, lineHeight: 36, color: colors.text, marginTop: 2 },
  note: { ...typography.small, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.md },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md, padding: spacing.md },
  waitingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  waitingText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16.5, color: colors.textMuted, marginTop: 2 },
  notice: { ...typography.small, color: colors.onSuccessContainer, textAlign: 'center', marginTop: spacing.sm },
});
