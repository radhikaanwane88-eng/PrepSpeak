"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Code2,
  FileSearch,
  GraduationCap,
  Mic,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserCircle2,
  Users,
} from "lucide-react";
import { Avatar3D } from "@/components/ui/Avatar3D";
import { TiltCard3D } from "@/components/ui/TiltCard3D";
import { ParticleField3D } from "@/components/ui/ParticleField3D";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";
import { LivePulseWidget } from "@/components/ui/LivePulseWidget";
import { Badge } from "@/components/ui";

gsap.registerPlugin(ScrollTrigger);

const KEY_FEATURES = [
  { icon: FileSearch, title: "Resume scanning", desc: "Upload or paste resumes to extract real skills & project claims." },
  { icon: Target, title: "JD matching", desc: "Compare resume skills against job descriptions with gap detection." },
  { icon: Sparkles, title: "Personalized questions", desc: "Adaptive follow-ups anchored to resume, JD & company question bank." },
  { icon: Mic, title: "Live voice", desc: "Real-time EN/HI speech dictation, barge-in & waveform visualizer." },
  { icon: Bot, title: "AI avatars", desc: "Switch between Voice-only, 3D Orb & lip-synced Virtual Human host." },
  { icon: TrendingUp, title: "Scorecards", desc: "7-criteria evidence-quoted blind evaluation (0–10)." },
  { icon: Calendar, title: "Session history", desc: "Track progress across rounds with performance trend charts." },
];

const TECH_STACK = [
  "React / Next.js 15",
  "TypeScript / Node.js",
  "Gemini Live API",
  "WebRTC / LiveKit",
  "Postgres (RLS) / Supabase",
  "Upstash Redis",
  "MediaPipe Web Worker",
  "Monaco-style Code Editor",
  "Framer Motion + GSAP",
  "Python / FastAPI Ready",
];

const INTERVIEW_MODES = [
  { icon: Mic, title: "Voice-only AI", desc: "Ultra-low latency voice-first conversation with live captions." },
  { icon: Bot, title: "Animated AI interviewer", desc: "Interactive 3D audio-reactive neural sphere & orbital rings." },
  { icon: UserCircle2, title: "Human-like virtual interviewer", desc: "Lip-synced virtual presenter framed inside the video call." },
];

const ROUNDS = [
  "Introduction & HR",
  "Resume-based",
  "Technical",
  "Problem-solving / Coding",
  "Final HR / Behavioural",
];

const EVALUATION_CRITERIA = [
  "Technical knowledge",
  "Communication",
  "Clarity",
  "Confidence / delivery",
  "Relevance",
  "Problem solving",
  "Resume knowledge",
];

