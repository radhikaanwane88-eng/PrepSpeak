import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { consentSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "All plain-language consent items are required to proceed.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const interview = db.getInterview(parsed.data.interviewId);
  const candidate = db.getCandidate(parsed.data.candidateId);
  const orgId = interview?.orgId ?? candidate?.orgId ?? "org_hiresense_demo";

  const record = db.saveConsent({
    id: `cns_${crypto.randomUUID()}`,
    orgId,
    interviewId: parsed.data.interviewId,
    candidateId: parsed.data.candidateId,
    videoAccepted: true,
    audioAccepted: true,
    screenAccepted: true,
    proctoringAccepted: true,
    retentionDaysAcknowledged: parsed.data.retentionDaysAcknowledged,
    plainLanguageVersion: "1.0",
    ipHash: rl.ipHash,
    acceptedAt: new Date().toISOString(),
  });

  if (interview) {
    interview.accommodationEnabled = parsed.data.accommodationEnabled;
    interview.status = interview.status === "scheduled" ? "in_progress" : interview.status;
    db.saveInterview(interview);
  }
  if (candidate) {
    db.updateCandidate(candidate.id, { accommodationEnabled: parsed.data.accommodationEnabled });
  }

  db.appendAudit({
    orgId,
    actorId: parsed.data.candidateId,
    actorEmail: candidate?.email ?? "candidate",
    actorRole: "candidate",
    action: "consent.accepted",
    resourceType: "consent",
    resourceId: record.id,
    ipHash: rl.ipHash,
    metadata: {
      interviewId: parsed.data.interviewId,
      accommodationEnabled: parsed.data.accommodationEnabled,
      retentionDays: parsed.data.retentionDaysAcknowledged,
    },
  });

  return NextResponse.json({ consent: record });
}
