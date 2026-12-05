import type {
  BeatAnalysis,
  LyricLine,
  SongSection,
  TimelineClip,
} from '../types/studio';

export function detectBeatsFromSamples(
  samples: Float32Array | number[],
  sampleRate: number,
  duration: number
): { bpm: number; beats: number[]; energyCurve: number[] } {
  const safeDuration = Math.max(1, duration);
  const binsPerSec = 10;
  const totalBins = Math.max(10, Math.floor(safeDuration * binsPerSec));
  const samplesPerBin = Math.max(1, Math.floor(samples.length / totalBins));

  const rawEnergy: number[] = [];
  let maxEnergy = 1e-6;

  for (let b = 0; b < totalBins; b++) {
    const start = b * samplesPerBin;
    const end = Math.min(samples.length, start + samplesPerBin);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const v = samples[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    rawEnergy.push(rms);
    if (rms > maxEnergy) maxEnergy = rms;
  }

  const energyCurve = rawEnergy.map((e) => Number((e / maxEnergy).toFixed(3)));

  // Spectral/energy flux peak picking for beat detection
  const flux: number[] = [0];
  for (let i = 1; i < energyCurve.length; i++) {
    flux.push(Math.max(0, energyCurve[i] - energyCurve[i - 1]));
  }

  const beats: number[] = [];
  const windowRadius = 4; // 0.4s local threshold
  const minBeatGapSec = 0.28; // <= 214 BPM
  let lastBeatTime = -1;

  for (let i = 1; i < flux.length - 1; i++) {
    let localSum = 0;
    let count = 0;
    for (
      let j = Math.max(0, i - windowRadius);
      j <= Math.min(flux.length - 1, i + windowRadius);
      j++
    ) {
      localSum += flux[j];
      count++;
    }
    const localAvg = localSum / Math.max(1, count);
    const threshold = Math.max(0.06, localAvg * 1.45);
    const time = Number((i / binsPerSec).toFixed(2));

    if (
      flux[i] >= threshold &&
      flux[i] >= flux[i - 1] &&
      flux[i] >= flux[i + 1] &&
      (lastBeatTime < 0 || time - lastBeatTime >= minBeatGapSec)
    ) {
      beats.push(time);
      lastBeatTime = time;
    }
  }

  // Estimate BPM from median inter-beat interval, fallback to 120 BPM
  let bpm = 120;
  if (beats.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < beats.length; i++) {
      const dt = beats[i] - beats[i - 1];
      if (dt >= 0.3 && dt <= 1.2) intervals.push(dt);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const medianDt = intervals[Math.floor(intervals.length / 2)];
      const rawBpm = Math.round(60 / medianDt);
      if (rawBpm >= 65 && rawBpm <= 190) {
        bpm = rawBpm;
      }
    }
  }

  // If signal was completely flat/silent, generate steady grid at estimated BPM
  if (beats.length === 0) {
    const step = 60 / bpm;
    for (let t = 0; t < safeDuration; t += step) {
      beats.push(Number(t.toFixed(2)));
    }
  }

  // Suppress unused warning while keeping signature explicit for sampleRate-based callers
  void sampleRate;

  return { bpm, beats, energyCurve };
}

export function classifySongSections(
  energyCurve: number[],
  duration: number
): SongSection[] {
  const safeDuration = Math.max(4, duration);
  if (safeDuration < 10) {
    return [
      {
        id: 'sec_intro',
        label: 'Intro',
        startTime: 0,
        endTime: Number((safeDuration * 0.3).toFixed(2)),
        energy: 0.4,
        color: '#38bdf8',
      },
      {
        id: 'sec_chorus',
        label: 'Chorus',
        startTime: Number((safeDuration * 0.3).toFixed(2)),
        endTime: Number((safeDuration * 0.8).toFixed(2)),
        energy: 0.85,
        color: '#f59e0b',
      },
      {
        id: 'sec_outro',
        label: 'Outro',
        startTime: Number((safeDuration * 0.8).toFixed(2)),
        endTime: Number(safeDuration.toFixed(2)),
        energy: 0.35,
        color: '#64748b',
      },
    ];
  }

  const avgInRange = (startRatio: number, endRatio: number): number => {
    if (!energyCurve.length) return 0.5;
    const sIdx = Math.floor(startRatio * energyCurve.length);
    const eIdx = Math.min(energyCurve.length, Math.ceil(endRatio * energyCurve.length));
    let sum = 0;
    for (let i = sIdx; i < eIdx; i++) sum += energyCurve[i];
    return Number((sum / Math.max(1, eIdx - sIdx)).toFixed(2));
  };

  const segments: Array<{
    label: SongSection['label'];
    s: number;
    e: number;
    color: string;
  }> = [
    { label: 'Intro', s: 0, e: 0.16, color: '#38bdf8' },
    { label: 'Verse', s: 0.16, e: 0.42, color: '#60a5fa' },
    { label: 'Chorus', s: 0.42, e: 0.68, color: '#f59e0b' },
    { label: 'Bridge', s: 0.68, e: 0.84, color: '#a78bfa' },
    { label: 'Outro', s: 0.84, e: 1.0, color: '#64748b' },
  ];

  return segments.map((seg, idx) => ({
    id: `sec_${idx}_${seg.label.toLowerCase()}`,
    label: seg.label,
    startTime: Number((seg.s * safeDuration).toFixed(2)),
    endTime: Number((seg.e * safeDuration).toFixed(2)),
    energy: avgInRange(seg.s, seg.e),
    color: seg.color,
  }));
}

