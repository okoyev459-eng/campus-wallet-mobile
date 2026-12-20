import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radius, shadow, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'dangerSolid' | 'white';

type AppButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

const TEXT_COLORS: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.primary,
  soft: colors.onSuccessContainer,
  ghost: colors.primary,
  danger: colors.error,
  dangerSolid: colors.white,
  white: colors.primary,
};

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  small = false,
  style,
  accessibilityLabel,
  testID,
}: AppButtonProps) {
  const isDisabled = disabled || loading;
  const fg = TEXT_COLORS[variant];

  const inner = (
    <>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Icon name={icon} size={small ? 16 : 18} color={fg} />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: fg },
          small && styles.labelSmall,
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        variant === 'secondary' && styles.secondary,
        variant === 'soft' && styles.soft,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        variant === 'dangerSolid' && styles.dangerSolid,
        variant === 'white' && [styles.white, shadow.card],
        variant === 'primary' && [shadow.primaryButton, styles.primaryClip],
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={[...gradients.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gradient, small && styles.small]}
        >
          {inner}
        </LinearGradient>
      ) : (
        inner
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    overflow: 'hidden',
  },
  primaryClip: { backgroundColor: colors.primary },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginHorizontal: -spacing.xl,
    marginVertical: -spacing.md,
    flexGrow: 1,
    alignSelf: 'stretch',
  },
  small: { minHeight: 40, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.sm },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  soft: { backgroundColor: colors.secondaryContainer },
  ghost: { backgroundColor: 'transparent', minHeight: 44 },
  danger: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline },
  dangerSolid: { backgroundColor: colors.error },
  white: { backgroundColor: colors.white },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  labelSmall: { fontSize: 13, lineHeight: 18 },
});
