import React, { useRef, useState } from 'react';
import {
  Scissors,
  Copy,
  Trash2,
  Magnet,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Music,
} from 'lucide-react';
import type {
  BeatAnalysis,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';
import { formatShortTime, snapTimeToBeat } from '../utils/timelineMath';

interface TimelineEditorProps {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  currentTime: number;
  totalDuration: number;
  beatAnalysis: BeatAnalysis | null;
  snapToBeats: boolean;
  onToggleSnapToBeats: () => void;
  onSelectClip: (id: string) => void;
  onSeek: (time: number) => void;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>) => void;
  onSplitAtPlayhead: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onSyncAllToBeats: () => void;
  onToggleTrackFlag: (trackId: string, flag: 'muted' | 'hidden' | 'locked') => void;
}

export const TimelineEditor: React.FC<TimelineEditorProps> = ({
  tracks,
  clips,
  selectedClipId,
  currentTime,
  totalDuration,
  beatAnalysis,
  snapToBeats,
  onToggleSnapToBeats,
  onSelectClip,
  onSeek,
  onUpdateClip,
  onSplitAtPlayhead,
  onDuplicateSelected,
  onDeleteSelected,
  onSyncAllToBeats,
  onToggleTrackFlag,
}) => {
  const [pxPerSec, setPxPerSec] = useState(44);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const timelineWidth = Math.max(820, Math.ceil((totalDuration + 4) * pxPerSec));

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const rawTime = x / pxPerSec;
    const clamped = Math.min(totalDuration, Math.max(0, rawTime));
    onSeek(
      snapToBeats && beatAnalysis
        ? snapTimeToBeat(clamped, beatAnalysis.beats, 0.16)
        : Number(clamped.toFixed(2))
    );
  };

  const startDragClip = (
    e: React.MouseEvent,
    clip: TimelineClip,
    mode: 'move' | 'trim-right'
  ) => {
    e.stopPropagation();
    const track = tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    onSelectClip(clip.id);
    const startX = e.clientX;
    const origStart = clip.startTime;
    const origDur = clip.duration;

    const handleMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const dt = dx / pxPerSec;

      if (mode === 'move') {
        let nextStart = Math.max(0, origStart + dt);
        if (snapToBeats && beatAnalysis) {
          nextStart = snapTimeToBeat(nextStart, beatAnalysis.beats, 0.22);
        }
        onUpdateClip(clip.id, { startTime: Number(nextStart.toFixed(2)) });
      } else {
        let nextEnd = Math.max(origStart + 0.4, origStart + origDur + dt);
        if (snapToBeats && beatAnalysis) {
          nextEnd = snapTimeToBeat(nextEnd, beatAnalysis.beats, 0.22);
        }
        const nextDur = Math.max(0.4, Number((nextEnd - origStart).toFixed(2)));
        onUpdateClip(clip.id, { duration: nextDur });
      }
    };

    const handleUp = () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  };

  const clipColorClasses = (kind: TimelineClip['kind'], isSelected: boolean) => {
    const baseRing = isSelected ? 'ring-2 ring-sky-300 border-sky-300' : 'border-white/15';
    switch (kind) {
      case 'photo':
      case 'video':
      case 'procedural':
        return `bg-sky-950/75 text-sky-100 ${baseRing}`;
      case 'motion':
        return `bg-indigo-950/75 text-indigo-100 ${baseRing}`;
      case 'text':
        return `bg-amber-950/70 text-amber-100 ${baseRing}`;
      case 'audio':
        return `bg-emerald-950/70 text-emerald-100 ${baseRing}`;
    }
  };

  const tickStep = pxPerSec >= 60 ? 1 : 2;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(totalDuration + 4); s += tickStep) {
    ticks.push(s);
  }

  return (
    <section
      aria-label="Multi-track Timeline Editor"
      className="h-[270px] shrink-0 flex flex-col bg-[#0B0E15] border-t border-white/[0.08] select-none"
    >
      {/* Timeline Action Bar */}
      <div className="h-10 px-4 flex items-center justify-between border-b border-white/[0.07] bg-[#10141E] shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            disabled={!selectedClipId}
            className="px-2.5 py-1 text-xs font-medium rounded bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            Split
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            disabled={!selectedClipId}
            className="px-2.5 py-1 text-xs font-medium rounded bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            className="px-2.5 py-1 text-xs font-medium rounded bg-white/[0.05] hover:bg-rose-500/20 disabled:opacity-40 text-slate-200 hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete
          </button>

          <span className="h-4 w-px bg-white/10 mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleSnapToBeats}
            aria-pressed={snapToBeats}
            className={`px-2.5 py-1 text-xs font-medium rounded inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              snapToBeats
                ? 'bg-sky-400/20 text-sky-300 border border-sky-400/40'
                : 'bg-white/[0.05] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
            Beat Snap
          </button>

          {beatAnalysis && (
            <button
              type="button"
              onClick={onSyncAllToBeats}
              className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-400/15 hover:bg-emerald-400/25 text-emerald-300 border border-emerald-400/30 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
              Auto-Sync Cuts to Beats
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(20, z - 10))}
            aria-label="Zoom out timeline"
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <input
            type="range"
            aria-label="Timeline zoom"
            min={20}
            max={100}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-24 accent-sky-400"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(100, z + 10))}
            aria-label="Zoom in timeline"
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tracks + Ruler Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Track Headers */}
        <div className="w-48 shrink-0 border-r border-white/[0.07] bg-[#0D111A] flex flex-col">
          <div className="h-10 px-3 flex items-center text-[11px] font-medium text-slate-400 border-b border-white/[0.06]">
            Tracks · {tracks.length} Layers
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
            {tracks.map((track) => (
              <div
                key={track.id}
                className="h-12 px-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-medium text-slate-200 truncate">
                  {track.name}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  {track.type === 'audio' ? (
                    <button
                      type="button"
                      onClick={() => onToggleTrackFlag(track.id, 'muted')}
                      aria-label={`Mute ${track.name}`}
                      aria-pressed={track.muted}
                      className={`p-1 rounded ${
                        track.muted ? 'text-rose-400' : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {track.muted ? (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTrackFlag(track.id, 'hidden')}
                      aria-label={`Toggle visibility ${track.name}`}
                      aria-pressed={track.hidden}
                      className={`p-1 rounded ${
                        track.hidden ? 'text-amber-400' : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {track.hidden ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleTrackFlag(track.id, 'locked')}
                    aria-label={`Lock ${track.name}`}
                    aria-pressed={track.locked}
                    className={`p-1 rounded ${
                      track.locked ? 'text-sky-400' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {track.locked ? (
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Scrollable Timeline Canvas */}
        <div className="flex-1 overflow-x-auto overflow-y-auto relative bg-[#080B11]">
          <div style={{ width: `${timelineWidth}px` }} className="relative min-h-full">
            {/* Time Ruler + Song Sections + Beat Markers */}
            <div
              ref={rulerRef}
              onClick={handleRulerClick}
              className="h-10 border-b border-white/[0.08] bg-[#0D111A] relative cursor-pointer"
            >
              {/* Song Sections */}
              {beatAnalysis?.sections.map((sec) => (
                <div
                  key={sec.id}
                  style={{
                    left: `${sec.startTime * pxPerSec}px`,
                    width: `${Math.max(24, (sec.endTime - sec.startTime) * pxPerSec)}px`,
                  }}
                  className="absolute top-0.5 h-4 px-1.5 text-[9px] font-medium text-slate-300 truncate border-r border-white/10 bg-white/[0.04] flex items-center"
                >
                  {sec.label}
                </div>
              ))}

              {/* Second Ticks */}
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * pxPerSec}px` }}
                  className="absolute bottom-0 h-4 border-l border-white/20 pl-1 text-[10px] font-mono-tabular text-slate-400"
                >
                  {formatShortTime(sec)}
                </div>
              ))}

              {/* Beat Marker Diamonds */}
              {beatAnalysis?.beats.map((b, i) => (
                <div
                  key={`${b}_${i}`}
                  style={{ left: `${b * pxPerSec}px` }}
                  className="absolute bottom-0 w-px h-2 bg-sky-400/55 pointer-events-none"
                />
              ))}
            </div>

            {/* Track Lanes */}
            <div className="divide-y divide-white/[0.05] relative">
              {tracks.map((track) => {
                const trackClips = clips.filter((c) => c.trackId === track.id);
                return (
                  <div
                    key={track.id}
                    data-testid={`timeline-track-${track.id}`}
                    className={`h-12 relative ${
                      track.hidden ? 'opacity-40' : ''
                    }`}
                  >
                    {/* Beat Grid Vertical Lines */}
                    {beatAnalysis?.beats.map((b, idx) => (
                      <div
                        key={idx}
                        style={{ left: `${b * pxPerSec}px` }}
                        className="absolute inset-y-0 w-px bg-white/[0.03] pointer-events-none"
                      />
                    ))}

                    {trackClips.map((clip) => {
                      const isSelected = clip.id === selectedClipId;
                      const widthPx = Math.max(28, clip.duration * pxPerSec);
                      return (
                        <div
                          key={clip.id}
                          style={{
                            left: `${clip.startTime * pxPerSec}px`,
                            width: `${widthPx}px`,
                          }}
                          onMouseDown={(e) => startDragClip(e, clip, 'move')}
                          className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing overflow-hidden ${clipColorClasses(
                            clip.kind,
                            isSelected
                          )}`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                            }}
                            className="text-left text-[11px] font-medium truncate flex-1 focus-visible:outline-none"
                          >
                            {clip.name}
                          </button>

                          <span className="text-[10px] font-mono-tabular opacity-75 shrink-0">
                            {clip.duration.toFixed(1)}s
                          </span>

                          {/* Right Trim Handle */}
                          <div
                            role="slider"
                            aria-label={`Trim ${clip.name} duration`}
                            aria-valuenow={clip.duration}
                            tabIndex={0}
                            onMouseDown={(e) => startDragClip(e, clip, 'trim-right')}
                            className="w-2 h-full absolute right-0 top-0 cursor-ew-resize hover:bg-sky-300/40"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              style={{ left: `${currentTime * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-0.5 bg-sky-400 pointer-events-none z-20"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-sky-400 rotate-45 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
