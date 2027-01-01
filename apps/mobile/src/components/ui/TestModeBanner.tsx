import { StyleSheet, Text, View } from 'react-native';
import { config } from '@/constants/config';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { Icon } from './Icon';

type TestModeBannerProps = {
  compact?: boolean;
  text?: string;
};

/** Visible label so simulated data never looks like a real payment. */
export function TestModeBanner({ compact = false, text }: TestModeBannerProps) {
  if (!config.testMode) return null;
  const message = text ?? 'TEST MODE · Simulated data. No real money moves.';
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]} accessibilityRole="text">
      <Icon name="flask-outline" size={compact ? 13 : 15} color={colors.info} />
      <Text style={[styles.text, compact && styles.textCompact]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoContainer,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    marginBottom: spacing.md,
  },
  wrapCompact: { paddingVertical: 3, marginBottom: spacing.sm },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, lineHeight: 15, color: colors.info, flexShrink: 1 },
  textCompact: { fontSize: 10.5, lineHeight: 14 },
});
