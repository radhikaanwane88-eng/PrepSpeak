import { describe, expect, it } from "vitest";
import {
  adjustDifficulty,
  buildMaskedEvaluatorPayload,
  computeStabilityCheck,
  evaluateAnswerBlind,
  generateParametrizedVariant,
  isVagueAnswer,
  QUESTION_BANK,
  selectNextQuestion,
} from "@/lib/engine";
import type { CandidateProfile, InterviewTurn } from "@/lib/store/types";

const mockCandidate: CandidateProfile = {
  id: "cand_test",
  orgId: "org_1",
  fullName: "Aarav Sharma",
  email: "aarav.sharma@example.com",
  roleTitle: "Senior Backend Engineer",
  maskedLabel: "Candidate #999",
  resumeClaims: ["Scaled Kafka pipeline to 200k events/sec"],
  skillsTarget: ["System Design", "Security & Privacy", "Backend & APIs"],
  language: "en",
  accommodationEnabled: false,
  createdAt: new Date().toISOString(),
};

describe("Adaptive Interview Engine (/lib/engine.ts)", () => {
  it("strips candidate identity info before evaluation (blind evaluator)", () => {
    const masked = buildMaskedEvaluatorPayload({
      maskedLabel: mockCandidate.maskedLabel,
      roleTitle: mockCandidate.roleTitle,
      skill: "System Design",
      difficulty: 3,
      questionText: "Design a queue.",
      answerText:
        "Hi I am Aarav Sharma, reach me at aarav.sharma@example.com or +91 9876543210. I use Redis and Kafka.",
      language: "en",
      fullNameToStrip: mockCandidate.fullName,
      emailToStrip: mockCandidate.email,
    });
    expect(masked.sanitizedAnswer).not.toContain("Aarav Sharma");
    expect(masked.sanitizedAnswer).not.toContain("aarav.sharma@example.com");
    expect(masked.sanitizedAnswer).not.toContain("9876543210");
    expect(masked.sanitizedAnswer).toContain("[REDACTED_NAME]");
    expect(masked.sanitizedAnswer).toContain("[REDACTED_EMAIL]");
  });

  it("scores rubric 0-10 with verbatim evidence quote and confidence", () => {
    const answer =
      "First I partition ingestion by tenant using Kafka queues and idempotent keys so retries never duplicate writes. Because we need p99 under 120ms, I cache hot metadata in Redis and enforce Postgres RLS for strict tenant isolation.";
    const evalRes = evaluateAnswerBlind({
      maskedLabel: mockCandidate.maskedLabel,
      roleTitle: mockCandidate.roleTitle,
      skill: "System Design",
      difficulty: 3,
      questionText: "Design a multi-tenant ingestion pipeline.",
      answerText: answer,
      language: "en",
      fullNameToStrip: mockCandidate.fullName,
      emailToStrip: mockCandidate.email,
    });
    expect(evalRes.overallScore).toBeGreaterThanOrEqual(6);
    expect(evalRes.overallScore).toBeLessThanOrEqual(10);
    expect(evalRes.confidence).toBeGreaterThan(0.5);
    expect(evalRes.confidence).toBeLessThanOrEqual(1);
    expect(evalRes.maskedEvaluatorUsed).toBe(true);
    expect(evalRes.evidenceQuote.length).toBeGreaterThan(15);
    expect(answer).toContain(evalRes.evidenceQuote.slice(0, 20));
  });

  it("detects vague answers and asks strictly ONE targeted follow-up", () => {
    expect(isVagueAnswer("It depends, we just use cloud scaling.")).toBe(true);
    const vagueTurn: InterviewTurn = {
      id: "t1",
      interviewId: "int_1",
      index: 0,
      timestampSec: 30,
      questionId: "q1",
      variantSeed: "abc",
      questionType: "core",
      skill: "System Design",
      difficulty: 3,
      language: "en",
      questionText: "How do you scale?",
      answerText: "It depends, we just use normal scaling.",
      responseLatencyMs: 2000,
      bargeInCount: 0,
      evaluation: evaluateAnswerBlind({
        maskedLabel: mockCandidate.maskedLabel,
        roleTitle: mockCandidate.roleTitle,
        skill: "System Design",
        difficulty: 3,
        questionText: "How do you scale?",
        answerText: "It depends, we just use normal scaling.",
        language: "en",
      }),
      createdAt: new Date().toISOString(),
    };

    const next = selectNextQuestion({
      candidate: mockCandidate,
      turns: [vagueTurn],
      currentDifficulty: 3,
      riskLevel: "LOW",
      extraDrillDownsRemaining: 0,
      language: "en",
      interviewId: "int_1",
    });
    expect(next.questionType).toBe("followup");

    // Never stack a second follow-up immediately after a follow-up
    const secondFollowupCheck = selectNextQuestion({
      candidate: mockCandidate,
      turns: [{ ...vagueTurn, index: 1, questionType: "followup" }],
      currentDifficulty: 3,
      riskLevel: "LOW",
      extraDrillDownsRemaining: 0,
      language: "en",
      interviewId: "int_1",
    });
    expect(secondFollowupCheck.questionType).not.toBe("followup");
  });

  it("triggers extra drill-down on HIGH risk anchored to previous answer", () => {
    const turn: InterviewTurn = {
      id: "t2",
      interviewId: "int_2",
      index: 0,
      timestampSec: 40,
      questionId: "q2",
      variantSeed: "def",
      questionType: "core",
      skill: "Backend & APIs",
      difficulty: 3,
      language: "en",
      questionText: "Rate limiting?",
      answerText: "We put Redis sliding window counters with retry backoff and circuit breakers to handle spikes.",
      responseLatencyMs: 1200,
      bargeInCount: 0,
      evaluation: evaluateAnswerBlind({
        maskedLabel: mockCandidate.maskedLabel,
        roleTitle: mockCandidate.roleTitle,
        skill: "Backend & APIs",
        difficulty: 3,
        questionText: "Rate limiting?",
        answerText: "We put Redis sliding window counters with retry backoff and circuit breakers to handle spikes.",
        language: "en",
      }),
      createdAt: new Date().toISOString(),
    };

    const next = selectNextQuestion({
      candidate: mockCandidate,
      turns: [turn],
      currentDifficulty: 3,
      riskLevel: "HIGH",
      extraDrillDownsRemaining: 1,
      language: "en",
      interviewId: "int_2",
    });
    expect(next.questionType).toBe("high_risk_drill");
    expect(next.questionText.toLowerCase()).toContain("redis");
  });

  it("generates distinct parametrized variants per candidate and supports Hindi", () => {
    const tpl = QUESTION_BANK[0];
    const v1 = generateParametrizedVariant(tpl, "candidate_alpha_seed", "en");
    const v2 = generateParametrizedVariant(tpl, "candidate_beta_seed", "en");
    const vHi = generateParametrizedVariant(tpl, "candidate_alpha_seed", "hi");
    expect(v1.variantSeed).not.toBe(v2.variantSeed);
    expect(vHi.questionText).toMatch(/[\u0900-\u097F]/); // Devanagari script check
  });

  it("adjusts difficulty adaptively and checks score stability", () => {
    expect(adjustDifficulty(3, 8.8)).toBe(4);
    expect(adjustDifficulty(3, 3.2)).toBe(2);
    expect(adjustDifficulty(5, 9.5)).toBe(5);
    expect(adjustDifficulty(1, 2.0)).toBe(1);

    const stability = computeStabilityCheck(7.8, "int_101");
    expect(stability.runs).toHaveLength(3);
    expect(stability.variance).toBeLessThan(0.15);
    expect(stability.stable).toBe(true);
  });
});
