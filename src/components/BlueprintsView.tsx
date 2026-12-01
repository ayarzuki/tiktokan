import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Link2,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Blueprint } from '../types';
import { formatCompactNumber } from '../lib/bannedWords';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  blueprints: Blueprint[];
  niches: string[];
  onRemixBlueprint: (blueprintId: string, mode: 'blueprint' | 'close_copy') => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onImportUrl: (payload: { url: string; niche: string; notes: string; slideTexts: string[] }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const BlueprintsView: React.FC<Props> = ({
  blueprints,
  niches,
  onRemixBlueprint,
  onToggleFavorite,
  onImportUrl,
  onDelete,
}) => {
  const [tab, setTab] = useState<'all' | 'yours'>('all');
  const [niche, setNiche] = useState('');
  const [query, setQuery] = useState('');
  const [previewIdxMap, setPreviewIdxMap] = useState<Record<string, number>>({});
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importNiche, setImportNiche] = useState(niches[0] || 'Other');
  const [importNotes, setImportNotes] = useState('');
  const [importLines, setImportLines] = useState('');
  const [importing, setImporting] = useState(false);

  const filtered = blueprints
    .filter((b) => (tab === 'yours' ? b.isYours || b.isFavorite : true))
    .filter((b) => (!niche ? true : b.niche === niche))
    .filter((b) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      const hay = `${b.title} ${b.hook} ${b.account} ${b.niche} ${b.formatNotes} ${b.slides.map((s) => s.blocks.map((bl) => bl.text).join(' ')).join(' ')}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => Number(b.isFavorite || b.isYours) - Number(a.isFavorite || a.isYours));

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim()) return;
    setImporting(true);
    try {
      const slideTexts = importLines
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      await onImportUrl({
        url: importUrl.trim(),
        niche: importNiche,
        notes: importNotes.trim(),
        slideTexts,
      });
      setImportUrl('');
      setImportNotes('');
      setImportLines('');
      setShowImport(false);
      setTab('yours');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Blueprints</h1>
          <p className="text-[12.5px] text-ink-soft">
            Proven viral TikTok slideshow formats — keep the winning structure and remake for your product.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-subtle p-0.5 text-[12px]">
            <button
              onClick={() => setTab('all')}
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                tab === 'all' ? 'btn-primary' : 'text-ink-soft hover:text-ink'
              }`}
            >
              All ({blueprints.length})
            </button>
            <button
              onClick={() => setTab('yours')}
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                tab === 'yours' ? 'btn-primary' : 'text-ink-soft hover:text-ink'
              }`}
            >
              Yours ({blueprints.filter((b) => b.isYours || b.isFavorite).length})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search hook, account, text…"
              className="w-52 rounded-lg border border-subtle bg-transparent pl-8 pr-3 py-1.5 text-[12.5px] text-ink placeholder:text-ink-faint focus:outline-none"
            />
          </div>

          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="rounded-lg border border-subtle bg-transparent px-2.5 py-1.5 text-[12.5px] text-ink"
          >
            <option value="" className="text-black">All niches</option>
            {niches.map((n) => (
              <option key={n} value={n} className="text-black">{n}</option>
            ))}
          </select>

          <button
            onClick={() => setShowImport(true)}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer"
          >
            <Link2 className="h-3.5 w-3.5" />
            Import TikTok link
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((bp) => {
            const idx = previewIdxMap[bp.id] || 0;
            const currentSlide = bp.slides[idx] || bp.slides[0];

            return (
              <div key={bp.id} className="surface-card rounded-2xl p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="relative">
                    {currentSlide && (
                      <SlidePreviewCard
                        slide={currentSlide}
                        aspectRatio={bp.aspectRatio}
                        className="rounded-xl"
                      />
                    )}

                    {/* Top metrics & heart */}
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
                      <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-xs">
                        {bp.views > 0 ? `${formatCompactNumber(bp.views)} views · ${bp.multiplier}` : bp.multiplier}
                      </span>
                      <button
                        onClick={() => void onToggleFavorite(bp.id)}
                        className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 cursor-pointer"
                      >
                        <Heart className={`h-3.5 w-3.5 ${bp.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                    </div>

                    {/* Slide carousel arrows */}
                    {bp.slides.length > 1 && (
                      <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                        <button
                          onClick={() =>
                            setPreviewIdxMap((m) => ({
                              ...m,
                              [bp.id]: (idx - 1 + bp.slides.length) % bp.slides.length,
                            }))
                          }
                          className="rounded-full bg-black/65 p-1 text-white hover:bg-black/85 cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white">
                          {idx + 1} / {bp.slides.length}
                        </span>
                        <button
                          onClick={() =>
                            setPreviewIdxMap((m) => ({
                              ...m,
                              [bp.id]: (idx + 1) % bp.slides.length,
                            }))
                          }
                          className="rounded-full bg-black/65 p-1 text-white hover:bg-black/85 cursor-pointer"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-ink-faint">
                      <span>{bp.account}</span>
                      <span>{bp.niche}</span>
                    </div>
                    <h3 className="mt-1 text-[14px] font-semibold text-ink line-clamp-1">{bp.title}</h3>
                    <p className="mt-1 text-[11.5px] text-ink-soft line-clamp-2 leading-relaxed">
                      {bp.formatNotes}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    onClick={() => onRemixBlueprint(bp.id, 'blueprint')}
                    className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Remix format
                  </button>
                  <button
                    onClick={() => onRemixBlueprint(bp.id, 'close_copy')}
                    title="Close copy"
                    className="rounded-lg border border-subtle px-2.5 py-1.5 text-[12px] text-ink-soft hover:text-ink cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {bp.isYours && (
                    <button
                      onClick={() => void onDelete(bp.id)}
                      title="Remove blueprint"
                      className="rounded-lg border border-subtle p-1.5 text-ink-faint hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Import Blueprint from TikTok URL Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div>
                <h3 className="font-editorial text-xl font-medium text-ink">Import blueprint from TikTok</h3>
                <p className="text-[12px] text-ink-soft">
                  Paste any TikTok slideshow link to fetch its metadata and save its slide structure locally.
                </p>
              </div>
              <button onClick={() => setShowImport(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">TikTok URL</label>
                <input
                  required
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@creator/photo/..."
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">Niche</label>
                <select
                  value={importNiche}
                  onChange={(e) => setImportNiche(e.target.value)}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                >
                  {niches.map((n) => (
                    <option key={n} value={n} className="text-black">{n}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">
                  Slide lines (optional — one line per slide)
                </label>
                <textarea
                  value={importLines}
                  onChange={(e) => setImportLines(e.target.value)}
                  rows={4}
                  placeholder={'Slide 1 hook line\nSlide 2 first point\nSlide 3 second point'}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">Why this format works</label>
                <input
                  value={importNotes}
                  onChange={(e) => setImportNotes(e.target.value)}
                  placeholder="e.g. Short 6-word hook + bold outline text + real examples"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="rounded-xl border border-subtle px-4 py-2 text-[13px] text-ink-soft cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="btn-primary rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  {importing ? 'Importing…' : 'Save blueprint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
