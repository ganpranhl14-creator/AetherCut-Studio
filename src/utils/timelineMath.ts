import type { TimelineClip, TimelineTrack } from '../types/studio';

export function formatTimecode(seconds: number, fps = 30): string {
  const safeSeconds = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalFrames = Math.floor(safeSeconds * fps + 1e-6);
  const frames = totalFrames % fps;
  const totalSec = Math.floor(totalFrames / fps);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60) % 60;
  const hrs = Math.floor(totalSec / 3600);

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function snapTimeToBeat(
  time: number,
  beats: number[],
  thresholdSec = 0.22
): number {
  if (!beats.length) return Math.max(0, time);
  let closest = time;
  let minDiff = thresholdSec;
  for (const beat of beats) {
    const diff = Math.abs(beat - time);
    if (diff <= minDiff) {
      minDiff = diff;
      closest = beat;
    }
  }
  return Math.max(0, Number(closest.toFixed(3)));
}

export function splitClipAtTime(
  clip: TimelineClip,
  splitTime: number,
  minSegmentSec = 0.25
): [TimelineClip, TimelineClip] | null {
  const rel = splitTime - clip.startTime;
  if (rel < minSegmentSec || clip.duration - rel < minSegmentSec) {
    return null;
  }

  const leftDuration = Number(rel.toFixed(3));
  const rightDuration = Number((clip.duration - leftDuration).toFixed(3));

  const leftClip: TimelineClip = {
    ...clip,
    duration: leftDuration,
    keyframes: clip.keyframes
      .filter((k) => k.time <= leftDuration)
      .map((k) => ({ ...k })),
    motionEffects: clip.motionEffects.map((e) => ({ ...e })),
  };

  const rightClip: TimelineClip = {
    ...clip,
    id: `${clip.id}_split_${Math.random().toString(36).slice(2, 7)}`,
    name: `${clip.name} (2)`,
    startTime: Number((clip.startTime + leftDuration).toFixed(3)),
    duration: rightDuration,
    sourceOffset: Number((clip.sourceOffset + leftDuration).toFixed(3)),
    transitionIn: 'none',
    keyframes: clip.keyframes
      .filter((k) => k.time >= leftDuration)
      .map((k) => ({
        ...k,
        id: `${k.id}_r`,
        time: Number((k.time - leftDuration).toFixed(3)),
      })),
    motionEffects: clip.motionEffects.map((e) => ({
      ...e,
      id: `${e.id}_r`,
    })),
  };

  return [leftClip, rightClip];
}

export function computeTimelineDuration(clips: TimelineClip[]): number {
  if (clips.length === 0) return 10;
  let maxEnd = 0;
  for (const clip of clips) {
    const end = clip.startTime + clip.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return Math.max(5, Number(maxEnd.toFixed(2)));
}

export function getActiveClipsAtTime(
  clips: TimelineClip[],
  tracks: TimelineTrack[],
  time: number
): TimelineClip[] {
  const hiddenTrackIds = new Set(
    tracks.filter((t) => t.hidden).map((t) => t.id)
  );
  return clips.filter(
    (c) =>
      !hiddenTrackIds.has(c.trackId) &&
      time >= c.startTime &&
      time <= c.startTime + c.duration
  );
}

export function getExportPixelDimensions(
  resolution: '720p' | '1080p' | '2k' | '4k',
  aspectRatio: '16:9' | '9:16' | '1:1' | '4:5'
): { width: number; height: number } {
  const shortSideMap = {
    '720p': 720,
    '1080p': 1080,
    '2k': 1440,
    '4k': 2160,
  };
  const base = shortSideMap[resolution];
  switch (aspectRatio) {
    case '16:9':
      return { width: Math.round((base * 16) / 9), height: base };
    case '9:16':
      return { width: base, height: Math.round((base * 16) / 9) };
    case '1:1':
      return { width: base, height: base };
    case '4:5':
      return { width: base, height: Math.round((base * 5) / 4) };
  }
}
