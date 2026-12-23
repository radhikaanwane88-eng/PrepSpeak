"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Lock, ShieldCheck } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Button, Card } from "@/components/ui";
import { TiltCard3D } from "@/components/ui/TiltCard3D";
import { Avatar3D } from "@/components/ui/Avatar3D";
import { useToast } from "@/components/providers/ToastProvider";
import { secureFetch } from "@/lib/utils";

const COMPANY_ACCOUNTS = [
  { email: "admin@hiresense.ai", role: "Company Admin", desc: "Manage question bank, retention, roles, full audit & overrides" },
  { email: "recruiter@hiresense.ai", role: "Recruiter", desc: "Edit questions, invite candidates, live video observe & shortlist" },
  { email: "viewer@hiresense.ai", role: "Hiring Manager (Viewer)", desc: "Read-only scorecards, comparisons & fairness analytics" },
];

export default function CompanyLoginPage() {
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
        toast("Company sign-in failed", data.error || "Check credentials", "error");
        return;
      }
      toast("Company workspace ready", `Welcome, ${data.user.name}`, "success");
      router.push("/recruiter");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-7">
            <TiltCard3D intensity={5} className="rounded-2xl">
              <Card className="p-6 sm:p-8">
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-teal-500 text-white shadow-lg">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div>
                    <Badge tone="indigo" className="mb-1">Company Portal</Badge>
                    <h1 className="text-2xl font-bold text-[var(--fg)]">Company Sign-In</h1>
                  </div>
                </div>
                <p className="mb-5 text-xs text-[var(--fg-muted)]">
                  Update interview questions, configure rounds &amp; difficulty, match resumes to JDs,
                  observe live WebRTC video calls, and review evidence-backed scorecards.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="c-email" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                      Company email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-password" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                      Password
                    </label>
                    <input
                      id="c-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                    />
                  </div>
                  <Button type="submit" disabled={loading} size="lg" className="w-full">
                    <Lock className="h-4 w-4" />
                    {loading ? "Signing in..." : "Sign in to Company Workspace"}
                  </Button>
                </form>

                <div className="mt-5 flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <Link href="/login/interviewer" className="text-[var(--accent)] hover:underline">
                    Switch to Interviewer / Candidate Login →
                  </Link>
                  <Link href="/auth/login" className="hover:text-[var(--fg)]">All Portals</Link>
                </div>
              </Card>
            </TiltCard3D>
          </div>

          <div className="space-y-4 md:col-span-5">
            <div className="flex justify-center">
              <Avatar3D size={160} audioLevel={0.35} state="thinking" />
            </div>
            <Card className="space-y-2.5">
              <Badge tone="accent">
                <ShieldCheck className="h-3 w-3" /> Demo Company Accounts
              </Badge>
              <p className="text-[11px] text-[var(--fg-muted)]">
                Password: <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[var(--fg)]">DemoPassword123!</code>
              </p>
              {COMPANY_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword("DemoPassword123!");
                  }}
                  className="surface-subtle w-full rounded-xl p-2.5 text-left transition hover:border-indigo-500/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--fg)]">{acc.role}</span>
                    <span className="font-mono text-[10px] text-indigo-400">{acc.email}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{acc.desc}</p>
                </button>
              ))}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
