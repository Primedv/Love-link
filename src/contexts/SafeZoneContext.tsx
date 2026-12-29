import { createContext, useCallback, useContext, useMemo, useRef } from 'react';

interface SafeZoneContextValue {
  registerSafeZone: (id: string, element: HTMLElement | null) => void;
  unregisterSafeZone: (id: string) => void;
  getSafeZoneRects: () => DOMRect[];
}

const SafeZoneContext = createContext<SafeZoneContextValue | null>(null);

export function SafeZoneProvider({ children }: { children: React.ReactNode }) {
  const zonesRef = useRef<Map<string, HTMLElement>>(new Map());

  const registerSafeZone = useCallback((id: string, element: HTMLElement | null) => {
    if (element) {
      zonesRef.current.set(id, element);
    } else {
      zonesRef.current.delete(id);
    }
  }, []);

  const unregisterSafeZone = useCallback((id: string) => {
    zonesRef.current.delete(id);
  }, []);

  const getSafeZoneRects = useCallback((): DOMRect[] => {
    const rects: DOMRect[] = [];
    for (const el of zonesRef.current.values()) {
      if (!el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rects.push(r);
    }
    // Also honor declarative fallback attributes anywhere in the DOM
    if (typeof document !== 'undefined') {
      document.querySelectorAll('[data-pip-safe-zone="true"]').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const alreadyTracked = Array.from(zonesRef.current.values()).includes(node);
        if (!alreadyTracked) {
          const r = node.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) rects.push(r);
        }
      });
    }
    return rects;
  }, []);

  const value = useMemo<SafeZoneContextValue>(
    () => ({ registerSafeZone, unregisterSafeZone, getSafeZoneRects }),
    [registerSafeZone, unregisterSafeZone, getSafeZoneRects]
  );

  return <SafeZoneContext.Provider value={value}>{children}</SafeZoneContext.Provider>;
}

export function useSafeZones(): SafeZoneContextValue {
  const ctx = useContext(SafeZoneContext);
  if (!ctx) {
    return {
      registerSafeZone: () => {},
      unregisterSafeZone: () => {},
      getSafeZoneRects: () => {
        if (typeof document === 'undefined') return [];
        return Array.from(document.querySelectorAll('[data-pip-safe-zone="true"]'))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0);
      },
    };
  }
  return ctx;
}

/**
 * Callback ref hook to register an element (e.g. primary CTA or turn indicator)
 * as a PiP keep-out safe zone.
 */
export function useSafeZoneRef(id: string): (el: HTMLElement | null) => void {
  const { registerSafeZone } = useSafeZones();
  return useCallback(
    (el: HTMLElement | null) => {
      registerSafeZone(id, el);
    },
    [id, registerSafeZone]
  );
}
