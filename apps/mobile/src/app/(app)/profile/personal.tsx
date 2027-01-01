import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Avatar, DetailList, KeyValueRow } from '@/components/ui/Basics';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import type { KycStatus } from '@/types/api';
import { formatAccountNumber, formatDate, formatPhone } from '@/utils/format';

const KYC_BADGE: Record<KycStatus, { label: string; tone: BadgeTone }> = {
  verified: { label: 'KYC Verified', tone: 'success' },
  pending: { label: 'KYC Pending', tone: 'warning' },
  failed: { label: 'KYC Failed', tone: 'error' },
  unverified: { label: 'Not verified', tone: 'neutral' },
};

export default function PersonalInfoScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);

  const name = user?.fullName ?? 'Student';
  const kyc = KYC_BADGE[user?.kycStatus ?? 'unverified'];

  const copyAccountNumber = async () => {
    if (!user) return;
    await Clipboard.setStringAsync(user.accountNumber);
    setNotice('Account number copied.');
  };

  return (
    <Screen>
      <AppHeader
        back
        title="Personal information"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />

      <TestModeBanner compact />

      <Card style={styles.identity}>
        <Avatar name={name} size={64} />
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.account}>Account · {formatAccountNumber(user?.accountNumber ?? '')}</Text>
        <Badge label={kyc.label} tone={kyc.tone} dot />
      </Card>

      <DetailList>
        <KeyValueRow label="Full name" value={user?.fullName ?? '—'} />
        <KeyValueRow label="Email address" value={user?.email ?? '—'} />
        <KeyValueRow label="Phone number" value={user?.phone ? formatPhone(user.phone) : '—'} />
        <KeyValueRow label="Account number" value={formatAccountNumber(user?.accountNumber ?? '')} mono />
        <KeyValueRow label="Bank" value="Campus Wallet" />
        <KeyValueRow label="University" value={user?.university ?? '—'} />
        <KeyValueRow label="Matric number" value={user?.matricNumber ?? 'Not added'} mono />
        <KeyValueRow label="KYC tier" value={`Tier ${user?.kycTier ?? 0}`} />
        <KeyValueRow label="Member since" value={user?.createdAt ? formatDate(user.createdAt) : '—'} />
      </DetailList>

      {notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <AppButton title="Copy account number" onPress={copyAccountNumber} variant="secondary" icon="content-copy" small />
      </View>

      <Card variant="tinted" style={styles.note}>
        <Text style={styles.noteText}>
          To change your name, phone number or email address, contact support. A profile update endpoint is listed in
          the backend contract as an open question.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: spacing.xs, marginBottom: spacing.md, paddingVertical: spacing.xl },
  name: { ...typography.h2, fontSize: 21, marginTop: spacing.sm },
  account: { ...typography.small, color: colors.primary, marginBottom: spacing.xs },
  notice: { ...typography.small, color: colors.onSuccessContainer, textAlign: 'center', marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  note: { marginTop: spacing.lg },
  noteText: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, lineHeight: 17, color: colors.info },
});
