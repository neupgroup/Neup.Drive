import { NativeTabs } from 'expo-router/native-tabs';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTheme } from '@/constants/theme';

// Defines the platform-native bottom navigation for Neup.Drive.
export default function TabLayout() {
  const { colors, isDark } = useTheme();
  const tabRippleColor = isDark ? 'rgba(216, 243, 106, 0.18)' : 'rgba(23, 61, 53, 0.12)';
  return <NativeTabs tintColor={colors.forest} iconColor={{ default: colors.muted, selected: colors.forest }} labelStyle={{ default: { color: colors.muted }, selected: { color: colors.forest } }} backgroundColor={colors.chrome} rippleColor={tabRippleColor} indicatorColor={colors.sagePale} labelVisibilityMode="labeled">
    <NativeTabs.Trigger name="index" rippleColor={tabRippleColor} contentStyle={{ backgroundColor: colors.background }}><NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="home-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="home" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="storage" rippleColor={tabRippleColor} contentStyle={{ backgroundColor: colors.background }}><NativeTabs.Trigger.Label>Files</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="folder-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="folder" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="shared" rippleColor={tabRippleColor} contentStyle={{ backgroundColor: colors.background }}><NativeTabs.Trigger.Label>Shared</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-multiple-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-multiple" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="profile" rippleColor={tabRippleColor} contentStyle={{ backgroundColor: colors.background }}><NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person.crop.square', selected: 'person.crop.square.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-box-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-box" /> }} /></NativeTabs.Trigger>
  </NativeTabs>;
}
