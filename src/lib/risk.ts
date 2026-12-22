import type { ProctoringEvent, ProctoringEventType, RiskLevel } from "@/lib/store/types";

/**
 * Severity weights per proctoring event.
 * NOTE: Strictly excludes facial emotion analysis and AI-text-detector evidence.
 * `audio_only_fallback` is intentionally weight 0 (flagged for transparency, never penalized).
 */
export const EVENT_SEVERITY_WEIGHTS: Record<ProctoringEventType, number> = {
  baseline_liveness: 0,
  audio_only_fallback: 0, // Low-bandwidth fallback is NEVER penalized
  fullscreen_exit: 0.22,
  tab_blur: 0.18,
  window_blur: 0.14,
  copy_paste_attempt: 0.28,
  right_click_attempt: 0.08,
  screen_share_stopped: 0.42,
  multi_monitor_detected: 0.30,
  no_face: 0.20,
  multiple_faces: 0.45,
  looking_away: 0.16,
  phone_detected: 0.48,
  second_voice_detected: 0.40,
  device_change: 0.36,
  ip_change: 0.24,
  unusual_latency: 0.12,
};

export const EVENT_LABELS: Record<ProctoringEventType, string> = {
  baseline_liveness: "Baseline liveness check",
  audio_only_fallback: "Audio-only fallback (not penalized)",
  fullscreen_exit: "Exited fullscreen",
  tab_blur: "Tab switched / blurred",
  window_blur: "Window lost focus",
  copy_paste_attempt: "Copy / paste blocked",
  right_click_attempt: "Right-click blocked",
  screen_share_stopped: "Screen share stopped",
  multi_monitor_detected: "Multiple monitors detected",
  no_face: "No face in frame",
  multiple_faces: "Multiple faces in frame",
  looking_away: "Sustained gaze / head turn away",
  phone_detected: "Phone detected in frame",
  second_voice_detected: "Second voice detected (diarization)",
  device_change: "Device fingerprint changed",
  ip_change: "IP address changed",
  unusual_latency: "Unusual response latency pattern",
};

// Half-life for time decay (in seconds): older events contribute progressively less risk.
export const DEFAULT_DECAY_HALF_LIFE_SEC = 180;

export interface RiskComputationResult {
  score: number; // 0..1
  level: RiskLevel;
  effectiveEvents: Array<{
    eventId: string;
    type: ProctoringEventType;
    decayedWeight: number;
    confidence: number;
    contribution: number;
  }>;
  disclaimer: string;
  requiresHumanReview: true;
  autoRejectAllowed: false;
}

/**
 * Computes combined proctoring risk using:
 *   Risk = 1 - PRODUCT(1 - decayedWeight_i * confidence_i)
 * with exponential time decay: decayedWeight = weight * 0.5^(ageSec / halfLifeSec).
 *
 * When accommodationEnabled is true, gaze/no-face/blur/latency thresholds are relaxed
 * (weight scaled down by 0.45x) to avoid penalizing assistive setups or neurodivergent traits.
 */
export function computeRiskScore(
  events: ProctoringEvent[],
  options?: {
    nowSec?: number;
    halfLifeSec?: number;
    accommodationEnabled?: boolean;
  }
): RiskComputationResult {
  const halfLifeSec = options?.halfLifeSec ?? DEFAULT_DECAY_HALF_LIFE_SEC;
  const accommodation = Boolean(options?.accommodationEnabled);
  const maxOffset = events.reduce((m, e) => Math.max(m, e.offsetSec), 0);
  const nowSec = options?.nowSec ?? maxOffset;

  const RELAXED_TYPES = new Set<ProctoringEventType>([
    "looking_away",
    "no_face",
    "window_blur",
    "tab_blur",
    "unusual_latency",
    "fullscreen_exit",
  ]);

  let complementProduct = 1;
  const effectiveEvents: RiskComputationResult["effectiveEvents"] = [];

  for (const event of events) {
    if (event.nonPenalizing || event.type === "audio_only_fallback" || event.type === "baseline_liveness") {
      continue;
    }
    const baseWeight = event.weight ?? EVENT_SEVERITY_WEIGHTS[event.type] ?? 0;
    if (baseWeight <= 0) continue;

    const ageSec = Math.max(0, nowSec - event.offsetSec);
    const decayFactor = Math.pow(0.5, ageSec / halfLifeSec);
    const accommodationFactor = accommodation && RELAXED_TYPES.has(event.type) ? 0.45 : 1.0;
    const decayedWeight = Math.min(0.95, baseWeight * decayFactor * accommodationFactor);
    const confidence = Math.max(0, Math.min(1, event.confidence));
    const contribution = Math.min(0.95, decayedWeight * confidence);

    complementProduct *= 1 - contribution;
    effectiveEvents.push({
      eventId: event.id,
      type: event.type,
      decayedWeight: Number(decayedWeight.toFixed(4)),
      confidence: Number(confidence.toFixed(2)),
      contribution: Number(contribution.toFixed(4)),
    });
  }

  const score = Number(Math.max(0, Math.min(1, 1 - complementProduct)).toFixed(4));
  const mediumThreshold = accommodation ? 0.42 : 0.30;
  const highThreshold = accommodation ? 0.72 : 0.62;
  const level: RiskLevel =
    score >= highThreshold ? "HIGH" : score >= mediumThreshold ? "MEDIUM" : "LOW";

  return {
    score,
    level,
    effectiveEvents,
    disclaimer:
      "Flags need human review. Risk scores combine probabilistic signals with time decay and never auto-reject candidates. No facial emotion or AI-text-detector evidence is used.",
    requiresHumanReview: true,
    autoRejectAllowed: false,
  };
}

export function getCandidateGentleWarning(type: ProctoringEventType): string {
  switch (type) {
    case "fullscreen_exit":
      return "Gentle reminder: Please return to fullscreen mode so we can keep the interview environment consistent. If this happened accidentally or due to an accessibility tool, you can add an explanation.";
    case "tab_blur":
    case "window_blur":
      return "Gentle reminder: We noticed the interview tab lost focus. Please stay in this window during questions, or add an explanation anytime.";
    case "screen_share_stopped":
      return "Your screen share stopped. Please share your entire screen again to resume. Technical interruptions are never auto-penalized.";
    case "multiple_faces":
      return "Another person appeared in frame. Please ensure you're in a quiet private space if possible, or add context using the explanation button.";
    case "phone_detected":
      return "A handheld device may have appeared in frame. Please keep phones aside during the session; you can explain if this was a false positive.";
    case "audio_only_fallback":
      return "Switched to audio-only mode for smoother bandwidth. This is flagged only for transparency and is NOT penalized.";
    default:
      return "Gentle reminder: An environment event was noted for human review. You can continue normally and add an explanation for any flag.";
  }
}
