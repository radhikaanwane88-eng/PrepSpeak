import { describe, expect, it } from "vitest";
import { analyzeResumeAndJd } from "@/lib/resume";
import { reviewCodeStatic } from "@/lib/code-review";
import { evaluateAnswerBlind } from "@/lib/engine";
import { getPublicAptitudeSet, gradeAptitudeAnswers } from "@/lib/aptitude";

describe("Banner Features (Resume/JD, Code Review, 7-Criteria Rubric)", () => {
  it("scans resume, matches JD skills, identifies gaps, and generates personalized questions", () => {
    const res = analyzeResumeAndJd(
      "Built a React, Next.js and Node.js app with Redis. Reduced API latency by 62% for 50k users.",
      "Seeking React, Next.js, Node.js, Redis, Python, and FastAPI engineer.",
      "en"
    );
    expect(res.matchedSkills).toContain("React");
    expect(res.matchedSkills).toContain("Redis");
    expect(res.missingSkills).toContain("Python");
    expect(res.missingSkills).toContain("FastAPI");
    expect(res.matchPercent).toBeGreaterThan(50);
    expect(res.matchPercent).toBeLessThan(100);
    expect(res.personalizedQuestions.length).toBeGreaterThanOrEqual(2);
  });

  it("reviews code for complexity, edge cases, and security warnings", () => {
    const good = reviewCodeStatic(
      "function twoSum(nums, target) {\n  if (!nums.length) return [];\n  const map = new Map();\n  // lookup complement\n  return [0, 1];\n}",
      "javascript"
    );
    expect(good.score).toBeGreaterThanOrEqual(7.5);
    expect(good.timeComplexity).toBe("O(n)");

    const bad = reviewCodeStatic(
      "for (let i=0;i<n;i++) { for (let j=0;j<n;j++) { eval(x); } }",
      "javascript"
    );
    expect(bad.timeComplexity).toBe("O(n²)");
    expect(bad.score).toBeLessThan(good.score);
  });

  it("computes all 7 evaluation criteria from the banner rubric", () => {
    const ev = evaluateAnswerBlind({
      maskedLabel: "Candidate #201",
      roleTitle: "Full-Stack Engineer",
      skill: "System Design",
      difficulty: 3,
      questionText: "Design a scalable API.",
      answerText:
        "First I use Redis caching and Kafka queues because we need p99 latency under 100ms, with idempotent retries and Postgres RLS isolation.",
      language: "en",
    });
    expect(ev.rubricBreakdown.technicalDepth).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.communication).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.clarity).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.confidenceDelivery).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.relevance).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.problemSolving).toBeGreaterThan(0);
    expect(ev.rubricBreakdown.resumeKnowledge).toBeGreaterThan(0);
  });

  it("serves aptitude questions without leaking answers and grades accurately", () => {
    const publicSet = getPublicAptitudeSet(6);
    expect(publicSet).toHaveLength(6);
    expect((publicSet[0] as Record<string, unknown>).correctIndex).toBeUndefined();

    const graded = gradeAptitudeAnswers({ apt_1: 1, apt_2: 2, apt_3: 0 });
    expect(graded.total).toBe(3);
    expect(graded.correct).toBe(2);
    expect(graded.scoreOutOf10).toBeCloseTo(6.7, 1);
  });
});
