import { describe, expect, it } from "vitest";
import {
  evaluateMagicLinkClaim,
  signMagicLinkToken,
  verifyMagicLinkSignature,
} from "@/lib/security/magic-link";
import {
  createSignedUrlToken,
  decryptAtRest,
  encryptAtRest,
  verifySignedUrlToken,
} from "@/lib/security/crypto";
import { hasRequiredRole, signRecruiterSession, verifyRecruiterSessionToken } from "@/lib/security/auth";
import { generateCsrfToken, validateCsrfPair } from "@/lib/security/csrf";
import { buildAuditEntry, GENESIS_AUDIT_HASH, verifyAuditChain } from "@/lib/security/audit";
import { checkRateLimit, resetMemoryRateLimits } from "@/lib/security/rate-limit";
import { createCandidateSchema } from "@/lib/security/validation";
import type { MagicLinkRecord } from "@/lib/store/types";

describe("Security Foundation (Tokens, Session, Crypto, Audit, RBAC, CSRF)", () => {
  it("signs, verifies, and rejects tampered magic links", () => {
    const { token, claims } = signMagicLinkToken({
      orgId: "org_1",
      interviewId: "int_1",
      candidateId: "cand_1",
      expiresInMinutes: 60,
    });
    const ok = verifyMagicLinkSignature(token);
    expect(ok.valid).toBe(true);
    if (ok.valid) expect(ok.claims.jti).toBe(claims.jti);

    const tampered = token.slice(0, -3) + "xxx";
    expect(verifyMagicLinkSignature(tampered).valid).toBe(false);
  });

  it("enforces single-use device+IP binding, ONE active session, rejoin logging, and invalidation", () => {
    const baseRecord: MagicLinkRecord = {
      id: "ml_1",
      jti: "jti_1",
      orgId: "org_1",
      interviewId: "int_1",
      candidateId: "cand_1",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      rejoinCount: 0,
      rejoinLog: [],
      createdAt: new Date().toISOString(),
    };

    // Initial claim
    const first = evaluateMagicLinkClaim(baseRecord, {
      deviceFingerprint: "device-A",
      ip: "10.0.0.1",
      sessionId: "sess-1",
    });
    expect(first.allowed).toBe(true);
    expect(first.eventAction).toBe("initial_claim");

    // Second concurrent session MUST be blocked
    const secondSess = evaluateMagicLinkClaim(first.updatedRecord, {
      deviceFingerprint: "device-A",
      ip: "10.0.0.1",
      sessionId: "sess-2",
    });
    expect(secondSess.allowed).toBe(false);
    expect(secondSess.reason).toBe("active_session_exists");

    // Same session rejoin from different IP is allowed but logged & flagged
    const rejoinIp = evaluateMagicLinkClaim(secondSess.updatedRecord, {
      deviceFingerprint: "device-A",
      ip: "192.168.1.9",
      sessionId: "sess-1",
    });
    expect(rejoinIp.allowed).toBe(true);
    expect(rejoinIp.ipChanged).toBe(true);
    expect(rejoinIp.updatedRecord.rejoinCount).toBe(1);

    // Invalidated after completion MUST block reuse
    const invalidated = evaluateMagicLinkClaim(
      { ...rejoinIp.updatedRecord, invalidatedAt: new Date().toISOString() },
      { deviceFingerprint: "device-A", ip: "10.0.0.1", sessionId: "sess-1" }
    );
    expect(invalidated.allowed).toBe(false);
    expect(invalidated.reason).toBe("link_invalidated_after_completion");
  });

  it("encrypts and decrypts snapshots/recordings with AES-256-GCM", () => {
    const secretText = "sensitive-snapshot-bytes-12345";
    const encrypted = encryptAtRest(secretText);
    expect(encrypted.ciphertextBase64).not.toContain(secretText);
    const decrypted = decryptAtRest(encrypted).toString("utf8");
    expect(decrypted).toBe(secretText);
  });

  it("issues and validates short-lived signed URLs", () => {
    const { token } = createSignedUrlToken("snapshots/int_1/a.enc", "org_1", 120);
    const check = verifySignedUrlToken(token);
    expect(check.valid).toBe(true);

    const expired = createSignedUrlToken("snapshots/int_1/a.enc", "org_1", -5);
    const badCheck = verifySignedUrlToken(expired.token);
    expect(badCheck.valid).toBe(false);
  });

  it("enforces recruiter RBAC & CSRF double-submit", () => {
    const sessionToken = signRecruiterSession({
      id: "u1",
      orgId: "org_1",
      email: "r@hiresense.ai",
      name: "Recruiter",
      role: "recruiter",
    });
    const decoded = verifyRecruiterSessionToken(sessionToken);
    expect(decoded?.role).toBe("recruiter");
    expect(hasRequiredRole("admin", "recruiter")).toBe(true);
    expect(hasRequiredRole("viewer", "recruiter")).toBe(false);

    const csrf = generateCsrfToken();
    expect(validateCsrfPair(csrf, csrf)).toBe(true);
    expect(validateCsrfPair(csrf, "wrong")).toBe(false);
  });

  it("verifies immutable SHA-256 audit hash chain and catches tampering", () => {
    const e1 = buildAuditEntry({
      orgId: "org_1",
      actorId: "u1",
      actorEmail: "admin@hiresense.ai",
      actorRole: "admin",
      action: "auth.login",
      resourceType: "session",
      resourceId: "u1",
      ipHash: "ip1",
      prevHash: GENESIS_AUDIT_HASH,
    });
    const e2 = buildAuditEntry({
      orgId: "org_1",
      actorId: "u1",
      actorEmail: "admin@hiresense.ai",
      actorRole: "admin",
      action: "score.override",
      resourceType: "interview",
      resourceId: "int_1",
      ipHash: "ip1",
      prevHash: e1.entryHash,
    });
    expect(verifyAuditChain([e1, e2]).valid).toBe(true);

    const tampered = { ...e2, resourceId: "int_TAMPERED" };
    expect(verifyAuditChain([e1, tampered]).valid).toBe(false);
    expect(verifyAuditChain([e1, tampered]).brokenAtIndex).toBe(1);
  });

  it("enforces sliding-window rate limits", async () => {
    resetMemoryRateLimits();
    for (let i = 0; i < 15; i++) {
      const r = await checkRateLimit("auth", "test-ip");
      expect(r.allowed).toBe(true);
    }
    const blocked = await checkRateLimit("auth", "test-ip");
    expect(blocked.allowed).toBe(false);
  });

  it("validates new candidate invite payloads strictly with zod", () => {
    const valid = createCandidateSchema.safeParse({
      fullName: "Riya Sen",
      email: "riya@example.com",
      roleTitle: "Full-Stack Engineer",
      language: "hi",
      skillsTarget: ["System Design", "Security & Privacy"],
      resumeClaims: ["Cut latency by 60%"],
      accommodationEnabled: true,
      expiresInMinutes: 1440,
    });
    expect(valid.success).toBe(true);

    const invalid = createCandidateSchema.safeParse({
      fullName: "A",
      email: "not-an-email",
      roleTitle: "",
      expiresInMinutes: 5,
    });
    expect(invalid.success).toBe(false);
  });
});
