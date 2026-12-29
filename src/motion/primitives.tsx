import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { useReducedMotion } from './useReducedMotion.ts';
import { MOTION_DURATIONS } from './tokens.ts';

/* ------------------------------------------------------------------------- */
/* HeartPulse — wraps a CTA; on press scales 0.9 → 1.05 → 1 + soft glow ring */
/* ------------------------------------------------------------------------- */
export function HeartPulse({
  children,
  className = '',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();
  const [pulsing, setPulsing] = useState(false);

  const trigger = () => {
    if (reduced) return;
    setPulsing(false);
    // Force a clean restart on consecutive taps
    requestAnimationFrame(() => setPulsing(true));
  };

  useEffect(() => {
    if (!pulsing) return;
    const t = window.setTimeout(() => setPulsing(false), MOTION_DURATIONS.emphasis + 40);
    return () => window.clearTimeout(t);
  }, [pulsing]);

  return (
    <span
      onPointerDown={trigger}
      style={style}
      className={`ll-heart-pulse-wrap ${pulsing && !reduced ? 'is-pulsing' : ''} ${className}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------------- */
/* RevealFlip — 180° flip with depth shadow on answer reveal cards           */
/* ------------------------------------------------------------------------- */
export function RevealFlip({
  flipped,
  revealKey,
  children,
  className = '',
}: {
  flipped: boolean;
  revealKey?: string | number;
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const animClass = flipped
    ? reduced
      ? 'll-opacity-fade'
      : 'll-reveal-flip-180'
    : reduced
      ? 'll-opacity-fade'
      : 'll-page-enter';

  return (
    <div key={revealKey} className={`${animClass} ${className}`}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* FloatingHearts — 3–6 particles drifting up ONLY on reveal                 */
/* ------------------------------------------------------------------------- */
export function FloatingHearts({
  triggerId,
  count = 5,
}: {
  triggerId: number;
  count?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced || triggerId <= 0) return null;

  const clamped = Math.min(6, Math.max(3, count));
  const drifts = [-68, -32, -4, 28, 58, 84].slice(0, clamped);

  return (
    <div
      key={triggerId}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center overflow-hidden"
    >
      {drifts.map((dx, i) => (
        <Heart
          key={i}
          style={
            {
              color: i % 2 === 0 ? 'var(--primary)' : 'var(--accent)',
              '--drift-x': `${dx}px`,
              animationDelay: `${i * 75}ms`,
            } as React.CSSProperties
          }
          className="ll-float-heart absolute bottom-0 h-5 w-5 fill-current"
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* ShimmerSweep — one-shot gold gradient sweep (room name rename)            */
/* ------------------------------------------------------------------------- */
export function ShimmerSweep({
  triggerKey,
  children,
  className = '',
  style,
}: {
  triggerKey: number;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();
  return (
    <span
      key={triggerKey}
      style={style}
      className={`${!reduced && triggerKey > 0 ? 'll-gold-shimmer' : ''} ${className}`}
    >
      {children}
    </span>
  );
}
