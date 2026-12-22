"use client";

import { useEffect } from "react";

export function triggerCompletionConfetti() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  import("canvas-confetti").then(({ default: confetti }) => {
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.65 },
      colors: ["#14b8a6", "#6366f1", "#10b981", "#f59e0b"],
    });
  });
}

export function ConfettiOnMount() {
  useEffect(() => {
    triggerCompletionConfetti();
  }, []);
  return null;
}
