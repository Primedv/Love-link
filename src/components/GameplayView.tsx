import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Clock,
  PauseCircle,
  Play,
  Plus,
  RotateCw,
  SkipForward,
  Square,
} from 'lucide-react';
import { useSafeZoneRef } from '../contexts/SafeZoneContext.tsx';
import { INTENSITY_MAP, PACK_MAP } from '../shared/decks.ts';
import type { ReactionId, RoomState, TruthOrDareChoice } from '../shared/types.ts';
import { triggerHaptic } from '../lib/preferences.ts';
import { HeartPulse, RevealFlip } from '../motion/index.ts';
import { BottomSheet } from './MotionUI.tsx';

interface GameplayViewProps {
  room: RoomState;
  playerId: string;
  onInputFocusChange: (focused: boolean) => void;
  onSubmit: (value: string) => void;
  onRevealNow: () => void;
  onPickTod: (choice: TruthOrDareChoice) => void;
  onCompleteDare: () => void;
  onSkip: () => void;
  onPass: () => void;
  onNext: () => void;
  onChangeTurn: () => void;
  onTypingChange: (isTyping: boolean) => void;
  onPause: (reason: string) => void;
  onResume: () => void;
  onToggleNoRush: (noRush: boolean, sec?: number) => void;
  onSaveJournal: () => void;
  onSendReaction: (r: ReactionId) => void;
  onChangeIntensity: () => void;
  onEndGame: () => void;
  onOpenCustom: () => void;
}

const REACTIONS: Array<{ id: ReactionId; emoji: string; label: string }> = [
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'laugh', emoji: '😂', label: 'Laugh' },
  { id: 'hug', emoji: '🥹', label: 'Touched' },
  { id: 'flame', emoji: '🔥', label: 'Spicy' },
  { id: 'blush', emoji: '😳', label: 'Blush' },
];

