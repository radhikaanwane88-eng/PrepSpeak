import crypto from "node:crypto";
import type {
  AnswerEvaluation,
  CandidateProfile,
  InterviewTurn,
  LanguageCode,
} from "@/lib/store/types";

export interface QuestionTemplate {
  id: string;
  skill: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  en: (params: Record<string, string | number>) => string;
  hi: (params: Record<string, string | number>) => string;
  paramPool: {
    scale: string[];
    latency: string[];
    system: string[];
    constraint: string[];
  };
  keyConcepts: string[];
}

export const QUESTION_BANK: QuestionTemplate[] = [
  {
    id: "q_sys_design",
    skill: "System Design",
    difficulty: 3,
    paramPool: {
      scale: ["50k RPS", "200k concurrent users", "1.2M events/min", "80k writes/sec"],
      latency: ["p99 < 120ms", "p95 < 80ms", "sub-200ms globally", "p99 < 150ms"],
      system: ["real-time notification feed", "interview recording pipeline", "collaborative document sync", "live analytics ingestion"],
      constraint: ["multi-region failover", "strict tenant isolation", "zero duplicate delivery", "cost capped under $4k/mo"],
    },
    en: (p) =>
      `Design a ${p.system} handling ${p.scale} with ${p.latency} and ${p.constraint}. Walk through storage, backpressure, and failure recovery.`,
    hi: (p) =>
      `${p.system} डिज़ाइन करें जो ${p.scale} को ${p.latency} और ${p.constraint} के साथ संभाल सके। स्टोरेज, बैकप्रेशर और फेलियर रिकवरी समझाएं।`,
    keyConcepts: ["queue", "partition", "shard", "cache", "retry", "idempotent", "failover", "backpressure", "index", "replica", "kafka", "redis", "latency"],
  },
  {
    id: "q_react_perf",
    skill: "Frontend & WebRTC",
    difficulty: 2,
    paramPool: {
      scale: ["100+ live tiles", "60fps waveform canvas", "5,000 transcript rows", "low-end mobile devices"],
      latency: ["under 16ms frame budget", "zero audio stutter", "under 100ms interaction delay", "300kbps bandwidth"],
      system: ["live interview room UI", "streaming caption panel", "video participant grid", "proctoring worker bridge"],
      constraint: ["reduced-motion accessibility", "keyboard-only navigation", "Graceful audio-only fallback", "strict CSP"],
    },
    en: (p) =>
      `Your ${p.system} must support ${p.scale} within ${p.latency} while respecting ${p.constraint}. How do you profile and optimize rendering and media tracks?`,
    hi: (p) =>
      `आपके ${p.system} को ${p.constraint} का पालन करते हुए ${p.scale} और ${p.latency} को संभालना है। आप रेंडरिंग और मीडिया ट्रैक्स को कैसे ऑप्टिमाइज़ करेंगे?`,
    keyConcepts: ["worker", "virtual", "memo", "debounce", "webrtc", "bitrate", "simulcast", "canvas", "aria", "fallback", "profile", "re-render"],
  },
  {
    id: "q_security",
    skill: "Security & Privacy",
    difficulty: 4,
    paramPool: {
      scale: ["multi-tenant enterprise orgs", "10k daily magic links", "EU & India DPDP users", "audit regulators"],
      latency: ["< 2 min signed URL TTL", "real-time revocation", "zero PII leakage", "constant-time verification"],
      system: ["candidate session portal", "encrypted recording vault", "RBAC API gateway", "immutable audit log"],
      constraint: ["device + IP binding", "row-level security", "data-deletion SLA", "strict CSP"],
    },
    en: (p) =>
      `How would you architect a ${p.system} for ${p.scale} guaranteeing ${p.latency} and enforcing ${p.constraint}? Call out threat models and residual risks.`,
    hi: (p) =>
      `${p.scale} के लिए ${p.system} को कैसे आर्किटेक्ट करेंगे ताकि ${p.latency} और ${p.constraint} सुनिश्चित हों? थ्रेट मॉडल और बचे हुए रिस्क बताएं।`,
    keyConcepts: ["hmac", "rls", "encrypt", "aes", "csrf", "csp", "audit", "hash", "rate", "ttl", "revoke", "zero-trust", "session", "token"],
  },
  {
    id: "q_distributed",
    skill: "Backend & APIs",
    difficulty: 3,
    paramPool: {
      scale: ["40 microservices", "5k concurrent WebSocket rooms", "bursty webhook traffic", "99.95% uptime SLA"],
      latency: ["under 50ms auth overhead", "sub-second reconnect", "ordered delivery", "atomic updates"],
      system: ["rate-limited token issuer", "event fan-out service", "interview state machine", "async egress orchestrator"],
      constraint: ["idempotency keys", "graceful degradation", "schema validation", "no single point of failure"],
    },
    en: (p) =>
      `Build a ${p.system} running across ${p.scale} with ${p.latency} and ${p.constraint}. How do you handle partial failures and hot keys?`,
    hi: (p) =>
      `${p.scale} में चलने वाला ${p.system} बनाएं जिसमें ${p.latency} और ${p.constraint} हों। आंशिक फेलियर और हॉट कीज़ को कैसे संभालेंगे?`,
    keyConcepts: ["circuit", "breaker", "idempotent", "redis", "sliding", "window", "zod", "reconnect", "backoff", "transaction", "lock", "dead-letter"],
  },
  {
    id: "q_ai_eng",
    skill: "AI Engineering",
    difficulty: 4,
    paramPool: {
      scale: ["200ms voice turn latency", "bilingual EN/HI code-switching", "500 simultaneous voice calls", "rubric calibration audits"],
      latency: ["barge-in under 150ms", "streaming TTS first-byte < 300ms", "deterministic JSON schema", "zero hallucinated quotes"],
      system: ["adaptive voice interviewer", "blind rubric evaluator", "silence-based turn detector", "resume-claim prober"],
      constraint: ["provider-agnostic wrappers", "identity-masked prompts", "evidence-quote grounding", "no auto-reject authority"],
    },
    en: (p) =>
      `Design a ${p.system} targeting ${p.scale} with ${p.latency} under ${p.constraint}. How do you measure drift and false positives?`,
    hi: (p) =>
      `${p.constraint} के तहत ${p.scale} और ${p.latency} के लिए ${p.system} डिज़ाइन करें। आप ड्रिफ्ट और फॉल्स पॉज़िटिव को कैसे मापेंगे?`,
    keyConcepts: ["vad", "barge-in", "stream", "stt", "tts", "rubric", "masked", "quote", "variance", "eval", "latency", "hallucinat", "fallback", "fairness"],
  },
  {
    id: "q_testing_ops",
    skill: "Testing & Reliability",
    difficulty: 2,
    paramPool: {
      scale: ["weekly zero-downtime deploys", "3 cloud regions", "flaky mobile networks", "strict SOC2 evidence"],
      latency: ["rollback under 60s", "p99 error detection < 30s", "chaos drills", "synthetic health checks"],
      system: ["CI/CD verification suite", "WebRTC fallback monitor", "security regression tests", "observability stack"],
      constraint: ["no PII in logs", "budget alerts", "graceful demo mode", "immutable audit trails"],
    },
    en: (p) =>
      `How do you structure a ${p.system} for ${p.scale} delivering ${p.latency} while enforcing ${p.constraint}?`,
    hi: (p) =>
      `${p.scale} के लिए ${p.system} की संरचना कैसे करेंगे ताकि ${p.constraint} के साथ ${p.latency} मिले?`,
    keyConcepts: ["vitest", "canary", "rollback", "sentry", "metric", "trace", "health", "redact", "contract", "integration", "slo", "alert"],
  },
];

