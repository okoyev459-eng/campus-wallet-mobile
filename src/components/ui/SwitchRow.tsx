import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, spacing } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

type SwitchRowProps = {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  icon?: IconName;
  disabled?: boolean;
};

export function SwitchRow({ title, subtitle, value, onValueChange, icon, disabled = false }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      {icon ? (
        <View style={styles.iconWrap}>
          <Icon name={icon} size={19} color={colors.primary} />
        </View>
      ) : null}
      <View style={styles.middle}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={title}
        trackColor={{ false: colors.surfaceHighest, true: colors.primary }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.surfaceHighest}
      />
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
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14.5, lineHeight: 20, color: colors.text },
  subtitle: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.textMuted },
});
