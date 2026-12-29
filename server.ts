import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  CODE_WORDS,
  CONTENT_ITEMS,
  PACK_MAP,
  getDeckItems,
} from './src/shared/decks.ts';
import type {
  CallPreference,
  ClientCommand,
  ContentItem,
  GameId,
  GameSession,
  IntensityId,
  JournalEntry,
  MoodId,
  RecapData,
  RoomPlayer,
  RoomState,
  RoundRecord,
  SafetyReport,
  ServerEvent,
  TruthOrDareChoice,
  UserProfile,
  WhisperMessage,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const VALID_GAMES = new Set<GameId>([
  'couple-questions',
  'truth-or-dare',
  'never-have-i-ever',
  'would-you-rather',
  'memory-lane',
  'date-night-roulette',
  'love-language-quiz',
]);

const VALID_INTENSITIES = new Set<IntensityId>([
  'sweet_funny',
  'flirty',
  'deep_vulnerable',
  'intimate_18',
]);

const VALID_MOODS = new Set<MoodId>([
  'cozy',
  'playful',
  'missing_you',
  'curious',
  'tired',
  'romantic',
]);

const VALID_REACTIONS = new Set(['heart', 'laugh', 'blush', 'hug', 'spark', 'flame']);

interface ClientSocket extends WebSocket {
  userId?: string;
  playerId?: string;
  roomId?: string;
  isAlive?: boolean;
}

interface InternalRoom {
  state: RoomState;
  customItems: ContentItem[];
  sockets: Map<string, ClientSocket>; // keyed by playerId
  lastActivityAt: number;
}

// In-memory data stores mirroring the Between Us Postgres schema
const usersTable = new Map<string, UserProfile>();
const roomsTable = new Map<string, InternalRoom>(); // keyed by room.id
const codeToRoomId = new Map<string, string>(); // uppercase code -> room.id
const reportsTable: SafetyReport[] = [];

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function generateRoomCode(): string {
  for (let i = 0; i < 60; i++) {
    const word = CODE_WORDS[Math.floor(Math.random() * CODE_WORDS.length)];
    const digits = Math.floor(10 + Math.random() * 89);
    const code = `${word}-${digits}`;
    if (!codeToRoomId.has(code)) return code;
  }
  return `LOVE-${Math.floor(100 + Math.random() * 899)}`;
}

function send(ws: ClientSocket | undefined, event: ServerEvent): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcast(room: InternalRoom, event: ServerEvent, excludePlayerId?: string): void {
  const serialized = JSON.stringify(event);
  for (const [pid, ws] of room.sockets.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function getEffectiveIntensity(room: InternalRoom): IntensityId {
  return room.state.confirmedIntensity ?? 'sweet_funny';
}

function countRemaining(room: InternalRoom): number {
  const pool = getDeckItems(
    room.state.selectedGame,
    getEffectiveIntensity(room),
    room.customItems
  );
  return pool.filter((item) => !room.state.historyItemIds.includes(item.id)).length;
}

function pickNextItem(room: InternalRoom, forceKind?: TruthOrDareChoice): ContentItem | null {
  const intensity = getEffectiveIntensity(room);
  const pool = getDeckItems(room.state.selectedGame, intensity, room.customItems, forceKind);
  if (pool.length === 0) return null;

  let unseen = pool.filter((item) => !room.state.historyItemIds.includes(item.id));
  if (unseen.length === 0) {
    const poolIds = new Set(pool.map((i) => i.id));
    room.state.historyItemIds = room.state.historyItemIds.filter((id) => !poolIds.has(id));
    const currentId = room.state.activeRound?.item.id;
    unseen = pool.filter((i) => i.id !== currentId);
    if (unseen.length === 0) unseen = pool;
  }
  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  room.state.historyItemIds.push(chosen.id);
  return chosen;
}

function getNextTurnPlayerId(room: InternalRoom, currentId: string | null): string | null {
  const players = room.state.players;
  if (players.length === 0) return null;
  if (players.length === 1) return players[0].id;
  const idx = players.findIndex((p) => p.id === currentId);
  return players[(idx + 1) % players.length].id;
}

function startNextRound(room: InternalRoom, forceKind?: TruthOrDareChoice): void {
  const session = room.state.activeSession;
  if (!session) return;

  const pack = PACK_MAP[room.state.selectedGame];
  const nextNumber = (room.state.activeRound?.roundNumber ?? 0) + 1;
  const turnPlayerId =
    nextNumber === 1
      ? room.state.players[0]?.id ?? null
      : getNextTurnPlayerId(room, room.state.activeRound?.turnPlayerId ?? null);

  if (pack.style === 'truth-dare' && !forceKind) {
    // Wait for active player to pick Truth or Dare
    room.state.activeRound = {
      id: randomUUID().slice(0, 10),
      sessionId: session.id,
      roundNumber: nextNumber,
      item: {
        id: `tod-wait-${nextNumber}`,
        game: 'truth-or-dare',
        intensity: getEffectiveIntensity(room),
        age_rating: getEffectiveIntensity(room) === 'intimate_18' ? '18+' : 'all',
        text: 'Choose Truth or Dare for this round.',
        tags: ['turn'],
        long_distance_safe: true,
      },
      turnPlayerId,
      truthOrDareChoice: null,
      status: 'active',
      answers: {},
      startedAt: Date.now(),
      durationSec: room.state.noRushMode ? 0 : room.state.turnTimerSec,
    };
    room.state.remainingInDeck = countRemaining(room);
    return;
  }

  const chosen = pickNextItem(room, forceKind);
  if (!chosen) return;

  room.state.activeRound = {
    id: randomUUID().slice(0, 10),
    sessionId: session.id,
    roundNumber: nextNumber,
    item: chosen,
    turnPlayerId,
    truthOrDareChoice: forceKind ?? null,
    status: 'active',
    answers: {},
    startedAt: Date.now(),
    durationSec: room.state.noRushMode ? 0 : room.state.turnTimerSec,
  };
  room.state.remainingInDeck = countRemaining(room);
}

function scoreAndRevealRound(room: InternalRoom): void {
  const round = room.state.activeRound;
  const session = room.state.activeSession;
  if (!round || !session || round.status === 'revealed') return;

  round.status = 'revealed';
  round.endedAt = Date.now();
  session.roundsPlayed += 1;

  const pack = PACK_MAP[session.game];
  const answers = room.state.players
    .map((p) => round.answers[p.id])
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  if (pack.style === 'quiz' && round.item.options) {
    const opts = round.item.options;
    for (const ans of answers) {
      const matchedOpt: { label: string; category: string } | undefined = opts.find(
        (o) => o.label === ans.value || o.category === ans.value
      );
      const cat = matchedOpt?.category ?? ans.value;
      if (!session.loveLanguageCounts[ans.playerId]) {
        session.loveLanguageCounts[ans.playerId] = {};
      }
      session.loveLanguageCounts[ans.playerId][cat] =
        (session.loveLanguageCounts[ans.playerId][cat] ?? 0) + 1;
    }
  }

  if (answers.length >= 2) {
    if (pack.style === 'either-or' || pack.style === 'roulette') {
      session.comparableRounds += 1;
      if (answers[0].value === answers[1].value) {
        session.matches += 1;
        room.state.players.forEach((p) => {
          p.score += 1;
        });
      }
    } else if (pack.style === 'binary-reveal') {
      session.comparableRounds += 1;
      if (answers[0].value === answers[1].value) {
        session.matches += 1;
      }
      if (answers[0].value === 'have' && answers[1].value === 'have') {
        session.haveOverlap += 1;
      }
      for (const ans of answers) {
        if (ans.value === 'have') {
          const pl = room.state.players.find((p) => p.id === ans.playerId);
          if (pl) pl.score += 1;
        }
      }
    } else {
      room.state.players.forEach((p) => {
        if (round.answers[p.id]) p.score += 1;
      });
    }
  }
}

function buildRecap(room: InternalRoom, session: GameSession): RecapData {
  return {
    session,
    savedCount: room.state.journal.filter((j) => j.roomId === room.state.id).length,
    players: room.state.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
    })),
    roomName: room.state.name,
  };
}

