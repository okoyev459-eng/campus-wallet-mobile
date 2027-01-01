import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { services } from '@/services';
import { validateRegistration } from '@/utils/validation';
import { getErrorMessage } from '@/utils/errors';

type Fields = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  pin: string;
  confirmPin: string;
};

const EMPTY: Fields = { fullName: '', email: '', phone: '', password: '', pin: '', confirmPin: '' };

export default function RegisterScreen() {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const setField = (key: keyof Fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async () => {
    const nextErrors = validateRegistration(fields);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await services.auth.register({
        fullName: fields.fullName.trim(),
        email: fields.email.trim(),
        phone: fields.phone.trim(),
        password: fields.password,
        transactionPin: fields.pin,
      });
      router.push({
        pathname: '/otp',
        params: {
          registrationId: result.registrationId,
          phone: result.phone,
          testOtp: result.testOtp ?? '',
          channel: result.channel,
        },
      });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not create the account. Try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Create account" onPress={handleSubmit} loading={submitting} />
          <Text style={styles.footerText}>
            Already have an account?{' '}
            <Text
              style={styles.link}
              onPress={() => router.push('/login')}
              accessibilityRole="button"
              accessibilityLabel="Log in"
            >
              Log in
            </Text>
          </Text>
        </View>
      }
    >
      <AppHeader
        title="Step 1 of 2"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
      />

      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Create your account
        </Text>
        <Text style={styles.subtitle}>
          Open your Campus Wallet in under a minute. You can verify your identity later.
        </Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="Full name"
          placeholder="Chinedu Okafor"
          value={fields.fullName}
          onChangeText={(value) => setField('fullName', value)}
          error={errors.fullName || undefined}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
        />
        <TextField
          label="Email address"
          placeholder="chinedu.okafor@unilag.edu.ng"
          value={fields.email}
          onChangeText={(value) => setField('email', value)}
          error={errors.email || undefined}
          icon="email-outline"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <TextField
          label="Phone number"
          placeholder="+234 803 451 8920"
          value={fields.phone}
          onChangeText={(value) => setField('phone', value)}
          error={errors.phone || undefined}
          icon="phone-outline"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <TextField
          label="Password"
          placeholder="Minimum 8 characters"
          value={fields.password}
          onChangeText={(value) => setField('password', value)}
          error={errors.password || undefined}
          icon="lock-outline"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          right={
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              hitSlop={8}
            >
              <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
            </Pressable>
          }
        />

        <View style={styles.pinRow}>
          <TextField
            label="Transaction PIN"
            placeholder="4 digits"
            value={fields.pin}
            onChangeText={(value) => setField('pin', value.replace(/\D/g, '').slice(0, 4))}
            error={errors.pin || undefined}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            textAlign="center"
            style={styles.pinInput}
            containerStyle={styles.pinField}
            autoComplete="off"
          />
          <TextField
            label="Confirm PIN"
            placeholder="4 digits"
            value={fields.confirmPin}
            onChangeText={(value) => setField('confirmPin', value.replace(/\D/g, '').slice(0, 4))}
            error={errors.confirmPin || undefined}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            textAlign="center"
            style={styles.pinInput}
            containerStyle={styles.pinField}
            autoComplete="off"
          />
        </View>

        <Card variant="tinted" style={styles.note}>
          <Icon name="shield-lock-outline" size={18} color={colors.info} />
          <Text style={styles.noteText}>
            Your 4-digit PIN confirms every transfer. You can also turn on Face ID or fingerprint after sign up.
            Never share your PIN with anyone.
          </Text>
        </Card>

        {formError ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Icon name="alert-circle-outline" size={18} color={colors.error} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.lg, gap: 4 },
  title: { ...typography.h1 },
  subtitle: { ...typography.body, color: colors.textMuted, lineHeight: 21 },
  form: { gap: spacing.md },
  pinRow: { flexDirection: 'row', gap: spacing.md },
  pinField: { flex: 1 },
  pinInput: { fontFamily: fonts.mono, letterSpacing: 8, textAlign: 'center', fontSize: 16 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noteText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17, color: colors.info },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorContainer,
    borderRadius: 8,
    padding: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18, color: colors.onErrorContainer },
  footer: { gap: spacing.md, paddingTop: spacing.md },
  footerText: { textAlign: 'center', fontFamily: fonts.body, fontSize: 13.5, color: colors.textMuted },
  link: { fontFamily: fonts.bodyBold, color: colors.primary },
});
