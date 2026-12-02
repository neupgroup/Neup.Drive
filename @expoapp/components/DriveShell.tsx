import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { DriveFileRow } from '@/components/DriveFileRow';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { SearchField } from '@/components/SearchField';
import { apiUrl, createApiResponseError, getBuckets, getDriveFiles, getProjects, getPublicErrorMessage, getSignedInProfile, logClientError, normalizeDriveFiles, parseApiResponse, type BucketRecord, type ProjectRecord, type SignedInProfile } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';
import type { DriveArea, DriveFile } from '@/types/file';

type DriveShellProps = { area: DriveArea; title?: string; subtitle?: string };
type HomeResource = { kind: 'project'; slug: string; name: string; createdOn: string } | { kind: 'bucket'; slug: string; name: string; projectName: string; createdOn: string };

// Returns the API query for a selected app section.
function getAreaEndpoint(area: DriveArea) {
  if (area === 'webdisk') return '/bridge/api.v1/webdisk/files';
  if (area === 'trash') return '/bridge/api.v1/list?type=trash';
  if (area === 'shared') return '/bridge/api.v1/list?type=shared';
  return '/bridge/api.v1/drive/files';
}

// Renders the reusable Drive header, file list, and section navigation.
export function DriveShell({ area, title: customTitle, subtitle }: DriveShellProps) {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [search, setSearch] = useState('');
  const [folderPath, setFolderPath] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);
  const [profile, setProfile] = useState<SignedInProfile | null>(null);
  const [homeResources, setHomeResources] = useState<HomeResource[]>([]);
  const [homeResourcesLoading, setHomeResourcesLoading] = useState(true);
  const title = customTitle || (area === 'home' ? 'Home' : area === 'storage' ? 'Files and folders' : area === 'search' ? 'Search' : area === 'shared' ? 'Shared with me' : area === 'webdisk' ? 'WebDisk' : area === 'trash' ? 'Trash' : area === 'quota' ? 'Storage' : area === 'analytics' ? 'Analytics' : 'Upload');
  const pageDescription = subtitle || (area === 'storage' ? 'Browse your uploaded files and folders.' : area === 'shared' ? 'Files and folders other people have shared with your account.' : area === 'trash' ? 'Restore deleted files before they expire.' : area === 'webdisk' ? 'Browse files available on your WebDisk.' : 'Your files, organized your way.');

  // Loads the correct Next.js bridge endpoint for this Drive section.
  const loadFiles = useCallback(async () => {
    setError(null);
    try {
      if (area === 'home' || area === 'storage' || area === 'search') {
        setFiles(await getDriveFiles(folderPath));
      } else {
        const endpoint = getAreaEndpoint(area);
        const response = await fetch(apiUrl(endpoint), { credentials: 'include' });
        const result: unknown = await parseApiResponse(response, endpoint);
        if (!response.ok) {
          throw createApiResponseError(response, endpoint, result, response.status === 401 ? 'Sign in to view your files.' : `Could not load ${title.toLowerCase()}.`);
        }
        setFiles(normalizeDriveFiles(result));
      }
    } catch (loadError) {
      void logClientError(loadError, { component: 'DriveShell', action: 'load-files', area });
      setError(loadError);
    }
    finally { setLoading(false); setRefreshing(false); }
  }, [area, folderPath, title]);

  useEffect(() => { void loadFiles(); }, [loadFiles]);

  // Loads the account name used in the home greeting.
  const loadProfile = useCallback(async () => {
    if (area !== 'home') return;
    try {
      setProfile(await getSignedInProfile());
    } catch (profileError) {
      void logClientError(profileError, { component: 'DriveShell', action: 'load-home-profile' });
    }
  }, [area]);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  // Loads the most recently created projects and buckets for the Home section.
  const loadHomeResources = useCallback(async () => {
    if (area !== 'home') return;
    try {
      const [projects, buckets] = await Promise.all([getProjects(), getBuckets()]);
      setHomeResources(getRecentResources(projects, buckets));
    } catch (resourceError) {
      void logClientError(resourceError, { component: 'DriveShell', action: 'load-home-resources' });
    } finally {
      setHomeResourcesLoading(false);
    }
  }, [area]);

  useEffect(() => { void loadHomeResources(); }, [loadHomeResources]);

  const visibleFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return files.filter((file) => (typeof file.name === 'string' ? file.name : '').toLowerCase().includes(query));
  }, [files, search]);

  // Routes section changes through Expo Router.
  // Opens a folder or its preview using existing Drive URLs.
  function openFile(file: DriveFile) {
    if (file.type === 'folder') { setFolderPath(file.path.replace(/^drive\//, '')); return; }
    if (file.url) router.push({ pathname: '/viewer', params: { name: file.name, url: file.url, type: file.type, id: file.id } });
    else Alert.alert(file.name, file.type || 'File preview is not available.');
  }

  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}><Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadFiles(); }} tintColor={theme.colors.blue} />}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}>{area === 'home' ? <View style={styles.homeGreeting}><Text style={styles.greetingTitle}>Hello {getFirstName(profile)},</Text><Text style={styles.greetingSubtitle}>Welcome back. View all recent across your Storage, Webdisk, and Signed Files.</Text></View> : <View style={styles.pageHeading}><Text numberOfLines={1} style={styles.headerTitle}>{title}</Text><Text style={styles.pageDescription}>{pageDescription}</Text></View>}</HeaderStatic>
      <SearchField value={search} onChangeText={setSearch} onSubmit={() => router.push({ pathname: '/search', params: { q: search } })} />
      {area === 'storage' ? <View style={[styles.list, styles.storageList]}><Pressable accessibilityRole="button" onPress={() => router.push('/upload')} style={[styles.driveActionRow, styles.uploadStackRow]}><View style={styles.actionIcon}><Feather name="upload" size={17} color={theme.colors.forest} /></View><View style={styles.driveActionCopy}><Text style={styles.driveActionTitle}>Upload files</Text><Text style={styles.driveActionSubtitle}>Add files to your Drive</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>{loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your files…</Text></View> : error ? <AppErrorContainer title="Unable to load files" message={getPublicErrorMessage(error)} onRetry={() => { setLoading(true); void loadFiles(); }} /> : visibleFiles.length ? visibleFiles.map((file) => <DriveFileRow key={file.id} file={file} onPress={() => openFile(file)} />) : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="folder" size={20} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>{search ? 'No matching files' : 'Nothing here yet'}</Text><Text style={styles.stateText}>{search ? 'Try a different filename.' : 'Upload a file to see it here.'}</Text></View>}</View> : null}
      {area === 'home' ? <View style={styles.driveActionsCard}><Pressable accessibilityRole="button" onPress={() => router.push('/upload')} style={styles.driveActionRow}><View style={styles.actionIcon}><Feather name="upload" size={16} color={theme.colors.forest} /></View><View style={styles.driveActionCopy}><Text style={styles.driveActionTitle}>Upload files</Text><Text style={styles.driveActionSubtitle}>Add files to your Drive</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable><Pressable accessibilityRole="button" onPress={() => router.push('/storage')} style={[styles.driveActionRow, styles.driveActionLast]}><View style={styles.actionIcon}><Feather name="folder-plus" size={16} color={theme.colors.forest} /></View><View style={styles.driveActionCopy}><Text style={styles.driveActionTitle}>Browse Drive</Text><Text style={styles.driveActionSubtitle}>View your files and folders</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable></View> : null}
      {area !== 'storage' ? <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>{area === 'home' ? 'Recent files' : area === 'trash' ? 'Deleted items' : area === 'webdisk' ? 'WebDisk files' : 'Files and folders'}</Text>{area === 'home' ? <Text style={styles.sectionDescription}>Pick up where you left off in your files.</Text> : null}</View></View> : null}
      {area !== 'storage' ? loading && area === 'home' ? <View style={styles.list}>{Array.from({ length: 10 }, (_, index) => <View key={`recent-skeleton-${index}`} style={styles.skeletonFileRow}><View style={styles.skeletonFileIcon} /><View style={styles.skeletonFileCopy}><View style={styles.skeletonName} /><View style={styles.skeletonMeta} /></View></View>)}</View> : loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your files…</Text></View> : error ? <AppErrorContainer title="Unable to load files" message={getPublicErrorMessage(error)} onRetry={() => { setLoading(true); void loadFiles(); }} /> : visibleFiles.length ? <View style={styles.list}>{visibleFiles.map((file) => <DriveFileRow key={file.id} file={file} onPress={() => openFile(file)} />)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="folder" size={20} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>{search ? 'No matching files' : 'Nothing here yet'}</Text><Text style={styles.stateText}>{search ? 'Try a different filename.' : 'Upload a file to see it here.'}</Text></View> : null}
      {area === 'home' ? <View style={styles.homeResourceSection}><View style={styles.homeResourceHeading}><View><Text style={styles.homeResourceTitle}>Projects and Buckets</Text><Text style={styles.homeResourceSubtitle}>Files management for public access.</Text></View></View>{homeResourcesLoading ? <View style={styles.homeResourceList}>{Array.from({ length: 5 }, (_, index) => <View key={`resource-skeleton-${index}`} style={styles.homeResourceRow}><View style={styles.skeletonFileIcon} /><View style={styles.skeletonFileCopy}><View style={styles.skeletonName} /><View style={styles.skeletonMeta} /></View></View>)}</View> : homeResources.length ? <View style={styles.homeResourceList}>{homeResources.map((resource) => <Pressable key={`${resource.kind}-${resource.slug}`} accessibilityRole="button" onPress={() => resource.kind === 'project' ? router.push({ pathname: '/projects/[slug]', params: { slug: resource.slug } }) : router.push({ pathname: '/buckets/[slug]', params: { slug: resource.slug } })} style={styles.homeResourceRow}><View style={styles.projectsIcon}><Feather name={resource.kind === 'project' ? 'folder' : 'archive'} size={18} color={theme.colors.forest} /></View><View style={styles.projectsCopy}><Text numberOfLines={1} style={styles.projectsTitle}>{resource.name}</Text><Text numberOfLines={1} style={styles.projectsSubtitle}>{resource.kind === 'project' ? 'Project' : `${resource.projectName} · Bucket`} · {formatResourceDate(resource.createdOn)}</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable>)}</View> : <View style={styles.homeResourceEmpty}><Text style={styles.projectsSubtitle}>Your projects and buckets will appear here.</Text></View>}</View> : null}
    </Animated.ScrollView><HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}><Text numberOfLines={1} style={styles.headerTitle}>{area === 'home' ? 'Neup.Drive' : title}</Text></View></HeaderFloating>
  </SafeAreaView>;
}

