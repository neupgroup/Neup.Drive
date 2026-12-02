import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { getProjects, getPublicErrorMessage, logClientError, type ProjectRecord } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Lists owned projects and routes each project to its bucket list.
export default function AllProjectsScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Loads the signed-in account's projects.
  const loadProjects = useCallback(async () => {
    setError(null);
    try {
      setProjects(await getProjects());
    } catch (loadError) {
      void logClientError(loadError, { component: 'AllProjectsScreen', action: 'load-projects' });
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  return <SafeAreaView style={styles.safe}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadProjects(); }} tintColor={theme.colors.blue} />}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}><View style={styles.headerCopy}><Text style={styles.title}>Projects</Text><Text style={styles.description}>Manage your storage projects and buckets.</Text></View></HeaderStatic>
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading projects…</Text></View> : error ? <Pressable style={styles.state} onPress={() => { setLoading(true); void loadProjects(); }}><Text style={styles.errorTitle}>Could not load projects</Text><Text style={styles.stateText}>{getPublicErrorMessage(error)} Pull down to retry.</Text></Pressable> : projects.length ? <View style={styles.list}>{projects.map((project) => <Pressable key={project.slug} accessibilityRole="button" onPress={() => router.push({ pathname: '/projects/[slug]', params: { slug: project.slug } })} style={styles.projectRow}><View style={styles.projectIcon}><Feather name="folder" size={18} color={theme.colors.forest} /></View><View style={styles.projectCopy}><Text style={styles.projectName}>{project.name}</Text><Text style={styles.projectDate}>Created {formatDate(project.created_on)}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="folder" size={21} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>No projects yet</Text><Text style={styles.stateText}>Create a project to get started.</Text></View>}
    </Animated.ScrollView>
    <HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}><Text style={styles.floatingTitle}>Projects</Text></View></HeaderFloating>
  </SafeAreaView>;
}

// Formats a project creation date using the device locale.
function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.lg }, staticHeader: { paddingTop: theme.spacing.sm, paddingHorizontal: 0, paddingBottom: theme.spacing.lg }, headerCopy: { gap: 3 }, description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, floatingHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: theme.spacing.lg }, title: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' }, floatingTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, list: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, projectRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.line }, projectIcon: { width: 40, height: 40, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, projectCopy: { flex: 1, gap: 4 }, projectName: { color: theme.colors.ink, fontWeight: '700', fontSize: 14 }, projectDate: { color: theme.colors.muted, fontSize: 11 }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xxl, gap: theme.spacing.sm }, emptyIcon: { width: 54, height: 54, borderRadius: theme.radius.md, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800' }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, errorTitle: { color: theme.colors.red, fontSize: 14, fontWeight: '800' } }); };