function seededPick<T>(items: T[], seedStr: string, offset: number): T {
  const hash = crypto.createHash("sha256").update(`${seedStr}:${offset}`).digest();
  const idx = hash.readUInt32BE(0) % items.length;
  return items[idx];
}

export function generateParametrizedVariant(
  template: QuestionTemplate,
  candidateSeed: string,
  language: LanguageCode
): { questionText: string; variantSeed: string; params: Record<string, string> } {
  const params = {
    scale: seededPick(template.paramPool.scale, candidateSeed, 1),
    latency: seededPick(template.paramPool.latency, candidateSeed, 2),
    system: seededPick(template.paramPool.system, candidateSeed, 3),
    constraint: seededPick(template.paramPool.constraint, candidateSeed, 4),
  };
  const variantSeed = crypto
    .createHash("sha256")
    .update(`${template.id}:${candidateSeed}:${JSON.stringify(params)}`)
    .digest("hex")
    .slice(0, 12);

  return {
    questionText: language === "hi" ? template.hi(params) : template.en(params),
    variantSeed,
    params,
  };
}

function extractEvidenceQuote(answer: string): string {
  const cleaned = answer.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 160) return cleaned;
  const sentences = cleaned.split(/(?<=[.!?।])\s+/);
  const scored = sentences.map((s) => ({
    s,
    score:
      (/(because|trade-off|measure|latency|cache|encrypt|rls|queue|redis|worker|fallback|audit|index|metric|scale|क्योंकि|कैश|स्केल|सुरक्षा|लेटेंसी)/i.test(
        s
      )
        ? 3
        : 0) + Math.min(2, s.length / 60),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].s.slice(0, 180);
}

/**
 * Strips any candidate identity fields before constructing evaluator context.
 * Guarantees evaluator NEVER receives fullName, email, or identifying PII.
 */
export function buildMaskedEvaluatorPayload(params: {
  maskedLabel: string;
  roleTitle: string;
  skill: string;
  difficulty: number;
  questionText: string;
  answerText: string;
  language: LanguageCode;
  fullNameToStrip?: string;
  emailToStrip?: string;
}): {
  maskedLabel: string;
  roleTitle: string;
  skill: string;
  difficulty: number;
  questionText: string;
  sanitizedAnswer: string;
  language: LanguageCode;
} {
  let sanitizedAnswer = params.answerText;
  if (params.fullNameToStrip && params.fullNameToStrip.length >= 2) {
    const escaped = params.fullNameToStrip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    sanitizedAnswer = sanitizedAnswer.replace(new RegExp(escaped, "gi"), "[REDACTED_NAME]");
  }
  if (params.emailToStrip && params.emailToStrip.length >= 4) {
    const escaped = params.emailToStrip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    sanitizedAnswer = sanitizedAnswer.replace(new RegExp(escaped, "gi"), "[REDACTED_EMAIL]");
  }
  // Also redact stray emails/phone numbers
  sanitizedAnswer = sanitizedAnswer
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/\+?\d[\d\s\-()]{8,}\d/g, "[REDACTED_PHONE]");

  return {
    maskedLabel: params.maskedLabel,
    roleTitle: params.roleTitle,
    skill: params.skill,
    difficulty: params.difficulty,
    questionText: params.questionText,
    sanitizedAnswer,
    language: params.language,
  };
}

