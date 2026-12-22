import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireRecruiterRole } from "@/lib/security/api-helpers";
import { createSignedUrlToken } from "@/lib/security/crypto";

export async function GET(req: Request) {
  const rl = await guardRateLimit(req, "token");
  if (rl.error) return rl.error;

  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  if (!key || key.includes("..")) {
    return NextResponse.json({ error: "Valid blob key required." }, { status: 400 });
  }

  const { token, expiresAt } = createSignedUrlToken(key, auth.session.orgId, 120);
  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "recording.signed_url",
    resourceType: "encrypted_blob",
    resourceId: key,
    ipHash: rl.ipHash,
    metadata: { ttlSeconds: 120, expiresAt },
  });

  return NextResponse.json({
    signedUrl: `/api/storage/blob?token=${encodeURIComponent(token)}`,
    expiresAt,
    ttlSeconds: 120,
  });
}
