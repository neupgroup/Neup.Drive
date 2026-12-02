import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createProject, getPublicErrorMessage, logClientError } from '@/lib/api';
import { theme as defaultTheme, useTheme, type ThemeValue } from '@/constants/theme';

// Creates a project and opens its detail page.
export default function NewProjectScreen() {
  const { colors, isDark, mode, setMode } = useTheme();
  const theme = { ...defaultTheme, colors };
  const styles = createStyles(theme);
  const router = useRouter();
  const [name, setName] = useState('');
  const [hasTyped, setHasTyped] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<unknown | null>(null);

  // Sends the project creation request and navigates to the new project.
  async function submitProject() {
    const projectName = name.trim();
    if (!projectName || creating) return;
    setCreating(true);
    setError(null);
    try {
      const project = await createProject(projectName);
      router.replace({ pathname: '/projects/[slug]', params: { slug: project.slug } });
    } catch (createError) {
      void logClientError(createError, { component: 'NewProjectScreen', action: 'create-project' });
      setError(createError);
    } finally {
      setCreating(false);
    }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={17} color={theme.colors.forest} /><Text style={styles.backText}>Projects</Text></Pressable>
    <View style={styles.heading}><View style={styles.icon}><Feather name="folder-plus" size={21} color={theme.colors.forest} /></View><Text style={styles.title}>Create a project</Text><Text style={styles.subtitle}>Projects keep related storage buckets together.</Text></View>
    <View style={styles.card}><Text style={styles.label}>Project name</Text><TextInput value={name} onChangeText={(value) => { setName(value); setHasTyped(true); }} placeholder="For example, Website assets" placeholderTextColor={theme.colors.muted} maxLength={120} accessibilityLabel="Project name" returnKeyType="done" onSubmitEditing={() => void submitProject()} style={styles.input} />{error && (hasTyped || name.length > 0) ? <Text accessibilityRole="alert" style={styles.error}>{getPublicErrorMessage(error)}</Text> : null}<Pressable accessibilityRole="button" disabled={!name.trim() || creating} onPress={() => void submitProject()} style={[styles.submit, (!name.trim() || creating) && styles.disabled]}>{creating ? <ActivityIndicator color={theme.colors.forest} /> : <><Feather name="plus" size={17} color={theme.colors.forest} /><Text style={styles.submitText}>Create project</Text></>}</Pressable></View>
  </ScrollView></SafeAreaView>;
}

function createStyles(theme: ThemeValue) { return StyleSheet.create({ safe: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.xl }, back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }, backText: { color: theme.colors.forest, fontSize: 13, fontWeight: '700' }, heading: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.md }, icon: { width: 56, height: 56, borderRadius: theme.radius.lg, backgroundColor: theme.colors.sagePale, alignItems: 'center', justifyContent: 'center', marginBottom: theme.spacing.xs }, title: { color: theme.colors.forest, fontSize: 24, fontWeight: '800' }, subtitle: { color: theme.colors.muted, fontSize: 12, textAlign: 'center' }, card: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderColor: theme.colors.line, borderWidth: 1, borderRadius: theme.radius.lg, gap: theme.spacing.md }, label: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' }, input: { minHeight: 48, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.md, color: theme.colors.ink, backgroundColor: theme.colors.background, fontSize: 14 }, error: { color: theme.colors.red, fontSize: 12 }, submit: { minHeight: 48, borderRadius: theme.radius.md, backgroundColor: theme.colors.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm }, disabled: { opacity: 0.5 }, submitText: { color: theme.colors.forest, fontSize: 13, fontWeight: '800' } }); };
