import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BrandMark } from '@/components/BrandMark';
import { DriveFileRow } from '@/components/DriveFileRow';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { SearchField } from '@/components/SearchField';
import { apiUrl, createApiResponseError, getDriveFiles, getDriveStatus, getPublicErrorMessage, logClientError, normalizeDriveFiles, operateOnFile, parseApiResponse, restoreTrashItem } from '@/lib/api';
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
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [search, setSearch] = useState('');
  const [folderPath, setFolderPath] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);
  const [storageError, setStorageError] = useState<unknown | null>(null);
  const [actionFailure, setActionFailure] = useState<{ error: unknown; file: DriveFile; action: 'delete' | 'restore' } | null>(null);
  const [storage, setStorage] = useState<{ bytes_used: number; file_count: number; folder_count: number; item_count: number } | null>(null);
  const title = customTitle || (area === 'home' ? 'Home' : area === 'storage' ? 'My Drive' : area === 'search' ? 'Search' : area === 'shared' ? 'Shared with me' : area === 'webdisk' ? 'WebDisk' : area === 'trash' ? 'Trash' : area === 'quota' ? 'Storage' : area === 'analytics' ? 'Analytics' : 'Upload');

  // Loads and exposes storage summary failures inside the Drive screen.
  const loadStorageStatus = useCallback(async () => {
    setStorageError(null);
    try {
      setStorage(await getDriveStatus());
    } catch (statusError) {
      void logClientError(statusError, { component: 'DriveShell', action: 'load-storage-status', area });
      setStorageError(statusError);
    }
  }, [area]);

  // Loads the correct Next.js bridge endpoint for this Drive section.
  const loadFiles = useCallback(async () => {
    setError(null);
    try {
      if (area === 'home' || area === 'storage' || area === 'search') {
        setFiles(await getDriveFiles(folderPath));
        if (area === 'home') void loadStorageStatus();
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
  }, [area, folderPath, loadStorageStatus, title]);

  useEffect(() => { void loadFiles(); }, [loadFiles]);

  const visibleFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return files.filter((file) => (typeof file.name === 'string' ? file.name : '').toLowerCase().includes(query));
  }, [files, search]);

  // Routes section changes through Expo Router.
  // Opens a folder or its preview using existing Drive URLs.
  function openFile(file: DriveFile) {
    if (file.type === 'folder') { setFolderPath(file.path.replace(/^drive\//, '')); return; }
    if (file.url) router.push({ pathname: '/viewer', params: { name: file.name, url: file.url, id: file.id } });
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

  return <SafeAreaView style={styles.safe}><View style={styles.header}><BrandMark /><Pressable accessibilityRole="button" onPress={() => router.push('/quota')} style={styles.headerAction}><Feather name="user" size={18} color={theme.colors.forest} /></Pressable></View>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadFiles(); }} tintColor={theme.colors.blue} />}>
      <Text style={styles.eyebrow}>YOUR FILES, IN ONE PLACE</Text><Text style={styles.heading}>{title}</Text><Text style={styles.subtitle}>{subtitle || (area === 'home' ? 'Recent activity across Drive and WebDisk.' : area === 'storage' ? 'Browse your uploaded files and folders.' : area === 'trash' ? 'Restore deleted files before they expire.' : 'Your files, organized your way.')}</Text>
      <SearchField value={search} onChangeText={setSearch} onSubmit={() => router.push({ pathname: '/search', params: { q: search } })} />
      {(area === 'home' || area === 'storage') ? <View style={styles.quickActions}><Pressable onPress={() => router.push('/upload')} style={styles.uploadButton}><Feather name="upload" size={16} color={theme.colors.forest} /><Text style={styles.uploadLabel}>Upload</Text></Pressable><Pressable onPress={() => router.push('/storage')} style={styles.outlineButton}><Feather name="folder-plus" size={16} color={theme.colors.forest} /><Text style={styles.outlineLabel}>Browse Drive</Text></Pressable></View> : null}
      {storageError ? <AppErrorContainer title="Could not load storage usage" message={getPublicErrorMessage(storageError)} error={storageError} onRetry={() => { void loadStorageStatus(); }} /> : null}
      {area === 'home' && storage ? <Pressable onPress={() => router.push('/quota')} style={styles.storageCard}><View style={styles.storageTop}><View><Text style={styles.storageCaption}>STORAGE USED</Text><Text style={styles.storageValue}>{formatStorage(storage.bytes_used)} <Text style={styles.storageTotal}>of 15 GB</Text></Text></View><Feather name="arrow-up-right" size={18} color={theme.colors.forest} /></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, storage.bytes_used / (15 * 1024 ** 3) * 100)}%` }]} /></View><Text style={styles.storageHint}>{storage.item_count} items · {storage.folder_count} folders</Text></Pressable> : null}
      <View style={styles.sectionHead}><View><Text style={styles.sectionEyebrow}>{area === 'home' ? 'PICK UP WHERE YOU LEFT OFF' : 'YOUR LIBRARY'}</Text><Text style={styles.sectionTitle}>{area === 'home' ? 'Recent files' : area === 'trash' ? 'Deleted items' : area === 'webdisk' ? 'WebDisk files' : 'Files and folders'}</Text></View><Pressable onPress={() => router.push('/storage')}><Text style={styles.link}>See all</Text></Pressable></View>
      {actionFailure ? <AppErrorContainer title="Could not update this item" message={getPublicErrorMessage(actionFailure.error)} error={actionFailure.error} onRetry={() => { void runFileAction(actionFailure.file, actionFailure.action); }} /> : null}
      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your files…</Text></View> : error ? <AppErrorContainer title="Unable to load files" message={getPublicErrorMessage(error)} error={error} onRetry={() => { setLoading(true); void loadFiles(); }} /> : visibleFiles.length ? <View style={styles.list}>{visibleFiles.map((file) => <DriveFileRow key={file.id} file={file} onPress={() => openFile(file)} onMore={() => showFileActions(file)} />)}</View> : <View style={styles.state}><Feather name="folder" size={27} color={theme.colors.sage} /><Text style={styles.stateTitle}>{search ? 'No matching files' : 'Nothing here yet'}</Text><Text style={styles.stateText}>{search ? 'Try a different filename.' : 'Upload a file to see it here.'}</Text></View>}
  </ScrollView>
  </SafeAreaView>;
}

// Formats Drive storage totals for the home usage summary.
function formatStorage(bytes: number) {
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, header: { height: 62, paddingHorizontal: 20, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headerAction: { height: 38, width: 38, borderRadius: 19, backgroundColor: theme.colors.bluePale, alignItems: 'center', justifyContent: 'center' }, content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 28 }, eyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.4 }, heading: { color: theme.colors.forest, fontSize: 31, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 }, subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 18 }, quickActions: { flexDirection: 'row', gap: 10, marginTop: 14 }, uploadButton: { flex: 1, height: 48, borderRadius: theme.radius.pill, backgroundColor: theme.colors.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, uploadLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '800' }, outlineButton: { flex: 1, height: 48, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, outlineLabel: { color: theme.colors.forest, fontSize: 12, fontWeight: '700' }, storageCard: { backgroundColor: theme.colors.sagePale, borderRadius: theme.radius.md, padding: 16, marginTop: 14 }, storageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, storageCaption: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1 }, storageValue: { color: theme.colors.forest, fontSize: 20, fontWeight: '800', marginTop: 5 }, storageTotal: { color: theme.colors.muted, fontSize: 11, fontWeight: '500' }, progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#FFFFFF', marginTop: 13, overflow: 'hidden' }, progressFill: { height: 7, borderRadius: 4, backgroundColor: theme.colors.blue }, storageHint: { color: theme.colors.muted, fontSize: 10, marginTop: 8 }, sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 27, marginBottom: 13 }, sectionEyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 }, sectionTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800', marginTop: 4 }, link: { color: theme.colors.blue, fontSize: 12, fontWeight: '700', paddingBottom: 2 }, list: { borderRadius: theme.radius.md, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.line }, state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, paddingHorizontal: 24, paddingVertical: 38, gap: 10 }, stateTitle: { color: theme.colors.forest, fontSize: 15, fontWeight: '800', marginTop: 3 }, stateText: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, retry: { color: theme.colors.blue, fontSize: 13, fontWeight: '800', marginTop: 4 } });
