import crypto from "node:crypto";
import { env } from "@/lib/env";
import type { PublicRecruiterUser, UserRole } from "@/lib/store/types";
import { extractCookieValue } from "./csrf";
import { timingSafeEqualStr } from "./crypto";

export const SESSION_COOKIE_NAME = "hs_session";

const ROLE_WEIGHT: Record<UserRole, number> = {
  viewer: 1,
  recruiter: 2,
  admin: 3,
};

export interface SessionPayload {
  userId: string;
  orgId: string;
  email: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export function signRecruiterSession(
  user: PublicRecruiterUser,
  ttlSeconds = 60 * 60 * 12
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: user.id,
    orgId: user.orgId,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.secrets.session)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyRecruiterSessionToken(
  token: string | null | undefined
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", env.secrets.session)
    .update(encoded)
    .digest("base64url");
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.orgId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const cookieToken = extractCookieValue(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  if (cookieToken) {
    const session = verifyRecruiterSessionToken(cookieToken);
    if (session) return session;
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return verifyRecruiterSessionToken(authHeader.slice(7).trim());
  }
  return null;
}

export function hasRequiredRole(actual: UserRole, required: UserRole): boolean {
  return ROLE_WEIGHT[actual] >= ROLE_WEIGHT[required];
}

export function buildSessionCookieHeader(
  token: string,
  maxAgeSec = 60 * 60 * 12,
  isHttps = false
): string {
  const secure = isHttps || (env.nodeEnv === "production" && !env.isDemoMode) ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
