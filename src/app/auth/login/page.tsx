import Link from "next/link";
import { ArrowRight, Building2, GraduationCap } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Card } from "@/components/ui";
import { TiltCard3D } from "@/components/ui/TiltCard3D";

export default function DualLoginGatewayPage() {
  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <Badge tone="accent" className="mb-3">Choose Your Portal</Badge>
          <h1 className="text-3xl font-bold text-[var(--fg)] sm:text-4xl">
            Two dedicated workspaces for complete hiring &amp; prep
          </h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">
            Separate secure sign-in flows for Companies and Interviewers / Candidates.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <TiltCard3D intensity={7} className="rounded-2xl">
            <Card className="flex h-full flex-col justify-between p-8">
              <div>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-600 text-slate-950 shadow-lg">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <Badge tone="accent" className="mb-2">Students &amp; Interviewers</Badge>
                <h2 className="text-2xl font-bold text-[var(--fg)]">Interviewer / Candidate Login</h2>
                <p className="mt-2 text-sm text-[var(--fg-muted)]">
                  Scan your resume &amp; JD, choose Voice-only, 3D Animated Avatar, or Virtual Human
                  mode, practice live coding with AI review, and track session progress.
                </p>
              </div>
              <Link
                href="/login/interviewer"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-500"
              >
                Open Interviewer / Candidate Login <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </TiltCard3D>

          <TiltCard3D intensity={7} className="rounded-2xl">
            <Card className="flex h-full flex-col justify-between p-8">
              <div>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg">
                  <Building2 className="h-6 w-6" />
                </span>
                <Badge tone="indigo" className="mb-2">Companies &amp; Recruiters</Badge>
                <h2 className="text-2xl font-bold text-[var(--fg)]">Company Login</h2>
                <p className="mt-2 text-sm text-[var(--fg-muted)]">
                  Update interview questions across all 5 rounds, issue signed single-use links,
                  join/observe live WebRTC video calls, and review evidence-backed scorecards.
                </p>
              </div>
              <Link
                href="/login/company"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Open Company Login <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </TiltCard3D>
        </div>
      </main>
    </div>
  );
}
