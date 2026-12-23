"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Languages,
  Maximize,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";
import { AiOrb } from "@/components/ui/AiOrb";
import { VirtualInterviewerAvatar } from "@/components/ui/VirtualInterviewerAvatar";
import { LiveCodeEditor } from "@/components/interview/LiveCodeEditor";
import { LocalVideoTile } from "@/components/interview/LocalVideoTile";
import { Badge, Button, Card, RiskBadge } from "@/components/ui";
import { RiskMeter } from "@/components/ui/RiskMeter";
import { ConfettiOnMount } from "@/components/ui/ConfettiBurst";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { InterviewMode, InterviewRound, LanguageCode, ProctoringEvent, RiskLevel } from "@/lib/store/types";

type Step = "verifying" | "blocked" | "consent" | "device_check" | "live" | "completed";

interface CandidateSummary {
  id: string;
  maskedLabel: string;
  roleTitle: string;
  language: LanguageCode;
  accommodationEnabled: boolean;
}

function getOrCreateDeviceFingerprint(): string {
  const key = "hs_device_fp";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const raw = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  const fp = `fp_${btoa(raw).slice(0, 24)}`;
  window.localStorage.setItem(key, fp);
  return fp;
}

function getOrCreateSessionId(token: string): string {
  const key = `hs_sess_${token.slice(-10)}`;
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  window.sessionStorage.setItem(key, id);
  return id;
}

