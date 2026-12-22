"use client";

import React, { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import { RecruiterShell } from "@/components/layout/RecruiterShell";
import { Badge, Button, Card } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";
import type { DeletionRequest } from "@/lib/store/types";

export default function SettingsPage() {
  const { toast } = useToast();
  const [retentionDays, setRetentionDays] = useState(90);
  const [allowAccommodation, setAllowAccommodation] = useState(true);
  const [deletions, setDeletions] = useState<DeletionRequest[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/settings/retention")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.org) {
          setRetentionDays(d.org.retentionDays);
          setAllowAccommodation(d.org.allowAccommodationRelaxation);
        }
      });
    fetch("/api/privacy/deletion")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.requests && setDeletions(d.requests));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await secureFetch("/api/settings/retention", {
        method: "PATCH",
        body: JSON.stringify({
          retentionDays,
          allowAccommodationRelaxation: allowAccommodation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Update denied", data.error || "Admin role required.", "error");
        return;
      }
      toast("Retention updated", `New window: ${retentionDays} days.`, "success");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RecruiterShell demoMode>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--fg)]">
            <Settings className="h-6 w-6 text-[var(--accent)]" /> Data Retention &amp; Privacy Settings
          </h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Org admin controls for recording/snapshot expiry, accommodation policy, and candidate deletion queue.
          </p>
        </div>

        <Card className="space-y-4">
          <div>
            <label htmlFor="ret-days" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
              Media &amp; snapshot retention window (7–730 days)
            </label>
            <input
              id="ret-days"
              type="number"
              min={7}
              max={730}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="surface-subtle w-40 rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[var(--fg)]">
            <input
              type="checkbox"
              checked={allowAccommodation}
              onChange={(e) => setAllowAccommodation(e.target.checked)}
              className="h-4 w-4 accent-teal-500"
            />
            Allow candidates to enable accessibility/accommodation threshold relaxation
          </label>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving..." : "Save Retention Policy (Admin Only)"}
          </Button>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Candidate Data-Deletion Requests</h2>
          {deletions.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No open deletion requests.</p>
          ) : (
            deletions.map((d) => (
              <div key={d.id} className="surface-subtle flex items-center justify-between rounded-xl p-3 text-xs">
                <div>
                  <p className="font-semibold text-[var(--fg)]">{d.email}</p>
                  <p className="text-[var(--fg-muted)]">{d.reason}</p>
                </div>
                <Badge tone="warn">{d.status.toUpperCase()}</Badge>
              </div>
            ))
          )}
        </Card>
      </div>
    </RecruiterShell>
  );
}
