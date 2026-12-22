"use client";

import React, { useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Button, Card } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";

export default function PrivacyPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await secureFetch("/api/privacy/deletion", {
        method: "POST",
        body: JSON.stringify({ email, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Request failed", data.error || "Please check fields.", "error");
        return;
      }
      setSubmittedId(data.request.id);
      toast("Deletion request received", "Logged to the immutable audit trail.", "success");
      setEmail("");
      setReason("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Badge tone="ok" className="mb-3">
          <ShieldCheck className="h-3 w-3" /> Privacy &amp; Data Rights
        </Badge>
        <h1 className="text-3xl font-bold text-[var(--fg)]">Retention Policy &amp; Data Deletion</h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          We minimize biometric exposure by design: proctoring runs on-device, only structured
          events and AES-256-GCM encrypted evidence snapshots leave your browser, and we never
          maintain a continuous face-embedding database.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card>
            <h2 className="text-sm font-semibold text-[var(--fg)]">Default Retention Window</h2>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              Recordings and evidence snapshots expire automatically after your organization&apos;s
              configured window (default 90 days, adjustable 7–730 days by org admin).
            </p>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-[var(--fg)]">What We Never Do</h2>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              No facial emotion analysis. No AI-text-detector scores. No automated hiring
              rejections. Every access to recordings uses a short-lived signed URL and is audited.
            </p>
          </Card>
        </div>

        <Card className="mt-6">
          <div className="mb-4 flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--fg)]">Request Candidate Data Deletion</h2>
          </div>

          {submittedId ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-[var(--fg)]">
              Your deletion request has been logged (reference{" "}
              <code className="font-mono font-semibold">{submittedId}</code>). Our privacy admin
              will purge recordings, snapshots, and transcripts within the SLA.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="del-email" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                  Candidate email address
                </label>
                <input
                  id="del-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                  placeholder="candidate@example.com"
                />
              </div>
              <div>
                <label htmlFor="del-reason" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                  Request details / scope
                </label>
                <textarea
                  id="del-reason"
                  rows={3}
                  required
                  minLength={5}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                  placeholder="Please delete my interview recording, snapshots, and transcript."
                />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Deletion Request"}
              </Button>
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
