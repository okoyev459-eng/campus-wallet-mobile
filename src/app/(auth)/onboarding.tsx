import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AppButton } from '@/components/ui/AppButton';
import { Badge } from '@/components/ui/Badge';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';

type Slide = {
  icon: IconName;
  title: string;
  text: string;
  caption: string;
  badge?: string;
};

const SLIDES: Slide[] = [
  {
    icon: 'wallet-outline',
    title: 'Manage your money on campus.',
    text: 'Track upkeep allowances, hostel dues, and daily campus spending in one calm, transparent Nigerian Naira wallet.',
    caption: 'Main Wallet + Offline Vault',
  },
  {
    icon: 'bank-transfer-out',
    title: 'Pay anyone, anywhere in Nigeria.',
    text: 'Send money to any bank account in seconds when you have network. No QR code needed.',
    caption: 'Online bank transfer',
  },
  {
    icon: 'qrcode-scan',
    title: 'Send money even when there is no network.',
    text: 'Open your Offline Vault and generate a QR code. The other person scans it, and the money enters their Offline Vault.',
    caption: 'Offline QR transfer',
    badge: 'Works offline',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const handleBack = () => {
    if (index > 0) setIndex(index - 1);
    else router.replace('/');
  };

  const handleNext = () => {
    if (isLast) router.push('/register');
    else setIndex(index + 1);
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title={isLast ? 'Create account' : 'Next'} onPress={handleNext} icon={isLast ? undefined : 'arrow-right'} />
          {isLast ? (
            <AppButton title="Log in to existing account" onPress={() => router.push('/login')} variant="secondary" />
          ) : null}
        </View>
      }
    >
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Icon name="wallet" size={16} color={colors.white} />
          </View>
          <Text style={styles.brandName}>Campus Wallet</Text>
        </View>
        <View style={styles.headerRight}>
          {slide.badge ? <Badge label={slide.badge} tone="success" dot /> : null}
          <Pressable onPress={() => router.push('/login')} accessibilityRole="button" accessibilityLabel="Skip onboarding">
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <LinearGradient
          colors={['#EDE9FE', '#DDD6FE', '#C4B5FD']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.illustration}
        >
          <View style={styles.illCircleLarge} />
          <View style={styles.illCircleSmall} />
          <View style={styles.illIcon}>
            <Icon name={slide.icon} size={54} color={colors.primary} />
          </View>
          <View style={styles.illCaption}>
            <Text style={styles.illCaptionText}>{slide.caption}</Text>
          </View>
        </LinearGradient>

        <View style={styles.dots}>
          {SLIDES.map((_, dotIndex) => (
            <View key={dotIndex} style={[styles.dot, dotIndex === index && styles.dotActive]} />
          ))}
        </View>

        <Text style={styles.title} accessibilityRole="header">
          {slide.title}
        </Text>
        <Text style={styles.text}>{slide.text}</Text>
      </View>

      <Pressable onPress={handleBack} accessibilityRole="button" accessibilityLabel="Previous slide" style={styles.backLink}>
        <Icon name="arrow-left" size={16} color={colors.textMuted} />
        <Text style={styles.backText}>{index === 0 ? 'Back to welcome' : 'Previous'}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.xs },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.text },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skip: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, paddingHorizontal: 6, paddingVertical: 4 },
  body: { flex: 1, justifyContent: 'center', paddingVertical: spacing.lg },
  illustration: {
    height: 220,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.xl,
  },
  illCircleLarge: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,255,255,0.35)',
    top: -50,
    right: -40,
  },
  illCircleSmall: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(109,40,217,0.10)',
    bottom: -30,
    left: -20,
  },
  illIcon: {
    width: 110,
    height: 110,
    borderRadius: 32,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.heroMid,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  illCaption: {
    position: 'absolute',
    bottom: spacing.md,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  illCaptionText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.heroMid },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  dot: { width: 8, height: 6, borderRadius: 3, backgroundColor: colors.outline },
  dotActive: { width: 24, backgroundColor: colors.primary },
  title: { ...typography.h1, marginBottom: spacing.md },
  text: { ...typography.bodyLarge, color: colors.textMuted, lineHeight: 25 },
  footer: { gap: spacing.sm },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', marginTop: spacing.lg, padding: 6 },
  backText: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.textMuted },
});
