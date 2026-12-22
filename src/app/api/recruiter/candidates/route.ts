import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { createCandidateSchema } from "@/lib/security/validation";
import { signMagicLinkToken } from "@/lib/security/magic-link";
import { computeStabilityCheck } from "@/lib/engine";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "token");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = createCandidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid candidate details", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const orgId = auth.session.orgId;
  const existingCount = db.listCandidates(orgId).length;
  const candidateId = `cand_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
  const interviewId = `int_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
  const maskedLabel = `Candidate #${101 + existingCount}`;

  const candidate = db.addCandidate({
    id: candidateId,
    orgId,
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    roleTitle: parsed.data.roleTitle,
    maskedLabel,
    resumeClaims: parsed.data.resumeClaims,
    skillsTarget: parsed.data.skillsTarget,
    language: parsed.data.language,
    accommodationEnabled: parsed.data.accommodationEnabled,
    createdAt: new Date().toISOString(),
  });

  const skillScores: Record<string, number> = {};
  for (const s of candidate.skillsTarget) skillScores[s] = 0;

  const interview = db.saveInterview({
    id: interviewId,
    orgId,
    candidateId,
    roomName: `hiresense-${interviewId}`,
    status: "scheduled",
    language: candidate.language,
    difficulty: 3,
    startedAt: new Date().toISOString(),
    durationSec: 0,
    bandwidthMode: "hd_video",
    connectionQuality: "excellent",
    livenessVerified: false,
    accommodationEnabled: candidate.accommodationEnabled,
    gentleWarningCount: 0,
    extraDrillDownsTriggered: 0,
    turns: [],
    skillScores,
    overallScore: 0,
    maskedScore: 0,
    unmaskedScore: 0,
    stabilityCheck: computeStabilityCheck(7.0, interviewId),
    riskScore: 0,
    riskLevel: "LOW",
    highlights: [],
    overrides: [],
    decision: "pending",
    activeParticipants: [],
  });

  const { token, claims } = signMagicLinkToken({
    orgId,
    interviewId,
    candidateId,
    expiresInMinutes: parsed.data.expiresInMinutes,
  });

  const magicLink = db.saveMagicLink({
    id: `ml_${crypto.randomUUID()}`,
    jti: claims.jti,
    orgId,
    interviewId,
    candidateId,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    rejoinCount: 0,
    rejoinLog: [],
    createdAt: new Date().toISOString(),
  });

  db.appendAudit({
    orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "candidate.created",
    resourceType: "candidate",
    resourceId: candidateId,
    ipHash: rl.ipHash,
    metadata: { roleTitle: candidate.roleTitle, language: candidate.language },
  });

  db.appendAudit({
    orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "magic_link.issued",
    resourceType: "magic_link",
    resourceId: magicLink.id,
    ipHash: rl.ipHash,
    metadata: { interviewId, expiresAt: magicLink.expiresAt, singleUse: true },
  });

  return NextResponse.json(
    {
      candidate,
      interview,
      magicLink: {
        token,
        path: `/interview/${encodeURIComponent(token)}`,
        url: `${env.appUrl}/interview/${encodeURIComponent(token)}`,
        expiresAt: magicLink.expiresAt,
      },
    },
    { status: 201 }
  );
}
