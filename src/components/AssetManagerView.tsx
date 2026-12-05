import React, { useState } from 'react';
import { Upload, Search, Plus, Download, Trash2, Film, Music, Type as TypeIcon, Sparkles } from 'lucide-react';
import type { AssetCategory, MediaAsset } from '../types/studio';

interface AssetManagerViewProps {
  assets: MediaAsset[];
  onUploadFiles: (files: FileList) => void;
  onInsertAssetToTimeline: (asset: MediaAsset) => void;
  onDeleteAsset: (assetId: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | AssetCategory; label: string }> = [
  { id: 'all', label: 'All Assets' },
  { id: 'photo', label: 'Photos' },
  { id: 'video', label: 'Videos' },
  { id: 'music', label: 'Music' },
  { id: 'sfx', label: 'Sound Effects' },
  { id: 'font', label: 'Fonts' },
  { id: 'motion_graphic', label: 'Motion Graphics' },
  { id: 'template', label: 'Templates' },
  { id: 'transition', label: 'Transitions' },
  { id: 'logo', label: 'Logos' },
  { id: 'rendered', label: 'Rendered Videos' },
];

export const AssetManagerView: React.FC<AssetManagerViewProps> = ({
  assets,
  onUploadFiles,
  onInsertAssetToTimeline,
  onDeleteAsset,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | AssetCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = assets.filter((asset) => {
    const matchCat = activeCategory === 'all' || asset.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      asset.name.toLowerCase().includes(q) ||
      asset.tags.some((t) => t.toLowerCase().includes(q));
    return matchCat && matchSearch;
  });

  return (
    <div className="flex-1 overflow-y-auto bg-[#090B10] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-100">
              Asset Management Vault
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Centralized repository of photos, footage, music, SFX, fonts, motion graphics, templates, transitions, logos, and rendered exports.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search assets"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assets or tags..."
                className="pl-9 pr-3 py-2 w-60 rounded-lg bg-[#10141D] border border-white/[0.1] text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>

            <label className="px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import Media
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
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-white/[0.08]">
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            const count =
              tab.id === 'all'
                ? assets.length
                : assets.filter((a) => a.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'text-sky-400 border-sky-400'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="studio-panel rounded-xl p-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">
              No assets match this category or search filter.
            </p>
            <p className="text-xs text-slate-400">
              Import photos, video footage, or music tracks, or render a video to populate Rendered Videos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((asset) => (
              <div
                key={asset.id}
                className="studio-panel rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-video bg-[#07090F] relative flex items-center justify-center overflow-hidden">
                    {asset.url &&
                    (asset.category === 'photo' || asset.category === 'logo') ? (
                      <img
                        src={asset.url}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : asset.url &&
                      (asset.category === 'video' || asset.category === 'rendered') ? (
                      <video
                        src={asset.url}
                        controls={asset.category === 'rendered'}
                        muted={asset.category !== 'rendered'}
                        className="w-full h-full object-cover"
                      />
                    ) : asset.category === 'music' || asset.category === 'sfx' ? (
                      <Music className="w-8 h-8 text-emerald-400/75" aria-hidden="true" />
                    ) : asset.category === 'font' ? (
                      <span
                        style={{ fontFamily: asset.fontFamily || 'Plus Jakarta Sans' }}
                        className="text-2xl font-bold text-slate-200"
                      >
                        Aa Bb
                      </span>
                    ) : asset.category === 'motion_graphic' ||
                      asset.category === 'template' ||
                      asset.category === 'transition' ? (
                      <Sparkles className="w-8 h-8 text-sky-400/75" aria-hidden="true" />
                    ) : (
                      <Film className="w-8 h-8 text-slate-500" aria-hidden="true" />
                    )}
                  </div>

                  <div className="p-3.5 space-y-1.5">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">
                      {asset.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="capitalize">{asset.category.replace('_', ' ')}</span>
                      {asset.duration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{asset.duration}s</span>
                        </>
                      )}
                      {asset.width && asset.height && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {asset.width}x{asset.height}
                          </span>
                        </>
                      )}
                    </div>
                    {asset.description && (
                      <p className="text-xs text-slate-400 line-clamp-2">
                        {asset.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInsertAssetToTimeline(asset)}
                    className="flex-1 py-1.5 rounded-lg bg-sky-400/15 hover:bg-sky-400/25 text-sky-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Use in Project
                  </button>

                  {asset.url && asset.category === 'rendered' && (
                    <a
                      href={asset.url}
                      download={`${asset.name}.webm`}
                      aria-label={`Download ${asset.name}`}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}

                  {!asset.isBuiltin && (
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
