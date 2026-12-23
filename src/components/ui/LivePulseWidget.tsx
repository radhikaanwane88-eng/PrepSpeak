"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Database, ExternalLink, Github, Globe, Radio, RefreshCw } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { CountUp } from "@/components/ui/CountUp";

interface PulseData {
  fetchedAt: string;
  externalLive: boolean;
  livePlatform: {
    storageEngine: string;
    dbSizeBytes: number;
    uptimeSec: number;
    memoryMb: number;
    totalUsers: number;
    totalCandidates: number;
    totalInterviews: number;
    activeInterviews: number;
    questionBankCount: number;
    activeQuestions: number;
    avgScore: number;
    auditEntries: number;
    auditChainValid: boolean;
    geminiConfigured: boolean;
    livekitConfigured: boolean;
    redisConfigured: boolean;
  };
  techNews: Array<{ id: number; title: string; url: string; score: number }>;
  trendingRepos: Array<{ name: string; stars: number; url: string; language: string }>;
}

export function LivePulseWidget() {
  const [data, setData] = useState<PulseData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/live/pulse", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  if (!data) {
    return (
      <Card className="animate-pulse p-6 text-center text-xs text-[var(--fg-muted)]">
        Fetching real-time server telemetry &amp; live tech feed…
      </Card>
    );
  }

  const p = data.livePlatform;

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55 }}
      className="mx-auto max-w-7xl space-y-5 px-4 py-12 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="ok"><Radio className="h-3 w-3 animate-pulse" /> LIVE DATA STREAM</Badge>
            <Badge tone={data.externalLive ? "accent" : "neutral"}>
              <Globe className="h-3 w-3" /> {data.externalLive ? "GitHub + HN Live" : "Local Persistent DB Live"}
            </Badge>
          </div>
          <h2 className="mt-2 text-2xl font-bold text-[var(--fg)] sm:text-3xl">
            Real-Time Platform Telemetry &amp; Industry Pulse
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Live metrics computed from your persistent database ({p.storageEngine}) + auto-refreshed public engineering feeds · Updated {new Date(data.fetchedAt).toLocaleTimeString()}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="surface-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--fg)] hover:border-teal-500/40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh Live
        </button>
      </div>

      {/* Live DB Telemetry Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {[
          { label: "Accounts", val: p.totalUsers, dec: 0, tone: "text-[var(--fg)]" },
          { label: "Candidates", val: p.totalCandidates, dec: 0, tone: "text-teal-400" },
          { label: "Interviews", val: p.totalInterviews, dec: 0, tone: "text-indigo-400" },
          { label: "Active Q Bank", val: p.activeQuestions, dec: 0, tone: "text-emerald-400" },
          { label: "Avg Score", val: p.avgScore, dec: 1, tone: "text-amber-400", suffix: "/10" },
          { label: "Audit Entries", val: p.auditEntries, dec: 0, tone: p.auditChainValid ? "text-emerald-400" : "text-red-400" },
        ].map((k) => (
          <Card key={k.label} className="p-3.5">
            <p className="text-[11px] text-[var(--fg-muted)]">{k.label}</p>
            <p className={`mt-1 font-mono text-xl font-bold ${k.tone}`}>
              <CountUp value={k.val} decimals={k.dec} suffix={k.suffix} />
            </p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Live External Hacker News Feed */}
        <Card className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
              <Activity className="h-4 w-4 text-amber-400" /> Live Engineering News (Hacker News API)
            </h3>
            <Badge tone={data.techNews.length ? "ok" : "neutral"}>
              {data.techNews.length ? "LIVE" : "OFFLINE"}
            </Badge>
          </div>
          {data.techNews.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">
              External feed unreachable right now (offline/firewall). Platform DB telemetry above remains live.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.techNews.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="surface-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition hover:border-teal-500/40"
                  >
                    <span className="line-clamp-1 font-medium text-[var(--fg)]">{item.title}</span>
                    <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-amber-400">
                      ▲ {item.score} <ExternalLink className="h-3 w-3" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Live GitHub Repos + Server Status */}
        <Card className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
              <Github className="h-4 w-4 text-indigo-400" /> Live Open-Source AI/WebRTC Repos (GitHub API)
            </h3>
            <Badge tone="neutral">
              <Database className="h-3 w-3" /> {Math.max(1, Math.round(p.dbSizeBytes / 1024))} KB DB
            </Badge>
          </div>
          {data.trendingRepos.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">
              GitHub API offline or rate-limited. Live server uptime: {p.uptimeSec}s · RAM: {p.memoryMb} MB.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.trendingRepos.map((repo) => (
                <li key={repo.name}>
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="surface-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition hover:border-indigo-500/40"
                  >
                    <span className="truncate font-mono font-medium text-[var(--fg)]">{repo.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[10px] text-indigo-400">
                      <span>{repo.language}</span>
                      <span>★ {repo.stars.toLocaleString()}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2 text-[10px]">
            <Badge tone={p.geminiConfigured ? "ok" : "neutral"}>Gemini Env: {p.geminiConfigured ? "LIVE" : "KEY OPTIONAL"}</Badge>
            <Badge tone={p.livekitConfigured ? "ok" : "neutral"}>LiveKit Cloud: {p.livekitConfigured ? "LIVE" : "LOCAL WEBRTC"}</Badge>
            <Badge tone={p.redisConfigured ? "ok" : "neutral"}>Redis: {p.redisConfigured ? "LIVE" : "LOCAL LIMITER"}</Badge>
            <Badge tone="ok">Uptime: {p.uptimeSec}s · {p.memoryMb} MB</Badge>
          </div>
        </Card>
      </div>
    </motion.section>
  );
}
