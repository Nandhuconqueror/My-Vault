export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textInverse: string;
  primary: string;
  primarySoft: string;
  positive: string;
  positiveSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  tabBarBackground: string;
  tabBarInactive: string;
}

export interface AppTheme {
  isDark: boolean;
  colors: ThemeColors;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    pill: number;
  };
  typography: {
    titleLarge: { fontSize: number; fontWeight: '700'; lineHeight: number };
    titleMedium: { fontSize: number; fontWeight: '600'; lineHeight: number };
    body: { fontSize: number; fontWeight: '400'; lineHeight: number };
    bodyStrong: { fontSize: number; fontWeight: '600'; lineHeight: number };
    caption: { fontSize: number; fontWeight: '500'; lineHeight: number };
  };
}

const sharedMetrics = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 10,
    md: 14,
    lg: 20,
    pill: 999,
  },
  typography: {
    titleLarge: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32 },
    titleMedium: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
    body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
    bodyStrong: { fontSize: 15, fontWeight: '600' as const, lineHeight: 22 },
    caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  },
};

export const lightTheme: AppTheme = {
  isDark: false,
  colors: {
    background: '#F5F7FB',
    surface: '#FFFFFF',
    surfaceElevated: '#F1F5F9',
    border: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    textInverse: '#FFFFFF',
    primary: '#4F46E5',
    primarySoft: '#EEF2FF',
    positive: '#059669',
    positiveSoft: '#D1FAE5',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
    danger: '#E11D48',
    dangerSoft: '#FFE4E6',
    tabBarBackground: '#FFFFFF',
    tabBarInactive: '#64748B',
  },
  ...sharedMetrics,
};

export const darkTheme: AppTheme = {
  isDark: true,
  colors: {
    background: '#09090B',
    surface: '#141418',
    surfaceElevated: '#1E1E24',
    border: '#27272A',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textInverse: '#FFFFFF',
    primary: '#6366F1',
    primarySoft: '#1E1B4B',
    positive: '#10B981',
    positiveSoft: '#064E3B',
    warning: '#F59E0B',
    warningSoft: '#451A03',
    danger: '#EF4444',
    dangerSoft: '#450A0A',
    tabBarBackground: '#111115',
    tabBarInactive: '#A1A1AA',
  },
  ...sharedMetrics,
};
