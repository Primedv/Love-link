import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlipHorizontal2,
  Ghost,
  Heart,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSafeZones } from '../../contexts/SafeZoneContext.tsx';
import { triggerHaptic } from '../../lib/preferences.ts';
import type { CallPreference } from '../../shared/types.ts';
import type { CallStatus } from '../../hooks/useWebRTCCall.ts';

type Corner = 'tl' | 'tr' | 'bl' | 'br';

interface StoredPos {
  x: number;
  y: number;
  width: number;
  corner: Corner;
}

const STORAGE_PREFIX = 'love_link_pip_';
const EDGE_MARGIN = 12;
const TOP_SAFE = 68;
const BOTTOM_SAFE = 20;

interface PiPHeartTabProps {
  dotColor: string;
  onExpand: () => void;
}

/** 40dp floating heart-tab when the PiP is minimized via swipe down. */
export function PiPHeartTab({ dotColor, onExpand }: PiPHeartTabProps) {
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light');
        onExpand();
      }}
      aria-label="Expand call overlay"
      style={{
        right: EDGE_MARGIN,
        top: '45%',
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--primary)',
        boxShadow: 'var(--card-shadow)',
      }}
      className="ll-press fixed z-40 flex h-11 w-11 items-center justify-center rounded-full border-2"
    >
      <Heart className="h-4 w-4 fill-current" style={{ color: 'var(--primary)' }} />
      <span
        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border"
        style={{ backgroundColor: dotColor, borderColor: 'var(--surface)' }}
        aria-hidden="true"
      />
    </button>
  );
}

interface DraggableResizablePiPProps {
  partnerName: string | null;
  callStatus: CallStatus;
  callMode: CallPreference;
  isMuted: boolean;
  isCameraOff: boolean;
  speakerOn: boolean;
  remoteHasVideo: boolean;
  isInputFocused: boolean;
  connectionQuality?: 'good' | 'fair' | 'poor';
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
}

function getOrientationKey(): 'portrait' | 'landscape' {
  if (typeof window === 'undefined') return 'portrait';
  return window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape';
}

function getMaxWidth(): number {
  if (typeof window === 'undefined') return 260;
  return window.innerWidth < 360
    ? Math.max(96, Math.round(window.innerWidth * 0.32))
    : Math.max(120, Math.round(window.innerWidth * 0.4));
}

function clampWidth(w: number): number {
  return Math.round(Math.min(getMaxWidth(), Math.max(96, w)));
}

function getPiPHeight(w: number, expanded: boolean): number {
  return expanded ? Math.round(w * 0.92) : Math.round(w * 0.68);
}

function readStoredPos(): StoredPos | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${getOrientationKey()}`);
    return raw ? (JSON.parse(raw) as StoredPos) : null;
  } catch {
    return null;
  }
}

function writeStoredPos(pos: StoredPos): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${getOrientationKey()}`, JSON.stringify(pos));
  } catch {
    // ignore storage errors
  }
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: DOMRect
): boolean {
  const pad = 8;
  return !(
    a.x + a.w + pad <= b.left ||
    a.x - pad >= b.right ||
    a.y + a.h + pad <= b.top ||
    a.y - pad >= b.bottom
  );
}

function cornerCoords(corner: Corner, w: number, h: number): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  switch (corner) {
    case 'tl':
      return { x: EDGE_MARGIN, y: TOP_SAFE };
    case 'tr':
      return { x: vw - w - EDGE_MARGIN, y: TOP_SAFE };
    case 'bl':
      return { x: EDGE_MARGIN, y: vh - h - BOTTOM_SAFE };
    case 'br':
    default:
      return { x: vw - w - EDGE_MARGIN, y: vh - h - BOTTOM_SAFE };
  }
}

function nearestCorner(x: number, y: number, w: number, h: number): Corner {
  const midX = x + w / 2;
  const midY = y + h / 2;
  const left = midX < window.innerWidth / 2;
  const top = midY < window.innerHeight / 2;
  if (top && left) return 'tl';
  if (top && !left) return 'tr';
  if (!top && left) return 'bl';
  return 'br';
}

function oppositeCorner(c: Corner): Corner {
  return c === 'tl' ? 'br' : c === 'tr' ? 'bl' : c === 'bl' ? 'tr' : 'tl';
}

