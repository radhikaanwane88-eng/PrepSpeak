export interface TtsProvider {
  name: string;
  synthesizeStream(
    textChunks: AsyncIterable<string>,
    language: "en" | "hi",
    signal: AbortSignal
  ): AsyncIterable<Buffer>;
}

export function createTtsProvider(): TtsProvider {
  const kind = process.env.TTS_PROVIDER || "mock";
  if (kind === "elevenlabs" && process.env.ELEVENLABS_API_KEY) {
    return {
      name: "elevenlabs",
      async *synthesizeStream(textChunks, _language, signal) {
        // Production hook: stream text chunks to ElevenLabs WebSocket TTS
        for await (const chunk of textChunks) {
          if (signal.aborted) return;
          yield Buffer.from(chunk, "utf8");
        }
      },
    };
  }

  return {
    name: "mock",
    async *synthesizeStream(textChunks, _language, signal) {
      for await (const chunk of textChunks) {
        if (signal.aborted) return;
        yield Buffer.from(chunk, "utf8");
      }
    },
  };
}
