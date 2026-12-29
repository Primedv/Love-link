/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  LogOut,
  MessageCircle,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { CustomPromptModal, JournalDrawer, WhisperDrawer } from './components/Drawers.tsx';
import { GameplayView } from './components/GameplayView.tsx';
import { AuthScreen, HomeScreen, OnboardingScreen } from './components/IntroScreens.tsx';
import {
  GamePickerContent,
  IntensityPickerContent,
  LobbyScreen,
} from './components/LobbyAndPickers.tsx';
import {
  BottomSheet,
  OfflineBanner,
  SkeletonCard,
} from './components/MotionUI.tsx';
import {
  RecapScreen,
  SafetyScreen,
  SettingsContent,
  SettingsScreen,
} from './components/RecapAndUtilityScreens.tsx';
import { CreateRoomScreen, JoinRoomScreen } from './components/RoomSetupScreens.tsx';
import { VoiceVideoDock } from './components/VoiceVideoDock.tsx';
import { useRoomSocket } from './hooks/useHideawaySocket.ts';
import { useWebRTCCall } from './hooks/useWebRTCCall.ts';
import {
  bumpStreak,
  DEFAULT_PREFS,
  loadPreferences,
  recordRecentRoom,
  savePreferences,
  triggerHaptic,
  type UserPreferences,
} from './lib/preferences.ts';
import { playCardFlip, playPartnerJoin, playRevealChord, playSoftPop } from './lib/sounds.ts';
import { FloatingHearts } from './motion/index.ts';
import { PACK_MAP } from './shared/decks.ts';
import type {
  AppScreen,
  JournalEntry,
  ReactionEvent,
  ReactionId,
  RecapData,
} from './shared/types.ts';
import { useTheme } from './theme/ThemeProvider.tsx';

const JOURNAL_KEY = 'love_link_journal_v1';

const REACTION_EMOJIS: Record<ReactionId, string> = {
  heart: '❤️',
  laugh: '😂',
  blush: '😳',
  hug: '🥹',
  spark: '✨',
  flame: '🔥',
};

