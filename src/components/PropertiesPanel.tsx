import React from 'react';
import { Diamond, Trash2, Sparkles } from 'lucide-react';
import type {
  CameraMovement,
  KeyframeProperty,
  TimelineClip,
  TransitionType,
} from '../types/studio';

interface PropertiesPanelProps {
  clip: TimelineClip | null;
  currentTime: number;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>) => void;
}

const CAMERA_OPTIONS: Array<{ value: CameraMovement; label: string }> = [
  { value: 'static', label: 'Static Camera' },
  { value: 'zoom-in', label: 'Smooth Zoom In' },
  { value: 'zoom-out', label: 'Smooth Zoom Out' },
  { value: 'pan-left', label: 'Pan Left' },
  { value: 'pan-right', label: 'Pan Right' },
  { value: 'ken-burns', label: 'Ken Burns Drift' },
  { value: 'dolly-3d', label: '3D Cinematic Dolly' },
  { value: 'beat-pulse', label: 'Beat-Reactive Pulse' },
];

const TRANSITION_OPTIONS: Array<{ value: TransitionType; label: string }> = [
  { value: 'none', label: 'None (Hard Cut)' },
  { value: 'cross-dissolve', label: 'Cross Dissolve' },
  { value: 'liquid-glass', label: 'Liquid Glass Wipe' },
  { value: 'whip-pan', label: 'Whip Pan Blur' },
  { value: 'zoom-morph', label: 'Zoom Morph' },
  { value: 'cinematic-fade', label: 'Cinematic Fade' },
];

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  clip,
  currentTime,
  onUpdateClip,
}) => {
  if (!clip) {
    return (
      <aside
        aria-label="Properties Inspector"
        className="w-80 shrink-0 bg-[#0E121B] p-5 flex flex-col justify-center items-center text-center border-l border-white/[0.06]"
      >
        <p className="text-sm font-medium text-slate-300">No Clip Selected</p>
        <p className="text-xs text-slate-500 mt-1.5 max-w-[210px]">
          Select any video, photo, motion graphic, text, or audio clip on the timeline to inspect transforms, keyframes, and effects.
        </p>
      </aside>
    );
  }

  const localTime = Math.max(
    0,
    Math.min(clip.duration, Number((currentTime - clip.startTime).toFixed(2)))
  );

  const toggleKeyframe = (property: KeyframeProperty, value: number) => {
    const existingIdx = clip.keyframes.findIndex(
      (k) => k.property === property && Math.abs(k.time - localTime) < 0.15
    );
    if (existingIdx >= 0) {
      const next = clip.keyframes.filter((_, i) => i !== existingIdx);
      onUpdateClip(clip.id, { keyframes: next });
    } else {
      const next = [
        ...clip.keyframes,
        {
          id: `kf_${Date.now()}_${property}`,
          time: localTime,
          property,
          value,
          easing: 'ease-in-out' as const,
        },
      ];
      onUpdateClip(clip.id, { keyframes: next });
    }
  };

  const hasKeyframeNear = (property: KeyframeProperty) =>
    clip.keyframes.some(
      (k) => k.property === property && Math.abs(k.time - localTime) < 0.15
    );

  const updateTransform = (prop: KeyframeProperty, val: number) => {
    onUpdateClip(clip.id, {
      transform: { ...clip.transform, [prop]: val },
    });
  };

  return (
    <aside
      aria-label="Properties Inspector"
      className="w-80 shrink-0 bg-[#0E121B] border-l border-white/[0.06] flex flex-col overflow-y-auto"
    >
      <div className="px-4 py-3 border-b border-white/[0.06]">
        <h2 className="text-xs font-semibold text-slate-100 truncate">
          {clip.name}
        </h2>
        <p className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
          {clip.kind} · Start {clip.startTime.toFixed(1)}s · Dur {clip.duration.toFixed(1)}s
        </p>
      </div>

      <div className="p-4 space-y-5 text-xs">
        {/* Transform & Keyframes */}
        {clip.kind !== 'audio' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-200">Transform & Keyframes</h3>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                @{localTime.toFixed(2)}s
              </span>
            </div>

            {(
              [
                { key: 'x', label: 'Position X', min: -80, max: 80, step: 1, unit: '%' },
                { key: 'y', label: 'Position Y', min: -80, max: 80, step: 1, unit: '%' },
                { key: 'scale', label: 'Scale', min: 0.3, max: 2.5, step: 0.05, unit: 'x' },
                { key: 'rotation', label: 'Rotation', min: -180, max: 180, step: 1, unit: 'deg' },
                { key: 'opacity', label: 'Opacity', min: 0, max: 100, step: 1, unit: '%' },
                { key: 'speed', label: 'Playback Speed', min: 0.25, max: 3, step: 0.05, unit: 'x' },
              ] as const
            ).map((item) => {
              const val = clip.transform[item.key];
              const isKeyed = hasKeyframeNear(item.key);
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`prop-${item.key}`}
                      className="text-slate-400"
                    >
                      {item.label}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-slate-200">
                        {item.key === 'scale' || item.key === 'speed'
                          ? val.toFixed(2)
                          : Math.round(val)}
                        {item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleKeyframe(item.key, val)}
                        aria-label={`Toggle keyframe for ${item.label}`}
                        aria-pressed={isKeyed}
                        className={`p-1 rounded transition-colors ${
                          isKeyed
                            ? 'text-sky-400 bg-sky-400/15'
                            : 'text-slate-500 hover:text-slate-200'
                        }`}
                      >
                        <Diamond className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <input
                    id={`prop-${item.key}`}
                    type="range"
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    value={val}
                    onChange={(e) => updateTransform(item.key, Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              );
            })}

            {clip.keyframes.length > 0 && (
              <div className="pt-2 border-t border-white/[0.06] space-y-1">
                <span className="text-[11px] text-slate-400">
                  Active Keyframes ({clip.keyframes.length})
                </span>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {clip.keyframes.map((kf) => (
                    <div
                      key={kf.id}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-white/[0.04]"
                    >
                      <span className="font-mono-tabular text-sky-300">
                        {kf.property} @ {kf.time.toFixed(2)}s
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClip(clip.id, {
                            keyframes: clip.keyframes.filter((k) => k.id !== kf.id),
                          })
                        }
                        aria-label={`Remove keyframe ${kf.property} at ${kf.time}s`}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Camera & Transition */}
        {(clip.kind === 'photo' || clip.kind === 'video' || clip.kind === 'procedural') && (
          <div className="space-y-3 pt-4 border-t border-white/[0.06]">
            <h3 className="font-semibold text-slate-200">Camera & Transition</h3>
            <div className="space-y-1">
              <label htmlFor="prop-camera" className="text-slate-400 block">
                Camera Movement
              </label>
              <select
                id="prop-camera"
                value={clip.cameraMovement}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    cameraMovement: e.target.value as CameraMovement,
                  })
                }
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-slate-200"
              >
                {CAMERA_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="prop-transition" className="text-slate-400 block">
                Transition In
              </label>
              <select
                id="prop-transition"
                value={clip.transitionIn}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    transitionIn: e.target.value as TransitionType,
                  })
                }
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-slate-200"
              >
                {TRANSITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Color Grading */}
            <div className="space-y-2 pt-2">
              <h4 className="font-medium text-slate-300">Color Grading</h4>
              {(
                [
                  { key: 'brightness', label: 'Brightness', min: 60, max: 140 },
                  { key: 'contrast', label: 'Contrast', min: 60, max: 150 },
                  { key: 'saturation', label: 'Saturation', min: 0, max: 180 },
                  { key: 'vignette', label: 'Vignette', min: 0, max: 80 },
                ] as const
              ).map((c) => (
                <div key={c.key} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <label htmlFor={`cg-${c.key}`} className="text-slate-400">
                      {c.label}
                    </label>
                    <span className="font-mono-tabular text-slate-300">
                      {clip.colorGrade[c.key]}%
                    </span>
                  </div>
                  <input
                    id={`cg-${c.key}`}
                    type="range"
                    min={c.min}
                    max={c.max}
                    value={clip.colorGrade[c.key]}
                    onChange={(e) =>
                      onUpdateClip(clip.id, {
                        colorGrade: {
                          ...clip.colorGrade,
                          [c.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-sky-400"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Text Editor Controls */}
        {clip.kind === 'text' && clip.textConfig && (
          <div className="space-y-3 pt-4 border-t border-white/[0.06]">
            <h3 className="font-semibold text-slate-200">Typography & Text</h3>
            <div className="space-y-1">
              <label htmlFor="prop-text-content" className="text-slate-400 block">
                Text Content
              </label>
              <textarea
                id="prop-text-content"
                rows={2}
                value={clip.textConfig.text}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    name: e.target.value.slice(0, 24) || 'Text Layer',
                    textConfig: { ...clip.textConfig!, text: e.target.value },
                  })
                }
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="prop-text-style" className="text-slate-400 block">
                Animation Style
              </label>
              <select
                id="prop-text-style"
                value={clip.textConfig.animationStyle}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    textConfig: {
                      ...clip.textConfig!,
                      animationStyle: e.target.value as NonNullable<
                        TimelineClip['textConfig']
                      >['animationStyle'],
                    },
                  })
                }
                className="w-full bg-[#090B10] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-slate-200"
              >
                <option value="kinetic">Kinetic Typography</option>
                <option value="3d-extrude">3D Extruded Title</option>
                <option value="typewriter">Typewriter Reveal</option>
                <option value="mask-reveal">Text Mask Reveal</option>
                <option value="subtitle-lyric">Synced Lyric Caption</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor="prop-font-size" className="text-slate-400">
                  Font Size
                </label>
                <span className="font-mono-tabular text-slate-200">
                  {clip.textConfig.fontSize}px
                </span>
              </div>
              <input
                id="prop-font-size"
                type="range"
                min={20}
                max={96}
                value={clip.textConfig.fontSize}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    textConfig: {
                      ...clip.textConfig!,
                      fontSize: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label htmlFor="prop-text-glass" className="text-slate-300">
                Glass Backing Card
              </label>
              <input
                id="prop-text-glass"
                type="checkbox"
                checked={clip.textConfig.backgroundGlass}
                onChange={(e) =>
                  onUpdateClip(clip.id, {
                    textConfig: {
                      ...clip.textConfig!,
                      backgroundGlass: e.target.checked,
                    },
                  })
                }
                className="accent-sky-400"
              />
            </div>
          </div>
        )}

        {/* Audio Controls */}
        {clip.kind === 'audio' && (
          <div className="space-y-3 pt-2">
            <h3 className="font-semibold text-slate-200">Audio Mixing</h3>
            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor="prop-audio-vol" className="text-slate-400">
                  Volume
                </label>
                <span className="font-mono-tabular text-slate-200">
                  {clip.volume ?? 85}%
                </span>
              </div>
              <input
                id="prop-audio-vol"
                type="range"
                min={0}
                max={100}
                value={clip.volume ?? 85}
                onChange={(e) =>
                  onUpdateClip(clip.id, { volume: Number(e.target.value) })
                }
                className="w-full accent-emerald-400"
              />
            </div>
          </div>
        )}

        {/* Active Motion Graphics Stack */}
        {clip.kind !== 'audio' && (
          <div className="space-y-3 pt-4 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                Motion Graphics ({clip.motionEffects.length})
              </h3>
            </div>

            {clip.motionEffects.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Add effects from the Motion FX tab or Motion Studio to layer animations here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {clip.motionEffects.map((fx) => (
                  <div
                    key={fx.id}
                    className="p-2.5 rounded-lg bg-[#090B10] border border-white/[0.07] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200 truncate">
                        {fx.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          aria-label={`Enable ${fx.label}`}
                          checked={fx.enabled}
                          onChange={(e) =>
                            onUpdateClip(clip.id, {
                              motionEffects: clip.motionEffects.map((item) =>
                                item.id === fx.id
                                  ? { ...item, enabled: e.target.checked }
                                  : item
                              ),
                            })
                          }
                          className="accent-sky-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClip(clip.id, {
                              motionEffects: clip.motionEffects.filter(
                                (item) => item.id !== fx.id
                              ),
                            })
                          }
                          aria-label={`Remove ${fx.label}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Intensity</span>
                        <span className="font-mono-tabular">{fx.intensity}%</span>
                      </div>
                      <input
                        type="range"
                        aria-label={`${fx.label} intensity`}
                        min={10}
                        max={100}
                        value={fx.intensity}
                        onChange={(e) =>
                          onUpdateClip(clip.id, {
                            motionEffects: clip.motionEffects.map((item) =>
                              item.id === fx.id
                                ? { ...item, intensity: Number(e.target.value) }
                                : item
                            ),
                          })
                        }
                        className="w-full accent-sky-400"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <label className="text-slate-400 flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={fx.beatReactive}
                          onChange={(e) =>
                            onUpdateClip(clip.id, {
                              motionEffects: clip.motionEffects.map((item) =>
                                item.id === fx.id
                                  ? { ...item, beatReactive: e.target.checked }
                                  : item
                              ),
                            })
                          }
                          className="accent-sky-400"
                        />
                        Beat Reactive
                      </label>
                      <input
                        type="color"
                        aria-label={`${fx.label} accent color`}
                        value={fx.accentColor}
                        onChange={(e) =>
                          onUpdateClip(clip.id, {
                            motionEffects: clip.motionEffects.map((item) =>
                              item.id === fx.id
                                ? { ...item, accentColor: e.target.value }
                                : item
                            ),
                          })
                        }
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
