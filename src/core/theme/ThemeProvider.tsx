import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { NativeModules, useColorScheme } from 'react-native';
import { AppTheme, ThemeMode, darkTheme, lightTheme } from './tokens';

const THEME_PREF_KEY = 'myvault_theme_mode_v1';

interface ThemeContextValue {
  theme: AppTheme;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: lightTheme,
  mode: 'light',
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    const security = NativeModules.MyVaultSecurity as
      | { getSecurePreference?: (k: string) => Promise<string | null> }
      | undefined;
    security
      ?.getSecurePreference?.(THEME_PREF_KEY)
      .then(saved => {
        if (saved === 'system' || saved === 'light' || saved === 'dark') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    const security = NativeModules.MyVaultSecurity as
      | { setSecurePreference?: (k: string, v: string) => Promise<void> }
      | undefined;
    security?.setSecurePreference?.(THEME_PREF_KEY, nextMode).catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedDark =
      mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
    return {
      theme: resolvedDark ? darkTheme : lightTheme,
      mode,
      setMode,
    };
  }, [mode, setMode, systemScheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
