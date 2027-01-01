import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export type ResultStatus = 'success' | 'pending' | 'failed' | 'processing';

const META: Record<ResultStatus, { icon: IconName; bg: string; fg: string }> = {
  success: { icon: 'check-circle', bg: colors.secondaryContainer, fg: colors.primary },
  pending: { icon: 'clock-outline', bg: colors.warningContainer, fg: colors.warning },
  failed: { icon: 'close-circle-outline', bg: colors.errorContainer, fg: colors.error },
  processing: { icon: 'progress-clock', bg: colors.secondaryContainer, fg: colors.primary },
};

type StatusViewProps = {
  status: ResultStatus;
  title: string;
  message?: string;
};

export function StatusView({ status, title, message }: StatusViewProps) {
  const meta = META[status];
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={[styles.circle, { backgroundColor: meta.bg }]}>
        {status === 'processing' ? (
          <ActivityIndicator size="large" color={meta.fg} />
        ) : (
          <Icon name={meta.icon} size={44} color={meta.fg} />
        )}
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  circle: {
    width: 84,
    height: 84,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: { ...typography.h1, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  message: { ...typography.body, color: colors.textMuted, textAlign: 'center', lineHeight: 21, maxWidth: 320 },
});
