import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { deletionRequestSchema } from "@/lib/security/validation";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;
  return NextResponse.json({
    requests: db.listDeletionRequests(auth.session.orgId),
  });
}

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = deletionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid deletion request", details: parsed.error.flatten() }, { status: 400 });
  }

  const orgId = "org_hiresense_demo";
  const record = db.addDeletionRequest({
    id: `del_${crypto.randomUUID()}`,
    orgId,
    candidateId: parsed.data.candidateId,
    email: parsed.data.email,
    reason: parsed.data.reason,
    status: "received",
    requestedAt: new Date().toISOString(),
  });

  db.appendAudit({
    orgId,
    actorId: parsed.data.candidateId ?? parsed.data.email,
    actorEmail: parsed.data.email,
    actorRole: "candidate",
    action: "privacy.deletion_requested",
    resourceType: "deletion_request",
    resourceId: record.id,
    ipHash: rl.ipHash,
    metadata: { status: record.status },
  });

  return NextResponse.json({ request: record }, { status: 201 });
}
