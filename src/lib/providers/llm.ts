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
}

/**
 * Provider-agnostic evaluator wrapper.
 * Supports OpenAI / Anthropic via env vars, and falls back deterministically
 * to the local blind rubric evaluator in Demo Mode or if a provider call fails.
 */
export async function evaluateWithLlmProvider(
  req: LlmEvalRequest
): Promise<{ evaluation: AnswerEvaluation; provider: string }> {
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
                "You are a blind, identity-masked interview rubric evaluator. Never infer gender, ethnicity, or identity. Score 0-10 with keys: overallScore, rubricBreakdown{technicalDepth,clarity,problemSolving,skillAlignment}, evidenceQuote (exact quote from answer), confidence (0-1), vagueAnswer (boolean), notes.",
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
              maskedEvaluatorUsed: true,
            },
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic blind evaluator
    }
  }

  return {
    provider: "local-blind-rubric",
    evaluation: evaluateAnswerBlind(req),
  };
}
