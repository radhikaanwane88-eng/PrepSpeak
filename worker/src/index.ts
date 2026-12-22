import http from "node:http";
import { VoiceAgentPipeline } from "./pipeline";

const PORT = Number(process.env.PORT || 8787);
const pipeline = new VoiceAgentPipeline();

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        service: "hiresense-voice-agent-worker",
        providers: pipeline.getStatus(),
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  if (req.method === "POST" && req.url === "/turn") {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", async () => {
      try {
        const body = JSON.parse(raw || "{}");
        const result = await pipeline.runTurn({
          transcript: String(body.transcript || ""),
          speakerId: String(body.speakerId || "speaker_0"),
          speakerConfidence: Number(body.speakerConfidence ?? 0.92),
          language: body.language === "hi" ? "hi" : "en",
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Bad request" }));
      }
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(
    JSON.stringify({
      level: "info",
      service: "hiresense-voice-agent-worker",
      port: PORT,
      providers: pipeline.getStatus(),
    })
  );
});
