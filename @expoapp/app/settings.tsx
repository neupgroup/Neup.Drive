import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { theme as defaultTheme, useTheme, type ThemeValue, type ThemeMode } from '@/constants/theme';

const options: { value: ThemeMode; title: string; description: string; icon: 'smartphone' | 'sun' | 'moon' }[] = [
  { value: 'system', title: 'System', description: 'Match your device appearance', icon: 'smartphone' },
  { value: 'light', title: 'Light', description: 'Use the light appearance', icon: 'sun' },
  { value: 'dark', title: 'Dark', description: 'Use the dark appearance', icon: 'moon' },
];

// Lets the user choose the app appearance and saves the choice on the device.
export default function SettingsScreen() {
  const router = useRouter();
  const { colors, mode, setMode } = useTheme();
  const activeTheme = { ...defaultTheme, colors };
  const styles = createStyles(activeTheme);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  return <SafeAreaView style={styles.safe}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}>
        <View style={styles.headerCopy}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={20} color={colors.forest} />
          </Pressable>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.description}>Choose how Neup.Drive looks on this device.</Text>
        </View>
      </HeaderStatic>
      <Text style={styles.sectionTitle}>Appearance</Text>
      <View style={styles.options}>{options.map((option) => {
        const selected = mode === option.value;
        return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => setMode(option.value)} style={[styles.option, selected && styles.selectedOption]}>
          <View style={styles.optionIcon}><Feather name={option.icon} size={17} color={colors.forest} /></View>
          <View style={styles.optionCopy}><Text style={styles.optionTitle}>{option.title}</Text><Text style={styles.optionDescription}>{option.description}</Text></View>
          <View style={[styles.radio, selected && styles.radioSelected]}>{selected ? <View style={styles.radioDot} /> : null}</View>
        </Pressable>;
      })}</View>
      <Text style={styles.note}>System is the default. When selected, the app follows your device’s light or dark setting.</Text>
    </Animated.ScrollView>
    <HeaderFloating scrollY={scrollY} headerHeight={headerHeight}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.floatingHeader}>
        <Feather name="arrow-left" size={18} color={colors.forest} />
        <Text style={styles.floatingTitle}>Settings</Text>
      </Pressable>
    </HeaderFloating>
  </SafeAreaView>;
}

// Creates appearance-aware layout styles for the settings screen.
function createStyles(theme: ThemeValue) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
    staticHeader: { paddingTop: theme.spacing.sm, paddingHorizontal: 0, paddingBottom: theme.spacing.lg },
    headerCopy: { gap: 7 },
    back: { width: 38, height: 34, alignItems: 'flex-start', justifyContent: 'center' },
    title: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' },
    floatingHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: theme.spacing.lg },
    floatingTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' },
    content: { paddingHorizontal: 22, paddingBottom: 30, gap: 14 },
    sectionTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '800' },
    description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 },
    options: { borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden', backgroundColor: theme.colors.surface },
    option: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
    selectedOption: { backgroundColor: theme.colors.sagePale },
    optionIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: theme.colors.background },
    optionCopy: { flex: 1, gap: 4 },
    optionTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
    optionDescription: { color: theme.colors.muted, fontSize: 11 },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: theme.colors.sage, alignItems: 'center', justifyContent: 'center' },
    radioSelected: { borderColor: theme.colors.blue },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.blue },
    note: { marginTop: 16, color: theme.colors.muted, fontSize: 11, lineHeight: 17 },
  });
}
