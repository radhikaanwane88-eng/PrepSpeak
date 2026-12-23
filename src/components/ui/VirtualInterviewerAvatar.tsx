"use client";

import React from "react";
import { motion } from "framer-motion";
import { Mic } from "lucide-react";
import { Avatar3D } from "./Avatar3D";
import type { InterviewMode } from "@/lib/store/types";

export function VirtualInterviewerAvatar({
  mode,
  state,
  audioLevel,
}: {
  mode: InterviewMode;
  state: "idle" | "listening" | "speaking" | "thinking";
  audioLevel: number;
}) {
  if (mode === "voice_only") {
    const bars = Array.from({ length: 18 });
    return (
      <div className="flex flex-col items-center gap-4 py-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 text-white shadow-xl">
          <Mic className="h-7 w-7" />
        </div>
        <div className="flex h-12 items-center gap-1" aria-label="Live voice waveform">
          {bars.map((_, i) => {
            const h =
              state === "speaking" || state === "listening"
                ? 10 + Math.abs(Math.sin(i * 0.7 + audioLevel * 10)) * 34
                : 8;
            return (
              <motion.span
                key={i}
                animate={{ height: h }}
                transition={{ duration: 0.18 }}
                className="w-1.5 rounded-full bg-gradient-to-t from-teal-500 to-indigo-400"
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === "animated_avatar") {
    return <Avatar3D size={196} audioLevel={audioLevel} state={state} />;
  }

  // Human-like virtual interviewer portrait with animated lip-sync & speaking glow
  const mouthHeight = state === "speaking" ? 4 + audioLevel * 8 : 2;
  return (
    <div className="relative flex flex-col items-center">
      <div
        className={`relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-3xl border-2 bg-gradient-to-b from-slate-800 via-slate-900 to-indigo-950 shadow-2xl transition ${
          state === "speaking"
            ? "border-teal-400 shadow-teal-500/30"
            : "border-white/15"
        }`}
      >
        <svg viewBox="0 0 180 180" className="h-full w-full" role="img" aria-label="Virtual human AI interviewer">
          {/* Shoulders & blazer */}
          <path d="M22 180 Q90 124 158 180 Z" fill="#1e293b" />
          <path d="M68 140 L90 176 L112 140 Z" fill="#e2e8f0" />
          <path d="M84 146 L90 176 L96 146 Z" fill="#0d9488" />
          {/* Neck */}
          <rect x="78" y="114" width="24" height="30" rx="8" fill="#e2b49a" />
          {/* Hair back */}
          <ellipse cx="90" cy="78" rx="44" ry="48" fill="#0f172a" />
          {/* Face */}
          <ellipse cx="90" cy="82" rx="34" ry="40" fill="#f1c7ae" />
          {/* Hair top */}
          <path d="M54 74 Q64 32 104 38 Q126 42 126 76 Q106 54 68 58 Z" fill="#111827" />
          {/* Eyes with gentle blink */}
          <g>
            <circle cx="77" cy="80" r="3.4" fill="#0f172a" />
            <circle cx="103" cy="80" r="3.4" fill="#0f172a" />
            <circle cx="78.2" cy="78.8" r="1.1" fill="#ffffff" />
            <circle cx="104.2" cy="78.8" r="1.1" fill="#ffffff" />
          </g>
          {/* Eyebrows */}
          <path d="M69 72 Q77 68 85 72" fill="none" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
          <path d="M95 72 Q103 68 111 72" fill="none" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
          {/* Lip-synced mouth */}
          <ellipse cx="90" cy="103" rx="9" ry={mouthHeight / 2 + 1.5} fill="#be5a5a" />
          {/* Headset mic */}
          <path d="M56 78 Q56 106 78 106" fill="none" stroke="#2dd4bf" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="80" cy="106" r="3" fill="#2dd4bf" />
        </svg>
        <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-medium text-teal-300 backdrop-blur">
          {state === "speaking" ? "Speaking…" : state === "thinking" ? "Thinking…" : "Maya · AI Host"}
        </span>
      </div>
    </div>
  );
}
