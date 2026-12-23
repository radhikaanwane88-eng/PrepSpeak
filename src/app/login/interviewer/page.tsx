"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GraduationCap, Sparkles, UserCheck } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Button, Card } from "@/components/ui";
import { TiltCard3D } from "@/components/ui/TiltCard3D";
import { VirtualInterviewerAvatar } from "@/components/ui/VirtualInterviewerAvatar";
import { useToast } from "@/components/providers/ToastProvider";

export default function InterviewerLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [roleTab, setRoleTab] = useState<"candidate" | "interviewer">("candidate");
  const [name, setName] = useState("Aarav Sharma");
  const [email, setEmail] = useState("aarav.student@campus.edu");
  const [cohort, setCohort] = useState("Final-year student");

  const handleEnter = (e: React.FormEvent) => {
    e.preventDefault();
    window.sessionStorage.setItem(
      "hs_portal_user",
      JSON.stringify({ name, email, cohort, role: roleTab })
    );
    toast(
      `Welcome, ${name}`,
      roleTab === "candidate"
        ? "Opening your AI Interview & Resume Match studio."
        : "Opening Human Interviewer live observation studio.",
      "success"
    );
    router.push(roleTab === "candidate" ? "/portal" : "/login/company");
  };

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-7">
            <TiltCard3D intensity={5} className="rounded-2xl">
              <Card className="p-6 sm:p-8">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-600 text-slate-950 shadow-lg">
                    {roleTab === "candidate" ? <GraduationCap className="h-5 w-5" /> : <UserCheck className="h-5 w-5" />}
                  </span>
                  <div>
                    <Badge tone="accent" className="mb-1">Interviewer &amp; Practice Portal</Badge>
                    <h1 className="text-2xl font-bold text-[var(--fg)]">Interviewer / Candidate Login</h1>
                  </div>
                </div>

                <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    onClick={() => setRoleTab("candidate")}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      roleTab === "candidate"
                        ? "bg-teal-600 text-white shadow"
                        : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    Student / Candidate
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleTab("interviewer")}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      roleTab === "interviewer"
                        ? "bg-indigo-600 text-white shadow"
                        : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    Human Interviewer
                  </button>
                </div>

                <form onSubmit={handleEnter} className="space-y-4">
                  <div>
                    <label htmlFor="i-name" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                      Full name
                    </label>
                    <input
                      id="i-name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="i-email" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                      Email address
                    </label>
                    <input
                      id="i-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                    />
                  </div>
                  {roleTab === "candidate" && (
                    <div>
                      <label htmlFor="i-cohort" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                        Who are you?
                      </label>
                      <select
                        id="i-cohort"
                        value={cohort}
                        onChange={(e) => setCohort(e.target.value)}
                        className="surface-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--fg)]"
                      >
                        <option>Final-year student</option>
                        <option>Fresh graduate</option>
                        <option>Campus placement aspirant</option>
                        <option>Experienced engineer</option>
                      </select>
                    </div>
                  )}
                  <Button type="submit" size="lg" className="w-full">
                    <Sparkles className="h-4 w-4" />
                    {roleTab === "candidate"
                      ? "Enter AI Interview & Resume Studio"
                      : "Continue to Interviewer Sign-In"}
                  </Button>
                </form>

                <div className="mt-5 flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <Link href="/login/company" className="text-indigo-400 hover:underline">
                    Switch to Company Login →
                  </Link>
                  <Link href="/auth/login" className="hover:text-[var(--fg)]">All Portals</Link>
                </div>
              </Card>
            </TiltCard3D>
          </div>

          <div className="flex flex-col items-center gap-4 text-center md:col-span-5">
            <VirtualInterviewerAvatar mode="virtual_human" state="speaking" audioLevel={0.45} />
            <Card className="w-full text-left text-xs text-[var(--fg-muted)]">
              <p className="font-semibold text-[var(--fg)]">Included in your portal:</p>
              <ul className="mt-2 space-y-1">
                <li>• Resume scanning &amp; JD skill matching</li>
                <li>• 3 modes: Voice-only, 3D Avatar &amp; Virtual Human</li>
                <li>• 5 rounds: Intro, Resume, Technical, Coding, Final HR</li>
                <li>• Live Gemini API + WebRTC video call + code review</li>
                <li>• Scorecards (7 criteria) &amp; session progress history</li>
              </ul>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
