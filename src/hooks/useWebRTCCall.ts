import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallPreference, ClientCommand } from '../shared/types.ts';

export type CallStatus = 'idle' | 'calling' | 'incoming' | 'connected';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWebRTCCall(
  send: (cmd: ClientCommand) => void,
  partnerConnected: boolean
) {
  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [callMode, setCallMode] = useState<CallPreference>('off');
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [remoteHasVideo, setRemoteHasVideo] = useState(false);
  const [incomingCall, setIncomingCall] = useState<{ mode: 'audio' | 'video'; fromPlayerId: string } | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);

  const attachStreams = useCallback(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
      remoteAudioRef.current.muted = !speakerOn;
    }
  }, [speakerOn]);

  const cleanupMedia = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];
    pendingOfferRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setCallStatus('idle');
    setCallMode('off');
    setIsMuted(false);
    setIsCameraOff(false);
    setRemoteHasVideo(false);
    setIncomingCall(null);
  }, []);

  const acquireStream = useCallback(async (mode: 'audio' | 'video'): Promise<MediaStream | null> => {
    setCallError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCallError('Calls are not supported in this browser window. The game continues normally.');
      return null;
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: mode === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });
    } catch {
      if (mode === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          });
          setCallError('Camera permission unavailable — continued with voice only.');
          return audioOnly;
        } catch {
          setCallError('Microphone access was denied. You can still keep playing by text.');
          return null;
        }
      }
      setCallError('Microphone access was denied. You can still keep playing by text.');
      return null;
    }
  }, []);

  const createPeerConnection = useCallback(
    (stream: MediaStream) => {
      if (pcRef.current) pcRef.current.close();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;
      attachStreams();

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remoteStream.addTrack(track);
          if (track.kind === 'video') setRemoteHasVideo(track.enabled);
        });
        attachStreams();
        setCallStatus('connected');
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          send({
            type: 'rtc:signal',
            signalType: 'ice-candidate',
            payload: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setCallStatus('connected');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupMedia();
          setCallError('Call dropped — your game continues right where you left off.');
          send({ type: 'call:set_media', activeMode: 'off', isMuted: false, isCameraOff: false });
        }
      };

      return pc;
    },
    [attachStreams, cleanupMedia, send]
  );

  const startCall = useCallback(
    async (mode: 'audio' | 'video') => {
      if (!partnerConnected) {
        setCallError('Wait for your partner to join the room before starting a call.');
        return;
      }
      const stream = await acquireStream(mode);
      if (!stream) return;

      const actualMode: 'audio' | 'video' = stream.getVideoTracks().length > 0 ? 'video' : 'audio';
      localStreamRef.current = stream;
      setCallMode(actualMode);
      setIsMuted(false);
      setIsCameraOff(actualMode !== 'video');
      setCallStatus('calling');
      attachStreams();

      const pc = createPeerConnection(stream);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      send({ type: 'call:set_media', activeMode: actualMode, isMuted: false, isCameraOff: actualMode !== 'video' });
      send({ type: 'rtc:signal', signalType: 'call-request', payload: { mode: actualMode } });
      send({ type: 'rtc:signal', signalType: 'offer', payload: offer });
    },
    [acquireStream, attachStreams, createPeerConnection, partnerConnected, send]
  );

  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const stream = await acquireStream(incomingCall.mode);
    if (!stream) {
      send({ type: 'rtc:signal', signalType: 'call-decline' });
      setIncomingCall(null);
      setCallStatus('idle');
      return;
    }

    const actualMode: 'audio' | 'video' = stream.getVideoTracks().length > 0 ? 'video' : 'audio';
    localStreamRef.current = stream;
    setCallMode(actualMode);
    setIsMuted(false);
    setIsCameraOff(actualMode !== 'video');
    setIncomingCall(null);
    setCallStatus('connected');
    attachStreams();

    const pc = createPeerConnection(stream);
    if (pendingOfferRef.current) {
      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
      pendingOfferRef.current = null;
      for (const c of pendingCandidatesRef.current) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        } catch {
          // ignore
        }
      }
      pendingCandidatesRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({ type: 'rtc:signal', signalType: 'answer', payload: answer });
    }

    send({ type: 'call:set_media', activeMode: actualMode, isMuted: false, isCameraOff: actualMode !== 'video' });
    send({ type: 'rtc:signal', signalType: 'media-state', payload: { videoEnabled: actualMode === 'video' } });
  }, [acquireStream, attachStreams, createPeerConnection, incomingCall, send]);

  const declineIncomingCall = useCallback(() => {
    setIncomingCall(null);
    setCallStatus('idle');
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    send({ type: 'rtc:signal', signalType: 'call-decline' });
  }, [send]);

  const endCall = useCallback(() => {
    cleanupMedia();
    send({ type: 'call:set_media', activeMode: 'off', isMuted: false, isCameraOff: false });
    send({ type: 'rtc:signal', signalType: 'call-end' });
  }, [cleanupMedia, send]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsMuted(next);
    send({ type: 'call:set_media', activeMode: callMode, isMuted: next, isCameraOff });
  }, [callMode, isCameraOff, isMuted, send]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    if (!stream) return;

    const existing = stream.getVideoTracks()[0];
    if (existing) {
      const nextOff = !isCameraOff;
      existing.enabled = !nextOff;
      setIsCameraOff(nextOff);
      const nextMode: CallPreference = nextOff ? 'audio' : 'video';
      setCallMode(nextMode);
      send({ type: 'call:set_media', activeMode: nextMode, isMuted, isCameraOff: nextOff });
      send({ type: 'rtc:signal', signalType: 'media-state', payload: { videoEnabled: !nextOff } });
      return;
    }

    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      const track = videoStream.getVideoTracks()[0];
      if (track) {
        stream.addTrack(track);
        if (pc) {
          pc.addTrack(track, stream);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          send({ type: 'rtc:signal', signalType: 'offer', payload: offer });
        }
        setCallMode('video');
        setIsCameraOff(false);
        attachStreams();
        send({ type: 'call:set_media', activeMode: 'video', isMuted, isCameraOff: false });
        send({ type: 'rtc:signal', signalType: 'media-state', payload: { videoEnabled: true } });
      }
    } catch {
      setCallError('Camera could not be enabled — continuing with voice only.');
    }
  }, [attachStreams, isCameraOff, isMuted, send]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerOn((prev) => {
      const next = !prev;
      if (remoteAudioRef.current) {
        remoteAudioRef.current.muted = !next;
      }
      return next;
    });
  }, []);

  const handleRtcSignal = useCallback(
    async (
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
    ) => {
      if (signalType === 'call-request') {
        const mode = (payload as { mode?: 'audio' | 'video' })?.mode === 'video' ? 'video' : 'audio';
        setIncomingCall({ mode, fromPlayerId });
        setCallStatus('incoming');
        setCallError(null);
      } else if (signalType === 'offer') {
        const offer = payload as RTCSessionDescriptionInit;
        if (pcRef.current && callStatus === 'connected') {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pcRef.current.createAnswer();
          await pcRef.current.setLocalDescription(answer);
          send({ type: 'rtc:signal', signalType: 'answer', payload: answer });
        } else {
          pendingOfferRef.current = offer;
        }
      } else if (signalType === 'answer') {
        const answer = payload as RTCSessionDescriptionInit;
        if (pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
          for (const c of pendingCandidatesRef.current) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
            } catch {
              // ignore
            }
          }
          pendingCandidatesRef.current = [];
          setCallStatus('connected');
        }
      } else if (signalType === 'ice-candidate') {
        const cand = payload as RTCIceCandidateInit;
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // ignore
          }
        } else {
          pendingCandidatesRef.current.push(cand);
        }
      } else if (signalType === 'media-state') {
        setRemoteHasVideo(Boolean((payload as { videoEnabled?: boolean })?.videoEnabled));
      } else if (signalType === 'call-decline') {
        cleanupMedia();
        setCallError('Your partner declined the call for now. Game continues smoothly.');
        send({ type: 'call:set_media', activeMode: 'off', isMuted: false, isCameraOff: false });
      } else if (signalType === 'call-end') {
        cleanupMedia();
        send({ type: 'call:set_media', activeMode: 'off', isMuted: false, isCameraOff: false });
      }
    },
    [callStatus, cleanupMedia, send]
  );

  useEffect(() => {
    attachStreams();
  }, [attachStreams, callMode, callStatus]);

  useEffect(() => {
    return () => cleanupMedia();
  }, [cleanupMedia]);

  return {
    callStatus,
    callMode,
    isMuted,
    isCameraOff,
    speakerOn,
    remoteHasVideo,
    incomingCall,
    callError,
    setCallError,
    localVideoRef,
    remoteVideoRef,
    remoteAudioRef,
    startCall,
    acceptIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleSpeaker,
    handleRtcSignal,
  };
}
