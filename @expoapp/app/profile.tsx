import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BrandMark } from '@/components/BrandMark';
import { AppErrorContainer } from '@/components/AppErrorContainer';
import { getPublicErrorMessage, getSignedInProfile, logClientError, type SignedInProfile } from '@/lib/api';
import { theme } from '@/constants/theme';

// Shows the verified personal information for the signed-in Neup account.
export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<SignedInProfile | null>(null);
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

  const displayName = profile?.displayName || profile?.neupid || 'Your profile';
  const details = profile ? [
    { label: 'Display name', value: profile.displayName || 'Not set', icon: 'user' as const },
    { label: 'Neup ID', value: profile.neupid ? `@${profile.neupid}` : 'Not connected', icon: 'at-sign' as const },
    { label: 'Account ID', value: profile.accountId, icon: 'fingerprint' as const },
  ] : [];

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}><BrandMark /><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><Feather name="arrow-left" size={19} color={theme.colors.forest} /></Pressable></View>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>ACCOUNT</Text>
      <Text style={styles.title}>Your profile</Text>
      <Text style={styles.subtitle}>Personal information from your connected Neup account.</Text>

      {loading ? <View style={styles.state}><ActivityIndicator color={theme.colors.blue} /><Text style={styles.stateText}>Loading your profile…</Text></View> : error ? <AppErrorContainer title="Could not load your profile" message={getPublicErrorMessage(error)} onRetry={() => { void loadProfile(); }} /> : profile ? <>
        <View style={styles.profileCard}>
          <View style={styles.cover} />
          {profile.displayImage ? <Image source={{ uri: profile.displayImage }} accessibilityLabel={`${displayName} profile picture`} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.initials}>{getInitials(displayName)}</Text></View>}
          <View style={styles.identity}><Text style={styles.displayName}>{displayName}</Text><Text style={styles.handle}>{profile.neupid ? `@${profile.neupid}` : 'Neup account'}</Text></View>
        </View>

        <Text style={styles.sectionLabel}>PERSONAL INFORMATION</Text>
        <View style={styles.detailsCard}>{details.map((detail, index) => <View key={detail.label} style={[styles.detailRow, index < details.length - 1 && styles.detailDivider]}><View style={styles.detailIcon}><Feather name={detail.icon} size={17} color={theme.colors.forest} /></View><View style={styles.detailCopy}><Text style={styles.detailLabel}>{detail.label}</Text><Text selectable style={styles.detailValue}>{detail.value}</Text></View></View>)}</View>
        <Text style={styles.sourceNote}>Profile details are provided by your connected Neup account.</Text>
      </> : null}
    </ScrollView>
  </SafeAreaView>;
}

// Creates the avatar initials from the account's display name or Neup ID.
function getInitials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'U';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: { height: 62, paddingHorizontal: 20, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.colors.bluePale, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 25, paddingBottom: 36 },
  eyebrow: { color: theme.colors.sage, fontSize: 9, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: theme.colors.forest, fontSize: 31, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 },
  subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 22 },
  profileCard: { minHeight: 205, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' },
  cover: { height: 78, backgroundColor: theme.colors.sagePale },
  avatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: theme.colors.surface, marginTop: -38, marginLeft: 18, backgroundColor: theme.colors.surface },
  avatarFallback: { backgroundColor: theme.colors.lime, alignItems: 'center', justifyContent: 'center' },
  initials: { color: theme.colors.forest, fontSize: 25, fontWeight: '800' },
  identity: { paddingHorizontal: 19, paddingTop: 10, paddingBottom: 17 },
  displayName: { color: theme.colors.ink, fontSize: 20, fontWeight: '800' },
  handle: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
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
