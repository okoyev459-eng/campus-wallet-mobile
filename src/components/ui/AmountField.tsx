import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { parseNairaToKobo } from '@/utils/format';

type AmountFieldProps = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  hint?: string;
  quickAmounts?: number[];
  autoFocus?: boolean;
  testID?: string;
};

function sanitiseAmount(text: string): string {
  const clean = text.replace(/[^\d.]/g, '');
  const firstDot = clean.indexOf('.');
  if (firstDot === -1) return clean;
  const whole = clean.slice(0, firstDot);
  const frac = clean.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
  return `${whole}.${frac}`;
}

/** Big naira amount input with optional quick-pick chips. */
export function AmountField({
  label,
  value,
  onChangeText,
  error,
  hint,
  quickAmounts,
  autoFocus = false,
  testID,
}: AmountFieldProps) {
  const currentKobo = parseNairaToKobo(value);

  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
        <Text style={styles.currency}>₦</Text>
        <TextInput
          value={value}
          onChangeText={(text) => onChangeText(sanitiseAmount(text))}
          placeholder="0"
          placeholderTextColor={colors.textSoft}
          keyboardType="decimal-pad"
          autoFocus={autoFocus}
          style={styles.input}
          accessibilityLabel={label ?? 'Amount in naira'}
          testID={testID}
        />
      </View>
      {quickAmounts && quickAmounts.length > 0 ? (
        <View style={styles.chips}>
          {quickAmounts.map((naira) => {
            const active = currentKobo === naira * 100;
            return (
              <Pressable
                key={naira}
                onPress={() => onChangeText(String(naira))}
                accessibilityRole="button"
                accessibilityLabel={`Set amount to ${naira} naira`}
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  ₦{naira.toLocaleString('en-US')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.labelLarge, fontSize: 13, color: colors.text, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: spacing.sm,
  },
  inputRowError: { borderBottomColor: colors.error },
  currency: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.text },
  input: {
    flex: 1,
    padding: 0,
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    color: colors.text,
    minWidth: 0,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.secondaryContainer },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.text },
  chipTextActive: { color: colors.primary },
  error: { marginTop: spacing.sm, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: colors.error },
  hint: { marginTop: spacing.sm, fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.textMuted },
});
