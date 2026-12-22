import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { proctoringExplainSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = proctoringExplainSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide a clear explanation (min 3 chars)." }, { status: 400 });
  }

  const updated = db.updateProctoringEvent(parsed.data.interviewId, parsed.data.eventId, {
    candidateExplanation: parsed.data.explanation,
    explainedAt: new Date().toISOString(),
  });
  if (!updated) {
    return NextResponse.json({ error: "Flag event not found." }, { status: 404 });
  }

  db.appendAudit({
    orgId: updated.orgId,
    actorId: "candidate",
    actorEmail: "candidate",
    actorRole: "candidate",
    action: "proctoring.flag_explained",
    resourceType: "proctoring_event",
    resourceId: updated.id,
    ipHash: rl.ipHash,
    metadata: { interviewId: updated.interviewId },
  });

  return NextResponse.json({ event: updated });
}
