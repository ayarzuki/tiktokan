import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles, X } from 'lucide-react';
import type { Blueprint, Product, ProviderInfo } from '../types';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  open: boolean;
  onClose: () => void;
  products: Product[];
  blueprints: Blueprint[];
  providers: ProviderInfo[];
  initialBlueprintId?: string;
  initialPrompt?: string;
  initialMode?: 'blueprint' | 'close_copy' | 'scratch';
  onGenerate: (payload: {
    prompt: string;
    productId: string;
    blueprintId: string;
    mode: 'blueprint' | 'close_copy' | 'scratch';
    pictureSource: string;
    batchCount: number;
    provider: string;
  }) => Promise<void>;
}

export const NewSlideshowModal: React.FC<Props> = ({
  open,
  onClose,
  products,
  blueprints,
  providers,
  initialBlueprintId = '',
  initialPrompt = '',
  initialMode = 'blueprint',
  onGenerate,
}) => {
  const [mode, setMode] = useState<'blueprint' | 'close_copy' | 'scratch'>(initialMode);
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [blueprintId, setBlueprintId] = useState(initialBlueprintId || blueprints[0]?.id || '');
  const [prompt, setPrompt] = useState(initialPrompt);
  const [batchCount, setBatchCount] = useState(1);
  const [pictureSource, setPictureSource] = useState('stock');
  const [provider, setProvider] = useState('auto');
  const [showMore, setShowMore] = useState(Boolean(initialPrompt));
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setBlueprintId(initialBlueprintId || blueprints[0]?.id || '');
      setPrompt(initialPrompt);
      setShowMore(Boolean(initialPrompt));
    }
  }, [open, initialBlueprintId, initialPrompt, initialMode, blueprints]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    onClose();
    try {
      await onGenerate({
        prompt,
        productId,
        blueprintId: mode === 'scratch' ? '' : blueprintId,
        mode,
        pictureSource,
        batchCount,
        provider,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="surface-card w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-ink">New slideshow</h2>
            <p className="text-[12.5px] text-ink-soft">
              Pick a format, product, and how many variations to generate in the background.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-faint hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Mode selector — "Just the blueprint" first (matching slideshow.sh v0.1.46) */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'blueprint', title: 'Just the blueprint', desc: 'Keep the viral shape, new subject for your product' },
              { id: 'close_copy', title: 'Close copy', desc: 'Stay tight to the original layout & beat' },
              { id: 'scratch', title: 'From scratch', desc: 'Original hooks, labels, lists & headings' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id as any)}
                className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                  mode === m.id
                    ? 'border-ink bg-black/5 dark:bg-white/10'
                    : 'border-subtle hover:border-strong'
                }`}
              >
                <div className="text-[13px] font-semibold text-ink">{m.title}</div>
                <div className="mt-0.5 text-[11px] text-ink-soft leading-snug">{m.desc}</div>
              </button>
            ))}
          </div>

          {/* Product & Batch Count */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-[12px] font-medium text-ink-soft mb-1">Product / App</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
              >
                <option value="" className="text-black">No product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id} className="text-black">
                    {p.name} ({p.niche})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-soft mb-1">Make at once</label>
              <select
                value={batchCount}
                onChange={(e) => setBatchCount(Number(e.target.value))}
                className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n} className="text-black">
                    {n} slideshow{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Blueprint picker */}
          {mode !== 'scratch' && (
            <div>
              <label className="block text-[12px] font-medium text-ink-soft mb-1.5">Blueprint format</label>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {blueprints.map((bp) => {
                  const selected = blueprintId === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => setBlueprintId(bp.id)}
                      className={`w-[116px] shrink-0 rounded-xl border p-1.5 text-left transition cursor-pointer ${
                        selected ? 'border-ink ring-1 ring-ink' : 'border-subtle hover:border-strong'
                      }`}
                    >
                      {bp.slides[0] && (
                        <SlidePreviewCard slide={bp.slides[0]} aspectRatio={bp.aspectRatio} compact className="rounded-lg" />
                      )}
                      <div className="mt-1.5 text-[11px] font-medium text-ink line-clamp-2 leading-tight">
                        {bp.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Folded away Describe More & Picture Sources */}
          <div className="border-t border-subtle pt-3">
            <button
              type="button"
              onClick={() => setShowMore(!showMore)}
              className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft hover:text-ink cursor-pointer"
            >
              {showMore ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              Describe more & picture / AI engine options
            </button>

            {showMore && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">
                    Topic / angle (optional)
                  </label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={2}
                    placeholder="e.g. 3-ingredient late night snacks for luteal cravings"
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-ink-soft mb-1">Picture source</label>
                    <select
                      value={pictureSource}
                      onChange={(e) => setPictureSource(e.target.value)}
                      className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink focus:outline-none"
                    >
                      <option value="stock" className="text-black">Unsplash & Curated Stock</option>
                      <option value="pinterest" className="text-black">Pinterest keywords</option>
                      <option value="library" className="text-black">Your local library</option>
                      <option value="auto" className="text-black">Auto mix</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-ink-soft mb-1">AI Engine</label>
                    <select
                      value={provider}
                      onChange={(e) => setProvider(e.target.value)}
                      className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink focus:outline-none"
                    >
                      <option value="auto" className="text-black">Auto</option>
                      {providers.map((p) => (
                        <option key={p.id} value={p.id} className="text-black">
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-subtle px-4 py-2 text-[13px] font-medium text-ink-soft hover:text-ink cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Generate {batchCount > 1 ? `${batchCount} slideshows` : 'slideshow'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
