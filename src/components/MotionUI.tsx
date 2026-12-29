import { WifiOff, X } from 'lucide-react';
import { FloatingHearts } from '../motion/index.ts';

/* ------------------------------------------------------------------------- */
/* Mobile-First Bottom Sheet (safe-area aware)                               */
/* ------------------------------------------------------------------------- */
interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Sheet'}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--card-shadow)',
        }}
        className="ll-sheet-up pb-safe max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border pt-3 sm:rounded-3xl sm:pb-6"
      >
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full opacity-40"
          style={{ backgroundColor: 'var(--text-2)' }}
        />
        {title && (
          <div
            className="mb-4 flex items-center justify-between border-b px-6 pb-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <h2 className="font-display text-2xl" style={{ color: 'var(--text)' }}>
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-11 w-11 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
              style={{ color: 'var(--text-2)' }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="px-6 pb-2">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Reveal-Only Floating Hearts (delegates to motion primitive)               */
/* ------------------------------------------------------------------------- */
export function RevealHeartsBurst({ burstId }: { burstId: number }) {
  return <FloatingHearts triggerId={burstId} count={5} />;
}

/* ------------------------------------------------------------------------- */
/* Offline / Reconnecting Banner                                             */
/* ------------------------------------------------------------------------- */
export function OfflineBanner({
  status,
}: {
  status: 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
}) {
  if (status === 'connected') return null;
  return (
    <div
      role="status"
      style={{
        backgroundColor: 'var(--surface-2)',
        borderColor: 'var(--border)',
        color: 'var(--accent)',
      }}
      className="pt-safe fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 border-b px-4 py-1.5 text-xs font-medium"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>
        {status === 'reconnecting'
          ? 'Reconnecting to your room…'
          : status === 'connecting'
            ? 'Connecting to Love Link…'
            : 'Offline — retrying automatically'}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Skeleton Card Loader (join room, game start, reconnect)                   */
/* ------------------------------------------------------------------------- */
export function SkeletonCard({ label }: { label?: string }) {
  return (
    <div
      className="ll-card mx-auto w-full max-w-2xl space-y-5 rounded-3xl p-8"
      aria-busy="true"
      aria-live="polite"
    >
      {label && (
        <p className="text-center text-xs font-medium" style={{ color: 'var(--accent)' }}>
          {label}
        </p>
      )}
      <div className="ll-skeleton h-3 w-28 rounded-md" />
      <div className="ll-skeleton mx-auto h-8 w-3/4 rounded-lg" />
      <div className="ll-skeleton mx-auto h-8 w-1/2 rounded-lg" />
      <div className="grid grid-cols-2 gap-3 pt-4">
        <div className="ll-skeleton h-16 rounded-2xl" />
        <div className="ll-skeleton h-16 rounded-2xl" />
      </div>
    </div>
  );
}
