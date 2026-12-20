import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

type PinInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  length?: number;
  error?: string;
  dark?: boolean;
  autoFocus?: boolean;
  label?: string;
  testID?: string;
};

/** Four or six PIN boxes backed by one hidden numeric input. */
export function PinInput({
  value,
  onChangeText,
  length = 4,
  error,
  dark = false,
  autoFocus = false,
  label = 'Transaction PIN',
  testID,
}: PinInputProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <View>
      <Pressable
        onPress={() => inputRef.current?.focus()}
        style={styles.row}
        accessibilityLabel={label}
        testID={testID}
      >
        {Array.from({ length }).map((_, index) => {
          const filled = index < value.length;
          const active = index === value.length;
          return (
            <View
              key={index}
              style={[
                styles.box,
                length > 4 && styles.boxSmall,
                filled && styles.boxFilled,
                active && styles.boxActive,
                dark && styles.boxDark,
                dark && filled && styles.boxDarkFilled,
                dark && active && styles.boxDarkActive,
                error ? styles.boxError : null,
              ]}
            >
              {filled ? <View style={[styles.dot, dark && styles.dotDark]} /> : null}
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, length))}
          keyboardType="number-pad"
          maxLength={length}
          autoFocus={autoFocus}
          caretHidden
          contextMenuHidden
          autoComplete="off"
          style={styles.hidden}
          accessibilityLabel={label}
        />
      </Pressable>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
    position: 'relative',
    paddingVertical: spacing.xs,
  },
  box: {
    width: 52,
    height: 52,
    borderRadius: radius.sm + 2,
    borderWidth: 1.5,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxSmall: { width: 46, height: 50 },
  boxFilled: { borderColor: colors.primary, backgroundColor: colors.secondaryContainer },
  boxActive: { borderColor: colors.primary },
  boxDark: { borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.10)' },
  boxDarkFilled: { borderColor: colors.lavender, backgroundColor: 'rgba(216,199,255,0.22)' },
  boxDarkActive: { borderColor: colors.lavender },
  boxError: { borderColor: colors.error },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary },
  dotDark: { backgroundColor: colors.white },
  hidden: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.02,
    color: 'transparent',
    fontSize: 1,
  },
  error: {
    textAlign: 'center',
    marginTop: spacing.sm,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: colors.error,
  },
});
