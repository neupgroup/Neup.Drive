import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '@/constants/theme';
import { formatErrorDetails } from '@/lib/api';

type AppErrorContainerProps = {
  title: string;
  message: string;
  error: unknown;
  onRetry?: () => void;
};

// Shows a readable error summary and the complete diagnostic details in the app.
export function AppErrorContainer({ title, message, error, onRetry }: AppErrorContainerProps) {
  return <View accessibilityRole="alert" style={styles.container}>
    <View style={styles.heading}><Feather name="alert-triangle" size={19} color={theme.colors.red} /><Text style={styles.title}>{title}</Text></View>
    <Text selectable style={styles.message}>{message}</Text>
    <ScrollView style={styles.detailsBox} nestedScrollEnabled>
      <Text selectable style={styles.details}>{formatErrorDetails(error)}</Text>
    </ScrollView>
    {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}><Feather name="refresh-cw" size={15} color={theme.colors.forest} /><Text style={styles.retryLabel}>Try again</Text></Pressable> : null}
  </View>;
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 12, padding: 16, borderRadius: theme.radius.md, borderWidth: 1, borderColor: '#E8C8C4', backgroundColor: '#FFF9F8' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  title: { flex: 1, color: theme.colors.forest, fontSize: 14, fontWeight: '800' },
  message: { color: theme.colors.ink, fontSize: 12, lineHeight: 18 },
  detailsBox: { maxHeight: 190, padding: 10, borderRadius: theme.radius.sm, backgroundColor: '#F4EFED' },
  details: { color: '#503A36', fontFamily: 'monospace', fontSize: 10, lineHeight: 15 },
  retry: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  retryLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '800' },
});
