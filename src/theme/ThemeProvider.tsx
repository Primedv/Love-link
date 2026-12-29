import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { applyTokensToDocument, resolveThemeTokens, type ThemeTokens } from './tokens.ts';
import type { MotionMode, ThemeMode } from '../lib/preferences.ts';

const THEME_STORAGE_KEY = 'love_link_theme_v1';

interface ThemeContextValue {
  tokens: ThemeTokens;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  fontScale: number;
  setFontScale: (scale: number) => void;
  motionMode: MotionMode;
  setMotionMode: (mode: MotionMode) => void;
  isReducedMotion: boolean;
  osPrefersReducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface StoredThemeSettings {
  themeMode?: ThemeMode;
  highContrast?: boolean;
  fontScale?: number;
  motionMode?: MotionMode;
}

function readStoredTheme(): StoredThemeSettings {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredThemeSettings;
  } catch {
    return {};
  }
}

export function ThemeProvider({
  children,
  initialThemeMode = 'system',
  initialHighContrast = false,
  initialFontScale = 1,
  initialMotionMode = 'system',
}: {
  children: React.ReactNode;
  initialThemeMode?: ThemeMode;
  initialHighContrast?: boolean;
  initialFontScale?: number;
  initialMotionMode?: MotionMode;
}) {
  const stored = useMemo(() => (typeof window !== 'undefined' ? readStoredTheme() : {}), []);

  const [themeMode, setThemeMode] = useState<ThemeMode>(stored.themeMode ?? initialThemeMode);
  const [highContrast, setHighContrast] = useState<boolean>(stored.highContrast ?? initialHighContrast);
  const [fontScale, setFontScale] = useState<number>(stored.fontScale ?? initialFontScale);
  const [motionMode, setMotionMode] = useState<MotionMode>(stored.motionMode ?? initialMotionMode);

  const [osDark, setOsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [osPrefersReducedMotion, setOsPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return;
    const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onDark = (e: MediaQueryListEvent) => setOsDark(e.matches);
    const onMotion = (e: MediaQueryListEvent) => setOsPrefersReducedMotion(e.matches);
    mqDark.addEventListener('change', onDark);
    mqMotion.addEventListener('change', onMotion);
    return () => {
      mqDark.removeEventListener('change', onDark);
      mqMotion.removeEventListener('change', onMotion);
    };
  }, []);

  const isDark = themeMode === 'system' ? osDark : themeMode === 'dark';
  const isReducedMotion =
    motionMode === 'reduced' ? true : motionMode === 'full' ? false : osPrefersReducedMotion;

  const tokens = useMemo(() => resolveThemeTokens(isDark, highContrast), [isDark, highContrast]);

  useEffect(() => {
    applyTokensToDocument(tokens, highContrast, fontScale, isReducedMotion);
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify({ themeMode, highContrast, fontScale, motionMode })
      );
    } catch {
      // ignore storage errors
    }
  }, [tokens, highContrast, fontScale, isReducedMotion, themeMode, motionMode]);

  const setSafeFontScale = useCallback((scale: number) => {
    setFontScale(Math.min(2, Math.max(0.9, scale || 1)));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      tokens,
      isDark,
      themeMode,
      setThemeMode,
      highContrast,
      setHighContrast,
      fontScale,
      setFontScale: setSafeFontScale,
      motionMode,
      setMotionMode,
      isReducedMotion,
      osPrefersReducedMotion,
    }),
    [
      tokens,
      isDark,
      themeMode,
      highContrast,
      fontScale,
      setSafeFontScale,
      motionMode,
      isReducedMotion,
      osPrefersReducedMotion,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
