import { EventEmitter } from "node:events";

export interface LiveStreamEvent {
  type:
    | "turn"
    | "proctoring_flag"
    | "high_risk_alert"
    | "transcript_partial"
    | "participant_update"
    | "score_override"
    | "decision"
    | "bandwidth_change";
  orgId: string;
  interviewId: string;
  payload: Record<string, unknown>;
  at: string;
}

const g = globalThis as typeof globalThis & { __hsEventBus?: EventEmitter };
if (!g.__hsEventBus) {
  g.__hsEventBus = new EventEmitter();
  g.__hsEventBus.setMaxListeners(100);
}

export const liveEventBus = g.__hsEventBus;

export function publishLiveEvent(event: Omit<LiveStreamEvent, "at">): void {
  const full: LiveStreamEvent = {
    ...event,
    at: new Date().toISOString(),
  };
  liveEventBus.emit(`org:${event.orgId}`, full);
  liveEventBus.emit(`interview:${event.interviewId}`, full);
}
