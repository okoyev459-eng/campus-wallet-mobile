import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing } from '@/constants/theme';

type CardProps = {
  children: ReactNode;
  variant?: 'default' | 'tinted' | 'plain' | 'flat';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

export function Card({ children, variant = 'default', onPress, style, accessibilityLabel, testID }: CardProps) {
  const base = [
    styles.base,
    variant === 'default' && [styles.default, shadow.card],
    variant === 'tinted' && styles.tinted,
    variant === 'plain' && styles.plain,
    variant === 'flat' && styles.flat,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={({ pressed }) => [base, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={base} testID={testID}>
      {children}
    </View>
  );
}

export const cardStyles = StyleSheet.create({
  list: {
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.outline,
  },
});

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, padding: spacing.lg },
  default: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline },
  tinted: {
    backgroundColor: colors.infoContainer,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  plain: { backgroundColor: colors.surfaceLow, borderRadius: radius.md, padding: spacing.lg },
  flat: { padding: 0 },
  pressed: { opacity: 0.85 },
});
