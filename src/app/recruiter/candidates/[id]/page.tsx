"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  Play,
  Printer,
  Scale,
  ShieldAlert,
  Video,
  XCircle,
} from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Button, Card, RiskBadge, Skeleton } from "@/components/ui";
import { RiskMeter } from "@/components/ui/RiskMeter";
import { SkillRadar } from "@/components/ui/SkillRadar";
import { useToast } from "@/components/providers/ToastProvider";
import { formatSeconds, secureFetch } from "@/lib/utils";
import type { CandidateProfile, InterviewSession, ProctoringEvent } from "@/lib/store/types";

export default function CandidateDetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [candidate, setCandidate] = useState<CandidateProfile | null>(null);
  const [interview, setInterview] = useState<InterviewSession | null>(null);
  const [events, setEvents] = useState<ProctoringEvent[]>([]);
  const [fairness, setFairness] = useState<{
    maskedScore: number;
    unmaskedScore: number;
    delta: number;
    withinTolerance: boolean;
  } | null>(null);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [activeSnapshotUrl, setActiveSnapshotUrl] = useState<string | null>(null);
  const [overrideSkill, setOverrideSkill] = useState("overall");
  const [overrideScore, setOverrideScore] = useState("8.0");
  const [overrideReason, setOverrideReason] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sess = await fetch("/api/auth/session").then((r) => r.json());
    if (sess.authenticated) setUser(sess.user);
    const res = await fetch(`/api/recruiter/candidates/${params.id}`);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = await res.json();
    setCandidate(data.candidate);
    setInterview(data.interview);
    setEvents(data.events || []);
    setFairness(data.fairness);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const viewSignedSnapshot = async (key: string) => {
    const res = await fetch(`/api/storage/signed-url?key=${encodeURIComponent(key)}`);
    if (!res.ok) {
      toast("Access denied", "Unable to sign evidence URL.", "error");
      return;
    }
    const data = await res.json();
    setActiveSnapshotUrl(data.signedUrl);
    toast("Signed URL issued", "Expires in 120s (audited access).", "info");
  };

  const joinCall = async (role: "recruiter_observer" | "recruiter_participant") => {
    if (!interview || !user) return;
    const res = await secureFetch("/api/livekit/token", {
      method: "POST",
      body: JSON.stringify({
        interviewId: interview.id,
        participantName: user.name,
        role,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      toast(
        role === "recruiter_observer" ? "Observing silently" : "Joined live call",
        `Room ${data.roomName} (${data.mode})`,
        "success"
      );
      load();
    }
  };

  const submitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await secureFetch(`/api/recruiter/candidates/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        kind: "override",
        skill: overrideSkill,
        newScore: Number(overrideScore),
        reason: overrideReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast("Override rejected", data.error || "Requires Recruiter/Admin role.", "error");
      return;
    }
    setInterview(data.interview);
    setOverrideReason("");
    toast("Score overridden", "Logged to immutable audit trail.", "success");
  };

  const makeDecision = async (decision: "shortlisted" | "rejected") => {
    const res = await secureFetch(`/api/recruiter/candidates/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        decision,
        note: `Human decision recorded via Command Center.`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast("Action blocked", data.error || "Requires Recruiter/Admin role.", "error");
      return;
    }
    setInterview(data.interview);
    toast(`Candidate ${decision}`, "Final human decision saved & audited.", "success");
  };

  const duration = Math.max(60, interview?.durationSec || 480);

  return (
    <RecruiterShell user={user} demoMode>
      <div className="mx-auto max-w-7xl space-y-6">
        <Link href="/recruiter" className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Command Center
        </Link>

        {loading || !candidate ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-[var(--fg)]">{candidate.fullName}</h1>
                  <Badge tone="indigo">{candidate.maskedLabel}</Badge>
                  {interview && <RiskBadge level={interview.riskLevel} />}
                  <Badge tone={interview?.decision === "shortlisted" ? "ok" : interview?.decision === "rejected" ? "danger" : "neutral"}>
                    {interview?.decision?.toUpperCase() || "PENDING"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-[var(--fg-muted)]">
                  {candidate.roleTitle} · {candidate.email} · Language: {candidate.language.toUpperCase()}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 print:hidden">
                <a
                  href={`/api/recruiter/candidates/${candidate.id}/export?format=json`}
                  className="surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
                >
                  <Download className="h-3.5 w-3.5" /> Blind JSON
                </a>
                <a
                  href={`/api/recruiter/candidates/${candidate.id}/export?format=csv`}
                  className="surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
                >
                  <Download className="h-3.5 w-3.5" /> Blind CSV
                </a>
                <Button size="sm" variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print Report
                </Button>
                {interview?.status === "in_progress" && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => joinCall("recruiter_observer")}>
                      <Eye className="h-3.5 w-3.5" /> Observe Silently
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => joinCall("recruiter_participant")}>
                      <Video className="h-3.5 w-3.5" /> Join Call
                    </Button>
                  </>
                )}
                <Button size="sm" onClick={() => makeDecision("shortlisted")}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Shortlist (Human)
                </Button>
                <Button size="sm" variant="danger" onClick={() => makeDecision("rejected")}>
                  <XCircle className="h-3.5 w-3.5" /> Reject (Human)
                </Button>
              </div>
            </div>

            {interview && (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Recording Timeline + Evidence Quotes */}
                <div className="space-y-6 lg:col-span-8">
                  <Card className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                        <Play className="h-4 w-4 text-[var(--accent)]" /> Session Recording &amp; Flag Timeline
                      </h2>
                      <span className="font-mono text-xs text-[var(--fg-muted)]">
                        {formatSeconds(playheadSec)} / {formatSeconds(duration)}
                      </span>
                    </div>

                    <div className="relative overflow-hidden rounded-xl bg-slate-950 p-6 text-center text-white">
                      <p className="text-xs uppercase tracking-wider text-teal-400">
                        Encrypted LiveKit Egress Preview · Signed URL Access Only
                      </p>
                      <p className="mt-2 font-mono text-sm text-slate-300">
                        {interview.recordingRef || "Recording pending start"}
                      </p>
                      <div className="mt-6">
                        <div className="relative h-3 w-full rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-500 transition-all"
                            style={{ width: `${Math.min(100, (playheadSec / duration) * 100)}%` }}
                          />
                          {interview.highlights.map((hl) => (
                            <button
                              key={hl.id}
                              type="button"
                              title={`${formatSeconds(hl.offsetSec)} — ${hl.label}`}
                              onClick={() => setPlayheadSec(hl.offsetSec)}
                              className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 ${
                                hl.kind === "flag"
                                  ? "bg-red-500"
                                  : hl.kind === "drill_down"
                                    ? "bg-amber-400"
                                    : "bg-emerald-400"
                              }`}
                              style={{ left: `${Math.min(98, Math.max(2, (hl.offsetSec / duration) * 100))}%` }}
                            />
                          ))}
                        </div>
                        <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px]">
                          {interview.highlights.map((hl) => (
                            <button
                              key={hl.id}
                              type="button"
                              onClick={() => setPlayheadSec(hl.offsetSec)}
                              className="rounded-lg bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                            >
                              {formatSeconds(hl.offsetSec)} · {hl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Turns & click-to-highlight evidence quotes */}
                  <Card className="space-y-4">
                    <h2 className="text-sm font-semibold text-[var(--fg)]">
                      Transcript &amp; Blind Rubric Evidence Quotes
                    </h2>
                    {interview.turns.length === 0 ? (
                      <p className="text-xs text-[var(--fg-muted)]">Interview has not recorded turns yet.</p>
                    ) : (
                      interview.turns.map((turn) => (
                        <div key={turn.id} className="surface-subtle space-y-2 rounded-xl p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge tone="accent">{turn.skill}</Badge>
                              <Badge tone="indigo">{turn.questionType.replaceAll("_", " ")}</Badge>
                              <button
                                type="button"
                                onClick={() => setPlayheadSec(turn.timestampSec)}
                                className="font-mono text-xs text-[var(--accent)] hover:underline"
                              >
                                {formatSeconds(turn.timestampSec)}
                              </button>
                            </div>
                            <span className="font-mono text-sm font-bold text-[var(--fg)]">
                              {turn.evaluation.overallScore}/10{" "}
                              <span className="text-xs font-normal text-[var(--fg-muted)]">
                                (conf {Math.round(turn.evaluation.confidence * 100)}%)
                              </span>
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[var(--fg)]">Q: {turn.questionText}</p>
                          <p className="text-xs text-[var(--fg-muted)]">A: {turn.answerText}</p>
                          <blockquote className="rounded-lg border-l-2 border-teal-500 bg-teal-500/8 px-3 py-2 text-xs italic text-[var(--fg)]">
                            Evidence quote: &ldquo;{turn.evaluation.evidenceQuote}&rdquo;
                          </blockquote>
                        </div>
                      ))
                    )}
                  </Card>

                  {/* Proctoring flags + encrypted snapshots */}
                  <Card className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                        <ShieldAlert className="h-4 w-4 text-amber-500" /> Proctoring Flags (human review required)
                      </h2>
                      <RiskBadge level={interview.riskLevel} />
                    </div>
                    <RiskMeter score={interview.riskScore} level={interview.riskLevel} />

                    {activeSnapshotUrl && (
                      <div className="rounded-xl border border-teal-500/40 bg-slate-950 p-3">
                        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                          <span>Decrypted Snapshot (short-lived signed URL)</span>
                          <button type="button" onClick={() => setActiveSnapshotUrl(null)} className="text-teal-400">
                            Close
                          </button>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={activeSnapshotUrl} alt="Evidence snapshot requiring human review" className="mx-auto max-h-56 rounded-lg" />
                      </div>
                    )}

                    <div className="space-y-2">
                      {events.length === 0 ? (
                        <p className="text-xs text-[var(--fg-muted)]">No flags recorded.</p>
                      ) : (
                        events.map((ev) => (
                          <div key={ev.id} className="surface-subtle rounded-xl p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--fg)]">
                                {formatSeconds(ev.offsetSec)} · {ev.type.replaceAll("_", " ")}
                              </span>
                              <div className="flex items-center gap-2">
                                {ev.nonPenalizing && <Badge tone="ok">Not penalized</Badge>}
                                <span className="font-mono text-[var(--fg-muted)]">
                                  w={ev.weight} · conf={Math.round(ev.confidence * 100)}%
                                </span>
                                {ev.evidenceSnapshotRef && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => viewSignedSnapshot(ev.evidenceSnapshotRef!)}
                                  >
                                    View Snapshot
                                  </Button>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-[var(--fg-muted)]">{ev.details}</p>
                            {ev.candidateExplanation && (
                              <p className="mt-1.5 rounded bg-teal-500/10 p-2 text-teal-700 dark:text-teal-300">
                                Candidate explanation: {ev.candidateExplanation}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </Card>
                </div>

                {/* Right column: Radar, Fairness, Stability, Override */}
                <div className="space-y-6 lg:col-span-4">
                  <Card>
                    <h2 className="mb-2 text-sm font-semibold text-[var(--fg)]">Per-Skill Rubric Radar</h2>
                    <SkillRadar
                      skills={Object.keys(interview.skillScores)}
                      series={[
                        {
                          label: candidate.maskedLabel,
                          color: "#14b8a6",
                          scores: interview.skillScores,
                        },
                      ]}
                      size={260}
                    />
                  </Card>

                  {fairness && (
                    <Card className="space-y-2">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                        <Scale className="h-4 w-4 text-indigo-400" /> Fairness Audit (Masked vs Unmasked)
                      </h2>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="surface-subtle rounded-lg p-2">
                          <p className="font-mono text-base font-bold text-teal-500">{fairness.maskedScore}</p>
                          <p className="text-[var(--fg-muted)]">Masked</p>
                        </div>
                        <div className="surface-subtle rounded-lg p-2">
                          <p className="font-mono text-base font-bold text-[var(--fg)]">{fairness.unmaskedScore}</p>
                          <p className="text-[var(--fg-muted)]">Unmasked</p>
                        </div>
                        <div className="surface-subtle rounded-lg p-2">
                          <p className="font-mono text-base font-bold text-emerald-500">
                            {fairness.delta >= 0 ? `+${fairness.delta}` : fairness.delta}
                          </p>
                          <p className="text-[var(--fg-muted)]">Delta</p>
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)]">
                        {fairness.withinTolerance
                          ? "Within ±0.30 fairness tolerance. Ranking uses masked score exclusively."
                          : "Delta exceeds tolerance; manual calibration recommended."}
                      </p>
                    </Card>
                  )}

                  <Card className="space-y-2">
                    <h2 className="text-sm font-semibold text-[var(--fg)]">Score Stability Check (3 Runs)</h2>
                    <div className="flex gap-2">
                      {interview.stabilityCheck.runs.map((r, i) => (
                        <div key={i} className="surface-subtle flex-1 rounded-lg p-2 text-center font-mono text-sm font-semibold">
                          {r}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Variance: <span className="font-mono">{interview.stabilityCheck.variance}</span> ·{" "}
                      {interview.stabilityCheck.stable ? "Stable" : "Review variance"}
                    </p>
                  </Card>

                  <Card>
                    <h2 className="mb-3 text-sm font-semibold text-[var(--fg)]">Human Score Override</h2>
                    <form onSubmit={submitOverride} className="space-y-3">
                      <select
                        value={overrideSkill}
                        onChange={(e) => setOverrideSkill(e.target.value)}
                        className="surface-subtle w-full rounded-lg px-3 py-2 text-xs text-[var(--fg)]"
                      >
                        <option value="overall">Overall Score</option>
                        {Object.keys(interview.skillScores).map((sk) => (
                          <option key={sk} value={sk}>{sk}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={overrideScore}
                        onChange={(e) => setOverrideScore(e.target.value)}
                        className="surface-subtle w-full rounded-lg px-3 py-2 text-xs text-[var(--fg)]"
                      />
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Required rationale (logged in audit trail)"
                        className="surface-subtle w-full rounded-lg px-3 py-2 text-xs text-[var(--fg)]"
                      />
                      <Button type="submit" size="sm" className="w-full">
                        Save Audited Override
                      </Button>
                    </form>
                    {interview.overrides.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-2">
                        {interview.overrides.map((o) => (
                          <p key={o.id} className="text-[11px] text-[var(--fg-muted)]">
                            <strong>{o.skill}</strong>: {o.previousScore} → {o.newScore} ({o.overriddenByName}) — {o.reason}
                          </p>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </RecruiterShell>
  );
}
