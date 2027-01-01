import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { config } from '@/constants/config';
import { colors, fonts, gradients, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { digitsOnly } from '@/utils/format';
import { isNin } from '@/utils/validation';

function formatNin(value: string): string {
  const d = digitsOnly(value).slice(0, 11);
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8, 11)].filter(Boolean).join(' ');
}

export default function KycScreen() {
  const router = useRouter();
  const { updateUser } = useAuth();
  const [nin, setNin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleStart = async () => {
    if (!isNin(nin)) {
      setError('Enter your 11-digit NIN.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      // The liveness check is simulated here. The backend or KYC provider owns it in production.
      const result = await services.auth.submitKyc({ nin: digitsOnly(nin), livenessCheck: true });
      updateUser(result.user);
      router.replace({
        pathname: '/kyc-result',
        params: { status: result.status, message: result.message },
      });
    } catch (e) {
      setError(getErrorMessage(e, 'Could not submit your verification. Try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Start liveness check" onPress={handleStart} loading={submitting} icon="video-outline" />
          <Pressable
            onPress={() => router.replace('/home')}
            accessibilityRole="button"
            accessibilityLabel="Verify later"
            style={styles.laterBtn}
          >
            <Text style={styles.laterText}>Verify later</Text>
          </Pressable>
        </View>
      }
    >
      <AppHeader
        title="KYC Step 2 of 2"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/register'))}
      />

      <TestModeBanner text="TEST MODE · Liveness check is simulated. NIN starting with 0000 fails. NIN ending with 00 is pending." />

      {/* Progress */}
      <View style={styles.progressBlock}>
        <View style={styles.progressRow}>
          <Text style={styles.progressLabel}>Verification progress</Text>
          <Text style={styles.progressValue}>66%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>
      </View>

      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Verify your identity
        </Text>
        <Text style={styles.subtitle}>
          Complete NIN verification and a quick facial liveness check to unlock full wallet limits and offline
          vouchers.
        </Text>
      </View>

      <View style={styles.cards}>
        {/* NIN card */}
        <Card>
          <View style={styles.cardHead}>
            <View style={styles.cardHeadLeft}>
              <View style={styles.stepIcon}>
                <Icon name="account-check-outline" size={18} color={colors.onSuccessContainer} />
              </View>
              <Text style={styles.cardTitle}>1. NIN Verification</Text>
            </View>
            <Badge label="Test data" tone="warning" />
          </View>
          <TextField
            label="11-Digit National Identification Number"
            placeholder="7048 2910 384"
            value={formatNin(nin)}
            onChangeText={(value) => {
              setNin(digitsOnly(value).slice(0, 11));
              if (error) setError(null);
            }}
            error={error ?? undefined}
            keyboardType="number-pad"
            maxLength={13}
            icon="card-account-details-outline"
            autoComplete="off"
          />
        </Card>

        {/* Liveness card */}
        <Card>
          <View style={styles.cardHead}>
            <View style={styles.cardHeadLeft}>
              <View style={[styles.stepIcon, { backgroundColor: colors.secondaryContainer }]}>
                <Icon name="face-man-outline" size={18} color={colors.primary} />
              </View>
              <Text style={styles.cardTitle}>2. Video Facial Check</Text>
            </View>
            <Badge label="Liveness required" tone="warning" />
          </View>

          <LinearGradient
            colors={[...gradients.hero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.liveness}
          >
            <View style={styles.faceRing}>
              <Icon name="face-recognition" size={52} color="#DDD6FE" />
            </View>
            <View style={styles.livenessText}>
              <Text style={styles.livenessTitle}>Position your face in the frame</Text>
              <Text style={styles.livenessSub}>
                Turn slowly left and blink when prompted for liveness detection.
              </Text>
            </View>
          </LinearGradient>
          <Text style={styles.simNote}>
            Test mode: the camera check is simulated. No photo or video is recorded.
          </Text>
        </Card>

        <View style={styles.privacy}>
          <Icon name="shield-lock-outline" size={18} color={colors.primary} />
          <Text style={styles.privacyText}>
            Your NIN and facial data are sent only to the verification service. They are never stored on this
            phone.
          </Text>
        </View>

        {config.testMode ? (
          <View style={styles.rulesBox}>
            <Text style={styles.rulesTitle}>Test result rules</Text>
            <Text style={styles.rulesText}>• Normal NIN, for example 70482910384 → success</Text>
            <Text style={styles.rulesText}>• NIN that ends with 00 → pending review</Text>
            <Text style={styles.rulesText}>• NIN that starts with 0000 → failed</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  laterBtn: { alignSelf: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  laterText: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textMuted },
  progressBlock: { gap: 6, marginBottom: spacing.lg },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.textMuted },
  progressValue: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceHigh,
    overflow: 'hidden',
  },
  progressFill: { width: '66%', height: '100%', borderRadius: 4, backgroundColor: colors.primary },
  intro: { gap: 6, marginBottom: spacing.lg },
  title: { ...typography.h1 },
  subtitle: { ...typography.body, color: colors.textMuted, lineHeight: 21 },
  cards: { gap: spacing.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md, gap: spacing.sm },
  cardHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.successContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { ...typography.h3, fontSize: 16, flexShrink: 1 },
  liveness: { borderRadius: 12, alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  faceRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#C4B5FD',
    backgroundColor: 'rgba(124,58,237,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  livenessText: { alignItems: 'center', gap: 4 },
  livenessTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.white },
  livenessSub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: '#DDD6FE', textAlign: 'center' },
  simNote: { marginTop: spacing.sm, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
  privacy: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 12,
    padding: spacing.md,
  },
  privacyText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.textMuted },
  rulesBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoContainer,
    padding: spacing.md,
    gap: 3,
  },
  rulesTitle: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.info, marginBottom: 2 },
  rulesText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
