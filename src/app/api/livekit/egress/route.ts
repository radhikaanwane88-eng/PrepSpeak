import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { startRoomEgress, stopRoomEgress } from "@/lib/livekit/server";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { livekitEgressSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "token");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = livekitEgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  if (parsed.data.action === "start") {
    const res = await startRoomEgress(interview.roomName);
    interview.egressId = res.egressId;
    interview.recordingRef = res.storageKey;
    db.saveInterview(interview);

    db.appendAudit({
      orgId: interview.orgId,
      actorId: "system",
      actorEmail: "system@hiresense.ai",
      actorRole: "system",
      action: "livekit.egress_started",
      resourceType: "recording",
      resourceId: res.storageKey,
      ipHash: rl.ipHash,
      metadata: { egressId: res.egressId, mode: res.mode },
    });

    return NextResponse.json({ status: "recording", ...res });
  }

  if (interview.egressId) {
    const res = await stopRoomEgress(interview.egressId);
    db.appendAudit({
      orgId: interview.orgId,
      actorId: "system",
      actorEmail: "system@hiresense.ai",
      actorRole: "system",
      action: "livekit.egress_stopped",
      resourceType: "recording",
      resourceId: interview.recordingRef ?? interview.roomName,
      ipHash: rl.ipHash,
      metadata: { egressId: interview.egressId, mode: res.mode },
    });
    return NextResponse.json({ status: "stopped", ...res });
  }

  return NextResponse.json({ status: "idle" });
}
