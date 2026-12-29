import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarHeart,
  Clock,
  Flame,
  Heart,
  Lock,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Video,
} from 'lucide-react';
import { getDaysUntil, resolveIsDark, triggerHaptic, type UserPreferences } from '../lib/preferences.ts';
import { HeartPulse } from '../motion/index.ts';

const HERO_IMAGE = '/src/assets/images/hero_hideaway_table_1798568606524.jpg';

/* ------------------------------------------------------------------------- */
/* Onboarding Screen                                                         */
/* ------------------------------------------------------------------------- */
const SLIDES = [
  {
    eyebrow: 'Private by design',
    title: 'A romantic room for just the two of you.',
    body: 'Create a named room like “Our Little Universe” or “Moonlight Club.” Share a short code, link, or QR — never public, never crowded.',
    icon: Lock,
  },
  {
    eyebrow: 'Consent-first play',
    title: 'Every mood, always mutual.',
    body: 'Propose an intensity together. Intimate prompts require both partners to confirm 18+, and every round has Skip, Pass, and Pause.',
    icon: ShieldCheck,
  },
  {
    eyebrow: 'Floating PiP calls',
    title: 'Voice or video that never blocks the game.',
    body: 'Optional calls start off by default and are never recorded. Drag, resize, minimize to a heart tab, or play silently by text.',
    icon: Video,
  },
];

export function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const current = SLIDES[step];
  const Icon = current.icon;

  return (
    <div className="ll-backdrop pb-safe pt-safe flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="ll-card ll-page-enter w-full max-w-lg rounded-3xl p-8 sm:p-10">
        <div className="mb-8 flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
          <span className="font-display text-lg font-medium" style={{ color: 'var(--text)' }}>
            Love Link
          </span>
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[44px] px-2 font-medium transition-opacity hover:opacity-75"
          >
            Skip
          </button>
        </div>

        <div className="my-6 space-y-4 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
          >
            <Icon className="h-7 w-7" strokeWidth={1.6} />
          </div>
          <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            {current.eyebrow}
          </p>
          <h1 className="font-display text-3xl leading-tight" style={{ color: 'var(--text)' }}>
            {current.title}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
            {current.body}
          </p>
        </div>

        <div className="mt-8 flex items-center justify-center gap-2">
          {SLIDES.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setStep(idx)}
              style={{
                backgroundColor: idx === step ? 'var(--primary)' : 'var(--border)',
              }}
              className={`h-2 rounded-full transition-all ${idx === step ? 'w-7' : 'w-2'}`}
            />
          ))}
        </div>

        <div className="mt-8 flex items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
              className="ll-press min-h-[48px] rounded-xl border px-5 text-sm font-medium"
            >
              Back
            </button>
          )}
          <HeartPulse className="flex-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                if (step < SLIDES.length - 1) setStep((s) => s + 1);
                else onComplete();
              }}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
            >
              {step < SLIDES.length - 1 ? 'Continue' : 'Enter Love Link'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </HeartPulse>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Guest / Auth Screen                                                       */
/* ------------------------------------------------------------------------- */
export function AuthScreen({
  initialName,
  onContinue,
}: {
  initialName: string;
  onContinue: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setErr('Add a name or nickname your partner will recognize.');
      return;
    }
    triggerHaptic('light');
    onContinue(clean);
  };

  return (
    <div className="ll-backdrop pb-safe pt-safe flex min-h-screen items-center justify-center px-5 py-10">
      <div className="ll-card ll-page-enter grid w-full max-w-4xl overflow-hidden rounded-3xl md:grid-cols-2">
        <div className="relative hidden min-h-[380px] md:block">
          <img
            src={HERO_IMAGE}
            alt="Candlelit card table for two"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(to top, var(--media-scrim), transparent 65%)',
            }}
          />
          <div className="absolute bottom-0 left-0 right-0 p-8" style={{ color: 'var(--media-text)' }}>
            <p className="font-display text-2xl">Love Link</p>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--media-text-muted)' }}>
              Candlelit at night, warm blush by day. No accounts needed to begin playing together.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center p-8 sm:p-10">
          <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            Welcome in
          </p>
          <h1 className="mt-1.5 font-display text-3xl" style={{ color: 'var(--text)' }}>
            How should your partner see you?
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
            Continue as a guest with any name or affectionate nickname.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
                Display name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                placeholder="e.g. Alex, Sam, Moonlight…"
                maxLength={26}
                autoFocus
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
                className="min-h-[48px] w-full rounded-xl border px-4 text-sm focus:outline-none"
              />
            </label>

            {err && (
              <p
                role="alert"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                className="rounded-xl px-3.5 py-2 text-xs"
              >
                {err}
              </p>
            )}

            <HeartPulse className="w-full">
              <button
                type="submit"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                Continue as Guest
                <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
          </form>

          <p className="mt-5 text-center text-xs" style={{ color: 'var(--text-2)' }}>
            Consent-first · Inclusive language · Calls off by default
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Home Screen                                                               */
/* ------------------------------------------------------------------------- */
interface HomeScreenProps {
  prefs: UserPreferences;
  journalCount: number;
  connectionStatus: string;
  onCreateRoom: () => void;
  onJoinRoom: (prefillCode?: string) => void;
  onOpenSettings: () => void;
  onOpenSafety: () => void;
  onOpenJournal: () => void;
  onToggleTheme: () => void;
  onChangeName: () => void;
}

