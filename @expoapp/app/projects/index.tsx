import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { getBuckets, getPublicErrorMessage, logClientError, type BucketRecord } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Lists every bucket owned by the signed-in account.
export default function ProjectsScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Loads buckets from all projects for this account.
  const loadBuckets = useCallback(async () => {
    setError(null);
    try {
      setBuckets(await getBuckets());
    } catch (loadError) {
      void logClientError(loadError, { component: 'ProjectsScreen', action: 'load-buckets' });
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadBuckets(); }, [loadBuckets]);

  return <SafeAreaView style={styles.safe}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadBuckets(); }} tintColor={theme.colors.blue} />}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}><View style={styles.headerCopy}><Text style={styles.title}>Buckets</Text><Text style={styles.description}>Browse buckets across your projects.</Text></View></HeaderStatic>
      {error ? <Pressable style={styles.state} onPress={() => { setLoading(true); void loadBuckets(); }}><Text style={styles.errorTitle}>Could not load buckets</Text><Text style={styles.stateText}>{getPublicErrorMessage(error)} Pull down to retry.</Text></Pressable> : loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading buckets…</Text></View> : buckets.length ? <View style={styles.list}>{buckets.map((bucket) => <Pressable key={bucket.slug} accessibilityRole="button" onPress={() => router.push({ pathname: '/buckets/[slug]', params: { slug: bucket.slug } })} style={styles.bucketRow}><View style={styles.bucketIcon}><Feather name="archive" size={18} color={theme.colors.forest} /></View><View style={styles.bucketCopy}><Text style={styles.bucketName}>{bucket.name}</Text><Text style={styles.projectName}>{bucket.project_name || projectNameFromSlug(bucket.project)}</Text><Text style={styles.bucketDate}>{formatStorage(bucket.storage)} · Created {formatDate(bucket.created_on)}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="archive" size={21} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>No buckets yet</Text><Text style={styles.stateText}>Create a bucket from a project to see it here.</Text></View>}
    </Animated.ScrollView>
    <HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}><Text style={styles.floatingTitle}>Buckets</Text></View></HeaderFloating>
  </SafeAreaView>;
}

// Gets a readable project name from a project slug when no label is available.
function projectNameFromSlug(slug: string) {
  return slug.split('--')[0]?.replace(/-/g, ' ') || 'Project';
}

// Formats bucket capacity saved in KB.
function formatStorage(storageKb: string) {
  const gigabytes = Number(storageKb) / (1024 * 1024);
  return Number.isFinite(gigabytes) ? `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB` : `${storageKb} KB`;
}

// Formats a creation date using the device locale.
function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, staticHeader: { paddingTop: theme.spacing.sm, paddingHorizontal: 0, paddingBottom: theme.spacing.lg }, headerCopy: { gap: 3 }, description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, floatingHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: theme.spacing.lg }, title: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' }, floatingTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, list: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, bucketRow: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.line }, bucketIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, bucketCopy: { flex: 1, gap: 3 }, bucketName: { color: theme.colors.ink, fontWeight: '700', fontSize: 14 }, projectName: { color: theme.colors.forestLight, fontWeight: '600', fontSize: 11, textTransform: 'capitalize' }, bucketDate: { color: theme.colors.muted, fontSize: 10 }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' } }); };
