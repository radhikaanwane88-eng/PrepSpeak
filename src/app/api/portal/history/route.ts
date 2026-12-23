import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";

export async function GET() {
  const orgId = "org_hiresense_demo";
  const candidates = db.listCandidates(orgId);
  const interviews = db.listInterviews(orgId);

  const sessions = interviews
    .map((iv) => {
      const cand = candidates.find((c) => c.id === iv.candidateId);
      return {
        interviewId: iv.id,
        candidateId: iv.candidateId,
        maskedLabel: cand?.maskedLabel || iv.candidateId,
        roleTitle: cand?.roleTitle || "Candidate",
        language: iv.language,
        status: iv.status,
        overallScore: iv.overallScore,
        turnsCount: iv.turns.length,
        riskLevel: iv.riskLevel,
        decision: iv.decision,
        updatedAt: iv.endedAt || iv.startedAt,
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const scored = sessions.filter((s) => s.overallScore > 0);
  const latestScore = scored[0]?.overallScore ?? 0;
  const earliestScore = scored[scored.length - 1]?.overallScore ?? latestScore;
  const improvement = Number((latestScore - earliestScore).toFixed(1));

  return NextResponse.json({
    sessions,
    latestScore,
    improvement,
    totalSessions: sessions.length,
    liveQuestionCount: db.listQuestions(orgId).filter((q) => q.active).length,
    fetchedAt: new Date().toISOString(),
  });
}
