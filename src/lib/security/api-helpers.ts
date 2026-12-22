import { NextResponse } from "next/server";
import { getSessionFromRequest, hasRequiredRole, type SessionPayload } from "./auth";
import { verifyRequestCsrf } from "./csrf";
import { hashIdentifier } from "./crypto";
import { checkRateLimit, getClientIp, type RateLimitBucket } from "./rate-limit";
import type { UserRole } from "@/lib/store/types";

export async function guardRateLimit(
  req: Request,
  bucket: RateLimitBucket
): Promise<{ ip: string; ipHash: string; error?: NextResponse }> {
  const ip = getClientIp(req);
  const ipHash = hashIdentifier(ip, "ip-v1");
  const rl = await checkRateLimit(bucket, ipHash);
  if (!rl.allowed) {
    return {
      ip,
      ipHash,
      error: NextResponse.json(
        { error: "Too many requests. Please slow down.", resetAt: rl.resetAt },
        { status: 429, headers: { "Retry-After": "10" } }
      ),
    };
  }
  return { ip, ipHash };
}

export function requireCsrf(req: Request): NextResponse | null {
  if (!verifyRequestCsrf(req)) {
    return NextResponse.json(
      { error: "Invalid or missing CSRF token." },
      { status: 403 }
    );
  }
  return null;
}

export function requireRecruiterRole(
  req: Request,
  minRole: UserRole = "viewer"
): { session: SessionPayload; error?: undefined } | { session?: undefined; error: NextResponse } {
  const session = getSessionFromRequest(req);
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (!hasRequiredRole(session.role, minRole)) {
    return {
      error: NextResponse.json(
        { error: `Insufficient permissions. Requires role: ${minRole}.` },
        { status: 403 }
      ),
    };
  }
  return { session };
}
