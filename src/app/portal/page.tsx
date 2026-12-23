"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Calendar,
  FileSearch,
  KeyRound,
  Mic,
  Sparkles,
  TrendingUp,
  UserCircle2,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Button, Card } from "@/components/ui";
import { TiltCard3D } from "@/components/ui/TiltCard3D";
import { VirtualInterviewerAvatar } from "@/components/ui/VirtualInterviewerAvatar";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { InterviewMode, InterviewRound, ResumeJdAnalysis } from "@/lib/store/types";

const MODES: Array<{ id: InterviewMode; label: string; desc: string; icon: typeof Mic }> = [
  { id: "voice_only", label: "Voice-only AI", desc: "Pure low-latency voice waveform conversation", icon: Mic },
  { id: "animated_avatar", label: "Animated AI Interviewer", desc: "3D audio-reactive neural orb & particles", icon: Bot },
  { id: "virtual_human", label: "Human-like Virtual Interviewer", desc: "Lip-synced virtual host in video call layout", icon: UserCircle2 },
];

const ROUNDS: Array<{ id: InterviewRound; label: string }> = [
  { id: "intro_hr", label: "1. Introduction & HR" },
  { id: "resume_based", label: "2. Resume-based" },
  { id: "technical", label: "3. Technical" },
  { id: "coding", label: "4. Problem-solving / Coding" },
  { id: "final_hr", label: "5. Final HR / Behavioural" },
];

interface LiveSessionRow {
  interviewId: string;
  candidateId: string;
  maskedLabel: string;
  roleTitle: string;
  overallScore: number;
  status: string;
  language: string;
  turnsCount: number;
}

