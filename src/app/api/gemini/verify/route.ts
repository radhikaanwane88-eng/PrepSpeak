import { NextResponse } from "next/server";
import { z } from "zod";
import { callGeminiText } from "@/lib/providers/llm";
import { guardRateLimit, requireCsrf } from "@/lib/security/api-helpers";

const verifySchema = z.object({
  apiKey: z.string().min(10).max(256).optional(),
});

export async function POST(req: Request) {
  const rl = await guardRateLimit(req, "auth");
  if (rl.error) return rl.error;
  const csrfErr = requireCsrf(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => ({}));
  const parsed = verifySchema.safeParse(body);
  const key = parsed.success ? parsed.data.apiKey : undefined;

  const res = await callGeminiText({
    apiKey: key,
    prompt: "Reply with exactly: OK",
  });

  if (!res) {
    return NextResponse.json(
      { valid: false, message: "No valid GEMINI_API_KEY responded. Check your key or billing quota." },
      { status: 400 }
    );
  }
  return NextResponse.json({
    valid: true,
    model: res.model,
    message: `Live Gemini API connected (${res.model})`,
  });
}
