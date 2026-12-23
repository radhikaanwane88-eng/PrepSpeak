import { NextResponse } from "next/server";
import { reviewCodeStatic } from "@/lib/code-review";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { codeReviewSchema } from "@/lib/security/validation";
import { callGeminiText } from "@/lib/providers/llm";
import { db } from "@/lib/store/db";
import type { CodeReviewResult } from "@/lib/store/types";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "llm");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = codeReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide code snippet (min 5 chars)." }, { status: 400 });
  }

  let result: CodeReviewResult = reviewCodeStatic(
    parsed.data.code,
    parsed.data.language,
    parsed.data.problemPrompt
  );

  const headerKey = req.headers.get("x-gemini-api-key") || undefined;
  const gem = await callGeminiText({
    apiKey: headerKey,
    jsonMode: true,
    systemInstruction:
      "You are a senior software engineer reviewing interview code. Return STRICT JSON: {score (0-10 number), timeComplexity, spaceComplexity, strengths: string[], issues: string[], suggestions: string[]}.",
    prompt: `Problem: ${parsed.data.problemPrompt || "General coding task"}\nLanguage: ${parsed.data.language}\nCode:\n${parsed.data.code}`,
  });

  if (gem) {
    try {
      const json = JSON.parse(gem.text) as Partial<CodeReviewResult>;
      result = {
        ...result,
        ...json,
        language: parsed.data.language,
        provider: `gemini:${gem.model}`,
      };
    } catch {
      // keep static review
    }
  }

  db.appendAudit({
    orgId: "org_hiresense_demo",
    actorId: "candidate",
    actorEmail: "candidate",
    actorRole: "candidate",
    action: "code.reviewed",
    resourceType: "code_submission",
    resourceId: parsed.data.language,
    ipHash: rl.ipHash,
    metadata: { score: result.score, provider: result.provider },
  });

  return NextResponse.json({ review: result });
}