export function alignClipsToBeats(
  clips: TimelineClip[],
  analysis: BeatAnalysis
): TimelineClip[] {
  const visualClips = clips
    .filter((c) => c.kind === 'photo' || c.kind === 'video' || c.kind === 'procedural')
    .sort((a, b) => a.startTime - b.startTime);

  const otherClips = clips.filter(
    (c) => c.kind !== 'photo' && c.kind !== 'video' && c.kind !== 'procedural'
  );

  if (visualClips.length === 0 || analysis.beats.length < 2) return clips;

  // Pick beat cut points spaced by ~4 beats (1 bar) or 2 beats during Chorus
  const beats = analysis.beats;
  const cutPoints: number[] = [0];
  let beatIdx = 0;

  for (let i = 0; i < visualClips.length; i++) {
    const currentStart = cutPoints[cutPoints.length - 1];
    const activeSection = analysis.sections.find(
      (s) => currentStart >= s.startTime && currentStart < s.endTime
    );
    const beatStride = activeSection?.label === 'Chorus' ? 4 : 6;
    beatIdx = Math.min(beats.length - 1, beatIdx + beatStride);
    const nextBeat = beats[beatIdx];
    if (nextBeat > currentStart + 0.8) {
      cutPoints.push(nextBeat);
    } else {
      cutPoints.push(Number((currentStart + 3.0).toFixed(2)));
    }
  }

  const syncedVisuals = visualClips.map((clip, index) => {
    const startTime = cutPoints[index] ?? clip.startTime;
    const endTime = cutPoints[index + 1] ?? startTime + clip.duration;
    const duration = Math.max(1.0, Number((endTime - startTime).toFixed(2)));
    const activeSection = analysis.sections.find(
      (s) => startTime >= s.startTime && startTime < s.endTime
    );

    return {
      ...clip,
      startTime,
      duration,
      beatSyncStrength: activeSection?.label === 'Chorus' ? 90 : 65,
      cameraMovement:
        activeSection?.label === 'Chorus' ? ('beat-pulse' as const) : clip.cameraMovement,
      transitionIn:
        index === 0
          ? ('cinematic-fade' as const)
          : activeSection?.label === 'Chorus'
            ? ('whip-pan' as const)
            : ('liquid-glass' as const),
    };
  });

  // Also align lyric clips if present
  return [...syncedVisuals, ...otherClips];
}

export function buildLyricClipsFromAnalysis(
  lyrics: LyricLine[],
  trackId: string
): TimelineClip[] {
  return lyrics.map((line, i) => ({
    id: `lyric_clip_${i}_${Date.now().toString(36).slice(-4)}`,
    trackId,
    name: line.text.slice(0, 26),
    kind: 'text',
    startTime: line.startTime,
    duration: Math.max(0.8, Number((line.endTime - line.startTime).toFixed(2))),
    sourceOffset: 0,
    transform: { x: 0, y: 32, scale: 1, rotation: 0, opacity: 100, speed: 1 },
    colorGrade: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      vignette: 0,
      filmGrain: 0,
    },
    cameraMovement: 'static',
    transitionIn: 'cross-dissolve',
    transitionDuration: 0.25,
    motionEffects: [
      {
        id: `fx_lyric_${i}`,
        type: 'dynamic-text',
        label: 'Synced Lyric Pulse',
        enabled: true,
        intensity: 75,
        speed: 1.1,
        accentColor: '#38bdf8',
        beatReactive: true,
      },
    ],
    keyframes: [],
    textConfig: {
      text: line.text,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 34,
      color: '#F8FAFC',
      accentColor: '#38BDF8',
      align: 'center',
      animationStyle: 'subtitle-lyric',
      letterSpacing: 0.02,
      backgroundGlass: true,
    },
    beatSyncStrength: 80,
  }));
}
