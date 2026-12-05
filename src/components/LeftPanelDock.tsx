import React, { useState } from 'react';
import {
  FolderOpen,
  Sparkles,
  Type as TypeIcon,
  Music,
  Wand2,
  Upload,
  Plus,
  Loader2,
  AudioWaveform,
  AlertCircle,
  Film,
} from 'lucide-react';
import type {
  BeatAnalysis,
  LeftDockTab,
  MediaAsset,
  MotionEffectType,
  TimelineClip,
} from '../types/studio';
import { MOTION_GRAPHICS_CATALOG } from '../utils/motionCatalog';

interface LeftPanelDockProps {
  activeTab: LeftDockTab;
  onSelectTab: (tab: LeftDockTab) => void;
  assets: MediaAsset[];
  selectedClip: TimelineClip | null;
  beatAnalysis: BeatAnalysis | null;
  isAnalyzingAudio: boolean;
  audioError: string | null;
  onUploadFiles: (files: FileList) => void;
  onInsertAssetToTimeline: (asset: MediaAsset) => void;
  onAddMotionEffectToSelected: (effectType: MotionEffectType) => void;
  onAddTextClip: (text: string, style: 'kinetic' | '3d-extrude' | 'typewriter' | 'mask-reveal') => void;
  onAnalyzeAudioAndLyrics: (asset?: MediaAsset) => void;
  onSyncTimelineToBeats: () => void;
  onAddSyncedLyricsToTimeline: () => void;
  onRunQuickMotionPrompt: (prompt: string) => Promise<void>;
}

const DOCK_TABS: Array<{ id: LeftDockTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'media', label: 'Media', icon: FolderOpen },
  { id: 'motion', label: 'Motion FX', icon: Sparkles },
  { id: 'text', label: 'Text', icon: TypeIcon },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'ai-director', label: 'AI FX', icon: Wand2 },
];

