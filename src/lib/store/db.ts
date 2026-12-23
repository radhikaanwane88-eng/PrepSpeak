import { createSeededState, type SeededState } from "./seed";
import { buildAuditEntry, GENESIS_AUDIT_HASH } from "@/lib/security/audit";
import { decryptAtRest, encryptAtRest } from "@/lib/security/crypto";
import type {
  AuditEntry,
  CandidateProfile,
  ConsentRecord,
  CustomQuestion,
  DeletionRequest,
  EncryptedBlob,
  InterviewSession,
  MagicLinkRecord,
  Organization,
  ProctoringEvent,
  RecruiterUser,
  UserRole,
} from "./types";

const g = globalThis as typeof globalThis & { __hsState?: SeededState };

function state(): SeededState {
  if (!g.__hsState) {
    g.__hsState = createSeededState();
  }
  return g.__hsState;
}

export const db = {
  resetDemoState(): { demoMagicToken: string; candidateCount: number } {
    g.__hsState = createSeededState();
    return {
      demoMagicToken: g.__hsState.demoMagicToken,
      candidateCount: g.__hsState.candidates.size,
    };
  },

  getDemoMagicToken(): string {
    return state().demoMagicToken;
  },

  getOrg(orgId: string): Organization | undefined {
    return state().orgs.get(orgId);
  },

  updateOrg(orgId: string, patch: Partial<Organization>): Organization | undefined {
    const existing = state().orgs.get(orgId);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    state().orgs.set(orgId, updated);
    return updated;
  },

  findUserByEmail(email: string): RecruiterUser | undefined {
    const target = email.toLowerCase();
    for (const u of state().users.values()) {
      if (u.email.toLowerCase() === target) return u;
    }
    return undefined;
  },

  listCandidates(orgId: string): CandidateProfile[] {
    return Array.from(state().candidates.values()).filter((c) => c.orgId === orgId);
  },

  getCandidate(id: string): CandidateProfile | undefined {
    return state().candidates.get(id);
  },

  addCandidate(candidate: CandidateProfile): CandidateProfile {
    state().candidates.set(candidate.id, candidate);
    return candidate;
  },

  updateCandidate(id: string, patch: Partial<CandidateProfile>): CandidateProfile | undefined {
    const existing = state().candidates.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    state().candidates.set(id, updated);
    return updated;
  },

  listInterviews(orgId: string): InterviewSession[] {
    return Array.from(state().interviews.values()).filter((i) => i.orgId === orgId);
  },

  getInterview(id: string): InterviewSession | undefined {
    return state().interviews.get(id);
  },

  getInterviewByCandidate(candidateId: string): InterviewSession | undefined {
    for (const i of state().interviews.values()) {
      if (i.candidateId === candidateId) return i;
    }
    return undefined;
  },

  saveInterview(session: InterviewSession): InterviewSession {
    state().interviews.set(session.id, session);
    return session;
  },

  getProctoringEvents(interviewId: string): ProctoringEvent[] {
    return state().proctoringEvents.get(interviewId) ?? [];
  },

  addProctoringEvent(event: ProctoringEvent): ProctoringEvent[] {
    const list = [...(state().proctoringEvents.get(event.interviewId) ?? []), event];
    state().proctoringEvents.set(event.interviewId, list);
    return list;
  },

  updateProctoringEvent(
    interviewId: string,
    eventId: string,
    patch: Partial<ProctoringEvent>
  ): ProctoringEvent | undefined {
    const list = state().proctoringEvents.get(interviewId) ?? [];
    const idx = list.findIndex((e) => e.id === eventId);
    if (idx === -1) return undefined;
    const updated = { ...list[idx], ...patch };
    list[idx] = updated;
    state().proctoringEvents.set(interviewId, list);
    return updated;
  },

  saveConsent(record: ConsentRecord): ConsentRecord {
    state().consents.set(record.interviewId, record);
    return record;
  },

  getConsent(interviewId: string): ConsentRecord | undefined {
    return state().consents.get(interviewId);
  },

  saveMagicLink(record: MagicLinkRecord): MagicLinkRecord {
    state().magicLinks.set(record.jti, record);
    return record;
  },

  getMagicLinkByJti(jti: string): MagicLinkRecord | undefined {
    return state().magicLinks.get(jti);
  },

  invalidateMagicLinksForInterview(interviewId: string): number {
    let count = 0;
    const nowIso = new Date().toISOString();
    for (const [jti, rec] of state().magicLinks.entries()) {
      if (rec.interviewId === interviewId && !rec.invalidatedAt) {
        state().magicLinks.set(jti, { ...rec, invalidatedAt: nowIso, activeSessionId: undefined });
        count++;
      }
    }
    return count;
  },

  appendAudit(params: {
    orgId: string;
    actorId: string;
    actorEmail: string;
    actorRole: UserRole | "candidate" | "system";
    action: AuditEntry["action"];
    resourceType: string;
    resourceId: string;
    metadata?: Record<string, unknown>;
    ipHash: string;
  }): AuditEntry {
    const log = state().auditLog;
    const prevHash = log.length ? log[log.length - 1].entryHash : GENESIS_AUDIT_HASH;
    const entry = buildAuditEntry({ ...params, prevHash });
    log.push(entry);
    return entry;
  },

  listAudit(orgId: string): AuditEntry[] {
    return state().auditLog.filter((a) => a.orgId === orgId);
  },

  addDeletionRequest(req: DeletionRequest): DeletionRequest {
    state().deletionRequests.unshift(req);
    return req;
  },

  listDeletionRequests(orgId: string): DeletionRequest[] {
    return state().deletionRequests.filter((d) => d.orgId === orgId);
  },

  putEncryptedBlob(key: string, plaintext: string | Buffer, contentType: string, retentionDays: number): EncryptedBlob {
    const enc = encryptAtRest(plaintext);
    const now = Date.now();
    const blob: EncryptedBlob = {
      key,
      contentType,
      ...enc,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + retentionDays * 86400 * 1000).toISOString(),
    };
    state().encryptedBlobs.set(key, blob);
    return blob;
  },

  getDecryptedBlob(key: string): { contentType: string; data: Buffer } | null {
    const blob = state().encryptedBlobs.get(key);
    if (!blob) return null;
    if (new Date(blob.expiresAt).getTime() < Date.now()) return null;
    return {
      contentType: blob.contentType,
      data: decryptAtRest(blob),
    };
  },

  listQuestions(orgId: string): CustomQuestion[] {
    return state().customQuestions.filter((q) => q.orgId === orgId);
  },

  addQuestion(question: CustomQuestion): CustomQuestion {
    state().customQuestions.unshift(question);
    return question;
  },

  updateQuestion(id: string, orgId: string, patch: Partial<CustomQuestion>): CustomQuestion | undefined {
    const list = state().customQuestions;
    const idx = list.findIndex((q) => q.id === id && q.orgId === orgId);
    if (idx === -1) return undefined;
    const updated = { ...list[idx], ...patch };
    list[idx] = updated;
    return updated;
  },

  deleteQuestion(id: string, orgId: string): boolean {
    const list = state().customQuestions;
    const idx = list.findIndex((q) => q.id === id && q.orgId === orgId);
    if (idx === -1) return false;
    list.splice(idx, 1);
    return true;
  },
};
