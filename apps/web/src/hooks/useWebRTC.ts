"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

export function useWebRTC(socket: Socket | null, sessionId: string, role: "mentor" | "student") {
  const connection = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [localMediaStream, setLocalMediaStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!socket) return;
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }]
    });
    connection.current = peer;
    peer.onconnectionstatechange = () => setStatus(peer.connectionState);
    peer.ontrack = (event) => {
      const stream = event.streams[0];
      if (stream) setRemoteStream(stream);
    };
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("webrtc:signal", {
          sessionId,
          type: "ice",
          candidate: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex
          }
        });
      }
    };
    socket.on("webrtc:signal", async (payload: {
      type: "offer" | "answer" | "ice";
      sdp?: string;
      candidate?: RTCIceCandidateInit;
    }) => {
      if (payload.type === "offer" && payload.sdp) {
        await peer.setRemoteDescription({ type: "offer", sdp: payload.sdp });
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        socket.emit("webrtc:signal", { sessionId, type: "answer", sdp: answer.sdp });
      } else if (payload.type === "answer" && payload.sdp) {
        await peer.setRemoteDescription({ type: "answer", sdp: payload.sdp });
      } else if (payload.type === "ice" && payload.candidate) {
        await peer.addIceCandidate(payload.candidate);
      }
    });
    return () => {
      socket.off("webrtc:signal");
      peer.close();
      connection.current = null;
    };
  }, [socket, sessionId]);

  const start = useCallback(async () => {
    try {
      setError("");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      setLocalMediaStream(stream);
      for (const track of stream.getTracks()) connection.current?.addTrack(track, stream);
      if (role === "mentor" && socket && connection.current) {
        setStatus("connecting");
        const offer = await connection.current.createOffer();
        await connection.current.setLocalDescription(offer);
        socket.emit("webrtc:signal", { sessionId, type: "offer", sdp: offer.sdp });
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "NotAllowedError") setError("Camera or microphone permission was denied.");
      else if (caught instanceof DOMException && caught.name === "NotFoundError") setError("No camera or microphone was found.");
      else if (caught instanceof DOMException && caught.name === "NotReadableError") setError("The camera or microphone is already in use.");
      else setError("Unable to start the camera or microphone.");
    }
  }, [role, sessionId, socket]);

  const toggleTrack = useCallback((kind: "audio" | "video") => {
    const tracks = kind === "audio" ? localStreamRef.current?.getAudioTracks() : localStreamRef.current?.getVideoTracks();
    tracks?.forEach((track) => { track.enabled = !track.enabled; });
  }, []);

  useEffect(() => () => {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  return { start, toggleTrack, localStream: localMediaStream, remoteStream, status, error };
}
