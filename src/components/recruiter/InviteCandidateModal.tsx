"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Link2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";

const ALL_SKILLS = [
  "System Design",
  "Frontend & WebRTC",
  "Security & Privacy",
  "Backend & APIs",
  "AI Engineering",
  "Testing & Reliability",
];

export function InviteCandidateModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [roleTitle, setRoleTitle] = useState("Full-Stack Engineer");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [skills, setSkills] = useState<string[]>(["System Design", "Backend & APIs", "Security & Privacy"]);
  const [resumeClaim, setResumeClaim] = useState("");
  const [accommodationEnabled, setAccommodationEnabled] = useState(false);
  const [expiresInMinutes, setExpiresInMinutes] = useState(1440);
  const [submitting, setSubmitting] = useState(false);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [createdPath, setCreatedPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const toggleSkill = (sk: string) => {
    setSkills((prev) =>
      prev.includes(sk) ? prev.filter((s) => s !== sk) : [...prev, sk].slice(0, 6)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skills.length === 0) {
      toast("Select at least one skill", "Required for adaptive skill coverage.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      const res = await secureFetch("/api/recruiter/candidates", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          email,
          roleTitle,
          language,
          skillsTarget: skills,
          resumeClaims: resumeClaim.trim() ? [resumeClaim.trim()] : [],
          accommodationEnabled,
          expiresInMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Invite failed", data.error || "Requires Recruiter/Admin role.", "error");
        return;
      }
      setCreatedUrl(`${window.location.origin}${data.magicLink.path}`);
      setCreatedPath(data.magicLink.path);
      toast("Candidate invited", "Single-use signed magic link issued & audited.", "success");
      onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  const copyUrl = () => {
    if (!createdUrl) return;
    navigator.clipboard?.writeText(createdUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetAndClose = () => {
    setCreatedUrl(null);
    setCreatedPath(null);
    setFullName("");
    setEmail("");
    setResumeClaim("");
    setCopied(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Invite candidate"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="surface max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--fg)]">
                <UserPlus className="h-5 w-5 text-[var(--accent)]" /> Invite Candidate (Single-Use Link)
              </h2>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close modal"
                className="rounded p-1 text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createdUrl ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                    <Link2 className="h-4 w-4 text-emerald-500" /> Signed magic link ready
                  </p>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">
                    Bound to first device + IP, single active session, expires in {expiresInMinutes} min, invalidated after completion.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      readOnly
                      value={createdUrl}
                      className="surface-subtle flex-1 rounded-lg px-3 py-2 font-mono text-xs text-[var(--fg)]"
                    />
                    <Button size="sm" onClick={copyUrl}>
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  {createdPath && (
                    <Link
                      href={createdPath}
                      className="surface-subtle rounded-xl px-4 py-2 text-xs font-medium text-[var(--accent)]"
                    >
                      Open Link →
                    </Link>
                  )}
                  <Button size="sm" onClick={resetAndClose}>Done</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Full name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Riya Sen"
                      className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Email</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="riya@example.com"
                      className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Role title</label>
                    <input
                      required
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Language</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                      className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                    >
                      <option value="en">English</option>
                      <option value="hi">Hindi (हिन्दी)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">Link expiry</label>
                    <select
                      value={expiresInMinutes}
                      onChange={(e) => setExpiresInMinutes(Number(e.target.value))}
                      className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                    >
                      <option value={60}>1 hour</option>
                      <option value={1440}>24 hours</option>
                      <option value={4320}>3 days</option>
                      <option value={10080}>7 days</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]">Target skills (for adaptive coverage)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_SKILLS.map((sk) => {
                      const active = skills.includes(sk);
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "border-teal-500/50 bg-teal-500/15 text-teal-600 dark:text-teal-300"
                              : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                          }`}
                        >
                          {sk}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                    Resume claim to probe (optional)
                  </label>
                  <input
                    value={resumeClaim}
                    onChange={(e) => setResumeClaim(e.target.value)}
                    placeholder="e.g., Reduced p99 API latency by 65% using Redis caching"
                    className="surface-subtle w-full rounded-xl px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--fg)]">
                  <input
                    type="checkbox"
                    checked={accommodationEnabled}
                    onChange={(e) => setAccommodationEnabled(e.target.checked)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                  Pre-enable accessibility accommodation (relaxes proctoring thresholds)
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={resetAndClose}>Cancel</Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create & Issue Magic Link"}
                  </Button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
