import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { BrandMark } from '@/components/BrandMark';
import { DriveFileRow } from '@/components/DriveFileRow';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { SearchField } from '@/components/SearchField';
import { apiUrl, createApiResponseError, getDriveFiles, getPublicErrorMessage, getSignedInProfile, logClientError, normalizeDriveFiles, operateOnFile, parseApiResponse, restoreTrashItem, type SignedInProfile } from '@/lib/api';
import { theme } from '@/constants/theme';
import type { DriveArea, DriveFile } from '@/types/file';

type DriveShellProps = { area: DriveArea; title?: string; subtitle?: string };

// Returns the API query for a selected app section.
function getAreaEndpoint(area: DriveArea) {
  if (area === 'webdisk') return '/bridge/api.v1/webdisk/files';
  if (area === 'trash') return '/bridge/api.v1/list?type=trash';
  if (area === 'shared') return '/bridge/api.v1/list?type=shared';
  return '/bridge/api.v1/drive/files';
}

// Renders the reusable Drive header, file list, and section navigation.
export function DriveShell({ area, title: customTitle, subtitle }: DriveShellProps) {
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
  const [actionFailure, setActionFailure] = useState<{ error: unknown; file: DriveFile; action: 'delete' | 'restore' } | null>(null);
  const title = customTitle || (area === 'home' ? 'Home' : area === 'storage' ? 'My Drive' : area === 'search' ? 'Search' : area === 'shared' ? 'Shared with me' : area === 'webdisk' ? 'WebDisk' : area === 'trash' ? 'Trash' : area === 'quota' ? 'Storage' : area === 'analytics' ? 'Analytics' : 'Upload');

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

  // Shows the actions supported by the current Next.js Drive endpoints.
  function showFileActions(file: DriveFile) {
    const actions = area === 'trash'
      ? [{ text: 'Restore', onPress: () => void runFileAction(file, 'restore') }, { text: 'Delete permanently', style: 'destructive' as const }]
      : [{ text: 'Rename', onPress: () => Alert.alert('Rename', 'Rename is available through the web Drive interface.') }, { text: 'Move to Trash', style: 'destructive' as const, onPress: () => void runFileAction(file, 'delete') }];
    Alert.alert(file.name, 'Choose an action', [...actions, { text: 'Cancel', style: 'cancel' }]);
  }

  // Sends a delete or restore action to the current Drive API.
  async function runFileAction(file: DriveFile, action: 'delete' | 'restore') {
    setActionFailure(null);
    try { if (action === 'restore') await restoreTrashItem(file.id); else await operateOnFile(file.id, action); await loadFiles(); }
    catch (actionError) {
      void logClientError(actionError, { component: 'DriveShell', action: 'file-operation', area, fileId: file.id, operation: action });
      setActionFailure({ error: actionError, file, action });
    }
  }

  return <SafeAreaView style={styles.safe}><Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadFiles(); }} tintColor={theme.colors.blue} />}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}>{area === 'home' ? <View style={styles.homeGreeting}><Text style={styles.greetingTitle}>Hello {getFirstName(profile)},</Text><Text style={styles.greetingSubtitle}>Welcome back. View all recent across your Storage, Webdisk, and Signed Files.</Text></View> : <Text numberOfLines={1} style={styles.headerTitle}>{title}</Text>}</HeaderStatic>
      {area !== 'home' ? <Text style={styles.subtitle}>{subtitle || (area === 'storage' ? 'Browse your uploaded files and folders.' : area === 'trash' ? 'Restore deleted files before they expire.' : 'Your files, organized your way.')}</Text> : null}
      <SearchField value={search} onChangeText={setSearch} onSubmit={() => router.push({ pathname: '/search', params: { q: search } })} />
      {(area === 'home' || area === 'storage') ? <View style={styles.quickActions}><Pressable onPress={() => router.push('/upload')} style={styles.uploadButton}><View style={styles.actionIcon}><Feather name="upload" size={13} color={theme.colors.forest} /></View><Text style={styles.uploadLabel}>Upload</Text></Pressable><Pressable onPress={() => router.push('/storage')} style={styles.outlineButton}><View style={styles.actionIcon}><Feather name="folder-plus" size={13} color={theme.colors.forest} /></View><Text style={styles.outlineLabel}>Browse Drive</Text></Pressable></View> : null}
      {area === 'home' ? <Pressable accessibilityRole="button" onPress={() => router.push('/projects')} style={styles.projectsCard}><View style={styles.projectsIcon}><Feather name="folder" size={17} color={theme.colors.forest} /></View><View style={styles.projectsCopy}><Text style={styles.projectsTitle}>Projects and buckets</Text><Text style={styles.projectsSubtitle}>Organize files in WebDisk</Text></View><Feather name="chevron-right" size={18} color={theme.colors.sage} /></Pressable> : null}
      <View style={styles.sectionHead}><View><Text style={styles.sectionEyebrow}>{area === 'home' ? 'PICK UP WHERE YOU LEFT OFF' : 'YOUR LIBRARY'}</Text><Text style={styles.sectionTitle}>{area === 'home' ? 'Recent files' : area === 'trash' ? 'Deleted items' : area === 'webdisk' ? 'WebDisk files' : 'Files and folders'}</Text></View><Pressable onPress={() => router.push('/storage')}><Text style={styles.link}>See all</Text></Pressable></View>
      {actionFailure ? <AppErrorContainer title="Could not update this item" message={getPublicErrorMessage(actionFailure.error)} onRetry={() => { void runFileAction(actionFailure.file, actionFailure.action); }} /> : null}
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your files…</Text></View> : error ? <AppErrorContainer title="Unable to load files" message={getPublicErrorMessage(error)} onRetry={() => { setLoading(true); void loadFiles(); }} /> : visibleFiles.length ? <View style={styles.list}>{visibleFiles.map((file) => <DriveFileRow key={file.id} file={file} onPress={() => openFile(file)} onMore={() => showFileActions(file)} />)}</View> : <View style={styles.state}><View style={styles.emptyIcon}><Feather name="folder" size={20} color={theme.colors.sage} /></View><Text style={styles.stateTitle}>{search ? 'No matching files' : 'Nothing here yet'}</Text><Text style={styles.stateText}>{search ? 'Try a different filename.' : 'Upload a file to see it here.'}</Text></View>}
    </Animated.ScrollView><HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}>{area === 'home' ? <BrandMark /> : <Text numberOfLines={1} style={styles.headerTitle}>{title}</Text>}</View></HeaderFloating>
  </SafeAreaView>;
}

