"use client";

import React, { useEffect, useState } from "react";
import { Download, Lock, ShieldCheck } from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Card } from "@/components/ui";
import type { AuditEntry } from "@/lib/store/types";

export default function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [integrity, setIntegrity] = useState<{ valid: boolean; brokenAtIndex: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/audit")
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          setError(d.error || "Requires Recruiter or Admin role.");
          return;
        }
        const d = await r.json();
        setEntries(d.entries || []);
        setIntegrity(d.integrity);
      });
  }, []);

  return (
    <RecruiterShell demoMode>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--fg)]">
              <Lock className="h-6 w-6 text-[var(--accent)]" /> Immutable Audit Log
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              SHA-256 hash-chained log of logins, candidate views, overrides, signed URLs, and exports.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {integrity && (
              <Badge tone={integrity.valid ? "ok" : "danger"}>
                <ShieldCheck className="h-3 w-3" />
                {integrity.valid ? "Hash Chain Valid" : `Tamper at #${integrity.brokenAtIndex}`}
              </Badge>
            )}
            <a
              href="/api/audit?format=csv"
              className="surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--fg)]"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
          </div>
        </div>

        {error ? (
          <Card className="text-sm text-red-500">{error}</Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-4 py-3 font-mono text-[var(--fg-muted)]">
                      {new Date(e.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-[var(--fg)]">{e.actorEmail}</span>{" "}
                      <span className="text-[var(--fg-muted)]">({e.actorRole})</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="accent">{e.action}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--fg-muted)]">
                      {e.resourceType}:{e.resourceId}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-[var(--fg-muted)]">
                      {e.entryHash.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </RecruiterShell>
  );
}
