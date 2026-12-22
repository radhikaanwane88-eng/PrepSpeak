import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { requireRecruiterRole } from "@/lib/security/api-helpers";
import { env } from "@/lib/env";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const orgId = auth.session.orgId;
  const candidates = db.listCandidates(orgId);
  const interviews = db.listInterviews(orgId);

  const items = candidates.map((candidate) => {
    const interview = interviews.find((i) => i.candidateId === candidate.id);
    const events = interview ? db.getProctoringEvents(interview.id) : [];
    const flagCount = events.filter((e) => !e.nonPenalizing && e.weight > 0).length;
    return {
      candidate,
      interview: interview ?? null,
      flagCount,
      recentFlags: events.slice(-3).reverse(),
    };
  });

  const liveNow = items.filter((i) => i.interview?.status === "in_progress");
  const highRiskCount = items.filter((i) => i.interview?.riskLevel === "HIGH").length;

  return NextResponse.json({
    demoMode: env.isDemoMode,
    demoMagicToken: env.isDemoMode ? db.getDemoMagicToken() : undefined,
    org: db.getOrg(orgId),
    summary: {
      totalCandidates: candidates.length,
      liveNow: liveNow.length,
      highRiskAlerts: highRiskCount,
      shortlisted: items.filter((i) => i.interview?.decision === "shortlisted").length,
      avgScore: Number(
        (
          items
            .filter((i) => (i.interview?.overallScore ?? 0) > 0)
            .reduce((acc, i) => acc + (i.interview?.overallScore ?? 0), 0) /
          Math.max(1, items.filter((i) => (i.interview?.overallScore ?? 0) > 0).length)
        ).toFixed(1)
      ),
    },
    items,
  });
}
