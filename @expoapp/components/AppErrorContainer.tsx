import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

type AppErrorContainerProps = {
  title: string;
  message: string;
  onRetry?: () => void;
};

// Shows only a user-safe error summary and optional retry action.
export function AppErrorContainer({ title, message, onRetry }: AppErrorContainerProps) {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  return <View accessibilityRole="alert" style={styles.container}>
    <View style={styles.heading}><View style={styles.icon}><Feather name="alert-triangle" size={15} color={theme.colors.red} /></View><Text style={styles.title}>{title}</Text></View>
    <Text style={styles.message}>{message}</Text>
    {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}><View style={styles.retryIcon}><Feather name="refresh-cw" size={13} color={theme.colors.forest} /></View><Text style={styles.retryLabel}>Try again</Text></Pressable> : null}
  </View>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({
  container: { width: '100%', gap: 12, padding: 16, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.red, backgroundColor: theme.colors.surface },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  icon: { width: 30, height: 30, borderRadius: 9, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: theme.colors.forest, fontSize: 14, fontWeight: '800' },
  message: { color: theme.colors.ink, fontSize: 12, lineHeight: 18 },
  retry: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  retryIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' },
  retryLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '800' },
}); };
