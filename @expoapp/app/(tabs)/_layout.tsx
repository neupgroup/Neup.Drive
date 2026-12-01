import { NativeTabs } from 'expo-router/native-tabs';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '@/constants/theme';

const tabRippleColor = 'rgba(77, 127, 194, 0.16)';

// Defines the platform-native bottom navigation for Neup.Drive.
export default function TabLayout() {
  return <NativeTabs tintColor={theme.colors.blue} iconColor={{ default: theme.colors.sage, selected: theme.colors.blue }} backgroundColor={theme.colors.surface} rippleColor={tabRippleColor} labelVisibilityMode="labeled">
    <NativeTabs.Trigger name="index" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="home-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="home" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="storage" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Files</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="folder-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="folder" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="shared" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Shared</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-multiple-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-multiple" /> }} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="profile" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person.crop.square', selected: 'person.crop.square.fill' }} src={{ default: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-box-outline" />, selected: <NativeTabs.Trigger.VectorIcon family={MaterialCommunityIcons} name="account-box" /> }} /></NativeTabs.Trigger>
  </NativeTabs>;
}
