import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(6).max(128),
});

export const issueMagicLinkSchema = z.object({
  interviewId: z.string().min(2).max(120),
  candidateId: z.string().min(2).max(120),
  expiresInMinutes: z.number().int().min(5).max(10080).default(120),
});

export const verifyMagicLinkSchema = z.object({
  token: z.string().min(20).max(2048),
  deviceFingerprint: z.string().min(4).max(256),
  sessionId: z.string().min(8).max(128),
});

export const completeMagicLinkSchema = z.object({
  interviewId: z.string().min(2).max(120),
  token: z.string().min(20).max(2048).optional(),
});

export const consentSchema = z.object({
  interviewId: z.string().min(2).max(120),
  candidateId: z.string().min(2).max(120),
  videoAccepted: z.literal(true),
  audioAccepted: z.literal(true),
  screenAccepted: z.literal(true),
  proctoringAccepted: z.literal(true),
  accommodationEnabled: z.boolean().default(false),
  retentionDaysAcknowledged: z.number().int().min(7).max(730),
});

export const deletionRequestSchema = z.object({
  email: z.string().email().max(180),
  reason: z.string().min(5).max(1000),
  candidateId: z.string().max(120).optional(),
});

export const retentionSettingsSchema = z.object({
  retentionDays: z.number().int().min(7).max(730),
  allowAccommodationRelaxation: z.boolean(),
  demoModeEnabled: z.boolean().optional(),
});

export const livekitTokenSchema = z.object({
  interviewId: z.string().min(2).max(120),
  participantName: z.string().min(1).max(100),
  role: z.enum(["candidate", "recruiter_observer", "recruiter_participant"]),
  bandwidthMode: z.enum(["hd_video", "sd_video", "audio_only"]).optional(),
});

export const livekitEgressSchema = z.object({
  interviewId: z.string().min(2).max(120),
  action: z.enum(["start", "stop"]),
});

export const interviewTurnSchema = z.object({
  interviewId: z.string().min(2).max(120),
  answerText: z.string().min(1).max(6000),
  responseLatencyMs: z.number().int().min(0).max(300000).default(2500),
  bargeInCount: z.number().int().min(0).max(50).default(0),
  language: z.enum(["en", "hi"]).optional(),
  questionText: z.string().max(1500).optional(),
  questionType: z
    .enum(["core", "followup", "resume_probe", "drill_down", "high_risk_drill"])
    .optional(),
  skill: z.string().max(100).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
});

export const proctoringEventSchema = z.object({
  interviewId: z.string().min(2).max(120),
  type: z.enum([
    "baseline_liveness",
    "fullscreen_exit",
    "tab_blur",
    "window_blur",
    "copy_paste_attempt",
    "right_click_attempt",
    "screen_share_stopped",
    "multi_monitor_detected",
    "no_face",
    "multiple_faces",
    "looking_away",
    "phone_detected",
    "second_voice_detected",
    "device_change",
    "ip_change",
    "unusual_latency",
    "audio_only_fallback",
  ]),
  confidence: z.number().min(0).max(1).default(0.8),
  offsetSec: z.number().min(0).max(86400).default(0),
  details: z.string().min(1).max(500),
  evidenceSnapshotDataUrl: z.string().max(500000).optional(),
});

export const proctoringExplainSchema = z.object({
  eventId: z.string().min(2).max(120),
  interviewId: z.string().min(2).max(120),
  explanation: z.string().min(3).max(1000),
});

export const baselineSelfieSchema = z.object({
  interviewId: z.string().min(2).max(120),
  livenessVerified: z.boolean(),
  snapshotDataUrl: z.string().min(10).max(500000),
});

export const scoreOverrideSchema = z.object({
  skill: z.string().min(1).max(80),
  newScore: z.number().min(0).max(10),
  reason: z.string().min(5).max(500),
});

export const candidateDecisionSchema = z.object({
  decision: z.enum(["pending", "shortlisted", "rejected"]),
  note: z.string().max(1000).optional(),
});

export const askDataSchema = z.object({
  query: z.string().min(2).max(500),
});

export const compareSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(2).max(3),
});

export const createCandidateSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(180),
  roleTitle: z.string().min(2).max(120),
  language: z.enum(["en", "hi"]).default("en"),
  skillsTarget: z
    .array(z.string().min(2).max(60))
    .min(1)
    .max(6)
    .default(["System Design", "Backend & APIs", "Security & Privacy"]),
  resumeClaims: z.array(z.string().min(3).max(240)).max(5).default([]),
  accommodationEnabled: z.boolean().default(false),
  expiresInMinutes: z.number().int().min(15).max(10080).default(1440),
});

export const customQuestionSchema = z.object({
  round: z.enum(["intro_hr", "resume_based", "technical", "coding", "final_hr"]),
  skill: z.string().min(2).max(80),
  difficulty: z.number().int().min(1).max(5).default(3),
  language: z.enum(["en", "hi"]).default("en"),
  prompt: z.string().min(10).max(1200),
  expectedKeywords: z.array(z.string().min(1).max(40)).max(12).default([]),
  active: z.boolean().default(true),
});

export const resumeAnalyzeSchema = z.object({
  resumeText: z.string().min(15).max(20000),
  jdText: z.string().max(15000).default(""),
  language: z.enum(["en", "hi"]).default("en"),
});

export const codeReviewSchema = z.object({
  code: z.string().min(5).max(15000),
  language: z.enum(["javascript", "typescript", "python", "java", "cpp"]).default("javascript"),
  problemPrompt: z.string().max(1000).optional(),
});

export const geminiLiveSchema = z.object({
  prompt: z.string().min(2).max(4000),
  round: z.enum(["intro_hr", "resume_based", "technical", "coding", "final_hr"]).default("technical"),
  language: z.enum(["en", "hi"]).default("en"),
  resumeSummary: z.string().max(3000).optional(),
});
