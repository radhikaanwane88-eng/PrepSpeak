/// <reference lib="webworker" />

/**
 * On-device MediaPipe Proctoring Web Worker.
 * Runs Face Landmarker (no-face, multi-face, head-pose looking-away ratio)
 * and Object Detector (phone detection) strictly inside the browser.
 *
 * PRIVACY GUARANTEE:
 * - Only structured EVENTS (and an occasional evidence snapshot trigger) leave the browser.
 * - NEVER creates or stores a continuous face-embedding database.
 * - NEVER performs facial emotion analysis.
 */

export type WorkerInboundMessage =
  | { type: "init"; accommodationEnabled?: boolean }
  | { type: "analyze_frame"; imageBitmap: ImageBitmap; offsetSec: number }
  | { type: "simulate_signal"; eventType: "no_face" | "multiple_faces" | "looking_away" | "phone_detected"; offsetSec: number }
  | { type: "set_accommodation"; enabled: boolean }
  | { type: "dispose" };

export type WorkerOutboundMessage =
  | { type: "ready"; mode: "mediapipe" | "fallback" }
  | {
      type: "event";
      eventType: "no_face" | "multiple_faces" | "looking_away" | "phone_detected";
      confidence: number;
      offsetSec: number;
      details: string;
      requestSnapshot: boolean;
    }
  | { type: "heartbeat"; faceCount: number; lookingAwayRatio: number; offsetSec: number };

let accommodationEnabled = false;
let mode: "mediapipe" | "fallback" = "fallback";
let totalFrames = 0;
let lookingAwayFrames = 0;
const lastEventAt = new Map<string, number>();

// Cooldown prevents noisy duplicate alerts on transient movements
function canEmit(eventType: string, nowSec: number, cooldownSec = 10): boolean {
  const prev = lastEventAt.get(eventType) ?? -999;
  if (nowSec - prev < cooldownSec) return false;
  lastEventAt.set(eventType, nowSec);
  return true;
}

let faceLandmarker: {
  detect: (input: ImageBitmap) => {
    faceLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  };
} | null = null;

let objectDetector: {
  detect: (input: ImageBitmap) => {
    detections?: Array<{ categories?: Array<{ categoryName?: string; score?: number }> }>;
  };
} | null = null;

async function initMediaPipe() {
  try {
    const vision = await import("@mediapipe/tasks-vision");
    const fileset = await vision.FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
    );
    faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      },
      numFaces: 3,
      runningMode: "IMAGE",
      outputFaceBlendshapes: false, // Explicitly disabled: NO facial emotion analysis
    });
    objectDetector = await vision.ObjectDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite",
      },
      scoreThreshold: 0.55,
      runningMode: "IMAGE",
    });
    mode = "mediapipe";
  } catch {
    // Gracefully stay in fallback mode (offline / blocked CDN / headless browser)
    mode = "fallback";
  }
  self.postMessage({ type: "ready", mode } satisfies WorkerOutboundMessage);
}

