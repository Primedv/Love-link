import { useTheme } from '../theme/ThemeProvider.tsx';

/**
 * Returns whether reduced motion is currently active,
 * combining the OS prefers-reduced-motion media query with the in-app Settings toggle.
 */
export function useReducedMotion(): boolean {
  const { isReducedMotion } = useTheme();
  return isReducedMotion;
}