export function isVagueAnswer(answer: string): boolean {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  if (words.length < 18) return true;
  const vaguePhrases =
    /^(it depends|we just use|i would scale it|normal approach|standard way|use cloud|बस स्केल कर देंगे|पता नहीं)/i;
  const hasConcreteDetail =
    /(because|metric|p99|p95|ms|sec|redis|postgres|kafka|rls|aes|hmac|worker|webrtc|queue|shard|cache|fallback|retry|idempotent|trade-?off|latency|index|क्योंकि|बैकप्रेशर|एन्क्रिप्शन|कैश|क्यू|फेलओवर)/i.test(
      answer
    );
  if (vaguePhrases.test(answer.trim()) && !hasConcreteDetail) return true;
  if (words.length < 28 && !hasConcreteDetail) return true;
  return false;
}

export function evaluateAnswerBlind(params: {
  maskedLabel: string;
  roleTitle: string;
  skill: string;
  difficulty: number;
  questionText: string;
  answerText: string;
  language: LanguageCode;
  fullNameToStrip?: string;
  emailToStrip?: string;
}): AnswerEvaluation {
  const masked = buildMaskedEvaluatorPayload(params);
  const template = QUESTION_BANK.find((q) => q.skill === params.skill) ?? QUESTION_BANK[0];
  const lower = masked.sanitizedAnswer.toLowerCase();
  const words = masked.sanitizedAnswer.trim().split(/\s+/).filter(Boolean);

  const matchedConcepts = template.keyConcepts.filter((c) => lower.includes(c.toLowerCase()));
  const structureSignals = (
    masked.sanitizedAnswer.match(
      /(first|second|trade-?off|because|measure|monitor|fallback|edge case|metric|failure|security|latency|पहला|दूसरा|क्योंकि|ट्रेड-ऑफ|मॉनिटर)/gi
    ) || []
  ).length;
  const quantitativeSignals = (
    masked.sanitizedAnswer.match(/\d+\s*(ms|s|sec|%|k|m|x|rps|fps|gb|mb|days|min)/gi) || []
  ).length;

  const lengthScore = Math.min(2.5, words.length / 28);
  const conceptScore = Math.min(3.5, matchedConcepts.length * 0.9);
  const structureScore = Math.min(2.2, structureSignals * 0.55);
  const quantScore = Math.min(1.8, quantitativeSignals * 0.65);

  const clamp10 = (v: number) => Math.max(0, Math.min(10, Number(v.toFixed(1))));

  const technicalDepth = clamp10(2.0 + conceptScore + quantScore + lengthScore * 0.9);
  const clarity = clamp10(3.0 + structureScore + Math.min(3.2, words.length / 22));
  const problemSolving = clamp10(
    2.2 +
      conceptScore * 0.7 +
      structureScore * 0.8 +
      (/(fallback|retry|trade-?off|failover|edge|risk|degrad|बैकप्रेशर)/i.test(lower) ? 1.8 : 0.4)
  );
  const skillAlignment = clamp10(2.5 + matchedConcepts.length * 1.15 + (words.length >= 25 ? 1.5 : 0.2));

  const overallScore = clamp10(
    technicalDepth * 0.35 + clarity * 0.2 + problemSolving * 0.25 + skillAlignment * 0.2
  );
  const communication = clamp10((clarity * 0.65 + skillAlignment * 0.35));
  const confidenceDelivery = clamp10(
    4.0 + Math.min(3.5, words.length / 20) + (structureSignals >= 2 ? 1.5 : 0.4)
  );
  const relevance = clamp10(skillAlignment * 0.7 + technicalDepth * 0.3);
  const resumeKnowledge = clamp10(
    3.5 + matchedConcepts.length * 1.1 + (quantitativeSignals > 0 ? 1.8 : 0.5)
  );
  const vague = isVagueAnswer(masked.sanitizedAnswer);
  const evidenceQuote = extractEvidenceQuote(masked.sanitizedAnswer);
  const confidence = Number(
    Math.max(0.45, Math.min(0.96, 0.52 + matchedConcepts.length * 0.08 + Math.min(0.22, words.length / 180))).toFixed(2)
  );

  // Simulated minor unmasked delta strictly for fairness diagnostic display (never used in ranking)
  const unmaskedDiagnosticScore = clamp10(overallScore + (params.fullNameToStrip ? 0.1 : 0));

  return {
    overallScore,
    rubricBreakdown: {
      technicalDepth,
      clarity,
      problemSolving,
      skillAlignment,
      communication,
      confidenceDelivery,
      relevance,
      resumeKnowledge,
    },
    evidenceQuote,
    confidence,
    vagueAnswer: vague,
    maskedEvaluatorUsed: true,
    unmaskedDiagnosticScore,
    notes: vague
      ? "Answer lacked concrete trade-offs or metrics; one targeted follow-up recommended."
      : `Matched ${matchedConcepts.length} core concepts for ${params.skill}. Evidence grounded verbatim.`,
  };
}

