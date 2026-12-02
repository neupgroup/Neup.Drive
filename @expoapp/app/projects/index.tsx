import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createProject, getProjects, getPublicErrorMessage, logClientError, type ProjectRecord } from '@/lib/api';
import { theme } from '@/constants/theme';

// Lists the signed-in user's projects and lets them create a project.
export default function ProjectsScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Loads the signed-in account's projects.
  const loadProjects = useCallback(async () => {
    setError(null);
    try {
      setProjects(await getProjects());
    } catch (loadError) {
      void logClientError(loadError, { component: 'ProjectsScreen', action: 'load-projects' });
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  // Creates a project and refreshes the visible list.
  async function submitProject() {
    const projectName = name.trim();
    if (!projectName || creating) return;
    setCreating(true);
    setError(null);
    try {
      await createProject(projectName);
      setName('');
      await loadProjects();
    } catch (createError) {
      void logClientError(createError, { component: 'ProjectsScreen', action: 'create-project' });
      setError(createError);
    } finally {
      setCreating(false);
    }
  }

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadProjects(); }} tintColor={theme.colors.blue} />}>
      <View style={styles.header}><View style={styles.headingIcon}><Feather name="folder" size={20} color={theme.colors.forest} /></View><View style={styles.headingCopy}><Text style={styles.title}>Projects</Text><Text style={styles.subtitle}>Organize your storage buckets by project.</Text></View></View>
      <View style={styles.createCard}><Text style={styles.cardTitle}>Create a project</Text><Text style={styles.cardHint}>Projects help keep related buckets together.</Text><View style={styles.createRow}><TextInput value={name} onChangeText={setName} placeholder="Project name" placeholderTextColor={theme.colors.muted} maxLength={120} accessibilityLabel="Project name" returnKeyType="done" onSubmitEditing={() => void submitProject()} style={styles.input} /><Pressable accessibilityRole="button" accessibilityLabel="Create project" disabled={!name.trim() || creating} onPress={() => void submitProject()} style={[styles.createButton, (!name.trim() || creating) && styles.disabledButton]}>{creating ? <ActivityIndicator color={theme.colors.forest} /> : <Feather name="plus" size={18} color={theme.colors.forest} />}</Pressable></View></View>
      <View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>Your projects</Text><Text style={styles.count}>{projects.length} {projects.length === 1 ? 'project' : 'projects'}</Text></View><Pressable accessibilityRole="button" onPress={() => { setLoading(true); void loadProjects(); }}><Feather name="refresh-cw" size={17} color={theme.colors.blue} /></Pressable></View>
      {error ? <Pressable style={styles.errorCard} onPress={() => { setLoading(true); void loadProjects(); }}><Text style={styles.errorTitle}>Could not load projects</Text><Text style={styles.errorText}>{getPublicErrorMessage(error)} Tap to retry.</Text></Pressable> : loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading projects…</Text></View> : projects.length ? <View style={styles.list}>{projects.map((project) => <Pressable key={project.slug} accessibilityRole="button" onPress={() => router.push({ pathname: '/projects/[slug]', params: { slug: project.slug } })} style={styles.projectRow}><View style={styles.projectIcon}><Feather name="folder" size={18} color={theme.colors.forest} /></View><View style={styles.projectCopy}><Text style={styles.projectName}>{project.name}</Text><Text style={styles.projectDate}>Created {formatDate(project.created_on)}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="folder" size={21} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>No projects yet</Text><Text style={styles.stateText}>Create a project above to get started.</Text></View>}
    </ScrollView>
  </SafeAreaView>;
}

// Formats a project date using the device locale.
function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, header: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.sm }, headingIcon: { width: 48, height: 48, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, headingCopy: { flex: 1, gap: theme.spacing.xs }, title: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' }, subtitle: { color: theme.colors.muted, fontSize: 12 }, createCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }, cardTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' }, cardHint: { color: theme.colors.muted, fontSize: 12 }, createRow: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xs }, input: { flex: 1, minHeight: 46, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.md, color: theme.colors.ink, backgroundColor: theme.colors.background, fontSize: 14 }, createButton: { width: 48, borderRadius: theme.radius.md, backgroundColor: theme.colors.lime, alignItems: 'center', justifyContent: 'center' }, disabledButton: { opacity: 0.5 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, count: { color: theme.colors.muted, fontSize: 11, marginTop: 3 }, list: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, projectRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.line }, projectIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, projectCopy: { flex: 1, gap: 4 }, projectName: { color: theme.colors.ink, fontWeight: '700', fontSize: 14 }, projectDate: { color: theme.colors.muted, fontSize: 11 }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorCard: { padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.red, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, gap: theme.spacing.xs }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' }, errorText: { color: theme.colors.muted, fontSize: 12 } });
