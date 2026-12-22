import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "hiresense-ai-web",
    timestamp: new Date().toISOString(),
    demoMode: env.isDemoMode,
    integrations: {
      supabase: env.supabase.configured ? "configured" : "demo_memory",
      redis: env.redis.configured ? "configured" : "memory_fallback",
      livekit: env.livekit.configured ? "configured" : "demo_mock",
      livekitEgress: env.livekit.egress.configured ? "configured" : "demo_mock",
      llmProvider: env.llm.provider,
      voiceWorker: env.voiceWorker.url ? "configured" : "browser_sse_fallback",
      sentry: env.sentry.configured ? "configured" : "structured_logger",
    },
  });
}