export function GameplayView({
  room,
  playerId,
  onInputFocusChange,
  onSubmit,
  onRevealNow,
  onPickTod,
  onCompleteDare,
  onSkip,
  onPass,
  onNext,
  onChangeTurn,
  onTypingChange,
  onPause,
  onResume,
  onToggleNoRush,
  onSaveJournal,
  onSendReaction,
  onChangeIntensity,
  onEndGame,
  onOpenCustom,
}: GameplayViewProps) {
  const [draft, setDraft] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);

  // Register PiP safe zones via SafeZoneContext so PiP can NEVER cover them
  const turnIndicatorRef = useSafeZoneRef('turn-indicator');
  const primaryBarRef = useSafeZoneRef('primary-cta-bar');

  const session = room.activeSession;
  const round = room.activeRound;
  const pack = session ? PACK_MAP[session.game] : PACK_MAP[room.selectedGame];
  const partner = room.players.find((p) => p.id !== playerId);
  const myAnswer = round?.answers[playerId]?.value;
  const partnerAnswer = partner && round ? round.answers[partner.id]?.value : undefined;
  const bothSubmitted = Boolean(myAnswer && (!partner || partnerAnswer));
  const turnPlayer = room.players.find((p) => p.id === round?.turnPlayerId);
  const isRevealed = round?.status === 'revealed';
  const alreadySaved = Boolean(round && room.journal.some((j) => j.promptText === round.item.text));

  useEffect(() => {
    setDraft('');
  }, [round?.id]);

  useEffect(() => {
    if (!round || room.noRushMode || room.pausedBy || isRevealed || round.durationSec <= 0) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const elapsed = Math.floor((Date.now() - round.startedAt) / 1000);
      setSecondsLeft(Math.max(0, round.durationSec - elapsed));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [round?.id, round?.startedAt, round?.durationSec, room.noRushMode, room.pausedBy, isRevealed]);

  if (room.pausedBy) {
    return (
      <div className="ll-page-enter mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 py-12 text-center">
        <div className="ll-card w-full rounded-3xl p-9">
          <PauseCircle className="mx-auto h-10 w-10" style={{ color: 'var(--accent)' }} strokeWidth={1.5} />
          <h2 className="mt-4 font-display text-3xl" style={{ color: 'var(--text)' }}>
            Taking a gentle pause
          </h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
            {room.pausedBy.playerName} paused the game: “{room.pausedBy.reason}”
          </p>
          <p className="mt-3 text-xs" style={{ color: 'var(--text-2)' }}>
            Check in with each other or pick a lighter mood whenever you’re ready.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onChangeIntensity}
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              className="min-h-[48px] rounded-xl border px-4 text-xs font-medium"
            >
              Change intensity
            </button>
            <HeartPulse>
              <button
                type="button"
                onClick={onResume}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-5 text-sm font-semibold"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
            </HeartPulse>
          </div>
        </div>
      </div>
    );
  }

  if (!round || !session) return null;

  const intensityMeta = INTENSITY_MAP[session.intensity];

  const handleTextSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    triggerHaptic('medium');
    onSubmit(clean);
    onTypingChange(false);
    setDraft('');
  };

  const formatChoice = (val?: string) => {
    if (!val) return 'Shared aloud';
    if (pack.style === 'binary-reveal') return val === 'have' ? 'I have' : "I haven't";
    if (pack.style === 'either-or' || pack.style === 'roulette') {
      return val === 'A' ? round.item.optionA || 'Option A' : round.item.optionB || 'Option B';
    }
    return val;
  };

  const matchBanner = () => {
    if (!isRevealed || !partner || !myAnswer || !partnerAnswer) return null;
    if (pack.style === 'either-or' || pack.style === 'roulette') {
      return (
        <p className="text-center text-sm font-medium" style={{ color: 'var(--accent)' }}>
          {myAnswer === partnerAnswer
            ? 'You matched! Same wavelength.'
            : 'Different picks — fun reason to talk about it.'}
        </p>
      );
    }
    if (pack.style === 'binary-reveal') {
      return (
        <p
          className="text-center text-sm font-medium"
          style={{ color: myAnswer === 'have' && partnerAnswer === 'have' ? 'var(--primary)' : 'var(--accent)' }}
        >
          {myAnswer === 'have' && partnerAnswer === 'have'
            ? 'Both of you have done this!'
            : 'Compare stories — no judgment, all curiosity.'}
        </p>
      );
    }
    return null;
  };

  const isMyTurn = turnPlayer?.id === playerId || !partner;

  return (
    <div className="ll-page-enter mx-auto max-w-[760px] space-y-5 px-5 pb-36 pt-6">
      {/* Turn Indicator (registered PiP safe zone) & Compact Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-2)' }}>
        <div
          ref={turnIndicatorRef}
          data-pip-safe-zone="true"
          style={{
            borderColor: isMyTurn ? 'var(--primary)' : 'var(--border)',
            backgroundColor: 'var(--surface)',
            color: 'var(--text)',
          }}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium ${
            isMyTurn ? 'll-turn-breath' : ''
          }`}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: isMyTurn ? 'var(--primary)' : 'var(--text-2)' }}
          />
          <span>
            {pack.title} · Round {round.roundNumber}
            {pack.style === 'truth-dare'
              ? ` · ${isMyTurn ? 'Your turn' : `${turnPlayer?.name}'s turn`}`
              : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onChangeIntensity}
            style={{ color: 'var(--accent)', borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            className="ll-chip min-h-[40px] rounded-xl border px-3 font-medium"
          >
            {intensityMeta.shortLabel}
          </button>
          <button
            type="button"
            onClick={() => onToggleNoRush(!room.noRushMode, 60)}
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            className="ll-chip inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3"
          >
            <Clock className="h-3.5 w-3.5" />
            {room.noRushMode ? 'No-rush' : secondsLeft !== null ? `${secondsLeft}s` : 'Timer'}
          </button>
          <button
            type="button"
            onClick={() => setPauseOpen(true)}
            style={{ borderColor: 'var(--border)', color: 'var(--accent)', backgroundColor: 'var(--surface)' }}
            className="ll-chip inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Pause
          </button>
          <button
            type="button"
            onClick={onEndGame}
            style={{ borderColor: 'var(--border)', color: 'var(--primary)', backgroundColor: 'var(--surface)' }}
            className="ll-chip inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3"
          >
            <Square className="h-3.5 w-3.5" />
            Recap
          </button>
        </div>
      </div>

      {/* Large Prompt Card with 180° RevealFlip on answer reveal */}
      <RevealFlip
        flipped={isRevealed}
        revealKey={`${round.id}-${isRevealed ? 'rev' : 'act'}`}
      >
        <div className="ll-card flex min-h-[380px] flex-col justify-between rounded-3xl p-7 sm:p-11">
          <div className="flex items-center justify-between gap-4 text-xs" style={{ color: 'var(--text-2)' }}>
            <span>
              {round.truthOrDareChoice
                ? `${round.truthOrDareChoice === 'truth' ? 'Truth' : 'Dare'} · `
                : ''}
              Long-distance friendly
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSaveJournal();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-1 font-medium"
              style={{ color: alreadySaved ? 'var(--primary)' : 'var(--text-2)' }}
            >
              {alreadySaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {alreadySaved ? 'Saved' : 'Save'}
            </button>
          </div>

          {/* Truth or Dare Picker */}
          {pack.style === 'truth-dare' && !round.truthOrDareChoice ? (
            <div className="my-8 space-y-6 text-center">
              <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {isMyTurn ? 'Your turn to choose' : `${turnPlayer?.name ?? 'Partner'}'s turn`}
              </p>
              <h2 className="font-display text-4xl" style={{ color: 'var(--text)' }}>
                Truth or Dare?
              </h2>
              <p className="mx-auto max-w-md text-xs" style={{ color: 'var(--text-2)' }}>
                Every dare works over voice, video, or text. Skip or pass anytime — no pressure.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    onPickTod('truth');
                  }}
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                  className="ll-press rounded-2xl border px-6 py-8"
                >
                  <span className="font-display text-3xl" style={{ color: 'var(--text)' }}>Truth</span>
                  <span className="mt-1 block text-xs" style={{ color: 'var(--text-2)' }}>Honest question</span>
                </button>
                <HeartPulse className="w-full">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      onPickTod('dare');
                    }}
                    style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                    className="ll-press w-full rounded-2xl px-6 py-8"
                  >
                    <span className="font-display text-3xl">Dare</span>
                    <span className="mt-1 block text-xs opacity-85">Call, video, or whisper</span>
                  </button>
                </HeartPulse>
              </div>
              <button
                type="button"
                onClick={onChangeTurn}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs"
                style={{ color: 'var(--text-2)' }}
              >
                <RotateCw className="h-3.5 w-3.5" /> Swap turn
              </button>
            </div>
          ) : (
            <div className="my-7 space-y-6">
              <div className="text-center">
                <h2
                  className="font-display text-[clamp(1.5rem,3vw,2.15rem)] font-normal leading-[1.25]"
                  style={{ color: 'var(--text)' }}
                >
                  {round.item.text}
                </h2>
                {round.item.consent_note && (
                  <p className="mt-3 text-xs italic" style={{ color: 'var(--accent)' }}>
                    {round.item.consent_note}
                  </p>
                )}
              </div>

              {pack.style === 'truth-dare' && round.truthOrDareChoice && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {round.status === 'completed' ? (
                    <HeartPulse>
                      <button
                        type="button"
                        onClick={onNext}
                        style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                        className="ll-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-6 text-sm font-semibold"
                      >
                        Next Turn <ArrowRight className="h-4 w-4" />
                      </button>
                    </HeartPulse>
                  ) : (
                    <>
                      <HeartPulse>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('heavy');
                            onCompleteDare();
                          }}
                          style={{ backgroundColor: 'var(--success)', color: 'var(--on-success)' }}
                          className="ll-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 text-sm font-semibold"
                        >
                          <Check className="h-4 w-4" /> Done
                        </button>
                      </HeartPulse>
                      <button
                        type="button"
                        onClick={onPass}
                        style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-5 text-sm"
                      >
                        <SkipForward className="h-4 w-4" /> Pass
                      </button>
                    </>
                  )}
                </div>
              )}

              {(pack.style === 'open-answer' || pack.style === 'memory-prompt') && (
                <div className="space-y-4">
                  {!isRevealed ? (
                    !myAnswer ? (
                      <form onSubmit={handleTextSubmit} className="space-y-3">
                        <textarea
                          value={draft}
                          onFocus={(e) => {
                            onInputFocusChange(true);
                            e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          onBlur={() => onInputFocusChange(false)}
                          onChange={(e) => {
                            setDraft(e.target.value);
                            onTypingChange(e.target.value.trim().length > 0);
                          }}
                          rows={3}
                          maxLength={500}
                          placeholder="Write privately — reveal together when both are ready…"
                          style={{
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                          className="w-full resize-none rounded-2xl border px-4 py-3 text-sm focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={onRevealNow}
                          className="min-h-[36px] text-xs underline underline-offset-4"
                          style={{ color: 'var(--text-2)' }}
                        >
                          We answered aloud
                        </button>
                      </form>
                    ) : (
                      <div
                        style={{ backgroundColor: 'var(--surface-2)', borderColor: bothSubmitted ? 'var(--accent)' : 'var(--border)' }}
                        className={`rounded-2xl border p-5 text-center ${bothSubmitted ? 'll-soft-pulse' : ''}`}
                      >
                        <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                          {bothSubmitted ? 'Both answers are sealed — ready to reveal!' : 'Answer sealed privately'}
                        </p>
                        <p className="mt-1.5 text-sm" style={{ color: 'var(--text)' }}>“{myAnswer}”</p>
                        <p className="mt-3 text-xs" style={{ color: 'var(--text-2)' }}>
                          {partner
                            ? partnerAnswer
                              ? `${partner.name} is ready too — tap Reveal Together below.`
                              : partner.isTyping
                                ? `${partner.name} is writing…`
                                : `Waiting for ${partner.name} to submit…`
                            : 'Tap Reveal Together whenever you’re ready.'}
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {room.players.map((p) => (
                        <div
                          key={p.id}
                          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                          className="rounded-2xl border p-4"
                        >
                          <p className="text-xs font-medium" style={{ color: 'var(--primary)' }}>{p.name}</p>
                          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
                            {round.answers[p.id]?.value ? `“${round.answers[p.id].value}”` : 'Shared aloud'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {pack.style === 'binary-reveal' && (
                <div className="space-y-4">
                  {!isRevealed ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[
                          { value: 'have', label: 'I have' },
                          { value: 'never', label: "I haven't" },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              onSubmit(opt.value);
                            }}
                            style={{
                              borderColor: myAnswer === opt.value ? 'var(--primary)' : 'var(--border)',
                              backgroundColor: myAnswer === opt.value ? 'var(--primary)' : 'var(--surface-2)',
                              color: myAnswer === opt.value ? 'var(--on-primary)' : 'var(--text)',
                            }}
                            className="ll-chip ll-press min-h-[72px] rounded-2xl border px-5 font-display text-2xl"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {myAnswer && (
                        <p className="text-center text-xs font-medium" style={{ color: 'var(--accent)' }}>
                          {bothSubmitted
                            ? 'Both sealed! Tap Reveal Together below.'
                            : `Locked in privately. Waiting for ${partner?.name ?? 'partner'}…`}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        {room.players.map((p) => (
                          <div
                            key={p.id}
                            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                            className="rounded-2xl border p-5 text-center"
                          >
                            <p className="text-xs" style={{ color: 'var(--text-2)' }}>{p.name}</p>
                            <p className="mt-1 font-display text-2xl" style={{ color: 'var(--text)' }}>
                              {formatChoice(round.answers[p.id]?.value)}
                            </p>
                          </div>
                        ))}
                      </div>
                      {matchBanner()}
                    </div>
                  )}
                </div>
              )}

              {(pack.style === 'either-or' || pack.style === 'roulette') && (
                <div className="space-y-4">
                  {!isRevealed ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[
                          { value: 'A', label: round.item.optionA || 'Option A' },
                          { value: 'B', label: round.item.optionB || 'Option B' },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              onSubmit(opt.value);
                            }}
                            style={{
                              borderColor: myAnswer === opt.value ? 'var(--plum)' : 'var(--border)',
                              backgroundColor: myAnswer === opt.value ? 'var(--plum)' : 'var(--surface-2)',
                              color: myAnswer === opt.value ? 'var(--on-plum)' : 'var(--text)',
                            }}
                            className="ll-chip ll-press min-h-[82px] rounded-2xl border px-5 font-display text-lg leading-snug"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {myAnswer && (
                        <p className="text-center text-xs font-medium" style={{ color: 'var(--accent)' }}>
                          {bothSubmitted
                            ? 'Both sealed! Tap Reveal Together below.'
                            : `Locked in privately. Waiting for ${partner?.name ?? 'partner'}…`}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        {room.players.map((p) => (
                          <div
                            key={p.id}
                            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                            className="rounded-2xl border p-5 text-center"
                          >
                            <p className="text-xs" style={{ color: 'var(--text-2)' }}>{p.name}</p>
                            <p className="mt-1 font-display text-lg" style={{ color: 'var(--text)' }}>
                              {formatChoice(round.answers[p.id]?.value)}
                            </p>
                          </div>
                        ))}
                      </div>
                      {matchBanner()}
                    </div>
                  )}
                </div>
              )}

              {pack.style === 'quiz' && round.item.options && (
                <div className="space-y-2.5">
                  {!isRevealed ? (
                    <>
                      {round.item.options.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            onSubmit(opt.label);
                          }}
                          style={{
                            borderColor: myAnswer === opt.label ? 'var(--primary)' : 'var(--border)',
                            backgroundColor: myAnswer === opt.label ? 'var(--primary-soft)' : 'var(--surface-2)',
                            color: 'var(--text)',
                          }}
                          className="ll-chip ll-press min-h-[48px] w-full rounded-xl border px-4 py-3 text-left text-sm"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {myAnswer && (
                        <p className="pt-1 text-center text-xs font-medium" style={{ color: 'var(--accent)' }}>
                          {bothSubmitted
                            ? 'Both sealed! Tap Reveal Together below.'
                            : `Locked in privately. Waiting for ${partner?.name ?? 'partner'}…`}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {room.players.map((p) => {
                        const picked = round.answers[p.id]?.value;
                        const cat = round.item.options?.find((o) => o.label === picked)?.category;
                        return (
                          <div
                            key={p.id}
                            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                            className="rounded-2xl border p-4"
                          >
                            <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                              {p.name}{cat ? ` · ${cat}` : ''}
                            </p>
                            <p className="mt-1 text-sm" style={{ color: 'var(--text)' }}>
                              {picked || 'Shared aloud'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            className="flex items-center justify-between gap-3 border-t pt-4 text-xs"
            style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
          >
            <button type="button" onClick={onOpenCustom} className="inline-flex min-h-[44px] items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Custom card
            </button>
            <span className="tabular-nums">
              {room.players.map((p) => `${p.name}: ${p.score}`).join(' · ')}
            </span>
          </div>
        </div>
      </RevealFlip>

      {/* Reaction Tray (❤️ 😂 🥹 🔥 😳) */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {REACTIONS.map(({ id, emoji, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onSendReaction(id);
            }}
            aria-label={`Send ${label} reaction`}
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
            className="ll-chip ll-press flex h-12 w-12 items-center justify-center rounded-2xl border text-xl"
          >
            <span aria-hidden="true">{emoji}</span>
          </button>
        ))}
      </div>

      {/* Sticky Thumb-Zone Primary CTA & Always-Visible Skip/Pass Bar */}
      <div
        ref={primaryBarRef}
        data-pip-safe-zone="true"
        style={{
          backgroundColor: 'var(--bg-2)',
          borderColor: 'var(--border)',
        }}
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-3 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-[760px] items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSkip}
            style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
            className="ll-press min-h-[48px] rounded-xl border px-3.5 text-xs font-medium"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={onPass}
            style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
            className="ll-press min-h-[48px] rounded-xl border px-3.5 text-xs font-medium"
          >
            Pass
          </button>

          {!isRevealed && (pack.style === 'open-answer' || pack.style === 'memory-prompt') && !myAnswer && draft.trim() ? (
            <HeartPulse className="flex-1">
              <button
                type="button"
                onClick={() => handleTextSubmit()}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
              >
                Submit Answer <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
          ) : !isRevealed && myAnswer && pack.style !== 'truth-dare' ? (
            <HeartPulse className="flex-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  onRevealNow();
                }}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
                className={`ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${
                  bothSubmitted ? 'll-turn-breath' : ''
                }`}
              >
                {bothSubmitted ? 'Both Ready · Reveal!' : 'Reveal Together'}
              </button>
            </HeartPulse>
          ) : (
            <HeartPulse className="flex-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onNext();
                }}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
              >
                Next Card <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
          )}
        </div>
      </div>

      {/* Pause Reason Bottom Sheet */}
      <BottomSheet
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title="Need a quick pause?"
      >
        <p className="mb-4 text-xs" style={{ color: 'var(--text-2)' }}>
          Zero pressure. Pausing immediately stops the round for both players.
        </p>
        <div className="space-y-2.5">
          {[
            'Need a quick breather together',
            'Let’s switch to a lighter mood',
            'Grabbing water / quick break',
            'Safe word — let’s check in',
          ].map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onPause(reason);
                setPauseOpen(false);
              }}
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
              className="ll-press min-h-[48px] w-full rounded-xl border px-4 text-left text-sm"
            >
              {reason}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPauseOpen(false)}
          className="mt-3 min-h-[44px] w-full text-xs"
          style={{ color: 'var(--text-2)' }}
        >
          Cancel
        </button>
      </BottomSheet>
    </div>
  );
}
