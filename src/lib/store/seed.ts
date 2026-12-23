import { computeStabilityCheck, evaluateAnswerBlind } from "@/lib/engine";
import { computeRiskScore } from "@/lib/risk";
import { buildAuditEntry, GENESIS_AUDIT_HASH } from "@/lib/security/audit";
import { encryptAtRest, hashIdentifier, hashPassword } from "@/lib/security/crypto";
import { signMagicLinkToken } from "@/lib/security/magic-link";
import type {
  AuditEntry,
  CandidateProfile,
  ConsentRecord,
  CustomQuestion,
  DeletionRequest,
  EncryptedBlob,
  HighlightTimestamp,
  InterviewSession,
  InterviewTurn,
  MagicLinkRecord,
  Organization,
  ProctoringEvent,
  RecruiterUser,
} from "./types";

function makeDemoSnapshotSvg(title: string, subtitle: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="480" height="270" fill="url(#bg)"/>
    <rect x="16" y="16" width="448" height="238" rx="12" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4"/>
    <circle cx="240" cy="116" r="40" fill="none" stroke="#94a3b8" stroke-width="2" opacity="0.6"/>
    <path d="M196 190 Q240 148 284 190" fill="none" stroke="#94a3b8" stroke-width="2" opacity="0.6"/>
    <rect x="28" y="28" width="166" height="24" rx="6" fill="${accent}" opacity="0.2"/>
    <text x="38" y="44" font-family="ui-monospace, monospace" font-size="11" fill="${accent}" font-weight="bold">EVIDENCE SNAPSHOT</text>
    <text x="240" y="218" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="600" fill="#f8fafc">${title}</text>
    <text x="240" y="238" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" fill="#94a3b8">${subtitle}</text>
  </svg>`;
}

export interface SeededState {
  orgs: Map<string, Organization>;
  users: Map<string, RecruiterUser>;
  candidates: Map<string, CandidateProfile>;
  interviews: Map<string, InterviewSession>;
  proctoringEvents: Map<string, ProctoringEvent[]>;
  consents: Map<string, ConsentRecord>;
  magicLinks: Map<string, MagicLinkRecord>;
  demoMagicToken: string;
  auditLog: AuditEntry[];
  deletionRequests: DeletionRequest[];
  encryptedBlobs: Map<string, EncryptedBlob>;
  customQuestions: CustomQuestion[];
}

export function createSeededState(): SeededState {
  const now = Date.now();
  const iso = (offsetSec: number) => new Date(now + offsetSec * 1000).toISOString();

  const orgId = "org_hiresense_demo";
  const org: Organization = {
    id: orgId,
    name: "HireSense Demo Org",
    retentionDays: 90,
    allowAccommodationRelaxation: true,
    demoModeEnabled: true,
    createdAt: iso(-86400 * 14),
  };

  const demoPassHash = hashPassword("DemoPassword123!");
  const users: RecruiterUser[] = [
    {
      id: "usr_admin",
      orgId,
      email: "admin@hiresense.ai",
      name: "Ananya Verma (Admin)",
      role: "admin",
      passwordHash: demoPassHash,
      createdAt: iso(-86400 * 14),
    },
    {
      id: "usr_recruiter",
      orgId,
      email: "recruiter@hiresense.ai",
      name: "Kabir Mehta (Recruiter)",
      role: "recruiter",
      passwordHash: demoPassHash,
      createdAt: iso(-86400 * 12),
    },
    {
      id: "usr_viewer",
      orgId,
      email: "viewer@hiresense.ai",
      name: "Priya Nair (Viewer)",
      role: "viewer",
      passwordHash: demoPassHash,
      createdAt: iso(-86400 * 10),
    },
  ];

  const candidates: CandidateProfile[] = [
    {
      id: "cand_101",
      orgId,
      fullName: "Aarav Sharma",
      email: "aarav.sharma@example.com",
      roleTitle: "Senior Full-Stack Engineer",
      maskedLabel: "Candidate #101",
      resumeClaims: [
        "Cut WebRTC room join latency from 1.8s to 340ms for 50k weekly sessions",
        "Led Postgres RLS multi-tenant migration across 40 microservices with zero downtime",
      ],
      skillsTarget: ["System Design", "Frontend & WebRTC", "Security & Privacy", "Backend & APIs", "Testing & Reliability"],
      language: "en",
      accommodationEnabled: false,
      createdAt: iso(-86400 * 4),
    },
    {
      id: "cand_102",
      orgId,
      fullName: "Diya Patel",
      email: "diya.patel@example.com",
      roleTitle: "Staff AI Platform Engineer",
      maskedLabel: "Candidate #102",
      resumeClaims: [
        "Shipped bilingual EN/HI streaming voice bot with <280ms first-byte TTS",
        "Reduced rubric evaluator variance by 61% using masked evidence-quoted prompts",
      ],
      skillsTarget: ["AI Engineering", "System Design", "Backend & APIs", "Security & Privacy", "Testing & Reliability"],
      language: "hi",
      accommodationEnabled: true,
      accommodationNotes: "Uses dual-display magnifier; relaxed gaze/blur thresholds enabled.",
      createdAt: iso(-86400 * 3),
    },
    {
      id: "cand_103",
      orgId,
      fullName: "Rohan Kulkarni",
      email: "rohan.kulkarni@example.com",
      roleTitle: "Backend Security Engineer",
      maskedLabel: "Candidate #103",
      resumeClaims: [
        "Designed HMAC signed-link portal with AES-256-GCM encrypted media vault",
        "Handled 120k RPS API gateway rate limiting using Upstash Redis sliding windows",
      ],
      skillsTarget: ["Security & Privacy", "Backend & APIs", "System Design", "Testing & Reliability", "Frontend & WebRTC"],
      language: "en",
      accommodationEnabled: false,
      createdAt: iso(-86400 * 2),
    },
    {
      id: "cand_104",
      orgId,
      fullName: "Meera Iyer",
      email: "meera.iyer@example.com",
      roleTitle: "Frontend Performance Engineer",
      maskedLabel: "Candidate #104",
      resumeClaims: [
        "Built 60fps Canvas/SVG audio visualizer and Web Worker vision pipeline",
        "Achieved WCAG AA compliance with prefers-reduced-motion across 30+ routes",
      ],
      skillsTarget: ["Frontend & WebRTC", "Testing & Reliability", "System Design", "AI Engineering", "Security & Privacy"],
      language: "en",
      accommodationEnabled: false,
      createdAt: iso(-86400 * 1),
    },
  ];

  const encryptedBlobs = new Map<string, EncryptedBlob>();
  const storeSvgBlob = (key: string, title: string, subtitle: string, accent: string) => {
    const svg = makeDemoSnapshotSvg(title, subtitle, accent);
    const enc = encryptAtRest(svg);
    encryptedBlobs.set(key, {
      key,
      contentType: "image/svg+xml",
      ...enc,
      createdAt: iso(-3600),
      expiresAt: iso(86400 * 90),
    });
  };

  storeSvgBlob("snapshots/int_101/baseline.enc", "Baseline Liveness Check", "Verified · No embedding stored", "#10b981");
  storeSvgBlob("snapshots/int_103/phone.enc", "Phone Detected (0.86)", "Flag needs human review", "#f59e0b");
  storeSvgBlob("snapshots/int_103/multiface.enc", "Multiple Faces (0.91)", "Second person near edge of frame", "#ef4444");
  storeSvgBlob("snapshots/int_103/screenshare.enc", "Screen Share Stopped", "Paused for 14s before resuming", "#f97316");

  const makeTurn = (
    interviewId: string,
    cand: CandidateProfile,
    index: number,
    timestampSec: number,
    skill: string,
    questionType: InterviewTurn["questionType"],
    difficulty: 1 | 2 | 3 | 4 | 5,
    questionText: string,
    answerText: string,
    responseLatencyMs: number
  ): InterviewTurn => {
    const evalRes = evaluateAnswerBlind({
      maskedLabel: cand.maskedLabel,
      roleTitle: cand.roleTitle,
      skill,
      difficulty,
      questionText,
      answerText,
      language: cand.language,
      fullNameToStrip: cand.fullName,
      emailToStrip: cand.email,
    });
    return {
      id: `trn_${interviewId}_${index}`,
      interviewId,
      index,
      timestampSec,
      questionId: `q_${skill.toLowerCase().replace(/[^a-z]/g, "_")}_${index}`,
      variantSeed: `seed_${interviewId}_${index}`,
      questionType,
      skill,
      difficulty,
      language: cand.language,
      questionText,
      answerText,
      responseLatencyMs,
      bargeInCount: index % 3 === 1 ? 1 : 0,
      evaluation: evalRes,
      createdAt: iso(-1800 + timestampSec),
    };
  };

  // Interview 101 — LIVE in progress right now (Aarav)
  const int101Turns = [
    makeTurn(
      "int_101",
      candidates[0],
      0,
      45,
      "System Design",
      "core",
      3,
      "Design an interview recording pipeline handling 80k writes/sec with p99 < 120ms and strict tenant isolation.",
      "First I partition ingestion by orgId and roomId using Kafka queues with idempotent producer keys so retries never duplicate chunks. For p99 < 120ms metadata writes we use Postgres with org-scoped RLS and Redis caching for hot room state. Media goes directly via LiveKit egress to encrypted object storage with AES-256-GCM and short-lived signed URLs, while backpressure triggers graceful degradation to SD or audio-only.",
      2100
    ),
    makeTurn(
      "int_101",
      candidates[0],
      1,
      190,
      "Frontend & WebRTC",
      "resume_probe",
      4,
      "Your resume highlights: \"Cut WebRTC room join latency from 1.8s to 340ms for 50k weekly sessions\". What was your personal engineering ownership?",
      "I personally instrumented ICE candidate gathering and discovered TURN relay fallback stalled 22% of mobile joins. I switched us to parallel UDP/TCP pre-warming, simulcast layers, and moved MediaPipe face-landmarker inference into a dedicated Web Worker so the main thread stayed under a 16ms frame budget during join.",
      1850
    ),
    makeTurn(
      "int_101",
      candidates[0],
      2,
      335,
      "Security & Privacy",
      "drill_down",
      4,
      "Drilling down into \"RLS\" from your previous answer: if a misconfigured pooler reuses a connection across tenants, what breaks first?",
      "Connection-level session variables leak tenant context if not cleared inside each transaction. I enforce SET LOCAL inside explicit transactions, test cross-tenant queries in CI with Vitest, and back up RLS with org-scoped HMAC tokens and immutable hash-chained audit logs.",
      2450
    ),
  ];

  // Interview 102 — Completed, Hindi, Accommodation enabled, Low risk, Shortlisted (Diya)
  const int102Turns = [
    makeTurn(
      "int_102",
      candidates[1],
      0,
      60,
      "AI Engineering",
      "core",
      4,
      "identity-masked prompts और provider-agnostic wrappers के साथ 200ms voice turn latency वाला adaptive voice interviewer डिज़ाइन करें।",
      "सबसे पहले हम streaming STT, LLM और streaming TTS को अलग-अलग इंटरफ़ेस के पीछे रखते हैं ताकि फेलओवर आसान हो। क्योंकि barge-in latency 150ms से कम चाहिए, इसलिए VAD तुरंत चलती TTS stream को रद्द कर देता है। evaluator को कभी भी candidate identity नहीं भेजी जाती, केवल masked label और exact evidence quote दिया जाता है ताकि fairness और variance दोनों मापे जा सकें।",
      2900
    ),
    makeTurn(
      "int_102",
      candidates[1],
      1,
      240,
      "System Design",
      "core",
      4,
      "500 simultaneous voice calls के लिए बैकप्रेशर और फेलियर रिकवरी कैसे डिज़ाइन करेंगे?",
      "हम Redis sliding window rate limits और worker queue partition का उपयोग करते हैं। अगर कोई TTS provider 800ms से धीमा हो तो circuit breaker बैकअप provider पर स्विच करता है और हर call का audit metric रिकॉर्ड होता है।",
      3100
    ),
    makeTurn(
      "int_102",
      candidates[1],
      2,
      410,
      "Testing & Reliability",
      "resume_probe",
      4,
      "आपके रिज़्यूमे में दावा है कि आपने masked evidence-quoted prompts से variance 61% कम किया। आपने इसे कैसे मापा?",
      "हमने एक ही answer को 3 बार temperature 0.1 पर चलाकर variance और stability check मापा, साथ ही canary eval dataset में masked बनाम unmasked score delta भी ट्रैक किया ताकि किसी भी bias या drift पर तुरंत alert मिले।",
      2600
    ),
  ];

  // Interview 103 — Completed, HIGH risk flags with evidence snapshots (Rohan)
  const int103Turns = [
    makeTurn(
      "int_103",
      candidates[2],
      0,
      50,
      "Security & Privacy",
      "core",
      3,
      "How would you architect an encrypted recording vault for 10k daily magic links guaranteeing <2 min signed URL TTL?",
      "We encrypt every recording at rest using AES-256-GCM with per-object IVs and auth tags. Signed URLs use HMAC-SHA256 with a 120s TTL checked in constant time, and every access writes an immutable hash-chained audit entry.",
      6800
    ),
    makeTurn(
      "int_103",
      candidates[2],
      1,
      210,
      "Backend & APIs",
      "core",
      3,
      "Build a rate-limited token issuer handling bursty webhook traffic with idempotency keys.",
      "It depends, we just use Redis and standard cloud scaling with retries.",
      9400
    ),
    makeTurn(
      "int_103",
      candidates[2],
      2,
      360,
      "Backend & APIs",
      "high_risk_drill",
      3,
      "You specifically mentioned \"Redis\" in your last answer. Without a textbook definition, walk through one real failure edge case you hit.",
      "On a hot key spike our sliding window Lua script queued up latency to 250ms; we sharded bucket keys per route and added a local circuit-breaker fallback so token issuance kept working under 50ms.",
      4100
    ),
  ];

  // Interview 104 — Scheduled / Magic link ready (Meera)
  const int104Turns: InterviewTurn[] = [];

  const events101: ProctoringEvent[] = [
    {
      id: "evt_101_0",
      orgId,
      interviewId: "int_101",
      type: "baseline_liveness",
      weight: 0,
      confidence: 0.98,
      timestamp: iso(-420),
      offsetSec: 0,
      details: "Baseline selfie captured; passive liveness passed.",
      evidenceSnapshotRef: "snapshots/int_101/baseline.enc",
      nonPenalizing: true,
    },
    {
      id: "evt_101_1",
      orgId,
      interviewId: "int_101",
      type: "looking_away",
      weight: 0.16,
      confidence: 0.62,
      timestamp: iso(-160),
      offsetSec: 260,
      details: "Head yaw exceeded 25 deg for 4.2s while explaining RLS diagram.",
    },
  ];

  const events102: ProctoringEvent[] = [
    {
      id: "evt_102_0",
      orgId,
      interviewId: "int_102",
      type: "audio_only_fallback",
      weight: 0,
      confidence: 1.0,
      timestamp: iso(-1400),
      offsetSec: 120,
      details: "Switched to audio-only mode due to temporary bandwidth drop (320kbps). Not penalized.",
      nonPenalizing: true,
    },
    {
      id: "evt_102_1",
      orgId,
      interviewId: "int_102",
      type: "multi_monitor_detected",
      weight: 0.30,
      confidence: 0.85,
      timestamp: iso(-1300),
      offsetSec: 220,
      details: "Secondary assistive monitor detected via Window Management API.",
      candidateExplanation: "I use a second screen with a large-font magnifier as an approved accessibility accommodation.",
      explainedAt: iso(-1240),
    },
  ];

  const events103: ProctoringEvent[] = [
    {
      id: "evt_103_1",
      orgId,
      interviewId: "int_103",
      type: "tab_blur",
      weight: 0.18,
      confidence: 0.94,
      timestamp: iso(-520),
      offsetSec: 140,
      details: "Tab switched away from interview window for 11s.",
    },
    {
      id: "evt_103_2",
      orgId,
      interviewId: "int_103",
      type: "phone_detected",
      weight: 0.48,
      confidence: 0.86,
      timestamp: iso(-410),
      offsetSec: 250,
      details: "MediaPipe Object Detector spotted handheld mobile device in lower-left corner.",
      evidenceSnapshotRef: "snapshots/int_103/phone.enc",
    },
    {
      id: "evt_103_3",
      orgId,
      interviewId: "int_103",
      type: "multiple_faces",
      weight: 0.45,
      confidence: 0.91,
      timestamp: iso(-300),
      offsetSec: 340,
      details: "Two faces detected simultaneously in camera frame for 6.5s.",
      evidenceSnapshotRef: "snapshots/int_103/multiface.enc",
      candidateExplanation: "My roommate briefly walked past behind me to grab a charger; I asked them to step out.",
      explainedAt: iso(-220),
    },
    {
      id: "evt_103_4",
      orgId,
      interviewId: "int_103",
      type: "screen_share_stopped",
      weight: 0.42,
      confidence: 0.99,
      timestamp: iso(-240),
      offsetSec: 380,
      details: "Whole-screen share ended during live question for 14s before re-sharing.",
      evidenceSnapshotRef: "snapshots/int_103/screenshare.enc",
    },
  ];

  const summarizeSession = (
    id: string,
    cand: CandidateProfile,
    status: InterviewSession["status"],
    turns: InterviewTurn[],
    events: ProctoringEvent[],
    extra: Partial<InterviewSession>
  ): InterviewSession => {
    const skillMap = new Map<string, number[]>();
    for (const s of cand.skillsTarget) skillMap.set(s, []);
    for (const t of turns) {
      const list = skillMap.get(t.skill) ?? [];
      list.push(t.evaluation.overallScore);
      skillMap.set(t.skill, list);
    }
    const skillScores: Record<string, number> = {};
    let total = 0;
    let count = 0;
    for (const [k, vals] of skillMap.entries()) {
      const avg = vals.length
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
        : 6.5;
      skillScores[k] = avg;
      if (vals.length) {
        total += avg;
        count += 1;
      }
    }
    const overallScore = count ? Number((total / count).toFixed(1)) : 0;
    const risk = computeRiskScore(events, { accommodationEnabled: cand.accommodationEnabled });
    const highlights: HighlightTimestamp[] = [
      ...turns.map((t) => ({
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

    return {
      id,
      orgId,
      candidateId: cand.id,
      roomName: `hiresense-${id}`,
      status,
      language: cand.language,
      difficulty: turns.length ? turns[turns.length - 1].difficulty : 3,
      startedAt: iso(-900),
      durationSec: status === "scheduled" ? 0 : 480,
      recordingRef: status === "scheduled" ? undefined : `recordings/${id}/session.mp4.enc`,
      bandwidthMode: extra.bandwidthMode ?? "hd_video",
      connectionQuality: extra.connectionQuality ?? "excellent",
      baselineSelfieRef: id === "int_101" ? "snapshots/int_101/baseline.enc" : undefined,
      livenessVerified: status !== "scheduled",
      accommodationEnabled: cand.accommodationEnabled,
      gentleWarningCount: events.some((e) => e.weight > 0) ? 1 : 0,
      extraDrillDownsTriggered: turns.filter((t) => t.questionType === "high_risk_drill").length,
      turns,
      skillScores,
      overallScore,
      maskedScore: overallScore,
      unmaskedScore: overallScore ? Number(Math.min(10, overallScore + 0.1).toFixed(1)) : 0,
      stabilityCheck: computeStabilityCheck(overallScore || 7.2, id),
      riskScore: risk.score,
      riskLevel: risk.level,
      highlights,
      overrides: [],
      decision: extra.decision ?? "pending",
      decisionByName: extra.decisionByName,
      decisionNote: extra.decisionNote,
      decisionAt: extra.decisionAt,
      liveTranscriptLine: extra.liveTranscriptLine,
      activeParticipants: extra.activeParticipants ?? [],
      isDemoSeed: true,
    };
  };

  const int101 = summarizeSession("int_101", candidates[0], "in_progress", int101Turns, events101, {
    connectionQuality: "excellent",
    liveTranscriptLine:
      "I enforce SET LOCAL inside explicit transactions and back up RLS with org-scoped HMAC tokens...",
    activeParticipants: [
      { identity: "cand_101", role: "candidate", name: "Aarav Sharma", quality: "excellent", joinedAt: iso(-430) },
      { identity: "ai_agent_101", role: "ai_agent", name: "HireSense Voice Agent", quality: "excellent", joinedAt: iso(-428) },
      { identity: "usr_recruiter", role: "recruiter_observer", name: "Kabir Mehta (Silent)", quality: "good", joinedAt: iso(-120) },
    ],
  });

  const int102 = summarizeSession("int_102", candidates[1], "completed", int102Turns, events102, {
    bandwidthMode: "audio_only",
    connectionQuality: "good",
    decision: "shortlisted",
    decisionByName: "Ananya Verma (Admin)",
    decisionNote: "Strong bilingual architecture depth; accommodation relaxed gaze/monitor flags as expected.",
    decisionAt: iso(-600),
  });

  const int103 = summarizeSession("int_103", candidates[2], "completed", int103Turns, events103, {
    connectionQuality: "good",
    decision: "pending",
    decisionNote: undefined,
  });

  const int104 = summarizeSession("int_104", candidates[3], "scheduled", int104Turns, [], {
    connectionQuality: "excellent",
  });

  // Issue a demo magic link for candidate #104 so recruiter/user can jump straight into /interview/[token]
  const issued = signMagicLinkToken({
    orgId,
    interviewId: "int_104",
    candidateId: "cand_104",
    expiresInMinutes: 60 * 24 * 7,
  });
  const magicLink104: MagicLinkRecord = {
    id: "ml_demo_104",
    jti: issued.claims.jti,
    orgId,
    interviewId: "int_104",
    candidateId: "cand_104",
    expiresAt: new Date(issued.claims.exp * 1000).toISOString(),
    rejoinCount: 0,
    rejoinLog: [],
    createdAt: iso(-60),
  };

  // Build hash-chained initial audit entries
  const auditLog: AuditEntry[] = [];
  const pushAudit = (
    actorId: string,
    actorEmail: string,
    actorRole: AuditEntry["actorRole"],
    action: AuditEntry["action"],
    resourceType: string,
    resourceId: string,
    metadata: Record<string, unknown>
  ) => {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : GENESIS_AUDIT_HASH;
    auditLog.push(
      buildAuditEntry({
        orgId,
        actorId,
        actorEmail,
        actorRole,
        action,
        resourceType,
        resourceId,
        metadata,
        ipHash: hashIdentifier("127.0.0.1", "ip-v1"),
        prevHash,
      })
    );
  };

  pushAudit("usr_admin", "admin@hiresense.ai", "admin", "auth.login", "session", "usr_admin", { method: "demo_seed" });
  pushAudit("usr_recruiter", "recruiter@hiresense.ai", "recruiter", "magic_link.issued", "interview", "int_104", { candidateId: "cand_104" });
  pushAudit("cand_101", "aarav.sharma@example.com", "candidate", "consent.accepted", "interview", "int_101", { retentionDays: 90 });
  pushAudit("system", "system@hiresense.ai", "system", "proctoring.high_risk_alert", "interview", "int_103", { riskLevel: "HIGH", score: int103.riskScore });
  pushAudit("usr_admin", "admin@hiresense.ai", "admin", "candidate.decision", "interview", "int_102", { decision: "shortlisted" });

  const customQuestions: CustomQuestion[] = [
    {
      id: "cq_intro_1",
      orgId,
      round: "intro_hr",
      skill: "Communication",
      difficulty: 2,
      language: "en",
      prompt: "Tell me about yourself, your favorite project, and what excites you most about this role.",
      expectedKeywords: ["project", "impact", "team", "role", "learn"],
      active: true,
      updatedBy: "Ananya Verma (Admin)",
      updatedAt: iso(-86400 * 3),
    },
    {
      id: "cq_resume_1",
      orgId,
      round: "resume_based",
      skill: "Resume Knowledge",
      difficulty: 3,
      language: "en",
      prompt: "Pick the hardest bug or bottleneck on your resume — how did you diagnose it and measure the improvement?",
      expectedKeywords: ["metric", "profile", "latency", "root cause", "fix"],
      active: true,
      updatedBy: "Kabir Mehta (Recruiter)",
      updatedAt: iso(-86400 * 2),
    },
    {
      id: "cq_tech_1",
      orgId,
      round: "technical",
      skill: "System Design",
      difficulty: 4,
      language: "en",
      prompt: "How would you design a real-time AI voice interview room that scales to 5,000 concurrent calls with low latency?",
      expectedKeywords: ["webrtc", "livekit", "redis", "queue", "failover", "latency"],
      active: true,
      updatedBy: "Ananya Verma (Admin)",
      updatedAt: iso(-86400),
    },
    {
      id: "cq_coding_1",
      orgId,
      round: "coding",
      skill: "Problem Solving",
      difficulty: 3,
      language: "en",
      prompt: "Given an array of integers and a target sum, return indices of two numbers that add up to the target in O(n) time.",
      expectedKeywords: ["hashmap", "map", "complement", "O(n)", "return"],
      active: true,
      updatedBy: "Ananya Verma (Admin)",
      updatedAt: iso(-3600 * 12),
    },
    {
      id: "cq_final_1",
      orgId,
      round: "final_hr",
      skill: "Behavioural",
      difficulty: 2,
      language: "hi",
      prompt: "एक ऐसे समय के बारे में बताएं जब आपकी टीम में असहमति हुई हो — आपने उसे कैसे सुलझाया और क्या सीखा?",
      expectedKeywords: ["team", "listen", "resolve", "learn"],
      active: true,
      updatedBy: "Ananya Verma (Admin)",
      updatedAt: iso(-3600 * 6),
    },
  ];

  return {
    orgs: new Map([[org.id, org]]),
    users: new Map(users.map((u) => [u.id, u])),
    candidates: new Map(candidates.map((c) => [c.id, c])),
    interviews: new Map([
      [int101.id, int101],
      [int102.id, int102],
      [int103.id, int103],
      [int104.id, int104],
    ]),
    proctoringEvents: new Map([
      ["int_101", events101],
      ["int_102", events102],
      ["int_103", events103],
      ["int_104", []],
    ]),
    consents: new Map([
      [
        "int_101",
        {
          id: "cns_101",
          orgId,
          interviewId: "int_101",
          candidateId: "cand_101",
          videoAccepted: true,
          audioAccepted: true,
          screenAccepted: true,
          proctoringAccepted: true,
          retentionDaysAcknowledged: 90,
          plainLanguageVersion: "1.0",
          ipHash: hashIdentifier("127.0.0.1", "ip-v1"),
          acceptedAt: iso(-440),
        },
      ],
    ]),
    magicLinks: new Map([[magicLink104.jti, magicLink104]]),
    demoMagicToken: issued.token,
    auditLog,
    deletionRequests: [],
    encryptedBlobs,
    customQuestions,
  };
}