function migrateHostIfNeeded(room: InternalRoom): void {
  const currentHost = room.state.players.find((p) => p.isHost);
  if (currentHost && currentHost.connected) return;
  const nextConnected = room.state.players.find((p) => p.connected);
  if (nextConnected) {
    room.state.players.forEach((p) => {
      p.isHost = p.id === nextConnected.id;
    });
  }
}

function detachSocket(ws: ClientSocket): void {
  const roomId = ws.roomId;
  const pid = ws.playerId;
  if (!roomId || !pid) return;
  const room = roomsTable.get(roomId);
  if (!room) return;

  if (room.sockets.get(pid) === ws) {
    room.sockets.delete(pid);
    const player = room.state.players.find((p) => p.id === pid);
    if (player) {
      player.connected = false;
      player.lastSeenAt = Date.now();
      player.isTyping = false;
      player.callActiveMode = 'off';
      player.isMuted = false;
      player.isCameraOff = false;
      migrateHostIfNeeded(room);
      broadcast(room, { type: 'rtc_signal', fromPlayerId: pid, signalType: 'call-end' }, pid);
      broadcast(room, { type: 'room_updated', room: room.state });
    }
    room.lastActivityAt = Date.now();
  }
  ws.roomId = undefined;
}

// Sweep expired rooms (24h code TTL)
setInterval(() => {
  const now = Date.now();
  for (const [roomId, room] of roomsTable.entries()) {
    if (now > room.state.expiresAt) {
      room.state.isClosed = true;
      room.state.closedReason = 'This room code expired after 24 hours.';
      broadcast(room, { type: 'room_closed', reason: room.state.closedReason });
      codeToRoomId.delete(room.state.code);
      roomsTable.delete(roomId);
    }
  }
}, 60_000 * 10);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: roomsTable.size, totalContentItems: CONTENT_ITEMS.length });
  });

  app.get('/api/download-php-blueprint', (_req, res) => {
    const publicPath = path.resolve(__dirname, 'public/love-link-pure-php-blueprint.md');
    const distPath = path.resolve(__dirname, 'dist/love-link-pure-php-blueprint.md');
    const filePath = fs.existsSync(publicPath) ? publicPath : distPath;
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Blueprint file not found' });
      return;
    }
    res.download(filePath, 'love-link-pure-php-blueprint.md');
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const roomId = codeToRoomId.get(code);
    if (!roomId) {
      res.status(404).json({ exists: false, code: 'ROOM_NOT_FOUND', message: 'No room found with that code.' });
      return;
    }
    const room = roomsTable.get(roomId);
    if (!room || room.state.isClosed) {
      res.status(410).json({ exists: false, code: 'ROOM_CLOSED', message: 'This room has ended.' });
      return;
    }
    if (Date.now() > room.state.expiresAt) {
      res.status(410).json({ exists: false, code: 'EXPIRED_CODE', message: 'This room code expired after 24 hours.' });
      return;
    }
    res.json({
      exists: true,
      name: room.state.name,
      isLocked: room.state.isLocked,
      isFull: room.state.players.length >= 2,
      expiresAt: room.state.expiresAt,
      selectedGame: room.state.selectedGame,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const pingInterval = setInterval(() => {
    for (const client of wss.clients) {
      const ws = client as ClientSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => clearInterval(pingInterval));

  wss.on('connection', (ws: ClientSocket) => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      let cmd: ClientCommand;
      try {
        cmd = JSON.parse(String(raw)) as ClientCommand;
      } catch {
        send(ws, { type: 'error', code: 'BAD_MESSAGE', message: 'Could not read message.' });
        return;
      }

      if (cmd.type === 'ping') {
        send(ws, { type: 'pong' });
        return;
      }

      if (cmd.type === 'room:create') {
        detachSocket(ws);

        const userId = cleanText(cmd.userId, 80) || randomUUID();
        const name = cleanText(cmd.name, 26) || 'Player 1';
        const roomName = cleanText(cmd.roomName, 44) || 'Our Little Universe';
        const gameId: GameId = VALID_GAMES.has(cmd.gameId) ? cmd.gameId : 'couple-questions';
        const intensity: IntensityId = VALID_INTENSITIES.has(cmd.intensity) ? cmd.intensity : 'sweet_funny';
        const callPref: CallPreference =
          cmd.callPreference === 'audio' || cmd.callPreference === 'video' ? cmd.callPreference : 'off';

        const age18Ok = intensity !== 'intimate_18' || Boolean(cmd.ageConfirmed18);
        if (!age18Ok) {
          send(ws, {
            type: 'error',
            code: 'AGE_GATE_REQUIRED',
            message: 'Please confirm 18+ to propose the Intimate / Spicy deck.',
          });
          return;
        }

        const user: UserProfile = usersTable.get(userId) ?? {
          id: userId,
          name,
          isGuest: true,
          createdAt: Date.now(),
        };
        user.name = name;
        usersTable.set(userId, user);

        const roomId = `rm-${randomUUID().slice(0, 10)}`;
        const playerId = `pl-${userId}`;
        const code = generateRoomCode();
        const now = Date.now();

        const host: RoomPlayer = {
          id: playerId,
          userId,
          name,
          isHost: true,
          connected: true,
          joinedAt: now,
          lastSeenAt: now,
          mood: null,
          ageConfirmed18: Boolean(cmd.ageConfirmed18),
          callConsent: callPref,
          callActiveMode: 'off',
          isMuted: false,
          isCameraOff: false,
          isTyping: false,
          score: 0,
          hasConfirmedIntensity: true,
        };

        const state: RoomState = {
          id: roomId,
          code,
          name: roomName,
          createdAt: now,
          expiresAt: now + ROOM_TTL_MS,
          isLocked: false,
          isClosed: false,
          pausedBy: null,
          hostCallPreference: callPref,
          noRushMode: true,
          turnTimerSec: 60,
          selectedGame: gameId,
          confirmedIntensity: intensity === 'intimate_18' ? null : intensity,
          intensityProposal: {
            proposedByPlayerId: playerId,
            proposedByName: name,
            intensity,
            proposedAt: now,
            acceptedPlayerIds: [playerId],
            age18ConfirmedPlayerIds: cmd.ageConfirmed18 ? [playerId] : [],
          },
          players: [host],
          blockedPlayerIds: [],
          activeSession: null,
          lastRecap: null,
          activeRound: null,
          historyItemIds: [],
          remainingInDeck: 0,
          journal: [],
          whispers: [],
          reactionsCount: 0,
          customItemsCount: 0,
          streakDays: 1,
        };

        const room: InternalRoom = {
          state,
          customItems: [],
          sockets: new Map([[playerId, ws]]),
          lastActivityAt: now,
        };
        room.state.remainingInDeck = countRemaining(room);
        roomsTable.set(roomId, room);
        codeToRoomId.set(code, roomId);

        ws.userId = userId;
        ws.playerId = playerId;
        ws.roomId = roomId;

        send(ws, { type: 'room_created', room: room.state, playerId });
        return;
      }

      if (cmd.type === 'room:join') {
        const code = cleanText(cmd.code, 20).toUpperCase();
        const roomId = codeToRoomId.get(code);
        if (!roomId) {
          send(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'We could not find a room with that code. Double-check the letters and numbers.',
          });
          return;
        }
        const room = roomsTable.get(roomId);
        if (!room || room.state.isClosed) {
          send(ws, {
            type: 'error',
            code: 'ROOM_CLOSED',
            message: 'This room has already ended.',
          });
          return;
        }
        if (Date.now() > room.state.expiresAt) {
          send(ws, {
            type: 'error',
            code: 'EXPIRED_CODE',
            message: 'This room code expired after 24 hours. Ask your partner to create a fresh room.',
          });
          return;
        }

        const userId = cleanText(cmd.userId, 80) || randomUUID();
        const playerId = `pl-${userId}`;
        const name = cleanText(cmd.name, 26) || 'Player 2';

        if (room.state.blockedPlayerIds.includes(playerId)) {
          send(ws, {
            type: 'error',
            code: 'BLOCKED',
            message: 'Unable to join this room.',
          });
          return;
        }

        const existing = room.state.players.find((p) => p.id === playerId);
        if (!existing && room.state.isLocked) {
          send(ws, {
            type: 'error',
            code: 'ROOM_LOCKED',
            message: 'This room is locked by the host right now.',
          });
          return;
        }
        if (!existing && room.state.players.length >= 2) {
          send(ws, {
            type: 'error',
            code: 'ROOM_FULL',
            message: 'This private room already has two partners inside.',
          });
          return;
        }

        detachSocket(ws);

        if (existing) {
          existing.connected = true;
          existing.lastSeenAt = Date.now();
          existing.name = name;
        } else {
          const newPlayer: RoomPlayer = {
            id: playerId,
            userId,
            name,
            isHost: false,
            connected: true,
            joinedAt: Date.now(),
            lastSeenAt: Date.now(),
            mood: null,
            ageConfirmed18: false,
            callConsent: 'off',
            callActiveMode: 'off',
            isMuted: false,
            isCameraOff: false,
            isTyping: false,
            score: 0,
            hasConfirmedIntensity: false,
          };
          room.state.players.push(newPlayer);
        }

        room.sockets.set(playerId, ws);
        room.lastActivityAt = Date.now();
        ws.userId = userId;
        ws.playerId = playerId;
        ws.roomId = room.state.id;

        migrateHostIfNeeded(room);
        send(ws, { type: 'player_joined', room: room.state, playerId, joinedName: name });
        broadcast(room, { type: 'player_joined', room: room.state, playerId, joinedName: name }, playerId);
        return;
      }

      if (cmd.type === 'room:leave') {
        detachSocket(ws);
        return;
      }

      // All following commands require active room membership
      const roomId = ws.roomId;
      const pid = ws.playerId;
      if (!roomId || !pid) return;
      const room = roomsTable.get(roomId);
      if (!room || room.state.isClosed) return;
      const actor = room.state.players.find((p) => p.id === pid);
      if (!actor) return;

      room.lastActivityAt = Date.now();

      switch (cmd.type) {
        case 'room:rename': {
          const nextName = cleanText(cmd.name, 44);
          if (!nextName) break;
          room.state.name = nextName;
          broadcast(room, { type: 'room_renamed', room: room.state });
          break;
        }

        case 'room:toggle_lock': {
          if (!actor.isHost) {
            send(ws, { type: 'error', code: 'HOST_ONLY', message: 'Only the room host can lock or unlock the room.' });
            break;
          }
          room.state.isLocked = Boolean(cmd.locked);
          broadcast(room, { type: 'room_locked', room: room.state });
          break;
        }

        case 'room:regenerate_code': {
          if (!actor.isHost) {
            send(ws, { type: 'error', code: 'HOST_ONLY', message: 'Only the host can regenerate the room code.' });
            break;
          }
          const previousCode = room.state.code;
          codeToRoomId.delete(previousCode);
          const nextCode = generateRoomCode();
          room.state.code = nextCode;
          room.state.expiresAt = Date.now() + ROOM_TTL_MS;
          codeToRoomId.set(nextCode, room.state.id);
          broadcast(room, { type: 'code_regenerated', room: room.state, previousCode });
          break;
        }

        case 'room:end': {
          room.state.isClosed = true;
          room.state.closedReason = `${actor.name} ended the room.`;
          broadcast(room, { type: 'room_closed', reason: room.state.closedReason });
          codeToRoomId.delete(room.state.code);
          roomsTable.delete(room.state.id);
          break;
        }

        case 'room:set_mood': {
          if (!VALID_MOODS.has(cmd.mood)) break;
          actor.mood = cmd.mood;
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'room:set_timer': {
          room.state.noRushMode = Boolean(cmd.noRushMode);
          if (typeof cmd.turnTimerSec === 'number' && [30, 60, 90, 120].includes(cmd.turnTimerSec)) {
            room.state.turnTimerSec = cmd.turnTimerSec;
          }
          if (room.state.activeRound) {
            room.state.activeRound.durationSec = room.state.noRushMode ? 0 : room.state.turnTimerSec;
          }
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'game:select': {
          if (!VALID_GAMES.has(cmd.gameId)) break;
          room.state.selectedGame = cmd.gameId;
          room.state.remainingInDeck = countRemaining(room);
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'intensity:propose': {
          if (!VALID_INTENSITIES.has(cmd.intensity)) break;
          if (cmd.intensity === 'intimate_18' && !cmd.ageConfirmed18) {
            send(ws, {
              type: 'error',
              code: 'AGE_GATE_REQUIRED',
              message: 'Please confirm you are 18+ to propose Intimate / Spicy prompts.',
            });
            break;
          }
          if (cmd.ageConfirmed18) actor.ageConfirmed18 = true;
          room.state.intensityProposal = {
            proposedByPlayerId: pid,
            proposedByName: actor.name,
            intensity: cmd.intensity,
            proposedAt: Date.now(),
            acceptedPlayerIds: [pid],
            age18ConfirmedPlayerIds: cmd.ageConfirmed18 ? [pid] : [],
          };
          // Solo room preview: allow non-18+ immediately; 18+ still requires explicit age gate
          if (room.state.players.length === 1 && (cmd.intensity !== 'intimate_18' || cmd.ageConfirmed18)) {
            room.state.confirmedIntensity = cmd.intensity;
            actor.hasConfirmedIntensity = true;
            if (room.state.activeSession) {
              room.state.activeSession.intensity = cmd.intensity;
            }
            room.state.remainingInDeck = countRemaining(room);
            broadcast(room, { type: 'intensity_set', room: room.state });
          } else {
            broadcast(room, { type: 'intensity_proposed', room: room.state });
          }
          break;
        }

        case 'intensity:confirm': {
          const prop = room.state.intensityProposal;
          if (!prop || prop.intensity !== cmd.intensity) {
            send(ws, {
              type: 'error',
              code: 'INTENSITY_MISMATCH',
              message: 'The intensity changed — please review the latest proposal.',
            });
            break;
          }
          if (prop.intensity === 'intimate_18' && !cmd.ageConfirmed18) {
            send(ws, {
              type: 'error',
              code: 'AGE_GATE_REQUIRED',
              message: 'Both partners must check the 18+ confirmation to unlock Intimate prompts.',
            });
            break;
          }
          if (!prop.acceptedPlayerIds.includes(pid)) {
            prop.acceptedPlayerIds.push(pid);
          }
          if (cmd.ageConfirmed18) {
            actor.ageConfirmed18 = true;
            if (!prop.age18ConfirmedPlayerIds.includes(pid)) {
              prop.age18ConfirmedPlayerIds.push(pid);
            }
          }
          actor.hasConfirmedIntensity = true;

          const allAccepted = room.state.players.every((p) => prop.acceptedPlayerIds.includes(p.id));
          const all18Ok =
            prop.intensity !== 'intimate_18' ||
            room.state.players.every((p) => prop.age18ConfirmedPlayerIds.includes(p.id));

          if (allAccepted && all18Ok) {
            room.state.confirmedIntensity = prop.intensity;
            if (room.state.activeSession) {
              room.state.activeSession.intensity = prop.intensity;
            }
            room.state.remainingInDeck = countRemaining(room);
            broadcast(room, { type: 'intensity_set', room: room.state });
          } else {
            broadcast(room, { type: 'intensity_proposed', room: room.state });
          }
          break;
        }

        case 'intensity:decline': {
          room.state.intensityProposal = null;
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'game:start': {
          const gameId = cmd.gameId && VALID_GAMES.has(cmd.gameId) ? cmd.gameId : room.state.selectedGame;
          const intensity = room.state.confirmedIntensity;
          if (!intensity) {
            send(ws, {
              type: 'error',
              code: 'INTENSITY_REQUIRED',
              message: 'Both partners need to confirm an intensity before starting.',
            });
            break;
          }
          if (
            intensity === 'intimate_18' &&
            !room.state.players.every((p) => p.ageConfirmed18)
          ) {
            send(ws, {
              type: 'error',
              code: 'AGE_GATE_REQUIRED',
              message: 'Both partners must confirm 18+ before playing the Intimate deck.',
            });
            break;
          }
          room.state.selectedGame = gameId;
          room.state.pausedBy = null;
          room.state.activeSession = {
            id: `sess-${randomUUID().slice(0, 8)}`,
            roomId: room.state.id,
            game: gameId,
            intensity,
            startedAt: Date.now(),
            roundsPlayed: 0,
            skippedCount: 0,
            passedCount: 0,
            completedDares: 0,
            matches: 0,
            comparableRounds: 0,
            haveOverlap: 0,
            loveLanguageCounts: {},
          };
          room.state.activeRound = null;
          startNextRound(room);
          broadcast(room, { type: 'game_started', room: room.state });
          broadcast(room, { type: 'round_started', room: room.state });
          break;
        }

        case 'game:end': {
          const session = room.state.activeSession;
          if (!session) break;
          session.endedAt = Date.now();
          room.state.lastRecap = { ...session };
          const recap = buildRecap(room, room.state.lastRecap);
          room.state.activeSession = null;
          room.state.activeRound = null;
          room.state.pausedBy = null;
          broadcast(room, { type: 'game_ended', room: room.state, recap });
          break;
        }

        case 'round:pick_tod': {
          if (cmd.choice !== 'truth' && cmd.choice !== 'dare') break;
          const round = room.state.activeRound;
          const session = room.state.activeSession;
          if (!round || !session) break;
          const chosen = pickNextItem(room, cmd.choice);
          if (!chosen) break;
          round.item = chosen;
          round.truthOrDareChoice = cmd.choice;
          round.status = 'active';
          session.roundsPlayed += 1;
          room.state.remainingInDeck = countRemaining(room);
          broadcast(room, { type: 'round_started', room: room.state });
          break;
        }

        case 'round:submit': {
          const round = room.state.activeRound;
          if (!round || room.state.pausedBy) break;
          const val = cleanText(cmd.value, 500);
          if (!val) break;

          round.answers[pid] = {
            playerId: pid,
            playerName: actor.name,
            value: val,
            submittedAt: Date.now(),
          };
          actor.isTyping = false;

          // Two-step flow: Submit -> Reveal (never auto-reveal).
          // Players tap "Reveal Together" (round:reveal_now) to score and reveal both answers.
          broadcast(room, { type: 'answer_submitted', room: room.state });
          break;
        }

        case 'round:reveal_now': {
          scoreAndRevealRound(room);
          broadcast(room, { type: 'answers_revealed', room: room.state });
          break;
        }

        case 'round:skip': {
          const session = room.state.activeSession;
          if (session) session.skippedCount += 1;
          startNextRound(room);
          broadcast(room, { type: 'round_started', room: room.state });
          break;
        }

        case 'round:pass': {
          const session = room.state.activeSession;
          if (session) session.passedCount += 1;
          startNextRound(room);
          broadcast(room, { type: 'round_started', room: room.state });
          break;
        }

        case 'round:complete_dare': {
          const session = room.state.activeSession;
          const round = room.state.activeRound;
          if (session && round && round.status !== 'completed') {
            session.completedDares += 1;
            actor.score += 1;
            round.status = 'completed';
            round.endedAt = Date.now();
          }
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'round:next': {
          startNextRound(room);
          broadcast(room, { type: 'round_started', room: room.state });
          break;
        }

        case 'round:change_turn': {
          if (room.state.activeRound) {
            room.state.activeRound.turnPlayerId = getNextTurnPlayerId(
              room,
              room.state.activeRound.turnPlayerId
            );
            broadcast(room, { type: 'turn_changed', room: room.state });
          }
          break;
        }

        case 'safety:pause': {
          room.state.pausedBy = {
            playerId: pid,
            playerName: actor.name,
            reason: cleanText(cmd.reason, 160) || 'Taking a gentle breather together.',
            pausedAt: Date.now(),
          };
          broadcast(room, { type: 'game_paused', room: room.state });
          break;
        }

        case 'safety:resume': {
          room.state.pausedBy = null;
          broadcast(room, { type: 'game_resumed', room: room.state });
          break;
        }

        case 'safety:report': {
          const report: SafetyReport = {
            id: `rpt-${randomUUID().slice(0, 8)}`,
            roomId: room.state.id,
            reporterId: pid,
            reportedPlayerId: cmd.reportedPlayerId || null,
            reason: cleanText(cmd.reason, 100) || 'Safety concern',
            details: cleanText(cmd.details, 600),
            createdAt: Date.now(),
          };
          reportsTable.push(report);
          if (cmd.block && cmd.reportedPlayerId) {
            room.state.blockedPlayerIds.push(cmd.reportedPlayerId);
            const targetWs = room.sockets.get(cmd.reportedPlayerId);
            if (targetWs) {
              send(targetWs, { type: 'room_closed', reason: 'You were removed from this room.' });
              targetWs.close();
            }
            room.state.players = room.state.players.filter((p) => p.id !== cmd.reportedPlayerId);
            room.sockets.delete(cmd.reportedPlayerId);
          }
          send(ws, { type: 'report_submitted', reportId: report.id });
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'journal:save_current': {
          const round = room.state.activeRound;
          if (!round) break;
          if (room.state.journal.some((j) => j.promptText === round.item.text && j.roomId === room.state.id)) break;
          const pack = PACK_MAP[round.item.game];
          const answers = room.state.players
            .map((p) => {
              const a = round.answers[p.id];
              if (!a) return null;
              let val = a.value;
              if (pack.style === 'binary-reveal') val = a.value === 'have' ? 'I have' : "I haven't";
              if (pack.style === 'either-or' || pack.style === 'roulette') {
                val = a.value === 'A' ? round.item.optionA || 'Option A' : round.item.optionB || 'Option B';
              }
              return { playerName: p.name, value: val };
            })
            .filter((x): x is { playerName: string; value: string } => Boolean(x));

          const entry: JournalEntry = {
            id: `j-${randomUUID().slice(0, 8)}`,
            roomId: room.state.id,
            roomName: room.state.name,
            game: round.item.game,
            gameTitle: pack.title,
            intensity: round.item.intensity,
            promptText: round.item.text,
            answers,
            savedBy: actor.name,
            savedAt: Date.now(),
          };
          room.state.journal.unshift(entry);
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'journal:remove': {
          room.state.journal = room.state.journal.filter((j) => j.id !== cmd.id);
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'reaction:send': {
          if (!VALID_REACTIONS.has(cmd.reaction)) break;
          room.state.reactionsCount += 1;
          const event = {
            id: `rx-${randomUUID().slice(0, 8)}`,
            roomId: room.state.id,
            playerId: pid,
            playerName: actor.name,
            reaction: cmd.reaction,
            sentAt: Date.now(),
          };
          broadcast(room, { type: 'reaction_sent', event, room: room.state });
          break;
        }

        case 'whisper:send': {
          const text = cleanText(cmd.text, 500);
          if (!text) break;
          const message: WhisperMessage = {
            id: `w-${randomUUID().slice(0, 8)}`,
            roomId: room.state.id,
            playerId: pid,
            playerName: actor.name,
            text,
            sentAt: Date.now(),
          };
          room.state.whispers.push(message);
          if (room.state.whispers.length > 100) room.state.whispers.shift();
          broadcast(room, { type: 'whisper_received', message });
          break;
        }

        case 'typing:set': {
          const next = Boolean(cmd.isTyping);
          if (actor.isTyping !== next) {
            actor.isTyping = next;
            broadcast(room, { type: 'room_updated', room: room.state }, pid);
          }
          break;
        }

        case 'content:add_custom': {
          const text = cleanText(cmd.text, 240);
          if (!text || !VALID_GAMES.has(cmd.game) || !VALID_INTENSITIES.has(cmd.intensity)) break;
          const custom: ContentItem = {
            id: `custom-${randomUUID().slice(0, 8)}`,
            game: cmd.game,
            intensity: cmd.intensity,
            age_rating: cmd.intensity === 'intimate_18' ? '18+' : 'all',
            text,
            tags: ['custom'],
            long_distance_safe: true,
            ...(cmd.game === 'truth-or-dare' ? { kind: cmd.kind === 'dare' ? 'dare' : 'truth' } : {}),
            ...(cmd.game === 'would-you-rather' || cmd.game === 'date-night-roulette'
              ? {
                  optionA: cleanText(cmd.optionA, 70) || 'Option A',
                  optionB: cleanText(cmd.optionB, 70) || 'Option B',
                }
              : {}),
          };
          room.customItems.push(custom);
          room.state.customItemsCount = room.customItems.length;
          room.state.remainingInDeck = countRemaining(room);
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'call:set_consent': {
          const pref: CallPreference =
            cmd.preference === 'audio' || cmd.preference === 'video' ? cmd.preference : 'off';
          actor.callConsent = pref;
          if (actor.isHost) {
            room.state.hostCallPreference = pref;
          }
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'call:set_media': {
          actor.callActiveMode = cmd.activeMode;
          actor.isMuted = Boolean(cmd.isMuted);
          actor.isCameraOff = Boolean(cmd.isCameraOff);
          broadcast(room, { type: 'room_updated', room: room.state });
          break;
        }

        case 'rtc:signal': {
          broadcast(
            room,
            {
              type: 'rtc_signal',
              fromPlayerId: pid,
              signalType: cmd.signalType,
              payload: cmd.payload,
            },
            pid
          );
          break;
        }
      }
    });

    ws.on('close', () => {
      detachSocket(ws);
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const assetsDir = path.resolve(__dirname, 'src/assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/src/assets', express.static(assetsDir));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Love Link server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Love Link server:', err);
  process.exit(1);
});
