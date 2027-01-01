import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { Icon } from './Icon';

type AppHeaderProps = {
  title?: string;
  onBack?: () => void;
  /** Shows a back button that uses the router when `onBack` is not given. */
  back?: boolean;
  right?: ReactNode;
  dark?: boolean;
  hideTitle?: boolean;
};

export function AppHeader({ title, onBack, back = false, right, dark = false, hideTitle = false }: AppHeaderProps) {
  const router = useRouter();
  const showBack = back || onBack !== undefined;
  const tint = dark ? colors.white : colors.text;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) router.back();
  };

  return (
    <View style={styles.row}>
      {showBack ? (
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          style={({ pressed }) => [styles.iconButton, dark && styles.iconButtonDark, pressed && styles.pressed]}
        >
          <Icon name="arrow-left" size={20} color={tint} />
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}
      {hideTitle ? null : (
        <Text style={[styles.title, { color: tint }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={styles.right}>{right ?? <View style={styles.spacer} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.h3,
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontFamily: fonts.displaySemiBold,
  },
  right: { minWidth: 40, alignItems: 'flex-end', justifyContent: 'center' },
  spacer: { width: 40, height: 40 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonDark: {
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  pressed: { opacity: 0.7 },
});
