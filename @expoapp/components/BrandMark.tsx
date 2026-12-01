import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/constants/theme';

// Displays the Neup.Drive monogram and wordmark.
export function BrandMark() {
  return <View style={styles.row}><View style={styles.mark}><Text style={styles.letter}>N</Text></View><Text style={styles.name}>Neup.Drive</Text></View>;
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, mark: { width: 34, height: 34, borderRadius: 10, backgroundColor: theme.colors.forest, alignItems: 'center', justifyContent: 'center' }, letter: { color: theme.colors.lime, fontSize: 18, fontWeight: '800' }, name: { color: theme.colors.forest, fontSize: 19, fontWeight: '800', letterSpacing: -0.4 } });
