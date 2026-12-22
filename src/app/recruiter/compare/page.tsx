"use client";

import React, { useEffect, useState } from "react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Card, RiskBadge } from "@/components/ui";
import { SkillRadar } from "@/components/ui/SkillRadar";
import type { CandidateProfile, InterviewSession } from "@/lib/store/types";

const COLORS = ["#14b8a6", "#818cf8", "#f59e0b"];

export default function ComparePage() {
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [items, setItems] = useState<
    Array<{ candidate: CandidateProfile; interview: InterviewSession | null; flagCount: number }>
  >([]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => s.authenticated && setUser(s.user));
    fetch("/api/recruiter/compare?ids=cand_101,cand_102,cand_103")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems(d.items || []));
  }, []);

  const skillUnion = Array.from(
    new Set(items.flatMap((i) => Object.keys(i.interview?.skillScores || {})))
  );

  return (
    <RecruiterShell user={user} demoMode>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--fg)]">Compare 2–3 Candidates</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Side-by-side masked rubric comparison with fairness delta and time-decayed risk signals.
          </p>
        </div>

        {skillUnion.length >= 3 && (
          <Card className="flex justify-center">
            <SkillRadar
              skills={skillUnion}
              size={320}
              series={items.map((it, idx) => ({
                label: it.candidate.fullName,
                color: COLORS[idx % COLORS.length],
                scores: it.interview?.skillScores || {},
              }))}
            />
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {items.map((it, idx) => (
            <Card key={it.candidate.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                {it.interview && <RiskBadge level={it.interview.riskLevel} />}
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--fg)]">{it.candidate.fullName}</h2>
                <p className="text-xs text-[var(--fg-muted)]">{it.candidate.roleTitle}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="surface-subtle rounded-lg p-2.5">
                  <p className="font-mono text-lg font-bold text-[var(--fg)]">{it.interview?.overallScore ?? 0}/10</p>
                  <p className="text-[var(--fg-muted)]">Masked Score</p>
                </div>
                <div className="surface-subtle rounded-lg p-2.5">
                  <p className="font-mono text-lg font-bold text-[var(--fg)]">{it.flagCount}</p>
                  <p className="text-[var(--fg-muted)]">Flags (review)</p>
                </div>
              </div>
              <div className="space-y-1 text-xs">
                {Object.entries(it.interview?.skillScores || {}).map(([sk, val]) => (
                  <div key={sk} className="flex items-center justify-between">
                    <span className="text-[var(--fg-muted)]">{sk}</span>
                    <span className="font-mono font-semibold text-[var(--fg)]">{val}</span>
                  </div>
                ))}
              </div>
              <Badge tone="neutral" className="uppercase">
                Decision: {it.interview?.decision || "pending"}
              </Badge>
            </Card>
          ))}
        </div>
      </div>
    </RecruiterShell>
  );
}
