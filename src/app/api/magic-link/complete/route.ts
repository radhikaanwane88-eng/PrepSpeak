import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit } from "@/lib/security/api-helpers";
import { completeMagicLinkSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;

  const body = await req.json().catch(() => null);
  const parsed = completeMagicLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const invalidatedCount = db.invalidateMagicLinksForInterview(interview.id);
  interview.status = "completed";
  interview.endedAt = new Date().toISOString();
  db.saveInterview(interview);

  db.appendAudit({
    orgId: interview.orgId,
    actorId: interview.candidateId,
    actorEmail: "candidate",
    actorRole: "candidate",
    action: "magic_link.invalidated",
    resourceType: "interview",
    resourceId: interview.id,
    ipHash: rl.ipHash,
    metadata: { invalidatedCount },
  });

  return NextResponse.json({ ok: true, invalidatedCount, status: "completed" });
}
