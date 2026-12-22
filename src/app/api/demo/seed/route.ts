import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  if (!env.isDemoMode) {
    return NextResponse.json({ error: "Demo seed disabled in production." }, { status: 403 });
  }
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const res = db.resetDemoState();
  db.appendAudit({
    orgId: "org_hiresense_demo",
    actorId: "system",
    actorEmail: "system@hiresense.ai",
    actorRole: "system",
    action: "demo.reset",
    resourceType: "demo",
    resourceId: "org_hiresense_demo",
    ipHash: rl.ipHash,
  });

  return NextResponse.json({ ok: true, ...res });
}
