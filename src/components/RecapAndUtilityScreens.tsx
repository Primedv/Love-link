import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Flame,
  Heart,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { INTENSITY_MAP, PACK_MAP } from '../shared/decks.ts';
import type { RecapData, RoomPlayer } from '../shared/types.ts';
import type { MotionMode, ThemeMode, UserPreferences } from '../lib/preferences.ts';
import { triggerHaptic } from '../lib/preferences.ts';
import { HeartPulse } from '../motion/index.ts';

export function RecapScreen({
  recap,
  streakCount,
  onSaveToJournal,
  onPlayAnother,
  onBackToLobby,
  onGoHome,
}: {
  recap: RecapData;
  streakCount: number;
  onSaveToJournal?: () => void;
  onPlayAnother: () => void;
  onBackToLobby: () => void;
  onGoHome: () => void;
}) {
  const { session, players, savedCount, roomName } = recap;
  const pack = PACK_MAP[session.game];
  const matchRate =
    session.comparableRounds > 0
      ? Math.round((session.matches / session.comparableRounds) * 100)
      : null;
  const [sharedCopied, setSharedCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleShareCard = async () => {
    // Shareable summary intentionally contains NO private answers!
    const lines = [
      `Love Link — ${roomName}`,
      `Game: ${pack.title} (${INTENSITY_MAP[session.intensity].shortLabel})`,
      `Rounds played: ${session.roundsPlayed}`,
      matchRate !== null ? `Same wavelength: ${matchRate}%` : `Dares completed: ${session.completedDares}`,
      `Current streak: ${streakCount} day${streakCount === 1 ? '' : 's'}`,
      '(Private answers are never shared.)',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      triggerHaptic('light');
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2400);
    } catch {
      // ignore
    }
  };

  return (
    <div className="ll-page-enter pb-safe pt-safe mx-auto max-w-2xl px-5 py-12">
      <div className="ll-card rounded-3xl p-8 text-center sm:p-11">
        <Heart className="mx-auto h-9 w-9" style={{ color: 'var(--primary)' }} strokeWidth={1.6} />
        <p className="mt-3 text-xs font-medium" style={{ color: 'var(--accent)' }}>
          {roomName} · Recap
        </p>
        <h1 className="mt-1.5 font-display text-3xl sm:text-4xl" style={{ color: 'var(--text)' }}>
          Thanks for tonight together.
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
          {pack.title} · {INTENSITY_MAP[session.intensity].label}
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { value: session.roundsPlayed, label: 'Rounds played' },
            {
              value: matchRate !== null ? `${matchRate}%` : session.completedDares,
              label: matchRate !== null ? 'Highlight match' : 'Dares done',
            },
            { value: savedCount, label: 'Saved notes' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl p-4" style={{ backgroundColor: 'var(--surface-2)' }}>
              <p className="font-display text-2xl tabular-nums" style={{ color: 'var(--text)' }}>
                {stat.value}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-2)' }}>{stat.label}</p>
            </div>
          ))}
          <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--surface-2)' }}>
            <p className="inline-flex items-center gap-1 font-display text-2xl tabular-nums" style={{ color: 'var(--text)' }}>
              <Flame className="h-5 w-5" style={{ color: 'var(--accent)' }} />
              {streakCount}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-2)' }}>Day streak</p>
          </div>
        </div>

        {/* Shareable Highlight Summary (Zero Private Answers) */}
        <div
          className="mt-6 space-y-2 rounded-2xl border p-4 text-left"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          {players.map((p) => {
            const ll = session.loveLanguageCounts[p.id];
            const topLang = ll ? Object.entries(ll).sort((a, b) => b[1] - a[1])[0]?.[0] : null;
            return (
              <div key={p.id} className="flex items-center justify-between text-sm">
                <span className="font-medium" style={{ color: 'var(--text)' }}>{p.name}</span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--text-2)' }}>
                  {topLang ? `Top: ${topLang} · ` : ''}
                  {p.score} pts
                </span>
              </div>
            );
          })}
          {(session.skippedCount > 0 || session.passedCount > 0) && (
            <p className="border-t pt-2 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}>
              {session.skippedCount} skipped · {session.passedCount} passed — always zero pressure.
            </p>
          )}
          <p className="pt-1 text-[11px]" style={{ color: 'var(--text-2)' }}>
            Private answers are excluded from shareable recap cards.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          {onSaveToJournal && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSaveToJournal();
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 2200);
              }}
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              className="ll-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-xs font-medium"
            >
              {savedNotice ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--success)' }} /> : <Bookmark className="h-3.5 w-3.5" />}
              {savedNotice ? 'Saved to Journal' : 'Save to Journal'}
            </button>
          )}
          <button
            type="button"
            onClick={handleShareCard}
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
            className="ll-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-xs font-medium"
          >
            {sharedCopied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            {sharedCopied ? 'Card summary copied' : 'Copy shareable card'}
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <HeartPulse>
            <button
              type="button"
              onClick={onPlayAnother}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-6 text-sm font-semibold"
            >
              Play Again <ArrowRight className="h-4 w-4" />
            </button>
          </HeartPulse>
          <button
            type="button"
            onClick={onBackToLobby}
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            className="min-h-[48px] rounded-xl border px-5 text-sm font-medium"
          >
            Lobby
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[48px] px-4 text-sm"
            style={{ color: 'var(--text-2)' }}
          >
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Reusable Settings Body (used in both BottomSheet and standalone Screen)   */
/* ------------------------------------------------------------------------- */
export function SettingsContent({
  prefs,
  onUpdate,
  onOpenSafety,
  onDeleteData,
  inRoom = false,
}: {
  prefs: UserPreferences;
  onUpdate: (next: Partial<UserPreferences>) => void;
  onOpenSafety?: () => void;
  onDeleteData?: () => void;
  inRoom?: boolean;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="space-y-6">
      {/* Theme Mode Segmented Control */}
      <div className="space-y-2">
        <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
          Theme
        </span>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-3 gap-1 rounded-2xl border p-1"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          {([
            { id: 'system', label: 'System' },
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' },
          ] as Array<{ id: ThemeMode; label: string }>).map((opt) => {
            const active = prefs.themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic('light');
                  onUpdate({ themeMode: opt.id, darkMode: opt.id === 'dark' });
                }}
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-2)',
                }}
                className="ll-chip ll-press min-h-[44px] rounded-xl px-3 text-xs font-semibold"
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Motion Mode Segmented Control */}
      <div className="space-y-2">
        <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
          Motion
        </span>
        <div
          role="radiogroup"
          aria-label="Motion"
          className="grid grid-cols-3 gap-1 rounded-2xl border p-1"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          {([
            { id: 'system', label: 'System' },
            { id: 'full', label: 'Full' },
            { id: 'reduced', label: 'Reduced' },
          ] as Array<{ id: MotionMode; label: string }>).map((opt) => {
            const active = (prefs.motionMode ?? 'system') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic('light');
                  onUpdate({ motionMode: opt.id, reduceMotion: opt.id === 'reduced' });
                }}
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-2)',
                }}
                className="ll-chip ll-press min-h-[44px] rounded-xl px-3 text-xs font-semibold"
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text-2)' }}>
          Reduced mode uses opacity-only crossfades with no particles, shimmer, or flip.
        </p>
      </div>

      {/* Dynamic Type Slider up to 200% */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
          <span>Dynamic text size</span>
          <span className="font-mono tabular-nums">{Math.round((prefs.fontScale || 1) * 100)}%</span>
        </div>
        <input
          type="range"
          min="1"
          max="2"
          step="0.1"
          value={prefs.fontScale || 1}
          onChange={(e) => onUpdate({ fontScale: Number(e.target.value) })}
          className="h-8 w-full accent-[var(--primary)]"
        />
      </div>

      {/* Toggles */}
      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
        {[
          {
            key: 'highContrast' as const,
            label: 'High contrast',
            sub: 'Stronger borders and secondary text contrast',
          },
          {
            key: 'notificationsEnabled' as const,
            label: 'Notifications',
            sub: 'Gentle reminders for partner nudges and date nights',
          },
          {
            key: 'soundEnabled' as const,
            label: 'Gentle sound cues',
            sub: 'Subtle chimes for card flips and reveals',
          },
        ].map((t) => (
          <label key={t.key} className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{t.label}</p>
              <p className="text-xs" style={{ color: 'var(--text-2)' }}>{t.sub}</p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(prefs[t.key])}
              onChange={(e) => onUpdate({ [t.key]: e.target.checked })}
              className="h-5 w-5 accent-[var(--primary)]"
            />
          </label>
        ))}
      </div>

      {/* Profile & Countdown */}
      <div className="space-y-4 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>Display name</span>
          <input
            type="text"
            value={prefs.guestName}
            onChange={(e) => onUpdate({ guestName: e.target.value })}
            onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            maxLength={26}
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
            className="min-h-[46px] w-full rounded-xl border px-4 text-sm"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>Reunion date</span>
            <input
              type="date"
              value={prefs.reunionDate}
              onChange={(e) => onUpdate({ reunionDate: e.target.value })}
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
              className="min-h-[46px] w-full rounded-xl border px-4 text-sm"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>Countdown label</span>
            <input
              type="text"
              value={prefs.reunionLabel}
              onChange={(e) => onUpdate({ reunionLabel: e.target.value })}
              maxLength={40}
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
              className="min-h-[46px] w-full rounded-xl border px-4 text-sm"
            />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>Next-date reminder note</span>
          <input
            type="text"
            value={prefs.nextDateNote}
            onChange={(e) => onUpdate({ nextDateNote: e.target.value })}
            placeholder="Friday 8 PM — Movie & takeout"
            maxLength={70}
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
            className="min-h-[46px] w-full rounded-xl border px-4 text-sm"
          />
        </label>
      </div>

      {/* Safety & Delete Room / Data */}
      <div className="space-y-2.5 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
        {onOpenSafety && (
          <button
            type="button"
            onClick={onOpenSafety}
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)', color: 'var(--text)' }}
            className="ll-press flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 text-sm font-medium"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Safety (report / block)
            </span>
            <ArrowRight className="h-4 w-4" style={{ color: 'var(--text-2)' }} />
          </button>
        )}

        <a
          href="/api/download-php-blueprint"
          download="love-link-pure-php-blueprint.md"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)', color: 'var(--text)' }}
          className="ll-press flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 text-sm font-medium"
        >
          <span>Download Pure PHP Blueprint (.md)</span>
          <ArrowRight className="h-4 w-4" style={{ color: 'var(--accent)' }} />
        </a>

        {onDeleteData && (
          confirmDelete ? (
            <div
              style={{ borderColor: 'var(--danger)', backgroundColor: 'var(--primary-soft)' }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs"
            >
              <span style={{ color: 'var(--text)' }}>
                {inRoom ? 'Close room & clear local journal/rooms?' : 'Clear local journal & recent rooms?'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  style={{ color: 'var(--text-2)' }}
                  className="min-h-[40px] px-3 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    onDeleteData();
                  }}
                  style={{ backgroundColor: 'var(--danger)', color: 'var(--on-primary)' }}
                  className="min-h-[40px] rounded-lg px-3 font-semibold"
                >
                  Confirm delete
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
              className="ll-press flex min-h-[48px] w-full items-center gap-2 rounded-xl border px-4 text-sm font-medium"
            >
              <Trash2 className="h-4 w-4" />
              Delete room &amp; local data
            </button>
          )
        )}
      </div>
    </div>
  );
}

