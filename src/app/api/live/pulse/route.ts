import { NextResponse } from "next/server";
import { db } from "@/lib/store/db";
import { verifyAuditChain } from "@/lib/security/audit";
import { env } from "@/lib/env";

interface PulseCache {
  at: number;
  techNews: Array<{ id: number; title: string; url: string; score: number }>;
  trendingRepos: Array<{ name: string; stars: number; url: string; language: string }>;
  externalLive: boolean;
}

const g = globalThis as typeof globalThis & { __hsPulseCache?: PulseCache };

async function fetchWithTimeout(url: string, ms = 3500): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "HireSense-AI-Live-Pulse/1.0" },
      cache: "no-store",
    });
  } finally {
    clearTimeout(t);
  }
}

async function getExternalPulse(): Promise<PulseCache> {
  const now = Date.now();
  if (g.__hsPulseCache && now - g.__hsPulseCache.at < 5 * 60 * 1000) {
    return g.__hsPulseCache;
  }

  let techNews: PulseCache["techNews"] = [];
  let trendingRepos: PulseCache["trendingRepos"] = [];
  let externalLive = false;

  // 1) Live Hacker News top engineering stories (public API, no key required)
  try {
    const idsRes = await fetchWithTimeout("https://hacker-news.firebaseio.com/v0/topstories.json");
    if (idsRes.ok) {
      const ids = ((await idsRes.json()) as number[]).slice(0, 4);
      const stories = await Promise.all(
        ids.map(async (id) => {
          const r = await fetchWithTimeout(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          if (!r.ok) return null;
          const item = (await r.json()) as { id: number; title?: string; url?: string; score?: number };
          return item?.title
            ? {
                id: item.id,
                title: item.title,
                url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
                score: item.score ?? 0,
              }
            : null;
        })
      );
      techNews = stories.filter((s): s is NonNullable<typeof s> => Boolean(s));
      if (techNews.length > 0) externalLive = true;
    }
  } catch {
    // Graceful offline handling
  }

  // 2) Live GitHub top AI interview / WebRTC / Gemini repositories (public API)
  try {
    const ghRes = await fetchWithTimeout(
      "https://api.github.com/search/repositories?q=topic:ai+interview+OR+webrtc+stars:>500&sort=updated&per_page=4"
    );
    if (ghRes.ok) {
      const data = (await ghRes.json()) as {
        items?: Array<{ full_name: string; stargazers_count: number; html_url: string; language?: string }>;
      };
      trendingRepos = (data.items ?? []).slice(0, 4).map((r) => ({
        name: r.full_name,
        stars: r.stargazers_count,
        url: r.html_url,
        language: r.language || "TypeScript",
      }));
      if (trendingRepos.length > 0) externalLive = true;
    }
  } catch {
    // Graceful offline handling
  }

  const cache: PulseCache = { at: now, techNews, trendingRepos, externalLive };
  g.__hsPulseCache = cache;
  return cache;
}

export async function GET() {
  const orgId = "org_hiresense_demo";
  const candidates = db.listCandidates(orgId);
  const interviews = db.listInterviews(orgId);
  const questions = db.listQuestions(orgId);
  const audit = db.listAudit(orgId);
  const storage = db.getStorageInfo();
  const scored = interviews.filter((i) => i.overallScore > 0);
  const avgScore = scored.length
    ? Number((scored.reduce((a, b) => a + b.overallScore, 0) / scored.length).toFixed(2))
    : 0;

  const external = await getExternalPulse();

  return NextResponse.json({
    fetchedAt: new Date().toISOString(),
    livePlatform: {
      storageEngine: env.supabase.configured ? "supabase_postgres" : storage.engine,
      dbSizeBytes: storage.sizeBytes,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      totalUsers: db.listUsers(orgId).length,
      totalCandidates: candidates.length,
      totalInterviews: interviews.length,
      activeInterviews: interviews.filter((i) => i.status === "in_progress").length,
      questionBankCount: questions.length,
      activeQuestions: questions.filter((q) => q.active).length,
      avgScore,
      auditEntries: audit.length,
      auditChainValid: verifyAuditChain(audit).valid,
      geminiConfigured: Boolean(env.llm.geminiApiKey),
      livekitConfigured: env.livekit.configured,
      redisConfigured: env.redis.configured,
    },
    externalLive: external.externalLive,
    techNews: external.techNews,
    trendingRepos: external.trendingRepos,
  });
}
