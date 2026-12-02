import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { getPublicErrorMessage, logClientError } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

type PreviewKind = 'image' | 'video' | 'audio' | 'text' | 'pdf' | 'web' | 'unsupported';

// Classifies common formats using MIME type first and filename extension as a fallback.
function getPreviewKind(name: string, mimeType: string): PreviewKind {
  const extension = name.split('.').pop()?.toLowerCase() || '';
  const mime = mimeType.toLowerCase().split(';')[0].trim();
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic'].includes(extension)) return 'image';
  if (mime.startsWith('video/') || ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', '3gp'].includes(extension)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus'].includes(extension)) return 'audio';
  if (mime.startsWith('text/') || ['txt', 'md', 'markdown', 'json', 'csv', 'xml', 'yaml', 'yml', 'log', 'html', 'css', 'js', 'ts'].includes(extension)) return 'text';
  if (mime === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp'].includes(extension)) return 'web';
  return 'unsupported';
}

// Renders Drive files with a native preview where React Native supports the format.
export default function ViewerScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; url?: string; type?: string }>();
  const name = typeof params.name === 'string' ? params.name : 'Preview';
  const url = typeof params.url === 'string' ? params.url : '';
  const mimeType = typeof params.type === 'string' ? params.type : '';
  const kind = useMemo(() => getPreviewKind(name, mimeType), [name, mimeType]);
  const [previewError, setPreviewError] = useState<Error | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [textError, setTextError] = useState<Error | null>(null);

  // Reports preview loading failures without exposing signed URLs in the log context.
  function handlePreviewError(message?: string) {
    const error = new Error(message || 'The file preview could not be loaded.');
    setPreviewError(error);
    void logClientError(error, { component: 'ViewerScreen', action: 'load-preview', fileName: name });
  }

  // Fetches readable text formats into a scrollable native text view.
  async function loadText() {
    if (!url || loadingText || textContent !== null) return;
    setLoadingText(true);
    setTextError(null);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Preview request failed with status ${response.status}.`);
      setTextContent(await response.text());
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error('The text preview could not be loaded.');
      setTextError(normalized);
      void logClientError(normalized, { component: 'ViewerScreen', action: 'load-text', fileName: name });
    } finally {
      setLoadingText(false);
    }
  }

  const preview = previewError
    ? <View style={styles.error}><AppErrorContainer title="Preview unavailable" message={getPublicErrorMessage(previewError)} onRetry={() => setPreviewError(null)} /></View>
    : !url
      ? <EmptyPreview message="Preview is unavailable for this file." />
      : kind === 'image'
        ? <Image source={{ uri: url }} onError={(event) => handlePreviewError(event.nativeEvent.error)} resizeMode="contain" style={styles.media} />
        : kind === 'video' || kind === 'audio'
          ? <MediaPreview url={url} kind={kind} onError={handlePreviewError} />
          : kind === 'text'
            ? <View style={styles.textContainer}>{textError ? <AppErrorContainer title="Text preview unavailable" message={getPublicErrorMessage(textError)} onRetry={() => { setTextContent(null); void loadText(); }} /> : loadingText ? <ActivityIndicator color={theme.colors.blue} /> : textContent !== null ? <ScrollView contentContainerStyle={styles.textContent}><Text selectable style={styles.codeText}>{textContent}</Text></ScrollView> : <Pressable onPress={() => void loadText()} style={styles.loadButton}><Text style={styles.loadLabel}>Load text preview</Text></Pressable>}</View>
            : kind === 'pdf'
              ? <PdfPreview url={url} onError={(error) => handlePreviewError(error.message)} />
            : kind === 'web'
              ? <WebPreview url={url} name={name} />
              : <EmptyPreview message="This file type can’t be previewed in the app. You can still download it from Drive." />;

  return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /></Pressable><View style={styles.headerCopy}><Text numberOfLines={1} style={styles.title}>{name}</Text><Text numberOfLines={1} style={styles.description}>{mimeType || `${kind} preview`}</Text></View><View style={styles.headerSpacer} /></View>{preview}</SafeAreaView>;
}

// Loads the native PDF module after the viewer mounts and shows an update prompt when unavailable.
function PdfPreview({ url, onError }: { url: string; onError: (error: Error) => void }) {
  const { colors } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const [PdfComponent, setPdfComponent] = useState<React.ComponentType<any> | null>(null);
  const [nativeModuleUnavailable, setNativeModuleUnavailable] = useState(false);

  useEffect(() => {
    try {
      const pdfModule = require('react-native-pdf');
      setPdfComponent(() => pdfModule.default || pdfModule);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/native module.*not available|rebuild the app|autolinking/i.test(message)) {
        setNativeModuleUnavailable(true);
      } else {
        onError(error instanceof Error ? error : new Error('PDF viewer could not be loaded.'));
      }
    }
  }, []);

  if (nativeModuleUnavailable) return <EmptyPreview message="Please install the updated version of the Application." />;
  if (!PdfComponent) return <View style={styles.pdfLoading}><ActivityIndicator color={theme.colors.blue} /></View>;
  return <PdfComponent source={{ uri: url, cache: true }} style={styles.pdf} onError={(error: unknown) => onError(error instanceof Error ? error : new Error('PDF could not be opened.'))} trustAllCerts={false} />;
}

// Loads the Expo video or audio view only in the corresponding preview branch.
function MediaPreview({ url, kind, onError }: { url: string; kind: 'video' | 'audio'; onError: (message?: string) => void }) {
  const { colors } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const [Component, setComponent] = useState<React.ComponentType<any> | null>(null);
  const [failed, setFailed] = useState(false);

  useMemo(() => {
    try {
      if (kind === 'video') setComponent(() => require('expo-video').VideoView);
      else setComponent(() => require('expo-audio').AudioPlayer);
    } catch {
      setFailed(true);
    }
  }, [kind]);

  if (failed || !Component) return <EmptyPreview message={`${kind === 'video' ? 'Video' : 'Audio'} preview requires the latest app build. Update the app to play this file.`} />;
  if (kind === 'video') return <Component style={styles.media} player={{ source: url }} nativeControls contentFit="contain" onError={() => onError('Video playback failed.')} />;
  return <View style={styles.audio}><Feather name="music" size={42} color={theme.colors.blue} /><Text style={styles.audioHint}>Audio file</Text><Component source={{ uri: url }} controls onError={() => onError('Audio playback failed.')} /></View>;
}

// Explains when Office document previews depend on a public URL the hosted viewer can access.
function WebPreview({ url, name }: { url: string; name: string }) {
  const { colors } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const hostedUrl = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(url)}`;
  return <View style={styles.empty}><View style={styles.emptyIcon}><Feather name="file-text" size={22} color={theme.colors.sage} /></View><Text style={styles.emptyText}>Office previews need a public file link. Private Drive links may not be accessible to the document viewer.</Text><Text selectable style={styles.linkText}>{hostedUrl}</Text></View>;
}

