import { Alert, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BrandMark } from '@/components/BrandMark';
import { theme } from '@/constants/theme';

// Presents the upload entry point for the Drive upload flow.
export default function UploadScreen() {
  const router = useRouter();
  return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable onPress={() => router.back()}><Feather name="arrow-left" size={20} color={theme.colors.forest} /></Pressable><BrandMark /><View style={{ width: 20 }} /></View><View style={styles.content}><View style={styles.icon}><Feather name="upload-cloud" size={34} color={theme.colors.blue} /></View><Text style={styles.title}>Upload to Drive</Text><Text style={styles.subtitle}>Add documents, photos, and other files to your secure storage.</Text><Pressable style={styles.button} onPress={() => Alert.alert('Upload setup needed', 'Connect this screen to the existing Drive upload initialization and chunked upload flow.') }><Feather name="plus" size={18} color={theme.colors.forest} /><Text style={styles.buttonLabel}>Choose files</Text></Pressable><Text style={styles.note}>Uploads use the Drive bridge API and CDN chunked transfer.</Text></View></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { height: 62, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface }, content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 }, icon: { width: 82, height: 82, borderRadius: 28, backgroundColor: theme.colors.bluePale, alignItems: 'center', justifyContent: 'center' }, title: { color: theme.colors.forest, fontSize: 25, fontWeight: '800', marginTop: 22 }, subtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8, maxWidth: 280 }, button: { height: 52, minWidth: 190, borderRadius: theme.radius.pill, backgroundColor: theme.colors.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 26 }, buttonLabel: { color: theme.colors.forest, fontSize: 13, fontWeight: '800' }, note: { color: theme.colors.muted, fontSize: 10, textAlign: 'center', marginTop: 14 } });
