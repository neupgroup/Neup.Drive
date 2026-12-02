import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type ThemeMode = 'system' | 'light' | 'dark';

const lightColors = { forest: '#173D35', forestLight: '#28574B', lime: '#D8F36A', sage: '#78908A', sagePale: '#E5EDDF', background: '#F7F8FA', chrome: '#FFFFFF', surface: '#F9FAFB', ink: '#17211E', muted: '#71807B', line: '#E7EAE4', blue: '#4D7FC2', bluePale: '#EAF1FA', red: '#C25F55', amber: '#CC9850', violet: '#8970B5' };
const darkColors = { forest: '#D8F36A', forestLight: '#B9D853', lime: '#173D35', sage: '#A2B2AC', sagePale: '#263B34', background: '#101715', chrome: '#19221F', surface: '#131A18', ink: '#F0F4F1', muted: '#A2B0AA', line: '#2A3832', blue: '#8AB5F0', bluePale: '#233246', red: '#F08A80', amber: '#E7B76E', violet: '#B39BE0' };

// Defines the shared Neup.Drive visual system for light and dark appearance.
export const theme = {
  colors: lightColors,
  spacing: { xs: 6, sm: 10, md: 16, lg: 22, xl: 30, xxl: 40 },
  radius: { sm: 12, md: 18, lg: 26, pill: 999 },
} as const;

type PaletteColors = Record<keyof typeof lightColors, string>;
type ThemeContextValue = { mode: ThemeMode; setMode: (mode: ThemeMode) => void; colors: PaletteColors; isDark: boolean };
export type ThemeValue = { colors: PaletteColors; spacing: typeof theme.spacing; radius: typeof theme.radius };
const ThemeContext = createContext<ThemeContextValue | null>(null);

// Provides the saved appearance preference and active app palette.
export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void SecureStore.getItemAsync('appearance-mode').then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') setModeState(saved);
    }).finally(() => setLoaded(true));
  }, []);
  const setMode = (nextMode: ThemeMode) => {
    setModeState(nextMode);
    void SecureStore.setItemAsync('appearance-mode', nextMode);
    Appearance.setColorScheme(nextMode === 'system' ? null : nextMode);
  };
  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const value = useMemo(() => ({ mode, setMode, colors: isDark ? darkColors : lightColors, isDark }), [mode, isDark]);
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// Reads the current theme preference and palette from the app provider.
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
