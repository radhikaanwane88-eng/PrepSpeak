"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  BrainCircuit,
  Eye,
  Lock,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { AiOrb } from "@/components/ui/AiOrb";
import { Badge } from "@/components/ui";

gsap.registerPlugin(ScrollTrigger);

const TRUST_BADGES = [
  "SOC2-Ready Audit Chain",
  "AES-256-GCM Encrypted Media",
  "Postgres RLS Multi-Tenant",
  "Zero Face-Embedding DB",
  "No Auto-Reject AI",
  "English + Hindi Ready",
];

const STORY_STEPS = [
  {
    icon: Lock,
    phase: "Phase 1 · Zero-Trust Entry",
    title: "Signed single-use magic links bound to device & IP",
    body: "Candidates accept plain-language consent before media starts. Links allow one active session, log every rejoin, and invalidate immediately after completion.",
  },
  {
    icon: Video,
    phase: "Phase 2 · WebRTC Video Room",
    title: "Camera, mic & whole-screen share with smart fallback",
    body: "Built-in device & bandwidth check, LiveKit room recording to encrypted storage, silent recruiter observation, and non-penalizing audio-only fallback.",
  },
  {
    icon: BrainCircuit,
    phase: "Phase 3 · Adaptive Voice Agent",
    title: "Sub-second barge-in, drill-downs & blind rubric scoring",
    body: "Parametrized question variants deter leaks. The evaluator never sees candidate identity and grounds every 0–10 score with an exact evidence quote.",
  },
  {
    icon: Eye,
    phase: "Phase 4 · On-Device Proctoring",
    title: "MediaPipe Web Worker — flags only, never auto-reject",
    body: "Only events and encrypted snapshots leave the browser. No emotion analysis, no AI-text detectors. Accessibility toggles relax thresholds, and candidates can explain any flag.",
  },
  {
    icon: Users,
    phase: "Phase 5 · Live Command Center",
    title: "Human recruiters always hold the final decision",
    body: "Watch live transcripts, per-skill radars, fairness masked-vs-unmasked deltas, stability checks, and timeline flag markers before shortlisting or rejecting.",
  },
];

