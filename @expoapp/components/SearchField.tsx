import { StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

type SearchFieldProps = { value: string; onChangeText: (value: string) => void; onSubmit: () => void };

// Renders the Drive search control used for filename filtering and API search.
export function SearchField({ value, onChangeText, onSubmit }: SearchFieldProps) {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  return <View style={styles.container}><View style={styles.icon}><Feather name="search" size={15} color={theme.colors.sage} /></View><TextInput value={value} onChangeText={onChangeText} onSubmitEditing={onSubmit} returnKeyType="search" placeholder="Search files and folders..." placeholderTextColor={theme.colors.muted} style={styles.input} /></View>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ container: { height: 52, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 11 }, icon: { width: 28, height: 28, borderRadius: 9, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }, input: { flex: 1, color: theme.colors.ink, fontSize: 13, paddingVertical: 0 } }); };
