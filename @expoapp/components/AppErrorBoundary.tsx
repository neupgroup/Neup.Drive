import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ErrorBoundaryProps } from 'expo-router';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { getPublicErrorMessage, logClientError } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Logs uncaught route render errors and renders them with an in-app retry control.
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  useEffect(() => {
    void logClientError(error, { component: 'AppErrorBoundary', action: 'render-error' });
  }, [error]);

  return <SafeAreaView style={styles.safe}><View style={styles.content}>
    <AppErrorContainer title="Something went wrong" message={getPublicErrorMessage(error)} onRetry={() => { void retry(); }} />
  </View></SafeAreaView>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: { flex: 1, justifyContent: 'center', padding: 20 },
}); };