export function GsapLanding({ demoMagicToken }: { demoMagicToken: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [orbLevel, setOrbLevel] = useState(0.32);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setOrbLevel(0.2 + Math.random() * 0.55);
    }, 650);

    const ctx = gsap.context(() => {
      gsap.from(".hero-reveal", {
        y: 28,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: "power3.out",
      });
      gsap.utils.toArray<HTMLElement>(".story-card").forEach((card) => {
        gsap.from(card, {
          y: 36,
          opacity: 0,
          duration: 0.7,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: "top 86%",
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
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-teal-500/20 via-cyan-500/10 to-indigo-500/20 blur-3xl" />

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-12 lg:pt-20">
        <div className="lg:col-span-7">
          <div className="hero-reveal mb-5 flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <Radio className="h-3 w-3" /> Real-Time WebRTC + Voice AI
            </Badge>
            <Badge tone="ok">
              <ShieldCheck className="h-3 w-3" /> Human-in-the-Loop Fairness
            </Badge>
          </div>
          <h1 className="hero-reveal text-4xl font-bold tracking-tight text-[var(--fg)] sm:text-5xl lg:text-6xl">
            Real-time interviews that are{" "}
            <span className="bg-gradient-to-r from-teal-400 to-indigo-500 bg-clip-text text-transparent">
              rigorous, private &amp; fair
            </span>
          </h1>
          <p className="hero-reveal mt-5 max-w-2xl text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            HireSense AI pairs LiveKit video rooms, a bilingual (EN/HI) streaming voice agent,
            and on-device MediaPipe proctoring — with blind rubric scoring and probabilistic
            flags that always require human review.
          </p>
          <div className="hero-reveal mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={`/interview/${encodeURIComponent(demoMagicToken)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-600/20 transition hover:bg-teal-500 dark:bg-teal-500 dark:text-slate-950"
            >
              Try Demo Candidate Room
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/auth/login"
              className="surface inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-[var(--fg)] transition hover:bg-[var(--bg-subtle)]"
            >
              Open Recruiter Command Center
            </Link>
          </div>
          <p className="hero-reveal mt-4 text-xs text-[var(--fg-muted)]">
            AI never makes final hiring decisions · Flags need human review · Works offline in seeded Demo Mode.
          </p>
        </div>

        <div className="hero-reveal lg:col-span-5">
          <div className="glass relative rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                Live Room Preview
              </span>
              <span className="font-mono">EN · HI · 180ms</span>
            </div>
            <div className="my-6 flex flex-col items-center">
              <AiOrb audioLevel={orbLevel} state="speaking" size={160} />
              <p className="mt-4 max-w-xs text-center text-sm italic text-[var(--fg)]">
                &ldquo;You mentioned Postgres RLS — if a connection pooler reuses a session, what breaks first?&rdquo;
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="surface-subtle rounded-xl p-2.5">
                <p className="font-mono text-base font-semibold text-teal-500">8.6</p>
                <p className="text-[var(--fg-muted)]">Masked Score</p>
              </div>
              <div className="surface-subtle rounded-xl p-2.5">
                <p className="font-mono text-base font-semibold text-emerald-500">0.08</p>
                <p className="text-[var(--fg-muted)]">Risk (LOW)</p>
              </div>
              <div className="surface-subtle rounded-xl p-2.5">
                <p className="font-mono text-base font-semibold text-indigo-400">±0.1</p>
                <p className="text-[var(--fg-muted)]">Fairness Δ</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust badges */}
      <section aria-label="Trust and compliance highlights" className="border-y border-[var(--border)] bg-[var(--bg-subtle)]/50 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 px-4 sm:px-6">
          {TRUST_BADGES.map((badge) => (
            <span
              key={badge}
              className="surface inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--fg-muted)]"
            >
              <Sparkles className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              {badge}
            </span>
          ))}
        </div>
      </section>

      {/* Scroll storytelling */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-12 max-w-2xl">
          <Badge tone="indigo">End-to-End Architecture</Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--fg)] sm:text-4xl">
            Every layer engineered for signal, privacy, and human trust
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STORY_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article key={step.phase} className="story-card surface flex flex-col rounded-2xl p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/12 text-[var(--accent)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
                  {step.phase}
                </p>
                <h3 className="mt-2 text-lg font-semibold text-[var(--fg)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">{step.body}</p>
              </article>
            );
          })}

          <article className="story-card surface flex flex-col justify-between rounded-2xl bg-gradient-to-br from-teal-500/10 via-transparent to-indigo-500/10 p-6">
            <div>
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-mono text-xs uppercase tracking-wider text-indigo-400">
                Core Safeguard
              </p>
              <h3 className="mt-2 text-lg font-semibold text-[var(--fg)]">
                We never claim cheating is impossible
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
                Instead, HireSense presents time-decayed probabilistic risk alongside exact
                evidence quotes and snapshots — empowering recruiters to review fairly with
                zero automated rejections.
              </p>
            </div>
            <Link
              href="/privacy"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              Read privacy &amp; deletion policy
              <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        </div>
      </section>

      <footer className="border-t border-[var(--border)] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--fg-muted)] sm:px-6">
          <p>© {new Date().getFullYear()} HireSense AI · PrepSpeak Repository</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/consent" className="hover:text-[var(--fg)]">Consent</Link>
            <Link href="/privacy" className="hover:text-[var(--fg)]">Data Deletion</Link>
            <Link href="/recruiter/roi" className="hover:text-[var(--fg)]">ROI Calculator</Link>
            <Link href="/api/health" className="hover:text-[var(--fg)]">Health Check</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
