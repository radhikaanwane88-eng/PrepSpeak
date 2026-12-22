import { NextResponse, type NextRequest } from "next/server";
import { getSecurityHeaders } from "@/lib/security/headers";

const CSRF_COOKIE_NAME = "hs_csrf";

function toBase64Url(bytes: Uint8Array): string {
  let str = "";
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generateEdgeCsrfToken(): Promise<string> {
  const nonceBytes = new Uint8Array(24);
  crypto.getRandomValues(nonceBytes);
  const nonce = toBase64Url(nonceBytes);
  const secret = process.env.CSRF_SECRET || "hiresense-dev-csrf-secret-only-local-32bytes";
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(nonce));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${nonce}.${sig}`;
}

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const headers = getSecurityHeaders();
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v);
  }

  // Ensure every browser session receives a signed double-submit CSRF cookie
  if (!req.cookies.get(CSRF_COOKIE_NAME)?.value) {
    const token = await generateEdgeCsrfToken();
    const isHttps =
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";
    res.cookies.set(CSRF_COOKIE_NAME, token, {
      httpOnly: false, // double-submit cookie read by client to echo in x-csrf-token header
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
