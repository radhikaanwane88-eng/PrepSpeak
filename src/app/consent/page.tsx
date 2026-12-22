import Link from "next/link";
import { TopNav } from "@/components/layout/TopNav";
import { Badge, Card } from "@/components/ui";
import { Eye, Mic, Monitor, ShieldCheck, Video } from "lucide-react";

const ITEMS = [
  { icon: Video, title: "Camera Video", desc: "Used for the live WebRTC interview call and encrypted session recording. You can switch to audio-only if bandwidth drops (flagged, never penalized)." },
  { icon: Mic, title: "Microphone Audio", desc: "Streams to the real-time voice interviewer for live captions, turn detection, and second-voice diarization signals. No raw voiceprint database is stored." },
  { icon: Monitor, title: "Whole-Screen Share", desc: "Required during active questions so recruiters can review technical walkthroughs alongside timeline highlights." },
  { icon: Eye, title: "On-Device Proctoring", desc: "MediaPipe runs inside a Web Worker on your device. Only structured events and encrypted evidence snapshots leave the browser. No facial emotion analysis. No AI-text detector evidence." },
];

export default function ConsentOverviewPage() {
  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Badge tone="ok" className="mb-3">
          <ShieldCheck className="h-3 w-3" /> Plain-Language Consent
        </Badge>
        <h1 className="text-3xl font-bold text-[var(--fg)]">What happens during a HireSense AI interview</h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Before every interview starts, candidates explicitly review and accept each permission
          below, choose whether to enable accessibility accommodations, and see the exact retention period.
        </p>

        <div className="mt-6 space-y-3">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/12 text-[var(--accent)]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[var(--fg)]">{item.title}</h2>
                  <p className="mt-1 text-sm text-[var(--fg-muted)]">{item.desc}</p>
                </div>
              </Card>
            );
          })}
        </div>

        <p className="mt-6 text-xs text-[var(--fg-muted)]">
          Want your data removed?{" "}
          <Link href="/privacy" className="text-[var(--accent)] hover:underline">
            Submit a data-deletion request →
          </Link>
        </p>
      </main>
    </div>
  );
}
