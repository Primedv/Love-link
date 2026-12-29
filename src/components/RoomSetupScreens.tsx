import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Phone,
  ShieldAlert,
  Sparkles,
  Video,
  VolumeX,
} from 'lucide-react';
import { CONTENT_PACKS, INTENSITIES } from '../shared/decks.ts';
import type { CallPreference, GameId, IntensityId } from '../shared/types.ts';
import { triggerHaptic } from '../lib/preferences.ts';
import { HeartPulse } from '../motion/index.ts';
import { SkeletonCard } from './MotionUI.tsx';

const SURPRISE_NAMES = [
  'Our Little Universe',
  'Cuddle Cloud',
  'Secret Garden',
  'Moonlight Club',
  'Two Hearts Café',
  'Velvet Hour',
];

const PREVIEW_WORDS = ['MOON', 'STAR', 'GLOW', 'ROSE', 'WARM', 'VELV'];

function derivePreviewCode(name: string): string {
  const letters = name.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const word = letters.length >= 4 ? letters.slice(0, 4) : PREVIEW_WORDS[name.length % PREVIEW_WORDS.length];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 90;
  return `${word}-${10 + hash}`;
}

interface CreateRoomScreenProps {
  connectionStatus: string;
  serverError: string | null;
  onClearError: () => void;
  onBack: () => void;
  onCreate: (payload: {
    roomName: string;
    gameId: GameId;
    intensity: IntensityId;
    callPreference: CallPreference;
    ageConfirmed18: boolean;
  }) => void;
}