self.onmessage = async (ev: MessageEvent<WorkerInboundMessage>) => {
  const msg = ev.data;
  if (msg.type === "init") {
    accommodationEnabled = Boolean(msg.accommodationEnabled);
    await initMediaPipe();
    return;
  }
  if (msg.type === "set_accommodation") {
    accommodationEnabled = msg.enabled;
    return;
  }
  if (msg.type === "simulate_signal") {
    const detailsMap = {
      no_face: "No face detected in frame (simulated on-device worker test).",
      multiple_faces: "Multiple faces detected simultaneously in camera frame.",
      looking_away: "Head pose turned away beyond threshold for sustained window.",
      phone_detected: "Handheld mobile phone detected by Object Detector.",
    };
    const confMap = {
      no_face: 0.85,
      multiple_faces: 0.91,
      looking_away: 0.72,
      phone_detected: 0.86,
    };
    self.postMessage({
      type: "event",
      eventType: msg.eventType,
      confidence: confMap[msg.eventType],
      offsetSec: msg.offsetSec,
      details: detailsMap[msg.eventType],
      requestSnapshot: msg.eventType !== "looking_away",
    } satisfies WorkerOutboundMessage);
    return;
  }
  if (msg.type === "analyze_frame") {
    const bitmap = msg.imageBitmap;
    try {
      if (mode === "mediapipe" && faceLandmarker) {
        totalFrames += 1;
        const faceRes = faceLandmarker.detect(bitmap);
        const faces = faceRes.faceLandmarks ?? [];
        const faceCount = faces.length;

        if (faceCount === 0 && canEmit("no_face", msg.offsetSec, accommodationEnabled ? 20 : 10)) {
          self.postMessage({
            type: "event",
            eventType: "no_face",
            confidence: 0.88,
            offsetSec: msg.offsetSec,
            details: "No face detected in camera frame.",
            requestSnapshot: true,
          } satisfies WorkerOutboundMessage);
        } else if (faceCount > 1 && canEmit("multiple_faces", msg.offsetSec, 12)) {
          self.postMessage({
            type: "event",
            eventType: "multiple_faces",
            confidence: 0.92,
            offsetSec: msg.offsetSec,
            details: `${faceCount} faces detected simultaneously in camera frame.`,
            requestSnapshot: true,
          } satisfies WorkerOutboundMessage);
        } else if (faceCount === 1) {
          // Simple geometric head-pose yaw heuristic from nose tip (#1) vs outer cheeks (#234, #454)
          const lm = faces[0];
          const nose = lm[1];
          const left = lm[234];
          const right = lm[454];
          if (nose && left && right) {
            const width = Math.max(0.01, Math.abs(right.x - left.x));
            const centerX = (left.x + right.x) / 2;
            const yawRatio = Math.abs(nose.x - centerX) / width;
            const yawThreshold = accommodationEnabled ? 0.36 : 0.24;
            if (yawRatio > yawThreshold) {
              lookingAwayFrames += 1;
              if (
                lookingAwayFrames / Math.max(1, totalFrames) > 0.35 &&
                canEmit("looking_away", msg.offsetSec, accommodationEnabled ? 24 : 12)
              ) {
                self.postMessage({
                  type: "event",
                  eventType: "looking_away",
                  confidence: Math.min(0.9, 0.55 + yawRatio),
                  offsetSec: msg.offsetSec,
                  details: `Sustained head-pose turn away ratio (${Math.round((lookingAwayFrames / totalFrames) * 100)}%).`,
                  requestSnapshot: false,
                } satisfies WorkerOutboundMessage);
              }
            }
          }
        }

        if (objectDetector) {
          const objRes = objectDetector.detect(bitmap);
          for (const det of objRes.detections ?? []) {
            const cat = det.categories?.[0];
            if (
              cat?.categoryName?.toLowerCase() === "cell phone" &&
              (cat.score ?? 0) >= 0.58 &&
              canEmit("phone_detected", msg.offsetSec, 15)
            ) {
              self.postMessage({
                type: "event",
                eventType: "phone_detected",
                confidence: Number((cat.score ?? 0.7).toFixed(2)),
                offsetSec: msg.offsetSec,
                details: "Cell phone detected on-device via MediaPipe Object Detector.",
                requestSnapshot: true,
              } satisfies WorkerOutboundMessage);
            }
          }
        }

        self.postMessage({
          type: "heartbeat",
          faceCount,
          lookingAwayRatio: totalFrames ? Number((lookingAwayFrames / totalFrames).toFixed(2)) : 0,
          offsetSec: msg.offsetSec,
        } satisfies WorkerOutboundMessage);
      }
    } finally {
      bitmap.close();
    }
    return;
  }
  if (msg.type === "dispose") {
    faceLandmarker = null;
    objectDetector = null;
    self.close();
  }
};
