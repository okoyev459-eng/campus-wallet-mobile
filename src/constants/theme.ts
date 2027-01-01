import { Platform } from 'react-native';

/**
 * Campus Wallet design tokens.
 * Taken from the purple/white mockups (campus-wallet-mockup/_src/head.html).
 */
export const colors = {
  primary: '#6D28D9',
  primaryDark: '#5B21B6',
  primaryLight: '#8B5CF6',
  primaryContainer: '#7C3AED',
  lavender: '#D8C7FF',
  secondary: '#A78BFA',
  secondarySoft: '#C4B5FD',
  secondaryContainer: '#EDE9FE',
  secondaryContainerStrong: '#DDD6FE',
  lilac: '#F3E8FF',

  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceLow: '#F7F5FC',
  surfaceContainer: '#F1EEFA',
  surfaceHigh: '#EAE5F7',
  surfaceHighest: '#E1DBF2',
  surfaceVariant: '#ECE6F7',
  surfaceTint: '#F5F0FF',

  text: '#1E1233',
  textMuted: '#6B6380',
  textSoft: '#8B84A3',
  outline: '#E6DFF5',
  outlineStrong: '#8B84A3',

  navy: '#2B0F5C',
  heroStart: '#2E1065',
  heroMid: '#4C1D95',
  heroEnd: '#6D28D9',
  darkStart: '#1B0B3B',
  darkMid: '#2E1065',
  darkEnd: '#5B21B6',
  onHero: '#FFFFFF',
  onHeroMuted: '#DDD6FE',
  onHeroSoft: '#C4B5FD',

  success: '#6D28D9',
  successContainer: '#EDE9FE',
  onSuccessContainer: '#4C1D95',
  warning: '#B45309',
  warningContainer: '#FEF1D6',
  onWarningContainer: '#7A3E00',
  error: '#BA1A1A',
  errorContainer: '#FFE1DC',
  onErrorContainer: '#8A1C13',
  info: '#4C1D95',
  infoContainer: '#F5F0FF',
  infoBorder: '#D8CBF5',

  white: '#FFFFFF',
  overlay: 'rgba(20, 9, 43, 0.55)',
} as const;

/** Height of the bottom tab bar, without the device safe-area inset. */
export const TAB_BAR_HEIGHT = 64;

export const gradients = {
  hero: ['#2E1065', '#4C1D95', '#6D28D9'] as const,
  dark: ['#1B0B3B', '#2E1065', '#5B21B6'] as const,
  primary: ['#8B5CF6', '#5B21B6'] as const,
  card: ['#7C3AED', '#4C1D95', '#2E1065'] as const,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  section: 32,
  page: 20,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 16,
  xl: 22,
  xxl: 26,
  full: 999,
} as const;

export const fonts = {
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodySemiBold: 'Manrope_600SemiBold',
  bodyBold: 'Manrope_700Bold',
  bodyExtraBold: 'Manrope_800ExtraBold',
  display: 'HankenGrotesk_500Medium',
  displaySemiBold: 'HankenGrotesk_600SemiBold',
  displayBold: 'HankenGrotesk_700Bold',
  displayExtraBold: 'HankenGrotesk_800ExtraBold',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string,
} as const;

export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#1E1233',
      shadowOpacity: 0.08,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
    android: { elevation: 2 },
    default: { boxShadow: '0 8px 24px rgba(30,18,51,0.08)' },
  }) as object,
  hero: Platform.select({
    ios: {
      shadowColor: '#2E1065',
      shadowOpacity: 0.3,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 12 },
    },
    android: { elevation: 6 },
    default: { boxShadow: '0 16px 40px rgba(46,16,101,0.30)' },
  }) as object,
  primaryButton: Platform.select({
    ios: {
      shadowColor: '#6D28D9',
      shadowOpacity: 0.3,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 3 },
    default: { boxShadow: '0 10px 20px rgba(109,40,217,0.28)' },
  }) as object,
};

/** Shared text styles so screens stay consistent with the mockups. */
export const typography = {
  display: {
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.25,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.text,
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  bodyLarge: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
  labelLarge: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
    color: colors.text,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
} as const;
