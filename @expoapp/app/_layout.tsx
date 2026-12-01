import { Stack } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { theme } from '@/constants/theme';

// Configures native bottom tabs for core Drive areas and a stack for secondary screens.
export default function RootLayout() {
  return <><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background }, animation: 'fade' }}><Stack.Screen name="(tabs)" options={{ headerShown: false }} /><Stack.Screen name="upload" /><Stack.Screen name="viewer" /><Stack.Screen name="sign-in" /><Stack.Screen name="quota" /></Stack></>;
}
