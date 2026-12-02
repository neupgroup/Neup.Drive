import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createBucket, getProjects, getPublicErrorMessage, logClientError, type ProjectRecord } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Creates a bucket within the project supplied in the route parameters.
export default function NewBucketScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const { project: routeProject } = useLocalSearchParams<{ project?: string }>();
  const projectSlug = Array.isArray(routeProject) ? routeProject[0] : routeProject;
  const router = useRouter();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [name, setName] = useState('');
  const [hasTyped, setHasTyped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  useEffect(() => {
    let active = true;
    // Resolves the project slug and verifies it belongs to the signed-in account.
    async function loadProject() {
      if (!projectSlug) {
        setError(new Error('Choose a project before creating a bucket.'));
        setLoading(false);
        return;
      }
      try {
        const projects = await getProjects();
        const currentProject = projects.find((item) => item.slug === projectSlug);
        if (!currentProject) throw new Error('Project not found.');
        if (active) setProject(currentProject);
      } catch (loadError) {
        void logClientError(loadError, { component: 'NewBucketScreen', action: 'load-project', projectSlug });
        if (active) setError(loadError);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProject();
    return () => { active = false; };
  }, [projectSlug]);

  // Creates the bucket and opens the created bucket route.
  async function submitBucket() {
    const bucketName = name.trim();
    if (!bucketName || !project || creating) return;
    setCreating(true);
    setError(null);
    try {
      const bucket = await createBucket(bucketName, project.slug);
      router.replace({ pathname: '/buckets/[slug]', params: { slug: bucket.slug } });
    } catch (createError) {
      void logClientError(createError, { component: 'NewBucketScreen', action: 'create-bucket', projectSlug: project.slug });
      setError(createError);
    } finally {
      setCreating(false);
    }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={() => project ? router.back() : router.push('/projects')} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /><Text style={styles.backText}>{project?.name || 'Projects'}</Text></Pressable>
    {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading project…</Text></View> : <>
      <View style={styles.heading}><View style={styles.icon}><Feather name="archive" size={21} color={theme.colors.forest} /></View><Text style={styles.title}>Create a bucket</Text><Text style={styles.subtitle}>{project ? `Add a storage bucket to ${project.name}.` : 'A project is required to create a bucket.'}</Text></View>
      <View style={styles.card}><Text style={styles.label}>Bucket name</Text><TextInput value={name} onChangeText={(value) => { setName(value); setHasTyped(true); }} placeholder="For example, public images" placeholderTextColor={theme.colors.muted} maxLength={120} accessibilityLabel="Bucket name" returnKeyType="done" onSubmitEditing={() => void submitBucket()} style={styles.input} />{error && (hasTyped || name.length > 0 || !projectSlug) ? <Text accessibilityRole="alert" style={styles.error}>{getPublicErrorMessage(error)}</Text> : null}<Text style={styles.hint}>New buckets start with 5 GB of storage.</Text><Pressable accessibilityRole="button" disabled={!name.trim() || !project || creating} onPress={() => void submitBucket()} style={[styles.submit, (!name.trim() || !project || creating) && styles.disabled]}>{creating ? <ActivityIndicator color={theme.colors.forest} /> : <><Feather name="plus" size={17} color={theme.colors.forest} /><Text style={styles.submitText}>Create bucket</Text></>}</Pressable></View>
    </>}
  </ScrollView></SafeAreaView>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.xl }, back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }, backText: { color: theme.colors.forest, fontSize: 13, fontWeight: '700' }, heading: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.md }, icon: { width: 56, height: 56, borderRadius: theme.radius.lg, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center', marginBottom: theme.spacing.xs }, title: { color: theme.colors.forest, fontSize: 24, fontWeight: '800' }, subtitle: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, card: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderColor: theme.colors.line, borderWidth: 1, borderRadius: theme.radius.lg, gap: theme.spacing.md }, label: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' }, input: { minHeight: 48, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.md, color: theme.colors.ink, backgroundColor: theme.colors.background, fontSize: 14 }, hint: { color: theme.colors.muted, fontSize: 11 }, error: { color: theme.colors.red, fontSize: 12 }, submit: { minHeight: 48, borderRadius: theme.radius.md, backgroundColor: theme.colors.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm }, disabled: { opacity: 0.5 }, submitText: { color: theme.colors.forest, fontSize: 13, fontWeight: '800' }, state: { alignItems: 'center', padding: theme.spacing.xxl, gap: theme.spacing.sm }, stateText: { color: theme.colors.muted, fontSize: 12 } }); };