export default function CandidatePortalPage() {
  const { toast } = useToast();
  const [demoToken, setDemoToken] = useState("");
  const [mode, setMode] = useState<InterviewMode>("virtual_human");
  const [round, setRound] = useState<InterviewRound>("technical");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [geminiKey, setGeminiKey] = useState("");
  const [resumeText, setResumeText] = useState(
    "Built a React, Next.js, TypeScript and Node.js real-time video interview app with WebRTC and Redis. Reduced p99 latency by 62% and scaled to 50k users using Postgres and Docker."
  );
  const [jdText, setJdText] = useState(
    "Looking for a Full-Stack Engineer skilled in React, Next.js, TypeScript, Node.js, Postgres, Redis, WebRTC, Python, FastAPI, Gemini API, and System Design."
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ResumeJdAnalysis | null>(null);
  const [provider, setProvider] = useState("");
  const [liveHistory, setLiveHistory] = useState<LiveSessionRow[]>([]);
  const [latestScore, setLatestScore] = useState(0);
  const [improvement, setImprovement] = useState(0);
  const [verifyingKey, setVerifyingKey] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => d.demoMagicToken && setDemoToken(d.demoMagicToken));
    fetch("/api/portal/history", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setLiveHistory((d.sessions || []).slice(0, 5));
        setLatestScore(d.latestScore || 0);
        setImprovement(d.improvement || 0);
      });
  }, []);

  const verifyGeminiKey = async () => {
    if (!geminiKey.trim()) {
      toast("Enter a key first", "Paste your GEMINI_API_KEY from Google AI Studio.", "info");
      return;
    }
    setVerifyingKey(true);
    try {
      const res = await secureFetch("/api/gemini/verify", {
        method: "POST",
        body: JSON.stringify({ apiKey: geminiKey.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        toast("Gemini Live Connected!", data.message, "success");
      } else {
        toast("Gemini verification failed", data.message || "Check key.", "error");
      }
    } finally {
      setVerifyingKey(false);
    }
  };

  const analyze = async () => {
    setAnalyzing(true);
    try {
      const headers: HeadersInit = {};
      if (geminiKey.trim()) headers["x-gemini-api-key"] = geminiKey.trim();
      const res = await secureFetch("/api/resume/analyze", {
        method: "POST",
        headers,
        body: JSON.stringify({ resumeText, jdText, language }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Scan failed", data.error || "Check resume text.", "error");
        return;
      }
      setAnalysis(data.analysis);
      setProvider(data.provider);
      toast("Resume & JD scanned", `${data.analysis.matchPercent}% skill match computed.`, "success");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setResumeText(reader.result.slice(0, 15000));
        toast("Resume loaded", file.name, "info");
      }
    };
    reader.readAsText(file);
  };

  const launchUrl = demoToken
    ? `/interview/${encodeURIComponent(demoToken)}?mode=${mode}&round=${round}&lang=${language}`
    : "/auth/login";

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="accent" className="mb-2">Candidate &amp; Interviewer Studio</Badge>
            <h1 className="text-3xl font-bold text-[var(--fg)]">
              Resume Scan, JD Match &amp; 3D AI Practice Room
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Upload your resume, choose your AI Avatar mode &amp; interview round, connect a live Gemini API key (optional), and jump straight into a video call.
            </p>
          </div>
          <Link
            href={launchUrl}
            onClick={() => {
              if (geminiKey.trim()) {
                window.sessionStorage.setItem("hs_temp_gemini_key", geminiKey.trim());
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-teal-500"
          >
            Start Live Video Interview <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Performance Progress & Session History (inspired by banner 7.7/10 card) */}
        <div className="grid gap-4 md:grid-cols-12">
          <Card className="flex flex-col justify-between md:col-span-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--fg-muted)]">Latest Interview Score</span>
              <Badge tone="ok">Placement Ready</Badge>
            </div>
            <div className="my-4 flex items-end gap-2">
              <span className="font-mono text-5xl font-bold text-[var(--accent)]">
                {latestScore ? latestScore.toFixed(1) : "—"}
              </span>
              <span className="pb-1 text-lg text-[var(--fg-muted)]">/ 10</span>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-emerald-500">
              <TrendingUp className="h-3.5 w-3.5" /> Live DB delta: {improvement >= 0 ? `+${improvement}` : improvement} across {liveHistory.length} real session(s)
            </p>
          </Card>

          <Card className="md:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                <Calendar className="h-4 w-4 text-[var(--accent)]" /> Live Session History (Persistent DB)
              </h2>
              <Badge tone="ok">{liveHistory.length} Live Records</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {liveHistory.map((h) => (
                <div key={h.interviewId} className="flex flex-col items-center gap-2">
                  <div className="flex h-24 w-full items-end rounded-lg bg-[var(--bg-subtle)] p-1.5">
                    <div
                      className="w-full rounded-md bg-gradient-to-t from-indigo-600 to-teal-400 transition-all"
                      style={{ height: `${Math.max(8, h.overallScore * 10)}%` }}
                    />
                  </div>
                  <div className="text-center">
                    <p className="font-mono text-xs font-bold text-[var(--fg)]">{h.overallScore || "—"}</p>
                    <p className="line-clamp-1 text-[10px] text-[var(--fg-muted)]">{h.maskedLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* 3 Interview Modes + Live Avatar Preview */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="space-y-4">
              <h2 className="text-sm font-semibold text-[var(--fg)]">1. Choose Interview Mode</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <TiltCard3D key={m.id} intensity={6} className="rounded-xl">
                      <button
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`flex h-full w-full flex-col items-start rounded-xl border p-3.5 text-left transition ${
                          active
                            ? "border-teal-500 bg-teal-500/12"
                            : "border-[var(--border)] bg-[var(--bg-subtle)] hover:border-teal-500/40"
                        }`}
                      >
                        <Icon className="mb-2 h-5 w-5 text-[var(--accent)]" />
                        <p className="text-sm font-semibold text-[var(--fg)]">{m.label}</p>
                        <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{m.desc}</p>
                      </button>
                    </TiltCard3D>
                  );
                })}
              </div>

              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]">2. Select Interview Round</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ROUNDS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRound(r.id)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          round === r.id
                            ? "border-indigo-500 bg-indigo-600 text-white"
                            : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]">3. Language &amp; Live Gemini API Key (optional)</label>
                  <div className="flex gap-2">
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                      className="surface-subtle rounded-xl px-3 py-2 text-xs text-[var(--fg)]"
                    >
                      <option value="en">EN</option>
                      <option value="hi">HI</option>
                    </select>
                    <div className="relative flex-1">
                      <KeyRound className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--fg-muted)]" />
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="Paste GEMINI_API_KEY (session-only)"
                        className="surface-subtle w-full rounded-xl py-2 pl-8 pr-3 text-xs text-[var(--fg)]"
                      />
                    </div>
                    <Button size="sm" variant="secondary" onClick={verifyGeminiKey} disabled={verifyingKey}>
                      {verifyingKey ? "Testing…" : "Test Key"}
                    </Button>
                  </div>
                  <p className="mt-1 text-[10px] text-[var(--fg-muted)]">
                    Never saved to disk or server logs. Leave blank to use built-in adaptive engine.
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <Card className="flex flex-col items-center justify-center gap-3 text-center lg:col-span-4">
            <Badge tone="indigo">Live 3D Mode Preview</Badge>
            <VirtualInterviewerAvatar mode={mode} state="speaking" audioLevel={0.5} />
            <p className="text-xs text-[var(--fg-muted)]">
              Selected: <strong className="text-[var(--fg)]">{MODES.find((m) => m.id === mode)?.label}</strong>
            </p>
          </Card>
        </div>

        {/* Resume Scanning & JD Matching */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--fg)]">
                <FileSearch className="h-5 w-5 text-[var(--accent)]" /> Resume Scanning &amp; JD Matching
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Upload a `.txt`/`.md` resume or paste text + Job Description to compute match % and personalized questions.
              </p>
            </div>
            <label className="surface-subtle cursor-pointer rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--fg)] hover:border-teal-500/40">
              Upload Resume (.txt/.md)
              <input type="file" accept=".txt,.md" onChange={handleFileUpload} className="sr-only" />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Resume Text</label>
              <textarea
                rows={4}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="surface-subtle w-full rounded-xl p-3 text-xs text-[var(--fg)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Job Description (JD)</label>
              <textarea
                rows={4}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                className="surface-subtle w-full rounded-xl p-3 text-xs text-[var(--fg)]"
              />
            </div>
          </div>

          <Button onClick={analyze} disabled={analyzing}>
            <Sparkles className="h-4 w-4" />
            {analyzing ? "Scanning Resume & JD…" : "Scan Resume, Match JD & Generate Questions"}
          </Button>

          {analysis && (
            <div className="space-y-4 rounded-xl border border-teal-500/30 bg-teal-500/8 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-3xl font-bold text-[var(--accent)]">
                    {analysis.matchPercent}%
                  </span>
                  <span className="text-xs text-[var(--fg-muted)]">JD Skill Match</span>
                </div>
                <Badge tone="neutral">{provider}</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-emerald-500">Matched Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.matchedSkills.map((s) => (
                      <Badge key={s} tone="ok">{s}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-amber-500">Skill Gaps to Prepare</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.missingSkills.length ? (
                      analysis.missingSkills.map((s) => <Badge key={s} tone="warn">{s}</Badge>)
                    ) : (
                      <span className="text-xs text-[var(--fg-muted)]">No major gaps!</span>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--fg)]">Personalized Questions Generated</p>
                <ul className="space-y-1.5 text-xs text-[var(--fg-muted)]">
                  {analysis.personalizedQuestions.map((q, i) => (
                    <li key={i} className="surface-subtle rounded-lg p-2.5 text-[var(--fg)]">
                      {i + 1}. {q}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