export function CreateRoomScreen({
  connectionStatus,
  serverError,
  onClearError,
  onBack,
  onCreate,
}: CreateRoomScreenProps) {
  const [roomName, setRoomName] = useState(SURPRISE_NAMES[0]);
  const [gameId, setGameId] = useState<GameId>('couple-questions');
  const [intensity, setIntensity] = useState<IntensityId>('sweet_funny');
  const [callPref, setCallPref] = useState<CallPreference>('off');
  const [age18, setAge18] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewCode = useMemo(() => derivePreviewCode(roomName || 'MOON'), [roomName]);

  const handleSurpriseMe = () => {
    triggerHaptic('light');
    const pool = SURPRISE_NAMES.filter((n) => n !== roomName);
    const next = pool[Math.floor(Math.random() * pool.length)] ?? SURPRISE_NAMES[0];
    setRoomName(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    if (intensity === 'intimate_18' && !age18) {
      setLocalError('Please confirm 18+ to propose the Intimate / Spicy deck.');
      return;
    }
    triggerHaptic('medium');
    setLocalError(null);
    setSubmitting(true);
    onCreate({
      roomName: roomName.trim() || 'Our Little Universe',
      gameId,
      intensity,
      callPreference: callPref,
      ageConfirmed18: age18,
    });
    window.setTimeout(() => setSubmitting(false), 1800);
  };

  const err = localError || serverError;

  if (submitting && !err) {
    return (
      <div className="ll-backdrop flex min-h-screen items-center justify-center px-5 py-10">
        <SkeletonCard label="Opening your private room…" />
      </div>
    );
  }

  return (
    <div className="ll-backdrop pb-safe pt-safe min-h-screen px-5 py-8">
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex min-h-[44px] items-center gap-1.5 text-sm transition-opacity hover:opacity-75"
          style={{ color: 'var(--text-2)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>

        <div className="ll-card ll-page-enter rounded-3xl p-7 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                Host a private room
              </p>
              <h1 className="mt-1 font-display text-3xl" style={{ color: 'var(--text)' }}>
                Name your little corner.
              </h1>
            </div>
            <div
              className="rounded-xl border px-3 py-1.5 text-center"
              style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
              aria-label="Live room code preview"
            >
              <span className="block text-[10px] font-medium" style={{ color: 'var(--text-2)' }}>
                Preview code
              </span>
              <span className="font-mono text-xs font-semibold tracking-widest" style={{ color: 'var(--accent)' }}>
                {previewCode}
              </span>
            </div>
          </div>

          <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
            Both players see the room name update live with a gold shimmer. Codes expire after 24 hours.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="ll-room-name-input" className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                  Room name
                </label>
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  style={{ color: 'var(--accent)' }}
                  className="ll-press inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Surprise me
                </button>
              </div>
              <input
                id="ll-room-name-input"
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                maxLength={44}
                placeholder="Our Little Universe"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                className="min-h-[48px] w-full rounded-xl border px-4 text-sm focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                {SURPRISE_NAMES.map((s) => {
                  const active = roomName === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setRoomName(s);
                      }}
                      style={{
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                        backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                        color: active ? 'var(--primary)' : 'var(--text-2)',
                      }}
                      className="ll-chip ll-press min-h-[40px] rounded-lg border px-3 py-1.5 text-xs"
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                Starting game
              </span>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value as GameId)}
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                className="min-h-[48px] w-full rounded-xl border px-4 text-sm focus:outline-none"
              >
                {CONTENT_PACKS.map((p) => (
                  <option key={p.id} value={p.game}>
                    {p.title}{p.isMvp ? '' : ' (Bonus)'}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-2">
              <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                Proposed intensity (partner confirms inside)
              </span>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {INTENSITIES.map((item) => {
                  const active = intensity === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setIntensity(item.id);
                        setLocalError(null);
                      }}
                      style={{
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                        backgroundColor: active ? 'var(--primary-soft)' : 'var(--surface-2)',
                      }}
                      className="ll-chip ll-press min-h-[68px] rounded-xl border p-3.5 text-left"
                    >
                      <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs" style={{ color: 'var(--text-2)' }}>
                        {item.summary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {intensity === 'intimate_18' && (
              <label
                style={{
                  borderColor: 'var(--primary)',
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--text)',
                }}
                className="flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-xs"
              >
                <input
                  type="checkbox"
                  checked={age18}
                  onChange={(e) => setAge18(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-[var(--primary)]"
                />
                <span className="leading-relaxed">
                  <ShieldAlert className="mr-1 inline h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
                  I confirm I am 18+. Both partners must separately confirm before Intimate prompts unlock.
                </span>
              </label>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
                <span>Optional call preference</span>
                <span>Not recorded</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'off' as CallPreference, label: 'Off', icon: VolumeX },
                  { id: 'audio' as CallPreference, label: 'Voice', icon: Phone },
                  { id: 'video' as CallPreference, label: 'Video', icon: Video },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = callPref === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setCallPref(opt.id);
                      }}
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--text)' : 'var(--text-2)',
                      }}
                      className="ll-chip ll-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs font-medium"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {err && (
              <p
                role="alert"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                className="rounded-xl px-4 py-2.5 text-xs"
              >
                {err}
              </p>
            )}

            <HeartPulse className="w-full">
              <button
                type="submit"
                disabled={connectionStatus !== 'connected'}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-55"
              >
                {connectionStatus === 'connected' ? 'Create Private Room' : 'Connecting…'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
          </form>
        </div>
      </div>
    </div>
  );
}

interface JoinRoomScreenProps {
  initialCode?: string;
  connectionStatus: string;
  serverError: string | null;
  onClearError: () => void;
  onBack: () => void;
  onJoin: (code: string) => void;
}

export function JoinRoomScreen({
  initialCode = '',
  connectionStatus,
  serverError,
  onClearError,
  onBack,
  onJoin,
}: JoinRoomScreenProps) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [localError, setLocalError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const clean = code.trim().toUpperCase();
    if (!clean || clean.length < 4) {
      setLocalError('Enter the short code your partner shared (for example MOON-42).');
      return;
    }
    triggerHaptic('medium');
    setLocalError(null);
    setJoining(true);
    onJoin(clean);
    window.setTimeout(() => setJoining(false), 1800);
  };

  const err = localError || serverError;

  if (joining && !err) {
    return (
      <div className="ll-backdrop flex min-h-screen items-center justify-center px-5 py-10">
        <SkeletonCard label="Joining your room…" />
      </div>
    );
  }

  return (
    <div className="ll-backdrop pb-safe pt-safe flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex min-h-[44px] items-center gap-1.5 text-sm"
          style={{ color: 'var(--text-2)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>

        <div className="ll-card ll-page-enter rounded-3xl p-8">
          <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            Join your partner
          </p>
          <h1 className="mt-1 font-display text-3xl" style={{ color: 'var(--text)' }}>
            Enter the room code.
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
            Paste the code from your partner’s text, deep link, or QR scan.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                Room code
              </span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                placeholder="MOON-42"
                maxLength={14}
                autoFocus
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                className="min-h-[52px] w-full rounded-xl border px-4 text-center font-mono text-lg tracking-widest focus:outline-none"
              />
            </label>

            {err && (
              <p
                role="alert"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                className="rounded-xl px-4 py-2.5 text-xs"
              >
                {err}
              </p>
            )}

            <HeartPulse className="w-full">
              <button
                type="submit"
                disabled={connectionStatus !== 'connected'}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-55"
              >
                {connectionStatus === 'connected' ? 'Join Room' : 'Connecting…'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
          </form>

          <p className="mt-5 text-center text-xs" style={{ color: 'var(--text-2)' }}>
            Room codes expire after 24 hours for privacy.
          </p>
        </div>
      </div>
    </div>
  );
}
