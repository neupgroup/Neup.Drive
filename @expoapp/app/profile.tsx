import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { HeaderFloating, HeaderStatic } from '@neup/components/ui/header';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { getDriveStatus, getPublicErrorMessage, getSignedInProfile, logClientError, type SignedInProfile } from '@/lib/api';
import { theme } from '@/constants/theme';

// Shows the verified personal information for the signed-in Neup account.
export default function ProfileScreen() {
  const router = useRouter();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerHeight, setHeaderHeight] = useState(0);
  const [profile, setProfile] = useState<SignedInProfile | null>(null);
  const [storage, setStorage] = useState<{ bytes_used: number; item_count: number; folder_count: number } | null>(null);
  const [storageError, setStorageError] = useState<unknown | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);

  // Loads the current user's profile from the authenticated Drive session.
  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProfile(await getSignedInProfile());
    } catch (loadError) {
      void logClientError(loadError, { component: 'ProfileScreen', action: 'load-profile' });
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  // Loads Drive capacity for the storage card shown only on this profile page.
  const loadStorage = useCallback(async () => {
    setStorageError(null);
    try {
      setStorage(await getDriveStatus());
    } catch (loadError) {
      void logClientError(loadError, { component: 'ProfileScreen', action: 'load-storage' });
      setStorageError(loadError);
    }
  }, []);

  useEffect(() => { void loadStorage(); }, [loadStorage]);

  const displayName = profile?.displayName || profile?.neupid || 'Your profile';
  const details = profile ? [
    { label: 'Display name', value: profile.displayName || 'Not set', icon: 'user' as const },
    { label: 'Neup ID', value: profile.neupid ? `@${profile.neupid}` : 'Not connected', icon: 'at-sign' as const },
    { label: 'Account ID', value: profile.accountId, icon: 'fingerprint' as const },
  ] : [];

  return <SafeAreaView style={styles.safe}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })} scrollEventThrottle={16} contentContainerStyle={styles.content}>
      <HeaderStatic onHeightChange={setHeaderHeight} style={styles.staticHeader}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><Feather name="arrow-left" size={19} color={theme.colors.forest} /></Pressable><Text style={styles.headerTitle}>Profile</Text><View style={styles.headerSpacer} /></HeaderStatic>
      <Text style={styles.subtitle}>Personal information from your connected Neup account.</Text>

      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your profile…</Text></View> : error ? <AppErrorContainer title="Could not load your profile" message={getPublicErrorMessage(error)} onRetry={() => { void loadProfile(); }} /> : profile ? <>
        <View style={styles.profileCard}>
          <View style={styles.cover} />
          {profile.displayImage ? <Image source={{ uri: profile.displayImage }} accessibilityLabel={`${displayName} profile picture`} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.initials}>{getInitials(displayName)}</Text></View>}
          <View style={styles.identity}><Text style={styles.displayName}>{displayName}</Text><Text style={styles.handle}>{profile.neupid ? `@${profile.neupid}` : 'Neup account'}</Text></View>
        </View>

        {storageError ? <AppErrorContainer title="Could not load storage usage" message={getPublicErrorMessage(storageError)} onRetry={() => { void loadStorage(); }} /> : <Pressable accessibilityRole="button" onPress={() => router.push('/quota')} style={styles.storageCard}><View style={styles.storageTop}><View><Text style={styles.storageCaption}>STORAGE USED</Text>{storage ? <Text style={styles.storageValue}>{formatStorage(storage.bytes_used)} <Text style={styles.storageTotal}>of 15 GB</Text></Text> : <ActivityIndicator style={styles.storageLoader} color={theme.colors.blue} />}</View><Feather name="arrow-up-right" size={18} color={theme.colors.forest} /></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, (storage?.bytes_used ?? 0) / (15 * 1024 ** 3) * 100)}%` }]} /></View><Text style={styles.storageHint}>{storage ? `${storage.item_count} items · ${storage.folder_count} folders` : 'Loading storage details…'}</Text></Pressable>}

        <Text style={styles.sectionLabel}>PERSONAL INFORMATION</Text>
        <View style={styles.detailsCard}>{details.map((detail, index) => <View key={detail.label} style={[styles.detailRow, index < details.length - 1 && styles.detailDivider]}><View style={styles.detailIcon}><Feather name={detail.icon} size={17} color={theme.colors.forest} /></View><View style={styles.detailCopy}><Text style={styles.detailLabel}>{detail.label}</Text><Text selectable style={styles.detailValue}>{detail.value}</Text></View></View>)}</View>
        <Text style={styles.sourceNote}>Profile details are provided by your connected Neup account.</Text>
      </> : null}
    </Animated.ScrollView>
    <HeaderFloating scrollY={scrollY} headerHeight={headerHeight}><View style={styles.floatingHeader}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><Feather name="arrow-left" size={19} color={theme.colors.forest} /></Pressable><Text style={styles.headerTitle}>Profile</Text><View style={styles.headerSpacer} /></View></HeaderFloating>
  </SafeAreaView>;
}

// Creates the avatar initials from the account's display name or Neup ID.
function getInitials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'U';
}

// Formats Drive storage totals for the profile usage card.
function formatStorage(bytes: number) {
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  staticHeader: { paddingTop: 10, paddingHorizontal: 0, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  floatingHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { color: theme.colors.forest, fontSize: 18, fontWeight: '800' },
  headerSpacer: { flex: 1 },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.colors.bluePale, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 36 },
  eyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.4, marginTop: 7 },
  subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 22 },
  profileCard: { minHeight: 205, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' },
  cover: { height: 78, backgroundColor: theme.colors.sagePale },
  avatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: theme.colors.surface, marginTop: -38, marginLeft: 18, backgroundColor: theme.colors.surface },
  avatarFallback: { backgroundColor: theme.colors.lime, alignItems: 'center', justifyContent: 'center' },
  initials: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' },
  identity: { paddingHorizontal: 19, paddingTop: 10, paddingBottom: 17 },
  displayName: { color: theme.colors.ink, fontSize: 20, fontWeight: '800' },
  handle: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  storageCard: { backgroundColor: theme.colors.sagePale, borderRadius: theme.radius.md, padding: 16, marginTop: 16 },
  storageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  storageCaption: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  storageValue: { color: theme.colors.forest, fontSize: 20, fontWeight: '800', marginTop: 5 },
  storageTotal: { color: theme.colors.muted, fontSize: 11, fontWeight: '500' },
  storageLoader: { alignSelf: 'flex-start', marginTop: 7 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#FFFFFF', marginTop: 13, overflow: 'hidden' },
  progressFill: { height: 7, borderRadius: 4, backgroundColor: theme.colors.blue },
  storageHint: { color: theme.colors.muted, fontSize: 10, marginTop: 8 },
  sectionLabel: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.2, marginTop: 27, marginBottom: 10 },
  detailsCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.md, paddingHorizontal: 15 },
  detailRow: { minHeight: 69, flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailDivider: { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  detailIcon: { width: 37, height: 37, borderRadius: 12, backgroundColor: theme.colors.bluePale, alignItems: 'center', justifyContent: 'center' },
  detailCopy: { flex: 1, minWidth: 0 },
  detailLabel: { color: theme.colors.muted, fontSize: 10 },
  detailValue: { color: theme.colors.ink, fontSize: 13, fontWeight: '700', marginTop: 4 },
  state: { alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: 30, gap: 10 },
  stateText: { color: theme.colors.muted, fontSize: 12 },
  sourceNote: { color: theme.colors.muted, fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 18 },
});
