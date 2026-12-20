import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  iconBg?: string;
  avatarText?: string;
  right?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function ListRow({
  title,
  subtitle,
  icon,
  iconColor = colors.primary,
  iconBg = colors.secondaryContainer,
  avatarText,
  right,
  onPress,
  showChevron = false,
  accessibilityLabel,
  style,
}: ListRowProps) {
  const content = (
    <>
      {avatarText ? (
        <View style={[styles.leading, { backgroundColor: colors.secondaryContainer }]}>
          <Text style={styles.avatarText}>{avatarText}</Text>
        </View>
      ) : icon ? (
        <View style={[styles.leading, { backgroundColor: iconBg }]}>
          <Icon name={icon} size={19} color={iconColor} />
        </View>
      ) : null}
      <View style={styles.middle}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
      {showChevron ? <Icon name="chevron-right" size={20} color={colors.textMuted} /> : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View style={[styles.row, style]} accessibilityLabel={accessibilityLabel}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 60,
  },
  pressed: { backgroundColor: colors.surfaceLow },
  leading: { width: 38, height: 38, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.primary },
  middle: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14.5, lineHeight: 20, color: colors.text },
  subtitle: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  right: { alignItems: 'flex-end' },
});
