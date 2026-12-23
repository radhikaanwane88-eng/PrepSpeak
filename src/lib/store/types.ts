export type UserRole = "admin" | "recruiter" | "viewer";

export type InterviewMode = "voice_only" | "animated_avatar" | "virtual_human";

export type InterviewRound =
  | "intro_hr"
  | "resume_based"
  | "technical"
  | "coding"
  | "final_hr";

export interface CustomQuestion {
  id: string;
  orgId: string;
  round: InterviewRound;
  skill: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  language: LanguageCode;
  prompt: string;
  expectedKeywords: string[];
  active: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface ResumeJdAnalysis {
  resumeSkills: string[];
  resumeClaims: string[];
  jdSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchPercent: number;
  personalizedQuestions: string[];
}

export interface CodeReviewResult {
  language: string;
  score: number;
  timeComplexity: string;
  spaceComplexity: string;
  strengths: string[];
  issues: string[];
  suggestions: string[];
  provider: string;
}

export type LanguageCode = "en" | "hi";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type HiringDecision = "pending" | "shortlisted" | "rejected";

export type InterviewStatus = "scheduled" | "in_progress" | "completed" | "invalidated";

export interface Organization {
  id: string;
  name: string;
  retentionDays: number;
  allowAccommodationRelaxation: boolean;
  demoModeEnabled: boolean;
  createdAt: string;
}

export interface RecruiterUser {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export interface PublicRecruiterUser {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface CandidateProfile {
  id: string;
  orgId: string;
  fullName: string;
  email: string;
  roleTitle: string;
  maskedLabel: string; // e.g. "Candidate #104" — sent to evaluator instead of identity
  resumeClaims: string[];
  skillsTarget: string[];
  language: LanguageCode;
  accommodationEnabled: boolean;
  accommodationNotes?: string;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  orgId: string;
  interviewId: string;
  candidateId: string;
  videoAccepted: boolean;
  audioAccepted: boolean;
  screenAccepted: boolean;
  proctoringAccepted: boolean;
  retentionDaysAcknowledged: number;
  plainLanguageVersion: string;
  ipHash: string;
  acceptedAt: string;
}

export interface MagicLinkRecord {
  id: string;
  jti: string;
  orgId: string;
  interviewId: string;
  candidateId: string;
  expiresAt: string;
  usedAt?: string;
  invalidatedAt?: string;
  activeSessionId?: string;
  boundDeviceHash?: string;
  boundIpHash?: string;
  rejoinCount: number;
  rejoinLog: Array<{
    at: string;
    ipHash: string;
    deviceHash: string;
    action: "initial_claim" | "rejoin" | "blocked_second_session" | "device_change" | "ip_change";
  }>;
  createdAt: string;
}

export interface AnswerEvaluation {
  overallScore: number; // 0-10
  rubricBreakdown: {
    technicalDepth: number;
    clarity: number;
    problemSolving: number;
    skillAlignment: number;
    // Extended 7-criteria evaluation from Fireblaze AI Interview System rubric
    communication?: number;
    confidenceDelivery?: number;
    relevance?: number;
    resumeKnowledge?: number;
  };
  evidenceQuote: string;
  confidence: number; // 0-1
  vagueAnswer: boolean;
  maskedEvaluatorUsed: true; // evaluator NEVER receives identity info
  unmaskedDiagnosticScore?: number; // used solely for fairness delta audit
  notes: string;
}

export interface InterviewTurn {
  id: string;
  interviewId: string;
  index: number;
  timestampSec: number;
  questionId: string;
  variantSeed: string;
  questionType: "core" | "followup" | "resume_probe" | "drill_down" | "high_risk_drill";
  skill: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  language: LanguageCode;
  questionText: string;
  answerText: string;
  responseLatencyMs: number;
  bargeInCount: number;
  evaluation: AnswerEvaluation;
  createdAt: string;
}

export type ProctoringEventType =
  | "baseline_liveness"
  | "fullscreen_exit"
  | "tab_blur"
  | "window_blur"
  | "copy_paste_attempt"
  | "right_click_attempt"
  | "screen_share_stopped"
  | "multi_monitor_detected"
  | "no_face"
  | "multiple_faces"
  | "looking_away"
  | "phone_detected"
  | "second_voice_detected"
  | "device_change"
  | "ip_change"
  | "unusual_latency"
  | "audio_only_fallback";

export interface ProctoringEvent {
  id: string;
  orgId: string;
  interviewId: string;
  type: ProctoringEventType;
  weight: number; // severity weight 0-1 (0 for non-penalizing flags like audio_only_fallback)
  confidence: number; // 0-1
  timestamp: string;
  offsetSec: number;
  details: string;
  evidenceSnapshotRef?: string; // encrypted blob key — served via short-lived signed URL
  candidateExplanation?: string;
  explainedAt?: string;
  nonPenalizing?: boolean;
}

export interface HighlightTimestamp {
  id: string;
  offsetSec: number;
  label: string;
  kind: "strong_answer" | "drill_down" | "flag" | "resume_probe";
  score?: number;
}

export interface ScoreOverride {
  id: string;
  interviewId: string;
  skill: string | "overall";
  previousScore: number;
  newScore: number;
  reason: string;
  overriddenByUserId: string;
  overriddenByName: string;
  createdAt: string;
}

export interface InterviewSession {
  id: string;
  orgId: string;
  candidateId: string;
  roomName: string;
  status: InterviewStatus;
  language: LanguageCode;
  difficulty: 1 | 2 | 3 | 4 | 5;
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  recordingRef?: string; // encrypted storage key
  egressId?: string;
  bandwidthMode: "hd_video" | "sd_video" | "audio_only";
  connectionQuality: "excellent" | "good" | "poor";
  baselineSelfieRef?: string;
  livenessVerified: boolean;
  accommodationEnabled: boolean;
  gentleWarningCount: number;
  extraDrillDownsTriggered: number;
  turns: InterviewTurn[];
  skillScores: Record<string, number>;
  overallScore: number;
  maskedScore: number;
  unmaskedScore: number;
  stabilityCheck: {
    runs: number[];
    variance: number;
    stable: boolean;
  };
  riskScore: number;
  riskLevel: RiskLevel;
  highlights: HighlightTimestamp[];
  overrides: ScoreOverride[];
  decision: HiringDecision;
  decisionByName?: string;
  decisionNote?: string;
  decisionAt?: string;
  liveTranscriptLine?: string;
  activeParticipants: Array<{
    identity: string;
    role: "candidate" | "ai_agent" | "recruiter_observer" | "recruiter_participant";
    name: string;
    quality: "excellent" | "good" | "poor";
    joinedAt: string;
  }>;
  isDemoSeed?: boolean;
}

export interface AuditEntry {
  id: string;
  orgId: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole | "candidate" | "system";
  action:
    | "auth.login"
    | "auth.logout"
    | "auth.login_failed"
    | "magic_link.issued"
    | "magic_link.claimed"
    | "magic_link.rejoin"
    | "magic_link.blocked_session"
    | "magic_link.invalidated"
    | "consent.accepted"
    | "candidate.viewed"
    | "candidate.created"
    | "candidate.compared"
    | "candidate.decision"
    | "candidate.exported"
    | "question.created"
    | "question.updated"
    | "question.deleted"
    | "gemini.live_called"
    | "code.reviewed"
    | "score.override"
    | "recording.signed_url"
    | "audit.exported"
    | "retention.updated"
    | "privacy.deletion_requested"
    | "proctoring.high_risk_alert"
    | "proctoring.flag_explained"
    | "livekit.token_issued"
    | "livekit.egress_started"
    | "livekit.egress_stopped"
    | "demo.reset";
  resourceType: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  ipHash: string;
  createdAt: string;
  prevHash: string;
  entryHash: string;
}

export interface DeletionRequest {
  id: string;
  orgId: string;
  candidateId?: string;
  email: string;
  reason: string;
  status: "received" | "in_review" | "completed";
  requestedAt: string;
  processedAt?: string;
}

export interface EncryptedBlob {
  key: string;
  contentType: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
  createdAt: string;
  expiresAt: string;
}
