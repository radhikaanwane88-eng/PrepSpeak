import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { retentionSettingsSchema } from "@/lib/security/validation";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;
  const org = db.getOrg(auth.session.orgId);
  return NextResponse.json({ org });
}

export async function PATCH(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "admin");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = retentionSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings", details: parsed.error.flatten() }, { status: 400 });
  }

  const updated = db.updateOrg(auth.session.orgId, parsed.data);
  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "retention.updated",
    resourceType: "organization",
    resourceId: auth.session.orgId,
    ipHash: rl.ipHash,
    metadata: parsed.data,
  });

  return NextResponse.json({ org: updated });
}
