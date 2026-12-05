import type {
  BeatAnalysis,
  ExportSettings,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';
import { studioAudioEngine } from './audioEngine';
import { renderCompositionFrame, type MediaElementCache } from './canvasRenderer';
import { computeTimelineDuration, getExportPixelDimensions } from './timelineMath';

export interface ExportResult {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  duration: number;
}

export async function renderAndExportVideo(
  settings: ExportSettings,
  clips: TimelineClip[],
  tracks: TimelineTrack[],
  mediaCache: MediaElementCache,
  beatAnalysis: BeatAnalysis | null,
  onProgress: (percent: number, currentSec: number, totalSec: number) => void,
  signal?: AbortSignal
): Promise<ExportResult> {
  const { width, height } = getExportPixelDimensions(
    settings.resolution,
    settings.aspectRatio
  );
  const totalDuration = Math.min(45, computeTimelineDuration(clips));

  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D rendering context for export.');
  }

  const canvasStream = offscreen.captureStream(settings.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (settings.includeAudio) {
    const audioClips = clips.filter((c) => c.kind === 'audio');
    const audioStream = studioAudioEngine.startPlayback(audioClips, 0, false, true);
    if (audioStream) {
      combinedTracks.push(...audioStream.getAudioTracks());
    }
  }

  const stream = new MediaStream(combinedTracks);

  const preferredMimes =
    settings.format === 'mp4'
      ? ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8', 'video/webm'];

  const selectedMime =
    preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: selectedMime,
    videoBitsPerSecond: settings.bitrateMbps * 1_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    const startPerf = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      studioAudioEngine.stopAll();
      stream.getTracks().forEach((t) => t.stop());
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        cleanup();
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Render cancelled by user.'));
      });
    }

    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder failed while encoding video stream.'));
    };

    recorder.onstop = () => {
      cleanup();
      if (signal?.aborted) return;
      const blob = new Blob(chunks, { type: selectedMime });
      const url = URL.createObjectURL(blob);
      const ext = selectedMime.includes('mp4') ? 'mp4' : settings.format;
      const filename = `aethercut_${settings.resolution}_${settings.fps}fps.${ext}`;
      resolve({
        blob,
        url,
        filename,
        mimeType: selectedMime,
        width,
        height,
        duration: totalDuration,
      });
    };

    recorder.start(250);

    const tick = () => {
      if (signal?.aborted) return;
      const elapsedSec = (performance.now() - startPerf) / 1000;
      const clamped = Math.min(totalDuration, elapsedSec);

      renderCompositionFrame(
        ctx,
        width,
        height,
        clamped,
        clips,
        tracks,
        mediaCache,
        beatAnalysis,
        false
      );

      const pct = Math.min(99, Math.round((clamped / totalDuration) * 100));
      onProgress(pct, clamped, totalDuration);

      if (elapsedSec >= totalDuration) {
        onProgress(100, totalDuration, totalDuration);
        recorder.stop();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
