import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getBuckets, getProjects, getPublicErrorMessage, logClientError, type BucketRecord, type ProjectRecord } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Shows a project and manages its buckets.
export default function ProjectDetailScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const projectSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Loads the matching project and its buckets by slug.
  const loadProject = useCallback(async () => {
    if (!projectSlug) return;
    setError(null);
    try {
      const projects = await getProjects();
      const currentProject = projects.find((item) => item.slug === projectSlug);
      if (!currentProject) throw new Error('Project not found.');
      const projectBuckets = await getBuckets(currentProject.slug);
      setProject(currentProject);
      setBuckets(projectBuckets);
    } catch (loadError) {
      void logClientError(loadError, { component: 'ProjectDetailScreen', action: 'load-project', projectSlug });
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [projectSlug]);

  useEffect(() => { void loadProject(); }, [loadProject]);

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadProject(); }} tintColor={theme.colors.blue} />}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /><Text style={styles.backText}>Projects</Text></Pressable>
      <View style={styles.header}><Text style={styles.title}>{project ? `Buckets from ${project.name}` : 'Buckets'}</Text><Text style={styles.description}>Manage this project’s buckets and public files.</Text></View>
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading buckets…</Text></View> : error && !project ? <Pressable style={styles.errorCard} onPress={() => { setLoading(true); void loadProject(); }}><Text style={styles.errorTitle}>Could not load project</Text><Text style={styles.errorText}>{getPublicErrorMessage(error)} Pull down to retry.</Text></Pressable> : project ? <>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/buckets/new', params: { project: project.slug } })} style={styles.createCard}><View style={styles.createIcon}><Feather name="plus" size={18} color={theme.colors.forest} /></View><View style={styles.createCopy}><Text style={styles.createTitle}>Create new bucket</Text><Text style={styles.createSubtitle}>Add a storage bucket to {project.name}.</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>
        {error ? <Text style={styles.inlineError}>{getPublicErrorMessage(error)}</Text> : null}
        {buckets.length ? <View style={styles.list}>{buckets.map((bucket) => <Pressable key={bucket.slug} accessibilityRole="button" onPress={() => router.push({ pathname: '/buckets/[slug]', params: { slug: bucket.slug } })} style={styles.bucketRow}><View style={styles.bucketIcon}><Feather name="archive" size={18} color={theme.colors.forest} /></View><View style={styles.bucketCopy}><Text style={styles.bucketName}>{bucket.name}</Text><Text style={styles.bucketDate}>{formatStorage(bucket.storage)} · Created {formatDate(bucket.created_on)}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="archive" size={21} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>No buckets yet</Text><Text style={styles.stateText}>Create a bucket above to get started.</Text></View>}
      </> : null}
    </ScrollView>
  </SafeAreaView>;
}

// Formats a project or bucket date using the device locale.
function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

// Formats the bucket capacity stored in KB.
function formatStorage(storageKb: string) {
  const gigabytes = Number(storageKb) / (1024 * 1024);
  return Number.isFinite(gigabytes) ? `${gigabytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB` : `${storageKb} KB`;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }, backText: { color: theme.colors.forest, fontWeight: '700', fontSize: 13 }, header: { paddingVertical: theme.spacing.sm, gap: 3 }, title: { color: theme.colors.forest, fontSize: 23, fontWeight: '800' }, description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, createCard: { minHeight: 74, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md }, createIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.lime, alignItems: 'center', justifyContent: 'center' }, createCopy: { flex: 1, gap: 4 }, createTitle: { color: theme.colors.forest, fontSize: 14, fontWeight: '800' }, createSubtitle: { color: theme.colors.muted, fontSize: 11 }, list: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, bucketRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.line }, bucketIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, bucketCopy: { flex: 1, gap: 4 }, bucketName: { color: theme.colors.ink, fontWeight: '700', fontSize: 14 }, bucketDate: { color: theme.colors.muted, fontSize: 10 }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorCard: { padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.red, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, gap: theme.spacing.xs }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' }, errorText: { color: theme.colors.muted, fontSize: 12 }, inlineError: { color: theme.colors.red, fontSize: 12 } }); };
