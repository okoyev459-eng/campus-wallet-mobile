import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { initials } from '@/utils/format';

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessibilityLabel={`Profile: ${name}`}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{initials(name)}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Text
          onPress={onAction}
          style={styles.sectionAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          {actionLabel}
        </Text>
      ) : null}
    </View>
  );
}

export function KeyValueRow({
  label,
  value,
  mono = false,
  tint,
}: {
  label: string;
  value: string;
  mono?: boolean;
  tint?: string;
}) {
  return (
    <View style={styles.kvRow}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, mono && styles.kvMono, tint ? { color: tint } : null]}>{value}</Text>
    </View>
  );
}

export function DetailList({ children }: { children: ReactNode }) {
  return <View style={styles.detailList}>{children}</View>;
}

export function InfoNote({
  icon,
  children,
}: {
  icon?: React.ComponentProps<typeof Text>['children'];
  children: ReactNode;
}) {
  return (
    <View style={styles.infoNote}>
      {icon ? <Text style={styles.infoIcon}>{icon}</Text> : null}
      <Text style={styles.infoText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.displayBold, color: colors.primary },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionTitle: { ...typography.h3, fontSize: 17 },
  sectionAction: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outline,
  },
  kvLabel: { ...typography.small, color: colors.textMuted, flexShrink: 1 },
  kvValue: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13.5,
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  kvMono: { fontFamily: fonts.mono, fontSize: 12.5 },
  detailList: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoContainer,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  infoIcon: { fontSize: 14 },
  infoText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.info,
  },
});
