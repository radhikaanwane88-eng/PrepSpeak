import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { signMagicLinkToken } from "@/lib/security/magic-link";
import { issueMagicLinkSchema } from "@/lib/security/validation";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "token");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = issueMagicLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview || interview.orgId !== auth.session.orgId) {
    return NextResponse.json({ error: "Interview not found in org." }, { status: 404 });
  }

  const { token, claims } = signMagicLinkToken({
    orgId: auth.session.orgId,
    interviewId: parsed.data.interviewId,
    candidateId: parsed.data.candidateId,
    expiresInMinutes: parsed.data.expiresInMinutes,
  });

  const record = db.saveMagicLink({
    id: `ml_${crypto.randomUUID()}`,
    jti: claims.jti,
    orgId: claims.orgId,
    interviewId: claims.interviewId,
    candidateId: claims.candidateId,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    rejoinCount: 0,
    rejoinLog: [],
    createdAt: new Date().toISOString(),
  });

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "magic_link.issued",
    resourceType: "magic_link",
    resourceId: record.id,
    ipHash: rl.ipHash,
    metadata: {
      interviewId: record.interviewId,
      expiresAt: record.expiresAt,
      singleUse: true,
    },
  });

  return NextResponse.json({
    token,
    url: `${env.appUrl}/interview/${encodeURIComponent(token)}`,
    expiresAt: record.expiresAt,
    singleUse: true,
  });
}
