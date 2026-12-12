import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { RawHandInput } from './gestures';
import { HandLandmarkSmoother } from './math';

export interface HandTrackerStatus {
  ready: boolean;
  delegate: 'GPU' | 'CPU';
  error: string | null;
}

const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/**
 * Modern MediaPipe Tasks Vision HandLandmarker wrapper:
 * - Tries GPU delegate first, falls back cleanly to CPU
 * - Only runs inference when video.currentTime actually advances (zero redundant inferences)
 * - Applies One Euro Filter per hand for butter-smooth, low-latency tracking
 * - Resolves mirrored left/right visual slots consistently
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private lastVideoTime = -1;
  private lastInferenceMs = 0;
  private smoothers: [HandLandmarkSmoother, HandLandmarkSmoother] = [
    new HandLandmarkSmoother(1.9, 0.35),
    new HandLandmarkSmoother(1.9, 0.35),
  ];
  private latestHands: RawHandInput[] = [];
  private delegate: 'GPU' | 'CPU' = 'GPU';

  async initialize(onProgress?: (stage: string) => void): Promise<HandTrackerStatus> {
    if (this.landmarker) {
      return { ready: true, delegate: this.delegate, error: null };
    }

    try {
      onProgress?.('Loading hand tracking runtime...');
      const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);

      onProgress?.('Initializing neural hand model...');
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.58,
          minHandPresenceConfidence: 0.58,
          minTrackingConfidence: 0.55,
        });
        this.delegate = 'GPU';
      } catch {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.58,
          minHandPresenceConfidence: 0.58,
          minTrackingConfidence: 0.55,
        });
        this.delegate = 'CPU';
      }

      return { ready: true, delegate: this.delegate, error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load hand tracking model';
      return { ready: false, delegate: 'CPU', error: msg };
    }
  }

  detect(video: HTMLVideoElement, nowMs: number, dt: number): RawHandInput[] {
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return this.latestHands;
    }

    // Skip redundant inference when camera hasn't produced a new frame
    if (video.currentTime === this.lastVideoTime) {
      return this.latestHands;
    }
    this.lastVideoTime = video.currentTime;

    // Ensure strictly monotonic timestamp for MediaPipe VIDEO mode
    const ts = nowMs <= this.lastInferenceMs ? this.lastInferenceMs + 1 : nowMs;
    this.lastInferenceMs = ts;

    try {
      const result = this.landmarker.detectForVideo(video, ts);
      const out: RawHandInput[] = [];
      const seenSlots = new Set<0 | 1>();

      if (result.landmarks && result.landmarks.length > 0) {
        result.landmarks.forEach((rawLm, idx) => {
          const category = result.handednesses?.[idx]?.[0]?.categoryName;
          // In mirrored selfie view, MediaPipe's raw "Right" appears on visual left (slot 0)
          // and raw "Left" appears on visual right (slot 1), matching user's own left/right hands!
          let slot: 0 | 1 = category === 'Left' ? 1 : 0;
          if (seenSlots.has(slot)) {
            slot = slot === 0 ? 1 : 0;
          }
          seenSlots.add(slot);

          const smoothed = this.smoothers[slot].smooth(
            rawLm.map((p) => ({ x: p.x, y: p.y, z: p.z })),
            dt
          );
          out.push({ slot, landmarks: smoothed });
        });
      }

      if (!seenSlots.has(0)) this.smoothers[0].reset();
      if (!seenSlots.has(1)) this.smoothers[1].reset();

      this.latestHands = out;
      return out;
    } catch {
      return this.latestHands;
    }
  }

  reset(): void {
    this.smoothers[0].reset();
    this.smoothers[1].reset();
    this.latestHands = [];
    this.lastVideoTime = -1;
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.reset();
  }
}
