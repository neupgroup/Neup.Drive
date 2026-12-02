import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { formatBytes, getFileKind } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';
import type { DriveFile } from '@/types/file';

type DriveFileRowProps = { file: DriveFile; onPress: () => void };
const icons = { folder: 'folder', pdf: 'file-text', image: 'image', video: 'video', audio: 'music', document: 'file-text', file: 'file' } as const;

// Displays a file or folder as a compact native mobile row.
export function DriveFileRow({ file, onPress }: DriveFileRowProps) {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const iconColors = { folder: colors.amber, pdf: colors.red, image: colors.violet, video: colors.red, audio: colors.violet, document: colors.blue, file: colors.sage } as const;
  const kind = getFileKind(file) as keyof typeof icons;
  return <Pressable onPress={onPress} style={styles.row}>
    <View style={[styles.icon, { backgroundColor: `${iconColors[kind]}18` }]}><Feather name={icons[kind]} size={20} color={iconColors[kind]} /></View>
    <View style={styles.copy}><Text numberOfLines={1} style={styles.name}>{file.name}</Text><Text numberOfLines={1} style={styles.meta}>{file.type === 'folder' ? 'Folder' : formatBytes(file.size)}{file.updatedAt ? `  ·  ${new Date(file.updatedAt).toLocaleDateString()}` : ''}</Text></View>
  </Pressable>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderColor: theme.colors.line }, icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: 5 }, name: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' }, meta: { color: theme.colors.muted, fontSize: 10 } }); };
