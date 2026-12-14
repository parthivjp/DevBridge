"use client";

import { useWebRTC } from "../../hooks/useWebRTC";
import type { Socket } from "socket.io-client";
import { useEffect, useRef } from "react";

export function VideoPanel({ socket, sessionId, role }: { socket: Socket | null; sessionId: string; role: "mentor" | "student" }) {
  const media = useWebRTC(socket, sessionId, role);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = media.localStream;
  }, [media.localStream]);
  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = media.remoteStream;
  }, [media.remoteStream]);
  return (
    <section className="rounded-lg border border-zinc-800 p-4">
      <div className="grid grid-cols-2 gap-2">
        <video ref={localVideo} className="aspect-video w-full rounded bg-zinc-900" autoPlay muted playsInline />
        <video ref={remoteVideo} className="aspect-video w-full rounded bg-zinc-900" autoPlay playsInline />
      </div>
      {media.error && <p role="alert" className="mt-3 text-sm text-red-400">{media.error}</p>}
      <p className="mt-2 text-xs text-zinc-400">Status: {media.status}</p>
      <div className="mt-3 flex gap-2">
        <button onClick={media.start} className="rounded bg-cyan-400 px-3 py-2 text-sm font-semibold text-zinc-950">Start media</button>
        <button onClick={() => media.toggleTrack("audio")} className="rounded border border-zinc-700 px-3 py-2 text-sm">Mic</button>
        <button onClick={() => media.toggleTrack("video")} className="rounded border border-zinc-700 px-3 py-2 text-sm">Camera</button>
      </div>
    </section>
  );
}
