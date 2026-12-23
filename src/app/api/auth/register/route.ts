import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/store/db";
import { buildSessionCookieHeader, signRecruiterSession } from "@/lib/security/auth";
import { hashPassword } from "@/lib/security/crypto";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "recruiter", "viewer"]).default("recruiter"),
});

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide valid name, email, and password (min 8 chars).", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (db.findUserByEmail(parsed.data.email)) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in." },
      { status: 409 }
    );
  }

  const orgId = "org_hiresense_demo";
  const user = db.addUser({
    id: `usr_${crypto.randomUUID().slice(0, 8)}`,
    orgId,
    email: parsed.data.email.toLowerCase(),
    name: parsed.data.name,
    role: parsed.data.role,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: new Date().toISOString(),
  });

  const publicUser = {
    id: user.id,
    orgId: user.orgId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  const token = signRecruiterSession(publicUser);

  db.appendAudit({
    orgId,
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "auth.login",
    resourceType: "account",
    resourceId: user.id,
    ipHash: rl.ipHash,
    metadata: { event: "registered_new_account", role: user.role },
  });

  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";
  const res = NextResponse.json({ user: publicUser }, { status: 201 });
  res.headers.set("Set-Cookie", buildSessionCookieHeader(token, 60 * 60 * 12, isHttps));
  return res;
}