export const LeftPanelDock: React.FC<LeftPanelDockProps> = ({
  activeTab,
  onSelectTab,
  assets,
  selectedClip,
  beatAnalysis,
  isAnalyzingAudio,
  audioError,
  onUploadFiles,
  onInsertAssetToTimeline,
  onAddMotionEffectToSelected,
  onAddTextClip,
  onAnalyzeAudioAndLyrics,
  onSyncTimelineToBeats,
  onAddSyncedLyricsToTimeline,
  onRunQuickMotionPrompt,
}) => {
  const [newText, setNewText] = useState('FUTURE VISUALS');
  const [textStyle, setTextStyle] = useState<'kinetic' | '3d-extrude' | 'typewriter' | 'mask-reveal'>('kinetic');
  const [fxCategory, setFxCategory] = useState<string>('All');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [isGeneratingFx, setIsGeneratingFx] = useState(false);
  const [fxPromptError, setFxPromptError] = useState<string | null>(null);

  const mediaAssets = assets.filter((a) =>
    ['photo', 'video', 'logo', 'music', 'sfx'].includes(a.category)
  );
  const audioAssets = assets.filter((a) => a.category === 'music' || a.category === 'sfx');

  const filteredEffects =
    fxCategory === 'All'
      ? MOTION_GRAPHICS_CATALOG
      : MOTION_GRAPHICS_CATALOG.filter((e) => e.category === fxCategory);

  const handleQuickPromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) {
      setFxPromptError('Masukkan deskripsi animasi motion graphics terlebih dahulu.');
      return;
    }
    setFxPromptError(null);
    setIsGeneratingFx(true);
    try {
      await onRunQuickMotionPrompt(quickPrompt);
      setQuickPrompt('');
    } catch (err) {
      setFxPromptError(err instanceof Error ? err.message : 'Gagal membuat motion graphics.');
    } finally {
      setIsGeneratingFx(false);
    }
  };

  return (
    <aside
      aria-label="Studio Tool Dock"
      className="w-80 shrink-0 bg-[#0E121B] flex flex-col border-r border-white/[0.06] overflow-hidden"
    >
      {/* Dock Tab Strip */}
      <div role="tablist" aria-label="Editor tools" className="grid grid-cols-5 border-b border-white/[0.06] bg-[#0B0E15] shrink-0">
        {DOCK_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(tab.id)}
              className={`py-2.5 px-1 flex flex-col items-center gap-1 text-[11px] font-medium transition-colors border-b-2 ${
                active
                  ? 'text-sky-400 border-sky-400 bg-white/[0.03]'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'media' && (
          <>
            <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-sky-400/40 bg-sky-400/[0.06] hover:bg-sky-400/[0.12] text-xs font-medium text-sky-300 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload Photos, Videos & Audio
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) onUploadFiles(e.target.files);
                }}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              {mediaAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-lg bg-[#090B10] border border-white/[0.08] overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-[#131926] relative flex items-center justify-center overflow-hidden">
                    {asset.url && asset.category !== 'music' && asset.category !== 'sfx' ? (
                      asset.category === 'video' ? (
                        <video
                          src={asset.url}
                          muted
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={asset.url}
                          alt={asset.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : asset.category === 'video' ? (
                      <div className="w-full h-full bg-gradient-to-br from-sky-950 via-slate-900 to-indigo-950 flex items-center justify-center">
                        <Film className="w-5 h-5 text-sky-400/80" aria-hidden="true" />
                      </div>
                    ) : (
                      <Music className="w-5 h-5 text-emerald-400/75" aria-hidden="true" />
                    )}
                  </div>
                  <div className="p-2 flex flex-col gap-1.5">
                    <p className="text-[11px] font-medium text-slate-200 truncate">
                      {asset.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-500 capitalize">
                        {asset.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInsertAssetToTimeline(asset)}
                        aria-label={`Add ${asset.name} to timeline`}
                        className="px-2 py-0.5 rounded bg-sky-400/15 hover:bg-sky-400/25 text-sky-300 text-[10px] font-medium inline-flex items-center gap-1"
                      >
                        <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'motion' && (
          <>
            <div className="space-y-1.5">
              <label htmlFor="dock-fx-cat" className="text-[11px] text-slate-400 block">
                Filter Motion Graphics ({filteredEffects.length})
              </label>
              <select
                id="dock-fx-cat"
                value={fxCategory}
                onChange={(e) => setFxCategory(e.target.value)}
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="All">All 20 Studio Effects</option>
                <option value="2D & Typography">2D & Typography</option>
                <option value="3D & Camera">3D & Camera</option>
                <option value="Glass & UI">Glass & UI</option>
                <option value="Data & Particles">Data & Particles</option>
              </select>
            </div>

            {!selectedClip && (
              <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-md p-2">
                Select a visual clip or apply directly to add a new FX overlay track clip.
              </p>
            )}

            <div className="space-y-2">
              {filteredEffects.map((item) => (
                <div
                  key={item.type}
                  className="p-2.5 rounded-lg bg-[#090B10] border border-white/[0.08] flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-100 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddMotionEffectToSelected(item.type)}
                    aria-label={`Apply ${item.label}`}
                    className="px-2 py-1 rounded bg-sky-400/15 hover:bg-sky-400/25 text-sky-300 text-[11px] font-medium shrink-0"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'text' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-semibold text-slate-200">Kinetic Text & Titles</h3>
            <div className="space-y-1">
              <label htmlFor="new-text-input" className="text-slate-400 block">
                Title Text
              </label>
              <input
                id="new-text-input"
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Enter headline text..."
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-2 text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-text-style" className="text-slate-400 block">
                Typography Animation
              </label>
              <select
                id="new-text-style"
                value={textStyle}
                onChange={(e) =>
                  setTextStyle(
                    e.target.value as 'kinetic' | '3d-extrude' | 'typewriter' | 'mask-reveal'
                  )
                }
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-2 text-slate-200"
              >
                <option value="kinetic">Kinetic Typography</option>
                <option value="3d-extrude">3D Typography</option>
                <option value="typewriter">Dynamic Typewriter</option>
                <option value="mask-reveal">Text Mask Reveal</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                if (newText.trim()) onAddTextClip(newText.trim(), textStyle);
              }}
              className="w-full py-2 rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold transition-colors"
            >
              Add Text Layer at Playhead
            </button>
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-200">AI Beat & Lyric Sync</h3>
              {beatAnalysis && (
                <span className="font-mono-tabular text-sky-400">
                  {beatAnalysis.bpm} BPM
                </span>
              )}
            </div>

            <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-emerald-400/40 bg-emerald-400/[0.06] hover:bg-emerald-400/[0.12] text-emerald-300 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload Music / Audio
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) onUploadFiles(e.target.files);
                }}
              />
            </label>

            <div className="space-y-1.5">
              {audioAssets.map((audio) => (
                <div
                  key={audio.id}
                  className="p-2.5 rounded-lg bg-[#090B10] border border-white/[0.08] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200 truncate">
                      {audio.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInsertAssetToTimeline(audio)}
                      className="text-[11px] text-sky-400 hover:text-sky-300 shrink-0"
                    >
                      + Timeline
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isAnalyzingAudio}
                    onClick={() => onAnalyzeAudioAndLyrics(audio)}
                    className="w-full py-1.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isAnalyzingAudio ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        Analyzing Beats & Lyrics...
                      </>
                    ) : (
                      <>
                        <AudioWaveform className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        Analyze Beats & Lyrics
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>

            {audioError && (
              <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{audioError}</span>
              </div>
            )}

            {beatAnalysis && (
              <div className="p-3 rounded-lg bg-[#090B10] border border-white/[0.08] space-y-2.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-mono-tabular">
                  <span>{beatAnalysis.beats.length} Beats</span>
                  <span>{beatAnalysis.sections.length} Sections</span>
                  <span>{beatAnalysis.lyrics.length} Lyrics</span>
                </div>

                {/* Song Structure Map */}
                <div className="flex h-4 rounded overflow-hidden border border-white/10">
                  {beatAnalysis.sections.map((sec) => {
                    const widthPct =
                      ((sec.endTime - sec.startTime) / Math.max(1, beatAnalysis.duration)) *
                      100;
                    return (
                      <div
                        key={sec.id}
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: `${sec.color}44`,
                        }}
                        title={`${sec.label}: ${sec.startTime.toFixed(1)}s - ${sec.endTime.toFixed(1)}s`}
                        className="border-r border-black/40 flex items-center justify-center text-[9px] text-slate-100 truncate px-0.5"
                      >
                        {sec.label}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={onSyncTimelineToBeats}
                    className="w-full py-1.5 rounded bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-300 font-medium"
                  >
                    Sync Cuts & Camera to Beats
                  </button>
                  {beatAnalysis.lyrics.length > 0 && (
                    <button
                      type="button"
                      onClick={onAddSyncedLyricsToTimeline}
                      className="w-full py-1.5 rounded bg-sky-400/20 hover:bg-sky-400/30 text-sky-300 font-medium"
                    >
                      Place Synced Lyrics on T1
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai-director' && (
          <form onSubmit={handleQuickPromptSubmit} className="space-y-3 text-xs">
            <h3 className="font-semibold text-slate-200">
              AI Motion Graphics Prompt
            </h3>
            <p className="text-[11px] text-slate-400">
              Describe any 2D/3D animation, glassmorphism card, or kinetic typography effect to apply to the selected clip.
            </p>
            <textarea
              rows={4}
              aria-label="Motion graphics prompt"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="e.g. Buat transisi liquid glass halus dengan animasi teks 3D cinematic mengikuti beat musik..."
              className="w-full bg-[#090B10] border border-white/[0.1] rounded-md p-2.5 text-slate-100"
            />
            {fxPromptError && (
              <p className="text-[11px] text-rose-300">{fxPromptError}</p>
            )}
            <button
              type="submit"
              disabled={isGeneratingFx}
              className="w-full py-2 rounded-md bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold inline-flex items-center justify-center gap-1.5"
            >
              {isGeneratingFx ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Generating Motion Spec...
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Generate & Apply FX
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </aside>
  );
};
