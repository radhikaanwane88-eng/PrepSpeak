/**
 * Second-voice detection via speaker diarization labels.
 * PRIVACY: Tracks only speaker label counts within the current session.
 * Never persists raw voiceprints or biometric audio embeddings.
 */
export class DiarizationMonitor {
  private seenSpeakers = new Set<string>();
  private lastAlertAt = 0;

  observeSpeaker(speakerId: string, confidence: number): {
    secondVoiceDetected: boolean;
    speakerCount: number;
    confidence: number;
  } {
    if (confidence < 0.65) {
      return {
        secondVoiceDetected: false,
        speakerCount: this.seenSpeakers.size,
        confidence,
      };
    }
    this.seenSpeakers.add(speakerId);
    const now = Date.now();
    if (this.seenSpeakers.size >= 2 && now - this.lastAlertAt > 15000) {
      this.lastAlertAt = now;
      return {
        secondVoiceDetected: true,
        speakerCount: this.seenSpeakers.size,
        confidence,
      };
    }
    return {
      secondVoiceDetected: false,
      speakerCount: this.seenSpeakers.size,
      confidence,
    };
  }

  reset() {
    this.seenSpeakers.clear();
  }
}
