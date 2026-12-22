import crypto from "node:crypto";
import { env } from "@/lib/env";
import { timingSafeEqualStr } from "./crypto";

export const CSRF_COOKIE_NAME = "hs_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

export function generateCsrfToken(): string {
  const nonce = crypto.randomBytes(24).toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.secrets.csrf)
    .update(nonce)
    .digest("base64url");
  return `${nonce}.${sig}`;
}

export function verifyCsrfTokenFormat(token: string | null | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;
  const expected = crypto
    .createHmac("sha256", env.secrets.csrf)
    .update(nonce)
    .digest("base64url");
  return timingSafeEqualStr(sig, expected);
}

export function validateCsrfPair(
  cookieToken: string | null | undefined,
  headerToken: string | null | undefined
): boolean {
  if (!verifyCsrfTokenFormat(cookieToken)) return false;
  if (!headerToken) return false;
  return timingSafeEqualStr(cookieToken!, headerToken);
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return null;
}

export function verifyRequestCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const cookieToken = extractCookieValue(req.headers.get("cookie"), CSRF_COOKIE_NAME);
  const headerToken = req.headers.get(CSRF_HEADER_NAME);
  // Same-origin fallback check for automated API health/tests when explicitly using same-origin Origin header
  if (validateCsrfPair(cookieToken, headerToken)) return true;
  return false;
}