// Selects the greeting name from the signed-in profile details.
function getFirstName(profile: SignedInProfile | null): string {
  const name = profile?.displayName?.trim() || profile?.neupid?.trim() || 'there';
  return name.split(/\s+/)[0] || 'there';
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, staticHeader: { paddingTop: 10, paddingHorizontal: 0, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, homeGreeting: { gap: 8 }, greetingTitle: { color: theme.colors.forest, fontSize: 26, fontWeight: '800' }, greetingSubtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19 }, floatingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }, headerTitle: { flex: 1, color: theme.colors.forest, fontSize: 18, fontWeight: '800' }, content: { paddingHorizontal: 20, paddingBottom: 28 }, subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 18 }, quickActions: { flexDirection: 'row', gap: 10, marginTop: 14 }, uploadButton: { flex: 1, height: 48, borderRadius: theme.radius.pill, backgroundColor: theme.colors.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, outlineButton: { flex: 1, height: 48, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, actionIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: `${theme.colors.forest}10`, alignItems: 'center', justifyContent: 'center' }, uploadLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '800' }, outlineLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '700' }, projectsCard: { marginTop: 16, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line }, projectsIcon: { width: 38, height: 38, borderRadius: theme.radius.sm, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, projectsCopy: { flex: 1, gap: 4 }, projectsTitle: { color: theme.colors.forest, fontSize: 13, fontWeight: '800' }, projectsSubtitle: { color: theme.colors.muted, fontSize: 11 }, sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 27, marginBottom: 13 }, sectionEyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800', marginTop: 4 }, link: { color: theme.colors.blue, fontSize: 12, fontWeight: '700', paddingBottom: 2 }, list: { borderRadius: theme.radius.md, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.line }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, paddingHorizontal: 24, paddingVertical: 38, gap: 10 }, emptyIcon: { width: 54, height: 54, borderRadius: 16, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center' }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800', marginTop: 3 }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, retry: { color: theme.colors.blue, fontSize: 13, fontWeight: '800', marginTop: 4 } });
