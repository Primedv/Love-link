import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientCommand,
  ReactionEvent,
  RecapData,
  RoomState,
  ServerEvent,
  WhisperMessage,
} from '../shared/types.ts';

const USER_ID_KEY = 'between_us_user_id';

function getOrCreateUserId(): string {
  try {
    // sessionStorage allows testing two distinct players in two tabs of the same browser
    let existing = window.sessionStorage.getItem(USER_ID_KEY);
    if (!existing) {
      existing = `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      window.sessionStorage.setItem(USER_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }
}

export interface RoomSocketCallbacks {
  onRoomCreated?: (room: RoomState, playerId: string) => void;
  onPlayerJoined?: (room: RoomState, playerId: string, joinedName: string) => void;
  onRoomRenamed?: (name: string) => void;
  onGameStarted?: (room: RoomState) => void;
  onGameEnded?: (recap: RecapData) => void;
  onRoomClosed?: (reason: string) => void;
  onIntensitySet?: (room: RoomState) => void;
  onAnswersRevealed?: () => void;
  onReaction?: (event: ReactionEvent) => void;
  onWhisper?: (message: WhisperMessage) => void;
  onPaused?: (playerName: string) => void;
  onResumed?: () => void;
  onReportSubmitted?: (reportId: string) => void;
  onError?: (code: string, message: string) => void;
  onRtcSignal?: (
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
  ) => void;
}

export function useRoomSocket(callbacks: RoomSocketCallbacks) {
  const [userId] = useState<string>(() => getOrCreateUserId());
  const [playerId, setPlayerId] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'disconnected'>('connecting');
  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const callbacksRef = useRef(callbacks);
  const shouldReconnectRef = useRef(true);
  const activeCodeRef = useRef<string | null>(null);
  const activeNameRef = useRef<string>('');
  const wasConnectedOnceRef = useRef(false);

  callbacksRef.current = callbacks;

  const send = useCallback((cmd: ClientCommand) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(cmd));
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    setConnectionStatus(wasConnectedOnceRef.current ? 'reconnecting' : 'connecting');

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      wasConnectedOnceRef.current = true;
      setConnectionStatus('connected');
      setError(null);

      // Reconnect restore if user was already inside a room
      if (activeCodeRef.current && activeNameRef.current) {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            userId,
            name: activeNameRef.current,
            code: activeCodeRef.current,
          } satisfies ClientCommand)
        );
      }

      if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };

    ws.onmessage = (event) => {
      let msg: ServerEvent;
      try {
        msg = JSON.parse(event.data) as ServerEvent;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'room_created': {
          activeCodeRef.current = msg.room.code;
          setPlayerId(msg.playerId);
          setRoom(msg.room);
          setError(null);
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('room', msg.room.code);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
          callbacksRef.current.onRoomCreated?.(msg.room, msg.playerId);
          break;
        }
        case 'player_joined': {
          activeCodeRef.current = msg.room.code;
          if (!playerId && msg.playerId === `pl-${userId}`) {
            setPlayerId(msg.playerId);
          } else if (msg.playerId === `pl-${userId}`) {
            setPlayerId(msg.playerId);
          }
          setRoom(msg.room);
          setError(null);
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('room', msg.room.code);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
          callbacksRef.current.onPlayerJoined?.(msg.room, msg.playerId, msg.joinedName);
          break;
        }
        case 'room_renamed':
          setRoom(msg.room);
          callbacksRef.current.onRoomRenamed?.(msg.room.name);
          break;
        case 'code_regenerated':
          activeCodeRef.current = msg.room.code;
          setRoom(msg.room);
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('room', msg.room.code);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
          break;
        case 'room_locked':
        case 'room_updated':
        case 'intensity_proposed':
        case 'round_started':
        case 'answer_submitted':
        case 'turn_changed':
          setRoom(msg.room);
          break;
        case 'intensity_set':
          setRoom(msg.room);
          callbacksRef.current.onIntensitySet?.(msg.room);
          break;
        case 'game_started':
          setRoom(msg.room);
          callbacksRef.current.onGameStarted?.(msg.room);
          break;
        case 'answers_revealed':
          setRoom(msg.room);
          callbacksRef.current.onAnswersRevealed?.();
          break;
        case 'game_paused':
          setRoom(msg.room);
          if (msg.room.pausedBy) {
            callbacksRef.current.onPaused?.(msg.room.pausedBy.playerName);
          }
          break;
        case 'game_resumed':
          setRoom(msg.room);
          callbacksRef.current.onResumed?.();
          break;
        case 'game_ended':
          setRoom(msg.room);
          callbacksRef.current.onGameEnded?.(msg.recap);
          break;
        case 'room_closed':
          activeCodeRef.current = null;
          setRoom(null);
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
          callbacksRef.current.onRoomClosed?.(msg.reason);
          break;
        case 'reaction_sent':
          setRoom(msg.room);
          callbacksRef.current.onReaction?.(msg.event);
          break;
        case 'whisper_received':
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.whispers.some((w) => w.id === msg.message.id)) return prev;
            return { ...prev, whispers: [...prev.whispers, msg.message] };
          });
          callbacksRef.current.onWhisper?.(msg.message);
          break;
        case 'report_submitted':
          callbacksRef.current.onReportSubmitted?.(msg.reportId);
          break;
        case 'rtc_signal':
          callbacksRef.current.onRtcSignal?.(msg.fromPlayerId, msg.signalType, msg.payload);
          break;
        case 'error':
          setError({ code: msg.code, message: msg.message });
          callbacksRef.current.onError?.(msg.code, msg.message);
          break;
        case 'pong':
          break;
      }
    };

    ws.onclose = () => {
      if (pingTimerRef.current) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      setConnectionStatus('disconnected');
      wsRef.current = null;
      if (shouldReconnectRef.current) {
        reconnectTimerRef.current = window.setTimeout(connect, 1800);
      }
    };

    ws.onerror = () => {
      setConnectionStatus('disconnected');
    };
  }, [playerId, userId]);

  useEffect(() => {
    shouldReconnectRef.current = true;
    connect();
    return () => {
      shouldReconnectRef.current = false;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const setActivePlayerName = useCallback((name: string) => {
    activeNameRef.current = name;
  }, []);

  const leaveRoomLocal = useCallback(() => {
    send({ type: 'room:leave' });
    activeCodeRef.current = null;
    setRoom(null);
    setError(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [send]);

  return {
    userId,
    playerId: playerId || `pl-${userId}`,
    connectionStatus,
    room,
    error,
    setError,
    send,
    setActivePlayerName,
    leaveRoomLocal,
  };
}
