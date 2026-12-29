import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Link2,
  Lock,
  Pencil,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Video,
  VolumeX,
} from 'lucide-react';
import { CONTENT_PACKS, INTENSITIES, INTENSITY_MAP, MOODS, PACK_MAP } from '../shared/decks.ts';
import type { CallPreference, GameId, IntensityId, MoodId, RoomState } from '../shared/types.ts';
import { triggerHaptic } from '../lib/preferences.ts';
import { HeartPulse, ShimmerSweep } from '../motion/index.ts';
import { DeckCover } from './DeckCover.tsx';

/* ------------------------------------------------------------------------- */
/* Lobby Screen (host-only rename + ShimmerSweep + avatars + QR + consent)   */
/* ------------------------------------------------------------------------- */
interface LobbyScreenProps {
  room: RoomState;
  playerId: string;
  renameShimmerKey: number;
  onRename: (name: string) => void;
  onToggleLock: (locked: boolean) => void;
  onRegenerateCode: () => void;
  onEndRoom: () => void;
  onSetMood: (mood: MoodId) => void;
  onSetCallConsent: (pref: CallPreference) => void;
  onGoToGames: () => void;
  onGoToIntensity: () => void;
  onStartGame: () => void;
  onOpenSafety: () => void;
}

export function LobbyScreen({
  room,
  playerId,
  renameShimmerKey,
  onRename,
  onToggleLock,
  onRegenerateCode,
  onEndRoom,
  onSetMood,
  onSetCallConsent,
  onGoToGames,
  onGoToIntensity,
  onStartGame,
  onOpenSafety,
}: LobbyScreenProps) {
  const me = room.players.find((p) => p.id === playerId);
  const partner = room.players.find((p) => p.id !== playerId);
  const isHost = Boolean(me?.isHost);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(room.name);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(true);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${room.code}`
      : '';

  const hoursLeft = Math.max(1, Math.round((room.expiresAt - Date.now()) / 3_600_000));
  const selectedPack = PACK_MAP[room.selectedGame];
  const confirmedInt = room.confirmedIntensity ? INTENSITY_MAP[room.confirmedIntensity] : null;
  const needsIntensityConfirm =
    room.intensityProposal &&
    !room.intensityProposal.acceptedPlayerIds.includes(playerId);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic('light');
      if (type === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // ignore
    }
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (clean) onRename(clean);
    setEditingName(false);
  };

  const bothReadyToPlay = Boolean(room.confirmedIntensity) && !needsIntensityConfirm;
  const callConsentStatus =
    !partner
      ? 'Waiting for partner consent'
      : me?.callConsent !== 'off' && partner.callConsent !== 'off' && me?.callConsent === partner.callConsent
        ? `Both accepted ${me.callConsent === 'video' ? 'Video' : 'Voice'}`
        : me?.callConsent === 'off' && partner.callConsent === 'off'
          ? 'Calls off (default)'
          : 'Waiting for mutual match';

  return (
    <div className="ll-page-enter pb-safe mx-auto max-w-[1120px] space-y-6 px-5 pb-24 pt-7">
      {/* Editable Room Header with subtle radial rose glow & one-shot gold shimmer */}
      <div className="ll-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
              <span>Private room</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Expires ~{hoursLeft}h</span>
              {room.isLocked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--primary)' }}>
                    <Lock className="h-3 w-3" /> Locked
                  </span>
                </>
              )}
            </div>

            {isHost && editingName ? (
              <form onSubmit={handleRenameSubmit} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  maxLength={44}
                  autoFocus
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--primary)',
                    color: 'var(--text)',
                  }}
                  className="min-h-[44px] rounded-xl border px-3.5 font-display text-2xl focus:outline-none"
                />
                <HeartPulse>
                  <button
                    type="submit"
                    style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                    className="ll-press min-h-[44px] rounded-xl px-4 text-xs font-semibold"
                  >
                    Save
                  </button>
                </HeartPulse>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameDraft(room.name);
                  }}
                  className="min-h-[44px] px-3 text-xs"
                  style={{ color: 'var(--text-2)' }}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="ll-room-glow flex items-center gap-2.5">
                <h1 className="relative z-10 font-display text-3xl sm:text-4xl" style={{ color: 'var(--text)' }}>
                  <ShimmerSweep triggerKey={renameShimmerKey}>{room.name}</ShimmerSweep>
                </h1>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(room.name);
                      setEditingName(true);
                    }}
                    aria-label="Rename room"
                    style={{ color: 'var(--text-2)' }}
                    className="relative z-10 flex h-11 w-11 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
                className="rounded-xl border px-3.5 py-2 font-mono text-sm font-medium tracking-widest"
              >
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => copyText(room.code, 'code')}
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                className="ll-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--success)' }} /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? 'Copied' : 'Copy code'}
              </button>
              <button
                type="button"
                onClick={() => copyText(inviteUrl, 'link')}
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                className="ll-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--success)' }} /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedLink ? 'Link copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={() => setShowQr((s) => !s)}
                style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
                className="min-h-[44px] rounded-xl border px-3.5 text-xs"
              >
                {showQr ? 'Hide QR' : 'Show QR'}
              </button>
            </div>
          </div>

          {showQr && inviteUrl && (
            <div
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--qr-bg)' }}
              className="flex flex-col items-center gap-2 rounded-2xl border p-4"
            >
              <QRCodeSVG
                value={inviteUrl}
                size={108}
                bgColor="var(--qr-bg)"
                fgColor="var(--qr-fg)"
              />
              <span className="text-[11px] font-medium" style={{ color: 'var(--qr-caption)' }}>
                Scan to join {room.code}
              </span>
            </div>
          )}
        </div>

        {isHost && (
          <div
            className="mt-6 flex flex-wrap items-center gap-3 border-t pt-4 text-xs"
            style={{ borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => onToggleLock(!room.isLocked)}
              style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5"
            >
              {room.isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {room.isLocked ? 'Unlock' : 'Lock room'}
            </button>
            <button
              type="button"
              onClick={onRegenerateCode}
              style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New code
            </button>
            <button
              type="button"
              onClick={onEndRoom}
              style={{ color: 'var(--primary)' }}
              className="ml-auto min-h-[44px] rounded-xl px-3.5 font-medium"
            >
              End room
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Presence Avatars + Mood Check-in */}
        <div className="ll-card rounded-3xl p-6">
          <h2 className="font-display text-xl" style={{ color: 'var(--text)' }}>
            Who’s here
          </h2>
          <div className="mt-4 space-y-3">
            {room.players.map((p) => {
              const moodMeta = MOODS.find((m) => m.id === p.mood);
              const initial = (p.name || 'P').trim().charAt(0).toUpperCase();
              return (
                <div
                  key={p.id}
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                  className="flex items-center justify-between rounded-2xl border px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-base font-semibold"
                      style={{
                        backgroundColor: p.id === playerId ? 'var(--primary-soft)' : 'var(--accent-soft)',
                        color: p.id === playerId ? 'var(--primary)' : 'var(--accent)',
                      }}
                    >
                      {initial}
                      <span
                        className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2"
                        style={{
                          backgroundColor: p.connected ? 'var(--success)' : 'var(--text-2)',
                          borderColor: 'var(--surface-2)',
                        }}
                        aria-hidden="true"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                        {p.name}
                        {p.id === playerId ? ' (you)' : ''}
                        {p.isHost ? ' · Host' : ''}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-2)' }}>
                        {p.connected ? 'Connected' : 'Reconnecting…'}
                        {moodMeta ? ` · ${moodMeta.emoji} ${moodMeta.label}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs" style={{ color: 'var(--text-2)' }}>
                    {p.callConsent === 'off' ? 'Call off' : p.callConsent === 'audio' ? 'Voice OK' : 'Video OK'}
                  </span>
                </div>
              );
            })}

            {!partner && (
              <div
                style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
                className="rounded-2xl border border-dashed px-4 py-5 text-center text-xs"
              >
                Waiting for your partner to join with{' '}
                <span className="font-mono font-semibold" style={{ color: 'var(--accent)' }}>
                  {room.code}
                </span>
              </div>
            )}
          </div>

          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <p className="mb-2 text-xs" style={{ color: 'var(--text-2)' }}>
              Quick mood check-in
            </p>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const active = me?.mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onSetMood(m.id);
                    }}
                    style={{
                      borderColor: active ? 'var(--primary)' : 'var(--border)',
                      backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                      color: 'var(--text)',
                    }}
                    className="ll-chip ll-press min-h-[40px] rounded-xl border px-3 text-xs"
                  >
                    {m.emoji} {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Game, Intensity & Call Consent */}
        <div className="ll-card flex flex-col justify-between rounded-3xl p-6">
          <div className="space-y-4">
            <h2 className="font-display text-xl" style={{ color: 'var(--text)' }}>
              Tonight’s setup
            </h2>

            <button
              type="button"
              onClick={onGoToGames}
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              className="ll-press flex min-h-[64px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left"
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--text-2)' }}>Selected game</p>
                <p className="font-display text-lg" style={{ color: 'var(--text)' }}>
                  {selectedPack.title}
                </p>
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--primary)' }}>Change</span>
            </button>

            <button
              type="button"
              onClick={onGoToIntensity}
              style={{
                backgroundColor: needsIntensityConfirm ? 'var(--accent-soft)' : 'var(--surface-2)',
                borderColor: needsIntensityConfirm ? 'var(--accent)' : 'var(--border)',
              }}
              className={`ll-press flex min-h-[64px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left ${
                needsIntensityConfirm ? 'll-soft-pulse' : ''
              }`}
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--text-2)' }}>Intensity &amp; consent</p>
                <p className="font-display text-lg" style={{ color: 'var(--text)' }}>
                  {needsIntensityConfirm
                    ? `Confirm ${INTENSITY_MAP[room.intensityProposal!.intensity].shortLabel}`
                    : confirmedInt
                      ? confirmedInt.label
                      : 'Choose together'}
                </p>
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {needsIntensityConfirm ? 'Review' : 'Change'}
              </span>
            </button>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                <span>Call consent</span>
                <span className="font-medium" style={{ color: 'var(--accent)' }}>
                  {callConsentStatus}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'off' as CallPreference, label: 'Off', icon: VolumeX },
                  { id: 'audio' as CallPreference, label: 'Voice', icon: Phone },
                  { id: 'video' as CallPreference, label: 'Video', icon: Video },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = me?.callConsent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onSetCallConsent(opt.id);
                      }}
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--text)' : 'var(--text-2)',
                      }}
                      className="ll-chip ll-press inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-medium"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <HeartPulse className="w-full">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  if (bothReadyToPlay) onStartGame();
                  else onGoToIntensity();
                }}
                style={{
                  backgroundColor: bothReadyToPlay ? 'var(--primary)' : 'var(--plum)',
                  color: bothReadyToPlay ? 'var(--on-primary)' : 'var(--on-plum)',
                }}
                className="ll-press flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                {bothReadyToPlay
                  ? `Start ${selectedPack.title}`
                  : needsIntensityConfirm
                    ? 'Confirm Intensity to Play'
                    : 'Pick & Confirm Intensity'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </HeartPulse>
            <button
              type="button"
              onClick={onOpenSafety}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 text-xs"
              style={{ color: 'var(--text-2)' }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Safety, 18+ gate &amp; pause guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Game Picker (40ms staggered card entry)                                   */
/* ------------------------------------------------------------------------- */
export function GamePickerContent({
  selectedGame,
  onSelect,
  onConfirm,
  showBackHeader = false,
  onBack,
}: {
  selectedGame: GameId;
  onSelect: (gameId: GameId) => void;
  onConfirm: () => void;
  showBackHeader?: boolean;
  onBack?: () => void;
}) {
  return (
    <div className="space-y-5">
      {showBackHeader && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mb-1 inline-flex min-h-[44px] items-center gap-1.5 text-xs"
                style={{ color: 'var(--text-2)' }}
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Lobby
              </button>
            )}
            <h1 className="font-display text-3xl" style={{ color: 'var(--text)' }}>
              Choose a game
            </h1>
          </div>
          <HeartPulse>
            <button
              type="button"
              onClick={onConfirm}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 text-sm font-semibold"
            >
              Next: Intensity <ArrowRight className="h-4 w-4" />
            </button>
          </HeartPulse>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CONTENT_PACKS.map((pack, index) => {
          const active = selectedGame === pack.game;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSelect(pack.game);
              }}
              style={{
                animationDelay: `${index * 40}ms`,
                borderColor: active ? 'var(--primary)' : 'var(--border)',
              }}
              className="ll-card ll-card-hover ll-stagger-in ll-press group flex flex-col overflow-hidden rounded-3xl text-left"
            >
              <DeckCover pack={pack} className="aspect-[16/10]" />
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--accent)' }}>
                    {pack.isMvp ? 'Core deck' : 'Bonus deck'}
                  </span>
                  {active && (
                    <span className="font-semibold" style={{ color: 'var(--primary)' }}>
                      Selected
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-lg" style={{ color: 'var(--text)' }}>
                  {pack.title}
                </h3>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
                  {pack.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {!showBackHeader && (
        <HeartPulse className="w-full">
          <button
            type="button"
            onClick={onConfirm}
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            className="ll-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold"
          >
            Continue to Intensity <ArrowRight className="h-4 w-4" />
          </button>
        </HeartPulse>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Intensity Picker (segmented control + soft pulse + dual 18+ gate)         */
/* ------------------------------------------------------------------------- */
export function IntensityPickerContent({
  room,
  playerId,
  onPropose,
  onConfirm,
  onDecline,
  onStartGame,
}: {
  room: RoomState;
  playerId: string;
  onPropose: (intensity: IntensityId, ageConfirmed18: boolean) => void;
  onConfirm: (intensity: IntensityId, ageConfirmed18: boolean) => void;
  onDecline: () => void;
  onStartGame: () => void;
}) {
  const [selected, setSelected] = useState<IntensityId>(
    room.intensityProposal?.intensity ?? room.confirmedIntensity ?? 'sweet_funny'
  );
  const [age18Checked, setAge18Checked] = useState(
    Boolean(room.players.find((p) => p.id === playerId)?.ageConfirmed18)
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const proposal = room.intensityProposal;
  const partner = room.players.find((p) => p.id !== playerId);
  const iConfirmed = Boolean(proposal && proposal.acceptedPlayerIds.includes(playerId));
  const partnerConfirmed = Boolean(!partner || (proposal && proposal.acceptedPlayerIds.includes(partner.id)));

  const handlePropose = () => {
    if (selected === 'intimate_18' && !age18Checked) {
      setLocalError('Confirm 18+ before proposing Intimate / Spicy prompts.');
      return;
    }
    triggerHaptic('light');
    setLocalError(null);
    onPropose(selected, age18Checked);
  };

  const handleConfirm = () => {
    if (!proposal) return;
    if (proposal.intensity === 'intimate_18' && !age18Checked) {
      setLocalError('Check the 18+ box to unlock Intimate prompts.');
      return;
    }
    triggerHaptic('heavy');
    setLocalError(null);
    onConfirm(proposal.intensity, age18Checked);
  };

  const selectedMeta = INTENSITY_MAP[selected];

  return (
    <div className="space-y-5">
      <p className="text-sm" style={{ color: 'var(--text-2)' }}>
        One partner proposes; the other confirms. Switch moods or pause anytime with zero pressure.
      </p>

      {proposal && !iConfirmed && (
        <div
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          className="ll-soft-pulse rounded-2xl border p-5"
        >
          <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            {proposal.proposedByName} proposed
          </p>
          <p className="mt-1 font-display text-2xl" style={{ color: 'var(--text)' }}>
            {INTENSITY_MAP[proposal.intensity].label}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-2)' }}>
            {INTENSITY_MAP[proposal.intensity].consentPrompt}
          </p>

          {proposal.intensity === 'intimate_18' && (
            <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs" style={{ color: 'var(--text)' }}>
              <input
                type="checkbox"
                checked={age18Checked}
                onChange={(e) => setAge18Checked(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[var(--primary)]"
              />
              <span>I confirm I am 18+ and comfortable with Intimate prompts.</span>
            </label>
          )}

          <div className="mt-4 flex flex-wrap gap-2.5">
            <HeartPulse>
              <button
                type="button"
                onClick={handleConfirm}
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                className="ll-press min-h-[44px] rounded-xl px-5 text-xs font-semibold"
              >
                Agree &amp; Confirm
              </button>
            </HeartPulse>
            <button
              type="button"
              onClick={onDecline}
              style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
              className="min-h-[44px] rounded-xl border px-4 text-xs"
            >
              Pick lighter
            </button>
          </div>
        </div>
      )}

      {proposal && iConfirmed && !partnerConfirmed && (
        <div
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--surface-2)', color: 'var(--text)' }}
          className="ll-soft-pulse rounded-2xl border p-4 text-xs"
        >
          Waiting for {partner?.name} to confirm <strong>{INTENSITY_MAP[proposal.intensity].label}</strong>. No rush!
        </div>
      )}

      {/* Segmented Control */}
      <div
        role="tablist"
        aria-label="Choose intensity"
        className="grid grid-cols-2 gap-1 rounded-2xl border p-1 sm:grid-cols-4"
        style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
      >
        {INTENSITIES.map((item) => {
          const active = selected === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                triggerHaptic('light');
                setSelected(item.id);
                setLocalError(null);
              }}
              style={{
                backgroundColor: active ? 'var(--primary)' : 'transparent',
                color: active ? 'var(--on-primary)' : 'var(--text-2)',
              }}
              className="ll-chip ll-press min-h-[44px] rounded-xl px-2 text-xs font-semibold"
            >
              {item.shortLabel}
              {item.requires18PlusGate ? ' 18+' : ''}
            </button>
          );
        })}
      </div>

      {/* Selected intensity detail summary */}
      <div
        className="rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xl" style={{ color: 'var(--text)' }}>
            {selectedMeta.label}
          </span>
          {selectedMeta.requires18PlusGate && (
            <span className="text-xs font-semibold" style={{ color: 'var(--primary)' }}>
              18+ Dual Consent
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {selectedMeta.summary}
        </p>
      </div>

      {selected === 'intimate_18' && (
        <label
          style={{
            borderColor: 'var(--primary)',
            backgroundColor: 'var(--primary-soft)',
            color: 'var(--text)',
          }}
          className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border p-4 text-xs"
        >
          <input
            type="checkbox"
            checked={age18Checked}
            onChange={(e) => setAge18Checked(e.target.checked)}
            className="mt-0.5 h-5 w-5 accent-[var(--primary)]"
          />
          <span>
            <ShieldAlert className="mr-1 inline h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
            I confirm I am 18+. Both partners must separately confirm before Intimate prompts appear.
          </span>
        </label>
      )}

      {localError && (
        <p
          role="alert"
          style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
          className="rounded-xl px-4 py-2.5 text-xs"
        >
          {localError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          onClick={handlePropose}
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--text)',
          }}
          className="ll-press min-h-[48px] rounded-xl border px-5 text-xs font-semibold"
        >
          Propose {selectedMeta.shortLabel}
        </button>

        <HeartPulse>
          <button
            type="button"
            onClick={onStartGame}
            disabled={!room.confirmedIntensity}
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            className="ll-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-6 text-sm font-semibold disabled:opacity-45"
          >
            {room.activeSession ? 'Back to Game' : `Start ${PACK_MAP[room.selectedGame].title}`}
            <ArrowRight className="h-4 w-4" />
          </button>
        </HeartPulse>
      </div>
    </div>
  );
}
