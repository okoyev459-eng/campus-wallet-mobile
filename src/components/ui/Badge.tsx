import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

export type BadgeTone = 'brand' | 'success' | 'warning' | 'error' | 'neutral' | 'dark';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  dot?: boolean;
};

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  brand: { bg: colors.secondaryContainer, fg: colors.onSuccessContainer },
  success: { bg: colors.secondaryContainer, fg: colors.onSuccessContainer },
  warning: { bg: colors.warningContainer, fg: colors.onWarningContainer },
  error: { bg: colors.errorContainer, fg: colors.onErrorContainer },
  neutral: { bg: colors.surfaceContainer, fg: colors.textMuted },
  dark: { bg: 'rgba(255,255,255,0.12)', fg: colors.white },
};

export function Badge({ label, tone = 'brand', icon, dot = false }: BadgeProps) {
  const { bg, fg } = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: fg }]} /> : null}
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
});
