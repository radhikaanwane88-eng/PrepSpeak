import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import {
  computeRiskScore,
  EVENT_SEVERITY_WEIGHTS,
  getCandidateGentleWarning,
} from "@/lib/risk";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { proctoringEventSchema } from "@/lib/security/validation";
import { publishLiveEvent } from "@/lib/store/events";
import type { ProctoringEvent } from "@/lib/store/types";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "proctoring");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = proctoringEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid proctoring event", details: parsed.error.flatten() }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }
  const org = db.getOrg(interview.orgId);

  let evidenceSnapshotRef: string | undefined;
  if (parsed.data.evidenceSnapshotDataUrl) {
    evidenceSnapshotRef = `snapshots/${interview.id}/${Date.now()}_${parsed.data.type}.enc`;
    const isSvg = parsed.data.evidenceSnapshotDataUrl.startsWith("data:image/svg+xml");
    db.putEncryptedBlob(
      evidenceSnapshotRef,
      parsed.data.evidenceSnapshotDataUrl,
      isSvg ? "text/plain" : "text/plain",
      org?.retentionDays ?? 90
    );
  }

  const isNonPenalizing =
    parsed.data.type === "audio_only_fallback" || parsed.data.type === "baseline_liveness";
  const weight = isNonPenalizing ? 0 : EVENT_SEVERITY_WEIGHTS[parsed.data.type];

  const event: ProctoringEvent = {
    id: `evt_${crypto.randomUUID()}`,
    orgId: interview.orgId,
    interviewId: interview.id,
    type: parsed.data.type,
    weight,
    confidence: parsed.data.confidence,
    timestamp: new Date().toISOString(),
    offsetSec: parsed.data.offsetSec,
    details: parsed.data.details,
    evidenceSnapshotRef,
    nonPenalizing: isNonPenalizing,
  };

  const allEvents = db.addProctoringEvent(event);
  const prevLevel = interview.riskLevel;
  const risk = computeRiskScore(allEvents, {
    nowSec: Math.max(interview.durationSec, parsed.data.offsetSec),
    accommodationEnabled: interview.accommodationEnabled,
  });

  interview.riskScore = risk.score;
  interview.riskLevel = risk.level;
  if (!isNonPenalizing) {
    interview.highlights.push({
      id: `hl_e_${event.id}`,
      offsetSec: event.offsetSec,
      label: `Flag: ${event.type.replaceAll("_", " ")}`,
      kind: "flag",
    });
  }
  if (parsed.data.type === "audio_only_fallback") {
    interview.bandwidthMode = "audio_only";
  }

  // First violation gives a gentle warning
  let gentleWarning: string | null = null;
  if (!isNonPenalizing && interview.gentleWarningCount === 0) {
    interview.gentleWarningCount = 1;
    gentleWarning = getCandidateGentleWarning(event.type);
  } else if (parsed.data.type === "audio_only_fallback") {
    gentleWarning = getCandidateGentleWarning("audio_only_fallback");
  }

  db.saveInterview(interview);

  publishLiveEvent({
    type: "proctoring_flag",
    orgId: interview.orgId,
    interviewId: interview.id,
    payload: { event, risk },
  });

  // HIGH risk triggers a live recruiter alert + extra drill-down flag
  let highRiskAlert = false;
  if (risk.level === "HIGH" && prevLevel !== "HIGH") {
    highRiskAlert = true;
    publishLiveEvent({
      type: "high_risk_alert",
      orgId: interview.orgId,
      interviewId: interview.id,
      payload: {
        riskScore: risk.score,
        riskLevel: risk.level,
        message: "HIGH risk signal threshold reached — live human review + extra drill-down triggered.",
      },
    });
    db.appendAudit({
      orgId: interview.orgId,
      actorId: "system",
      actorEmail: "system@hiresense.ai",
      actorRole: "system",
      action: "proctoring.high_risk_alert",
      resourceType: "interview",
      resourceId: interview.id,
      ipHash: rl.ipHash,
      metadata: { riskScore: risk.score, eventType: event.type },
    });
  }

  return NextResponse.json({
    event,
    risk,
    gentleWarning,
    highRiskAlert,
  });
}
