import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { requireRecruiterRole } from "@/lib/security/api-helpers";
import { hashIdentifier } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

/**
 * Exports a PII-redacted (blind) candidate scorecard in JSON or CSV format.
 * Never leaks candidate fullName or email; logs export to the immutable audit trail.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const candidate = db.getCandidate(id);
  if (!candidate || candidate.orgId !== auth.session.orgId) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }
  const interview = db.getInterviewByCandidate(candidate.id);
  const events = interview ? db.getProctoringEvents(interview.id) : [];

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";

  const blindScorecard = {
    exportedAt: new Date().toISOString(),
    redacted: true,
    maskedLabel: candidate.maskedLabel,
    roleTitle: candidate.roleTitle,
    language: candidate.language,
    accommodationEnabled: candidate.accommodationEnabled,
    decision: interview?.decision ?? "pending",
    overallMaskedScore: interview?.overallScore ?? 0,
    fairnessDelta: interview
      ? Number((interview.unmaskedScore - interview.maskedScore).toFixed(2))
      : 0,
    stabilityCheck: interview?.stabilityCheck ?? null,
    riskSummary: {
      score: interview?.riskScore ?? 0,
      level: interview?.riskLevel ?? "LOW",
      flagCount: events.filter((e) => !e.nonPenalizing && e.weight > 0).length,
      nonPenalizingFallbacks: events.filter((e) => e.nonPenalizing).length,
      disclaimer: "Flags need human review. AI never makes final hiring decisions.",
    },
    skillScores: interview?.skillScores ?? {},
    evidenceTurns: (interview?.turns ?? []).map((t) => ({
      index: t.index,
      skill: t.skill,
      questionType: t.questionType,
      difficulty: t.difficulty,
      score: t.evaluation.overallScore,
      confidence: t.evaluation.confidence,
      evidenceQuote: t.evaluation.evidenceQuote,
    })),
  };

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "candidate.exported",
    resourceType: "scorecard",
    resourceId: candidate.id,
    ipHash: hashIdentifier(getClientIp(req), "ip-v1"),
    metadata: { format, redacted: true },
  });

  if (format === "csv") {
    const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const rows = [
      ["maskedLabel", "roleTitle", "language", "skill", "questionType", "score", "confidence", "evidenceQuote"].join(","),
      ...blindScorecard.evidenceTurns.map((t) =>
        [
          blindScorecard.maskedLabel,
          blindScorecard.roleTitle,
          blindScorecard.language,
          t.skill,
          t.questionType,
          t.score,
          t.confidence,
          t.evidenceQuote,
        ]
          .map(esc)
          .join(",")
      ),
    ];
    return new NextResponse(rows.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="hiresense-blind-${candidate.maskedLabel.replace(/[^a-z0-9]/gi, "_")}.csv"`,
      },
    });
  }

  return NextResponse.json(blindScorecard, {
    headers: {
      "Content-Disposition": `attachment; filename="hiresense-blind-${candidate.maskedLabel.replace(/[^a-z0-9]/gi, "_")}.json"`,
    },
  });
}
