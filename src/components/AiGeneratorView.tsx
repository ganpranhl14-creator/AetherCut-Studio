import React, { useState } from 'react';
import {
  Clapperboard,
  Upload,
  Loader2,
  Check,
  AlertCircle,
  Play,
} from 'lucide-react';
import type {
  AiDirectorScenePlan,
  AspectRatio,
  BeatAnalysis,
  MediaAsset,
} from '../types/studio';

interface AiGeneratorViewProps {
  assets: MediaAsset[];
  aspectRatio: AspectRatio;
  beatAnalysis: BeatAnalysis | null;
  onUploadFiles: (files: FileList) => void;
  onApplyGeneratedStoryboard: (
    projectTitle: string,
    scenes: AiDirectorScenePlan[],
    syncToBeats: boolean
  ) => void;
}

const STYLE_PRESETS = [
  'Cinematic Editorial',
  'Futuristic Liquid Glass',
  'High-Energy Music Video',
  'Minimalist Luxury Brand',
  'Dynamic Data Documentary',
];

const MOOD_PRESETS = [
  'Atmospheric & Dramatic',
  'Euphoric & Beat-Driven',
  'Clean Corporate Precision',
  'Nocturnal Neon Contrast',
];

export const AiGeneratorView: React.FC<AiGeneratorViewProps> = ({
  assets,
  aspectRatio,
  beatAnalysis,
  onUploadFiles,
  onApplyGeneratedStoryboard,
}) => {
  const [prompt, setPrompt] = useState(
    'Buat video sinematik futuristik yang menggabungkan kota malam hujan, arsitektur kaca minimalis, dan puncak gunung es dengan animasi kamera zoom halus, liquid glass transition, dan kinetic typography mengikuti irama musik.'
  );
  const [style, setStyle] = useState(STYLE_PRESETS[0]);
  const [mood, setMood] = useState(MOOD_PRESETS[0]);
  const [targetDuration, setTargetDuration] = useState<12 | 18 | 24 | 36>(24);
  const [syncToBeats, setSyncToBeats] = useState(true);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>(() =>
    assets.filter((a) => a.category === 'photo' || a.category === 'video' || a.category === 'logo').map((a) => a.id)
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<{
    projectTitle: string;
    directorNotes: string;
    scenes: AiDirectorScenePlan[];
  } | null>(null);

  const selectableVisuals = assets.filter(
    (a) => a.category === 'photo' || a.category === 'video' || a.category === 'logo'
  );

  const toggleAsset = (id: string) => {
    setSelectedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setErrorMsg('Silakan tulis prompt konsep video Anda terlebih dahulu.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const selectedMedia = assets
        .filter((a) => selectedAssetIds.includes(a.id))
        .map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          description: a.description,
        }));

      const resp = await fetch('/api/ai/generate-video-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          style,
          mood,
          aspectRatio,
          targetDuration,
          mediaItems: selectedMedia,
          beatTimestamps: syncToBeats && beatAnalysis ? beatAnalysis.beats : [],
          songSections: syncToBeats && beatAnalysis ? beatAnalysis.sections : [],
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal menyusun storyboard AI.');
      }

      setGeneratedPlan(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil AI Director.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#090B10] p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Prompt & Media Composer */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-7 liquid-glass rounded-xl p-6 space-y-5"
        >
          <div>
            <h1 className="text-xl font-semibold text-slate-100">
              AI Video Director & Storyboard Synthesizer
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Combine text prompts, uploaded photos, video clips, and music beats into an editable multi-track cinematic video sequence.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="ai-video-prompt" className="text-xs font-medium text-slate-300 block">
              Video Concept, Visual Style, Camera & Mood Prompt
            </label>
            <textarea
              id="ai-video-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the story, transitions, camera motion, and atmosphere..."
              className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] p-3 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ai-style" className="text-xs text-slate-400 block">
                Visual Style
              </label>
              <select
                id="ai-style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-xs text-slate-200"
              >
                {STYLE_PRESETS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-mood" className="text-xs text-slate-400 block">
                Atmosphere & Mood
              </label>
              <select
                id="ai-mood"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-xs text-slate-200"
              >
                {MOOD_PRESETS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-dur" className="text-xs text-slate-400 block">
                Target Duration
              </label>
              <select
                id="ai-dur"
                value={targetDuration}
                onChange={(e) => setTargetDuration(Number(e.target.value) as 12 | 18 | 24 | 36)}
                className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-xs text-slate-200 font-mono-tabular"
              >
                <option value={12}>12 Seconds</option>
                <option value={18}>18 Seconds</option>
                <option value={24}>24 Seconds</option>
                <option value={36}>36 Seconds</option>
              </select>
            </div>
          </div>

          {/* Media Selection */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Include Photos & Clips ({selectedAssetIds.length} selected)
              </span>
              <label className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Upload More Media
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
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {selectableVisuals.map((asset) => {
                const checked = selectedAssetIds.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggleAsset(asset.id)}
                    aria-pressed={checked}
                    className={`relative rounded-lg overflow-hidden border text-left transition-all ${
                      checked
                        ? 'border-sky-400 ring-1 ring-sky-400'
                        : 'border-white/[0.08] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="aspect-video bg-[#111726]">
                      {asset.url ? (
                        asset.category === 'video' ? (
                          <video src={asset.url} muted className="w-full h-full object-cover" />
                        ) : (
                          <img
                            src={asset.url}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">
                          4K Procedural
                        </div>
                      )}
                    </div>
                    <div className="p-1.5 bg-[#090B10] flex items-center justify-between gap-1">
                      <span className="text-[11px] text-slate-200 truncate">
                        {asset.name}
                      </span>
                      {checked && <Check className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={syncToBeats}
                onChange={(e) => setSyncToBeats(e.target.checked)}
                className="accent-sky-400"
              />
              Synchronize scene cuts to music beats ({beatAnalysis ? `${beatAnalysis.bpm} BPM` : 'No track'})
            </label>

            <button
              type="submit"
              disabled={isGenerating}
              className="px-5 py-2.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Synthesizing Storyboard...
                </>
              ) : (
                <>
                  <Clapperboard className="w-4 h-4" aria-hidden="true" />
                  Generate AI Video Plan
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Right: Storyboard Output & One-Click Apply */}
        <div className="lg:col-span-5 studio-panel rounded-xl p-6 flex flex-col justify-between space-y-4">
          {!generatedPlan ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-2">
              <Clapperboard className="w-8 h-8 text-sky-400/70" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-200">
                Generated Storyboard Preview
              </h2>
              <p className="text-xs text-slate-400 max-w-xs">
                Submit your prompt to generate synchronized scenes with camera choreography, transitions, and motion graphics layers ready for timeline editing.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3 overflow-y-auto max-h-[500px] pr-1">
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    {generatedPlan.projectTitle}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {generatedPlan.directorNotes}
                  </p>
                </div>

                <div className="space-y-2">
                  {generatedPlan.scenes.map((scene, idx) => (
                    <div
                      key={`${scene.title}_${idx}`}
                      className="p-3 rounded-lg bg-[#090B10] border border-white/[0.08] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-100">
                          {idx + 1}. {scene.title}
                        </span>
                        <span className="font-mono-tabular text-sky-400">
                          {scene.duration}s
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {scene.visualConcept}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300 pt-1">
                        <span>{scene.cameraMovement}</span>
                        <span aria-hidden="true">·</span>
                        <span>{scene.transitionIn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-300">{scene.motionEffect}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onApplyGeneratedStoryboard(
                    generatedPlan.projectTitle,
                    generatedPlan.scenes,
                    syncToBeats
                  )
                }
                className="w-full py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Build & Open on Editor Timeline
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
