import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { buildSessionCookieHeader, signRecruiterSession } from "@/lib/security/auth";
import { verifyPassword } from "@/lib/security/crypto";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { loginSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;

  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const user = db.findUserByEmail(parsed.data.email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    db.appendAudit({
      orgId: "org_hiresense_demo",
      actorId: "anonymous",
      actorEmail: parsed.data.email,
      actorRole: "system",
      action: "auth.login_failed",
      resourceType: "session",
      resourceId: parsed.data.email,
      ipHash: rl.ipHash,
      metadata: { reason: "invalid_credentials" },
    });
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const publicUser = {
    id: user.id,
    orgId: user.orgId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  const token = signRecruiterSession(publicUser);

  db.appendAudit({
    orgId: user.orgId,
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "auth.login",
    resourceType: "session",
    resourceId: user.id,
    ipHash: rl.ipHash,
    metadata: { role: user.role },
  });

  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";
  const res = NextResponse.json({ user: publicUser });
  res.headers.set("Set-Cookie", buildSessionCookieHeader(token, 60 * 60 * 12, isHttps));
  return res;
}
