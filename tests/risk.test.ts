import { describe, expect, it } from "vitest";
import {
  computeRiskScore,
  EVENT_SEVERITY_WEIGHTS,
  getCandidateGentleWarning,
} from "@/lib/risk";
import type { ProctoringEvent } from "@/lib/store/types";

function makeEvent(overrides: Partial<ProctoringEvent>): ProctoringEvent {
  const type = overrides.type ?? "tab_blur";
  return {
    id: overrides.id ?? `evt_${Math.random()}`,
    orgId: "org_1",
    interviewId: "int_1",
    type,
    weight: overrides.weight ?? EVENT_SEVERITY_WEIGHTS[type],
    confidence: overrides.confidence ?? 0.9,
    timestamp: new Date().toISOString(),
    offsetSec: overrides.offsetSec ?? 100,
    details: overrides.details ?? "test event",
    nonPenalizing: overrides.nonPenalizing,
  };
}

describe("Proctoring Risk Scoring (/lib/risk.ts)", () => {
  it("computes exact noisy-OR formula: 1 - PRODUCT(1 - w_i * c_i) with no decay at t=now", () => {
    const events = [
      makeEvent({ type: "phone_detected", weight: 0.48, confidence: 0.8, offsetSec: 200 }),
      makeEvent({ type: "multiple_faces", weight: 0.45, confidence: 0.9, offsetSec: 200 }),
    ];
    const expected = 1 - (1 - 0.48 * 0.8) * (1 - 0.45 * 0.9);
    const res = computeRiskScore(events, { nowSec: 200, halfLifeSec: 180 });
    expect(res.score).toBeCloseTo(expected, 3);
    expect(res.level).toBe("HIGH");
    expect(res.requiresHumanReview).toBe(true);
    expect(res.autoRejectAllowed).toBe(false);
  });

  it("applies exponential time decay so older events carry lower risk", () => {
    const recent = makeEvent({ type: "phone_detected", weight: 0.48, confidence: 0.9, offsetSec: 360 });
    const old = makeEvent({ type: "phone_detected", weight: 0.48, confidence: 0.9, offsetSec: 0 });
    const recentRes = computeRiskScore([recent], { nowSec: 360, halfLifeSec: 180 });
    const oldRes = computeRiskScore([old], { nowSec: 360, halfLifeSec: 180 });
    expect(oldRes.score).toBeLessThan(recentRes.score / 3);
  });

  it("never penalizes low-bandwidth audio_only_fallback or baseline_liveness", () => {
    const events = [
      makeEvent({ type: "audio_only_fallback", weight: 0, confidence: 1, nonPenalizing: true }),
      makeEvent({ type: "baseline_liveness", weight: 0, confidence: 1, nonPenalizing: true }),
    ];
    const res = computeRiskScore(events, { nowSec: 100 });
    expect(res.score).toBe(0);
    expect(res.level).toBe("LOW");
    expect(res.effectiveEvents).toHaveLength(0);
  });

  it("relaxes thresholds when accommodation mode is enabled", () => {
    const events = [
      makeEvent({ type: "looking_away", confidence: 0.9, offsetSec: 200 }),
      makeEvent({ type: "no_face", confidence: 0.85, offsetSec: 200 }),
      makeEvent({ type: "tab_blur", confidence: 0.85, offsetSec: 200 }),
    ];
    const standard = computeRiskScore(events, { nowSec: 200, accommodationEnabled: false });
    const relaxed = computeRiskScore(events, { nowSec: 200, accommodationEnabled: true });
    expect(relaxed.score).toBeLessThan(standard.score);
  });

  it("provides gentle warning copy emphasizing human review", () => {
    const msg = getCandidateGentleWarning("fullscreen_exit");
    expect(msg.toLowerCase()).toContain("gentle reminder");
    expect(msg.toLowerCase()).toContain("explanation");
  });
});
