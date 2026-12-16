"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { socketEvents, type SignalingPayload } from "@devbridge/shared";

type Role = "mentor" | "student";

export function useWebRTC(socket: Socket | null, sessionId: string, role: Role) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState("Media not started");
  const [error, setError] = useState("");
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const peer = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const remote = useRef<MediaStream | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const localCandidates = useRef<RTCIceCandidateInit[]>([]);
  const roomJoined = useRef(false);
  const canSignalIce = useRef(false);

  const closeMedia = useCallback(() => {
    peer.current?.close();
    peer.current = null;
    local.current?.getTracks().forEach((track) => track.stop());
    local.current = null;
    remote.current = null;
    pendingCandidates.current = [];
    localCandidates.current = [];
    roomJoined.current = false;
    canSignalIce.current = false;
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const activeSocket = socket;
    const connection = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });
    peer.current = connection;
    connection.ontrack = (event) => {
      const stream = event.streams[0] ?? remote.current ?? new MediaStream();
      if (!event.streams[0] && !stream.getTracks().some((track) => track.id === event.track.id)) {
        stream.addTrack(event.track);
      }
      remote.current = stream;
      setRemoteStream(stream);
      setStatus("Connected");
    };
    connection.onicecandidate = (event) => {
      const candidate = event.candidate;
      if (!candidate) return;
      const payload = {
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex
      };
      if (!activeSocket.connected || !roomJoined.current || !canSignalIce.current) {
        localCandidates.current.push(payload);
        return;
      }
      activeSocket.emit(socketEvents.signaling, { sessionId, type: "ice", candidate: payload });
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === "connected") setStatus("Connected");
      else if (connection.connectionState === "failed") setStatus("Connection failed");
      else if (connection.connectionState === "disconnected") setStatus("Connection interrupted");
    };

    async function sendOffer() {
      const activePeer = peer.current;
      if (role !== "mentor" || !local.current || !activePeer || activePeer.signalingState !== "stable") return;
      const offer = await activePeer.createOffer();
      await activePeer.setLocalDescription(offer);
      canSignalIce.current = true;
      if (offer.sdp) activeSocket.emit(socketEvents.signaling, { sessionId, type: "offer", sdp: offer.sdp });
      for (const candidate of localCandidates.current.splice(0)) {
        activeSocket.emit(socketEvents.signaling, { sessionId, type: "ice", candidate });
      }
    }

    const onPeerReady = (payload: { sessionId: string; userId: string }) => {
      if (payload.sessionId !== sessionId || !local.current) return;
      if (role === "mentor") {
        void sendOffer().catch(() => setError("Unable to start the video connection."));
      } else {
        activeSocket.emit(socketEvents.peerReady, { sessionId });
      }
    };

    const onSignal = async (payload: SignalingPayload & { senderId?: string }) => {
      if (payload.sessionId !== sessionId || payload.senderId === undefined) return;
      try {
        if (payload.type === "offer") {
          await connection.setRemoteDescription({ type: "offer", sdp: payload.sdp });
          for (const candidate of pendingCandidates.current.splice(0)) {
            await connection.addIceCandidate(candidate);
          }
          const answer = await connection.createAnswer();
          await connection.setLocalDescription(answer);
          canSignalIce.current = true;
          if (answer.sdp) activeSocket.emit(socketEvents.signaling, { sessionId, type: "answer", sdp: answer.sdp });
          for (const candidate of localCandidates.current.splice(0)) {
            activeSocket.emit(socketEvents.signaling, { sessionId, type: "ice", candidate });
          }
        } else if (payload.type === "answer") {
          await connection.setRemoteDescription({ type: "answer", sdp: payload.sdp });
          for (const candidate of pendingCandidates.current.splice(0)) {
            await connection.addIceCandidate(candidate);
          }
        } else if (connection.remoteDescription) {
          await connection.addIceCandidate(payload.candidate);
        } else {
          pendingCandidates.current.push(payload.candidate);
        }
      } catch {
        setError("Unable to negotiate the video connection. Try restarting media.");
      }
    };

    const signalReady = () => {
      const stream = local.current;
      roomJoined.current = true;
      if (stream) {
        activeSocket.emit(socketEvents.mediaState, {
          sessionId,
          microphone: stream.getAudioTracks().some((track) => track.enabled),
          camera: stream.getVideoTracks().some((track) => track.enabled)
        });
        activeSocket.emit(socketEvents.peerReady, { sessionId });
      }
    };
    const onJoined = (payload: { sessionId: string }) => {
      if (payload.sessionId === sessionId) signalReady();
    };
    const onDisconnect = () => {
      roomJoined.current = false;
      canSignalIce.current = false;
    };
    const onEnded = (payload: { sessionId: string }) => {
      if (payload.sessionId !== sessionId) return;
      closeMedia();
      setStatus("Session ended");
    };

    activeSocket.on(socketEvents.peerReady, onPeerReady);
    activeSocket.on(socketEvents.signaling, onSignal);
    activeSocket.on(socketEvents.sessionJoined, onJoined);
    activeSocket.on(socketEvents.sessionEnded, onEnded);
    activeSocket.on("disconnect", onDisconnect);
    return () => {
      activeSocket.off(socketEvents.peerReady, onPeerReady);
      activeSocket.off(socketEvents.signaling, onSignal);
      activeSocket.off(socketEvents.sessionJoined, onJoined);
      activeSocket.off(socketEvents.sessionEnded, onEnded);
      activeSocket.off("disconnect", onDisconnect);
      closeMedia();
    };
  }, [socket, sessionId, role, closeMedia]);

  const start = useCallback(async () => {
    if (!socket || !peer.current) {
      setError("The session connection is not ready yet.");
      return;
    }
    if (local.current) return;
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      if (!peer.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      local.current = stream;
      setLocalStream(stream);
      stream.getTracks().forEach((track) => peer.current?.addTrack(track, stream));
      setMicrophoneEnabled(true);
      setCameraEnabled(true);
      setStatus("Waiting for the other participant");
      socket.emit(socketEvents.mediaState, { sessionId, microphone: true, camera: true });
      socket.emit(socketEvents.peerReady, { sessionId });
    } catch (reason) {
      const errorName = reason instanceof DOMException ? reason.name : "";
      if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError") {
        setError("Allow camera and microphone access in your browser settings, then try again.");
      } else if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
        setError("No camera or microphone was found on this device.");
      } else {
        setError("Unable to start camera and microphone. Check that they are available and not in use.");
      }
      setStatus("Media unavailable");
    }
  }, [socket, sessionId]);

  const toggleTrack = useCallback((kind: "audio" | "video") => {
    const tracks = kind === "audio" ? local.current?.getAudioTracks() : local.current?.getVideoTracks();
    if (!tracks?.length) {
      setError(kind === "audio" ? "Start media before changing the microphone." : "Start media before changing the camera.");
      return;
    }
    const enabled = !tracks[0]!.enabled;
    tracks.forEach((track) => { track.enabled = enabled; });
    if (kind === "audio") setMicrophoneEnabled(enabled);
    else setCameraEnabled(enabled);
    socket?.emit(socketEvents.mediaState, {
      sessionId,
      microphone: kind === "audio" ? enabled : microphoneEnabled,
      camera: kind === "video" ? enabled : cameraEnabled
    });
    setError("");
  }, [socket, sessionId, microphoneEnabled, cameraEnabled]);

  return {
    localStream,
    remoteStream,
    status,
    error,
    start,
    toggleTrack,
    microphoneEnabled,
    cameraEnabled
  };
}
