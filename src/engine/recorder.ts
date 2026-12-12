/**
 * One-click PNG Snapshot & WebM Video Recorder using MediaRecorder API.
 */
export class CanvasMediaRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;

  isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  getElapsedSec(): number {
    if (!this.isRecording()) return 0;
    return (performance.now() - this.startedAt) / 1000;
  }

  static downloadDataUrl(dataUrl: string, filename: string): void {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  start(canvas: HTMLCanvasElement, onComplete?: (blobUrl: string) => void): boolean {
    if (this.isRecording()) return false;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return false;
    }

    try {
      const stream = canvas.captureStream(30);
      const mimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
        : new MediaRecorder(stream);

      this.chunks = [];
      this.startedAt = performance.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        CanvasMediaRecorder.downloadDataUrl(url, `cinematic-hand-magic-${ts}.webm`);
        onComplete?.(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        this.chunks = [];
        this.recorder = null;
      };

      recorder.start(250);
      this.recorder = recorder;
      return true;
    } catch {
      this.recorder = null;
      return false;
    }
  }

  stop(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }
}