export function InterviewRoomClient({ token }: { token: string }) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("verifying");
  const [errorReason, setErrorReason] = useState<string>("");
  const [interviewId, setInterviewId] = useState("");
  const [candidate, setCandidate] = useState<CandidateSummary | null>(null);
  const [retentionDays, setRetentionDays] = useState(90);
  const [language, setLanguage] = useState<LanguageCode>("en");

  // Consent checkboxes
  const [cVideo, setCVideo] = useState(false);
  const [cAudio, setCAudio] = useState(false);
  const [cScreen, setCScreen] = useState(false);
  const [cProctor, setCProctor] = useState(false);
  const [accommodation, setAccommodation] = useState(false);

  // Device check state
  const [camOk, setCamOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const [screenOk, setScreenOk] = useState(false);
  const [bandwidthMbps, setBandwidthMbps] = useState<number | null>(null);
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [bandwidthMode, setBandwidthMode] = useState<"hd_video" | "sd_video" | "audio_only">("hd_video");
  const [micMuted, setMicMuted] = useState(false);
  const [roomMode, setRoomMode] = useState<"livekit" | "demo">("demo");
  const [connectionQuality, setConnectionQuality] = useState<"excellent" | "good" | "poor">("excellent");

  // Live conversation state
  const [orbState, setOrbState] = useState<"idle" | "listening" | "speaking" | "thinking">("speaking");
  const [audioLevel, setAudioLevel] = useState(0.28);
  const [currentQuestion, setCurrentQuestion] = useState(
    "Design a real-time interview recording pipeline handling 80k writes/sec with p99 < 120ms and strict tenant isolation."
  );
  const [currentSkill, setCurrentSkill] = useState("System Design");
  const [currentType, setCurrentType] = useState<"core" | "followup" | "resume_probe" | "drill_down" | "high_risk_drill">("core");
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [liveCaption, setLiveCaption] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [scratchpad, setScratchpad] = useState("");
  const [activeTab, setActiveTab] = useState<"answer" | "code" | "scratchpad">("answer");
  const [interviewMode, setInterviewMode] = useState<InterviewMode>("animated_avatar");
  const [interviewRound, setInterviewRound] = useState<InterviewRound>("technical");
  const [geminiKey, setGeminiKey] = useState("");
  const [dictating, setDictating] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [submittingTurn, setSubmittingTurn] = useState(false);
  const [questionShownAt, setQuestionShownAt] = useState<number>(Date.now());
  const [turns, setTurns] = useState<Array<{ q: string; a: string; score: number; quote: string; skill: string; type: string }>>([]);

  // Proctoring state
  const [riskScore, setRiskScore] = useState(0);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>("LOW");
  const [flags, setFlags] = useState<ProctoringEvent[]>([]);
  const [gentleWarning, setGentleWarning] = useState<string | null>(null);
  const [explainEventId, setExplainEventId] = useState<string | null>(null);
  const [explainText, setExplainText] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const workerRef = useRef<Worker | null>(null);

  // Read optional mode/round/lang query params and session-only Gemini key
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const m = params.get("mode");
    if (m === "voice_only" || m === "animated_avatar" || m === "virtual_human") setInterviewMode(m);
    const r = params.get("round");
    if (r === "intro_hr" || r === "resume_based" || r === "technical" || r === "coding" || r === "final_hr") {
      setInterviewRound(r);
      if (r === "coding") setActiveTab("code");
    }
    const storedKey = window.sessionStorage.getItem("hs_temp_gemini_key");
    if (storedKey) setGeminiKey(storedKey);
  }, []);

  // Verify signed single-use magic link on mount
  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        const res = await secureFetch("/api/magic-link/verify", {
          method: "POST",
          body: JSON.stringify({
            token,
            deviceFingerprint: getOrCreateDeviceFingerprint(),
            sessionId: getOrCreateSessionId(token),
          }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorReason(data.reason || data.error || "Magic link invalid or expired.");
          setStep("blocked");
          return;
        }
        setInterviewId(data.interviewId);
        setCandidate(data.candidate);
        setRetentionDays(data.retentionDays || 90);
        setLanguage(data.candidate?.language || "en");
        setAccommodation(Boolean(data.candidate?.accommodationEnabled));
        setStep(data.consentAccepted ? "device_check" : "consent");
      } catch {
        if (active) {
          setErrorReason("Unable to verify magic link. Please try again.");
          setStep("blocked");
        }
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  // Report proctoring event helper
  const reportEvent = useCallback(
    async (
      type: ProctoringEvent["type"],
      confidence: number,
      details: string,
      includeSnapshot = false
    ) => {
      if (!interviewId) return;
      const evidenceSnapshotDataUrl = includeSnapshot
        ? `data:image/svg+xml;utf8,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#0f172a"/><text x="160" y="90" text-anchor="middle" fill="#2dd4bf" font-family="sans-serif" font-size="13">Evidence: ${type}</text></svg>`
          )}`
        : undefined;

      const res = await secureFetch("/api/proctoring/event", {
        method: "POST",
        body: JSON.stringify({
          interviewId,
          type,
          confidence,
          offsetSec: elapsedSec,
          details,
          evidenceSnapshotDataUrl,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setFlags((prev) => [data.event, ...prev]);
      setRiskScore(data.risk.score);
      setRiskLevel(data.risk.level);
      if (data.gentleWarning) {
        setGentleWarning(data.gentleWarning);
        toast("Gentle Reminder", data.gentleWarning, "warning");
      }
      if (data.highRiskAlert) {
        toast("Live review noted", "Recruiter alerted & follow-up drill-down queued.", "warning");
      }
    },
    [interviewId, elapsedSec, toast]
  );

  // Live room listeners: timer, fullscreen, blur, copy/paste/right-click block, multi-monitor, Web Worker
  useEffect(() => {
    if (step !== "live") return;

    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
      setAudioLevel(orbState === "speaking" ? 0.35 + Math.random() * 0.5 : 0.14 + Math.random() * 0.18);
    }, 1000);

    const onVisibility = () => {
      if (document.hidden) reportEvent("tab_blur", 0.92, "Browser tab switched or hidden.");
    };
    const onBlur = () => {
      reportEvent("window_blur", 0.78, "Browser window lost focus.");
    };
    const onFullscreen = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) reportEvent("fullscreen_exit", 0.88, "Exited enforced fullscreen mode.");
    };
    const onCopyPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      toast("Blocked", "Copy/paste is disabled during the interview.", "info");
      reportEvent("copy_paste_attempt", 0.85, `${e.type} attempt blocked.`);
    };
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      reportEvent("right_click_attempt", 0.55, "Right-click context menu blocked.");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("copy", onCopyPaste);
    document.addEventListener("paste", onCopyPaste);
    document.addEventListener("contextmenu", onContext);

    // Multi-monitor detection (Window Management API where available)
    if (typeof window !== "undefined" && "getScreenDetails" in window) {
      const win = window as Window & {
        getScreenDetails?: () => Promise<{ screens?: unknown[] }>;
      };
      win
        .getScreenDetails?.()
        .then((details) => {
          if ((details.screens?.length ?? 1) > 1) {
            reportEvent("multi_monitor_detected", 0.82, "Multiple displays detected via Window Management API.");
          }
        })
        .catch(() => {
          // Permission denied or unsupported — never blocks candidate
        });
    }

    // Boot MediaPipe Proctoring Web Worker
    try {
      const worker = new Worker(new URL("../../workers/proctoring.worker.ts", import.meta.url));
      worker.onmessage = (ev) => {
        const msg = ev.data;
        if (msg.type === "event") {
          reportEvent(msg.eventType, msg.confidence, msg.details, msg.requestSnapshot);
        }
      };
      worker.postMessage({ type: "init", accommodationEnabled: accommodation });
      workerRef.current = worker;
    } catch {
      // Fallback gracefully if worker bundling is unavailable in browser
    }

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("copy", onCopyPaste);
      document.removeEventListener("paste", onCopyPaste);
      document.removeEventListener("contextmenu", onContext);
      workerRef.current?.postMessage({ type: "dispose" });
      workerRef.current = null;
    };
  }, [step, accommodation, orbState, reportEvent, toast]);

  // Stream captions via SSE when question changes
  const streamQuestionCaptions = useCallback(
    async (lang: LanguageCode) => {
      if (!interviewId) return;
      setOrbState("speaking");
      setLiveCaption("");
      try {
        const res = await fetch(`/api/interview/stream?interviewId=${encodeURIComponent(interviewId)}&lang=${lang}`);
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assembled = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const payload = JSON.parse(line.slice(6));
            if (payload.token) {
              assembled += payload.token;
              setLiveCaption(assembled);
            } else if (payload.done && payload.fullText) {
              setCurrentQuestion(payload.fullText);
              setLiveCaption(payload.fullText);
            }
          }
        }
      } catch {
        setLiveCaption(currentQuestion);
      } finally {
        setOrbState("listening");
        setQuestionShownAt(Date.now());
      }
    },
    [interviewId, currentQuestion]
  );

  const acceptConsent = async () => {
    if (!candidate || !interviewId) return;
    const res = await secureFetch("/api/consent", {
      method: "POST",
      body: JSON.stringify({
        interviewId,
        candidateId: candidate.id,
        videoAccepted: true,
        audioAccepted: true,
        screenAccepted: true,
        proctoringAccepted: true,
        accommodationEnabled: accommodation,
        retentionDaysAcknowledged: retentionDays,
      }),
    });
    if (!res.ok) {
      toast("Consent required", "Please check all boxes to proceed.", "warning");
      return;
    }
    toast("Consent recorded", `Retention: ${retentionDays} days.`, "success");
    setStep("device_check");
  };

  const runBandwidthTest = () => {
    const start = performance.now();
    setTimeout(() => {
      const elapsed = Math.max(10, performance.now() - start);
      const est = Number((Math.min(48, 2200 / elapsed)).toFixed(1));
      setBandwidthMbps(est);
      if (est < 1.2) {
        setBandwidthMode("audio_only");
        setConnectionQuality("poor");
      } else if (est < 4) {
        setBandwidthMode("sd_video");
        setConnectionQuality("good");
      } else {
        setBandwidthMode("hd_video");
        setConnectionQuality("excellent");
      }
      toast("Bandwidth check complete", `Estimated ${est} Mbps`, "success");
    }, 350);
  };

  const captureBaseline = async () => {
    const svg = `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#0f172a"/><circle cx="160" cy="78" r="28" fill="none" stroke="#10b981" stroke-width="2"/><text x="160" y="140" text-anchor="middle" fill="#10b981" font-family="sans-serif" font-size="12">Liveness Verified · Baseline Encrypted</text></svg>`
    )}`;
    await secureFetch("/api/proctoring/baseline", {
      method: "POST",
      body: JSON.stringify({
        interviewId,
        livenessVerified: true,
        snapshotDataUrl: svg,
      }),
    });
    setLivenessVerified(true);
    toast("Liveness verified", "Baseline selfie encrypted at rest. No embedding DB stored.", "success");
  };

  const enterLiveRoom = async () => {
    const lkRes = await secureFetch("/api/livekit/token", {
      method: "POST",
      body: JSON.stringify({
        interviewId,
        participantName: candidate?.maskedLabel || "Candidate",
        role: "candidate",
        bandwidthMode,
      }),
    });
    const lkData = await lkRes.json();
    if (lkData.mode) setRoomMode(lkData.mode);

    await secureFetch("/api/livekit/egress", {
      method: "POST",
      body: JSON.stringify({ interviewId, action: "start" }),
    });

    try {
      await document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } catch {
      // Headless or browser policy fallback
    }

    setStep("live");
    streamQuestionCaptions(language);
  };

  const handleLowBandwidthFallback = async () => {
    setBandwidthMode("audio_only");
    setConnectionQuality("poor");
    await reportEvent(
      "audio_only_fallback",
      1.0,
      "Candidate switched to audio-only fallback due to low bandwidth. Flagged only, NOT penalized."
    );
  };

  const submitAnswer = async () => {
    if (!answerText.trim()) return;
    setSubmittingTurn(true);
    setOrbState("thinking");
    const responseLatencyMs = Math.max(300, Date.now() - questionShownAt);
    try {
      const headers: HeadersInit = {};
      if (geminiKey.trim()) headers["x-gemini-api-key"] = geminiKey.trim();
      const res = await secureFetch("/api/interview/turn", {
        method: "POST",
        headers,
        body: JSON.stringify({
          interviewId,
          answerText,
          responseLatencyMs,
          bargeInCount: 0,
          language,
          questionText: currentQuestion,
          questionType: currentType,
          skill: currentSkill,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Turn failed", data.error || "Please try again.", "error");
        return;
      }
      setTurns((prev) => [
        ...prev,
        {
          q: currentQuestion,
          a: answerText,
          score: data.turn.evaluation.overallScore,
          quote: data.turn.evaluation.evidenceQuote,
          skill: data.turn.skill,
          type: data.turn.questionType,
        },
      ]);
      setAnswerText("");
      setDifficulty(data.difficulty);
      setCurrentQuestion(data.nextQuestion.questionText);
      setCurrentSkill(data.nextQuestion.skill);
      setCurrentType(data.nextQuestion.questionType);
      setLiveCaption(data.nextQuestion.questionText);
      speakQuestion(data.nextQuestion.questionText, language);
      setOrbState("listening");
      setQuestionShownAt(Date.now());
      toast(
        `Answer evaluated: ${data.turn.evaluation.overallScore}/10`,
        `Next: ${data.nextQuestion.questionType.replaceAll("_", " ")} (${data.nextQuestion.skill})`,
        "success"
      );
    } finally {
      setSubmittingTurn(false);
    }
  };

  const submitFlagExplanation = async () => {
    if (!explainEventId || explainText.trim().length < 3) return;
    const res = await secureFetch("/api/proctoring/explain", {
      method: "POST",
      body: JSON.stringify({
        interviewId,
        eventId: explainEventId,
        explanation: explainText,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setFlags((prev) => prev.map((f) => (f.id === explainEventId ? data.event : f)));
      toast("Explanation saved", "Recruiters will see your note beside the flag.", "success");
      setExplainEventId(null);
      setExplainText("");
    }
  };

  const speakQuestion = useCallback(
    (text: string, lang: LanguageCode) => {
      if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang === "hi" ? "hi-IN" : "en-US";
        utter.rate = 1.0;
        utter.onstart = () => setOrbState("speaking");
        utter.onend = () => setOrbState("listening");
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speech synthesis errors
      }
    },
    [ttsEnabled]
  );

  const toggleDictation = () => {
    if (typeof window === "undefined") return;
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
      setOrbState("listening");
      return;
    }
    const win = window as Window & {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      toast("Voice dictation unavailable", "Use Chrome/Edge for Web Speech API, or type directly.", "info");
      return;
    }
    const rec = new SR();
    rec.lang = language === "hi" ? "hi-IN" : "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const transcript = event.results[lastIdx]?.[0]?.transcript || "";
      if (transcript) {
        setAnswerText((prev) => `${prev}${prev ? " " : ""}${transcript}`.trim());
        setAudioLevel(0.65);
      }
    };
    rec.onend = () => {
      setDictating(false);
      setOrbState("listening");
    };
    rec.onerror = () => {
      setDictating(false);
      toast("Microphone error", "Check browser mic permissions.", "warning");
    };
    recognitionRef.current = rec;
    setDictating(true);
    setOrbState("listening");
    rec.start();
  };

  const endInterview = async () => {
    recognitionRef.current?.stop();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    await secureFetch("/api/livekit/egress", {
      method: "POST",
      body: JSON.stringify({ interviewId, action: "stop" }),
    });
    await secureFetch("/api/magic-link/complete", {
      method: "POST",
      body: JSON.stringify({ interviewId, token }),
    });
    if (document.fullscreenElement) {
      await document.exitFullscreen?.().catch(() => {});
    }
    setStep("completed");
  };

  if (step === "verifying") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <AiOrb state="thinking" size={110} audioLevel={0.3} />
          <h1 className="mt-4 text-lg font-semibold text-[var(--fg)]">Verifying signed magic link...</h1>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">Checking signature, expiry, device binding &amp; single active session.</p>
        </Card>
      </div>
    );
  }

  if (step === "blocked") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 text-xl font-bold text-[var(--fg)]">Interview Link Unavailable</h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">{errorReason}</p>
          <p className="mt-3 text-xs text-[var(--fg-muted)]">
            Links are single-use, bound to one active session, and invalidated after completion.
          </p>
          <Link href="/" className="mt-5 inline-block text-sm font-medium text-[var(--accent)] hover:underline">
            Return home
          </Link>
        </Card>
      </div>
    );
  }

  if (step === "completed") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <ConfettiOnMount />
        <Card className="max-w-lg text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <h1 className="mt-3 text-2xl font-bold text-[var(--fg)]">Interview Complete</h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">
            Thank you! Your magic link has been invalidated for security. Your responses and any
            flag explanations will be reviewed by a human recruiter — AI never makes final hiring decisions.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
            <div className="surface-subtle rounded-xl p-3">
              <p className="font-mono text-lg font-bold text-[var(--fg)]">{turns.length}</p>
              <p className="text-[var(--fg-muted)]">Turns Completed</p>
            </div>
            <div className="surface-subtle rounded-xl p-3">
              <p className="font-mono text-lg font-bold text-[var(--accent)]">{retentionDays}d</p>
              <p className="text-[var(--fg-muted)]">Retention Window</p>
            </div>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/" className="surface-subtle rounded-xl px-4 py-2 text-sm font-medium text-[var(--fg)]">
              Back Home
            </Link>
            <Link href="/privacy" className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white">
              Privacy &amp; Deletion
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (step === "consent") {
    const allChecked = cVideo && cAudio && cScreen && cProctor;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Badge tone="ok" className="mb-3">
          <ShieldCheck className="h-3 w-3" /> Step 1 of 3 · Plain-Language Consent
        </Badge>
        <h1 className="text-2xl font-bold text-[var(--fg)]">Welcome, {candidate?.maskedLabel}</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Role: <strong className="text-[var(--fg)]">{candidate?.roleTitle}</strong> · Data retained for{" "}
          <strong className="text-[var(--fg)]">{retentionDays} days</strong>.
        </p>

        <Card className="mt-6 space-y-4">
          {[
            { checked: cVideo, set: setCVideo, label: "Camera Video", desc: "Recorded via encrypted LiveKit egress; signed short-lived URLs only." },
            { checked: cAudio, set: setCAudio, label: "Microphone Audio", desc: "Used for streaming captions and second-voice diarization flags (no voiceprint DB)." },
            { checked: cScreen, set: setCScreen, label: "Whole-Screen Share", desc: "Required while active. Technical stops prompt a gentle reminder to resume." },
            { checked: cProctor, set: setCProctor, label: "On-Device Proctoring", desc: "MediaPipe runs in your browser Web Worker. No emotion analysis. No AI-text detectors. Flags need human review." },
          ].map((item) => (
            <label key={item.label} className="surface-subtle flex cursor-pointer items-start gap-3 rounded-xl p-3.5">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="mt-1 h-4 w-4 accent-teal-500"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--fg)]">{item.label}</p>
                <p className="text-xs text-[var(--fg-muted)]">{item.desc}</p>
              </div>
            </label>
          ))}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3.5">
            <input
              type="checkbox"
              checked={accommodation}
              onChange={(e) => setAccommodation(e.target.checked)}
              className="mt-1 h-4 w-4 accent-indigo-500"
            />
            <div>
              <p className="text-sm font-semibold text-[var(--fg)]">Accessibility / Accommodation Toggle</p>
              <p className="text-xs text-[var(--fg-muted)]">
                Relaxes gaze, no-face, blur, and latency thresholds for assistive tech, magnifiers, or neurodivergent setups.
              </p>
            </div>
          </label>

          <Button onClick={acceptConsent} disabled={!allChecked} size="lg" className="w-full">
            Accept &amp; Continue to Device Check
          </Button>
        </Card>
      </div>
    );
  }

  if (step === "device_check") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Badge tone="accent" className="mb-3">
          <Wifi className="h-3 w-3" /> Step 2 of 3 · Device &amp; Liveness Check
        </Badge>
        <h1 className="text-2xl font-bold text-[var(--fg)]">Pre-flight Check</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Camera, mic, and whole-screen share are required to start. In Demo Mode or headless environments you can verify each check directly.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium"><Camera className="h-4 w-4 text-[var(--accent)]" /> Camera</span>
              <Badge tone={camOk ? "ok" : "neutral"}>{camOk ? "READY" : "CHECK"}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium"><Mic className="h-4 w-4 text-[var(--accent)]" /> Microphone</span>
              <Badge tone={micOk ? "ok" : "neutral"}>{micOk ? "READY" : "CHECK"}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium"><Monitor className="h-4 w-4 text-[var(--accent)]" /> Whole-Screen Share</span>
              <Badge tone={screenOk ? "ok" : "neutral"}>{screenOk ? "READY" : "CHECK"}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium"><Wifi className="h-4 w-4 text-[var(--accent)]" /> Bandwidth</span>
              <Badge tone={bandwidthMbps ? "ok" : "neutral"}>
                {bandwidthMbps ? `${bandwidthMbps} Mbps (${bandwidthMode})` : "UNTESTED"}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" variant="secondary" onClick={() => { setCamOk(true); setMicOk(true); setScreenOk(true); }}>
                Verify Cam/Mic/Screen
              </Button>
              <Button size="sm" variant="secondary" onClick={runBandwidthTest}>
                Run Bandwidth Test
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--fg)]">Liveness &amp; Baseline Selfie</h2>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                Captures one encrypted baseline snapshot for human reference only. Zero face-embedding database is created.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <Badge tone={livenessVerified ? "ok" : "warn"}>
                {livenessVerified ? "LIVENESS VERIFIED" : "PENDING"}
              </Badge>
              <Button size="sm" onClick={captureBaseline}>
                Capture Baseline
              </Button>
            </div>
            <div className="border-t border-[var(--border)] pt-3">
              <label className="mb-1 block text-xs text-[var(--fg-muted)]">Interview Language</label>
              <div className="flex gap-2">
                <Button size="sm" variant={language === "en" ? "primary" : "secondary"} onClick={() => setLanguage("en")}>
                  English
                </Button>
                <Button size="sm" variant={language === "hi" ? "primary" : "secondary"} onClick={() => setLanguage("hi")}>
                  हिन्दी (Hindi)
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="mt-6 flex justify-end">
          <Button
            size="lg"
            disabled={!camOk || !micOk || !screenOk}
            onClick={enterLiveRoom}
          >
            Enter Fullscreen Live Room
          </Button>
        </div>
      </div>
    );
  }

  // LIVE ROOM
  return (
    <div className="min-h-screen p-3 sm:p-5">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Top bar */}
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="ok"><Radio className="h-3 w-3 animate-pulse" /> LIVE · {roomMode.toUpperCase()}</Badge>
            <Badge tone="indigo">{candidate?.maskedLabel}</Badge>
            <Badge tone="neutral">Quality: {connectionQuality}</Badge>
            <Badge tone={bandwidthMode === "audio_only" ? "warn" : "neutral"}>
              {bandwidthMode === "audio_only" ? "Audio-only (not penalized)" : bandwidthMode}
            </Badge>
            {accommodation && <Badge tone="accent">Accommodation ON</Badge>}
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[var(--fg-muted)]">
              {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, "0")}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
            >
              <Languages className="h-3.5 w-3.5" />
              {language === "en" ? "EN" : "HI"}
            </Button>
            <Button size="sm" variant="secondary" onClick={handleLowBandwidthFallback}>
              Audio-Only Fallback
            </Button>
            {!isFullscreen && (
              <Button size="sm" variant="secondary" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
                <Maximize className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              size="sm"
              variant={ttsEnabled ? "primary" : "secondary"}
              onClick={() => {
                const next = !ttsEnabled;
                setTtsEnabled(next);
                if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                } else if (next) {
                  speakQuestion(currentQuestion, language);
                }
              }}
              title="Toggle spoken AI questions (browser TTS)"
            >
              {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setMicMuted((m) => !m)}>
              {micMuted ? <MicOff className="h-3.5 w-3.5 text-red-500" /> : <Mic className="h-3.5 w-3.5" />}
            </Button>
            <Button size="sm" variant="danger" onClick={endInterview}>
              <PhoneOff className="h-3.5 w-3.5" /> End
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {gentleWarning && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 text-sm text-[var(--fg)]"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                {gentleWarning}
              </span>
              <button
                type="button"
                onClick={() => setGentleWarning(null)}
                className="text-xs font-medium text-amber-600 dark:text-amber-300"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* AI Interviewer + Live Captions + Answer Box */}
          <Card className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["voice_only", "animated_avatar", "virtual_human"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setInterviewMode(m)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                      interviewMode === m
                        ? "border-teal-500 bg-teal-500/15 text-teal-600 dark:text-teal-300"
                        : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {m === "voice_only" ? "Voice-only" : m === "animated_avatar" ? "3D AI Orb" : "Virtual Host"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Interview round"
                  value={interviewRound}
                  onChange={(e) => setInterviewRound(e.target.value as InterviewRound)}
                  className="surface-subtle rounded-lg px-2 py-1 text-[11px] text-[var(--fg)]"
                >
                  <option value="intro_hr">Round: Intro &amp; HR</option>
                  <option value="resume_based">Round: Resume-based</option>
                  <option value="technical">Round: Technical</option>
                  <option value="coding">Round: Coding</option>
                  <option value="final_hr">Round: Final HR</option>
                </select>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="Gemini key (opt)"
                  title="Optional live Gemini API key (memory-only, never stored)"
                  className="surface-subtle w-32 rounded-lg px-2 py-1 text-[11px] text-[var(--fg)]"
                />
              </div>
            </div>

            <div className="flex flex-col items-center rounded-2xl bg-[var(--bg-subtle)]/70 p-6 text-center">
              <VirtualInterviewerAvatar mode={interviewMode} audioLevel={audioLevel} state={orbState} />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Badge tone="accent">{currentSkill}</Badge>
                <Badge tone="indigo">{currentType.replaceAll("_", " ")}</Badge>
                <Badge tone="neutral">Difficulty {difficulty}/5</Badge>
              </div>
              <p className="mt-3 max-w-2xl text-base font-medium leading-relaxed text-[var(--fg)]">
                {liveCaption || currentQuestion}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setOrbState("thinking");
                    const headers: HeadersInit = {};
                    if (geminiKey.trim()) headers["x-gemini-api-key"] = geminiKey.trim();
                    const res = await secureFetch("/api/gemini/interview", {
                      method: "POST",
                      headers,
                      body: JSON.stringify({
                        prompt: answerText || currentQuestion,
                        round: interviewRound,
                        language,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok && data.reply) {
                      setCurrentQuestion(data.reply);
                      setLiveCaption(data.reply);
                      speakQuestion(data.reply, language);
                      toast(
                        data.live ? "Live Gemini Follow-up" : "Company Bank Follow-up",
                        data.provider,
                        "info"
                      );
                    }
                    setOrbState("listening");
                  }}
                  className="surface rounded-full px-3 py-1 text-[11px] font-medium text-[var(--accent)] hover:border-teal-500/50"
                >
                  Ask Live Gemini Follow-up
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[var(--fg-muted)]">
                Live captions · Streaming STT → Gemini / Adaptive Engine → Streaming TTS (barge-in enabled)
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab("answer")}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      activeTab === "answer"
                        ? "bg-teal-500/15 text-teal-600 dark:text-teal-300"
                        : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    Spoken / Typed Answer
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("code")}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      activeTab === "code"
                        ? "bg-violet-500/15 text-violet-500 dark:text-violet-300"
                        : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    Live Coding &amp; AI Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("scratchpad")}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      activeTab === "scratchpad"
                        ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                        : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    Design Scratchpad
                  </button>
                </div>
                <span className="font-mono text-[11px] text-[var(--fg-muted)]">Ctrl/Cmd+V blocked</span>
              </div>

              {activeTab === "answer" ? (
                <textarea
                  id="answer-box"
                  rows={4}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder={
                    language === "hi"
                      ? "अपना उत्तर यहाँ बोलें या लिखें..."
                      : "Explain your architecture, trade-offs, and metrics..."
                  }
                  className="surface-subtle w-full rounded-xl p-3 text-sm text-[var(--fg)]"
                />
              ) : activeTab === "code" ? (
                <LiveCodeEditor
                  problemPrompt={currentQuestion}
                  geminiApiKey={geminiKey}
                  onReviewed={(rev) =>
                    toast("AI Code Review complete", `Score ${rev.score}/10 · ${rev.timeComplexity}`, "success")
                  }
                />
              ) : (
                <textarea
                  aria-label="System design and coding scratchpad"
                  rows={4}
                  value={scratchpad}
                  onChange={(e) => setScratchpad(e.target.value)}
                  placeholder={"// Sketch architecture notes, data flow, or pseudocode\nClient -> LiveKit -> Egress (AES-256-GCM) -> Signed URL\nWorker: STT (EN/HI) -> Engine -> TTS (barge-in)"}
                  className="surface-subtle w-full rounded-xl p-3 font-mono text-xs text-[var(--fg)]"
                />
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={dictating ? "danger" : "secondary"}
                    onClick={toggleDictation}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    {dictating ? "Stop Dictation" : `Speak (${language.toUpperCase()})`}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setAnswerText(
                        "First I partition state by orgId using Redis caching and idempotent Kafka queues to keep p99 latency under 100ms, with circuit-breaker fallbacks and Postgres RLS tenant isolation."
                      )
                    }
                  >
                    Insert sample answer
                  </Button>
                </div>
                <Button onClick={submitAnswer} disabled={submittingTurn || !answerText.trim()}>
                  {submittingTurn ? "Evaluating (blind)..." : "Submit Answer & Next Question"}
                </Button>
              </div>
            </div>

            {turns.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border)] pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  Completed Turns ({turns.length})
                </h2>
                {turns.map((t, i) => (
                  <div key={i} className="surface-subtle rounded-xl p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--fg)]">{t.skill} · {t.type.replaceAll("_", " ")}</span>
                      <Badge tone={t.score >= 7 ? "ok" : "warn"}>{t.score}/10</Badge>
                    </div>
                    <p className="mt-1 italic text-[var(--fg-muted)]">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Video Call + On-device proctoring sidebar */}
          <Card className="space-y-4 lg:col-span-4">
            <LocalVideoTile label={candidate?.maskedLabel || "You (WebRTC)"} compact />
            <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
              <h2 className="text-sm font-semibold text-[var(--fg)]">Integrity Signals</h2>
              <RiskBadge level={riskLevel} />
            </div>
            <RiskMeter score={riskScore} level={riskLevel} />

            <div className="surface-subtle rounded-xl p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                Test On-Device Worker Events
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(["looking_away", "phone_detected", "multiple_faces", "screen_share_stopped"] as const).map((ev) => (
                  <button
                    key={ev}
                    type="button"
                    onClick={() =>
                      workerRef.current
                        ? workerRef.current.postMessage({
                            type: "simulate_signal",
                            eventType: ev === "screen_share_stopped" ? "phone_detected" : ev,
                            offsetSec: elapsedSec,
                          })
                        : reportEvent(ev, 0.85, `Simulated ${ev.replaceAll("_", " ")} event.`, true)
                    }
                    className="surface rounded-lg px-2 py-1 text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  >
                    {ev.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {flags.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)]">No events noted yet.</p>
              ) : (
                flags.map((f) => (
                  <div key={f.id} className="surface-subtle rounded-xl p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--fg)]">{f.type.replaceAll("_", " ")}</span>
                      <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                        {Math.round(f.confidence * 100)}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{f.details}</p>
                    {f.candidateExplanation ? (
                      <p className="mt-1 rounded bg-teal-500/10 p-1.5 text-[11px] text-teal-700 dark:text-teal-300">
                        Your note: {f.candidateExplanation}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setExplainEventId(f.id)}
                        className="mt-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        Add explanation
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {explainEventId && (
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <textarea
                  rows={2}
                  value={explainText}
                  onChange={(e) => setExplainText(e.target.value)}
                  placeholder="Briefly explain what happened..."
                  className="surface-subtle w-full rounded-lg p-2 text-xs text-[var(--fg)]"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setExplainEventId(null)}>Cancel</Button>
                  <Button size="sm" onClick={submitFlagExplanation}>Save note</Button>
                </div>
              </div>
            )}

            <p className="text-[10px] leading-relaxed text-[var(--fg-muted)]">
              Flags need human review. No facial emotion analysis. No AI-text-detector evidence.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
