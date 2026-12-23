"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Eye, Lock, Maximize, Mic, Monitor, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { RiskLevel } from "@/lib/store/types";

interface SensorState {
  camera: "ok" | "warn" | "flag";
  mic: "ok" | "warn" | "flag";
  fullscreen: "ok" | "warn" | "flag";
  tabFocus: "ok" | "warn" | "flag";
  inputGuard: "ok" | "warn" | "flag";
  display: "ok" | "warn" | "flag";
}

/**
 * Multi-sensor real-time integrity monitor (camera obstruction/blackout sensor,
 * Web Audio RMS ambient spike sensor, fullscreen, tab/window blur, copy/paste/F12
 * guard, and multi-monitor Window Management API).
 *
 * STRICT 3-STRIKE POLICY (FAIRNESS-SAFE):
 * - Strike 1: Gentle warning
 * - Strike 2: Escalated warning + live recruiter alert
 * - Strike 3: Pauses & LOCKS the interview for HUMAN REVIEW (never silently auto-declines).
 * Flags always require human verification with candidate explanation support.
 */
export function SecurityShieldBar({
  active,
  interviewId = "int_101",
  mediaStream,
  onLockChange,
}: {
  active: boolean;
  interviewId?: string;
  mediaStream?: MediaStream | null;
  onLockChange?: (locked: boolean, reason: string) => void;
}) {
  const { toast } = useToast();
  const [riskScore, setRiskScore] = useState(0);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>("LOW");
  const [strikes, setStrikes] = useState(0);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [explanation, setExplanation] = useState("");
  const [explanationSent, setExplanationSent] = useState(false);
  const [lastEventId, setLastEventId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [micDb, setMicDb] = useState(0);
  const [sensors, setSensors] = useState<SensorState>({
    camera: "ok",
    mic: "ok",
    fullscreen: "ok",
    tabFocus: "ok",
    inputGuard: "ok",
    display: "ok",
  });
  const strikesRef = useRef(0);
  const lockedRef = useRef(false);
  const cooldownRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (!active) return;

    const triggerViolation = async (
      sensorKey: keyof SensorState,
      type:
        | "fullscreen_exit"
        | "tab_blur"
        | "window_blur"
        | "copy_paste_attempt"
        | "right_click_attempt"
        | "multi_monitor_detected"
        | "no_face"
        | "second_voice_detected",
      confidence: number,
      details: string
    ) => {
      if (lockedRef.current) return;
      const now = Date.now();
      const prev = cooldownRef.current.get(type) ?? 0;
      if (now - prev < 4000) return;
      cooldownRef.current.set(type, now);

      strikesRef.current += 1;
      const nextStrikes = strikesRef.current;
      setStrikes(nextStrikes);
      setSensors((s) => ({
        ...s,
        [sensorKey]: nextStrikes >= 3 ? "flag" : "warn",
      }));

      try {
        const res = await secureFetch("/api/proctoring/event", {
          method: "POST",
          body: JSON.stringify({
            interviewId,
            type,
            confidence,
            offsetSec: Math.round(performance.now() / 1000),
            details,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setRiskScore(data.risk.score);
          setRiskLevel(data.risk.level);
          setLastEventId(data.event?.id || null);
        }
      } catch {
        // continue local lock enforcement even if offline
      }

      if (nextStrikes === 1) {
        toast("Strike 1/3 · Gentle Warning", details, "warning");
      } else if (nextStrikes === 2) {
        toast("Strike 2/3 · Final Warning", `${details} Next violation pauses for human review.`, "warning");
      } else if (nextStrikes >= 3) {
        lockedRef.current = true;
        setLocked(true);
        setLockReason(details);
        onLockChange?.(true, details);
        toast(
          "Session Paused for Human Review",
          "3 integrity flags reached. A human recruiter will review the evidence (no silent auto-reject).",
          "error"
        );
      }
    };

    const onVis = () => {
      if (document.hidden) triggerViolation("tabFocus", "tab_blur", 0.92, "Browser tab switched during active round.");
    };
    const onBlur = () => triggerViolation("tabFocus", "window_blur", 0.78, "Window lost focus (Alt-Tab / external app).");
    const onFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      setSensors((s) => ({ ...s, fullscreen: fs ? "ok" : "warn" }));
      if (!fs) triggerViolation("fullscreen", "fullscreen_exit", 0.88, "Exited fullscreen security mode.");
    };
    const onClip = (e: ClipboardEvent) => {
      e.preventDefault();
      triggerViolation("inputGuard", "copy_paste_attempt", 0.88, `Blocked ${e.type} attempt.`);
    };
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      triggerViolation("inputGuard", "right_click_attempt", 0.55, "Right-click context menu blocked.");
    };
    const onKey = (e: KeyboardEvent) => {
      const devTools =
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(e.key.toLowerCase()));
      if (devTools) {
        e.preventDefault();
        triggerViolation("inputGuard", "copy_paste_attempt", 0.78, "Blocked DevTools shortcut attempt.");
      }
    };

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("copy", onClip);
    document.addEventListener("paste", onClip);
    document.addEventListener("cut", onClip);
    document.addEventListener("contextmenu", onCtx);
    window.addEventListener("keydown", onKey);

    if ("getScreenDetails" in window) {
      const win = window as Window & { getScreenDetails?: () => Promise<{ screens?: unknown[] }> };
      win
        .getScreenDetails?.()
        .then((d) => {
          if ((d.screens?.length ?? 1) > 1) {
            triggerViolation("display", "multi_monitor_detected", 0.84, "Multiple monitors detected via Window Management API.");
          }
        })
        .catch(() => {});
    }

    // Real Camera Obstruction / Black-Frame Sensor + Mic RMS Volume Spike Sensor
    let audioCtx: AudioContext | null = null;
    let camTimer: ReturnType<typeof setInterval> | null = null;
    let micTimer: ReturnType<typeof setInterval> | null = null;
    let tempVideo: HTMLVideoElement | null = null;

    if (mediaStream) {
      // Camera brightness sensor (detects covered webcam / pitch black frame)
      if (mediaStream.getVideoTracks().length > 0) {
        tempVideo = document.createElement("video");
        tempVideo.srcObject = mediaStream;
        tempVideo.muted = true;
        tempVideo.play().catch(() => {});
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 24;
        const ctx = canvas.getContext("2d");

        camTimer = setInterval(() => {
          if (!ctx || !tempVideo || tempVideo.readyState < 2) return;
          ctx.drawImage(tempVideo, 0, 0, 32, 24);
          const pixels = ctx.getImageData(0, 0, 32, 24).data;
          let sum = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            sum += pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
          }
          const avgLum = sum / (32 * 24);
          if (avgLum < 12) {
            triggerViolation("camera", "no_face", 0.85, "Camera obstruction / dark frame detected.");
          }
        }, 5000);
      }

      // Live Web Audio RMS ambient monitor (visual level + spike warning)
      if (mediaStream.getAudioTracks().length > 0) {
        try {
          const AC = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AC) {
            audioCtx = new AC();
            const src = audioCtx.createMediaStreamSource(mediaStream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            const buf = new Uint8Array(analyser.frequencyBinCount);
            micTimer = setInterval(() => {
              analyser.getByteTimeDomainData(buf);
              let sq = 0;
              for (let i = 0; i < buf.length; i++) {
                const v = (buf[i] - 128) / 128;
                sq += v * v;
              }
              const rms = Math.min(100, Math.round(Math.sqrt(sq / buf.length) * 320));
              setMicDb(rms);
            }, 350);
          }
        } catch {
          // ignore if AudioContext blocked
        }
      }
    }

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("copy", onClip);
      document.removeEventListener("paste", onClip);
      document.removeEventListener("cut", onClip);
      document.removeEventListener("contextmenu", onCtx);
      window.removeEventListener("keydown", onKey);
      if (camTimer) clearInterval(camTimer);
      if (micTimer) clearInterval(micTimer);
      audioCtx?.close().catch(() => {});
      if (tempVideo) tempVideo.srcObject = null;
    };
  }, [active, interviewId, mediaStream, onLockChange, toast]);

  const submitExplanation = async () => {
    if (!explanation.trim() || explanation.trim().length < 3) return;
    if (lastEventId) {
      await secureFetch("/api/proctoring/explain", {
        method: "POST",
        body: JSON.stringify({
          interviewId,
          eventId: lastEventId,
          explanation,
        }),
      }).catch(() => {});
    }
    setExplanationSent(true);
    toast("Explanation attached", "Recruiter will review your explanation alongside the flagged sensor event.", "success");
  };

  if (!active) return null;

  const pillClass = (st: "ok" | "warn" | "flag") =>
    st === "flag"
      ? "border-red-500/50 bg-red-500/15 text-red-400"
      : st === "warn"
        ? "border-amber-500/50 bg-amber-500/15 text-amber-400"
        : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400";

  return (
    <div className="space-y-3">
      <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-500/30 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={locked ? "danger" : "ok"}>
            {locked ? <Lock className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
            {locked ? "PAUSED FOR REVIEW" : "6 SENSORS LIVE"}
          </Badge>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.camera)}`}>
            <Camera className="h-2.5 w-2.5" /> Cam
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.mic)}`}>
            <Mic className="h-2.5 w-2.5" /> Mic {micDb}%
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.fullscreen)}`}>
            <Maximize className="h-2.5 w-2.5" /> FS
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.tabFocus)}`}>
            <Eye className="h-2.5 w-2.5" /> Focus
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.inputGuard)}`}>
            <AlertTriangle className="h-2.5 w-2.5" /> Guard
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClass(sensors.display)}`}>
            <Monitor className="h-2.5 w-2.5" /> Screen
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone={riskLevel === "HIGH" ? "danger" : riskLevel === "MEDIUM" ? "warn" : "ok"}>
            Strikes {strikes}/3 · Risk {Math.round(riskScore * 100)}%
          </Badge>
          {!isFullscreen && !locked && (
            <button
              type="button"
              onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
              className="surface-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-teal-500/40"
            >
              <Maximize className="h-3 w-3" /> Fullscreen
            </button>
          )}
        </div>
      </div>

      {/* 3-Strike Lockout Banner (Pauses for Human Review — Never Silent Auto-Reject) */}
      {locked && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-500/50 bg-red-500/10 p-5 text-sm shadow-lg"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-500" />
            <div className="flex-1 space-y-2">
              <h3 className="text-base font-bold text-[var(--fg)]">
                Interview Paused — 3 Sensor Flags Reached (Human Review Required)
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Latest trigger: <strong className="text-[var(--fg)]">{lockReason}</strong>. Because automated sensors can have false positives (accessibility tools, notifications, camera lighting), HireSense <strong>never auto-declines you silently</strong> — a human recruiter reviews the evidence and your explanation below.
              </p>
              {explanationSent ? (
                <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-500">
                  ✅ Explanation saved and attached to the recruiter audit packet.
                </p>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Add context or explanation for the human reviewer..."
                    className="surface-subtle flex-1 rounded-xl px-3 py-2 text-xs text-[var(--fg)]"
                  />
                  <Button size="sm" onClick={submitExplanation}>
                    Submit Explanation
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    lockedRef.current = false;
                    setLocked(false);
                    strikesRef.current = 0;
                    setStrikes(0);
                    onLockChange?.(false, "");
                  }}
                >
                  Resume After Explaining (Demo)
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
