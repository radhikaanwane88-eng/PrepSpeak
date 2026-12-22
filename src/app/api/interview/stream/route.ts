import { db } from "@/lib/store/db";
import { selectNextQuestion } from "@/lib/engine";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const interviewId = url.searchParams.get("interviewId") || "int_104";
  const lang = (url.searchParams.get("lang") === "hi" ? "hi" : "en") as "en" | "hi";

  const interview = db.getInterview(interviewId);
  const candidate = interview ? db.getCandidate(interview.candidateId) : undefined;

  const text =
    interview && candidate
      ? selectNextQuestion({
          candidate,
          turns: interview.turns,
          currentDifficulty: interview.difficulty,
          riskLevel: interview.riskLevel,
          extraDrillDownsRemaining: 0,
          language: lang,
          interviewId: interview.id,
        }).questionText
      : "Welcome to HireSense AI. Walk me through a system you scaled recently.";

  const tokens = text.split(" ");
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      for (const word of tokens) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ token: word + " " })}\n\n`));
        await new Promise((r) => setTimeout(r, 35));
      }
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, fullText: text })}\n\n`));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
