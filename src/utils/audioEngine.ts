import { detectBeatsFromSamples, classifySongSections } from './beatSync';
import type { BeatAnalysis } from '../types/studio';

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private activeSources = new Map<string, AudioBufferSourceNode>();
  private gainNodes = new Map<string, GainNode>();
  private masterGain: GainNode | null = null;
  private exportDest: MediaStreamAudioDestinationNode | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async createDemoTrackBuffer(
    assetId = 'asset_music_horizon',
    duration = 24
  ): Promise<AudioBuffer> {
    const existing = this.buffers.get(assetId);
    if (existing) return existing;

    const sampleRate = 22050;
    const offline = new OfflineAudioContext(1, sampleRate * duration, sampleRate);

    const bpm = 120;
    const beatInterval = 60 / bpm; // 0.5s

    // Synthesize warm pad + bass + rhythmic kick pulses matching Intro/Verse/Chorus/Bridge/Outro
    for (let t = 0; t < duration; t += beatInterval) {
      const ratio = t / duration;
      const isChorus = ratio >= 0.42 && ratio < 0.68;
      const isIntroOrOutro = ratio < 0.16 || ratio >= 0.84;
      const kickAmp = isIntroOrOutro ? 0.28 : isChorus ? 0.72 : 0.48;

      // Kick transient
      const osc = offline.createOscillator();
      const gain = offline.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      gain.gain.setValueAtTime(kickAmp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(offline.destination);
      osc.start(t);
      osc.stop(t + 0.24);

      // Arpeggio / harmonic pulse
      if (!isIntroOrOutro) {
        const notes = isChorus
          ? [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66]
          : [196, 246.94, 293.66, 329.63];
        const noteFreq = notes[Math.floor(t / beatInterval) % notes.length];
        const arpOsc = offline.createOscillator();
        const arpGain = offline.createGain();
        arpOsc.type = 'triangle';
        arpOsc.frequency.setValueAtTime(noteFreq, t);
        arpGain.gain.setValueAtTime(isChorus ? 0.18 : 0.1, t);
        arpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        arpOsc.connect(arpGain);
        arpGain.connect(offline.destination);
        arpOsc.start(t);
        arpOsc.stop(t + 0.36);
      }
    }

    // Continuous atmospheric pad
    const padOsc = offline.createOscillator();
    const padGain = offline.createGain();
    padOsc.type = 'sine';
    padOsc.frequency.setValueAtTime(110, 0);
    padGain.gain.setValueAtTime(0.06, 0);
    padGain.gain.linearRampToValueAtTime(0.14, duration * 0.5);
    padGain.gain.linearRampToValueAtTime(0.04, duration);
    padOsc.connect(padGain);
    padGain.connect(offline.destination);
    padOsc.start(0);
    padOsc.stop(duration);

    const rendered = await offline.startRendering();
    this.buffers.set(assetId, rendered);
    return rendered;
  }

  public async decodeAudioFromUrl(assetId: string, url: string): Promise<AudioBuffer> {
    const cached = this.buffers.get(assetId);
    if (cached) return cached;

    const ctx = this.ensureContext();
    const resp = await fetch(url);
    const arrayBuffer = await resp.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    this.buffers.set(assetId, decoded);
    return decoded;
  }

  public analyzeBuffer(buffer: AudioBuffer, sourceName: string): BeatAnalysis {
    const channelData = buffer.getChannelData(0);
    const { bpm, beats, energyCurve } = detectBeatsFromSamples(
      channelData,
      buffer.sampleRate,
      buffer.duration
    );
    const sections = classifySongSections(energyCurve, buffer.duration);

    return {
      bpm,
      beats,
      energyCurve,
      sections,
      lyrics: [],
      duration: Number(buffer.duration.toFixed(2)),
      sourceName,
    };
  }

  public getBuffer(assetId: string): AudioBuffer | undefined {
    return this.buffers.get(assetId);
  }

  public startPlayback(
    clips: Array<{
      id: string;
      assetId?: string;
      startTime: number;
      duration: number;
      sourceOffset: number;
      volume?: number;
    }>,
    timelineTime: number,
    muted: boolean,
    connectToExport = false
  ): MediaStream | null {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!this.masterGain) return null;
    this.masterGain.gain.value = muted ? 0 : 0.85;

    let exportStream: MediaStream | null = null;
    if (connectToExport) {
      this.exportDest = ctx.createMediaStreamDestination();
      exportStream = this.exportDest.stream;
    }

    const now = ctx.currentTime;

    for (const clip of clips) {
      const buffer = clip.assetId ? this.buffers.get(clip.assetId) : undefined;
      if (!buffer) continue;

      const clipEnd = clip.startTime + clip.duration;
      if (clipEnd <= timelineTime) continue;

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.value = (clip.volume ?? 85) / 100;

      src.connect(gain);
      gain.connect(this.masterGain);
      if (connectToExport && this.exportDest) {
        gain.connect(this.exportDest);
      }

      if (timelineTime >= clip.startTime) {
        const offsetInClip = timelineTime - clip.startTime + clip.sourceOffset;
        const remaining = Math.max(0.05, clipEnd - timelineTime);
        if (offsetInClip < buffer.duration) {
          src.start(now, offsetInClip, remaining);
        }
      } else {
        const delay = clip.startTime - timelineTime;
        src.start(now + delay, clip.sourceOffset, clip.duration);
      }

      this.activeSources.set(clip.id, src);
      this.gainNodes.set(clip.id, gain);
    }

    return exportStream;
  }

  public stopAll(): void {
    for (const src of this.activeSources.values()) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    this.gainNodes.clear();
  }

  public setMuted(muted: boolean): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.85, this.ctx.currentTime);
    }
  }
}

export const studioAudioEngine = new StudioAudioEngine();
