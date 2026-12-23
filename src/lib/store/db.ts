import fs from "node:fs";
import path from "node:path";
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

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "hiresense-db.json");

interface SerializedState {
  version: number;
  updatedAt: string;
  orgs: Array<[string, Organization]>;
  users: Array<[string, RecruiterUser]>;
  candidates: Array<[string, CandidateProfile]>;
  interviews: Array<[string, InterviewSession]>;
  proctoringEvents: Array<[string, ProctoringEvent[]]>;
  consents: Array<[string, ConsentRecord]>;
  magicLinks: Array<[string, MagicLinkRecord]>;
  demoMagicToken: string;
  auditLog: AuditEntry[];
  deletionRequests: DeletionRequest[];
  encryptedBlobs: Array<[string, EncryptedBlob]>;
  customQuestions: CustomQuestion[];
}

function serialize(s: SeededState): SerializedState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    orgs: Array.from(s.orgs.entries()),
    users: Array.from(s.users.entries()),
    candidates: Array.from(s.candidates.entries()),
    interviews: Array.from(s.interviews.entries()),
    proctoringEvents: Array.from(s.proctoringEvents.entries()),
    consents: Array.from(s.consents.entries()),
    magicLinks: Array.from(s.magicLinks.entries()),
    demoMagicToken: s.demoMagicToken,
    auditLog: s.auditLog,
    deletionRequests: s.deletionRequests,
    encryptedBlobs: Array.from(s.encryptedBlobs.entries()),
    customQuestions: s.customQuestions,
  };
}

function deserialize(raw: SerializedState): SeededState {
  return {
    orgs: new Map(raw.orgs),
    users: new Map(raw.users),
    candidates: new Map(raw.candidates),
    interviews: new Map(raw.interviews),
    proctoringEvents: new Map(raw.proctoringEvents),
    consents: new Map(raw.consents),
    magicLinks: new Map(raw.magicLinks),
    demoMagicToken: raw.demoMagicToken,
    auditLog: raw.auditLog,
    deletionRequests: raw.deletionRequests,
    encryptedBlobs: new Map(raw.encryptedBlobs),
    customQuestions: raw.customQuestions,
  };
}

function loadFromDisk(): SeededState | null {
  try {
    if (process.env.NODE_ENV === "test") return null;
    if (!fs.existsSync(DB_FILE)) return null;
    const content = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(content) as SerializedState;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.customQuestions)) {
      return null;
    }
    return deserialize(parsed);
  } catch {
    return null;
  }
}

let writeQueued = false;
function persistToDisk(s: SeededState): void {
  if (process.env.NODE_ENV === "test") return;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(serialize(s)), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    if (!writeQueued) {
      writeQueued = true;
      setTimeout(() => {
        writeQueued = false;
      }, 100);
    }
  }
}

const g = globalThis as typeof globalThis & { __hsState?: SeededState };

function state(): SeededState {
  if (!g.__hsState) {
    g.__hsState = loadFromDisk() ?? createSeededState();
    persistToDisk(g.__hsState);
  }
  return g.__hsState;
}

function save(): void {
  if (g.__hsState) persistToDisk(g.__hsState);
}

export const db = {
  getStorageInfo(): { engine: "persistent_file" | "memory_test"; path: string; sizeBytes: number } {
    try {
      const exists = fs.existsSync(DB_FILE);
      return {
        engine: process.env.NODE_ENV === "test" ? "memory_test" : "persistent_file",
        path: DB_FILE,
        sizeBytes: exists ? fs.statSync(DB_FILE).size : 0,
      };
    } catch {
      return { engine: "persistent_file", path: DB_FILE, sizeBytes: 0 };
    }
  },

  resetDemoState(): { demoMagicToken: string; candidateCount: number } {
    g.__hsState = createSeededState();
    save();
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
    save();
    return updated;
  },

  findUserByEmail(email: string): RecruiterUser | undefined {
    const target = email.toLowerCase();
    for (const u of state().users.values()) {
      if (u.email.toLowerCase() === target) return u;
    }
    return undefined;
  },

  addUser(user: RecruiterUser): RecruiterUser {
    state().users.set(user.id, user);
    save();
    return user;
  },

  listUsers(orgId: string): RecruiterUser[] {
    return Array.from(state().users.values()).filter((u) => u.orgId === orgId);
  },

  listCandidates(orgId: string): CandidateProfile[] {
    return Array.from(state().candidates.values()).filter((c) => c.orgId === orgId);
  },

  getCandidate(id: string): CandidateProfile | undefined {
    return state().candidates.get(id);
  },

  addCandidate(candidate: CandidateProfile): CandidateProfile {
    state().candidates.set(candidate.id, candidate);
    save();
    return candidate;
  },

  updateCandidate(id: string, patch: Partial<CandidateProfile>): CandidateProfile | undefined {
    const existing = state().candidates.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    state().candidates.set(id, updated);
    save();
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
    save();
    return session;
  },

  getProctoringEvents(interviewId: string): ProctoringEvent[] {
    return state().proctoringEvents.get(interviewId) ?? [];
  },

  addProctoringEvent(event: ProctoringEvent): ProctoringEvent[] {
    const list = [...(state().proctoringEvents.get(event.interviewId) ?? []), event];
    state().proctoringEvents.set(event.interviewId, list);
    save();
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
    save();
    return updated;
  },

  saveConsent(record: ConsentRecord): ConsentRecord {
    state().consents.set(record.interviewId, record);
    save();
    return record;
  },

  getConsent(interviewId: string): ConsentRecord | undefined {
    return state().consents.get(interviewId);
  },

  saveMagicLink(record: MagicLinkRecord): MagicLinkRecord {
    state().magicLinks.set(record.jti, record);
    save();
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
    if (count > 0) save();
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
    save();
    return entry;
  },

  listAudit(orgId: string): AuditEntry[] {
    return state().auditLog.filter((a) => a.orgId === orgId);
  },

  addDeletionRequest(req: DeletionRequest): DeletionRequest {
    state().deletionRequests.unshift(req);
    save();
    return req;
  },

  listDeletionRequests(orgId: string): DeletionRequest[] {
    return state().deletionRequests.filter((d) => d.orgId === orgId);
  },

  putEncryptedBlob(
    key: string,
    plaintext: string | Buffer,
    contentType: string,
    retentionDays: number
  ): EncryptedBlob {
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
    save();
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
    save();
    return question;
  },

  updateQuestion(
    id: string,
    orgId: string,
    patch: Partial<CustomQuestion>
  ): CustomQuestion | undefined {
    const list = state().customQuestions;
    const idx = list.findIndex((q) => q.id === id && q.orgId === orgId);
    if (idx === -1) return undefined;
    const updated = { ...list[idx], ...patch };
    list[idx] = updated;
    save();
    return updated;
  },

  deleteQuestion(id: string, orgId: string): boolean {
    const list = state().customQuestions;
    const idx = list.findIndex((q) => q.id === id && q.orgId === orgId);
    if (idx === -1) return false;
    list.splice(idx, 1);
    save();
    return true;
  },
};