// Selects the greeting name from the signed-in profile details.
function getFirstName(profile: SignedInProfile | null): string {
  const name = profile?.displayName?.trim() || profile?.neupid?.trim() || 'there';
  return name.split(/\s+/)[0] || 'there';
}

// Combines projects and buckets by their most recent available timestamp.
function getRecentResources(projects: ProjectRecord[], buckets: BucketRecord[]): HomeResource[] {
  return [
    ...projects.map((project): HomeResource => ({ kind: 'project', slug: project.slug, name: project.name, createdOn: project.created_on })),
    ...buckets.map((bucket): HomeResource => ({ kind: 'bucket', slug: bucket.slug, name: bucket.name, projectName: bucket.project_name || bucket.project.split('--')[0]?.replace(/-/g, ' ') || 'Project', createdOn: bucket.created_on })),
  ].sort((first, second) => new Date(second.createdOn).getTime() - new Date(first.createdOn).getTime()).slice(0, 5);
}

// Formats a recent project or bucket date for the home card.
function formatResourceDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, staticHeader: { paddingTop: 10, paddingHorizontal: 0, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pageHeading: { gap: 3 }, homeGreeting: { gap: 3 }, greetingTitle: { color: theme.colors.forest, fontSize: 26, fontWeight: '800' }, greetingSubtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19 }, floatingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }, headerTitle: { flex: 1, color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, pageDescription: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, content: { paddingHorizontal: 20, paddingBottom: 28 }, subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 18 }, driveActionsCard: { marginTop: 14, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }, driveActionRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderColor: theme.colors.line }, driveActionLast: { borderBottomWidth: 0 }, uploadStackRow: { backgroundColor: theme.colors.surface }, storageList: { marginTop: 18 }, actionIcon: { width: 38, height: 38, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, driveActionCopy: { flex: 1, gap: 4 }, driveActionTitle: { color: theme.colors.forest, fontSize: 13, fontWeight: '800' }, driveActionSubtitle: { color: theme.colors.muted, fontSize: 11 }, homeResourceSection: { marginTop: 24 }, homeResourceHeading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 }, homeResourceTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, homeResourceSubtitle: { color: theme.colors.muted, fontSize: 11, marginTop: 4 }, homeResourceList: { borderRadius: theme.radius.md, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.line }, homeResourceRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderColor: theme.colors.line }, homeResourceEmpty: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, padding: 24 }, skeletonFileRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderColor: theme.colors.line }, skeletonFileIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: theme.colors.line }, skeletonFileCopy: { flex: 1, gap: 8 }, skeletonName: { width: '58%', height: 12, borderRadius: theme.radius.pill, backgroundColor: theme.colors.line }, skeletonMeta: { width: '36%', height: 9, borderRadius: theme.radius.pill, backgroundColor: theme.colors.sagePale }, projectsIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, projectsCopy: { flex: 1, gap: 4 }, projectsTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' }, projectsSubtitle: { color: theme.colors.muted, fontSize: 10 }, sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 27, marginBottom: 13 }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, sectionDescription: { color: theme.colors.muted, fontSize: 11, marginTop: 3 }, link: { color: theme.colors.blue, fontSize: 12, fontWeight: '700', paddingBottom: 2 }, list: { borderRadius: theme.radius.md, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.line }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, paddingHorizontal: 24, paddingVertical: 38, gap: 10 }, emptyIcon: { width: 54, height: 54, borderRadius: 16, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800', marginTop: 3 }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, retry: { color: theme.colors.blue, fontSize: 13, fontWeight: '800', marginTop: 4 } }); };
