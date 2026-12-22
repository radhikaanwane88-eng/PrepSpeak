import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { issueLiveKitToken } from "@/lib/livekit/server";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { getSessionFromRequest } from "@/lib/security/auth";
import { livekitTokenSchema } from "@/lib/security/validation";
import { publishLiveEvent } from "@/lib/store/events";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "token");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = livekitTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const session = getSessionFromRequest(req);
  if (parsed.data.role !== "candidate" && !session) {
    return NextResponse.json({ error: "Recruiter auth required to observe or join." }, { status: 401 });
  }

  const identity =
    parsed.data.role === "candidate"
      ? interview.candidateId
      : session?.userId ?? `rec_${Date.now()}`;

  const issued = await issueLiveKitToken({
    roomName: interview.roomName,
    identity,
    participantName: parsed.data.participantName,
    role: parsed.data.role,
  });

  // Track live participant presence & optional audio-only fallback
  const existingIdx = interview.activeParticipants.findIndex((p) => p.identity === identity);
  const entry = {
    identity,
    role: parsed.data.role,
    name:
      parsed.data.role === "recruiter_observer"
        ? `${parsed.data.participantName} (Silent)`
        : parsed.data.participantName,
    quality: (parsed.data.bandwidthMode === "audio_only" ? "poor" : "excellent") as
      | "excellent"
      | "good"
      | "poor",
    joinedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) interview.activeParticipants[existingIdx] = entry;
  else interview.activeParticipants.push(entry);
  if (parsed.data.bandwidthMode) {
    interview.bandwidthMode = parsed.data.bandwidthMode;
  }
  db.saveInterview(interview);

  publishLiveEvent({
    type: "participant_update",
    orgId: interview.orgId,
    interviewId: interview.id,
    payload: { participants: interview.activeParticipants },
  });

  db.appendAudit({
    orgId: interview.orgId,
    actorId: identity,
    actorEmail: session?.email ?? "candidate",
    actorRole: session?.role ?? "candidate",
    action: "livekit.token_issued",
    resourceType: "livekit_room",
    resourceId: interview.roomName,
    ipHash: rl.ipHash,
    metadata: { role: parsed.data.role, mode: issued.mode, hidden: issued.permissions.hidden },
  });

  return NextResponse.json(issued);
}
