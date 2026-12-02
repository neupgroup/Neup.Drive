import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';
import { getPublicErrorMessage } from '@/lib/api';
import { pickDriveFile, uploadDriveFile, type PickedDriveFile } from '@/lib/upload';

// Provides native file selection and signed chunked uploads to the user's Drive.
export default function UploadScreenRoute() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const [file, setFile] = useState<PickedDriveFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [complete, setComplete] = useState(false);

  // Opens the operating system file picker and resets the previous upload state.
  async function selectFile() {
    try {
      setError(null);
      setComplete(false);
      setProgress(null);
      setFile(await pickDriveFile());
    } catch (reason) {
      setError(getPublicErrorMessage(reason));
    }
  }

  // Uploads the selected file and reports chunk progress to the screen.
  async function startUpload() {
    if (!file) return;
    try {
      setError(null);
      setProgress(0);
      await uploadDriveFile(file, setProgress);
      setComplete(true);
    } catch (reason) {
      setError(getPublicErrorMessage(reason));
    }
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={19} color={theme.colors.forest} /></Pressable>
      <Text style={styles.headerTitle}>Upload to Drive</Text>
      <View style={styles.headerSpacer} />
    </View>
    <View style={styles.content}>
      <View style={styles.heroIcon}><Feather name="upload-cloud" size={29} color={theme.colors.forest} /></View>
      <Text style={styles.title}>Add files to your Drive</Text>
      <Text style={styles.description}>Choose a file from your device. Your upload is sent securely to your Neup Drive.</Text>
      {file ? <View style={styles.fileCard}><View style={styles.fileIcon}><Feather name="file" size={18} color={theme.colors.forest} /></View><View style={styles.fileCopy}><Text numberOfLines={1} style={styles.fileName}>{file.name}</Text><Text style={styles.fileSize}>{formatFileSize(file.size)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Choose another file" onPress={selectFile} style={styles.change}><Text style={styles.changeLabel}>Change</Text></Pressable></View> : null}
      {progress !== null && !complete ? <View style={styles.progressBlock}><View style={styles.progressLabels}><Text style={styles.progressTitle}>Uploading</Text><Text style={styles.progressPercent}>{progress}%</Text></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View></View> : null}
      {complete ? <View style={styles.success}><Feather name="check-circle" size={19} color={theme.colors.forest} /><Text style={styles.successText}>Upload complete. Your file will appear in Drive shortly.</Text></View> : null}
      {error ? <View accessibilityRole="alert" style={styles.errorBox}><Feather name="alert-circle" size={17} color={theme.colors.red} /><Text style={styles.errorText}>{error}</Text></View> : null}
      <Pressable accessibilityRole="button" disabled={progress !== null && !complete} onPress={file ? startUpload : selectFile} style={[styles.primaryButton, progress !== null && !complete ? styles.disabledButton : null]}>
        {progress !== null && !complete ? <ActivityIndicator color={theme.colors.lime} /> : <Feather name={file ? (complete ? 'check' : 'upload') : 'folder'} size={17} color={theme.colors.lime} />}
        <Text style={styles.primaryLabel}>{progress !== null && !complete ? 'Uploading…' : complete ? 'Uploaded' : file ? 'Start upload' : 'Choose a file'}</Text>
      </Pressable>
      <Text style={styles.footer}>Large files upload in secure chunks. Keep the app open until the upload finishes.</Text>
    </View>
  </SafeAreaView>;
}

// Formats a byte count for the selected-file summary.
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: { height: 62, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.chrome },
  back: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: theme.colors.forest, fontSize: 16, fontWeight: '800' },
  headerSpacer: { width: 38 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  heroIcon: { width: 76, height: 76, borderRadius: 23, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 22, color: theme.colors.ink, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  description: { maxWidth: 310, marginTop: 9, color: theme.colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  fileCard: { width: '100%', marginTop: 26, padding: 13, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', gap: 11 },
  fileIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' },
  fileCopy: { flex: 1 },
  fileName: { color: theme.colors.ink, fontSize: 12, fontWeight: '800' },
  fileSize: { marginTop: 4, color: theme.colors.muted, fontSize: 10 },
  change: { padding: 6 },
  changeLabel: { color: theme.colors.blue, fontSize: 11, fontWeight: '800' },
  progressBlock: { width: '100%', marginTop: 22 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 9 },
  progressTitle: { color: theme.colors.ink, fontSize: 11, fontWeight: '700' },
  progressPercent: { color: theme.colors.forest, fontSize: 11, fontWeight: '800' },
  progressTrack: { height: 7, overflow: 'hidden', borderRadius: 5, backgroundColor: theme.colors.sagePale },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: theme.colors.forest },
  success: { width: '100%', marginTop: 18, padding: 13, gap: 9, borderRadius: 12, backgroundColor: theme.colors.sagePale, flexDirection: 'row', alignItems: 'center' },
  successText: { flex: 1, color: theme.colors.forest, fontSize: 11, lineHeight: 16 },
  errorBox: { width: '100%', marginTop: 18, padding: 13, gap: 9, borderRadius: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.red, flexDirection: 'row', alignItems: 'center' },
  errorText: { flex: 1, color: theme.colors.red, fontSize: 11, lineHeight: 16 },
  primaryButton: { width: '100%', height: 52, marginTop: 26, borderRadius: theme.radius.pill, backgroundColor: theme.colors.forest, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  disabledButton: { opacity: 0.8 },
  primaryLabel: { color: theme.colors.lime, fontSize: 13, fontWeight: '800' },
  footer: { maxWidth: 290, marginTop: 15, color: theme.colors.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' },
}); };
