import { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

type TextFieldProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  icon?: IconName;
  right?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
};

export function TextField({
  label,
  error,
  hint,
  icon,
  right,
  containerStyle,
  onFocus,
  onBlur,
  style,
  editable = true,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.primary : colors.outline;

  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          { borderColor },
          focused && styles.focused,
          !editable && styles.readonly,
          error ? styles.errorBg : null,
        ]}
      >
        {icon ? (
          <View style={styles.icon}>
            <Icon name={icon} size={19} color={error ? colors.error : colors.textMuted} />
          </View>
        ) : null}
        <TextInput
          {...rest}
          editable={editable}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor={colors.textSoft}
          style={[styles.input, icon ? styles.inputWithIcon : null, style]}
          accessibilityLabel={label ?? rest.placeholder}
        />
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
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
  label: {
    ...typography.labelLarge,
    fontSize: 13,
    color: colors.text,
    marginBottom: 6,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  focused: {
    backgroundColor: colors.white,
  },
  readonly: { backgroundColor: colors.surfaceLow },
  errorBg: { backgroundColor: '#FFF9F8' },
  icon: { marginRight: spacing.sm },
  input: {
    flex: 1,
    paddingVertical: spacing.md,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
    minWidth: 0,
  },
  inputWithIcon: { paddingLeft: 0 },
  right: { marginLeft: spacing.sm },
  error: {
    marginTop: 6,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.error,
  },
  hint: {
    marginTop: 6,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
});
