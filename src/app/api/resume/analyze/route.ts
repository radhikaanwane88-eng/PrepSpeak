import { NextResponse } from "next/server";
import { analyzeResumeAndJd } from "@/lib/resume";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";
import { resumeAnalyzeSchema } from "@/lib/security/validation";
import { callGeminiText } from "@/lib/providers/llm";

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "llm");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  const parsed = resumeAnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please paste a valid resume (min 15 chars).", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const analysis = analyzeResumeAndJd(
    parsed.data.resumeText,
    parsed.data.jdText,
    parsed.data.language
  );

  // Optionally enrich personalized questions via live Gemini API when configured
  const headerKey = req.headers.get("x-gemini-api-key") || undefined;
  let provider = "local-resume-jd-matcher";
  const gem = await callGeminiText({
    apiKey: headerKey,
    jsonMode: true,
    systemInstruction:
      "Generate 3 crisp, role-specific interview questions based on the resume claims and job description gaps. Return STRICT JSON: {\"questions\": [\"q1\", \"q2\", \"q3\"]}.",
    prompt: JSON.stringify({
      language: parsed.data.language,
      matchedSkills: analysis.matchedSkills,
      missingSkills: analysis.missingSkills,
      resumeClaims: analysis.resumeClaims,
    }),
  });
  if (gem) {
    try {
      const json = JSON.parse(gem.text) as { questions?: string[] };
      if (Array.isArray(json.questions) && json.questions.length > 0) {
        analysis.personalizedQuestions = json.questions.slice(0, 4);
        provider = `gemini:${gem.model}`;
      }
    } catch {
      // keep local personalized questions
    }
  }

  return NextResponse.json({ analysis, provider });
}
