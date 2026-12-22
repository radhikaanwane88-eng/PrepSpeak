import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit } from "@/lib/security/api-helpers";
import { hashIdentifier } from "@/lib/security/crypto";
import { evaluateMagicLinkClaim, verifyMagicLinkSignature } from "@/lib/security/magic-link";
import { verifyMagicLinkSchema } from "@/lib/security/validation";
import { EVENT_SEVERITY_WEIGHTS } from "@/lib/risk";
import { publishLiveEvent } from "@/lib/store/events";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;

  const body = await req.json().catch(() => null);
  const parsed = verifyMagicLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  const sigCheck = verifyMagicLinkSignature(parsed.data.token);
  if (!sigCheck.valid) {
    return NextResponse.json({ error: `Magic link invalid: ${sigCheck.reason}` }, { status: 401 });
  }

  const record = db.getMagicLinkByJti(sigCheck.claims.jti);
  if (!record) {
    return NextResponse.json({ error: "Magic link record not found or revoked." }, { status: 404 });
  }

  const claim = evaluateMagicLinkClaim(record, {
    deviceFingerprint: parsed.data.deviceFingerprint,
    ip: rl.ip,
    sessionId: parsed.data.sessionId,
  });
  db.saveMagicLink(claim.updatedRecord);

  const interview = db.getInterview(record.interviewId);
  const candidate = db.getCandidate(record.candidateId);
  const org = db.getOrg(record.orgId);

  if (!claim.allowed) {
    db.appendAudit({
      orgId: record.orgId,
      actorId: record.candidateId,
      actorEmail: candidate?.email ?? "candidate",
      actorRole: "candidate",
      action: "magic_link.blocked_session",
      resourceType: "magic_link",
      resourceId: record.id,
      ipHash: rl.ipHash,
      metadata: { reason: claim.reason },
    });
    return NextResponse.json(
      { error: "Access denied", reason: claim.reason },
      { status: 409 }
    );
  }

  if (claim.deviceChanged || claim.ipChanged) {
    const type = claim.deviceChanged ? "device_change" : "ip_change";
    const ev = {
      id: `evt_${crypto.randomUUID()}`,
      orgId: record.orgId,
      interviewId: record.interviewId,
      type: type as "device_change" | "ip_change",
      weight: EVENT_SEVERITY_WEIGHTS[type],
      confidence: 0.9,
      timestamp: new Date().toISOString(),
      offsetSec: interview?.durationSec ?? 0,
      details: claim.deviceChanged
        ? "Candidate rejoined from a different device fingerprint."
        : "Candidate rejoined from a different IP address.",
    };
    db.addProctoringEvent(ev);
    publishLiveEvent({
      type: "proctoring_flag",
      orgId: record.orgId,
      interviewId: record.interviewId,
      payload: { event: ev },
    });
  }

  db.appendAudit({
    orgId: record.orgId,
    actorId: record.candidateId,
    actorEmail: candidate?.email ?? "candidate",
    actorRole: "candidate",
    action: claim.eventAction === "initial_claim" ? "magic_link.claimed" : "magic_link.rejoin",
    resourceType: "magic_link",
    resourceId: record.id,
    ipHash: rl.ipHash,
    metadata: {
      rejoinCount: claim.updatedRecord.rejoinCount,
      deviceChanged: claim.deviceChanged,
      ipChanged: claim.ipChanged,
      deviceHash: hashIdentifier(parsed.data.deviceFingerprint, "dev-v1"),
    },
  });

  return NextResponse.json({
    valid: true,
    interviewId: record.interviewId,
    candidate: candidate
      ? {
          id: candidate.id,
          maskedLabel: candidate.maskedLabel,
          roleTitle: candidate.roleTitle,
          language: candidate.language,
          accommodationEnabled: candidate.accommodationEnabled,
        }
      : null,
    retentionDays: org?.retentionDays ?? 90,
    consentAccepted: Boolean(db.getConsent(record.interviewId)),
    rejoinCount: claim.updatedRecord.rejoinCount,
    deviceChanged: claim.deviceChanged,
    ipChanged: claim.ipChanged,
    roomName: interview?.roomName ?? `hiresense-${record.interviewId}`,
    status: interview?.status ?? "scheduled",
  });
}
