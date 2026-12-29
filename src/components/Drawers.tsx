import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Copy, Plus, Send, Trash2, X } from 'lucide-react';
import { CONTENT_PACKS, INTENSITIES, INTENSITY_MAP } from '../shared/decks.ts';
import type {
  GameId,
  IntensityId,
  JournalEntry,
  TruthOrDareChoice,
  WhisperMessage,
} from '../shared/types.ts';
import { BottomSheet } from './MotionUI.tsx';
import { HeartPulse } from '../motion/index.ts';

export function WhisperDrawer({
  open,
  onClose,
  whispers,
  playerId,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  whispers: WhisperMessage[];
  playerId: string;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, whispers.length]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <aside
        className="ll-page-enter flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pt-safe flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="font-display text-xl" style={{ color: 'var(--text)' }}>Whisper Chat</h2>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>Private notes inside this room</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ color: 'var(--text-2)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="subtle-scroll flex-1 space-y-3 overflow-y-auto px-6 py-5">
          {whispers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-display text-lg" style={{ color: 'var(--text)' }}>Quiet for now.</p>
              <p className="mt-1 max-w-[26ch] text-xs" style={{ color: 'var(--text-2)' }}>
                Send a sweet note, tease, or dare message anytime.
              </p>
            </div>
          ) : (
            whispers.map((msg) => {
              const mine = msg.playerId === playerId;
              return (
                <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <span className="mb-1 text-[11px]" style={{ color: 'var(--text-2)' }}>
                    {msg.playerName} ·{' '}
                    {new Date(msg.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </span>
                  <div
                    style={
                      mine
                        ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                        : {
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }
                    }
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      mine ? '' : 'border'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onSend(draft.trim());
            setDraft('');
          }}
          className="pb-safe border-t p-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'end' })}
              placeholder="Write a whisper…"
              maxLength={500}
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
              className="min-h-[44px] flex-1 rounded-xl border px-3.5 text-sm focus:outline-none"
            />
            <HeartPulse>
              <button
                type="submit"
                aria-label="Send whisper"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press flex h-11 w-11 items-center justify-center rounded-xl"
              >
                <Send className="h-4 w-4" />
              </button>
            </HeartPulse>
          </div>
        </form>
      </aside>
    </div>
  );
}

export function JournalDrawer({
  open,
  onClose,
  entries,
  onRemove,
}: {
  open: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  onRemove?: (id: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyAll = async () => {
    const lines = [
      'Love Link — Shared Journal',
      '',
      ...entries.flatMap((k) => [
        `${k.gameTitle} · ${INTENSITY_MAP[k.intensity]?.label ?? k.intensity} (${k.roomName})`,
        `"${k.promptText}"`,
        ...k.answers.map((a) => `  ${a.playerName}: ${a.value}`),
        '',
      ]),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <aside
        className="ll-page-enter flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pt-safe flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="font-display text-xl" style={{ color: 'var(--text)' }}>Shared Journal</h2>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>Favorite answers saved privately</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ color: 'var(--text-2)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="subtle-scroll flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {entries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Bookmark className="mb-3 h-6 w-6" style={{ color: 'var(--accent)' }} strokeWidth={1.5} />
              <p className="font-display text-lg" style={{ color: 'var(--text)' }}>No saved entries yet.</p>
              <p className="mt-1 max-w-[28ch] text-xs" style={{ color: 'var(--text-2)' }}>
                Tap Save during any round to keep your favorite moments together.
              </p>
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border p-4"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                    {entry.gameTitle} · {INTENSITY_MAP[entry.intensity]?.shortLabel}
                  </span>
                  {onRemove && (
                    <button
                      type="button"
                      onClick={() => onRemove(entry.id)}
                      aria-label="Remove"
                      className="flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{ color: 'var(--text-2)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 font-display text-base leading-snug" style={{ color: 'var(--text)' }}>
                  {entry.promptText}
                </p>
                {entry.answers.length > 0 && (
                  <div className="mt-3 space-y-1 border-t pt-2.5" style={{ borderColor: 'var(--border)' }}>
                    {entry.answers.map((a, i) => (
                      <p key={i} className="text-xs" style={{ color: 'var(--text-2)' }}>
                        <strong style={{ color: 'var(--text)' }}>{a.playerName}:</strong> {a.value}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {entries.length > 0 && (
          <div className="pb-safe border-t p-4" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={copyAll}
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              className="ll-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium"
            >
              {copied ? <Check className="h-4 w-4" style={{ color: 'var(--success)' }} /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied journal' : 'Copy all entries'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

export function CustomPromptModal({
  open,
  onClose,
  defaultGame,
  defaultIntensity,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  defaultGame: GameId;
  defaultIntensity: IntensityId;
  onAdd: (payload: {
    game: GameId;
    intensity: IntensityId;
    text: string;
    kind?: TruthOrDareChoice;
    optionA?: string;
    optionB?: string;
  }) => void;
}) {
  const [game, setGame] = useState<GameId>(defaultGame);
  const [intensity, setIntensity] = useState<IntensityId>(defaultIntensity);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<TruthOrDareChoice>('truth');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');

  useEffect(() => {
    if (open) {
      setGame(defaultGame);
      setIntensity(defaultIntensity);
      setText('');
      setOptionA('');
      setOptionB('');
    }
  }, [open, defaultGame, defaultIntensity]);

  return (
    <BottomSheet open={open} onClose={onClose} title="Add a custom card">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onAdd({
            game,
            intensity,
            text: text.trim(),
            ...(game === 'truth-or-dare' ? { kind } : {}),
            ...(game === 'would-you-rather' || game === 'date-night-roulette'
              ? { optionA: optionA.trim(), optionB: optionB.trim() }
              : {}),
          });
          onClose();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={game}
            onChange={(e) => setGame(e.target.value as GameId)}
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
            className="min-h-[44px] rounded-xl border px-3 text-sm"
          >
            {CONTENT_PACKS.map((p) => (
              <option key={p.id} value={p.game}>{p.title}</option>
            ))}
          </select>
          <select
            value={intensity}
            onChange={(e) => setIntensity(e.target.value as IntensityId)}
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
            className="min-h-[44px] rounded-xl border px-3 text-sm"
          >
            {INTENSITIES.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>
        </div>

        {game === 'truth-or-dare' && (
          <div className="grid grid-cols-2 gap-2">
            {(['truth', 'dare'] as TruthOrDareChoice[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                style={{
                  borderColor: kind === k ? 'var(--primary)' : 'var(--border)',
                  backgroundColor: kind === k ? 'var(--primary-soft)' : 'transparent',
                  color: 'var(--text)',
                }}
                className="ll-chip min-h-[44px] rounded-xl border text-xs font-medium capitalize"
              >
                {k}
              </button>
            ))}
          </div>
        )}

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          rows={3}
          maxLength={240}
          placeholder="Write a personal prompt or inside joke…"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
          className="w-full resize-none rounded-xl border px-4 py-3 text-sm"
        />

        {(game === 'would-you-rather' || game === 'date-night-roulette') && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={optionA}
              onChange={(e) => setOptionA(e.target.value)}
              placeholder="Option A"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
              className="min-h-[44px] rounded-xl border px-3.5 text-sm"
            />
            <input
              type="text"
              value={optionB}
              onChange={(e) => setOptionB(e.target.value)}
              placeholder="Option B"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--text)' }}
              className="min-h-[44px] rounded-xl border px-3.5 text-sm"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 text-sm"
            style={{ color: 'var(--text-2)' }}
          >
            Cancel
          </button>
          <HeartPulse>
            <button
              type="submit"
              disabled={!text.trim()}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold disabled:opacity-45"
            >
              <Plus className="h-4 w-4" /> Add Card
            </button>
          </HeartPulse>
        </div>
      </form>
    </BottomSheet>
  );
}
