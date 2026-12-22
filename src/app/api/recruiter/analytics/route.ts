import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { requireRecruiterRole } from "@/lib/security/api-helpers";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const orgId = auth.session.orgId;
  const interviews = db.listInterviews(orgId);
  const skillTotals = new Map<string, number[]>();
  const riskCounts = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  const decisionCounts = { pending: 0, shortlisted: 0, rejected: 0 };
  let totalFairnessDelta = 0;
  let fairnessCount = 0;
  let flagsTotal = 0;
  let nonPenalizingFallbacks = 0;

  // Fairness calibration cohorts: EN vs HI, Accommodation vs Standard
  const enScores: number[] = [];
  const hiScores: number[] = [];
  const accScores: number[] = [];
  const stdScores: number[] = [];
  const avg = (arr: number[]) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : 0;

  for (const iv of interviews) {
    riskCounts[iv.riskLevel] += 1;
    decisionCounts[iv.decision] += 1;
    for (const [skill, score] of Object.entries(iv.skillScores)) {
      if (score <= 0) continue;
      const list = skillTotals.get(skill) ?? [];
      list.push(score);
      skillTotals.set(skill, list);
    }
    if (iv.maskedScore > 0) {
      totalFairnessDelta += Math.abs(iv.unmaskedScore - iv.maskedScore);
      fairnessCount += 1;
      if (iv.language === "hi") hiScores.push(iv.maskedScore);
      else enScores.push(iv.maskedScore);
      if (iv.accommodationEnabled) accScores.push(iv.maskedScore);
      else stdScores.push(iv.maskedScore);
    }
    const events = db.getProctoringEvents(iv.id);
    flagsTotal += events.filter((e) => !e.nonPenalizing && e.weight > 0).length;
    nonPenalizingFallbacks += events.filter((e) => e.type === "audio_only_fallback").length;
  }

  const skillAverages = Array.from(skillTotals.entries()).map(([skill, vals]) => ({
    skill,
    avgScore: Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)),
  }));

  return NextResponse.json({
    totalInterviews: interviews.length,
    completedCount: interviews.filter((i) => i.status === "completed").length,
    liveCount: interviews.filter((i) => i.status === "in_progress").length,
    riskCounts,
    decisionCounts,
    skillAverages,
    avgFairnessDelta: fairnessCount
      ? Number((totalFairnessDelta / fairnessCount).toFixed(2))
      : 0,
    flagsTotal,
    nonPenalizingFallbacks,
    accommodationCount: interviews.filter((i) => i.accommodationEnabled).length,
    calibration: {
      englishAvg: avg(enScores),
      hindiAvg: avg(hiScores),
      englishCount: enScores.length,
      hindiCount: hiScores.length,
      languageGap:
        enScores.length && hiScores.length
          ? Number(Math.abs(avg(enScores) - avg(hiScores)).toFixed(2))
          : 0,
      accommodationAvg: avg(accScores),
      standardAvg: avg(stdScores),
      accommodationCount: accScores.length,
      standardCount: stdScores.length,
    },
  });
}
