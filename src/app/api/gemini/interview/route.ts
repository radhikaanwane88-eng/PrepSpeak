import { NextResponse } from "next/server";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { geminiLiveSchema } from "@/lib/security/validation";
import { callGeminiText } from "@/lib/providers/llm";
import { db } from "@/lib/store/db";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "llm");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = geminiLiveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Gemini Live request." }, { status: 400 });
  }

  // Optional session header key (NEVER persisted or logged)
  const headerKey = req.headers.get("x-gemini-api-key") || undefined;
  const companyQuestions = db
    .listQuestions("org_hiresense_demo")
    .filter((q) => q.active && q.round === parsed.data.round)
    .map((q) => q.prompt);

  const gem = await callGeminiText({
    apiKey: headerKey,
    systemInstruction: `You are an empathetic, rigorous real-time AI interviewer conducting the "${parsed.data.round}" round in ${
      parsed.data.language === "hi" ? "Hindi (Devanagari)" : "English"
    }. Ask ONE concise adaptive follow-up question grounded in the candidate's answer or company question bank. Never mention scores or make hiring decisions.`,
    prompt: `Company round questions: ${JSON.stringify(companyQuestions)}\nResume context: ${
      parsed.data.resumeSummary || "N/A"
    }\nCandidate just said: ${parsed.data.prompt}`,
  });

  if (gem) {
    db.appendAudit({
      orgId: "org_hiresense_demo",
      actorId: "system",
      actorEmail: "system@hiresense.ai",
      actorRole: "system",
      action: "gemini.live_called",
      resourceType: "gemini_api",
      resourceId: gem.model,
      ipHash: rl.ipHash,
      metadata: { round: parsed.data.round, language: parsed.data.language },
    });
    return NextResponse.json({
      live: true,
      provider: `gemini:${gem.model}`,
      reply: gem.text.trim(),
      configuredViaEnv: Boolean(env.llm.geminiApiKey),
    });
  }

  // Graceful fallback to company question bank when no Gemini key is provided
  const fallback =
    companyQuestions[0] ||
    (parsed.data.language === "hi"
      ? "आपने एक अच्छा बिंदु उठाया — क्या आप इसमें एक वास्तविक एज-केस और मापे गए मेट्रिक बता सकते हैं?"
      : "Good point — can you drill into one real edge case you encountered and the exact metric you tracked?");

  return NextResponse.json({
    live: false,
    provider: "local-question-bank-fallback",
    reply: fallback,
    configuredViaEnv: Boolean(env.llm.geminiApiKey),
    hint: "Add GEMINI_API_KEY in .env.local or paste a temporary key in the room's Gemini Live panel to enable live Gemini responses.",
  });
}
