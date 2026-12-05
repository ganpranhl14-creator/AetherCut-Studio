import React, { useRef, useState } from 'react';
import { X, Film, Download, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import type {
  AspectRatio,
  BeatAnalysis,
  ExportSettings,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';
import type { MediaElementCache } from '../utils/canvasRenderer';
import { getExportPixelDimensions } from '../utils/timelineMath';
import { renderAndExportVideo, type ExportResult } from '../utils/videoExporter';

interface ExportModalProps {
  isOpen: boolean;
  defaultAspectRatio: AspectRatio;
  clips: TimelineClip[];
  tracks: TimelineTrack[];
  mediaCache: MediaElementCache;
  beatAnalysis: BeatAnalysis | null;
  onClose: () => void;
  onSaveRenderedAsset: (result: ExportResult, settings: ExportSettings) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  defaultAspectRatio,
  clips,
  tracks,
  mediaCache,
  beatAnalysis,
  onClose,
  onSaveRenderedAsset,
}) => {
  const [settings, setSettings] = useState<ExportSettings>({
    resolution: '1080p',
    format: 'mp4',
    fps: 30,
    bitrateMbps: 18,
    aspectRatio: defaultAspectRatio,
    includeAudio: true,
  });
  const [isRendering, setIsRendering] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!isOpen) return null;

  const dims = getExportPixelDimensions(settings.resolution, settings.aspectRatio);

  const startRender = async () => {
    setErrorMsg(null);
    setExportResult(null);
    setProgressPct(0);
    setIsRendering(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await renderAndExportVideo(
        settings,
        clips,
        tracks,
        mediaCache,
        beatAnalysis,
        (pct, cur, total) => {
          setProgressPct(pct);
          setProgressText(`${cur.toFixed(1)}s / ${total.toFixed(1)}s`);
        },
        controller.signal
      );
      setExportResult(result);
      onSaveRenderedAsset(result, settings);
    } catch (err) {
      if (!controller.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'Export rendering failed.');
      }
    } finally {
      setIsRendering(false);
      abortRef.current = null;
    }
  };

  const handleClose = () => {
    if (isRendering && abortRef.current) {
      abortRef.current.abort();
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl liquid-glass rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="export-modal-title" className="text-lg font-semibold text-slate-100">
              Export & Render Video
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
              Output: {dims.width} × {dims.height} · {settings.fps} FPS · {settings.bitrateMbps} Mbps
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close export modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="exp-res" className="text-slate-300 font-medium block">
              Resolution
            </label>
            <select
              id="exp-res"
              disabled={isRendering}
              value={settings.resolution}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  resolution: e.target.value as ExportSettings['resolution'],
                }))
              }
              className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-slate-100"
            >
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="2k">2K QHD (1440p)</option>
              <option value="4k">4K Ultra HD (2160p)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-format" className="text-slate-300 font-medium block">
              Format
            </label>
            <select
              id="exp-format"
              disabled={isRendering}
              value={settings.format}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  format: e.target.value as ExportSettings['format'],
                }))
              }
              className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-slate-100"
            >
              <option value="mp4">MP4 (H.264 / Compatible)</option>
              <option value="mov">MOV (QuickTime Container)</option>
              <option value="webm">WebM (VP9 Master)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-fps" className="text-slate-300 font-medium block">
              Frame Rate
            </label>
            <select
              id="exp-fps"
              disabled={isRendering}
              value={settings.fps}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  fps: Number(e.target.value) as 24 | 30 | 60,
                }))
              }
              className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-slate-100 font-mono-tabular"
            >
              <option value={24}>24 FPS (Cinema)</option>
              <option value={30}>30 FPS (Standard)</option>
              <option value={60}>60 FPS (Smooth Motion)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-bitrate" className="text-slate-300 font-medium block">
              Bitrate & Quality
            </label>
            <select
              id="exp-bitrate"
              disabled={isRendering}
              value={settings.bitrateMbps}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  bitrateMbps: Number(e.target.value) as 8 | 18 | 45,
                }))
              }
              className="w-full rounded-lg bg-[#090B10] border border-white/[0.1] px-3 py-2 text-slate-100 font-mono-tabular"
            >
              <option value={8}>Standard (8 Mbps)</option>
              <option value={18}>High Quality (18 Mbps)</option>
              <option value={45}>Master Studio (45 Mbps)</option>
            </select>
          </div>

          <div className="space-y-1.5 col-span-2">
            <span className="text-slate-300 font-medium block">Aspect Ratio</span>
            <div className="grid grid-cols-4 gap-2">
              {(['16:9', '9:16', '1:1', '4:5'] as AspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  disabled={isRendering}
                  onClick={() => setSettings((s) => ({ ...s, aspectRatio: ratio }))}
                  className={`py-2 rounded-lg border font-mono-tabular transition-colors ${
                    settings.aspectRatio === ratio
                      ? 'bg-sky-400/20 border-sky-400 text-sky-300'
                      : 'bg-[#090B10] border-white/[0.08] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            disabled={isRendering}
            checked={settings.includeAudio}
            onChange={(e) =>
              setSettings((s) => ({ ...s, includeAudio: e.target.checked }))
            }
            className="accent-sky-400"
          />
          Mix synchronized audio & music tracks into final video stream
        </label>

        {isRendering && (
          <div className="p-3.5 rounded-xl bg-[#090B10] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-sky-300 inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Rendering composition frames...
              </span>
              <span className="font-mono-tabular text-slate-300">
                {progressPct}% · {progressText}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-sky-400 transition-all duration-150"
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {exportResult && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
            <div className="flex items-center justify-between text-xs text-emerald-200">
              <span className="font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                Render Complete & Saved to Asset Library
              </span>
              <span className="font-mono-tabular">
                {exportResult.width}×{exportResult.height} · {(exportResult.blob.size / (1024 * 1024)).toFixed(2)} MB
              </span>
            </div>
            <a
              href={exportResult.url}
              download={exportResult.filename}
              className="w-full py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download {exportResult.filename}
            </a>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-slate-200"
          >
            {isRendering ? 'Cancel Render' : 'Close'}
          </button>
          {!isRendering && (
            <button
              type="button"
              onClick={startRender}
              className="px-5 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              Start Render
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