export function GsapLanding({ demoMagicToken }: { demoMagicToken: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [orbLevel, setOrbLevel] = useState(0.35);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setOrbLevel(0.2 + Math.random() * 0.55);
    }, 650);

    const ctx = gsap.context(() => {
      gsap.from(".hero-reveal", {
        y: 26,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
      });
      gsap.utils.toArray<HTMLElement>(".story-card").forEach((card) => {
        gsap.from(card, {
          y: 30,
          opacity: 0,
          duration: 0.65,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: "top 88%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => {
      clearInterval(timer);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="relative overflow-hidden">
      <ScrollProgressBar />
      <div className="relative overflow-hidden">
        <ParticleField3D />
        <div className="pointer-events-none absolute -top-44 left-1/2 h-[560px] w-[960px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-teal-500/20 via-indigo-500/15 to-amber-500/15 blur-3xl" />

        {/* 3D Hero */}
        <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-12 lg:pt-16">
        <div className="lg:col-span-7">
          <div className="hero-reveal mb-4 flex flex-wrap items-center gap-2">
            <Badge tone="warn">Fireblaze Tech League · AI Interview System</Badge>
            <Badge tone="ok"><Radio className="h-3 w-3" /> 3D UI + WebRTC + Gemini Live API</Badge>
          </div>
          <h1 className="hero-reveal text-4xl font-bold tracking-tight text-[var(--fg)] sm:text-5xl lg:text-6xl">
            From resume scanning to{" "}
            <span className="bg-gradient-to-r from-amber-400 via-teal-400 to-indigo-500 bg-clip-text text-transparent">
              live 3D AI interviews
            </span>
          </h1>
          <p className="hero-reveal mt-4 max-w-2xl text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            A complete AI-powered interview journey: separate <strong>Interviewer/Candidate</strong> &amp;{" "}
            <strong>Company</strong> portals, customizable question banks, real-time WebRTC video calling,
            Gemini Live API, live coding with AI code review, and privacy-first on-device proctoring.
          </p>

          <div className="hero-reveal mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/interview/pipeline"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/25 transition hover:opacity-95"
            >
              Start 5-Step Live Interview
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login/interviewer"
              className="surface inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[var(--fg)] transition hover:bg-[var(--bg-subtle)]"
            >
              <GraduationCap className="h-4 w-4" />
              Interviewer Login
            </Link>
            <Link
              href="/login/company"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
            >
              <Building2 className="h-4 w-4" />
              Company Login
            </Link>
          </div>

          <p className="hero-reveal mt-4 text-xs text-[var(--fg-muted)]">
            Practice anytime. Improve every time. Get placement ready. · AI never makes final hiring decisions.
          </p>
        </div>

        {/* 3D Floating Preview Card */}
        <div className="hero-reveal lg:col-span-5">
          <TiltCard3D intensity={10} className="rounded-3xl">
            <div className="glass relative rounded-3xl p-6 shadow-2xl">
              <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  3D AI Interviewer · Live Call
                </span>
                <span className="font-mono">EN · HI · WebRTC</span>
              </div>
              <div className="my-4 flex flex-col items-center">
                <Avatar3D size={190} audioLevel={orbLevel} state="speaking" />
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="surface-subtle rounded-xl p-3">
                  <p className="text-[10px] uppercase text-[var(--fg-muted)]">Interview Score</p>
                  <p className="font-mono text-2xl font-bold text-emerald-500">7.7<span className="text-sm text-[var(--fg-muted)]">/10</span></p>
                </div>
                <div className="surface-subtle rounded-xl p-3">
                  <p className="text-[10px] uppercase text-[var(--fg-muted)]">Performance Progress</p>
                  <div className="mt-1.5 flex h-7 items-end gap-1">
                    {[45, 58, 66, 74, 86].map((h, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-sm bg-gradient-to-t from-indigo-600 to-teal-400"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </TiltCard3D>
        </div>
      </section>
      </div>

      {/* Real-Time Live Data & Telemetry Pulse */}
      <LivePulseWidget />

      {/* Problem / Solution / Who Will Benefit */}
      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <TiltCard3D intensity={5} className="story-card rounded-2xl">
          <div className="surface h-full rounded-2xl border-rose-500/30 p-6">
            <Badge tone="danger" className="mb-3">The Problem</Badge>
            <ul className="space-y-2 text-sm text-[var(--fg-muted)]">
              <li>• Limited access to professional interview training</li>
              <li>• Difficulty explaining real projects under pressure</li>
              <li>• Lack of realistic practice environments</li>
              <li>• Limited human interviewer availability</li>
            </ul>
          </div>
        </TiltCard3D>
        <TiltCard3D intensity={5} className="story-card rounded-2xl">
          <div className="surface h-full rounded-2xl border-emerald-500/30 p-6">
            <Badge tone="ok" className="mb-3">Our Solution</Badge>
            <ul className="space-y-2 text-sm text-[var(--fg-muted)]">
              <li>• Resume &amp; JD-based personalized questions</li>
              <li>• Real-time AI voice &amp; video interviews</li>
              <li>• Adaptive follow-ups &amp; drill-downs</li>
              <li>• Actionable feedback &amp; progress tracking</li>
            </ul>
          </div>
        </TiltCard3D>
        <TiltCard3D intensity={5} className="story-card rounded-2xl">
          <div className="surface h-full rounded-2xl border-indigo-500/30 p-6">
            <Badge tone="indigo" className="mb-3">Who Will Benefit?</Badge>
            <div className="space-y-2.5 text-sm text-[var(--fg)]">
              <p className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-teal-400" /> Final-year students</p>
              <p className="flex items-center gap-2"><Briefcase className="h-4 w-4 text-indigo-400" /> Fresh graduates</p>
              <p className="flex items-center gap-2"><Users className="h-4 w-4 text-amber-400" /> Campus placement aspirants</p>
            </div>
          </div>
        </TiltCard3D>
      </section>

      {/* 7 Key Features */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="accent">Key Features</Badge>
            <h2 className="mt-2 text-3xl font-bold text-[var(--fg)]">Complete AI-powered interview journey</h2>
          </div>
          <Link href="/portal" className="text-sm font-semibold text-[var(--accent)] hover:underline">
            Try Resume Scanner &amp; JD Match →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KEY_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <TiltCard3D key={f.title} intensity={6} className="story-card rounded-2xl">
                <div className="surface h-full rounded-2xl p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/12 text-[var(--accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--fg)]">{f.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)]">{f.desc}</p>
                </div>
              </TiltCard3D>
            );
          })}
          <TiltCard3D intensity={6} className="story-card rounded-2xl">
            <div className="surface h-full rounded-2xl border-amber-500/40 bg-gradient-to-br from-amber-500/12 to-indigo-500/10 p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <Code2 className="h-5 w-5" />
              </div>
              <Badge tone="warn" className="mb-1">Stretch Feature</Badge>
              <h3 className="text-base font-semibold text-[var(--fg)]">Live coding &amp; AI code review</h3>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">Built-in JS/TS/Python/Java/C++ editor with Gemini complexity &amp; bug review.</p>
            </div>
          </TiltCard3D>
        </div>
      </section>

      {/* Modes, Rounds & 7 Evaluation Criteria */}
      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <div className="story-card surface space-y-3 rounded-2xl p-6">
          <Badge tone="accent">Interview Modes</Badge>
          {INTERVIEW_MODES.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="surface-subtle flex items-start gap-3 rounded-xl p-3">
                <Icon className="mt-0.5 h-4 w-4 text-[var(--accent)]" />
                <div>
                  <p className="text-sm font-semibold text-[var(--fg)]">{m.title}</p>
                  <p className="text-xs text-[var(--fg-muted)]">{m.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="story-card surface space-y-3 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <Badge tone="ok">5 Interview Rounds</Badge>
            <Link href="/recruiter/questions" className="text-[11px] font-medium text-[var(--accent)] hover:underline">
              Edit as Company →
            </Link>
          </div>
          <ul className="space-y-2.5 text-sm text-[var(--fg)]">
            {ROUNDS.map((r, i) => (
              <li key={r} className="surface-subtle flex items-center gap-2.5 rounded-xl px-3.5 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>{i + 1}. {r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="story-card surface space-y-3 rounded-2xl p-6">
          <Badge tone="indigo">AI Evaluation (7 Criteria)</Badge>
          <ul className="space-y-2 text-sm text-[var(--fg)]">
            {EVALUATION_CRITERIA.map((c) => (
              <li key={c} className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-400" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
          <p className="pt-2 text-[11px] text-[var(--fg-muted)]">
            Scored 0–10 blind (identity-masked) with exact evidence quotes &amp; human final authority.
          </p>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="border-y border-[var(--border)] bg-[var(--bg-subtle)]/50 py-8">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <p className="mb-4 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
            Technology Stack
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {TECH_STACK.map((t) => (
              <span key={t} className="surface rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--fg)]">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--fg-muted)] sm:px-6">
          <p>© {new Date().getFullYear()} HireSense AI · Fireblaze Tech League AI Interview System</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/login/interviewer" className="hover:text-[var(--fg)]">Interviewer Login</Link>
            <Link href="/login/company" className="hover:text-[var(--fg)]">Company Login</Link>
            <Link href="/portal" className="hover:text-[var(--fg)]">Practice Studio</Link>
            <Link href="/privacy" className="hover:text-[var(--fg)]">Privacy &amp; Deletion</Link>
            <Link href="/api/health" className="hover:text-[var(--fg)]">Health</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
