"use client";

import React, { useEffect, useState } from "react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Card } from "@/components/ui";
import { CountUp } from "@/components/ui/CountUp";

interface AnalyticsData {
  totalInterviews: number;
  completedCount: number;
  liveCount: number;
  riskCounts: { LOW: number; MEDIUM: number; HIGH: number };
  decisionCounts: { pending: number; shortlisted: number; rejected: number };
  skillAverages: Array<{ skill: string; avgScore: number }>;
  avgFairnessDelta: number;
  flagsTotal: number;
  nonPenalizingFallbacks: number;
  accommodationCount: number;
  calibration?: {
    englishAvg: number;
    hindiAvg: number;
    englishCount: number;
    hindiCount: number;
    languageGap: number;
    accommodationAvg: number;
    standardAvg: number;
    accommodationCount: number;
    standardCount: number;
  };
}

export default function AnalyticsPage() {
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => s.authenticated && setUser(s.user));
    fetch("/api/recruiter/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then(setData);
  }, []);

  return (
    <RecruiterShell user={user} demoMode>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--fg)]">Analytics &amp; Fairness Overview</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Track skill coverage, masked-vs-unmasked fairness delta, risk distribution, and accommodations.
          </p>
        </div>

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <p className="text-xs text-[var(--fg-muted)]">Total Interviews</p>
                <p className="mt-1 font-mono text-2xl font-bold"><CountUp value={data.totalInterviews} decimals={0} /></p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--fg-muted)]">Avg Fairness Delta (M vs U)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-500">
                  ±<CountUp value={data.avgFairnessDelta} decimals={2} />
                </p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--fg-muted)]">Audio-Only Fallbacks (no penalty)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-500">
                  <CountUp value={data.nonPenalizingFallbacks} decimals={0} />
                </p>
              </Card>
              <Card>
                <p className="text-xs text-[var(--fg-muted)]">Accommodations Enabled</p>
                <p className="mt-1 font-mono text-2xl font-bold text-indigo-400">
                  <CountUp value={data.accommodationCount} decimals={0} />
                </p>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--fg)]">Skill Rubric Averages</h2>
                {data.skillAverages.map((s) => (
                  <div key={s.skill} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[var(--fg-muted)]">{s.skill}</span>
                      <span className="font-mono font-semibold text-[var(--fg)]">{s.avgScore}/10</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-teal-500"
                        style={{ width: `${s.avgScore * 10}%` }}
                      />
                    </div>
                  </div>
                ))}
              </Card>

              <Card className="space-y-4">
                <h2 className="text-sm font-semibold text-[var(--fg)]">Risk Distribution (Flags Need Human Review)</h2>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="surface-subtle rounded-xl p-4">
                    <p className="font-mono text-2xl font-bold text-emerald-500">{data.riskCounts.LOW}</p>
                    <p className="text-xs text-[var(--fg-muted)]">LOW</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-4">
                    <p className="font-mono text-2xl font-bold text-amber-500">{data.riskCounts.MEDIUM}</p>
                    <p className="text-xs text-[var(--fg-muted)]">MEDIUM</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-4">
                    <p className="font-mono text-2xl font-bold text-red-500">{data.riskCounts.HIGH}</p>
                    <p className="text-xs text-[var(--fg-muted)]">HIGH</p>
                  </div>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">
                  Human decisions: {data.decisionCounts.shortlisted} shortlisted ·{" "}
                  {data.decisionCounts.rejected} rejected · {data.decisionCounts.pending} pending.
                </p>
              </Card>
            </div>

            {data.calibration && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--fg)]">
                      Bias Drift &amp; Language Calibration Panel
                    </h2>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Monitors score parity between English/Hindi interviews and Accommodation vs Standard setups.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-emerald-500">
                    EN↔HI Gap: {data.calibration.languageGap} pts
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="surface-subtle rounded-xl p-3 text-center">
                    <p className="font-mono text-xl font-bold text-teal-500">{data.calibration.englishAvg}</p>
                    <p className="text-xs text-[var(--fg-muted)]">English avg (n={data.calibration.englishCount})</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3 text-center">
                    <p className="font-mono text-xl font-bold text-indigo-400">{data.calibration.hindiAvg}</p>
                    <p className="text-xs text-[var(--fg-muted)]">Hindi avg (n={data.calibration.hindiCount})</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3 text-center">
                    <p className="font-mono text-xl font-bold text-emerald-500">{data.calibration.accommodationAvg}</p>
                    <p className="text-xs text-[var(--fg-muted)]">Accommodation avg (n={data.calibration.accommodationCount})</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3 text-center">
                    <p className="font-mono text-xl font-bold text-[var(--fg)]">{data.calibration.standardAvg}</p>
                    <p className="text-xs text-[var(--fg-muted)]">Standard avg (n={data.calibration.standardCount})</p>
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </RecruiterShell>
  );
}
