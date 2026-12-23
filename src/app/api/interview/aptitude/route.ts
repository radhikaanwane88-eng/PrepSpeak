import { z } from "zod";
import { NextResponse } from "next/server";
import { gradeAptitudeAnswers, getPublicAptitudeSet } from "@/lib/aptitude";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { db } from "@/lib/store/db";

const gradeSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
  candidateEmail: z.string().email().optional(),
  timeTakenSec: z.number().int().min(0).max(3600).optional(),
});

export async function GET() {
  return NextResponse.json({
    questions: getPublicAptitudeSet(6),
    timeLimitSec: 300,
    totalCount: 6,
  });
}

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "default");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid aptitude answers payload." }, { status: 400 });
  }

  const result = gradeAptitudeAnswers(parsed.data.answers);

  db.appendAudit({
    orgId: "org_hiresense_demo",
    actorId: parsed.data.candidateEmail || "candidate",
    actorEmail: parsed.data.candidateEmail || "candidate",
    actorRole: "candidate",
    action: "candidate.viewed",
    resourceType: "aptitude_round",
    resourceId: `apt_${Date.now()}`,
    ipHash: rl.ipHash,
    metadata: {
      correct: result.correct,
      total: result.total,
      scoreOutOf10: result.scoreOutOf10,
      timeTakenSec: parsed.data.timeTakenSec ?? 0,
    },
  });

  return NextResponse.json({ result });
}
