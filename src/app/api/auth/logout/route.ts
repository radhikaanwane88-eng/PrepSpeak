import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { clearSessionCookieHeader, getSessionFromRequest } from "@/lib/security/auth";
import { hashIdentifier } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  const session = getSessionFromRequest(req);
  if (session) {
    db.appendAudit({
      orgId: session.orgId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "auth.logout",
      resourceType: "session",
      resourceId: session.userId,
      ipHash: hashIdentifier(getClientIp(req), "ip-v1"),
    });
  }
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearSessionCookieHeader());
  return res;
}
