import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/constants/theme';

// Explains the account session needed to access the existing Drive services.
export default function SignInScreen() {
  const router = useRouter();
  return <SafeAreaView style={styles.safe}><View style={styles.header}><Text style={styles.headerTitle}>Sign in to Neup</Text></View><View style={styles.content}><View style={styles.icon}><Feather name="shield" size={30} color={theme.colors.forest} /></View><Text style={styles.subtitle}>Neup.Drive uses your Neup account session to access files and storage.</Text><Pressable style={styles.button} onPress={() => Alert.alert('Authentication setup needed', 'Connect the mobile Neup account sign-in flow to the existing auth bridge before using protected Drive APIs.')}><Text style={styles.buttonLabel}>Continue with Neup</Text><Feather name="arrow-right" size={17} color={theme.colors.lime} /></Pressable><Text style={styles.note}>This app does not create a separate Drive account.</Text><Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>Back to Drive</Text></Pressable></View></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { height: 62, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: theme.colors.surface }, headerTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 }, icon: { width: 76, height: 76, borderRadius: 25, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, subtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 20, maxWidth: 280 }, button: { height: 52, alignSelf: 'stretch', borderRadius: theme.radius.pill, backgroundColor: theme.colors.forest, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 24 }, buttonLabel: { color: theme.colors.lime, fontSize: 13, fontWeight: '800' }, note: { color: theme.colors.muted, fontSize: 10, textAlign: 'center', marginTop: 13 }, back: { padding: 14, marginTop: 8 }, backText: { color: theme.colors.blue, fontSize: 12, fontWeight: '700' } });
