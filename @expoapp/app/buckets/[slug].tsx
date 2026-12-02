import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { apiUrl, createApiResponseError, getBuckets, getPublicErrorMessage, logClientError, normalizeDriveFiles, parseApiResponse, type BucketRecord } from '@/lib/api';
import { DriveFileRow } from '@/components/DriveFileRow';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import type { DriveFile } from '@/types/file';

// Displays the files stored in a bucket addressed by its slug.
export default function BucketDetailScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const bucketSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [bucket, setBucket] = useState<BucketRecord | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Loads owned bucket metadata and the files assigned to its slug.
  const loadBucket = useCallback(async () => {
    if (!bucketSlug) return;
    setError(null);
    try {
      const buckets = await getBuckets();
      const currentBucket = buckets.find((item) => item.slug === bucketSlug);
      if (!currentBucket) throw new Error('Bucket not found.');
      const endpoint = `/bridge/api.v1/webdisk/files?bucket=${encodeURIComponent(currentBucket.slug)}`;
      const response = await fetch(apiUrl(endpoint), { credentials: 'include' });
      const payload: unknown = await parseApiResponse(response, endpoint);
      if (!response.ok) throw createApiResponseError(response, endpoint, payload, 'Could not load bucket files.');
      setBucket(currentBucket);
      setFiles(normalizeDriveFiles(payload));
    } catch (loadError) {
      void logClientError(loadError, { component: 'BucketDetailScreen', action: 'load-bucket', bucketSlug });
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bucketSlug]);

  useEffect(() => { void loadBucket(); }, [loadBucket]);

  // Opens a file preview or alerts when a file has no preview URL.
  function openFile(file: DriveFile) {
    if (file.type === 'folder') return;
    if (file.url) router.push({ pathname: '/viewer', params: { name: file.name, url: file.url, type: file.type, id: file.id } });
  }

  return <SafeAreaView style={styles.safe}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadBucket(); }} tintColor={theme.colors.blue} />}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}><View style={styles.headerCopy}><Text numberOfLines={1} style={styles.title}>{bucket?.name || 'Bucket'}</Text><Text style={styles.description}>Files stored in this public bucket.</Text></View></HeaderStatic>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /><Text style={styles.backText}>Back</Text></Pressable>
      {bucket ? <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/projects/[slug]', params: { slug: bucket.project } })} style={styles.projectCard}><View style={styles.headingIcon}><Feather name="folder" size={18} color={theme.colors.forest} /></View><View style={styles.headingCopy}><Text style={styles.eyebrow}>PROJECT</Text><Text style={styles.projectLink}>{bucket.project_name || bucket.project.split('--')[0]?.replace(/-/g, ' ')}</Text><Text style={styles.subtitle}>{formatStorage(bucket.storage)} · {files.length} {files.length === 1 ? 'item' : 'items'}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable> : null}
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Files</Text><Pressable accessibilityRole="button" onPress={() => { setLoading(true); void loadBucket(); }}><Feather name="refresh-cw" size={17} color={theme.colors.blue} /></Pressable></View>
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading bucket…</Text></View> : error ? <Pressable style={styles.errorCard} onPress={() => { setLoading(true); void loadBucket(); }}><Text style={styles.errorTitle}>Could not load bucket</Text><Text style={styles.stateText}>{getPublicErrorMessage(error)} Tap to retry.</Text></Pressable> : files.length ? <View style={styles.list}>{files.map((file) => <DriveFileRow key={file.id} file={file} onPress={() => openFile(file)} />)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="file-text" size={21} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>No files in this bucket</Text><Text style={styles.stateText}>Files uploaded to this bucket will appear here.</Text></View>}
    </Animated.ScrollView>
    <HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}><Text numberOfLines={1} style={styles.floatingTitle}>{bucket?.name || 'Bucket'}</Text></View></HeaderFloating>
  </SafeAreaView>;
}

// Formats bucket capacity saved in KB.
function formatStorage(storageKb: string) {
  const gigabytes = Number(storageKb) / (1024 * 1024);
  return Number.isFinite(gigabytes) ? `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB` : `${storageKb} KB`;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, staticHeader: { paddingTop: theme.spacing.sm, paddingHorizontal: 0, paddingBottom: theme.spacing.lg }, headerCopy: { gap: 3 }, description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, floatingHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: theme.spacing.lg }, floatingTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }, backText: { color: theme.colors.forest, fontWeight: '700', fontSize: 13 }, projectCard: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, padding: theme.spacing.md }, header: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }, headingIcon: { width: 50, height: 50, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, headingCopy: { flex: 1, gap: theme.spacing.xs }, eyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1 }, title: { color: theme.colors.forest, fontSize: 22, fontWeight: '800' }, subtitle: { color: theme.colors.muted, fontSize: 11 }, projectLink: { color: theme.colors.blue, fontSize: 12, fontWeight: '700', marginTop: theme.spacing.xs }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, list: { borderRadius: theme.radius.md, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.line }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorCard: { padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.red, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, gap: theme.spacing.sm }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' } }); };
