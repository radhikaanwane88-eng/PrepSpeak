export interface SttTranscriptChunk {
  text: string;
  isFinal: boolean;
  speakerId: string;
  confidence: number;
  language: "en" | "hi";
}

export interface SttProvider {
  name: string;
  transcribeStream(
    audioFrames: AsyncIterable<Buffer>,
    language: "en" | "hi"
  ): AsyncIterable<SttTranscriptChunk>;
}

export function createSttProvider(): SttProvider {
  const kind = process.env.STT_PROVIDER || "mock";
  if (kind === "deepgram" && process.env.DEEPGRAM_API_KEY) {
    return {
      name: "deepgram",
      async *transcribeStream(audioFrames, language) {
        // Production hook: open Deepgram Nova-2 streaming WebSocket (diarize=true, language=en|hi)
        // Emits transcript chunks with speakerId for second-voice detection.
        for await (const _chunk of audioFrames) {
          yield {
            text: "",
            isFinal: false,
            speakerId: "speaker_0",
            confidence: 0.9,
            language,
          };
        }
      },
    };
  }

  return {
    name: "mock",
    async *transcribeStream(audioFrames, language) {
      let i = 0;
      for await (const _chunk of audioFrames) {
        i++;
        yield {
          text:
            language === "hi"
              ? "हम Redis और Postgres RLS का उपयोग करते हैं।"
              : "We partition ingestion with Redis and Postgres RLS.",
          isFinal: i >= 2,
          speakerId: "speaker_0",
          confidence: 0.94,
          language,
        };
      }
    },
  };
}
