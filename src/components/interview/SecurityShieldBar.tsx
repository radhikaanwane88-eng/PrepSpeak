"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Maximize, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { RiskLevel } from "@/lib/store/types";

/**
 * Real-time browser security policy shield for the 5-step interview pipeline.
 * Layers: fullscreen monitor, tab/window blur, copy/paste/right-click & DevTools
 * shortcut block, multi-monitor check, and live probabilistic risk meter.
 * NOTE: Flags require human review — never claims cheating is impossible.
 */
export function SecurityShieldBar({
  active,
  interviewId = "int_101",
}: {
  active: boolean;
  interviewId?: string;
}) {
  const { toast } = useToast();
  const [riskScore, setRiskScore] = useState(0);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>("LOW");
  const [violationCount, setViolationCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastAlert, setLastAlert] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;

    const record = async (
      type: "fullscreen_exit" | "tab_blur" | "window_blur" | "copy_paste_attempt" | "right_click_attempt" | "multi_monitor_detected",
      confidence: number,
      details: string
    ) => {
      setViolationCount((c) => c + 1);
      setLastAlert(details);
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
          if (data.gentleWarning) toast("Security Policy Reminder", data.gentleWarning, "warning");
        }
      } catch {
        // ignore offline errors
      }
    };

    const onVis = () => {
      if (document.hidden) record("tab_blur", 0.92, "Tab switch detected during active round.");
    };
    const onBlur = () => record("window_blur", 0.78, "Window lost focus during active round.");
    const onFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) record("fullscreen_exit", 0.88, "Exited fullscreen security mode.");
    };
    const onClip = (e: ClipboardEvent) => {
      e.preventDefault();
      toast("Blocked by Security Policy", "Copy/paste is disabled during assessment rounds.", "warning");
      record("copy_paste_attempt", 0.86, `Blocked ${e.type} attempt.`);
    };
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      record("right_click_attempt", 0.55, "Right-click context menu blocked.");
    };
    const onKey = (e: KeyboardEvent) => {
      const devTools =
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(e.key.toLowerCase()));
      if (devTools) {
        e.preventDefault();
        toast("Blocked", "Developer tools shortcut disabled during assessment.", "warning");
        record("copy_paste_attempt", 0.72, "Blocked DevTools shortcut attempt.");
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
            record("multi_monitor_detected", 0.82, "Multiple monitors detected via Window Management API.");
          }
        })
        .catch(() => {});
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
    };
  }, [active, interviewId, toast]);

  if (!active) return null;

  return (
    <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-500/30 px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ok">
          <ShieldCheck className="h-3 w-3" /> Security Shield ON
        </Badge>
        <Badge tone={riskLevel === "HIGH" ? "danger" : riskLevel === "MEDIUM" ? "warn" : "ok"}>
          Risk: {Math.round(riskScore * 100)}% ({riskLevel})
        </Badge>
        <span className="font-mono text-[11px] text-[var(--fg-muted)]">
          Flags: {violationCount} · Copy/Paste/F12 blocked
        </span>
      </div>
      <div className="flex items-center gap-2">
        {lastAlert && (
          <span className="hidden items-center gap-1 text-[11px] text-amber-400 lg:inline-flex">
            <AlertTriangle className="h-3 w-3" /> {lastAlert}
          </span>
        )}
        {!isFullscreen && (
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            className="surface-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-teal-500/40"
          >
            <Maximize className="h-3 w-3" /> Enter Fullscreen
          </button>
        )}
      </div>
    </div>
  );
}
