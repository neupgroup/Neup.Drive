import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createBucket, getBuckets, getProjects, getPublicErrorMessage, logClientError, type BucketRecord, type ProjectRecord } from '@/lib/api';
import { theme } from '@/constants/theme';

// Shows a project and manages its buckets.
export default function ProjectDetailScreen() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const projectSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [bucketName, setBucketName] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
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

  // Creates a bucket in this project and reloads its bucket list.
  async function submitBucket() {
    const name = bucketName.trim();
    if (!name || !projectSlug || creating) return;
    setCreating(true);
    setError(null);
    try {
      await createBucket(name, projectSlug);
      setBucketName('');
      await loadProject();
    } catch (createError) {
      void logClientError(createError, { component: 'ProjectDetailScreen', action: 'create-bucket', projectSlug });
      setError(createError);
    } finally {
      setCreating(false);
    }
  }

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadProject(); }} tintColor={theme.colors.blue} />}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /><Text style={styles.backText}>Projects</Text></Pressable>
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading project…</Text></View> : error && !project ? <Pressable style={styles.errorCard} onPress={() => { setLoading(true); void loadProject(); }}><Text style={styles.errorTitle}>Could not load project</Text><Text style={styles.errorText}>{getPublicErrorMessage(error)} Tap to retry.</Text></Pressable> : project ? <>
        <View style={styles.projectHeader}><View style={styles.headingIcon}><Feather name="folder" size={21} color={theme.colors.forest} /></View><View style={styles.headingCopy}><Text style={styles.eyebrow}>PROJECT</Text><Text style={styles.title}>{project.name}</Text><Text style={styles.subtitle}>Created {formatDate(project.created_on)}</Text></View></View>
        <View style={styles.createCard}><Text style={styles.cardTitle}>Create a bucket</Text><Text style={styles.cardHint}>New buckets start with 5 GB of storage.</Text><View style={styles.createRow}><TextInput value={bucketName} onChangeText={setBucketName} placeholder="Bucket name" placeholderTextColor={theme.colors.muted} maxLength={120} accessibilityLabel="Bucket name" returnKeyType="done" onSubmitEditing={() => void submitBucket()} style={styles.input} /><Pressable accessibilityRole="button" accessibilityLabel="Create bucket" disabled={!bucketName.trim() || creating} onPress={() => void submitBucket()} style={[styles.createButton, (!bucketName.trim() || creating) && styles.disabledButton]}>{creating ? <ActivityIndicator color={theme.colors.forest} /> : <Feather name="plus" size={18} color={theme.colors.forest} />}</Pressable></View></View>
        <View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>Buckets</Text><Text style={styles.count}>{buckets.length} {buckets.length === 1 ? 'bucket' : 'buckets'}</Text></View><Pressable accessibilityRole="button" onPress={() => { setLoading(true); void loadProject(); }}><Feather name="refresh-cw" size={17} color={theme.colors.blue} /></Pressable></View>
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

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }, backText: { color: theme.colors.forest, fontWeight: '700', fontSize: 13 }, projectHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }, headingIcon: { width: 50, height: 50, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, headingCopy: { flex: 1, gap: theme.spacing.xs }, eyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1 }, title: { color: theme.colors.forest, fontSize: 22, fontWeight: '800' }, subtitle: { color: theme.colors.muted, fontSize: 11 }, createCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }, cardTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' }, cardHint: { color: theme.colors.muted, fontSize: 12 }, createRow: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xs }, input: { flex: 1, minHeight: 46, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.md, color: theme.colors.ink, backgroundColor: theme.colors.background, fontSize: 14 }, createButton: { width: 48, borderRadius: theme.radius.md, backgroundColor: theme.colors.lime, alignItems: 'center', justifyContent: 'center' }, disabledButton: { opacity: 0.5 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, count: { color: theme.colors.muted, fontSize: 11, marginTop: 3 }, list: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, bucketRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.line }, bucketIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, bucketCopy: { flex: 1, gap: 4 }, bucketName: { color: theme.colors.ink, fontWeight: '700', fontSize: 14 }, bucketDate: { color: theme.colors.muted, fontSize: 10 }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorCard: { padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.red, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, gap: theme.spacing.xs }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' }, errorText: { color: theme.colors.muted, fontSize: 12 }, inlineError: { color: theme.colors.red, fontSize: 12 } });