export default function App() {
  const {
    isDark,
    themeMode,
    setThemeMode,
    highContrast,
    setHighContrast,
    fontScale,
    setFontScale,
    motionMode,
    setMotionMode,
    isReducedMotion,
  } = useTheme();

  const [prefs, setPrefs] = useState<UserPreferences>(() => ({
    ...loadPreferences(),
    themeMode,
    highContrast,
    fontScale,
    motionMode,
    reduceMotion: motionMode === 'reduced',
  }));
  const [localJournal, setLocalJournal] = useState<JournalEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem(JOURNAL_KEY);
      return raw ? (JSON.parse(raw) as JournalEntry[]) : [];
    } catch {
      return [];
    }
  });

  const deepLinkCode = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || params.get('hideaway') || '').toUpperCase();
    } catch {
      return '';
    }
  })();

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (!prefs.onboardingDone && !deepLinkCode) return 'onboarding';
    if (!prefs.guestName) return 'auth';
    if (deepLinkCode) return 'join-room';
    return 'home';
  });
  const [joinPrefillCode, setJoinPrefillCode] = useState(deepLinkCode);
  const [prevScreen, setPrevScreen] = useState<AppScreen>('home');
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);
  const [revealBurstId, setRevealBurstId] = useState(0);
  const [renameShimmerKey, setRenameShimmerKey] = useState(0);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [startingGame, setStartingGame] = useState(false);
  const [unreadWhispers, setUnreadWhispers] = useState(0);
  const [whisperOpen, setWhisperOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [gameSheetOpen, setGameSheetOpen] = useState(false);
  const [intensitySheetOpen, setIntensitySheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    savePreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(localJournal));
    } catch {
      // ignore
    }
  }, [localJournal]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      if (patch.themeMode !== undefined) setThemeMode(patch.themeMode);
      if (patch.highContrast !== undefined) setHighContrast(patch.highContrast);
      if (patch.fontScale !== undefined) setFontScale(patch.fontScale);
      if (patch.motionMode !== undefined) setMotionMode(patch.motionMode);
      setPrefs((prev) => ({ ...prev, ...patch }));
    },
    [setFontScale, setHighContrast, setMotionMode, setThemeMode]
  );

  const rtcHandlerRef = useRef<
    ((
      fromPlayerId: string,
      signalType:
        | 'offer'
        | 'answer'
        | 'ice-candidate'
        | 'call-request'
        | 'call-accept'
        | 'call-decline'
        | 'call-end'
        | 'media-state',
      payload?: unknown
    ) => void) | null
  >(null);

  const {
    userId,
    playerId,
    connectionStatus,
    room,
    error,
    setError,
    send,
    setActivePlayerName,
    leaveRoomLocal,
  } = useRoomSocket({
    onRoomCreated: (createdRoom) => {
      playPartnerJoin(prefsRef.current.soundEnabled);
      setPrefs((prev) =>
        recordRecentRoom(prev, {
          code: createdRoom.code,
          name: createdRoom.name,
          gameTitle: PACK_MAP[createdRoom.selectedGame]?.title ?? 'Couple Questions',
        })
      );
      setScreen('lobby');
    },
    onPlayerJoined: (r, joinedPid, joinedName) => {
      playPartnerJoin(prefsRef.current.soundEnabled);
      if (joinedPid === `pl-${userId}`) {
        setPrefs((prev) =>
          recordRecentRoom(prev, {
            code: r.code,
            name: r.name,
            gameTitle: PACK_MAP[r.selectedGame]?.title ?? 'Couple Questions',
          })
        );
        setScreen(r.activeSession ? 'gameplay' : 'lobby');
      } else {
        showToast(`${joinedName} joined your room`);
      }
    },
    onRoomRenamed: (name) => {
      setRenameShimmerKey((k) => k + 1);
      showToast(`Room renamed to “${name}”`);
    },
    onGameStarted: () => {
      playCardFlip(prefsRef.current.soundEnabled);
      setStartingGame(false);
      setGameSheetOpen(false);
      setIntensitySheetOpen(false);
      setScreen('gameplay');
    },
    onIntensitySet: (updatedRoom) => {
      playRevealChord(prefsRef.current.soundEnabled);
      triggerHaptic('heavy');
      showToast(updatedRoom.confirmedIntensity ? 'Intensity confirmed by both' : 'Intensity updated');
    },
    onAnswersRevealed: () => {
      playRevealChord(prefsRef.current.soundEnabled);
      triggerHaptic('medium');
      // Floating hearts ONLY on reveal!
      setRevealBurstId((id) => id + 1);
    },
    onReaction: (event) => {
      playSoftPop(prefsRef.current.soundEnabled);
      setFloatingReactions((prev) => [...prev.slice(-10), event]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== event.id));
      }, 2200);
    },
    onWhisper: (message) => {
      if (message.playerId !== playerId) {
        playSoftPop(prefsRef.current.soundEnabled);
        setUnreadWhispers((c) => c + 1);
      }
    },
    onPaused: (name) => showToast(`${name} paused the game`),
    onResumed: () => showToast('Game resumed'),
    onGameEnded: (data) => {
      setRecap(data);
      setPrefs((p) => bumpStreak(p));
      setScreen('recap');
    },
    onRoomClosed: (reason) => {
      showToast(reason);
      setScreen('home');
    },
    onReportSubmitted: () => {
      setReportSent(true);
      window.setTimeout(() => setReportSent(false), 4000);
    },
    onRtcSignal: (fromPlayerId, signalType, payload) => {
      rtcHandlerRef.current?.(fromPlayerId, signalType, payload);
    },
  });

  useEffect(() => {
    if (!room || room.journal.length === 0) return;
    setLocalJournal((prev) => {
      const ids = new Set(prev.map((j) => j.id));
      const fresh = room.journal.filter((j) => !ids.has(j.id));
      return fresh.length === 0 ? prev : [...fresh, ...prev].slice(0, 100);
    });
  }, [room]);

  const partner = room?.players.find((p) => p.id !== playerId);
  const me = room?.players.find((p) => p.id === playerId);
  const rtc = useWebRTCCall(send, Boolean(partner?.connected));
  rtcHandlerRef.current = rtc.handleRtcSignal;

  const toggleThemeQuick = () =>
    updatePrefs({ themeMode: isDark ? 'light' : 'dark', darkMode: !isDark });

  const openUtility = (target: 'settings' | 'safety') => {
    if (target === 'settings') {
      setSettingsSheetOpen(true);
      return;
    }
    setSettingsSheetOpen(false);
    setPrevScreen(screen);
    setScreen(target);
  };

  const handleLeaveRoom = () => {
    if (rtc.callStatus !== 'idle') rtc.endCall();
    leaveRoomLocal();
    setUnreadWhispers(0);
    setScreen('home');
  };

  const handleDeleteData = () => {
    if (room) {
      send({ type: 'room:end' });
      handleLeaveRoom();
    }
    setLocalJournal([]);
    try {
      window.localStorage.removeItem(JOURNAL_KEY);
    } catch {
      // ignore
    }
    setPrefs((prev) => ({
      ...DEFAULT_PREFS,
      themeMode: prev.themeMode,
      highContrast: prev.highContrast,
      fontScale: prev.fontScale,
      motionMode: prev.motionMode,
      guestName: prev.guestName,
      onboardingDone: true,
    }));
    setSettingsSheetOpen(false);
    setScreen('home');
    showToast('Room closed and local data cleared');
  };

  const handleStartGame = () => {
    setStartingGame(true);
    setIntensitySheetOpen(false);
    send({ type: 'game:start' });
    window.setTimeout(() => setStartingGame(false), 1800);
  };

  const bothConsentedVideo = Boolean(
    me?.callConsent === 'video' && partner?.callConsent === 'video'
  );
  const bothConsentedAudio = Boolean(
    (me?.callConsent === 'audio' || me?.callConsent === 'video') &&
      (partner?.callConsent === 'audio' || partner?.callConsent === 'video')
  );

  return (
    <>
      {/* Subtle 3% grain overlay for Candlelit Night */}
      <div className="grain-overlay" aria-hidden="true" />
      <OfflineBanner status={connectionStatus} />

      {screen === 'onboarding' && (
        <OnboardingScreen
          onComplete={() => {
            updatePrefs({ onboardingDone: true });
            setScreen(prefs.guestName ? (deepLinkCode ? 'join-room' : 'home') : 'auth');
          }}
        />
      )}

      {screen === 'auth' && (
        <AuthScreen
          initialName={prefs.guestName}
          onContinue={(name) => {
            updatePrefs({ guestName: name, onboardingDone: true });
            setActivePlayerName(name);
            setScreen(deepLinkCode ? 'join-room' : 'home');
          }}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          prefs={prefs}
          inRoom={Boolean(room)}
          onUpdate={updatePrefs}
          onOpenSafety={() => openUtility('safety')}
          onDeleteData={handleDeleteData}
          onBack={() => setScreen(prevScreen === 'settings' ? 'home' : prevScreen)}
        />
      )}

      {screen === 'safety' && (
        <SafetyScreen
          partner={partner}
          inRoom={Boolean(room)}
          reportSent={reportSent}
          onReport={({ reason, details, block }) => {
            send({
              type: 'safety:report',
              reportedPlayerId: partner?.id ?? null,
              reason,
              details,
              block,
            });
          }}
          onBack={() => setScreen(prevScreen === 'safety' ? (room ? 'lobby' : 'home') : prevScreen)}
        />
      )}

      {(screen === 'home' ||
        (!room &&
          screen !== 'create-room' &&
          screen !== 'join-room' &&
          screen !== 'recap' &&
          screen !== 'onboarding' &&
          screen !== 'auth' &&
          screen !== 'settings' &&
          screen !== 'safety')) && (
        <>
          <HomeScreen
            prefs={prefs}
            journalCount={localJournal.length}
            connectionStatus={connectionStatus}
            onCreateRoom={() => {
              setError(null);
              setScreen('create-room');
            }}
            onJoinRoom={(prefillCode) => {
              setError(null);
              setJoinPrefillCode(prefillCode ?? '');
              setScreen('join-room');
            }}
            onOpenSettings={() => setSettingsSheetOpen(true)}
            onOpenSafety={() => openUtility('safety')}
            onOpenJournal={() => setJournalOpen(true)}
            onToggleTheme={toggleThemeQuick}
            onChangeName={() => setScreen('auth')}
          />
          <JournalDrawer
            open={journalOpen}
            onClose={() => setJournalOpen(false)}
            entries={localJournal}
            onRemove={(id) => setLocalJournal((prev) => prev.filter((j) => j.id !== id))}
          />
        </>
      )}

      {screen === 'create-room' && (
        <CreateRoomScreen
          connectionStatus={connectionStatus}
          serverError={error?.message ?? null}
          onClearError={() => setError(null)}
          onBack={() => setScreen('home')}
          onCreate={({ roomName, gameId, intensity, callPreference, ageConfirmed18 }) => {
            const name = prefs.guestName || 'Player 1';
            setActivePlayerName(name);
            send({
              type: 'room:create',
              userId,
              name,
              roomName,
              gameId,
              intensity,
              callPreference,
              ageConfirmed18,
            });
          }}
        />
      )}

      {screen === 'join-room' && (
        <JoinRoomScreen
          key={joinPrefillCode}
          initialCode={joinPrefillCode}
          connectionStatus={connectionStatus}
          serverError={error?.message ?? null}
          onClearError={() => setError(null)}
          onBack={() => setScreen('home')}
          onJoin={(code) => {
            const name = prefs.guestName || 'Player 2';
            setActivePlayerName(name);
            send({ type: 'room:join', userId, name, code });
          }}
        />
      )}

      {screen === 'recap' && recap && (
        <div className="ll-backdrop min-h-screen">
          <RecapScreen
            recap={recap}
            streakCount={prefs.streakCount}
            onSaveToJournal={
              room
                ? () => {
                    send({ type: 'journal:save_current' });
                    showToast('Saved to Shared Journal');
                  }
                : undefined
            }
            onPlayAnother={() => {
              if (room) {
                setScreen('lobby');
                setGameSheetOpen(true);
              } else {
                setScreen('create-room');
              }
            }}
            onBackToLobby={() => setScreen(room ? 'lobby' : 'home')}
            onGoHome={() => setScreen('home')}
          />
        </div>
      )}

      {/* Inside Live Room Shell */}
      {room &&
        (screen === 'lobby' ||
          screen === 'gameplay' ||
          screen === 'game-picker' ||
          screen === 'intensity-picker') && (
          <div className="ll-backdrop relative min-h-screen">
            {/* Reveal-only floating hearts (3-6 particles, disabled in reduced motion) */}
            <FloatingHearts triggerId={revealBurstId} count={5} />

            {/* User-sent emoji reactions */}
            {!isReducedMotion && (
              <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center overflow-hidden">
                {floatingReactions.map((ev, idx) => {
                  const emoji = REACTION_EMOJIS[ev.reaction] ?? '❤️';
                  const offsetX = ((idx % 5) - 2) * 38;
                  return (
                    <div
                      key={ev.id}
                      style={
                        {
                          transform: `translate3d(${offsetX}px, 0, 0)`,
                          '--drift-x': `${offsetX * 0.65}px`,
                        } as React.CSSProperties
                      }
                      className="ll-float-heart absolute bottom-0 flex flex-col items-center gap-1"
                    >
                      <span className="text-3xl" aria-hidden="true">
                        {emoji}
                      </span>
                      <span className="text-[11px] font-medium" style={{ color: 'var(--text)' }}>
                        {ev.playerName}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Room Header */}
            <header
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              className="pt-safe sticky top-0 z-30 border-b backdrop-blur-md"
            >
              <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2.5 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen(screen === 'lobby' ? 'home' : 'lobby')}
                    className="min-h-[44px] truncate font-display text-lg sm:text-xl"
                    style={{ color: 'var(--text)' }}
                  >
                    {room.name}
                  </button>
                  <span className="hidden font-mono text-xs sm:inline" style={{ color: 'var(--accent)' }}>
                    {room.code}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <VoiceVideoDock
                    partnerName={partner?.name ?? null}
                    partnerConnected={Boolean(partner?.connected)}
                    bothConsentedAudio={bothConsentedAudio}
                    bothConsentedVideo={bothConsentedVideo}
                    isInputFocused={isInputFocused}
                    callStatus={rtc.callStatus}
                    callMode={rtc.callMode}
                    isMuted={rtc.isMuted}
                    isCameraOff={rtc.isCameraOff}
                    speakerOn={rtc.speakerOn}
                    remoteHasVideo={rtc.remoteHasVideo}
                    incomingCall={rtc.incomingCall}
                    callError={rtc.callError}
                    onDismissError={() => rtc.setCallError(null)}
                    onConsentNeeded={(mode) =>
                      showToast(
                        `Both partners must accept ${mode === 'video' ? 'Video' : 'Voice'} consent in the Lobby first.`
                      )
                    }
                    localVideoRef={rtc.localVideoRef}
                    remoteVideoRef={rtc.remoteVideoRef}
                    remoteAudioRef={rtc.remoteAudioRef}
                    onStartCall={rtc.startCall}
                    onAcceptCall={rtc.acceptIncomingCall}
                    onDeclineCall={rtc.declineIncomingCall}
                    onEndCall={rtc.endCall}
                    onToggleMute={rtc.toggleMute}
                    onToggleCamera={rtc.toggleCamera}
                    onToggleSpeaker={rtc.toggleSpeaker}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setWhisperOpen(true);
                      setUnreadWhispers(0);
                    }}
                    aria-label="Whisper chat"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium"
                  >
                    <MessageCircle className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                    {unreadWhispers > 0 ? unreadWhispers : ''}
                  </button>

                  <button
                    type="button"
                    onClick={() => setJournalOpen(true)}
                    aria-label="Shared journal"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border"
                  >
                    <Bookmark className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsSheetOpen(true)}
                    aria-label="Settings"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border"
                  >
                    <Settings className="h-4 w-4" style={{ color: 'var(--text-2)' }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => openUtility('safety')}
                    aria-label="Safety"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    className="hidden h-11 w-11 items-center justify-center rounded-xl border sm:flex"
                  >
                    <ShieldCheck className="h-4 w-4" style={{ color: 'var(--plum)' }} />
                  </button>

                  <button
                    type="button"
                    onClick={toggleThemeQuick}
                    aria-label="Switch theme"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    className="hidden h-11 w-11 items-center justify-center rounded-xl border sm:flex"
                  >
                    {isDark ? (
                      <Sun className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Moon className="h-4 w-4" style={{ color: 'var(--plum)' }} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleLeaveRoom}
                    aria-label="Leave room"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--primary)' }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </header>

            {error && (
              <div
                role="alert"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                className="mx-auto mt-4 max-w-xl rounded-xl px-4 py-2.5 text-center text-xs"
              >
                {error.message}
              </div>
            )}

            {connectionStatus === 'reconnecting' ? (
              <div className="px-5 pt-10">
                <SkeletonCard label="Reconnecting to your round…" />
              </div>
            ) : startingGame ? (
              <div className="px-5 pt-10">
                <SkeletonCard label="Shuffling your deck…" />
              </div>
            ) : screen === 'lobby' ? (
              <LobbyScreen
                room={room}
                playerId={playerId}
                renameShimmerKey={renameShimmerKey}
                onRename={(name) => send({ type: 'room:rename', name })}
                onToggleLock={(locked) => send({ type: 'room:toggle_lock', locked })}
                onRegenerateCode={() => send({ type: 'room:regenerate_code' })}
                onEndRoom={() => send({ type: 'room:end' })}
                onSetMood={(mood) => send({ type: 'room:set_mood', mood })}
                onSetCallConsent={(preference) => send({ type: 'call:set_consent', preference })}
                onGoToGames={() => setGameSheetOpen(true)}
                onGoToIntensity={() => setIntensitySheetOpen(true)}
                onStartGame={handleStartGame}
                onOpenSafety={() => openUtility('safety')}
              />
            ) : screen === 'gameplay' ? (
              <GameplayView
                room={room}
                playerId={playerId}
                onInputFocusChange={setIsInputFocused}
                onSubmit={(value) => send({ type: 'round:submit', value })}
                onRevealNow={() => send({ type: 'round:reveal_now' })}
                onPickTod={(choice) => {
                  playCardFlip(prefs.soundEnabled);
                  send({ type: 'round:pick_tod', choice });
                }}
                onCompleteDare={() => send({ type: 'round:complete_dare' })}
                onSkip={() => send({ type: 'round:skip' })}
                onPass={() => send({ type: 'round:pass' })}
                onNext={() => {
                  playCardFlip(prefs.soundEnabled);
                  send({ type: 'round:next' });
                }}
                onChangeTurn={() => send({ type: 'round:change_turn' })}
                onTypingChange={(isTyping) => send({ type: 'typing:set', isTyping })}
                onPause={(reason) => send({ type: 'safety:pause', reason })}
                onResume={() => send({ type: 'safety:resume' })}
                onToggleNoRush={(noRushMode, turnTimerSec) =>
                  send({ type: 'room:set_timer', noRushMode, turnTimerSec })
                }
                onSaveJournal={() => {
                  send({ type: 'journal:save_current' });
                  showToast('Saved to Shared Journal');
                }}
                onSendReaction={(reaction) => send({ type: 'reaction:send', reaction })}
                onChangeIntensity={() => setIntensitySheetOpen(true)}
                onEndGame={() => send({ type: 'game:end' })}
                onOpenCustom={() => setCustomOpen(true)}
              />
            ) : null}

            {/* Bottom Sheets for Game Picker & Intensity Picker */}
            <BottomSheet
              open={gameSheetOpen}
              onClose={() => setGameSheetOpen(false)}
              title="Choose a game"
            >
              <GamePickerContent
                selectedGame={room.selectedGame}
                onSelect={(gameId) => send({ type: 'game:select', gameId })}
                onConfirm={() => {
                  setGameSheetOpen(false);
                  setIntensitySheetOpen(true);
                }}
              />
            </BottomSheet>

            <BottomSheet
              open={intensitySheetOpen}
              onClose={() => setIntensitySheetOpen(false)}
              title="Intensity & consent"
            >
              <IntensityPickerContent
                room={room}
                playerId={playerId}
                onPropose={(intensity, ageConfirmed18) =>
                  send({ type: 'intensity:propose', intensity, ageConfirmed18 })
                }
                onConfirm={(intensity, ageConfirmed18) =>
                  send({ type: 'intensity:confirm', intensity, ageConfirmed18 })
                }
                onDecline={() => send({ type: 'intensity:decline' })}
                onStartGame={() => {
                  if (!room.activeSession) handleStartGame();
                  else setIntensitySheetOpen(false);
                }}
              />
            </BottomSheet>

            <WhisperDrawer
              open={whisperOpen}
              onClose={() => setWhisperOpen(false)}
              whispers={room.whispers}
              playerId={playerId}
              onSend={(text) => send({ type: 'whisper:send', text })}
            />

            <JournalDrawer
              open={journalOpen}
              onClose={() => setJournalOpen(false)}
              entries={room.journal.length > 0 ? room.journal : localJournal}
              onRemove={(id) => {
                send({ type: 'journal:remove', id });
                setLocalJournal((prev) => prev.filter((j) => j.id !== id));
              }}
            />

            <CustomPromptModal
              open={customOpen}
              onClose={() => setCustomOpen(false)}
              defaultGame={room.selectedGame}
              defaultIntensity={room.confirmedIntensity ?? 'sweet_funny'}
              onAdd={(payload) => {
                send({ type: 'content:add_custom', ...payload });
                showToast('Custom card added');
              }}
            />
          </div>
        )}

      {/* Global Bottom Sheet for Settings */}
      <BottomSheet
        open={settingsSheetOpen}
        onClose={() => setSettingsSheetOpen(false)}
        title="Settings"
      >
        <SettingsContent
          prefs={prefs}
          inRoom={Boolean(room)}
          onUpdate={updatePrefs}
          onOpenSafety={() => {
            setSettingsSheetOpen(false);
            openUtility('safety');
          }}
          onDeleteData={handleDeleteData}
        />
      </BottomSheet>

      {toast && (
        <div
          role="status"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="ll-page-enter fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-xl border px-4 py-2 text-xs font-medium"
        >
          {toast}
        </div>
      )}
    </>
  );
}
