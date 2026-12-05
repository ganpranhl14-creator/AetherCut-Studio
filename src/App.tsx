import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { LeftPanelDock } from './components/LeftPanelDock';
import { PreviewMonitor } from './components/PreviewMonitor';
import { PropertiesPanel } from './components/PropertiesPanel';
import { TimelineEditor } from './components/TimelineEditor';
import { AiGeneratorView } from './components/AiGeneratorView';
import { MotionStudioView } from './components/MotionStudioView';
import { AssetManagerView } from './components/AssetManagerView';
import { ExportModal } from './components/ExportModal';
import {
  SEED_BEAT_ANALYSIS,
  SEED_CLIPS,
  SEED_MEDIA_ASSETS,
  SEED_TRACKS,
} from './data/seedProject';
import type {
  AiDirectorScenePlan,
  AspectRatio,
  BeatAnalysis,
  CameraMovement,
  ExportSettings,
  LeftDockTab,
  MediaAsset,
  MotionEffectInstance,
  MotionEffectType,
  TimelineClip,
  TimelineTrack,
  WorkspaceTab,
} from './types/studio';
import { studioAudioEngine } from './utils/audioEngine';
import { alignClipsToBeats, buildLyricClipsFromAnalysis } from './utils/beatSync';
import type { MediaElementCache } from './utils/canvasRenderer';
import { MOTION_GRAPHICS_CATALOG } from './utils/motionCatalog';
import { computeTimelineDuration, splitClipAtTime } from './utils/timelineMath';
import type { ExportResult } from './utils/videoExporter';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  const [leftDockTab, setLeftDockTab] = useState<LeftDockTab>('media');

  const [assets, setAssets] = useState<MediaAsset[]>(SEED_MEDIA_ASSETS);
  const [tracks, setTracks] = useState<TimelineTrack[]>(SEED_TRACKS);
  const [clips, setClips] = useState<TimelineClip[]>(SEED_CLIPS);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    SEED_CLIPS[0]?.id ?? null
  );

  const [currentTime, setCurrentTime] = useState(1.2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [fps] = useState<24 | 30 | 60>(30);
  const [snapToBeats, setSnapToBeats] = useState(true);

  const [beatAnalysis, setBeatAnalysis] = useState<BeatAnalysis | null>(
    SEED_BEAT_ANALYSIS
  );
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);

  const mediaCacheRef = useRef<MediaElementCache>({
    images: new Map(),
    videos: new Map(),
  });
  const uploadedFilesRef = useRef<Map<string, File>>(new Map());
  const rafRef = useRef<number>(0);
  const lastFramePerfRef = useRef<number>(0);

  const totalDuration = useMemo(() => computeTimelineDuration(clips), [clips]);
  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

  // Preload image & video elements into MediaElementCache for synchronous Canvas rendering
  useEffect(() => {
    const cache = mediaCacheRef.current;
    for (const asset of assets) {
      if (!asset.url) continue;
      if (
        (asset.category === 'photo' || asset.category === 'logo') &&
        !cache.images.has(asset.url)
      ) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => setMediaRevision((r) => r + 1);
        img.src = asset.url;
        cache.images.set(asset.url, img);
      } else if (asset.category === 'video' && !cache.videos.has(asset.url)) {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadeddata = () => setMediaRevision((r) => r + 1);
        vid.src = asset.url;
        cache.videos.set(asset.url, vid);
      }
    }
  }, [assets]);

  // Pre-synthesize the built-in 120 BPM demo audio track buffer once
  useEffect(() => {
    void studioAudioEngine.createDemoTrackBuffer('asset_music_horizon', 24);
  }, []);

  // Sync HTMLVideoElement playhead positions when scrubbing or playing
  useEffect(() => {
    const cache = mediaCacheRef.current;
    for (const clip of clips) {
      if (clip.kind !== 'video' || !clip.srcUrl) continue;
      const vid = cache.videos.get(clip.srcUrl);
      if (!vid || vid.readyState < 1) continue;
      const inRange =
        currentTime >= clip.startTime && currentTime <= clip.startTime + clip.duration;
      if (inRange) {
        const target = Math.max(0, currentTime - clip.startTime + clip.sourceOffset);
        if (Math.abs(vid.currentTime - target) > 0.25) {
          vid.currentTime = target;
        }
      }
    }
  }, [currentTime, clips]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      cancelAnimationFrame(rafRef.current);
      studioAudioEngine.stopAll();
      return;
    }

    const audioTrackMuted = tracks.find((t) => t.type === 'audio')?.muted ?? false;
    const audioClips = clips.filter((c) => c.kind === 'audio');
    void studioAudioEngine
      .createDemoTrackBuffer('asset_music_horizon', 24)
      .then(() => {
        studioAudioEngine.startPlayback(
          audioClips,
          currentTime,
          isMuted || audioTrackMuted,
          false
        );
      });

    lastFramePerfRef.current = performance.now();

    const step = (now: number) => {
      const dt = (now - lastFramePerfRef.current) / 1000;
      lastFramePerfRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafRef.current);
      studioAudioEngine.stopAll();
    };
    // Intentionally start/stop playback cleanly when isPlaying toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  const handleTogglePlay = useCallback(() => {
    studioAudioEngine.ensureContext();
    setIsPlaying((p) => !p);
  }, []);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, time));
      setCurrentTime(clamped);
      if (isPlaying) {
        setIsPlaying(false);
      }
    },
    [isPlaying, totalDuration]
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      studioAudioEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleUpdateClip = useCallback(
    (clipId: string, patch: Partial<TimelineClip>) => {
      setClips((prev) =>
        prev.map((c) => (c.id === clipId ? { ...c, ...patch } : c))
      );
    },
    []
  );

  const handleSplitAtPlayhead = useCallback(() => {
    if (!selectedClipId) return;
    setClips((prev) => {
      const idx = prev.findIndex((c) => c.id === selectedClipId);
      if (idx < 0) return prev;
      const split = splitClipAtTime(prev[idx], currentTime);
      if (!split) return prev;
      const next = [...prev];
      next.splice(idx, 1, split[0], split[1]);
      setSelectedClipId(split[1].id);
      return next;
    });
  }, [selectedClipId, currentTime]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedClip) return;
    const copy: TimelineClip = {
      ...selectedClip,
      id: `clip_dup_${Date.now().toString(36)}`,
      name: `${selectedClip.name} Copy`,
      startTime: Number((selectedClip.startTime + selectedClip.duration).toFixed(2)),
      motionEffects: selectedClip.motionEffects.map((e) => ({
        ...e,
        id: `${e.id}_dup`,
      })),
      keyframes: selectedClip.keyframes.map((k) => ({
        ...k,
        id: `${k.id}_dup`,
      })),
    };
    setClips((prev) => [...prev, copy]);
    setSelectedClipId(copy.id);
  }, [selectedClip]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedClipId) return;
    setClips((prev) => {
      const filtered = prev.filter((c) => c.id !== selectedClipId);
      setSelectedClipId(filtered[0]?.id ?? null);
      return filtered;
    });
  }, [selectedClipId]);

  const handleToggleTrackFlag = useCallback(
    (trackId: string, flag: 'muted' | 'hidden' | 'locked') => {
      setTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, [flag]: !t[flag] } : t))
      );
    },
    []
  );

  const handleUploadFiles = useCallback(async (fileList: FileList) => {
    const newAssets: MediaAsset[] = [];
    for (const file of Array.from(fileList)) {
      const url = URL.createObjectURL(file);
      const id = `upload_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      uploadedFilesRef.current.set(id, file);

      let category: MediaAsset['category'] = 'photo';
      if (file.type.startsWith('video/')) category = 'video';
      else if (file.type.startsWith('audio/')) category = 'music';

      if (category === 'music') {
        try {
          const buf = await studioAudioEngine.decodeAudioFromUrl(id, url);
          newAssets.push({
            id,
            name: file.name.replace(/\.[^/.]+$/, ''),
            category: 'music',
            url,
            mimeType: file.type,
            duration: Number(buf.duration.toFixed(1)),
            createdAt: new Date().toISOString().slice(0, 10),
            tags: ['Uploaded', 'Audio'],
          });
          continue;
        } catch {
          // Fallback metadata if decode fails
        }
      }

      newAssets.push({
        id,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category,
        url,
        mimeType: file.type,
        duration: category === 'video' ? 6 : undefined,
        createdAt: new Date().toISOString().slice(0, 10),
        tags: ['Uploaded', category],
      });
    }

    if (newAssets.length > 0) {
      setAssets((prev) => [...newAssets, ...prev]);
    }
  }, []);

  const handleInsertAssetToTimeline = useCallback(
    (asset: MediaAsset) => {
      if (asset.category === 'motion_graphic' && asset.effectPreset) {
        const meta = MOTION_GRAPHICS_CATALOG.find((m) => m.type === asset.effectPreset);
        const fxClip: TimelineClip = {
          id: `clip_fx_${Date.now().toString(36)}`,
          trackId: 'track_fx1',
          name: meta?.label ?? asset.name,
          kind: 'motion',
          startTime: Number(currentTime.toFixed(2)),
          duration: 5,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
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
          transitionDuration: 0.4,
          motionEffects: [
            {
              id: `fx_${Date.now().toString(36)}`,
              type: asset.effectPreset,
              label: meta?.label ?? asset.name,
              enabled: true,
              intensity: 82,
              speed: 1,
              accentColor: meta?.defaultAccent ?? '#38BDF8',
              beatReactive: true,
            },
          ],
          keyframes: [],
        };
        setClips((prev) => [...prev, fxClip]);
        setSelectedClipId(fxClip.id);
        setActiveTab('editor');
        return;
      }

      if (asset.category === 'music' || asset.category === 'sfx') {
        const audioClip: TimelineClip = {
          id: `clip_aud_${Date.now().toString(36)}`,
          trackId: 'track_a1',
          assetId: asset.id,
          name: asset.name,
          kind: 'audio',
          srcUrl: asset.url,
          startTime: Number(currentTime.toFixed(2)),
          duration: asset.duration ?? 12,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
          colorGrade: {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            warmth: 0,
            vignette: 0,
            filmGrain: 0,
          },
          cameraMovement: 'static',
          transitionIn: 'none',
          transitionDuration: 0,
          motionEffects: [],
          keyframes: [],
          volume: 85,
        };
        setClips((prev) => [...prev, audioClip]);
        setSelectedClipId(audioClip.id);
        setActiveTab('editor');
        return;
      }

      if (asset.category === 'font') {
        const textClip: TimelineClip = {
          id: `clip_txt_${Date.now().toString(36)}`,
          trackId: 'track_t1',
          name: asset.name,
          kind: 'text',
          startTime: Number(currentTime.toFixed(2)),
          duration: 4,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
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
          transitionDuration: 0.35,
          motionEffects: [],
          keyframes: [],
          textConfig: {
            text: 'STUDIO TYPOGRAPHY',
            fontFamily: asset.fontFamily || 'Plus Jakarta Sans',
            fontSize: 44,
            color: '#F8FAFC',
            accentColor: '#38BDF8',
            align: 'center',
            animationStyle: 'kinetic',
            letterSpacing: 0.03,
            backgroundGlass: true,
          },
        };
        setClips((prev) => [...prev, textClip]);
        setSelectedClipId(textClip.id);
        setActiveTab('editor');
        return;
      }

      if (asset.category === 'transition' && asset.transitionPreset && selectedClip) {
        handleUpdateClip(selectedClip.id, {
          transitionIn: asset.transitionPreset,
          transitionDuration: asset.duration ?? 0.6,
        });
        setActiveTab('editor');
        return;
      }

      const vClips = clips.filter((c) => c.trackId === 'track_v1');
      const appendTime = vClips.reduce(
        (max, c) => Math.max(max, c.startTime + c.duration),
        0
      );

      const newClip: TimelineClip = {
        id: `clip_vis_${Date.now().toString(36)}`,
        trackId: 'track_v1',
        assetId: asset.id,
        name: asset.name,
        kind:
          asset.category === 'video' && asset.url
            ? 'video'
            : asset.url
              ? 'photo'
              : 'procedural',
        srcUrl: asset.url,
        procedural: !asset.url
          ? {
              theme: 'aurora',
              primaryColor: '#0EA5E9',
              secondaryColor: '#6366F1',
            }
          : undefined,
        startTime: Number(appendTime.toFixed(2)),
        duration: asset.duration ?? 5,
        sourceOffset: 0,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
        colorGrade: {
          brightness: 100,
          contrast: 106,
          saturation: 104,
          warmth: 0,
          vignette: 18,
          filmGrain: 8,
        },
        cameraMovement: 'ken-burns',
        transitionIn: 'liquid-glass',
        transitionDuration: 0.6,
        motionEffects: [],
        keyframes: [],
      };
      setClips((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      setActiveTab('editor');
    },
    [clips, currentTime, handleUpdateClip, selectedClip]
  );

  const handleAddMotionEffectToSelected = useCallback(
    (effectType: MotionEffectType) => {
      const meta = MOTION_GRAPHICS_CATALOG.find((m) => m.type === effectType);
      const newFx: MotionEffectInstance = {
        id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        type: effectType,
        label: meta?.label ?? effectType,
        enabled: true,
        intensity: 80,
        speed: 1.0,
        accentColor: meta?.defaultAccent ?? '#38BDF8',
        secondaryColor: '#818CF8',
        beatReactive: true,
        particleCount: effectType === 'particle-animation' ? 32 : undefined,
        chartValues:
          effectType === 'growing-chart' || effectType === 'animated-infographics'
            ? [34, 58, 72, 86, 95]
            : undefined,
      };

      if (selectedClip && selectedClip.kind !== 'audio') {
        handleUpdateClip(selectedClip.id, {
          motionEffects: [...selectedClip.motionEffects, newFx],
        });
      } else {
        const fxClip: TimelineClip = {
          id: `clip_fx_${Date.now().toString(36)}`,
          trackId: 'track_fx1',
          name: meta?.label ?? effectType,
          kind: 'motion',
          startTime: Number(currentTime.toFixed(2)),
          duration: 5,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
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
          transitionDuration: 0.4,
          motionEffects: [newFx],
          keyframes: [],
        };
        setClips((prev) => [...prev, fxClip]);
        setSelectedClipId(fxClip.id);
      }
      setActiveTab('editor');
    },
    [currentTime, handleUpdateClip, selectedClip]
  );

  const handleAddTextClip = useCallback(
    (
      text: string,
      style: 'kinetic' | '3d-extrude' | 'typewriter' | 'mask-reveal'
    ) => {
      const clip: TimelineClip = {
        id: `clip_txt_${Date.now().toString(36)}`,
        trackId: 'track_t1',
        name: text.slice(0, 22),
        kind: 'text',
        startTime: Number(currentTime.toFixed(2)),
        duration: 4.5,
        sourceOffset: 0,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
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
        transitionDuration: 0.35,
        motionEffects: [],
        keyframes: [],
        textConfig: {
          text,
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 46,
          color: '#F8FAFC',
          accentColor: '#38BDF8',
          align: 'center',
          animationStyle: style,
          letterSpacing: 0.03,
          backgroundGlass: true,
        },
      };
      setClips((prev) => [...prev, clip]);
      setSelectedClipId(clip.id);
    },
    [currentTime]
  );

  const handleAnalyzeAudioAndLyrics = useCallback(async (asset?: MediaAsset) => {
    setAudioError(null);
    setIsAnalyzingAudio(true);

    try {
      const targetId = asset?.id ?? 'asset_music_horizon';
      let buffer = studioAudioEngine.getBuffer(targetId);

      if (!buffer) {
        if (asset?.url) {
          buffer = await studioAudioEngine.decodeAudioFromUrl(targetId, asset.url);
        } else {
          buffer = await studioAudioEngine.createDemoTrackBuffer(targetId, 24);
        }
      }

      const analysis = studioAudioEngine.analyzeBuffer(
        buffer,
        asset?.name ?? 'Obsidian Pulse'
      );

      // If user uploaded an audio file, transcribe & align real lyrics via Gemini 3.5 Transcribe
      const uploadedFile = asset ? uploadedFilesRef.current.get(asset.id) : undefined;
      if (uploadedFile && uploadedFile.size <= 14 * 1024 * 1024) {
        const audioBase64 = await fileToBase64(uploadedFile);
        const resp = await fetch('/api/ai/transcribe-lyrics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: uploadedFile.type || 'audio/mpeg',
            duration: buffer.duration,
            trackName: asset?.name ?? uploadedFile.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Lyrics transcription failed.');
        }
        if (Array.isArray(data.lyrics)) {
          analysis.lyrics = data.lyrics.map(
            (l: { startTime: number; endTime: number; text: string; section?: string }, i: number) => ({
              id: `lyr_ai_${i}`,
              startTime: Number(l.startTime ?? 0),
              endTime: Number(l.endTime ?? Math.min(buffer!.duration, (l.startTime ?? 0) + 3)),
              text: l.text,
              section: l.section as BeatAnalysis['sections'][number]['label'],
            })
          );
        }
      } else if (targetId === 'asset_music_horizon') {
        analysis.lyrics = SEED_BEAT_ANALYSIS.lyrics;
      }

      setBeatAnalysis(analysis);
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : 'Failed to analyze audio track.'
      );
    } finally {
      setIsAnalyzingAudio(false);
    }
  }, []);

  const handleSyncTimelineToBeats = useCallback(() => {
    if (!beatAnalysis) return;
    setClips((prev) => alignClipsToBeats(prev, beatAnalysis));
  }, [beatAnalysis]);

  const handleAddSyncedLyricsToTimeline = useCallback(() => {
    if (!beatAnalysis || beatAnalysis.lyrics.length === 0) return;
    const lyricClips = buildLyricClipsFromAnalysis(beatAnalysis.lyrics, 'track_t1');
    setClips((prev) => [
      ...prev.filter((c) => c.textConfig?.animationStyle !== 'subtitle-lyric'),
      ...lyricClips,
    ]);
  }, [beatAnalysis]);

  const handleApplyMotionSpecToTimeline = useCallback(
    (
      headlineText: string,
      cameraMovement: string,
      effects: MotionEffectInstance[]
    ) => {
      const validCameras: CameraMovement[] = [
        'static',
        'zoom-in',
        'zoom-out',
        'pan-left',
        'pan-right',
        'ken-burns',
        'dolly-3d',
        'beat-pulse',
      ];
      const safeCam: CameraMovement = validCameras.includes(
        cameraMovement as CameraMovement
      )
        ? (cameraMovement as CameraMovement)
        : 'zoom-in';

      if (selectedClip && selectedClip.kind !== 'audio') {
        handleUpdateClip(selectedClip.id, {
          cameraMovement: safeCam,
          motionEffects: [...selectedClip.motionEffects, ...effects],
        });
      } else {
        const fxClip: TimelineClip = {
          id: `clip_ai_fx_${Date.now().toString(36)}`,
          trackId: 'track_fx1',
          name: headlineText.slice(0, 24) || 'AI Motion Layer',
          kind: 'motion',
          startTime: Number(currentTime.toFixed(2)),
          duration: 5,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
          colorGrade: {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            warmth: 0,
            vignette: 0,
            filmGrain: 0,
          },
          cameraMovement: safeCam,
          transitionIn: 'liquid-glass',
          transitionDuration: 0.5,
          motionEffects: effects,
          keyframes: [],
        };
        setClips((prev) => [...prev, fxClip]);
      }

      if (headlineText.trim()) {
        handleAddTextClip(headlineText.trim(), '3d-extrude');
      }
      setActiveTab('editor');
    },
    [currentTime, handleAddTextClip, handleUpdateClip, selectedClip]
  );

  const handleRunQuickMotionPrompt = useCallback(
    async (prompt: string) => {
      const resp = await fetch('/api/ai/motion-graphics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          beatBpm: beatAnalysis?.bpm ?? 120,
          aspectRatio,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate motion graphics.');
      }
      const instances: MotionEffectInstance[] = (data.effects || []).map(
        (
          e: {
            type: MotionEffectType;
            label: string;
            intensity: number;
            speed: number;
            accentColor: string;
            secondaryColor?: string;
            beatReactive: boolean;
            cardTitle?: string;
            cardMetric?: string;
            chartValues?: number[];
          },
          i: number
        ) => ({
          id: `q_mg_${Date.now()}_${i}`,
          type: e.type,
          label: e.label,
          enabled: true,
          intensity: e.intensity,
          speed: e.speed,
          accentColor: e.accentColor || '#38BDF8',
          secondaryColor: e.secondaryColor || '#818CF8',
          beatReactive: e.beatReactive,
          cardTitle: e.cardTitle,
          cardMetric: e.cardMetric,
          chartValues: e.chartValues,
        })
      );
      handleApplyMotionSpecToTimeline(
        data.headlineText || '',
        data.cameraMovement || 'zoom-in',
        instances
      );
    },
    [aspectRatio, beatAnalysis, handleApplyMotionSpecToTimeline]
  );

  const handleApplyGeneratedStoryboard = useCallback(
    (
      _projectTitle: string,
      scenes: AiDirectorScenePlan[],
      syncToBeats: boolean
    ) => {
      let cursor = 0;
      const newVisualClips: TimelineClip[] = [];
      const newTextClips: TimelineClip[] = [];

      scenes.forEach((scene, idx) => {
        const matchedAsset = scene.suggestedAssetId
          ? assets.find((a) => a.id === scene.suggestedAssetId)
          : undefined;
        const dur = Math.max(2, Math.min(12, Number(scene.duration) || 4));
        const fxMeta = MOTION_GRAPHICS_CATALOG.find(
          (m) => m.type === scene.motionEffect
        );

        const visClip: TimelineClip = {
          id: `ai_scene_${Date.now().toString(36)}_${idx}`,
          trackId: 'track_v1',
          assetId: matchedAsset?.id,
          name: scene.title,
          kind: matchedAsset?.url
            ? matchedAsset.category === 'video'
              ? 'video'
              : 'photo'
            : 'procedural',
          srcUrl: matchedAsset?.url,
          procedural: !matchedAsset?.url
            ? {
                theme:
                  idx % 3 === 0
                    ? 'aurora'
                    : idx % 3 === 1
                      ? 'architectural-grid'
                      : 'liquid-prism',
                primaryColor: scene.primaryColor || '#38BDF8',
                secondaryColor: scene.secondaryColor || '#6366F1',
              }
            : undefined,
          startTime: Number(cursor.toFixed(2)),
          duration: dur,
          sourceOffset: 0,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
          colorGrade: {
            brightness: 102,
            contrast: 108,
            saturation: 108,
            warmth: 0,
            vignette: 22,
            filmGrain: 12,
          },
          cameraMovement: scene.cameraMovement || 'ken-burns',
          transitionIn: scene.transitionIn || 'liquid-glass',
          transitionDuration: 0.65,
          motionEffects: fxMeta
            ? [
                {
                  id: `ai_fx_${idx}_${Date.now()}`,
                  type: fxMeta.type,
                  label: fxMeta.label,
                  enabled: true,
                  intensity: 78,
                  speed: 1.0,
                  accentColor: scene.primaryColor || fxMeta.defaultAccent,
                  secondaryColor: scene.secondaryColor || '#818CF8',
                  beatReactive: true,
                },
              ]
            : [],
          keyframes: [],
          beatSyncStrength: syncToBeats ? 82 : 20,
        };
        newVisualClips.push(visClip);

        if (scene.overlayText?.trim()) {
          newTextClips.push({
            id: `ai_txt_${Date.now().toString(36)}_${idx}`,
            trackId: 'track_t1',
            name: scene.overlayText.slice(0, 22),
            kind: 'text',
            startTime: Number((cursor + 0.3).toFixed(2)),
            duration: Math.max(1.5, dur - 0.6),
            sourceOffset: 0,
            transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 100, speed: 1 },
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
            transitionDuration: 0.35,
            motionEffects: [],
            keyframes: [],
            textConfig: {
              text: scene.overlayText,
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 42,
              color: '#F8FAFC',
              accentColor: scene.primaryColor || '#38BDF8',
              align: 'center',
              animationStyle: 'kinetic',
              letterSpacing: 0.03,
              backgroundGlass: true,
            },
          });
        }

        cursor += dur;
      });

      const existingAudio = clips.filter((c) => c.kind === 'audio');
      let combined = [...newVisualClips, ...newTextClips, ...existingAudio];
      if (syncToBeats && beatAnalysis) {
        combined = alignClipsToBeats(combined, beatAnalysis);
      }

      setClips(combined);
      setSelectedClipId(newVisualClips[0]?.id ?? null);
      setCurrentTime(0);
      setActiveTab('editor');
    },
    [assets, beatAnalysis, clips]
  );

  const handleSaveRenderedAsset = useCallback(
    (result: ExportResult, settings: ExportSettings) => {
      const renderedAsset: MediaAsset = {
        id: `rendered_${Date.now().toString(36)}`,
        name: result.filename.replace(/\.[^/.]+$/, ''),
        category: 'rendered',
        url: result.url,
        width: result.width,
        height: result.height,
        duration: Number(result.duration.toFixed(1)),
        mimeType: result.mimeType,
        createdAt: new Date().toISOString().slice(0, 10),
        tags: [settings.resolution, `${settings.fps}fps`, settings.aspectRatio],
        description: `Exported ${settings.resolution} ${settings.format.toUpperCase()} master render`,
      };
      setAssets((prev) => [renderedAsset, ...prev]);
    },
    []
  );

  const handleDeleteAsset = useCallback((assetId: string) => {
    setAssets((prev) => prev.filter((a) => a.id !== assetId));
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090B10] text-slate-100 overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenExport={() => setIsExportOpen(true)}
      />

      {activeTab === 'editor' && (
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <LeftPanelDock
              activeTab={leftDockTab}
              onSelectTab={setLeftDockTab}
              assets={assets}
              selectedClip={selectedClip}
              beatAnalysis={beatAnalysis}
              isAnalyzingAudio={isAnalyzingAudio}
              audioError={audioError}
              onUploadFiles={handleUploadFiles}
              onInsertAssetToTimeline={handleInsertAssetToTimeline}
              onAddMotionEffectToSelected={handleAddMotionEffectToSelected}
              onAddTextClip={handleAddTextClip}
              onAnalyzeAudioAndLyrics={handleAnalyzeAudioAndLyrics}
              onSyncTimelineToBeats={handleSyncTimelineToBeats}
              onAddSyncedLyricsToTimeline={handleAddSyncedLyricsToTimeline}
              onRunQuickMotionPrompt={handleRunQuickMotionPrompt}
            />

            <PreviewMonitor
              currentTime={currentTime}
              totalDuration={totalDuration}
              isPlaying={isPlaying}
              isMuted={isMuted}
              fps={fps}
              aspectRatio={aspectRatio}
              clips={clips}
              tracks={tracks}
              mediaCache={mediaCacheRef.current}
              mediaRevision={mediaRevision}
              beatAnalysis={beatAnalysis}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onToggleMute={handleToggleMute}
              onChangeAspectRatio={setAspectRatio}
            />

            <PropertiesPanel
              clip={selectedClip}
              currentTime={currentTime}
              onUpdateClip={handleUpdateClip}
            />
          </div>

          <TimelineEditor
            tracks={tracks}
            clips={clips}
            selectedClipId={selectedClipId}
            currentTime={currentTime}
            totalDuration={totalDuration}
            beatAnalysis={beatAnalysis}
            snapToBeats={snapToBeats}
            onToggleSnapToBeats={() => setSnapToBeats((v) => !v)}
            onSelectClip={setSelectedClipId}
            onSeek={handleSeek}
            onUpdateClip={handleUpdateClip}
            onSplitAtPlayhead={handleSplitAtPlayhead}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onSyncAllToBeats={handleSyncTimelineToBeats}
            onToggleTrackFlag={handleToggleTrackFlag}
          />
        </main>
      )}

      {activeTab === 'ai-generator' && (
        <AiGeneratorView
          assets={assets}
          aspectRatio={aspectRatio}
          beatAnalysis={beatAnalysis}
          onUploadFiles={handleUploadFiles}
          onApplyGeneratedStoryboard={handleApplyGeneratedStoryboard}
        />
      )}

      {activeTab === 'motion-studio' && (
        <MotionStudioView
          aspectRatio={aspectRatio}
          beatAnalysis={beatAnalysis}
          onApplyMotionSpecToTimeline={handleApplyMotionSpecToTimeline}
          onAddCatalogEffect={handleAddMotionEffectToSelected}
        />
      )}

      {activeTab === 'assets' && (
        <AssetManagerView
          assets={assets}
          onUploadFiles={handleUploadFiles}
          onInsertAssetToTimeline={handleInsertAssetToTimeline}
          onDeleteAsset={handleDeleteAsset}
        />
      )}

      <ExportModal
        isOpen={isExportOpen}
        defaultAspectRatio={aspectRatio}
        clips={clips}
        tracks={tracks}
        mediaCache={mediaCacheRef.current}
        beatAnalysis={beatAnalysis}
        onClose={() => setIsExportOpen(false)}
        onSaveRenderedAsset={handleSaveRenderedAsset}
      />
    </div>
  );
}
