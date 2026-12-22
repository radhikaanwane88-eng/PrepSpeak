"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Button, Card } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  { email: "admin@hiresense.ai", role: "Admin", desc: "Retention settings, roles, full audit & overrides" },
  { email: "recruiter@hiresense.ai", role: "Recruiter", desc: "Live observe, compare, override & Shortlist/Reject" },
  { email: "viewer@hiresense.ai", role: "Viewer", desc: "Read-only dashboard & candidate review" },
];

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("admin@hiresense.ai");
  const [password, setPassword] = useState("DemoPassword123!");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await secureFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("Sign-in failed", data.error || "Check credentials", "error");
        return;
      }
      toast("Signed in", `Welcome back, ${data.user.name}`, "success");
      router.push("/recruiter");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 md:grid-cols-12">
          <Card className="md:col-span-7">
            <div className="mb-5 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-[var(--accent)]">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-[var(--fg)]">Recruiter Portal Sign-In</h1>
                <p className="text-xs text-[var(--fg-muted)]">Org-scoped RBAC session with CSRF &amp; audit logging</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full" size="lg">
                {loading ? "Signing in..." : "Sign in to Command Center"}
              </Button>
            </form>
            <p className="mt-4 text-center text-xs text-[var(--fg-muted)]">
              Are you a candidate? Open the single-use magic link sent to your email.{" "}
              <Link href="/" className="text-[var(--accent)] hover:underline">Back home</Link>
            </p>
          </Card>

          <Card className="flex flex-col justify-between md:col-span-5">
            <div>
              <Badge tone="accent" className="mb-3">
                <ShieldCheck className="h-3 w-3" /> Seeded Demo Accounts
              </Badge>
              <p className="mb-3 text-xs text-[var(--fg-muted)]">
                Password for all demo accounts:{" "}
                <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[var(--fg)]">
                  DemoPassword123!
                </code>
              </p>
              <div className="space-y-2.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword("DemoPassword123!");
                    }}
                    className="surface-subtle w-full rounded-xl p-3 text-left transition hover:border-teal-500/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--fg)]">{acc.role}</span>
                      <span className="font-mono text-[11px] text-[var(--accent)]">{acc.email}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{acc.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
