import crypto from "node:crypto";
import { env } from "@/lib/env";
import type { MagicLinkRecord } from "@/lib/store/types";
import { hashIdentifier, timingSafeEqualStr } from "./crypto";

export interface MagicLinkClaims {
  jti: string;
  orgId: string;
  interviewId: string;
  candidateId: string;
  iat: number;
  exp: number;
}

export function signMagicLinkToken(params: {
  orgId: string;
  interviewId: string;
  candidateId: string;
  expiresInMinutes: number;
}): { token: string; claims: MagicLinkClaims } {
  const now = Math.floor(Date.now() / 1000);
  const claims: MagicLinkClaims = {
    jti: `ml_${crypto.randomUUID()}`,
    orgId: params.orgId,
    interviewId: params.interviewId,
    candidateId: params.candidateId,
    iat: now,
    exp: now + params.expiresInMinutes * 60,
  };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.secrets.magicLink)
    .update(payload)
    .digest("base64url");
  return { token: `${payload}.${sig}`, claims };
}

export function verifyMagicLinkSignature(
  token: string
): { valid: true; claims: MagicLinkClaims } | { valid: false; reason: string } {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "malformed_token" };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false, reason: "malformed_token" };
  const expected = crypto
    .createHmac("sha256", env.secrets.magicLink)
    .update(payload)
    .digest("base64url");
  if (!timingSafeEqualStr(sig, expected)) return { valid: false, reason: "invalid_signature" };

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as MagicLinkClaims;
    if (!claims.jti || !claims.interviewId || !claims.candidateId || !claims.exp) {
      return { valid: false, reason: "invalid_claims" };
    }
    if (claims.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, reason: "expired" };
    }
    return { valid: true, claims };
  } catch {
    return { valid: false, reason: "invalid_payload" };
  }
}

export interface ClaimEvaluationResult {
  allowed: boolean;
  reason?: string;
  eventAction?: "initial_claim" | "rejoin" | "blocked_second_session" | "device_change" | "ip_change";
  deviceChanged: boolean;
  ipChanged: boolean;
  updatedRecord: MagicLinkRecord;
}

/**
 * Enforces single-use binding, device fingerprint + IP binding, ONE active session,
 * rejoin logging, and invalidation after completion.
 */
export function evaluateMagicLinkClaim(
  record: MagicLinkRecord,
  params: {
    deviceFingerprint: string;
    ip: string;
    sessionId: string;
    nowIso?: string;
  }
): ClaimEvaluationResult {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const deviceHash = hashIdentifier(params.deviceFingerprint, "dev-v1");
  const ipHash = hashIdentifier(params.ip, "ip-v1");
  const updated: MagicLinkRecord = {
    ...record,
    rejoinLog: [...record.rejoinLog],
  };

  if (record.invalidatedAt) {
    return {
      allowed: false,
      reason: "link_invalidated_after_completion",
      deviceChanged: false,
      ipChanged: false,
      updatedRecord: updated,
    };
  }

  if (new Date(record.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return {
      allowed: false,
      reason: "link_expired",
      deviceChanged: false,
      ipChanged: false,
      updatedRecord: updated,
    };
  }

  // First-time claim: bind device + IP + active session
  if (!record.usedAt) {
    updated.usedAt = nowIso;
    updated.activeSessionId = params.sessionId;
    updated.boundDeviceHash = deviceHash;
    updated.boundIpHash = ipHash;
    updated.rejoinLog.push({
      at: nowIso,
      ipHash,
      deviceHash,
      action: "initial_claim",
    });
    return {
      allowed: true,
      eventAction: "initial_claim",
      deviceChanged: false,
      ipChanged: false,
      updatedRecord: updated,
    };
  }

  // Already claimed: allow ONLY ONE active session (matching sessionId)
  if (record.activeSessionId && record.activeSessionId !== params.sessionId) {
    updated.rejoinLog.push({
      at: nowIso,
      ipHash,
      deviceHash,
      action: "blocked_second_session",
    });
    return {
      allowed: false,
      reason: "active_session_exists",
      eventAction: "blocked_second_session",
      deviceChanged: record.boundDeviceHash !== deviceHash,
      ipChanged: record.boundIpHash !== ipHash,
      updatedRecord: updated,
    };
  }

  // Rejoin with same sessionId: detect device or IP changes and log every rejoin
  const deviceChanged = Boolean(record.boundDeviceHash && record.boundDeviceHash !== deviceHash);
  const ipChanged = Boolean(record.boundIpHash && record.boundIpHash !== ipHash);
  updated.rejoinCount += 1;
  updated.activeSessionId = params.sessionId;

  const action: ClaimEvaluationResult["eventAction"] = deviceChanged
    ? "device_change"
    : ipChanged
      ? "ip_change"
      : "rejoin";

  updated.rejoinLog.push({
    at: nowIso,
    ipHash,
    deviceHash,
    action,
  });

  return {
    allowed: true,
    eventAction: action,
    deviceChanged,
    ipChanged,
    updatedRecord: updated,
  };
}
