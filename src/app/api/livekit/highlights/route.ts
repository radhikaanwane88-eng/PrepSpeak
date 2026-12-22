import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import type { HighlightTimestamp } from "@/lib/store/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const interviewId = url.searchParams.get("interviewId");
  if (!interviewId) {
    return NextResponse.json({ error: "interviewId required" }, { status: 400 });
  }
  const interview = db.getInterview(interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }
  const events = db.getProctoringEvents(interviewId);
  const highlights: HighlightTimestamp[] = [
    ...interview.turns.map((t) => ({
      id: `hl_t_${t.id}`,
      offsetSec: t.timestampSec,
      label:
        t.questionType === "resume_probe"
          ? `Resume probe (${t.evaluation.overallScore}/10)`
          : t.questionType === "drill_down" || t.questionType === "high_risk_drill"
            ? `Drill-down: ${t.skill} (${t.evaluation.overallScore}/10)`
            : `${t.skill} (${t.evaluation.overallScore}/10)`,
      kind: (t.questionType === "resume_probe"
        ? "resume_probe"
        : t.questionType === "drill_down" || t.questionType === "high_risk_drill"
          ? "drill_down"
          : "strong_answer") as HighlightTimestamp["kind"],
      score: t.evaluation.overallScore,
    })),
    ...events
      .filter((e) => !e.nonPenalizing && e.weight > 0)
      .map((e) => ({
        id: `hl_e_${e.id}`,
        offsetSec: e.offsetSec,
        label: `Flag: ${e.type.replaceAll("_", " ")}`,
        kind: "flag" as const,
      })),
  ].sort((a, b) => a.offsetSec - b.offsetSec);

  interview.highlights = highlights;
  db.saveInterview(interview);

  return NextResponse.json({ highlights });
}
