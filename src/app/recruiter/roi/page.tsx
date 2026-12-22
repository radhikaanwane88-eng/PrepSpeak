"use client";

import React, { useState } from "react";
import { Calculator } from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Card } from "@/components/ui";
import { CountUp } from "@/components/ui/CountUp";

export default function RoiCalculatorPage() {
  const [candidatesPerMonth, setCandidatesPerMonth] = useState(120);
  const [interviewerRate, setInterviewerRate] = useState(95);
  const [minutesSaved, setMinutesSaved] = useState(40);
  const [badHireCost, setBadHireCost] = useState(18000);

  const hoursSavedMonth = (candidatesPerMonth * minutesSaved) / 60;
  const timeSavingsMonth = hoursSavedMonth * interviewerRate;
  const annualSavings = timeSavingsMonth * 12 + badHireCost * Math.max(1, Math.round(candidatesPerMonth * 0.015));

  return (
    <RecruiterShell demoMode>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--fg)]">
            <Calculator className="h-6 w-6 text-[var(--accent)]" /> Hiring ROI Calculator
          </h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Estimate interviewer hours saved with structured AI-assisted first rounds and evidence-quoted summaries.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-12">
          <Card className="space-y-5 md:col-span-7">
            {[
              { label: "Candidates screened / month", val: candidatesPerMonth, set: setCandidatesPerMonth, min: 10, max: 1000, step: 10 },
              { label: "Avg interviewer hourly cost ($)", val: interviewerRate, set: setInterviewerRate, min: 30, max: 300, step: 5 },
              { label: "Minutes saved per candidate", val: minutesSaved, set: setMinutesSaved, min: 10, max: 90, step: 5 },
              { label: "Avg mis-hire replacement cost ($)", val: badHireCost, set: setBadHireCost, min: 5000, max: 80000, step: 1000 },
            ].map((s) => (
              <div key={s.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-[var(--fg-muted)]">{s.label}</span>
                  <span className="font-mono font-semibold text-[var(--fg)]">{s.val.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-teal-500"
                />
              </div>
            ))}
          </Card>

          <Card className="flex flex-col justify-between bg-gradient-to-br from-teal-500/12 via-transparent to-indigo-500/12 md:col-span-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--fg-muted)]">Hours saved / month</p>
                <p className="mt-1 font-mono text-4xl font-bold text-teal-500">
                  <CountUp value={hoursSavedMonth} decimals={0} suffix=" hrs" />
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--fg-muted)]">Monthly interviewer savings</p>
                <p className="mt-1 font-mono text-3xl font-bold text-[var(--fg)]">
                  $<CountUp value={timeSavingsMonth} decimals={0} />
                </p>
              </div>
              <div className="border-t border-[var(--border)] pt-4">
                <p className="text-xs uppercase tracking-wider text-[var(--fg-muted)]">Estimated annual impact</p>
                <p className="mt-1 font-mono text-4xl font-bold text-indigo-400">
                  $<CountUp value={annualSavings} decimals={0} />
                </p>
              </div>
            </div>
            <p className="mt-4 text-[11px] text-[var(--fg-muted)]">
              Illustrative estimate only. Human recruiters remain responsible for final hiring decisions.
            </p>
          </Card>
        </div>
      </div>
    </RecruiterShell>
  );
}
