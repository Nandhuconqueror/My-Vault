import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '../../core/errors/ErrorBoundary';
import { ThemeProvider, useAppTheme } from '../../core/theme/ThemeProvider';
import { VaultProvider } from './VaultProvider';

function ThemedStatusBar() {
  const { theme } = useAppTheme();
  return (
    <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <VaultProvider>
            <ThemedStatusBar />
            {children}
          </VaultProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
