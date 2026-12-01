import React, { useState } from 'react';
import {
  CheckSquare,
  Download,
  Heart,
  Layers,
  Loader2,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import type { Product, Slideshow } from '../types';
import { downloadSlideshowZip } from '../lib/slideRenderer';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  slideshows: Slideshow[];
  products: Product[];
  isGeneratingCount: number;
  onOpenEditor: (id: string) => void;
  onOpenNewSlideshow: () => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const STATUS_BADGE: Record<Slideshow['status'], { label: string; cls: string }> = {
  draft: { label: 'Draft', cls: 'bg-zinc-500/15 text-ink-soft' },
  scheduled: { label: 'Scheduled', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  sent_to_drafts: { label: 'TikTok Inbox', cls: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  posted: { label: 'Live', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

export const SlideshowsView: React.FC<Props> = ({
  slideshows,
  products,
  isGeneratingCount,
  onOpenEditor,
  onOpenNewSlideshow,
  onToggleFavorite,
  onDelete,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [filterProduct, setFilterProduct] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filtered = slideshows.filter((s) => {
    if (filterProduct && s.productId !== filterProduct) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      const hay = `${s.title} ${s.caption} ${s.niche} ${s.slides.map((sl) => sl.blocks.map((b) => b.text).join(' ')).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchDownload = async () => {
    if (!selectedIds.length) return;
    onNotify(`Rendering & downloading ${selectedIds.length} slideshow(s)…`);
    for (const id of selectedIds) {
      const ss = slideshows.find((s) => s.id === id);
      if (!ss) continue;
      const prod = products.find((p) => p.id === ss.productId);
      await downloadSlideshowZip(ss, prod);
    }
    onNotify('Finished exporting selected slideshows as JPEGs.');
    setSelectMode(false);
    setSelectedIds([]);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Slideshows</h1>
          <p className="text-[12.5px] text-ink-soft">
            Click any deck to edit text like TikTok, compare with the original, export sharp JPEGs, or schedule.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search slideshows…"
              className="w-48 rounded-lg border border-subtle bg-transparent pl-8 pr-3 py-1.5 text-[12.5px] text-ink placeholder:text-ink-faint focus:outline-none"
            />
          </div>
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="rounded-lg border border-subtle bg-transparent px-2.5 py-1.5 text-[12.5px] text-ink focus:outline-none"
          >
            <option value="" className="text-black">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id} className="text-black">{p.name}</option>
            ))}
          </select>
          <button
            onClick={() => {
              setSelectMode(!selectMode);
              setSelectedIds([]);
            }}
            className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition cursor-pointer ${
              selectMode ? 'border-ink bg-black/8 dark:bg-white/12 text-ink' : 'border-subtle text-ink-soft hover:text-ink'
            }`}
          >
            {selectMode ? 'Done selecting' : 'Select'}
          </button>
          {selectMode && selectedIds.length > 0 && (
            <button
              onClick={handleBatchDownload}
              className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download ({selectedIds.length})
            </button>
          )}
          <button
            onClick={onOpenNewSlideshow}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New slideshow
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {/* Live background loading tiles */}
          {Array.from({ length: isGeneratingCount }).map((_, idx) => (
            <div
              key={`loading-${idx}`}
              className="surface-card rounded-2xl p-3 flex flex-col justify-between animate-pulse"
            >
              <div className="aspect-[3/4] rounded-xl bg-black/6 dark:bg-white/6 flex flex-col items-center justify-center gap-2 text-ink-soft">
                <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                <span className="text-[12px] font-medium">Generating slides…</span>
              </div>
              <div className="mt-3 h-4 w-3/4 rounded bg-black/8 dark:bg-white/10" />
            </div>
          ))}

          {filtered.map((ss) => {
            const product = products.find((p) => p.id === ss.productId);
            const badge = STATUS_BADGE[ss.status] || STATUS_BADGE.draft;
            const checked = selectedIds.includes(ss.id);

            return (
              <div
                key={ss.id}
                onClick={() => (selectMode ? toggleSelect(ss.id) : onOpenEditor(ss.id))}
                className={`group surface-card rounded-2xl p-3 transition cursor-pointer hover:border-strong ${
                  checked ? 'ring-2 ring-sky-500' : ''
                }`}
              >
                <div className="relative">
                  {ss.slides[0] && (
                    <SlidePreviewCard
                      slide={ss.slides[0]}
                      aspectRatio={ss.aspectRatio}
                      product={product}
                      mentionMode={ss.mentionMode}
                      className="rounded-xl"
                    />
                  )}

                  {/* Top overlay controls */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold backdrop-blur-md bg-black/65 text-white`}>
                      {ss.slides.length} slides
                    </span>
                    <div className="flex items-center gap-1">
                      {selectMode ? (
                        <span className="rounded-md bg-black/70 p-1 text-white">
                          {checked ? <CheckSquare className="h-4 w-4 text-sky-400" /> : <Square className="h-4 w-4" />}
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              void onToggleFavorite(ss.id);
                            }}
                            title="Heart to save format as Blueprint"
                            className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition cursor-pointer"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${ss.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
                            />
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              onNotify('Downloading slides ZIP…');
                              await downloadSlideshowZip(ss, product);
                              onNotify('Downloaded ZIP & saved renders locally.');
                            }}
                            title="Download slides as JPEGs"
                            className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[13.5px] font-semibold text-ink line-clamp-1">{ss.title}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-ink-faint">
                    <span className="truncate">{product?.name || ss.niche}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDelete(ss.id);
                      }}
                      title="Delete slideshow"
                      className="opacity-0 group-hover:opacity-100 rounded p-1 hover:text-red-500 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && isGeneratingCount === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <Layers className="h-10 w-10 text-ink-faint opacity-50" />
            <p className="text-[14px] font-medium text-ink">No slideshows yet</p>
            <p className="text-[12.5px] text-ink-soft max-w-sm">
              Generate your first carousel from a viral blueprint or ask your AI agent in Chat.
            </p>
            <button
              onClick={onOpenNewSlideshow}
              className="btn-primary rounded-lg px-4 py-2 text-[13px] font-medium cursor-pointer"
            >
              Create slideshow
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
