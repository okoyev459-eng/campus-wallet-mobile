import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { AppButton } from '@/components/ui/AppButton';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { colors, fonts, gradients, radius, shadow, spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';

export default function SplashScreen() {
  const router = useRouter();
  const { session, signOut } = useAuth();

  const handleContinue = () => {
    if (session) {
      router.replace('/home');
      return;
    }
    router.push('/onboarding');
  };

  return (
    <Screen gradient="dark" contentStyle={styles.content}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Icon name="wallet" size={22} color={colors.primary} />
          </View>
          <Text style={styles.brandName}>Campus Wallet</Text>
        </View>
        <Pressable
          onPress={handleContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          style={({ pressed }) => [styles.continueChip, pressed && styles.pressed]}
        >
          <Text style={styles.continueText}>Continue</Text>
          <Icon name="arrow-right" size={15} color={colors.white} />
        </Pressable>
      </View>

      {/* Hero copy */}
      <View style={styles.hero}>
        <View style={styles.heroBadge}>
          <Icon name="check-decagram" size={14} color="#E9D5FF" />
          <Text style={styles.heroBadgeText}>Built for Nigerian students</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          The bank for{'\n'}
          <Text style={styles.titleAccent}>campus life.</Text>
        </Text>
        <Text style={styles.subtitle}>
          Send money in seconds, the normal bank way. When there is no network, generate a QR code
          in your Offline Vault.
        </Text>
      </View>

      {/* Card visual with floating chips */}
      <View style={styles.visual}>
        <LinearGradient
          colors={[...gradients.card]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <View style={styles.cardTop}>
            <View>
              <Text style={styles.cardLabel}>MAIN WALLET</Text>
              <Text style={styles.cardNumber}>•••• 4821</Text>
            </View>
            <Icon name="contactless-payment" size={24} color="rgba(255,255,255,0.8)" />
          </View>
          <View style={styles.cardBalance}>
            <Text style={styles.cardLabel}>Available balance</Text>
            <Text style={styles.cardAmount}>₦24,500.00</Text>
          </View>
          <View style={styles.cardBottom}>
            <View style={styles.cardHolderRow}>
              <View style={styles.chip} />
              <Text style={styles.cardHolder}>CHINEDU OKAFOR</Text>
            </View>
            <View style={styles.cardFingerprint}>
              <Icon name="fingerprint" size={16} color={colors.white} />
            </View>
          </View>
        </LinearGradient>

        {session ? null : (
          <>
            <View style={styles.floatTop}>
              <View style={styles.floatIcon}>
                <Icon name="check" size={18} color={colors.primaryContainer} />
              </View>
              <View>
                <Text style={styles.floatLabel}>Transfer sent</Text>
                <Text style={styles.floatValue}>₦2,500.00</Text>
              </View>
            </View>

            <View style={styles.floatBottom}>
              <View style={styles.floatIconDark}>
                <Icon name="wifi-off" size={18} color={colors.lavender} />
              </View>
              <View>
                <Text style={styles.floatLabelLight}>Offline Vault</Text>
                <Text style={styles.floatValueLight}>QR transfer ready</Text>
              </View>
            </View>
          </>
        )}
      </View>

      {/* Calls to action */}
      <View style={styles.ctas}>
        {session ? (
          <>
            <AppButton title="Continue to dashboard" onPress={() => router.replace('/home')} variant="white" icon="arrow-right" />
            <AppButton
              title="Log out"
              onPress={async () => {
                await signOut();
              }}
              variant="ghost"
              style={styles.logoutBtn}
            />
          </>
        ) : (
          <>
            <AppButton
              title="Open a free account"
              onPress={() => router.push('/register')}
              variant="white"
              icon="arrow-right"
            />
            <Pressable
              onPress={() => router.push('/login')}
              accessibilityRole="button"
              accessibilityLabel="Log in"
              style={({ pressed }) => [styles.loginOutline, pressed && styles.pressed]}
            >
              <Text style={styles.loginOutlineText}>Log in</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Trust footer */}
      <View style={styles.footer}>
        <View style={styles.trustItem}>
          <Icon name="shield-check-outline" size={18} color="#E9D5FF" />
          <Text style={styles.trustText}>NDIC insured</Text>
        </View>
        <View style={styles.trustItem}>
          <Icon name="lock-outline" size={18} color="#E9D5FF" />
          <Text style={styles.trustText}>256-bit secured</Text>
        </View>
        <View style={styles.trustItem}>
          <Icon name="fingerprint" size={18} color="#E9D5FF" />
          <Text style={styles.trustText}>PIN + biometrics</Text>
        </View>
      </View>

      <Text style={styles.testNote}>
        Development build · Test data only. No real money moves.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.white },
  continueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  continueText: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.white },
  pressed: { opacity: 0.75 },
  hero: { gap: spacing.md, paddingTop: spacing.xs },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  heroBadgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: '#E9D5FF' },
  title: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -0.8,
    color: colors.white,
  },
  titleAccent: { color: '#C4B5FD' },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: '#DDD6FE',
    maxWidth: 310,
  },
  visual: { marginTop: spacing.xs, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
    padding: spacing.xl,
    gap: spacing.lg,
    ...shadow.hero,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#C4B5FD',
  },
  cardNumber: { fontFamily: fonts.mono, fontSize: 12.5, color: '#DDD6FE', marginTop: 2 },
  cardBalance: { gap: 2, marginVertical: spacing.sm },
  cardAmount: { fontFamily: fonts.displayExtraBold, fontSize: 33, lineHeight: 38, color: colors.white },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardHolderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chip: {
    width: 34,
    height: 25,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(146,64,14,0.5)',
    backgroundColor: '#DDD6FE',
  },
  cardHolder: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.white },
  cardFingerprint: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatTop: {
    position: 'absolute',
    top: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadow.hero,
  },
  floatBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(43,15,92,0.94)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadow.hero,
  },
  floatIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatIconDark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(216,199,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: colors.textMuted },
  floatValue: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.text },
  floatLabelLight: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: '#E9D5FF' },
  floatValueLight: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.white },
  ctas: { gap: spacing.sm },
  loginOutline: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.30)',
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginOutlineText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.white },
  logoutBtn: { alignSelf: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  trustItem: { alignItems: 'center', gap: 4, flex: 1 },
  trustText: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: '#DDD6FE', textAlign: 'center' },
  testNote: {
    fontFamily: fonts.bodyMedium,
    fontSize: 10.5,
    textAlign: 'center',
    color: 'rgba(221,214,254,0.75)',
  },
});
