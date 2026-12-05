import React, { useState } from 'react';
import { Wand2, Loader2, Sparkles, RefreshCw, AlertCircle, Plus } from 'lucide-react';
import type { AspectRatio, BeatAnalysis, MotionEffectInstance, MotionEffectType } from '../types/studio';
import { MOTION_GRAPHICS_CATALOG } from '../utils/motionCatalog';

interface MotionStudioViewProps {
  aspectRatio: AspectRatio;
  beatAnalysis: BeatAnalysis | null;
  onApplyMotionSpecToTimeline: (
    headlineText: string,
    cameraMovement: string,
    effects: MotionEffectInstance[]
  ) => void;
  onAddCatalogEffect: (type: MotionEffectType) => void;
}

interface GeneratedMotionResponse {
  conceptName: string;
  summary: string;
  cameraMovement: string;
  headlineText: string;
  textAnimationStyle?: string;
  effects: Array<{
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
  }>;
}

const PROMPT_PRESETS = [
  'Buat animasi teks 3D dengan efek cinematic dan camera zoom in halus',
  'Buat transisi liquid glass yang halus dengan partikel bercahaya',
  'Buat infografis dengan growing chart animation dan data dinamis',
  'Buat UI card dengan efek glassmorphism dan metrik real-time',
  'Buat kinetic typography yang mengikuti irama musik 120 BPM',
  'Buat animasi 3D isometric dengan pergerakan kamera sinematik',
];

export const MotionStudioView: React.FC<MotionStudioViewProps> = ({
  aspectRatio,
  beatAnalysis,
  onApplyMotionSpecToTimeline,
  onAddCatalogEffect,
}) => {
  const [prompt, setPrompt] = useState(PROMPT_PRESETS[0]);
  const [revisionText, setRevisionText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedSpec, setGeneratedSpec] = useState<GeneratedMotionResponse | null>(null);

  const callMotionApi = async (isRevision: boolean) => {
    if (!prompt.trim()) {
      setErrorMsg('Masukkan prompt motion graphics terlebih dahulu.');
      return;
    }
    if (isRevision && !revisionText.trim()) {
      setErrorMsg('Masukkan instruksi revisi terlebih dahulu.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const resp = await fetch('/api/ai/motion-graphics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          revisionInstruction: isRevision ? revisionText : undefined,
          previousSpec: isRevision ? generatedSpec : undefined,
          beatBpm: beatAnalysis?.bpm ?? 120,
          aspectRatio,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal menghasilkan konsep motion graphics.');
      }
      setGeneratedSpec(data);
      if (isRevision) setRevisionText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal terhubung ke AI Motion Studio.');
    } finally {
      setIsGenerating(false);
    }
  };

  const applyGenerated = () => {
    if (!generatedSpec) return;
    const instances: MotionEffectInstance[] = generatedSpec.effects.map((e, i) => ({
      id: `ai_mg_${Date.now()}_${i}`,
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
    }));
    onApplyMotionSpecToTimeline(
      generatedSpec.headlineText,
      generatedSpec.cameraMovement,
      instances
    );
  };

  const filteredCatalog =
    categoryFilter === 'All'
      ? MOTION_GRAPHICS_CATALOG
      : MOTION_GRAPHICS_CATALOG.filter((m) => m.category === categoryFilter);

  return (
    <div className="flex-1 overflow-y-auto bg-[#090B10] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* AI Motion Graphics Prompt Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 liquid-glass rounded-xl p-6 space-y-4">
            <div>
              <h1 className="text-xl font-semibold text-slate-100">
                AI Motion Graphics & Animation Studio
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Describe custom 2D/3D animations, liquid glass transitions, kinetic typography, or dynamic infographics, then revise and apply directly to your timeline.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PROMPT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrompt(preset)}
                  className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-slate-300 text-left transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mg-prompt-input" className="text-xs font-medium text-slate-300 block">
                Motion Graphics Prompt
              </label>
              <textarea
                id="mg-prompt-input"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] p-3 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => callMotionApi(false)}
                className="px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Designing Animation...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Generate Motion Concept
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
          </div>

          {/* Generated Spec & Revision Loop */}
          <div className="lg:col-span-5 studio-panel rounded-xl p-6 flex flex-col justify-between space-y-4">
            {!generatedSpec ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-2">
                <Sparkles className="w-7 h-7 text-sky-400/70" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Motion Specification Output
                </h2>
                <p className="text-xs text-slate-400 max-w-xs">
                  AI translates your instruction into layered motion parameters, colors, typography, and beat-reactive curves ready for revision.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-100">
                      {generatedSpec.conceptName}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {generatedSpec.summary}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-sky-300 mt-2">
                      Headline: "{generatedSpec.headlineText}" · Camera: {generatedSpec.cameraMovement}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {generatedSpec.effects.map((fx, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-[#090B10] border border-white/[0.08] flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-medium text-slate-100">{fx.label}</span>
                          <span className="text-slate-400 ml-2 font-mono-tabular">
                            {fx.intensity}% · {fx.speed}x
                          </span>
                        </div>
                        <span
                          className="w-4 h-4 rounded-sm border border-white/20"
                          style={{ backgroundColor: fx.accentColor }}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Revision Input */}
                  <div className="pt-2 border-t border-white/[0.08] space-y-2">
                    <label htmlFor="mg-revise-input" className="text-[11px] text-slate-400 block">
                      Request AI Revision
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="mg-revise-input"
                        type="text"
                        value={revisionText}
                        onChange={(e) => setRevisionText(e.target.value)}
                        placeholder="e.g. Ubah warna menjadi emerald dan tambah particle..."
                        className="flex-1 rounded-md bg-[#090B10] border border-white/[0.1] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() => callMotionApi(true)}
                        className="px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-xs text-slate-200 inline-flex items-center gap-1.5 shrink-0"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        Revise
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={applyGenerated}
                  className="w-full py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs transition-colors"
                >
                  Apply Concept to Timeline & Open Editor
                </button>
              </>
            )}
          </div>
        </div>

        {/* Complete 20 Motion Graphics Studio Library */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                20 Studio Motion Graphics & Animation Engines
              </h2>
              <p className="text-xs text-slate-400">
                Combine multiple effects on any timeline layer with independent intensity, speed, color, and beat-sync controls.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#10141D] border border-white/[0.08]">
              {['All', '2D & Typography', '3D & Camera', 'Glass & UI', 'Data & Particles'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredCatalog.map((item) => (
              <div
                key={item.type}
                className="studio-panel rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-sky-400/40 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">{item.category}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: item.defaultAccent }}
                    />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {item.label}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onAddCatalogEffect(item.type)}
                  className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-sky-400/20 text-slate-200 hover:text-sky-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add to Timeline
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
