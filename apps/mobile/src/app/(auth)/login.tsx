import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { config, testCredentials } from '@/constants/config';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { validateLogin } from '@/utils/validation';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const nextErrors = validateLogin(identifier, password);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const session = await services.auth.login({ identifier: identifier.trim(), password });
      await signIn(session);
      router.replace('/app-lock');
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not log in. Try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillTestAccount = () => {
    setIdentifier(testCredentials.email);
    setPassword(testCredentials.password);
    setErrors({});
    setFormError(null);
  };

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Text style={styles.signupRow}>
          New to Campus Wallet?{' '}
          <Text
            style={styles.link}
            onPress={() => router.push('/register')}
            accessibilityRole="button"
            accessibilityLabel="Sign up"
          >
            Sign up
          </Text>
        </Text>
      }
    >
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Icon name="wallet" size={20} color={colors.white} />
          </View>
          <Text style={styles.brandName}>Campus Wallet</Text>
        </View>
        <Badge label="256-bit SSL" icon="lock-outline" />
      </View>

      <View style={styles.body}>
        <View style={styles.intro}>
          <Text style={styles.title} accessibilityRole="header">
            Welcome back
          </Text>
          <Text style={styles.subtitle}>Sign in with your email or phone number.</Text>
        </View>

        <View style={styles.form}>
          <TextField
            label="Email or phone number"
            placeholder="0803 451 8920 or you@example.com"
            value={identifier}
            onChangeText={(value) => {
              setIdentifier(value);
              if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: '' }));
              if (formError) setFormError(null);
            }}
            error={errors.identifier || undefined}
            icon="account-outline"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
          />

          <View>
            <TextField
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                if (formError) setFormError(null);
              }}
              error={errors.password || undefined}
              icon="lock-outline"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              onSubmitEditing={handleSubmit}
              returnKeyType="go"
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
            <Pressable
              onPress={() =>
                setInfo('Password reset is not part of the test build. Use the test account below to log in.')
              }
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              style={styles.forgot}
            >
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>
          </View>

          {formError ? (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <Icon name="alert-circle-outline" size={18} color={colors.error} />
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          ) : null}
          {info ? (
            <View style={styles.infoBox} accessibilityLiveRegion="polite">
              <Icon name="information-outline" size={18} color={colors.info} />
              <Text style={styles.infoText}>{info}</Text>
            </View>
          ) : null}

          <AppButton title="Log in" onPress={handleSubmit} loading={submitting} />
        </View>

        {config.testMode ? (
          <View style={styles.testBox}>
            <TestModeBanner compact text="TEST MODE · Use the test account below." />
            <Text style={styles.testLine}>
              Email: <Text style={styles.mono}>{testCredentials.email}</Text>
            </Text>
            <Text style={styles.testLine}>
              Phone: <Text style={styles.mono}>{testCredentials.phone}</Text>
            </Text>
            <Text style={styles.testLine}>
              Password: <Text style={styles.mono}>{testCredentials.password}</Text>
              {'   '}PIN: <Text style={styles.mono}>{testCredentials.pin}</Text>
            </Text>
            <Pressable onPress={fillTestAccount} accessibilityRole="button" accessibilityLabel="Fill test account" style={styles.fillBtn}>
              <Text style={styles.fillText}>Fill test account</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.xs },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { ...typography.h3, fontFamily: fonts.displayBold },
  body: { marginVertical: spacing.xl, gap: spacing.xl },
  intro: { gap: 6 },
  title: { ...typography.h1, fontSize: 30 },
  subtitle: { ...typography.body, color: colors.textMuted },
  form: { gap: spacing.lg },
  forgot: { alignSelf: 'flex-end', paddingTop: spacing.sm, paddingBottom: 2 },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorContainer,
    borderRadius: 8,
    padding: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18, color: colors.onErrorContainer },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.infoContainer,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    borderRadius: 8,
    padding: spacing.md,
  },
  infoText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17, color: colors.info },
  testBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
    padding: spacing.md,
    gap: 4,
  },
  testLine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.textMuted },
  mono: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.text },
  fillBtn: { alignSelf: 'flex-start', marginTop: spacing.xs, paddingVertical: 4 },
  fillText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primary },
  signupRow: { textAlign: 'center', fontFamily: fonts.body, fontSize: 13.5, color: colors.textMuted },
});
