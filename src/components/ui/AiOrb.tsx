"use client";

import React from "react";
import { motion } from "framer-motion";

export function AiOrb({
  audioLevel = 0.25,
  state = "idle",
  size = 148,
}: {
  audioLevel?: number;
  state?: "idle" | "listening" | "speaking" | "thinking";
  size?: number;
}) {
  const clamped = Math.max(0.05, Math.min(1, audioLevel));
  const scale = 1 + clamped * 0.22;

  const palette =
    state === "speaking"
      ? "from-teal-400 via-cyan-400 to-indigo-500"
      : state === "listening"
        ? "from-emerald-400 via-teal-400 to-sky-500"
        : state === "thinking"
          ? "from-indigo-400 via-violet-500 to-teal-400"
          : "from-teal-500/80 via-cyan-500/70 to-indigo-500/80";

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      role="status"
      aria-label={`AI Interviewer orb status: ${state}`}
    >
      <motion.div
        animate={{ scale: scale * 1.18, opacity: 0.22 + clamped * 0.35 }}
        transition={{ type: "spring", stiffness: 160, damping: 18 }}
        className={`absolute inset-0 rounded-full bg-gradient-to-tr ${palette} blur-2xl`}
      />
      <motion.div
        animate={{ scale: 1 + clamped * 0.14, rotate: state === "thinking" ? 360 : 0 }}
        transition={
          state === "thinking"
            ? { repeat: Infinity, duration: 6, ease: "linear" }
            : { type: "spring", stiffness: 200, damping: 20 }
        }
        className="relative flex h-[78%] w-[78%] items-center justify-center rounded-full border border-white/25 p-1 shadow-2xl"
      >
        <div className={`h-full w-full rounded-full bg-gradient-to-br ${palette} shadow-inner`} />
        <div className="pointer-events-none absolute inset-3 rounded-full bg-gradient-to-tr from-white/30 via-transparent to-transparent" />
      </motion.div>
    </div>
  );
}
