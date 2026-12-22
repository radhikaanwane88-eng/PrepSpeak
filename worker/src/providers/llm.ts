export interface LlmStreamProvider {
  name: string;
  streamResponse(params: {
    systemPrompt: string;
    userTranscript: string;
    language: "en" | "hi";
    signal: AbortSignal; // Cancelled immediately on candidate barge-in
  }): AsyncIterable<string>;
}

export function createLlmProvider(): LlmStreamProvider {
  const kind = process.env.LLM_PROVIDER || "mock";
  if (kind === "openai" && process.env.OPENAI_API_KEY) {
    return {
      name: "openai",
      async *streamResponse({ systemPrompt, userTranscript, signal }) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            stream: true,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userTranscript },
            ],
          }),
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
            try {
              const json = JSON.parse(line.slice(6));
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) yield delta;
            } catch {
              // skip malformed chunk
            }
          }
        }
      },
    };
  }

  return {
    name: "mock",
    async *streamResponse({ language, signal }) {
      const text =
        language === "hi"
          ? "बढ़िया। क्या आप किसी एक एज-केस और उसके ट्रेड-ऑफ समझा सकते हैं?"
          : "Great. Can you drill down into one concrete failure edge case and the exact metric you monitored?";
      for (const word of text.split(" ")) {
        if (signal.aborted) return;
        yield word + " ";
        await new Promise((r) => setTimeout(r, 30));
      }
    },
  };
}
