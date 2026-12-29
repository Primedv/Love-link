export type GameId =
  | 'couple-questions'
  | 'truth-or-dare'
  | 'never-have-i-ever'
  | 'would-you-rather'
  | 'memory-lane'
  | 'date-night-roulette'
  | 'love-language-quiz';

export type IntensityId = 'sweet_funny' | 'flirty' | 'deep_vulnerable' | 'intimate_18';

export type AgeRating = 'all' | '18+';

export type ReactionId = 'heart' | 'laugh' | 'blush' | 'hug' | 'spark' | 'flame';

export type TruthOrDareChoice = 'truth' | 'dare';

export type CallPreference = 'off' | 'audio' | 'video';

export type MoodId = 'cozy' | 'playful' | 'missing_you' | 'curious' | 'tired' | 'romantic';

export type AppScreen =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'home'
  | 'create-room'
  | 'join-room'
  | 'lobby'
  | 'game-picker'
  | 'intensity-picker'
  | 'gameplay'
  | 'recap'
  | 'settings'
  | 'safety';

export interface ContentPack {
  id: string;
  title: string;
  game: GameId;
  description: string;
  isMvp: boolean;
  isPremium?: boolean;
  coverImage?: string;
  howToPlay: string;
  style:
    | 'open-answer'
    | 'truth-dare'
    | 'binary-reveal'
    | 'either-or'
    | 'memory-prompt'
    | 'roulette'
    | 'quiz';
}

export interface ContentItem {
  id: string;
  game: GameId;
  intensity: IntensityId;
  age_rating: AgeRating;
  text: string;
  tags: string[];
  long_distance_safe: boolean;
  consent_note?: string;
  kind?: TruthOrDareChoice;
  optionA?: string;
  optionB?: string;
  /** Used by Love Language Quiz */
  options?: Array<{ label: string; category: string }>;
}

export interface IntensityMeta {
  id: IntensityId;
  label: string;
  shortLabel: string;
  ageRating: AgeRating;
  summary: string;
  requires18PlusGate: boolean;
  consentPrompt: string;
}

export interface MoodMeta {
  id: MoodId;
  label: string;
  emoji: string;
}

export interface UserProfile {
  id: string;
  name: string;
  isGuest: boolean;
  createdAt: number;
}

export interface RoomPlayer {
  id: string;
  userId: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  lastSeenAt: number;
  mood: MoodId | null;
  ageConfirmed18: boolean;
  callConsent: CallPreference;
  callActiveMode: CallPreference;
  isMuted: boolean;
  isCameraOff: boolean;
  isTyping: boolean;
  score: number;
  hasConfirmedIntensity: boolean;
}

export interface RoundAnswer {
  playerId: string;
  playerName: string;
  value: string;
  submittedAt: number;
}

export interface RoundRecord {
  id: string;
  sessionId: string;
  roundNumber: number;
  item: ContentItem;
  turnPlayerId: string | null;
  truthOrDareChoice: TruthOrDareChoice | null;
  status: 'active' | 'revealed' | 'skipped' | 'passed' | 'completed';
  answers: Record<string, RoundAnswer>;
  startedAt: number;
  endedAt?: number;
  durationSec: number; // 0 = No-Rush Mode
}

export interface GameSession {
  id: string;
  roomId: string;
  game: GameId;
  intensity: IntensityId;
  startedAt: number;
  endedAt?: number;
  roundsPlayed: number;
  skippedCount: number;
  passedCount: number;
  completedDares: number;
  matches: number;
  comparableRounds: number;
  haveOverlap: number;
  loveLanguageCounts: Record<string, Record<string, number>>;
}

export interface JournalEntry {
  id: string;
  roomId: string;
  roomName: string;
  game: GameId;
  gameTitle: string;
  intensity: IntensityId;
  promptText: string;
  answers: Array<{ playerName: string; value: string }>;
  savedBy: string;
  savedAt: number;
}

export interface ReactionEvent {
  id: string;
  roomId: string;
  playerId: string;
  playerName: string;
  reaction: ReactionId;
  sentAt: number;
}

export interface WhisperMessage {
  id: string;
  roomId: string;
  playerId: string;
  playerName: string;
  text: string;
  sentAt: number;
}

export interface SafetyReport {
  id: string;
  roomId: string;
  reporterId: string;
  reportedPlayerId: string | null;
  reason: string;
  details: string;
  createdAt: number;
}

export interface IntensityProposal {
  proposedByPlayerId: string;
  proposedByName: string;
  intensity: IntensityId;
  proposedAt: number;
  acceptedPlayerIds: string[];
  age18ConfirmedPlayerIds: string[];
}

