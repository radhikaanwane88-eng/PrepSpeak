import { env } from "@/lib/env";
import { evaluateAnswerBlind } from "@/lib/engine";
import type { AnswerEvaluation, LanguageCode } from "@/lib/store/types";

export interface LlmEvalRequest {
  maskedLabel: string;
  roleTitle: string;
  skill: string;
  difficulty: number;
  questionText: string;
  answerText: string;
  language: LanguageCode;
  fullNameToStrip?: string;
  emailToStrip?: string;
  overrideGeminiApiKey?: string; // Optional per-request key (never persisted or logged)
}

export async function callGeminiText(params: {
  prompt: string;
  systemInstruction?: string;
  apiKey?: string;
  model?: string;
  jsonMode?: boolean;
}): Promise<{ text: string; model: string } | null> {
  const key = params.apiKey || env.llm.geminiApiKey;
  if (!key) return null;
  const model = params.model || env.llm.geminiModel || "gemini-2.0-flash";
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(key)}`;

    const body: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: params.prompt }] }],
      generationConfig: {
        temperature: params.jsonMode ? 0.15 : 0.65,
        maxOutputTokens: 900,
        ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (params.systemInstruction) {
      body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return { text, model };
  } catch {
    return null;
  }
}

/**
 * Provider-agnostic evaluator wrapper.
 * Supports Gemini Live/Flash API, OpenAI, and deterministic blind rubric fallback.
 */
export async function evaluateWithLlmProvider(
  req: LlmEvalRequest
): Promise<{ evaluation: AnswerEvaluation; provider: string }> {
  // 1) Gemini API (via env GEMINI_API_KEY or explicit session header)
  const geminiKey = req.overrideGeminiApiKey || env.llm.geminiApiKey;
  if (geminiKey && (env.llm.provider === "gemini" || Boolean(req.overrideGeminiApiKey))) {
    const gem = await callGeminiText({
      apiKey: geminiKey,
      jsonMode: true,
      systemInstruction:
        "You are a blind, identity-masked interview rubric evaluator. Never infer gender, race, or identity. Return STRICT JSON with numeric 0-10 keys: overallScore, rubricBreakdown{technicalDepth,clarity,problemSolving,skillAlignment,communication,confidenceDelivery,relevance,resumeKnowledge}, evidenceQuote (exact quote copied from answer), confidence (0-1), vagueAnswer (boolean), notes.",
      prompt: JSON.stringify({
        candidate: req.maskedLabel,
        role: req.roleTitle,
        skill: req.skill,
        difficulty: req.difficulty,
        question: req.questionText,
        answer: req.answerText,
        language: req.language,
      }),
    });
    if (gem) {
      try {
        const parsed = JSON.parse(gem.text) as Partial<AnswerEvaluation>;
        const baseline = evaluateAnswerBlind(req);
        return {
          provider: `gemini:${gem.model}`,
          evaluation: {
            ...baseline,
            ...parsed,
            rubricBreakdown: {
              ...baseline.rubricBreakdown,
              ...(parsed.rubricBreakdown ?? {}),
            },
            maskedEvaluatorUsed: true,
          },
        };
      } catch {
        // fall through cleanly
      }
    }
  }

  // 2) OpenAI fallback if configured
  if (env.llm.provider === "openai" && env.llm.openaiApiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.llm.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: env.llm.openaiModel,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a blind, identity-masked interview rubric evaluator. Score 0-10 with keys: overallScore, rubricBreakdown{technicalDepth,clarity,problemSolving,skillAlignment,communication,confidenceDelivery,relevance,resumeKnowledge}, evidenceQuote, confidence (0-1), vagueAnswer (boolean), notes.",
            },
            {
              role: "user",
              content: JSON.stringify({
                candidate: req.maskedLabel,
                role: req.roleTitle,
                skill: req.skill,
                difficulty: req.difficulty,
                question: req.questionText,
                answer: req.answerText,
                language: req.language,
              }),
            },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AnswerEvaluation>;
          const baseline = evaluateAnswerBlind(req);
          return {
            provider: "openai",
            evaluation: {
              ...baseline,
              ...parsed,
              rubricBreakdown: {
                ...baseline.rubricBreakdown,
                ...(parsed.rubricBreakdown ?? {}),
              },
              maskedEvaluatorUsed: true,
            },
          };
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  return {
    provider: "local-blind-rubric",
    evaluation: evaluateAnswerBlind(req),
  };
}
