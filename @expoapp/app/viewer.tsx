import { Image, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/constants/theme';

// Displays the signed preview URL supplied by the Drive file endpoint.
export default function ViewerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; url?: string }>();
  return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable onPress={() => router.back()}><Feather name="arrow-left" size={20} color={theme.colors.forest} /></Pressable><Text numberOfLines={1} style={styles.title}>{params.name || 'Preview'}</Text><View style={{ width: 20 }} /></View>{params.url ? <Image source={{ uri: params.url }} resizeMode="contain" style={styles.preview} /> : <View style={styles.empty}><Feather name="file" size={30} color={theme.colors.sage} /><Text style={styles.emptyText}>Preview is unavailable for this file.</Text></View>}</SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { height: 58, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface }, title: { flex: 1, textAlign: 'center', color: theme.colors.forest, fontWeight: '700', paddingHorizontal: 12 }, preview: { flex: 1, width: '100%' }, empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }, emptyText: { color: theme.colors.muted, fontSize: 13 } });
