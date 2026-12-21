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
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow !text-[10px]">Face-to-face</p>
          <h2 className="mt-1 font-semibold">Video room</h2>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-slate-950/40 px-2.5 py-1 text-[10px] capitalize text-slate-400">{media.status}</span>
      </header>
      <div className="grid grid-cols-2 gap-2">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-950">
          <video ref={localVideo} className="aspect-video w-full object-cover" autoPlay muted playsInline />
          {!media.localStream && <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-900 to-slate-950"><span className="grid h-10 w-10 place-items-center rounded-full border border-cyan-300/15 bg-cyan-300/[0.06] text-sm font-semibold text-cyan-100">You</span></div>}
          <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-1 text-[10px] text-slate-200">You</span>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-950">
          <video ref={remoteVideo} className="aspect-video w-full object-cover" autoPlay playsInline />
          {!media.remoteStream && <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-900 to-slate-950"><span className="grid h-10 w-10 place-items-center rounded-full border border-violet-300/15 bg-violet-300/[0.06] text-sm font-semibold text-violet-100">{role === "mentor" ? "S" : "M"}</span></div>}
          <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-1 text-[10px] text-slate-200">{role === "mentor" ? "Student" : "Mentor"}</span>
        </div>
      </div>
      {media.error && <p role="alert" className="mt-3 rounded-xl border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 text-xs text-rose-200">{media.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={!!media.localStream} onClick={() => void media.start()} className="button-primary !rounded-xl !px-3 !py-2 text-xs disabled:opacity-40">Enable camera &amp; mic</button>
        <button disabled={!media.localStream} onClick={() => media.toggleTrack("audio")} className="button-secondary !rounded-xl !px-3 !py-2 text-xs disabled:opacity-40">{media.microphoneEnabled ? "Mute mic" : "Unmute mic"}</button>
        <button disabled={!media.localStream} onClick={() => media.toggleTrack("video")} className="button-secondary !rounded-xl !px-3 !py-2 text-xs disabled:opacity-40">{media.cameraEnabled ? "Camera off" : "Camera on"}</button>
      </div>
    </section>
  );
}
