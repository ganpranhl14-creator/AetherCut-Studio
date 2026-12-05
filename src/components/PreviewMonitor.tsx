import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Grid,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  AspectRatio,
  BeatAnalysis,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';
import { renderCompositionFrame, type MediaElementCache } from '../utils/canvasRenderer';
import { formatTimecode } from '../utils/timelineMath';

interface PreviewMonitorProps {
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  isMuted: boolean;
  fps: 24 | 30 | 60;
  aspectRatio: AspectRatio;
  clips: TimelineClip[];
  tracks: TimelineTrack[];
  mediaCache: MediaElementCache;
  mediaRevision: number;
  beatAnalysis: BeatAnalysis | null;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onToggleMute: () => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
}

const ASPECT_OPTIONS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5'];

export const PreviewMonitor: React.FC<PreviewMonitorProps> = ({
  currentTime,
  totalDuration,
  isPlaying,
  isMuted,
  fps,
  aspectRatio,
  clips,
  tracks,
  mediaCache,
  mediaRevision,
  beatAnalysis,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onChangeAspectRatio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showSafeGuides, setShowSafeGuides] = useState(false);

  const canvasDims =
    aspectRatio === '16:9'
      ? { w: 1280, h: 720 }
      : aspectRatio === '9:16'
        ? { w: 720, h: 1280 }
        : aspectRatio === '1:1'
          ? { w: 960, h: 960 }
          : { w: 864, h: 1080 };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderCompositionFrame(
      ctx,
      canvas.width,
      canvas.height,
      currentTime,
      clips,
      tracks,
      mediaCache,
      beatAnalysis,
      showSafeGuides
    );
  }, [
    currentTime,
    clips,
    tracks,
    mediaCache,
    mediaRevision,
    beatAnalysis,
    showSafeGuides,
    aspectRatio,
  ]);

  const activeSection = beatAnalysis?.sections.find(
    (s) => currentTime >= s.startTime && currentTime < s.endTime
  );

  return (
    <section
      aria-label="Preview Monitor"
      className="flex-1 min-w-0 flex flex-col bg-[#0B0E14] border-x border-white/[0.06] overflow-hidden"
    >
      {/* Monitor Toolbar */}
      <div className="h-10 px-4 flex items-center justify-between border-b border-white/[0.06] bg-[#0E121B]/80 shrink-0">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-medium text-slate-200">Program Monitor</span>
          {beatAnalysis && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-sky-400">
                {beatAnalysis.bpm} BPM
              </span>
            </>
          )}
          {activeSection && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">{activeSection.label}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 bg-[#090B10] p-0.5 rounded-md border border-white/[0.08]">
            {ASPECT_OPTIONS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                className={`px-2 py-1 text-[11px] font-mono-tabular rounded transition-colors whitespace-nowrap shrink-0 ${
                  aspectRatio === ratio
                    ? 'bg-sky-400/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSafeGuides((v) => !v)}
            aria-label="Toggle safe area guides"
            aria-pressed={showSafeGuides}
            className={`p-1.5 rounded-md border transition-colors ${
              showSafeGuides
                ? 'bg-sky-400/15 border-sky-400/40 text-sky-300'
                : 'border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-4 bg-[#07090D] relative overflow-hidden">
        <div
          className="relative flex items-center justify-center max-h-full max-w-full rounded-lg overflow-hidden border border-white/[0.09] shadow-2xl bg-black"
          style={{
            aspectRatio: `${canvasDims.w} / ${canvasDims.h}`,
            height: aspectRatio === '9:16' || aspectRatio === '4:5' ? '100%' : 'auto',
            width: aspectRatio === '16:9' ? '100%' : 'auto',
            maxHeight: '100%',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={canvasRef}
            data-testid="preview-canvas"
            width={canvasDims.w}
            height={canvasDims.h}
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {/* Transport Controls */}
      <div className="h-12 px-4 flex items-center justify-between border-t border-white/[0.06] bg-[#0E121B]/90 shrink-0">
        <div className="flex items-center gap-2 text-xs font-mono-tabular">
          <span data-testid="playhead-timecode" className="text-sky-400 font-semibold">
            {formatTimecode(currentTime, fps)}
          </span>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{formatTimecode(totalDuration, fps)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            aria-label="Jump to start"
            className="p-2 rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1 / fps))}
            aria-label="Previous frame"
            className="p-2 rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play composition'}
            className="px-4 py-1.5 rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeek(Math.min(totalDuration, currentTime + 1 / fps))}
            aria-label="Next frame"
            className="p-2 rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(totalDuration)}
            aria-label="Jump to end"
            className="p-2 rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={isMuted}
            className="p-2 rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