export function DraggableResizablePiP({
  partnerName,
  callStatus,
  callMode,
  isMuted,
  isCameraOff,
  speakerOn,
  remoteHasVideo,
  isInputFocused,
  connectionQuality,
  localVideoRef,
  remoteVideoRef,
  onToggleMute,
  onToggleCamera,
  onToggleSpeaker,
  onEndCall,
}: DraggableResizablePiPProps) {
  const { getSafeZoneRects } = useSafeZones();

  const clampToSafeZones = useCallback(
    (x: number, y: number, w: number, h: number): { x: number; y: number } => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let cx = Math.max(EDGE_MARGIN, Math.min(vw - w - EDGE_MARGIN, x));
      let cy = Math.max(TOP_SAFE, Math.min(vh - h - BOTTOM_SAFE, y));

      const zones = getSafeZoneRects();
      for (const zone of zones) {
        if (rectsOverlap({ x: cx, y: cy, w, h }, zone)) {
          const aboveY = zone.top - h - 10;
          const belowY = zone.bottom + 10;
          if (aboveY >= TOP_SAFE) {
            cy = aboveY;
          } else if (belowY + h <= vh - BOTTOM_SAFE) {
            cy = belowY;
          } else {
            cx = cx + w / 2 < vw / 2 ? EDGE_MARGIN : vw - w - EDGE_MARGIN;
          }
        }
      }
      return { x: Math.round(cx), y: Math.round(cy) };
    },
    [getSafeZoneRects]
  );

  const [expanded, setExpanded] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [ghostMode, setGhostMode] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const [width, setWidth] = useState<number>(() => clampWidth(readStoredPos()?.width ?? 180));
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const stored = readStoredPos();
    const w = clampWidth(stored?.width ?? 180);
    const h = getPiPHeight(w, false);
    if (stored) return clampToSafeZones(stored.x, stored.y, w, h);
    const c = cornerCoords('tr', w, h);
    return clampToSafeZones(c.x, c.y, w, h);
  });
  const [corner, setCorner] = useState<Corner>(() => readStoredPos()?.corner ?? 'tr');
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    moved: boolean;
  } | null>(null);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);
  const pinchStartRef = useRef<{ dist: number; width: number } | null>(null);
  const savedBeforeInputRef = useRef<{ x: number; y: number; width: number; corner: Corner } | null>(null);

  // Re-clamp on viewport resize / orientation change / safe-zone scroll
  useEffect(() => {
    const onResize = () => {
      const stored = readStoredPos();
      const nextW = clampWidth(stored?.width ?? width);
      const nextH = getPiPHeight(nextW, expanded);
      setWidth(nextW);
      setPos((prev) => clampToSafeZones(prev.x, prev.y, nextW, nextH));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('scroll', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('scroll', onResize);
    };
  }, [clampToSafeZones, expanded, width]);

  // Auto-hide: slide to smallest corner & dim to 60% while answer input is focused
  useEffect(() => {
    if (isInputFocused) {
      savedBeforeInputRef.current = { x: pos.x, y: pos.y, width, corner };
      const tiny = 96;
      const h = getPiPHeight(tiny, false);
      const topCorner = cornerCoords('tr', tiny, h);
      setExpanded(false);
      setWidth(tiny);
      setPos(clampToSafeZones(topCorner.x, topCorner.y, tiny, h));
    } else if (savedBeforeInputRef.current) {
      const restore = savedBeforeInputRef.current;
      savedBeforeInputRef.current = null;
      const w = clampWidth(restore.width);
      const h = getPiPHeight(w, expanded);
      setWidth(w);
      setCorner(restore.corner);
      setPos(clampToSafeZones(restore.x, restore.y, w, h));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInputFocused]);

  const snapToCorner = useCallback(
    (targetCorner: Corner, nextW = width, nextExpanded = expanded) => {
      const h = getPiPHeight(nextW, nextExpanded);
      const coords = cornerCoords(targetCorner, nextW, h);
      const safe = clampToSafeZones(coords.x, coords.y, nextW, h);
      setCorner(targetCorner);
      setPos(safe);
      writeStoredPos({ x: safe.x, y: safe.y, width: nextW, corner: targetCorner });
      triggerHaptic('light');
    },
    [clampToSafeZones, expanded, width]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-resize-handle="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = Date.now();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      vx: 0,
      vy: 0,
      moved: false,
    };
    setIsDragging(true);

    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      if (dragRef.current && !dragRef.current.moved) {
        triggerHaptic('medium');
        setMenuOpen(true);
      }
    }, 480);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeRef.current) {
      const delta = resizeRef.current.startX - e.clientX;
      const nextW = clampWidth(resizeRef.current.startW + delta);
      const h = getPiPHeight(nextW, expanded);
      setWidth(nextW);
      setPos((p) => clampToSafeZones(p.x, p.y, nextW, h));
      return;
    }

    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 6) {
      d.moved = true;
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
    const now = Date.now();
    const dt = Math.max(8, now - d.lastTime);
    d.vx = (e.clientX - d.lastX) / dt;
    d.vy = (e.clientY - d.lastY) / dt;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastTime = now;

    const h = getPiPHeight(width, expanded);
    setPos(clampToSafeZones(d.originX + dx, d.originY + dy, width, h));
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (resizeRef.current) {
      resizeRef.current = null;
      writeStoredPos({ x: pos.x, y: pos.y, width, corner });
      triggerHaptic('light');
      return;
    }

    const d = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    if (!d) return;

    if (!d.moved) {
      const now = Date.now();
      if (now - lastTapRef.current < 260) {
        lastTapRef.current = 0;
        snapToCorner(oppositeCorner(corner));
      } else {
        lastTapRef.current = now;
        window.setTimeout(() => {
          if (lastTapRef.current === now && !menuOpen) {
            setExpanded((prev) => {
              const next = !prev;
              const targetW = next ? clampWidth(Math.max(width, 232)) : width;
              setWidth(targetW);
              const h = getPiPHeight(targetW, next);
              setPos((p) => clampToSafeZones(p.x, p.y, targetW, h));
              return next;
            });
          }
        }, 260);
      }
      return;
    }

    // Swipe down fast -> minimize to floating heart-tab (never ends call!)
    if (d.vy > 0.9 && d.lastY - d.startY > 65) {
      setMinimized(true);
      setMenuOpen(false);
      triggerHaptic('light');
      return;
    }

    // Inertia projection + snap to nearest corner clamped outside safe zones
    const h = getPiPHeight(width, expanded);
    const projectedX = pos.x + d.vx * 160;
    const projectedY = pos.y + d.vy * 160;
    const target = nearestCorner(projectedX, projectedY, width, h);
    snapToCorner(target);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (!pinchStartRef.current) {
        pinchStartRef.current = { dist, width };
      } else {
        const ratio = dist / pinchStartRef.current.dist;
        const nextW = clampWidth(pinchStartRef.current.width * ratio);
        setWidth(nextW);
        const h = getPiPHeight(nextW, expanded);
        setPos((p) => clampToSafeZones(p.x, p.y, nextW, h));
      }
    }
  };
  const handleTouchEnd = () => {
    if (pinchStartRef.current) {
      writeStoredPos({ x: pos.x, y: pos.y, width, corner });
    }
    pinchStartRef.current = null;
  };

  const dotColor =
    callStatus === 'calling'
      ? 'var(--warn)'
      : connectionQuality === 'poor'
        ? 'var(--danger)'
        : connectionQuality === 'fair'
          ? 'var(--warn)'
          : 'var(--success)';

  const opacityValue = ghostMode ? 0.3 : isInputFocused ? 0.6 : 1;

  if (minimized) {
    return <PiPHeartTab dotColor={dotColor} onExpand={() => setMinimized(false)} />;
  }

  const pipH = getPiPHeight(width, expanded);

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        width: `${width}px`,
        height: `${pipH}px`,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        opacity: opacityValue,
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--card-shadow)',
        transition: isDragging
          ? 'opacity 180ms ease'
          : 'transform 280ms var(--ease-enter), width 220ms var(--ease-enter), height 220ms var(--ease-enter), opacity 180ms ease',
        touchAction: 'none',
      }}
      className="fixed left-0 top-0 z-40 cursor-grab select-none overflow-hidden rounded-2xl border active:cursor-grabbing"
    >
      {/* Video / Audio Surface */}
      <div
        className="relative h-full w-full overflow-hidden"
        style={{ backgroundColor: 'var(--media-bg)' }}
      >
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`h-full w-full object-cover ${remoteHasVideo ? 'opacity-100' : 'opacity-0'}`}
        />
        {!remoteHasVideo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center">
            <span
              className="max-w-full truncate font-display text-sm"
              style={{ color: 'var(--media-text)' }}
            >
              {partnerName || 'Partner'}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--media-text-muted)' }}>
              {callStatus === 'calling' ? 'Connecting…' : 'Voice active'}
            </span>
          </div>
        )}

        {/* Local camera mini inset */}
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          style={{
            transform: mirrored ? 'scaleX(-1)' : 'none',
            borderColor: 'var(--media-border)',
          }}
          className={`absolute bottom-1.5 right-1.5 h-10 w-14 rounded-md border object-cover ${
            isCameraOff || callMode !== 'video' ? 'hidden' : ''
          }`}
        />

        {/* Connection quality dot on edge */}
        <span
          className="absolute left-2 top-2 h-2.5 w-2.5 rounded-full border"
          style={{ backgroundColor: dotColor, borderColor: 'var(--media-bg)' }}
          title={
            callStatus === 'calling'
              ? 'Connecting'
              : connectionQuality === 'poor'
                ? 'Weak connection'
                : 'Connected'
          }
        />

        {/* Expanded "● Not recorded" pill */}
        {expanded && (
          <span
            style={{
              backgroundColor: 'var(--media-overlay-bg)',
              color: 'var(--media-text)',
            }}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--primary)' }}
            />
            Not recorded
          </span>
        )}

        {/* Expanded Quick Controls */}
        {expanded && !menuOpen && (
          <div
            style={{
              background: `linear-gradient(to top, var(--media-scrim), transparent)`,
            }}
            className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 p-2"
          >
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              style={{
                backgroundColor: 'var(--media-control-bg)',
                color: 'var(--media-text)',
              }}
              className="rounded-full p-2"
            >
              {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              aria-label={isCameraOff ? 'Camera on' : 'Camera off'}
              style={{
                backgroundColor: 'var(--media-control-bg)',
                color: 'var(--media-text)',
              }}
              className="rounded-full p-2"
            >
              {isCameraOff ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleSpeaker}
              aria-label={speakerOn ? 'Mute speaker' : 'Unmute speaker'}
              style={{
                backgroundColor: 'var(--media-control-bg)',
                color: 'var(--media-text)',
              }}
              className="rounded-full p-2"
            >
              {speakerOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize to heart tab"
              style={{
                backgroundColor: 'var(--media-control-bg)',
                color: 'var(--media-text)',
              }}
              className="rounded-full p-2"
            >
              <Heart className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onEndCall}
              aria-label="End call"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary)',
              }}
              className="rounded-full p-2"
            >
              <PhoneOff className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Long-press menu */}
        {menuOpen && (
          <div
            style={{
              backgroundColor: 'var(--media-overlay-bg)',
              color: 'var(--media-text)',
            }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-[11px] backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => {
                setGhostMode((g) => !g);
                setMenuOpen(false);
              }}
              style={{ backgroundColor: 'var(--media-control-bg)' }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5"
            >
              <Ghost className="h-3 w-3" />
              {ghostMode ? 'Full opacity' : 'Ghost 30%'}
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMute();
                setMenuOpen(false);
              }}
              style={{ backgroundColor: 'var(--media-control-bg)' }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5"
            >
              {isMuted ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
              {isMuted ? 'Unmute' : 'Mute self'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMirrored((m) => !m);
                setMenuOpen(false);
              }}
              style={{ backgroundColor: 'var(--media-control-bg)' }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5"
            >
              <FlipHorizontal2 className="h-3 w-3" />
              Flip camera
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onEndCall();
              }}
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary)',
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 font-semibold"
            >
              <PhoneOff className="h-3 w-3" />
              End call
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              style={{ color: 'var(--media-text-muted)' }}
              className="text-[10px]"
            >
              Close
            </button>
          </div>
        )}

        {/* Corner Resize Handle */}
        <button
          type="button"
          data-resize-handle="true"
          aria-label="Resize call window"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            resizeRef.current = { startX: e.clientX, startW: width };
          }}
          style={{ backgroundColor: 'var(--media-control-bg)' }}
          className="absolute bottom-0 left-0 h-6 w-6 cursor-nwse-resize rounded-tr-lg"
          title="Drag to resize"
        />
      </div>
    </div>
  );
}
