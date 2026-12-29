export type ThemeMode = 'system' | 'light' | 'dark';
export type MotionMode = 'system' | 'full' | 'reduced';

export interface RecentRoom {
  code: string;
  name: string;
  gameTitle: string;
  visitedAt: number;
}

export interface UserPreferences {
  themeMode: ThemeMode;
  darkMode: boolean; // derived convenience
  highContrast: boolean;
  fontScale: number; // 1.0 to 2.0 (100% - 200%)
  reduceMotion: boolean;
  motionMode: MotionMode;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  guestName: string;
  onboardingDone: boolean;
  reunionDate: string;
  reunionLabel: string;
  nextDateNote: string;
  streakCount: number;
  lastPlayedDate: string;
  recentRooms: RecentRoom[];
}

const PREFS_KEY = 'love_link_prefs_v1';

export const DEFAULT_PREFS: UserPreferences = {
  themeMode: 'system',
  darkMode: true,
  highContrast: false,
  fontScale: 1,
  reduceMotion: false,
  motionMode: 'system',
  soundEnabled: true,
  notificationsEnabled: true,
  guestName: '',
  onboardingDone: false,
  reunionDate: '',
  reunionLabel: 'Next hug',
  nextDateNote: '',
  streakCount: 0,
  lastPlayedDate: '',
  recentRooms: [],
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const motionMode: MotionMode =
      parsed.motionMode ?? (parsed.reduceMotion ? 'reduced' : 'system');
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      motionMode,
      recentRooms: Array.isArray(parsed.recentRooms) ? parsed.recentRooms : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function recordRecentRoom(prefs: UserPreferences, room: Omit<RecentRoom, 'visitedAt'>): UserPreferences {
  const entry: RecentRoom = { ...room, visitedAt: Date.now() };
  const filtered = (prefs.recentRooms ?? []).filter((r) => r.code !== entry.code);
  return { ...prefs, recentRooms: [entry, ...filtered].slice(0, 6) };
}

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return true;
}

export function applyPreferencesToDocument(prefs: UserPreferences): void {
  const root = document.documentElement;
  const isDark = resolveIsDark(prefs.themeMode);
  const osReduced =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const isReduced =
    prefs.motionMode === 'reduced'
      ? true
      : prefs.motionMode === 'full'
        ? false
        : prefs.reduceMotion || osReduced;
  root.classList.toggle('dark', isDark);
  root.classList.toggle('high-contrast', prefs.highContrast);
  root.classList.toggle('reduce-motion', isReduced);
  const clamped = Math.min(2, Math.max(0.9, prefs.fontScale || 1));
  root.style.setProperty('--font-scale', String(clamped));
}

export function bumpStreak(prefs: UserPreferences): UserPreferences {
  const today = new Date().toISOString().slice(0, 10);
  if (prefs.lastPlayedDate === today) return prefs;
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const nextCount = prefs.lastPlayedDate === yesterday ? prefs.streakCount + 1 : 1;
  return { ...prefs, streakCount: nextCount, lastPlayedDate: today };
}

export function triggerHaptic(kind: 'light' | 'medium' | 'heavy' = 'light'): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const ms = kind === 'light' ? 10 : kind === 'medium' ? 22 : 40;
      navigator.vibrate(ms);
    }
  } catch {
    // ignore
  }
}

export function getDaysUntil(isoDate: string): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}
