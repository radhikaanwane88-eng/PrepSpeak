import crypto from "node:crypto";
import type { AuditEntry, UserRole } from "@/lib/store/types";

export const GENESIS_AUDIT_HASH = "0".repeat(64);

export function computeAuditEntryHash(entry: Omit<AuditEntry, "entryHash">): string {
  const canonical = JSON.stringify({
    id: entry.id,
    orgId: entry.orgId,
    actorId: entry.actorId,
    actorEmail: entry.actorEmail,
    actorRole: entry.actorRole,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    metadata: entry.metadata,
    ipHash: entry.ipHash,
    createdAt: entry.createdAt,
    prevHash: entry.prevHash,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function buildAuditEntry(params: {
  orgId: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole | "candidate" | "system";
  action: AuditEntry["action"];
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipHash: string;
  prevHash: string;
}): AuditEntry {
  const base: Omit<AuditEntry, "entryHash"> = {
    id: `aud_${crypto.randomUUID()}`,
    orgId: params.orgId,
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    metadata: params.metadata ?? {},
    ipHash: params.ipHash,
    createdAt: new Date().toISOString(),
    prevHash: params.prevHash,
  };
  return {
    ...base,
    entryHash: computeAuditEntryHash(base),
  };
}

export function verifyAuditChain(entries: AuditEntry[]): {
  valid: boolean;
  brokenAtIndex: number | null;
} {
  let expectedPrev = GENESIS_AUDIT_HASH;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i };
    }
    const { entryHash, ...rest } = entry;
    if (computeAuditEntryHash(rest) !== entryHash) {
      return { valid: false, brokenAtIndex: i };
    }
    expectedPrev = entryHash;
  }
  return { valid: true, brokenAtIndex: null };
}

export function auditEntriesToCsv(entries: AuditEntry[]): string {
  const headers = [
    "id",
    "createdAt",
    "actorEmail",
    "actorRole",
    "action",
    "resourceType",
    "resourceId",
    "ipHash",
    "entryHash",
  ];
  const escape = (v: string) => `"${String(v).replaceAll('"', '""')}"`;
  const rows = entries.map((e) =>
    [
      e.id,
      e.createdAt,
      e.actorEmail,
      e.actorRole,
      e.action,
      e.resourceType,
      e.resourceId,
      e.ipHash,
      e.entryHash,
    ]
      .map(escape)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}
