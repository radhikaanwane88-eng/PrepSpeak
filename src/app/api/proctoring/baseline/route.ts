import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { baselineSelfieSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "proctoring");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = baselineSelfieSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid baseline selfie payload" }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }
  const org = db.getOrg(interview.orgId);

  const key = `snapshots/${interview.id}/baseline.enc`;
  db.putEncryptedBlob(key, parsed.data.snapshotDataUrl, "text/plain", org?.retentionDays ?? 90);

  interview.baselineSelfieRef = key;
  interview.livenessVerified = parsed.data.livenessVerified;
  db.saveInterview(interview);

  const event = {
    id: `evt_${crypto.randomUUID()}`,
    orgId: interview.orgId,
    interviewId: interview.id,
    type: "baseline_liveness" as const,
    weight: 0,
    confidence: parsed.data.livenessVerified ? 0.96 : 0.4,
    timestamp: new Date().toISOString(),
    offsetSec: 0,
    details: parsed.data.livenessVerified
      ? "Baseline selfie encrypted at rest; liveness verified. No face embedding database stored."
      : "Baseline selfie captured; manual liveness review noted.",
    evidenceSnapshotRef: key,
    nonPenalizing: true,
  };
  db.addProctoringEvent(event);

  return NextResponse.json({
    ok: true,
    baselineSelfieRef: key,
    livenessVerified: interview.livenessVerified,
    event,
  });
}
