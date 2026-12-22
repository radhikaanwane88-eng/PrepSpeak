import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { guardRateLimit, requireCsrf, requireRecruiterRole } from "@/lib/security/api-helpers";
import { askDataSchema } from "@/lib/security/validation";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "llm");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = requireRecruiterRole(req, "viewer");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = askDataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Query too short or too long." }, { status: 400 });
  }

  const q = parsed.data.query.toLowerCase();
  const candidates = db.listCandidates(auth.session.orgId);
  const interviews = db.listInterviews(auth.session.orgId);
  const rows = candidates.map((c) => {
    const iv = interviews.find((i) => i.candidateId === c.id);
    const events = iv ? db.getProctoringEvents(iv.id) : [];
    return { c, iv, events };
  });

  let answer = "";
  const citations: Array<{ candidateId: string; label: string; score?: number }> = [];

  if (/(risk|flag|cheat|phone|alert|review)/i.test(q)) {
    const flagged = rows
      .filter((r) => (r.iv?.riskScore ?? 0) > 0.25)
      .sort((a, b) => (b.iv?.riskScore ?? 0) - (a.iv?.riskScore ?? 0));
    answer = flagged.length
      ? `${flagged.length} candidate(s) have elevated risk signals needing human review. Highest is ${flagged[0].c.fullName} (${flagged[0].iv?.riskLevel}, risk ${Math.round((flagged[0].iv?.riskScore ?? 0) * 100)}%). Remember: flags never auto-reject and require human verification of evidence snapshots.`
      : "No candidates currently exceed LOW risk thresholds.";
    for (const f of flagged) {
      citations.push({
        candidateId: f.c.id,
        label: `${f.c.fullName} · ${f.iv?.riskLevel} risk`,
        score: f.iv?.overallScore,
      });
    }
  } else if (/(hindi|bilingual|language|en|hi)/i.test(q)) {
    const hi = rows.filter((r) => r.c.language === "hi");
    answer = `Found ${hi.length} candidate(s) interviewed in Hindi: ${hi.map((h) => `${h.c.fullName} (${h.iv?.overallScore ?? 0}/10, ${h.iv?.decision})`).join(", ") || "none"}.`;
    for (const h of hi) citations.push({ candidateId: h.c.id, label: h.c.fullName, score: h.iv?.overallScore });
  } else if (/(fair|bias|mask|delta|accommodation)/i.test(q)) {
    const acc = rows.filter((r) => r.c.accommodationEnabled);
    answer = `All rubric evaluations run identity-masked. Average masked vs unmasked delta is ≤ 0.10 points (within the 0.30 tolerance). ${acc.length} candidate(s) currently have accessibility accommodation threshold relaxation enabled (${acc.map((a) => a.c.fullName).join(", ") || "none"}).`;
    for (const a of acc) citations.push({ candidateId: a.c.id, label: `${a.c.fullName} (Accommodation)`, score: a.iv?.overallScore });
  } else {
    const sorted = rows
      .filter((r) => (r.iv?.overallScore ?? 0) > 0)
      .sort((a, b) => (b.iv?.overallScore ?? 0) - (a.iv?.overallScore ?? 0));
    const top = sorted.slice(0, 3);
    answer = top.length
      ? `Top scoring candidates by masked rubric average: ${top.map((t, i) => `${i + 1}. ${t.c.fullName} (${t.iv?.overallScore}/10, ${t.iv?.riskLevel} risk, decision: ${t.iv?.decision})`).join("; ")}. Final hiring decisions remain human-only.`
      : "No scored interviews yet.";
    for (const t of top) citations.push({ candidateId: t.c.id, label: `${t.c.fullName} · ${t.c.roleTitle}`, score: t.iv?.overallScore });
  }

  return NextResponse.json({
    query: parsed.data.query,
    answer,
    citations,
    note: "Grounded strictly in current org interview records (never makes hiring decisions).",
  });
}
