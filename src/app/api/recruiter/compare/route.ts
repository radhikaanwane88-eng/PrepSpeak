import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { requireRecruiterRole } from "@/lib/security/api-helpers";
import { compareSchema } from "@/lib/security/validation";
import { hashIdentifier } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(req: Request) {
  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const rawIds = (url.searchParams.get("ids") || "").split(",").filter(Boolean);
  const parsed = compareSchema.safeParse({ candidateIds: rawIds });
  const ids = parsed.success
    ? parsed.data.candidateIds
    : db
        .listCandidates(auth.session.orgId)
        .slice(0, 3)
        .map((c) => c.id);

  const items = ids
    .map((id) => {
      const candidate = db.getCandidate(id);
      if (!candidate || candidate.orgId !== auth.session.orgId) return null;
      const interview = db.getInterviewByCandidate(id);
      return {
        candidate,
        interview: interview ?? null,
        flagCount: interview
          ? db.getProctoringEvents(interview.id).filter((e) => !e.nonPenalizing && e.weight > 0).length
          : 0,
      };
    })
    .filter(Boolean);

  db.appendAudit({
    orgId: auth.session.orgId,
    actorId: auth.session.userId,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "candidate.compared",
    resourceType: "comparison",
    resourceId: ids.join(","),
    ipHash: hashIdentifier(getClientIp(req), "ip-v1"),
  });

  return NextResponse.json({ items });
}
