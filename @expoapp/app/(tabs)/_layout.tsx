import { NativeTabs } from 'expo-router/native-tabs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { theme } from '@/constants/theme';

const tabRippleColor = 'rgba(77, 127, 194, 0.16)';

// Defines the platform-native bottom navigation for Neup.Drive.
export default function TabLayout() {
  return <NativeTabs tintColor={theme.colors.blue} iconColor={{ default: theme.colors.sage, selected: theme.colors.blue }} backgroundColor={theme.colors.surface} rippleColor={tabRippleColor} labelVisibilityMode="labeled" disableIndicator>
    <NativeTabs.Trigger name="index" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="home" />} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="storage" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Storage</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'externaldrive', selected: 'externaldrive.fill' }} src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="folder" />} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="shared" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Shared</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="people" />} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="webdisk" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>WebDisk</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="globe" src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="language" />} /></NativeTabs.Trigger>
    <NativeTabs.Trigger name="trash" rippleColor={tabRippleColor}><NativeTabs.Trigger.Label>Trash</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'trash', selected: 'trash.fill' }} src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="delete" />} /></NativeTabs.Trigger>
  </NativeTabs>;
}