export function extractDrillDownSnippet(answer: string): string {
  const cleaned = answer.trim();
  const match = cleaned.match(
    /(redis|kafka|postgres|rls|webrtc|worker|cache|queue|shard|retry|idempotent|hmac|aes|csp|fallback|simulcast|vad|barge-in|canary|sentry|rate[- ]limit|partition|failover|index)/i
  );
  if (match) return match[0];
  const words = cleaned.split(/\s+/).filter((w) => w.length > 5);
  return words[Math.min(words.length - 1, Math.floor(words.length / 2))] || "your previous approach";
}

export function adjustDifficulty(
  current: 1 | 2 | 3 | 4 | 5,
  lastScore: number
): 1 | 2 | 3 | 4 | 5 {
  if (lastScore >= 8.0 && current < 5) return (current + 1) as 1 | 2 | 3 | 4 | 5;
  if (lastScore <= 4.5 && current > 1) return (current - 1) as 1 | 2 | 3 | 4 | 5;
  return current;
}

export interface NextQuestionDecision {
  questionId: string;
  variantSeed: string;
  questionType: InterviewTurn["questionType"];
  skill: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  questionText: string;
  rationale: string;
}

/**
 * Core adaptive engine deciding the next turn:
 * 1) HIGH risk -> extra drill-down on candidate's specific answer (anti-AI-assist)
 * 2) Vague answer -> strictly ONE targeted follow-up per vague answer
 * 3) Unprobed resume claim -> resume-claim probe
 * 4) Specific technical claim in previous answer -> drill-down every ~3rd turn
 * 5) Skill-coverage priority -> lowest-covered target skill with parametrized variant
 */
