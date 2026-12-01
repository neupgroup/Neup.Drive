import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { getPublicErrorMessage, logClientError } from '@/lib/api';
import { theme } from '@/constants/theme';

// Displays the signed preview URL supplied by the Drive file endpoint.
export default function ViewerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; url?: string }>();
  const [previewError, setPreviewError] = useState<Error | null>(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);

  // Reports preview loading failures without exposing signed URLs in the log context.
  function handlePreviewError(message?: string) {
    const error = new Error(message || 'The file preview could not be loaded.');
    setPreviewError(error);
    void logClientError(error, { component: 'ViewerScreen', action: 'load-preview', fileName: params.name || 'unknown' });
  }

  return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /></Pressable><Text numberOfLines={1} style={styles.title}>{params.name || 'Preview'}</Text><View style={styles.headerSpacer} /></View>{previewError ? <View style={styles.error}><AppErrorContainer title="Preview unavailable" message={getPublicErrorMessage(previewError)} onRetry={() => { setPreviewError(null); setPreviewAttempt((attempt) => attempt + 1); }} /></View> : params.url ? <Image key={previewAttempt} source={{ uri: params.url }} onError={(event) => handlePreviewError(event.nativeEvent.error)} resizeMode="contain" style={styles.preview} /> : <View style={styles.empty}><View style={styles.emptyIcon}><Feather name="file" size={22} color={theme.colors.sage} /></View><Text style={styles.emptyText}>Preview is unavailable for this file.</Text></View>}</SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { height: 58, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface }, back: { width: 36, height: 36, borderRadius: 11, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 36 }, title: { flex: 1, textAlign: 'center', color: theme.colors.forest, fontWeight: '700', paddingHorizontal: 12 }, preview: { flex: 1, width: '100%' }, empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }, emptyIcon: { width: 60, height: 60, borderRadius: 16, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }, error: { flex: 1, justifyContent: 'center', padding: 20 }, emptyText: { color: theme.colors.muted, fontSize: 13 } });
