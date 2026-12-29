import { Phone, PhoneOff, Video } from 'lucide-react';
import type { CallPreference } from '../shared/types.ts';
import type { CallStatus } from '../hooks/useWebRTCCall.ts';
import { DraggableResizablePiP } from './call/DraggableResizablePiP.tsx';

interface VoiceVideoDockProps {
  partnerName: string | null;
  partnerConnected: boolean;
  bothConsentedAudio: boolean;
  bothConsentedVideo: boolean;
  isInputFocused: boolean;
  callStatus: CallStatus;
  callMode: CallPreference;
  isMuted: boolean;
  isCameraOff: boolean;
  speakerOn: boolean;
  remoteHasVideo: boolean;
  incomingCall: { mode: 'audio' | 'video' } | null;
  callError: string | null;
  onDismissError: () => void;
  onConsentNeeded?: (mode: 'audio' | 'video') => void;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  onStartCall: (mode: 'audio' | 'video') => void;
  onAcceptCall: () => void;
  onDeclineCall: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleSpeaker: () => void;
}

export function VoiceVideoDock({
  partnerName,
  partnerConnected,
  bothConsentedAudio,
  bothConsentedVideo,
  isInputFocused,
  callStatus,
  callMode,
  isMuted,
  isCameraOff,
  speakerOn,
  remoteHasVideo,
  incomingCall,
  callError,
  onDismissError,
  onConsentNeeded,
  localVideoRef,
  remoteVideoRef,
  remoteAudioRef,
  onStartCall,
  onAcceptCall,
  onDeclineCall,
  onEndCall,
  onToggleMute,
  onToggleCamera,
  onToggleSpeaker,
}: VoiceVideoDockProps) {
  const handleStart = (mode: 'audio' | 'video') => {
    const allowed = mode === 'video' ? bothConsentedVideo : bothConsentedAudio;
    if (!allowed) {
      onConsentNeeded?.(mode);
      return;
    }
    onStartCall(mode);
  };

  return (
    <>
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Incoming Call Prompt */}
      {callStatus === 'incoming' && incomingCall && (
        <div
          role="dialog"
          aria-label="Incoming call"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--accent)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="ll-page-enter fixed bottom-5 right-5 z-50 w-[min(340px,calc(100vw-2rem))] rounded-2xl border p-5"
        >
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--accent)' }}>
              Optional {incomingCall.mode === 'video' ? 'video' : 'voice'} call
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]"
              style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-2)' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--primary)' }} />
              Not recorded
            </span>
          </div>
          <p className="mt-2 font-display text-xl" style={{ color: 'var(--text)' }}>
            {partnerName || 'Your partner'} wants to call
          </p>
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              onClick={onAcceptCall}
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              className="ll-press flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              {incomingCall.mode === 'video' ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
              Accept
            </button>
            <button
              type="button"
              onClick={onDeclineCall}
              style={{ borderColor: 'var(--border)', color: 'var(--text-2)' }}
              className="min-h-[44px] rounded-xl border px-4 py-2.5 text-sm"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {/* Header Trigger Controls */}
      <div className="flex items-center gap-2">
        {callStatus === 'idle' ? (
          <>
            <button
              type="button"
              onClick={() => handleStart('audio')}
              disabled={!partnerConnected}
              title={bothConsentedAudio ? 'Start voice call' : 'Both partners must allow Voice in Lobby'}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: bothConsentedAudio ? 'var(--primary)' : 'var(--border)',
                color: 'var(--text)',
              }}
              className="ll-press inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Phone className="h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
              <span className="hidden sm:inline">Voice</span>
            </button>
            <button
              type="button"
              onClick={() => handleStart('video')}
              disabled={!partnerConnected}
              title={bothConsentedVideo ? 'Start video call' : 'Both partners must allow Video in Lobby'}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: bothConsentedVideo ? 'var(--accent)' : 'var(--border)',
                color: 'var(--text)',
              }}
              className="ll-press inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Video className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span className="hidden sm:inline">Video</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onEndCall}
            aria-label="End active call"
            style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
            className="ll-press inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            End call
          </button>
        )}
      </div>

      {/* Non-blocking call error banner */}
      {callError && (
        <div
          role="status"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
            boxShadow: 'var(--card-shadow)',
          }}
          className="ll-page-enter fixed bottom-24 left-4 z-40 flex max-w-xs items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
        >
          <span className="flex-1">{callError}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss call message"
            style={{ color: 'var(--text-2)' }}
          >
            ×
          </button>
        </div>
      )}

      {/* Draggable Resizable Safe-Zone-Clamped Floating PiP Layer */}
      {callStatus !== 'idle' && (
        <DraggableResizablePiP
          partnerName={partnerName}
          callStatus={callStatus}
          callMode={callMode}
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          speakerOn={speakerOn}
          remoteHasVideo={remoteHasVideo}
          isInputFocused={isInputFocused}
          localVideoRef={localVideoRef}
          remoteVideoRef={remoteVideoRef}
          onToggleMute={onToggleMute}
          onToggleCamera={onToggleCamera}
          onToggleSpeaker={onToggleSpeaker}
          onEndCall={onEndCall}
        />
      )}
    </>
  );
}
