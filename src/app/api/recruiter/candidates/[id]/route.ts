import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { candidateDecisionSchema, scoreOverrideSchema } from "@/lib/security/validation";
import { publishLiveEvent } from "@/lib/store/events";
import { hashIdentifier } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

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

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "candidate.viewed",
    resourceType: "candidate",
    resourceId: candidate.id,
    ipHash: hashIdentifier(getClientIp(req), "ip-v1"),
  });

  return NextResponse.json({
    candidate,
    interview: interview ?? null,
    events,
    fairness: interview
      ? {
          maskedScore: interview.maskedScore,
          unmaskedScore: interview.unmaskedScore,
          delta: Number((interview.unmaskedScore - interview.maskedScore).toFixed(2)),
          withinTolerance: Math.abs(interview.unmaskedScore - interview.maskedScore) <= 0.3,
        }
      : null,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const candidate = db.getCandidate(id);
  if (!candidate || candidate.orgId !== auth.session.orgId) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }
  const interview = db.getInterviewByCandidate(candidate.id);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Score override (human-in-the-loop with required reason)
  if (body.kind === "override") {
    const parsed = scoreOverrideSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Override requires skill, score 0-10, and reason." }, { status: 400 });
    }
    const previousScore =
      parsed.data.skill === "overall"
        ? interview.overallScore
        : (interview.skillScores[parsed.data.skill] ?? interview.overallScore);

    if (parsed.data.skill === "overall") {
      interview.overallScore = parsed.data.newScore;
    } else {
      interview.skillScores[parsed.data.skill] = parsed.data.newScore;
      const vals = Object.values(interview.skillScores);
      interview.overallScore = vals.length
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
        : parsed.data.newScore;
    }
    const override = {
      id: `ovr_${crypto.randomUUID()}`,
      interviewId: interview.id,
      skill: parsed.data.skill,
      previousScore,
      newScore: parsed.data.newScore,
      reason: parsed.data.reason,
      overriddenByUserId: auth.session.userId,
      overriddenByName: auth.session.name,
      createdAt: new Date().toISOString(),
    };
    interview.overrides.unshift(override);
    db.saveInterview(interview);

    db.appendAudit({
      orgId: auth.session.orgId,
      actorId: auth.session.userId,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "score.override",
      resourceType: "interview",
      resourceId: interview.id,
      ipHash: rl.ipHash,
      metadata: {
        skill: parsed.data.skill,
        previousScore,
        newScore: parsed.data.newScore,
        reason: parsed.data.reason,
      },
    });

    publishLiveEvent({
      type: "score_override",
      orgId: interview.orgId,
      interviewId: interview.id,
      payload: { override, overallScore: interview.overallScore },
    });

    return NextResponse.json({ interview, override });
  }

  // Human hiring decision (Shortlist / Reject / Pending)
  const parsed = candidateDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision payload" }, { status: 400 });
  }

  interview.decision = parsed.data.decision;
  interview.decisionByName = auth.session.name;
  interview.decisionNote = parsed.data.note;
  interview.decisionAt = new Date().toISOString();
  db.saveInterview(interview);

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "candidate.decision",
    resourceType: "interview",
    resourceId: interview.id,
    ipHash: rl.ipHash,
    metadata: { decision: parsed.data.decision, humanFinalAuthority: true },
  });

  publishLiveEvent({
    type: "decision",
    orgId: interview.orgId,
    interviewId: interview.id,
    payload: { decision: interview.decision, by: auth.session.name },
  });

  return NextResponse.json({ interview });
}
