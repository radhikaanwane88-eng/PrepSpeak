import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/store/db";
import {
  adjustDifficulty,
  computeStabilityCheck,
  selectNextQuestion,
} from "@/lib/engine";
import { evaluateWithLlmProvider } from "@/lib/providers/llm";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { interviewTurnSchema } from "@/lib/security/validation";
import { publishLiveEvent } from "@/lib/store/events";
import { EVENT_SEVERITY_WEIGHTS } from "@/lib/risk";
import type { InterviewTurn } from "@/lib/store/types";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "llm");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = interviewTurnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid turn payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const interview = db.getInterview(parsed.data.interviewId);
  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }
  const candidate = db.getCandidate(interview.candidateId);
  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  const language = parsed.data.language ?? interview.language;
  interview.language = language;
  const skill = parsed.data.skill ?? candidate.skillsTarget[0] ?? "System Design";
  const questionText =
    parsed.data.questionText ??
    "Walk through your core architecture, scaling bottlenecks, and security trade-offs.";
  const difficulty = (parsed.data.difficulty ?? interview.difficulty) as 1 | 2 | 3 | 4 | 5;

  // Blind rubric evaluation (NEVER receives candidate identity)
  const overrideGeminiApiKey = req.headers.get("x-gemini-api-key") || undefined;
  const { evaluation, provider } = await evaluateWithLlmProvider({
    maskedLabel: candidate.maskedLabel,
    roleTitle: candidate.roleTitle,
    skill,
    difficulty,
    questionText,
    answerText: parsed.data.answerText,
    language,
    fullNameToStrip: candidate.fullName,
    emailToStrip: candidate.email,
    overrideGeminiApiKey,
  });

  const timestampSec = interview.durationSec + 65;
  const turn: InterviewTurn = {
    id: `trn_${crypto.randomUUID()}`,
    interviewId: interview.id,
    index: interview.turns.length,
    timestampSec,
    questionId: `q_${interview.turns.length}`,
    variantSeed: crypto.randomBytes(4).toString("hex"),
    questionType: parsed.data.questionType ?? "core",
    skill,
    difficulty,
    language,
    questionText,
    answerText: parsed.data.answerText,
    responseLatencyMs: parsed.data.responseLatencyMs,
    bargeInCount: parsed.data.bargeInCount,
    evaluation,
    createdAt: new Date().toISOString(),
  };

  interview.turns.push(turn);
  interview.durationSec = timestampSec;
  interview.status = "in_progress";
  interview.liveTranscriptLine = parsed.data.answerText.slice(0, 140);

  // Flag unusual response latency patterns (e.g. suspiciously instant long answer or long stalls)
  const wordCount = parsed.data.answerText.trim().split(/\s+/).length;
  if (
    (wordCount >= 45 && parsed.data.responseLatencyMs < 700) ||
    parsed.data.responseLatencyMs > 30000
  ) {
    const latEv = {
      id: `evt_${crypto.randomUUID()}`,
      orgId: interview.orgId,
      interviewId: interview.id,
      type: "unusual_latency" as const,
      weight: EVENT_SEVERITY_WEIGHTS.unusual_latency,
      confidence: 0.65,
      timestamp: new Date().toISOString(),
      offsetSec: timestampSec,
      details:
        parsed.data.responseLatencyMs < 700
          ? `Rapid ${wordCount}-word response started in ${parsed.data.responseLatencyMs}ms.`
          : `Extended response pause (${Math.round(parsed.data.responseLatencyMs / 1000)}s).`,
    };
    db.addProctoringEvent(latEv);
    publishLiveEvent({
      type: "proctoring_flag",
      orgId: interview.orgId,
      interviewId: interview.id,
      payload: { event: latEv },
    });
  }

  // Recompute skill averages & overall masked score
  const skillBuckets = new Map<string, number[]>();
  for (const t of interview.turns) {
    const list = skillBuckets.get(t.skill) ?? [];
    list.push(t.evaluation.overallScore);
    skillBuckets.set(t.skill, list);
  }
  let total = 0;
  let count = 0;
  for (const [k, vals] of skillBuckets.entries()) {
    const avg = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    interview.skillScores[k] = avg;
    total += avg;
    count += 1;
  }
  interview.overallScore = count ? Number((total / count).toFixed(1)) : 0;
  interview.maskedScore = interview.overallScore;
  interview.unmaskedScore = Number(Math.min(10, interview.overallScore + 0.1).toFixed(1));
  interview.stabilityCheck = computeStabilityCheck(interview.overallScore, `${interview.id}:${interview.turns.length}`);
  interview.difficulty = adjustDifficulty(interview.difficulty, evaluation.overallScore);

  const nextQuestion = selectNextQuestion({
    candidate,
    turns: interview.turns,
    currentDifficulty: interview.difficulty,
    riskLevel: interview.riskLevel,
    extraDrillDownsRemaining: interview.riskLevel === "HIGH" ? 1 : 0,
    language,
    interviewId: interview.id,
  });

  if (nextQuestion.questionType === "high_risk_drill") {
    interview.extraDrillDownsTriggered += 1;
  }

  interview.highlights.push({
    id: `hl_t_${turn.id}`,
    offsetSec: timestampSec,
    label: `${turn.skill} (${turn.evaluation.overallScore}/10)`,
    kind:
      turn.questionType === "resume_probe"
        ? "resume_probe"
        : turn.questionType === "drill_down" || turn.questionType === "high_risk_drill"
          ? "drill_down"
          : "strong_answer",
    score: turn.evaluation.overallScore,
  });

  db.saveInterview(interview);

  publishLiveEvent({
    type: "turn",
    orgId: interview.orgId,
    interviewId: interview.id,
    payload: {
      turn,
      overallScore: interview.overallScore,
      skillScores: interview.skillScores,
      nextQuestion,
    },
  });

  return NextResponse.json({
    turn,
    nextQuestion,
    provider,
    overallScore: interview.overallScore,
    difficulty: interview.difficulty,
    skillScores: interview.skillScores,
    riskLevel: interview.riskLevel,
  });
}