export function HomeScreen({
  prefs,
  journalCount,
  connectionStatus,
  onCreateRoom,
  onJoinRoom,
  onOpenSettings,
  onOpenSafety,
  onOpenJournal,
  onToggleTheme,
  onChangeName,
}: HomeScreenProps) {
  const daysLeft = getDaysUntil(prefs.reunionDate);
  const isDark = resolveIsDark(prefs.themeMode);
  const countdownHeadline =
    daysLeft === null
      ? 'Set date'
      : daysLeft === 0
        ? 'Today!'
        : daysLeft > 0
          ? `Next hug in ${daysLeft}d`
          : 'Set next';

  return (
    <div className="ll-backdrop pb-safe min-h-screen">
      <header
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--bg)',
        }}
        className="pt-safe sticky top-0 z-30 border-b backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-6 px-5 py-3.5">
          <span className="font-display text-2xl font-medium whitespace-nowrap shrink-0" style={{ color: 'var(--text)' }}>
            Love Link
          </span>

          <nav className="hidden items-center gap-6 text-sm sm:flex" style={{ color: 'var(--text-2)' }}>
            <button type="button" onClick={onOpenJournal} className="min-h-[44px] hover:opacity-80 whitespace-nowrap shrink-0">
              Journal{journalCount > 0 ? ` (${journalCount})` : ''}
            </button>
            <button type="button" onClick={onOpenSafety} className="min-h-[44px] hover:opacity-80 whitespace-nowrap shrink-0">
              Safety
            </button>
            <button type="button" onClick={onOpenSettings} className="min-h-[44px] hover:opacity-80 whitespace-nowrap shrink-0">
              Settings
            </button>
          </nav>

          <HeartPulse>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onCreateRoom();
              }}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press min-h-[44px] rounded-xl px-4 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              Host Room
            </button>
          </HeartPulse>
        </div>
      </header>

      <main className="ll-page-enter mx-auto max-w-[1160px] px-5 pb-20 pt-9 lg:pt-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-8 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                <button type="button" onClick={onChangeName} className="min-h-[36px] underline-offset-4 hover:underline">
                  Signed in as {prefs.guestName || 'Guest'}
                </button>
                <span aria-hidden="true">·</span>
                <span>{connectionStatus === 'connected' ? 'Live sync ready' : 'Connecting…'}</span>
              </div>

              <h1
                className="font-display text-[clamp(2.25rem,4.4vw,3.7rem)] font-normal leading-[1.07] tracking-[-0.02em]"
                style={{ color: 'var(--text)' }}
              >
                Close the miles, keep the warmth.
              </h1>
              <p className="max-w-[52ch] text-base leading-relaxed" style={{ color: 'var(--text-2)' }}>
                Host a private room with a sweet name, share a code or QR, and play seven real-time games together with optional floating voice and video.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <HeartPulse className="w-full">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onCreateRoom();
                  }}
                  style={{
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary)',
                    boxShadow: 'var(--card-shadow)',
                  }}
                  className="ll-press flex w-full flex-col justify-between rounded-2xl p-6 text-left"
                >
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: 'var(--card-inner-highlight)' }}
                  >
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="mt-6">
                    <span className="font-display text-2xl">Create a Room</span>
                    <span className="mt-1 block text-xs opacity-85">
                      Pick a room name, game &amp; mood
                    </span>
                  </div>
                </button>
              </HeartPulse>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onJoinRoom();
                }}
                className="ll-card ll-card-hover ll-press flex flex-col justify-between rounded-2xl p-6 text-left"
              >
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--glow-soft)', color: 'var(--plum)' }}
                >
                  <Users className="h-5 w-5" />
                </div>
                <div className="mt-6">
                  <span className="font-display text-2xl" style={{ color: 'var(--text)' }}>
                    Join a Room
                  </span>
                  <span className="mt-1 block text-xs" style={{ color: 'var(--text-2)' }}>
                    Enter a code like MOON-42
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div
            className="relative min-h-[300px] overflow-hidden rounded-3xl border lg:col-span-5"
            style={{ borderColor: 'var(--border)' }}
          >
            <img
              src={HERO_IMAGE}
              alt="Candlelit walnut table with two card decks"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to top, var(--media-scrim), transparent 65%)',
              }}
            />
            <div className="absolute bottom-0 left-0 right-0 p-7" style={{ color: 'var(--media-text)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {isDark ? 'Candlelit Night' : 'Blush Daylight'}
              </p>
              <p className="mt-1 font-display text-2xl">
                7 games · 4 moods · Floating PiP
              </p>
              <p className="mt-1.5 text-xs" style={{ color: 'var(--media-text-muted)' }}>
                Optional calls stay off until both players consent.
              </p>
            </div>
          </div>
        </div>

        {/* Engagement Cards */}
        <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onOpenSettings}
            className="ll-card ll-card-hover ll-press rounded-2xl p-5 text-left"
          >
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
              <span>Long-distance countdown</span>
              <CalendarHeart className="h-4 w-4" style={{ color: 'var(--primary)' }} />
            </div>
            <p className="mt-3 font-display text-2xl tabular-nums" style={{ color: 'var(--text)' }}>
              {countdownHeadline}
            </p>
            <p className="mt-1 truncate text-xs" style={{ color: 'var(--text-2)' }}>
              {prefs.reunionLabel || 'Tap to set your next reunion'}
            </p>
          </button>

          <div className="ll-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
              <span>Streak</span>
              <Flame className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            </div>
            <p className="mt-3 font-display text-2xl tabular-nums" style={{ color: 'var(--text)' }}>
              {prefs.streakCount > 0 ? `${prefs.streakCount} day${prefs.streakCount === 1 ? '' : 's'}` : 'Start tonight'}
            </p>
            <p className="mt-1 truncate text-xs" style={{ color: 'var(--text-2)' }}>
              {prefs.nextDateNote || 'Complete a session to grow it'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenJournal}
            className="ll-card ll-card-hover ll-press rounded-2xl p-5 text-left"
          >
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
              <span>Shared Journal</span>
              <BookOpen className="h-4 w-4" style={{ color: 'var(--plum)' }} />
            </div>
            <p className="mt-3 font-display text-2xl tabular-nums" style={{ color: 'var(--text)' }}>
              {journalCount} saved
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-2)' }}>
              Kept private between you two
            </p>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="ll-card ll-card-hover ll-press rounded-2xl p-5 text-left"
          >
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-2)' }}>
              <span>Theme</span>
              {isDark ? (
                <Moon className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              ) : (
                <Sun className="h-4 w-4" style={{ color: 'var(--primary)' }} />
              )}
            </div>
            <p className="mt-3 font-display text-2xl" style={{ color: 'var(--text)' }}>
              {isDark ? 'Candlelit Night' : 'Blush Daylight'}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-2)' }}>
              Tap to switch ({prefs.themeMode})
            </p>
          </button>
        </section>

        {/* Recent Rooms List */}
        {prefs.recentRooms.length > 0 && (
          <section className="mt-8 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-2)' }}>
              <Clock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>Recent rooms</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {prefs.recentRooms.map((r) => (
                <button
                  key={r.code}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onJoinRoom(r.code);
                  }}
                  className="ll-card ll-card-hover ll-press flex min-h-[68px] items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-base" style={{ color: 'var(--text)' }}>
                      {r.name}
                    </p>
                    <p className="truncate text-xs" style={{ color: 'var(--text-2)' }}>
                      {r.gameTitle}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-medium"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {r.code}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Mobile bottom quick navigation */}
        <div
          className="mt-8 flex items-center justify-center gap-6 text-xs sm:hidden"
          style={{ color: 'var(--text-2)' }}
        >
          <button type="button" onClick={onOpenJournal} className="inline-flex min-h-[44px] items-center gap-1.5">
            <Heart className="h-3.5 w-3.5" /> Journal
          </button>
          <button type="button" onClick={onOpenSafety} className="inline-flex min-h-[44px] items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Safety
          </button>
          <button type="button" onClick={onOpenSettings} className="inline-flex min-h-[44px] items-center gap-1.5">
            <Settings className="h-3.5 w-3.5" /> Settings
          </button>
        </div>
      </main>
    </div>
  );
}
