import { createSttProvider } from "./providers/stt";
import { createLlmProvider } from "./providers/llm";
import { createTtsProvider } from "./providers/tts";
import { DiarizationMonitor } from "./diarization";

export class VoiceAgentPipeline {
  private stt = createSttProvider();
  private llm = createLlmProvider();
  private tts = createTtsProvider();
  private diarization = new DiarizationMonitor();
  private activeAbort: AbortController | null = null;
  private silenceTimer: NodeJS.Timeout | null = null;
  private silenceThresholdMs = Number(process.env.VAD_SILENCE_MS || 850);

  /**
   * Interruption handling (barge-in): immediately aborts any in-flight LLM/TTS stream.
   */
  public handleBargeIn(): void {
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
  }

  /**
   * Silence-based turn detection: waits for VAD silence threshold before finalizing turn.
   */
  public onVadActivity(isSpeaking: boolean, onEndOfTurn: () => void): void {
    if (isSpeaking) {
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
      this.handleBargeIn();
      return;
    }
    if (!this.silenceTimer) {
      this.silenceTimer = setTimeout(() => {
        this.silenceTimer = null;
        onEndOfTurn();
      }, this.silenceThresholdMs);
    }
  }

  public getStatus() {
    return {
      stt: this.stt.name,
      llm: this.llm.name,
      tts: this.tts.name,
      silenceThresholdMs: this.silenceThresholdMs,
    };
  }

  public async runTurn(params: {
    transcript: string;
    speakerId: string;
    speakerConfidence: number;
    language: "en" | "hi";
  }): Promise<{
    secondVoiceDetected: boolean;
    spokenText: string;
    audioChunks: number;
  }> {
    this.handleBargeIn();
    const diar = this.diarization.observeSpeaker(params.speakerId, params.speakerConfidence);
    const abort = new AbortController();
    this.activeAbort = abort;

    const systemPrompt =
      "You are HireSense AI interviewer. Ask ONE concise adaptive follow-up or drill-down anchored in the candidate's previous wording. Never evaluate identity or make hiring decisions.";

    let spokenText = "";
    const textStream = this.llm.streamResponse({
      systemPrompt,
      userTranscript: params.transcript,
      language: params.language,
      signal: abort.signal,
    });

    const collectingStream = async function* () {
      for await (const tok of textStream) {
        spokenText += tok;
        yield tok;
      }
    };

    let audioChunks = 0;
    for await (const _audio of this.tts.synthesizeStream(collectingStream(), params.language, abort.signal)) {
      audioChunks++;
    }

    if (this.activeAbort === abort) this.activeAbort = null;

    return {
      secondVoiceDetected: diar.secondVoiceDetected,
      spokenText: spokenText.trim(),
      audioChunks,
    };
  }
}