export interface RoomState {
  id: string;
  code: string;
  name: string;
  createdAt: number;
  expiresAt: number;
  isLocked: boolean;
  isClosed: boolean;
  closedReason?: string;
  pausedBy: { playerId: string; playerName: string; reason: string; pausedAt: number } | null;
  hostCallPreference: CallPreference;
  noRushMode: boolean;
  turnTimerSec: number;
  selectedGame: GameId;
  confirmedIntensity: IntensityId | null;
  intensityProposal: IntensityProposal | null;
  players: RoomPlayer[];
  blockedPlayerIds: string[];
  activeSession: GameSession | null;
  lastRecap: GameSession | null;
  activeRound: RoundRecord | null;
  historyItemIds: string[];
  remainingInDeck: number;
  journal: JournalEntry[];
  whispers: WhisperMessage[];
  reactionsCount: number;
  customItemsCount: number;
  streakDays: number;
}

export interface RecapData {
  session: GameSession;
  savedCount: number;
  players: Array<{ id: string; name: string; score: number }>;
  roomName: string;
}

export type ServerEvent =
  | { type: 'room_created'; room: RoomState; playerId: string }
  | { type: 'player_joined'; room: RoomState; playerId: string; joinedName: string }
  | { type: 'room_renamed'; room: RoomState }
  | { type: 'room_updated'; room: RoomState }
  | { type: 'room_locked'; room: RoomState }
  | { type: 'code_regenerated'; room: RoomState; previousCode: string }
  | { type: 'game_started'; room: RoomState }
  | { type: 'intensity_proposed'; room: RoomState }
  | { type: 'intensity_set'; room: RoomState }
  | { type: 'round_started'; room: RoomState }
  | { type: 'answer_submitted'; room: RoomState }
  | { type: 'answers_revealed'; room: RoomState }
  | { type: 'reaction_sent'; event: ReactionEvent; room: RoomState }
  | { type: 'turn_changed'; room: RoomState }
  | { type: 'game_paused'; room: RoomState }
  | { type: 'game_resumed'; room: RoomState }
  | { type: 'game_ended'; room: RoomState; recap: RecapData }
  | { type: 'room_closed'; reason: string }
  | { type: 'whisper_received'; message: WhisperMessage }
  | { type: 'report_submitted'; reportId: string }
  | { type: 'error'; code: string; message: string }
  | {
      type: 'rtc_signal';
      fromPlayerId: string;
      signalType:
        | 'offer'
        | 'answer'
        | 'ice-candidate'
        | 'call-request'
        | 'call-accept'
        | 'call-decline'
        | 'call-end'
        | 'media-state';
      payload?: unknown;
    }
  | { type: 'pong' };

export type ClientCommand =
  | {
      type: 'room:create';
      userId: string;
      name: string;
      roomName: string;
      gameId: GameId;
      intensity: IntensityId;
      callPreference: CallPreference;
      ageConfirmed18?: boolean;
    }
  | {
      type: 'room:join';
      userId: string;
      name: string;
      code: string;
    }
  | { type: 'room:rename'; name: string }
  | { type: 'room:toggle_lock'; locked: boolean }
  | { type: 'room:regenerate_code' }
  | { type: 'room:leave' }
  | { type: 'room:end' }
  | { type: 'room:set_mood'; mood: MoodId }
  | { type: 'room:set_timer'; noRushMode: boolean; turnTimerSec?: number }
  | { type: 'game:select'; gameId: GameId }
  | { type: 'intensity:propose'; intensity: IntensityId; ageConfirmed18: boolean }
  | { type: 'intensity:confirm'; intensity: IntensityId; ageConfirmed18: boolean }
  | { type: 'intensity:decline' }
  | { type: 'game:start'; gameId?: GameId }
  | { type: 'game:end' }
  | { type: 'round:pick_tod'; choice: TruthOrDareChoice }
  | { type: 'round:submit'; value: string }
  | { type: 'round:reveal_now' }
  | { type: 'round:skip' }
  | { type: 'round:pass' }
  | { type: 'round:complete_dare' }
  | { type: 'round:next' }
  | { type: 'round:change_turn' }
  | { type: 'safety:pause'; reason: string }
  | { type: 'safety:resume' }
  | { type: 'safety:report'; reportedPlayerId: string | null; reason: string; details: string; block: boolean }
  | { type: 'journal:save_current' }
  | { type: 'journal:remove'; id: string }
  | { type: 'reaction:send'; reaction: ReactionId }
  | { type: 'whisper:send'; text: string }
  | { type: 'typing:set'; isTyping: boolean }
  | { type: 'content:add_custom'; game: GameId; intensity: IntensityId; text: string; kind?: TruthOrDareChoice; optionA?: string; optionB?: string }
  | { type: 'call:set_consent'; preference: CallPreference }
  | { type: 'call:set_media'; activeMode: CallPreference; isMuted: boolean; isCameraOff: boolean }
  | {
      type: 'rtc:signal';
      signalType:
        | 'offer'
        | 'answer'
        | 'ice-candidate'
        | 'call-request'
        | 'call-accept'
        | 'call-decline'
        | 'call-end'
        | 'media-state';
      payload?: unknown;
    }
  | { type: 'ping' };
