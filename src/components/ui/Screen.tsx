import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients, spacing, TAB_BAR_HEIGHT } from '@/constants/theme';

type ScreenProps = {
  children: ReactNode;
  /** `hero` and `dark` paint the purple gradient used by the splash and app lock screens. */
  gradient?: 'hero' | 'dark' | 'none';
  scroll?: boolean;
  /** Sticky footer that stays above the keyboard and the home indicator. */
  footer?: ReactNode;
  padded?: boolean;
  backgroundColor?: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Screen({
  children,
  gradient = 'none',
  scroll = true,
  footer,
  padded = true,
  backgroundColor,
  refreshControl,
  contentStyle,
  testID,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const isGradient = gradient !== 'none';
  const bg = isGradient ? colors.darkStart : (backgroundColor ?? colors.background);

  // The tab bar floats above the screen, so tab screens keep space below their
  // content and footer for it. Other screens have no tab bar.
  const isTabScreen = segments.some((segment) => segment === '(tabs)');
  const tabSpace = isTabScreen ? TAB_BAR_HEIGHT : 0;

  return (
    <View style={[styles.root, { backgroundColor: bg }]} testID={testID}>
      {isGradient ? (
        <LinearGradient
          colors={gradient === 'hero' ? [...gradients.hero] : [...gradients.dark]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={[styles.safe, { paddingTop: insets.top }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.scrollContent,
                padded && styles.padded,
                {
                  paddingBottom: footer
                    ? spacing.xl + tabSpace
                    : insets.bottom + spacing.xl + tabSpace,
                },
                contentStyle,
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              refreshControl={refreshControl}
            >
              {children}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.flex,
                padded && styles.padded,
                !footer && { paddingBottom: insets.bottom + tabSpace },
                contentStyle,
              ]}
            >
              {children}
            </View>
          )}
          {footer ? (
            <View
              style={[
                styles.footer,
                { paddingBottom: Math.max(insets.bottom, spacing.lg) + tabSpace },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  padded: { paddingHorizontal: spacing.page },
  footer: {
    paddingHorizontal: spacing.page,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outline,
  },
});
