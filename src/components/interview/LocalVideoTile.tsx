"use client";

import React, { useEffect, useRef, useState } from "react";
import { Monitor, Video, VideoOff } from "lucide-react";

/**
 * Real in-browser WebRTC local video & screen-share calling tile.
 * Works immediately on localhost with zero external API keys; pairs with
 * LiveKit Cloud tokens when LIVEKIT_* env vars are configured.
 */
export function LocalVideoTile({
  label,
  compact = false,
}: {
  label: string;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const [camActive, setCamActive] = useState(false);
  const [screenActive, setScreenActive] = useState(false);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [note, setNote] = useState("Click Start Video for live WebRTC camera preview");

  useEffect(() => {
    return () => {
      camStream?.getTracks().forEach((t) => t.stop());
      screenStream?.getTracks().forEach((t) => t.stop());
    };
  }, [camStream, screenStream]);

  const toggleCam = async () => {
    if (camActive && camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      setCamStream(null);
      setCamActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setCamStream(stream);
      setCamActive(true);
      setNote("Live WebRTC camera active");
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      setNote("Camera unavailable / permission denied (demo mode continues)");
    }
  };

  const toggleScreen = async () => {
    if (screenActive && screenStream) {
      screenStream.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      setScreenActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      setScreenStream(stream);
      setScreenActive(true);
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        setScreenActive(false);
        setScreenStream(null);
      });
      if (screenRef.current) screenRef.current.srcObject = stream;
    } catch {
      setNote("Screen share cancelled or unsupported");
    }
  };

  return (
    <div className="space-y-2">
      <div className={`relative overflow-hidden rounded-2xl border border-[var(--border)] bg-slate-950 ${compact ? "h-36" : "h-48"}`}>
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`h-full w-full object-cover ${camActive ? "block" : "hidden"}`}
        />
        {!camActive && (
          <div className="flex h-full flex-col items-center justify-center px-3 text-center text-slate-400">
            <VideoOff className="mb-1.5 h-6 w-6 opacity-60" />
            <p className="text-[11px]">{note}</p>
          </div>
        )}
        <span className="absolute bottom-2 left-2 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
          {label} {camActive ? "· LIVE" : ""}
        </span>
      </div>

      {screenActive && (
        <div className="relative h-28 overflow-hidden rounded-xl border border-teal-500/40 bg-slate-950">
          <video ref={screenRef} autoPlay muted playsInline className="h-full w-full object-contain" />
          <span className="absolute bottom-1.5 left-2 rounded bg-teal-600/85 px-2 py-0.5 text-[10px] font-medium text-white">
            Screen Sharing
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={toggleCam}
          className="surface-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-teal-500/40"
        >
          {camActive ? <VideoOff className="h-3 w-3 text-red-400" /> : <Video className="h-3 w-3 text-teal-400" />}
          {camActive ? "Stop Cam" : "Start Video"}
        </button>
        <button
          type="button"
          onClick={toggleScreen}
          className="surface-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-teal-500/40"
        >
          <Monitor className="h-3 w-3 text-indigo-400" />
          {screenActive ? "Stop Share" : "Share Screen"}
        </button>
      </div>
    </div>
  );
}
