export interface ThemeTokens {
  id: 'light' | 'dark';
  name: string;
  bg: string;
  bg2: string;
  surface: string;
  surface2: string;
  border: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  plum: string;
  plumSoft: string;
  text: string;
  text2: string;
  success: string;
  danger: string;
  warn: string;
  onPrimary: string;
  onAccent: string;
  onSuccess: string;
  onPlum: string;
  mediaBg: string;
  mediaText: string;
  mediaTextMuted: string;
  mediaScrim: string;
  mediaControlBg: string;
  mediaControlHover: string;
  mediaOverlayBg: string;
  mediaBorder: string;
  qrBg: string;
  qrFg: string;
  qrCaption: string;
  cardInnerHighlight: string;
  cardShadow: string;
  cardShadowHover: string;
  scrim: string;
  grainOpacity: number;
}

/**
 * Dark Theme — "Candlelit Night"
 * Exact brand tokens with WCAG-verified foreground contrasts.
 */
export const darkTheme: ThemeTokens = {
  id: 'dark',
  name: 'Candlelit Night',
  bg: '#0E0A12',
  bg2: '#140E1A',
  surface: '#171019',
  surface2: '#1F1626',
  border: '#33243D',
  primary: '#F26D8A',
  primaryHover: '#F6829B',
  primarySoft: 'rgba(242, 109, 138, 0.14)',
  accent: '#E8C07D',
  accentSoft: 'rgba(232, 192, 125, 0.15)',
  plum: '#8B5CF6',
  plumSoft: 'rgba(139, 92, 246, 0.22)',
  text: '#F5EEF7',
  text2: '#B8A9C2',
  success: '#6FCF97',
  danger: '#F26D8A',
  warn: '#E8C07D',
  onPrimary: '#0E0A12',
  onAccent: '#0E0A12',
  onSuccess: '#0E0A12',
  onPlum: '#0E0A12',
  mediaBg: '#0E0A12',
  mediaText: '#F5EEF7',
  mediaTextMuted: '#D6CBE0',
  mediaScrim: 'rgba(14, 10, 18, 0.88)',
  mediaControlBg: 'rgba(255, 255, 255, 0.16)',
  mediaControlHover: 'rgba(255, 255, 255, 0.28)',
  mediaOverlayBg: 'rgba(14, 10, 18, 0.84)',
  mediaBorder: 'rgba(255, 255, 255, 0.20)',
  qrBg: '#FFFFFF',
  qrFg: '#140E1A',
  qrCaption: '#6E5F78',
  cardInnerHighlight: 'rgba(255, 255, 255, 0.06)',
  cardShadow: '0 26px 64px -22px rgba(0, 0, 0, 0.72)',
  cardShadowHover: '0 32px 72px -18px rgba(242, 109, 138, 0.24)',
  scrim: 'rgba(6, 4, 10, 0.68)',
  grainOpacity: 0.03,
};

/**
 * Light Theme — "Blush Daylight"
 * Exact brand tokens with WCAG-verified foreground contrasts.
 */
export const lightTheme: ThemeTokens = {
  id: 'light',
  name: 'Blush Daylight',
  bg: '#FFF7F2',
  bg2: '#FFEFE8',
  surface: '#FFFFFF',
  surface2: '#FFF1EA',
  border: '#F2DED6',
  primary: '#E85D75',
  primaryHover: '#D64B64',
  primarySoft: 'rgba(232, 93, 117, 0.12)',
  accent: '#C98A3E',
  accentSoft: 'rgba(201, 138, 62, 0.14)',
  plum: '#8B5CF6',
  plumSoft: 'rgba(139, 92, 246, 0.12)',
  text: '#221A26',
  text2: '#6E5F78',
  success: '#6FCF97',
  danger: '#D6455D',
  warn: '#B87A14',
  onPrimary: '#221A26',
  onAccent: '#221A26',
  onSuccess: '#162A1E',
  onPlum: '#FFFFFF',
  mediaBg: '#171019',
  mediaText: '#F5EEF7',
  mediaTextMuted: '#D6CBE0',
  mediaScrim: 'rgba(14, 10, 18, 0.86)',
  mediaControlBg: 'rgba(255, 255, 255, 0.18)',
  mediaControlHover: 'rgba(255, 255, 255, 0.30)',
  mediaOverlayBg: 'rgba(14, 10, 18, 0.84)',
  mediaBorder: 'rgba(255, 255, 255, 0.22)',
  qrBg: '#FFFFFF',
  qrFg: '#221A26',
  qrCaption: '#6E5F78',
  cardInnerHighlight: 'rgba(255, 255, 255, 0.85)',
  cardShadow: '0 22px 52px -22px rgba(34, 26, 38, 0.16)',
  cardShadowHover: '0 28px 60px -20px rgba(232, 93, 117, 0.22)',
  scrim: 'rgba(34, 26, 38, 0.45)',
  grainOpacity: 0,
};

export function resolveThemeTokens(isDark: boolean, highContrast: boolean): ThemeTokens {
  const base = isDark ? darkTheme : lightTheme;
  if (!highContrast) return base;
  if (isDark) {
    return {
      ...base,
      border: '#7E6694',
      text2: '#E5DAE9',
    };
  }
  return {
    ...base,
    border: '#6E5F78',
    text2: '#3A2E42',
  };
}

export function applyTokensToDocument(
  tokens: ThemeTokens,
  highContrast: boolean,
  fontScale: number,
  isReducedMotion: boolean
): void {
  const root = document.documentElement;
  root.classList.toggle('dark', tokens.id === 'dark');
  root.classList.toggle('high-contrast', highContrast);
  root.classList.toggle('reduce-motion', isReducedMotion);

  const cssVars: Record<string, string> = {
    '--bg': tokens.bg,
    '--bg-2': tokens.bg2,
    '--surface': tokens.surface,
    '--surface-2': tokens.surface2,
    '--border': tokens.border,
    '--primary': tokens.primary,
    '--primary-hover': tokens.primaryHover,
    '--primary-soft': tokens.primarySoft,
    '--accent': tokens.accent,
    '--accent-soft': tokens.accentSoft,
    '--glow': tokens.plum,
    '--plum': tokens.plum,
    '--glow-soft': tokens.plumSoft,
    '--text': tokens.text,
    '--text-2': tokens.text2,
    '--success': tokens.success,
    '--danger': tokens.danger,
    '--warn': tokens.warn,
    '--on-primary': tokens.onPrimary,
    '--on-accent': tokens.onAccent,
    '--on-success': tokens.onSuccess,
    '--on-plum': tokens.onPlum,
    '--media-bg': tokens.mediaBg,
    '--media-text': tokens.mediaText,
    '--media-text-muted': tokens.mediaTextMuted,
    '--media-scrim': tokens.mediaScrim,
    '--media-control-bg': tokens.mediaControlBg,
    '--media-control-hover': tokens.mediaControlHover,
    '--media-overlay-bg': tokens.mediaOverlayBg,
    '--media-border': tokens.mediaBorder,
    '--qr-bg': tokens.qrBg,
    '--qr-fg': tokens.qrFg,
    '--qr-caption': tokens.qrCaption,
    '--card-inner-highlight': tokens.cardInnerHighlight,
    '--card-shadow': tokens.cardShadow,
    '--card-shadow-hover': tokens.cardShadowHover,
    '--scrim': tokens.scrim,
    '--grain-opacity': String(tokens.grainOpacity),
    '--font-scale': String(Math.min(2, Math.max(0.9, fontScale || 1))),
  };

  for (const [key, value] of Object.entries(cssVars)) {
    root.style.setProperty(key, value);
  }
}
