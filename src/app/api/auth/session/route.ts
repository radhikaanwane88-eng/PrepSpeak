import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/security/auth";
import { db } from "@/lib/store/db";
import { env } from "@/lib/env";

export async function GET(req: Request) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      demoMode: env.isDemoMode,
      demoMagicToken: env.isDemoMode ? db.getDemoMagicToken() : undefined,
    });
  }
  const org = db.getOrg(session.orgId);
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      orgId: session.orgId,
      email: session.email,
      name: session.name,
      role: session.role,
    },
    org,
    demoMode: env.isDemoMode,
  });
}
