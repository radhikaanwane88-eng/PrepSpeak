"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  Eye,
  Radio,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { InviteCandidateModal } from "@/components/recruiter/InviteCandidateModal";
import { Badge, Button, Card, RiskBadge, Skeleton } from "@/components/ui";
import { RiskMeter } from "@/components/ui/RiskMeter";
import { CountUp } from "@/components/ui/CountUp";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { CandidateProfile, InterviewSession, ProctoringEvent } from "@/lib/store/types";

interface OverviewItem {
  candidate: CandidateProfile;
  interview: InterviewSession | null;
  flagCount: number;
  recentFlags: ProctoringEvent[];
}

export default function RecruiterDashboardPage() {
  const { toast } = useToast();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [demoMode, setDemoMode] = useState(true);
  const [demoMagicToken, setDemoMagicToken] = useState("");
  const [summary, setSummary] = useState({
    totalCandidates: 0,
    liveNow: 0,
    highRiskAlerts: 0,
    shortlisted: 0,
    avgScore: 0,
  });
  const [items, setItems] = useState<OverviewItem[]>([]);
  const [liveFeed, setLiveFeed] = useState<Array<{ at: string; type: string; text: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"score" | "risk">("score");
  const [inviteOpen, setInviteOpen] = useState(false);

  const loadData = useCallback(async () => {
    const sessRes = await fetch("/api/auth/session");
    const sessData = await sessRes.json();
    if (sessData.authenticated) setUser(sessData.user);
    setDemoMode(Boolean(sessData.demoMode));

    const ovRes = await fetch("/api/recruiter/overview");
    if (ovRes.status === 401) {
      setLoading(false);
      return;
    }
    const ov = await ovRes.json();
    setSummary(ov.summary);
    setItems(ov.items);
    if (ov.demoMagicToken) setDemoMagicToken(ov.demoMagicToken);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
    const es = new EventSource("/api/recruiter/stream");
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "heartbeat" || msg.type === "connected") return;
        const text =
          msg.type === "high_risk_alert"
            ? msg.payload?.message || "HIGH risk alert triggered"
            : msg.type === "turn"
              ? `New turn scored ${msg.payload?.turn?.evaluation?.overallScore}/10 (${msg.payload?.turn?.skill})`
              : msg.type === "proctoring_flag"
                ? `Flag: ${msg.payload?.event?.type?.replaceAll("_", " ")}`
                : msg.type === "decision"
                  ? `Human decision: ${msg.payload?.decision}`
                  : `Live event: ${msg.type}`;
        setLiveFeed((prev) => [{ at: msg.at, type: msg.type, text }, ...prev.slice(0, 9)]);
        if (msg.type === "high_risk_alert") {
          toast("HIGH Risk Alert", text, "warning");
        }
        loadData();
      } catch {
        // ignore parse errors
      }
    };
    return () => es.close();
  }, [loadData, toast]);

  const resetDemo = async () => {
    const res = await secureFetch("/api/demo/seed", { method: "POST" });
    if (res.ok) {
      toast("Demo data reset", "Seeded interviews & evidence snapshots restored.", "success");
      loadData();
    }
  };

  const copyMagicLink = () => {
    if (!demoMagicToken) return;
    const url = `${window.location.origin}/interview/${encodeURIComponent(demoMagicToken)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast("Magic link copied", "Single-use candidate link copied to clipboard.", "success");
  };

  const sortedItems = [...items].sort((a, b) =>
    sortBy === "score"
      ? (b.interview?.overallScore ?? 0) - (a.interview?.overallScore ?? 0)
      : (b.interview?.riskScore ?? 0) - (a.interview?.riskScore ?? 0)
  );

  if (!loading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[var(--accent)]" />
          <h1 className="mt-3 text-xl font-bold text-[var(--fg)]">Recruiter Auth Required</h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">
            Sign in with a seeded demo role (Admin, Recruiter, or Viewer) to access the Live Command Center.
          </p>
          <Link
            href="/auth/login"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign in <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <RecruiterShell user={user} demoMode={demoMode}>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="ok"><Radio className="h-3 w-3 animate-pulse" /> SSE Live Connected</Badge>
              <Badge tone="neutral">Human Review Required</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[var(--fg)] sm:text-3xl">
              Live Command Center
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Real-time transcripts, blind rubric scores, flag feeds &amp; risk meters. AI never makes final hiring decisions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Invite Candidate
            </Button>
            {demoMagicToken && (
              <Button size="sm" variant="secondary" onClick={copyMagicLink}>
                <Copy className="h-3.5 w-3.5" /> Copy Demo Magic Link
              </Button>
            )}
            {demoMode && (
              <Button size="sm" variant="secondary" onClick={resetDemo}>
                <RefreshCw className="h-3.5 w-3.5" /> Reset Demo
              </Button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Candidates", val: summary.totalCandidates, dec: 0, tone: "text-[var(--fg)]" },
            { label: "Live Now", val: summary.liveNow, dec: 0, tone: "text-emerald-500" },
            { label: "High Risk Alerts", val: summary.highRiskAlerts, dec: 0, tone: "text-red-500" },
            { label: "Shortlisted", val: summary.shortlisted, dec: 0, tone: "text-teal-500" },
            { label: "Avg Masked Score", val: summary.avgScore, dec: 1, tone: "text-indigo-400", suffix: "/10" },
          ].map((k) => (
            <Card key={k.label} className="p-4">
              <p className="text-xs font-medium text-[var(--fg-muted)]">{k.label}</p>
              <p className={`mt-1 font-mono text-2xl font-bold ${k.tone}`}>
                {loading ? <Skeleton className="h-7 w-16" /> : <CountUp value={k.val} decimals={k.dec} suffix={k.suffix} />}
              </p>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Candidate Queue with animated ranking reorder */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--fg)]">
                <Users className="h-4 w-4 text-[var(--accent)]" /> Candidate Interviews
              </h2>
              <div className="flex gap-1.5">
                <Button size="sm" variant={sortBy === "score" ? "primary" : "secondary"} onClick={() => setSortBy("score")}>
                  Rank by Score
                </Button>
                <Button size="sm" variant={sortBy === "risk" ? "primary" : "secondary"} onClick={() => setSortBy("risk")}>
                  Rank by Risk
                </Button>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {sortedItems.map((item) => {
                    const iv = item.interview;
                    return (
                      <motion.div
                        layout
                        key={item.candidate.id}
                        transition={{ type: "spring", stiffness: 260, damping: 28 }}
                      >
                        <Card className="p-4 hover:border-teal-500/40">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-semibold text-[var(--fg)]">
                                  {item.candidate.fullName}
                                </h3>
                                <Badge tone="neutral">{item.candidate.language.toUpperCase()}</Badge>
                                {iv?.status === "in_progress" && (
                                  <Badge tone="ok"><Radio className="h-3 w-3 animate-pulse" /> LIVE</Badge>
                                )}
                                {iv && <RiskBadge level={iv.riskLevel} />}
                                {item.candidate.accommodationEnabled && (
                                  <Badge tone="indigo">Accommodation</Badge>
                                )}
                                {iv?.bandwidthMode === "audio_only" && (
                                  <Badge tone="warn">Audio-only (no penalty)</Badge>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                                {item.candidate.roleTitle} · Masked as {item.candidate.maskedLabel}
                              </p>
                              {iv?.liveTranscriptLine && (
                                <p className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs italic text-[var(--fg-muted)]">
                                  Live: &ldquo;{iv.liveTranscriptLine}&rdquo;
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-4">
                              <div className="text-right">
                                <p className="font-mono text-xl font-bold text-[var(--fg)]">
                                  {iv?.overallScore ? `${iv.overallScore}/10` : "—"}
                                </p>
                                <p className="text-[11px] uppercase text-[var(--fg-muted)]">
                                  {iv?.decision || "pending"}
                                </p>
                              </div>
                              <Link
                                href={`/recruiter/candidates/${item.candidate.id}`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                {iv?.status === "in_progress" ? "Observe" : "Review"}
                              </Link>
                            </div>
                          </div>

                          {iv && (
                            <div className="mt-3 grid gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-2">
                              <RiskMeter score={iv.riskScore} level={iv.riskLevel} compact />
                              <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-[var(--fg-muted)]">
                                <span>{iv.turns.length} turns</span>
                                <span>·</span>
                                <span>{item.flagCount} flag(s)</span>
                                <span>·</span>
                                <span>{iv.activeParticipants.length} active</span>
                              </div>
                            </div>
                          )}
                        </Card>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Live Flag & Alert Feed */}
          <Card className="space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Live Flag &amp; Event Feed
              </h2>
              <Badge tone="neutral">SSE</Badge>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {liveFeed.length === 0 && (
                <p className="text-xs text-[var(--fg-muted)]">
                  Listening for live room events (turns, flags, HIGH-risk alerts, decisions)...
                </p>
              )}
              {liveFeed.map((ev, i) => (
                <div key={i} className="surface-subtle rounded-xl p-2.5 text-xs">
                  <span className="font-mono text-[10px] uppercase text-[var(--accent)]">{ev.type}</span>
                  <p className="mt-0.5 text-[var(--fg)]">{ev.text}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-[var(--border)] pt-3 text-[11px] leading-relaxed text-[var(--fg-muted)]">
              <strong>False-positive safeguard:</strong> Flags need human review. Risk combines
              probabilistic signals with time decay — never auto-rejects, no facial emotion
              analysis, no AI-text detector evidence.
            </div>
          </Card>
        </div>
      </div>
      <InviteCandidateModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onCreated={loadData}
      />
    </RecruiterShell>
  );
}