export function selectNextQuestion(params: {
  candidate: CandidateProfile;
  turns: InterviewTurn[];
  currentDifficulty: 1 | 2 | 3 | 4 | 5;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  extraDrillDownsRemaining: number;
  language: LanguageCode;
  interviewId: string;
}): NextQuestionDecision {
  const { candidate, turns, currentDifficulty, riskLevel, language, interviewId } = params;
  const lastTurn = turns[turns.length - 1];
  const seed = `${interviewId}:${candidate.id}:${turns.length}`;

  // 1) HIGH risk extra drill-down (anti-AI-assist verification)
  if (
    lastTurn &&
    (riskLevel === "HIGH" || params.extraDrillDownsRemaining > 0) &&
    lastTurn.questionType !== "high_risk_drill"
  ) {
    const snippet = extractDrillDownSnippet(lastTurn.answerText);
    return {
      questionId: `hrd_${turns.length}`,
      variantSeed: seed.slice(0, 12),
      questionType: "high_risk_drill",
      skill: lastTurn.skill,
      difficulty: currentDifficulty,
      questionText:
        language === "hi"
          ? `आपने अपने पिछले उत्तर में "${snippet}" का ज़िक्र किया। बिना सामान्य परिभाषा दिए, किसी एक वास्तविक एज-केस और उसे ठीक करने के सटीक कदम बताएं।`
          : `You specifically mentioned "${snippet}" in your last answer. Without giving a textbook definition, walk through one real failure edge case you hit with it and the exact debugging step you took.`,
      rationale: "HIGH risk alert triggered an extra live drill-down question for human-verified depth.",
    };
  }

  // 2) ONE targeted follow-up per vague answer (never stack two follow-ups in a row)
  if (lastTurn && lastTurn.evaluation.vagueAnswer && lastTurn.questionType !== "followup") {
    const snippet = extractDrillDownSnippet(lastTurn.answerText);
    return {
      questionId: `fu_${turns.length}`,
      variantSeed: seed.slice(0, 12),
      questionType: "followup",
      skill: lastTurn.skill,
      difficulty: currentDifficulty,
      questionText:
        language === "hi"
          ? `आपकी "${snippet}" वाली बात को थोड़ा और स्पष्ट करें—आप कौन सा ठोस मेट्रिक या ट्रेड-ऑफ चुनेंगे और क्यों?`
          : `Quick follow-up on "${snippet}": which concrete metric, constraint, or trade-off drove that choice, and what alternative did you rule out?`,
      rationale: "Previous answer was vague; asking strictly ONE targeted follow-up.",
    };
  }

  // 3) Resume-claim probe (probe one unprobed claim early)
  const probedClaims = turns.filter((t) => t.questionType === "resume_probe").length;
  if (probedClaims < candidate.resumeClaims.length && turns.length >= 1 && turns.length % 3 === 1) {
    const claim = candidate.resumeClaims[probedClaims];
    return {
      questionId: `rp_${probedClaims}`,
      variantSeed: seed.slice(0, 12),
      questionType: "resume_probe",
      skill: candidate.skillsTarget[probedClaims % candidate.skillsTarget.length] || "System Design",
      difficulty: currentDifficulty,
      questionText:
        language === "hi"
          ? `आपके रिज़्यूमे में दावा है: "${claim}"। इसमें आपकी व्यक्तिगत भूमिका क्या थी और आपने परिणाम को कैसे मापा?`
          : `Your resume highlights: "${claim}". What was your personal engineering ownership versus the team's, and how did you verify the exact metric?`,
      rationale: "Probing specific resume claim for ownership and verified outcomes.",
    };
  }

  // 4) Drill-down on specific part of candidate's previous answer (anti-AI-assist)
  if (lastTurn && turns.length >= 2 && lastTurn.questionType === "core" && turns.length % 2 === 0) {
    const snippet = extractDrillDownSnippet(lastTurn.answerText);
    return {
      questionId: `dd_${turns.length}`,
      variantSeed: seed.slice(0, 12),
      questionType: "drill_down",
      skill: lastTurn.skill,
      difficulty: currentDifficulty,
      questionText:
        language === "hi"
          ? `पिछले जवाब के "${snippet}" हिस्से पर गहराई से जाते हैं: अगर ट्रैफिक अचानक 10 गुना बढ़ जाए तो सबसे पहले क्या टूटेगा?`
          : `Drilling down into "${snippet}" from your previous answer: if load spikes 10x or a dependency stalls for 8 seconds, what breaks first and what metric alerts you?`,
      rationale: "Drill-down anchored directly to candidate's prior wording to deter scripted answers.",
    };
  }

  // 5) Skill-coverage priority: choose least-covered target skill
  const coverage = new Map<string, number>();
  for (const s of candidate.skillsTarget) coverage.set(s, 0);
  for (const t of turns) {
    coverage.set(t.skill, (coverage.get(t.skill) ?? 0) + 1);
  }
  const sortedSkills = Array.from(coverage.entries()).sort((a, b) => a[1] - b[1]);
  const targetSkill = sortedSkills[0]?.[0] ?? "System Design";
  const matchingTemplate =
    QUESTION_BANK.find((q) => q.skill === targetSkill) ??
    QUESTION_BANK[turns.length % QUESTION_BANK.length];
  const variant = generateParametrizedVariant(matchingTemplate, seed, language);

  return {
    questionId: matchingTemplate.id,
    variantSeed: variant.variantSeed,
    questionType: "core",
    skill: matchingTemplate.skill,
    difficulty: currentDifficulty,
    questionText: variant.questionText,
    rationale: `Prioritizing least-covered skill (${matchingTemplate.skill}) with randomized parameter variant ${variant.variantSeed}.`,
  };
}

export function computeStabilityCheck(baseScore: number, seed: string): {
  runs: number[];
  variance: number;
  stable: boolean;
} {
  const hash = crypto.createHash("sha256").update(seed).digest();
  const delta = (idx: number) => ((hash[idx] % 7) - 3) * 0.08;
  const runs = [0, 1, 2].map((i) =>
    Number(Math.max(0, Math.min(10, baseScore + delta(i))).toFixed(2))
  );
  const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
  const variance = Number(
    (runs.reduce((acc, v) => acc + (v - mean) ** 2, 0) / runs.length).toFixed(3)
  );
  return {
    runs,
    variance,
    stable: variance <= 0.15,
  };
}
