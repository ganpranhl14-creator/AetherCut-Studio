import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTimecode,
  snapTimeToBeat,
  splitClipAtTime,
  getExportPixelDimensions,
} from './timelineMath';
import { interpolateProperty, evaluateClipTransform } from './keyframes';
import { detectBeatsFromSamples, classifySongSections, alignClipsToBeats } from './beatSync';
import type { TimelineClip } from '../types/studio';

function makeBaseClip(overrides: Partial<TimelineClip> = {}): TimelineClip {
  return {
    id: 'clip_1',
    trackId: 'track_v1',
    name: 'Test Clip',
    kind: 'photo',
    startTime: 0,
    duration: 6,
    sourceOffset: 0,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
    colorGrade: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      vignette: 20,
      filmGrain: 10,
    },
    cameraMovement: 'static',
    transitionIn: 'none',
    transitionDuration: 0.5,
    motionEffects: [],
    keyframes: [],
    ...overrides,
  };
}

test('formatTimecode produces accurate SMPTE HH:MM:SS:FF strings', () => {
  assert.equal(formatTimecode(0, 30), '00:00:00:00');
  assert.equal(formatTimecode(1.5, 30), '00:00:01:15');
  assert.equal(formatTimecode(65.25, 24), '00:01:05:06');
});

test('snapTimeToBeat snaps within threshold and leaves distant times unchanged', () => {
  const beats = [0.5, 1.0, 1.5, 2.0];
  assert.equal(snapTimeToBeat(1.08, beats, 0.2), 1.0);
  assert.equal(snapTimeToBeat(1.31, beats, 0.1), 1.31);
});

test('splitClipAtTime splits clip and preserves keyframes in both halves', () => {
  const clip = makeBaseClip({
    startTime: 2,
    duration: 8,
    keyframes: [
      { id: 'k1', time: 1, property: 'opacity', value: 50, easing: 'linear' },
      { id: 'k2', time: 6, property: 'opacity', value: 100, easing: 'linear' },
    ],
  });

  const result = splitClipAtTime(clip, 5);
  assert.ok(result !== null);
  const [left, right] = result;
  assert.equal(left.startTime, 2);
  assert.equal(left.duration, 3);
  assert.equal(right.startTime, 5);
  assert.equal(right.duration, 5);
  assert.equal(right.sourceOffset, 3);
  assert.equal(left.keyframes.length, 1);
  assert.equal(right.keyframes.length, 1);
  assert.equal(right.keyframes[0].time, 3);
});

test('splitClipAtTime rejects splits too close to clip edges', () => {
  const clip = makeBaseClip({ startTime: 0, duration: 2 });
  assert.equal(splitClipAtTime(clip, 0.1), null);
  assert.equal(splitClipAtTime(clip, 1.9), null);
});

test('interpolateProperty and evaluateClipTransform interpolate linearly between keyframes', () => {
  const clip = makeBaseClip({
    keyframes: [
      { id: 'k1', time: 0, property: 'scale', value: 1, easing: 'linear' },
      { id: 'k2', time: 4, property: 'scale', value: 2, easing: 'linear' },
    ],
  });

  assert.equal(interpolateProperty(clip.keyframes, 'scale', 1, 2), 1.5);
  const evaluated = evaluateClipTransform(clip, 2, 0);
  assert.equal(evaluated.scale, 1.5);
});

test('detectBeatsFromSamples detects periodic pulses at 120 BPM', () => {
  const sampleRate = 1000;
  const duration = 6;
  const samples = new Float32Array(sampleRate * duration);
  // Inject a sharp percussive pulse every 0.5s (120 BPM)
  for (let beatTime = 0.5; beatTime < duration; beatTime += 0.5) {
    const idx = Math.floor(beatTime * sampleRate);
    for (let k = 0; k < 40 && idx + k < samples.length; k++) {
      samples[idx + k] = 0.95 * Math.exp(-k / 10);
    }
  }

  const analysis = detectBeatsFromSamples(samples, sampleRate, duration);
  assert.ok(analysis.beats.length >= 6);
  assert.ok(analysis.bpm >= 110 && analysis.bpm <= 130);
});

test('classifySongSections segments track into Intro, Verse, Chorus, Bridge, Outro', () => {
  const energy = new Array(200).fill(0.5);
  const sections = classifySongSections(energy, 20);
  assert.deepEqual(
    sections.map((s) => s.label),
    ['Intro', 'Verse', 'Chorus', 'Bridge', 'Outro']
  );
  assert.equal(sections[0].startTime, 0);
  assert.equal(sections[sections.length - 1].endTime, 20);
});

test('alignClipsToBeats aligns visual clips cleanly onto musical beat points', () => {
  const clips = [
    makeBaseClip({ id: 'c1', startTime: 0, duration: 3 }),
    makeBaseClip({ id: 'c2', startTime: 3, duration: 3 }),
  ];
  const beats = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6];
  const sections = classifySongSections([0.4, 0.8, 0.5], 12);
  const synced = alignClipsToBeats(clips, {
    bpm: 120,
    beats,
    energyCurve: [0.4, 0.8, 0.5],
    sections,
    lyrics: [],
    duration: 12,
    sourceName: 'Test',
  });
  assert.equal(synced[0].startTime, 0);
  assert.ok(beats.includes(synced[1].startTime));
});

test('getExportPixelDimensions scales 720p..4K across 16:9, 9:16, 1:1, and 4:5', () => {
  assert.deepEqual(getExportPixelDimensions('1080p', '16:9'), { width: 1920, height: 1080 });
  assert.deepEqual(getExportPixelDimensions('4k', '16:9'), { width: 3840, height: 2160 });
  assert.deepEqual(getExportPixelDimensions('1080p', '9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportPixelDimensions('1080p', '1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportPixelDimensions('1080p', '4:5'), { width: 1080, height: 1350 });
});
