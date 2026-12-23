import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { customQuestionSchema } from "@/lib/security/validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = customQuestionSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const patch: Partial<import("@/lib/store/types").CustomQuestion> = {
    ...parsed.data,
    difficulty:
      parsed.data.difficulty !== undefined
        ? (parsed.data.difficulty as 1 | 2 | 3 | 4 | 5)
        : undefined,
    updatedBy: auth.session.name,
    updatedAt: new Date().toISOString(),
  };
  if (patch.difficulty === undefined) delete patch.difficulty;

  const updated = db.updateQuestion(id, auth.session.orgId, patch);
  if (!updated) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "question.updated",
    resourceType: "question",
    resourceId: id,
    ipHash: rl.ipHash,
    metadata: { round: updated.round, active: updated.active },
  });

  return NextResponse.json({ question: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "recruiter");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ok = db.deleteQuestion(id, auth.session.orgId);
  if (!ok) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "question.deleted",
    resourceType: "question",
    resourceId: id,
    ipHash: rl.ipHash,
  });

  return NextResponse.json({ ok: true });
}
