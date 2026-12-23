import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { customQuestionSchema } from "@/lib/security/validation";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const round = url.searchParams.get("round");
  const activeOnly = url.searchParams.get("activeOnly") === "true";
  const orgId = "org_hiresense_demo";

  let list = db.listQuestions(orgId);
  if (round) list = list.filter((q) => q.round === round);
  if (activeOnly) list = list.filter((q) => q.active);

  return NextResponse.json({ questions: list });
}

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = customQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid question payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const q = db.addQuestion({
    id: `cq_${crypto.randomUUID().slice(0, 8)}`,
    orgId: auth.session.orgId,
    round: parsed.data.round,
    skill: parsed.data.skill,
    difficulty: parsed.data.difficulty as 1 | 2 | 3 | 4 | 5,
    language: parsed.data.language,
    prompt: parsed.data.prompt,
    expectedKeywords: parsed.data.expectedKeywords,
    active: parsed.data.active,
    updatedBy: auth.session.name,
    updatedAt: new Date().toISOString(),
  });

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "question.created",
    resourceType: "question",
    resourceId: q.id,
    ipHash: rl.ipHash,
    metadata: { round: q.round, skill: q.skill, difficulty: q.difficulty },
  });

  return NextResponse.json({ question: q }, { status: 201 });
}