// Shows a consistent unavailable state for formats that need an external viewer.
function EmptyPreview({ message }: { message: string }) {
  const { colors } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  return <View style={styles.empty}><View style={styles.emptyIcon}><Feather name="file" size={22} color={theme.colors.sage} /></View><Text style={styles.emptyText}>{message}</Text></View>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { minHeight: 64, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: theme.colors.chrome }, headerCopy: { flex: 1, gap: 2 }, description: { color: theme.colors.muted, fontSize: 10 }, back: { width: 36, height: 36, borderRadius: 11, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 36 }, title: { flex: 1, textAlign: 'center', color: theme.colors.forest, fontWeight: '700', paddingHorizontal: 12 }, media: { flex: 1, width: '100%' }, pdf: { flex: 1, width: '100%' }, pdfLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' }, empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 }, emptyIcon: { width: 60, height: 60, borderRadius: 16, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }, emptyText: { color: theme.colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 }, error: { flex: 1, justifyContent: 'center', padding: 20 }, textContainer: { flex: 1, justifyContent: 'center', padding: 16 }, textContent: { padding: 16 }, codeText: { color: theme.colors.forest, fontSize: 13, lineHeight: 20, fontFamily: 'monospace' }, loadButton: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: theme.colors.surface, borderRadius: 12 }, loadLabel: { color: theme.colors.blue, fontWeight: '700' }, audio: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }, audioHint: { color: theme.colors.forest, fontWeight: '700' }, linkText: { color: theme.colors.blue, fontSize: 11, textAlign: 'center' } }); };
