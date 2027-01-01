import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Icon } from '@/components/ui/Icon';
import { PinInput } from '@/components/ui/PinInput';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { testCredentials } from '@/constants/config';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { maskPhone } from '@/utils/format';

export default function OtpScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{
    registrationId?: string;
    phone?: string;
    testOtp?: string;
    channel?: string;
  }>();

  const registrationId = typeof params.registrationId === 'string' ? params.registrationId : '';
  const phone = typeof params.phone === 'string' ? params.phone : '';
  const [testOtp, setTestOtp] = useState(
    typeof params.testOtp === 'string' && params.testOtp ? params.testOtp : testCredentials.otp,
  );
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async () => {
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    if (!registrationId) {
      setError('This registration has expired. Go back and create the account again.');
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const session = await services.auth.verifyOtp({ registrationId, otp });
      await signIn(session);
      router.replace('/kyc');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not verify the code. Try again.'));
      setOtp('');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!registrationId) {
      setError('This registration has expired. Go back and create the account again.');
      return;
    }
    setResending(true);
    setError(null);
    try {
      const result = await services.auth.resendOtp(registrationId);
      if (result.testOtp) setTestOtp(result.testOtp);
      setInfo('A new test code was created. No SMS was sent.');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not send a new code. Try again.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title="Verify and continue"
            onPress={handleVerify}
            loading={verifying}
            disabled={otp.length !== 6}
          />
          <AppButton
            title="Use test code"
            onPress={() => {
              setOtp(testOtp);
              setError(null);
            }}
            variant="soft"
            small
            icon="flask-outline"
          />
        </View>
      }
    >
      <AppHeader title="Step 2 of 2" onBack={() => (router.canGoBack() ? router.back() : router.replace('/register'))} />

      <TestModeBanner text={`TEST MODE · No SMS is sent. Your test code is ${testOtp}.`} />

      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Verify your phone number
        </Text>
        <Text style={styles.subtitle}>
          Enter the 6-digit code we sent to {phone ? maskPhone(phone) : 'your phone number'}.
        </Text>
      </View>

      <View style={styles.pinWrap}>
        <PinInput
          value={otp}
          onChangeText={(value) => {
            setOtp(value);
            if (error) setError(null);
          }}
          length={6}
          error={error ?? undefined}
          label="6-digit verification code"
          autoFocus
        />
      </View>

      {info ? (
        <View style={styles.infoBox} accessibilityLiveRegion="polite">
          <Icon name="information-outline" size={18} color={colors.info} />
          <Text style={styles.infoText}>{info}</Text>
        </View>
      ) : null}

      <View style={styles.resendRow}>
        <Text style={styles.resendText}>Did not get the code? </Text>
        <Pressable onPress={handleResend} disabled={resending} accessibilityRole="button" accessibilityLabel="Resend code">
          <Text style={[styles.link, resending && { opacity: 0.5 }]}>{resending ? 'Sending…' : 'Resend code'}</Text>
        </Pressable>
      </View>

      <View style={styles.helpBox}>
        <Icon name="shield-check-outline" size={18} color={colors.primary} />
        <Text style={styles.helpText}>
          The code expires in 10 minutes. Campus Wallet staff will never ask you for this code.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6, marginBottom: spacing.xl, marginTop: spacing.xs },
  title: { ...typography.h1 },
  subtitle: { ...typography.body, color: colors.textMuted, lineHeight: 21 },
  pinWrap: { marginBottom: spacing.lg },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.infoContainer,
    borderColor: colors.infoBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  infoText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17, color: colors.info },
  resendRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.xl },
  resendText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary },
  helpBox: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', paddingHorizontal: spacing.xs },
  helpText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.textMuted },
  footer: { gap: spacing.sm, paddingTop: spacing.md },
});
