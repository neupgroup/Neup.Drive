import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { formatBytes, getFileKind } from '@/lib/api';
import { theme } from '@/constants/theme';
import type { DriveFile } from '@/types/file';

type DriveFileRowProps = { file: DriveFile; onPress: () => void; onMore: () => void };
const icons = { folder: 'folder', pdf: 'file-text', image: 'image', video: 'video', audio: 'music', document: 'file-text', file: 'file' } as const;
const colors = { folder: theme.colors.amber, pdf: theme.colors.red, image: theme.colors.violet, video: theme.colors.red, audio: theme.colors.violet, document: theme.colors.blue, file: theme.colors.sage } as const;

// Displays a file or folder as a compact native mobile row.
export function DriveFileRow({ file, onPress, onMore }: DriveFileRowProps) {
  const kind = getFileKind(file) as keyof typeof icons;
  return <Pressable onPress={onPress} style={styles.row}>
    <View style={[styles.icon, { backgroundColor: `${colors[kind]}18` }]}><Feather name={icons[kind]} size={20} color={colors[kind]} /></View>
    <View style={styles.copy}><Text numberOfLines={1} style={styles.name}>{file.name}</Text><Text numberOfLines={1} style={styles.meta}>{file.type === 'folder' ? 'Folder' : formatBytes(file.size)}{file.updatedAt ? `  ·  ${new Date(file.updatedAt).toLocaleDateString()}` : ''}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={`More actions for ${file.name}`} onPress={onMore} hitSlop={10} style={styles.more}><Feather name="more-vertical" size={18} color={theme.colors.sage} /></Pressable>
  </Pressable>;
}

const styles = StyleSheet.create({ row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderColor: theme.colors.line }, icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: 5 }, name: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' }, meta: { color: theme.colors.muted, fontSize: 10 }, more: { width: 34, height: 34, borderRadius: 11, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' } });