export function SettingsScreen({
  prefs,
  onUpdate,
  onBack,
  onOpenSafety,
  onDeleteData,
  inRoom,
}: {
  prefs: UserPreferences;
  onUpdate: (next: Partial<UserPreferences>) => void;
  onBack: () => void;
  onOpenSafety?: () => void;
  onDeleteData?: () => void;
  inRoom?: boolean;
}) {
  return (
    <div className="ll-backdrop pb-safe pt-safe min-h-screen px-5 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm"
          style={{ color: 'var(--text-2)' }}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="ll-card ll-page-enter space-y-6 rounded-3xl p-7 sm:p-9">
          <div>
            <h1 className="font-display text-3xl" style={{ color: 'var(--text)' }}>Settings</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-2)' }}>
              Theme, motion, notifications, safety, and your reunion countdown.
            </p>
          </div>
          <SettingsContent
            prefs={prefs}
            onUpdate={onUpdate}
            onOpenSafety={onOpenSafety}
            onDeleteData={onDeleteData}
            inRoom={inRoom}
          />
        </div>
      </div>
    </div>
  );
}

export function SafetyScreen({
  partner,
  inRoom,
  reportSent,
  onReport,
  onBack,
}: {
  partner?: RoomPlayer;
  inRoom: boolean;
  reportSent: boolean;
  onReport: (payload: { reason: string; details: string; block: boolean }) => void;
  onBack: () => void;
}) {
  const [reason, setReason] = useState('Uncomfortable prompt or boundary');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);

  return (
    <div className="ll-backdrop pb-safe pt-safe min-h-screen px-5 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm"
          style={{ color: 'var(--text-2)' }}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="ll-card ll-page-enter space-y-6 rounded-3xl p-7 sm:p-9">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-6 w-6" style={{ color: 'var(--accent)' }} />
            <div>
              <h1 className="font-display text-3xl" style={{ color: 'var(--text)' }}>
                Safety &amp; Consent
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-2)' }}>
                Love Link puts comfort, boundaries, and privacy ahead of everything else.
              </p>
            </div>
          </div>

          <div className="grid gap-3 text-xs leading-relaxed sm:grid-cols-2" style={{ color: 'var(--text-2)' }}>
            {[
              { title: 'Mutual 18+ gate', body: 'Intimate / Spicy prompts only unlock after both partners separately confirm 18+.' },
              { title: 'Calls never recorded', body: 'Voice and video stay peer-to-peer and optional. Private answers stay inside your room.' },
              { title: 'Skip, Pass & Safe Word', body: 'Every round lets either player skip, pass, or pause the entire room immediately.' },
              { title: '24-hour room expiry', body: 'Codes expire automatically after 24 hours and can be locked or regenerated anytime.' },
            ].map((card) => (
              <div key={card.title} className="rounded-2xl p-4" style={{ backgroundColor: 'var(--surface-2)' }}>
                <p className="font-semibold" style={{ color: 'var(--text)' }}>{card.title}</p>
                <p className="mt-1">{card.body}</p>
              </div>
            ))}
          </div>

          {inRoom && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onReport({ reason, details: details.trim(), block });
                setDetails('');
              }}
              className="space-y-4 border-t pt-6"
              style={{ borderColor: 'var(--border)' }}
            >
              <p className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--text)' }}>
                <ShieldAlert className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                Report a concern{partner ? ` or block ${partner.name}` : ''}
              </p>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
                className="min-h-[46px] w-full rounded-xl border px-4 text-sm"
              >
                <option value="Uncomfortable prompt or boundary">Uncomfortable prompt or boundary</option>
                <option value="Disrespectful behavior">Disrespectful behavior</option>
                <option value="Unwanted call request">Unwanted call request</option>
                <option value="Other safety issue">Other safety issue</option>
              </select>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                rows={3}
                maxLength={600}
                placeholder="Optional note…"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
                className="w-full resize-none rounded-xl border px-4 py-3 text-sm"
              />
              {partner && (
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs" style={{ color: 'var(--text)' }}>
                  <input
                    type="checkbox"
                    checked={block}
                    onChange={(e) => setBlock(e.target.checked)}
                    className="h-5 w-5 accent-[var(--primary)]"
                  />
                  Remove and block {partner.name} from rejoining this room
                </label>
              )}
              {reportSent && (
                <p className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--success)' }}>
                  <Check className="h-3.5 w-3.5" /> Report saved.
                </p>
              )}
              <HeartPulse>
                <button
                  type="submit"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                  className="ll-press min-h-[48px] rounded-xl px-5 text-xs font-semibold"
                >
                  Submit Report
                </button>
              </HeartPulse>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
