import React, { useState } from 'react';
import { Globe, Loader2, Package, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import type { BrandMentionMode, Product } from '../types';
import { api, resolveImageSrc } from '../lib/api';

interface Props {
  products: Product[];
  niches: string[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const ProductsView: React.FC<Props> = ({ products, niches, onRefresh, onNotify }) => {
  const [selectedId, setSelectedId] = useState<string>(products[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNiche, setNewNiche] = useState(niches[0] || 'Other');
  const [newBrief, setNewBrief] = useState('');
  const [newIconUrl, setNewIconUrl] = useState('');

  const selected = products.find((p) => p.id === selectedId) || products[0] || null;
  const [editDraft, setEditDraft] = useState<Product | null>(selected);
  const [keywordsInput, setKeywordsInput] = useState(selected?.pinterestKeywords?.join(', ') || '');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    const found = products.find((p) => p.id === selectedId) || products[0] || null;
    setEditDraft(found);
    setKeywordsInput(found?.pinterestKeywords?.join(', ') || '');
  }, [selectedId, products]);

  const handleAutoFetch = async () => {
    if (!urlInput.trim()) return;
    setFetchingUrl(true);
    try {
      const meta = await api.fetchProductFromUrl(urlInput.trim());
      setNewName(meta.name);
      setNewBrief(meta.brief);
      setNewIconUrl(meta.iconUrl);
      onNotify(`Fetched product info from ${meta.url}`);
    } catch (err: any) {
      onNotify(`Couldn't fetch URL: ${err.message}`);
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await api.createProduct({
      name: newName.trim(),
      url: urlInput.trim(),
      niche: newNiche,
      brief: newBrief.trim(),
      iconUrl: newIconUrl,
      mentionMode: newIconUrl ? 'both' : 'name',
    });
    await onRefresh();
    setSelectedId(created.id);
    setShowAdd(false);
    setUrlInput('');
    setNewName('');
    setNewBrief('');
    setNewIconUrl('');
    onNotify(`Added product "${created.name}".`);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    setSaving(true);
    try {
      const keywords = keywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      await api.updateProduct(editDraft.id, {
        name: editDraft.name,
        url: editDraft.url,
        niche: editDraft.niche,
        brief: editDraft.brief,
        iconUrl: editDraft.iconUrl,
        mentionMode: editDraft.mentionMode,
        pinterestKeywords: keywords,
        screenshots: editDraft.screenshots,
      });
      await onRefresh();
      onNotify('Saved product brief & settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (files: FileList | null, target: 'icon' | 'screenshot') => {
    if (!files?.length || !editDraft) return;
    const res = await api.uploadLibraryFiles(Array.from(files), `product-${target}`);
    const url = res.items[0]?.url;
    if (!url) return;
    if (target === 'icon') {
      setEditDraft({ ...editDraft, iconUrl: url });
    } else {
      setEditDraft({ ...editDraft, screenshots: [url, ...(editDraft.screenshots || [])] });
    }
    onNotify(`Uploaded ${target} to local library (click Save to apply).`);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Products & Apps</h1>
          <p className="text-[12.5px] text-ink-soft">
            Add your app with an App Store link or website URL — slideshows are written from your product brief.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-medium cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add product
        </button>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Product List */}
        <div className="w-[280px] shrink-0 border-r border-subtle overflow-y-auto p-3.5 space-y-2">
          {products.map((p) => {
            const active = selected?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`surface-card rounded-xl p-3 flex items-center gap-3 cursor-pointer transition ${
                  active ? 'ring-2 ring-ink' : 'hover:border-strong'
                }`}
              >
                {p.iconUrl ? (
                  <img
                    src={resolveImageSrc(p.iconUrl)}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-xl object-cover border border-subtle"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/8 dark:bg-white/10 text-ink font-semibold">
                    {p.name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-ink truncate">{p.name}</div>
                  <div className="text-[11.5px] text-ink-faint truncate">{p.niche}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Product Detail Editor */}
        <div className="flex-1 overflow-y-auto p-6">
          {editDraft ? (
            <form onSubmit={handleSaveEdit} className="mx-auto max-w-2xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  {editDraft.iconUrl ? (
                    <img
                      src={resolveImageSrc(editDraft.iconUrl)}
                      alt=""
                      className="h-14 w-14 rounded-2xl object-cover border border-subtle shadow-xs"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-subtle surface-card text-xl font-semibold text-ink">
                      {editDraft.name.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h2 className="font-editorial text-2xl font-medium text-ink">{editDraft.name}</h2>
                    <label className="inline-flex items-center gap-1 text-[12px] text-sky-600 dark:text-sky-400 hover:underline cursor-pointer">
                      <Upload className="h-3 w-3" />
                      Upload app icon
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUploadAsset(e.target.files, 'icon')}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteProduct(editDraft.id);
                      await onRefresh();
                      onNotify(`Deleted "${editDraft.name}".`);
                    }}
                    className="rounded-lg border border-subtle p-2 text-ink-faint hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">App / Product name</label>
                  <input
                    value={editDraft.name}
                    onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">Niche</label>
                  <select
                    value={editDraft.niche}
                    onChange={(e) => setEditDraft({ ...editDraft, niche: e.target.value })}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                  >
                    {niches.map((n) => (
                      <option key={n} value={n} className="text-black">{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">Website or App Store URL</label>
                <input
                  value={editDraft.url}
                  onChange={(e) => setEditDraft({ ...editDraft, url: e.target.value })}
                  placeholder="https://apps.apple.com/..."
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">
                  Product brief (plain & concise — used when generating slideshows)
                </label>
                <textarea
                  value={editDraft.brief}
                  onChange={(e) => setEditDraft({ ...editDraft, brief: e.target.value })}
                  rows={4}
                  className="w-full rounded-xl border border-subtle bg-transparent p-3 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1.5">
                  How your product appears on slides
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'both', label: 'Both (Icon + Name)' },
                    { id: 'name', label: 'Name only' },
                    { id: 'logo', label: 'Only use logo' },
                    { id: 'none', label: "Don't mention" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditDraft({ ...editDraft, mentionMode: opt.id as BrandMentionMode })}
                      className={`rounded-xl border px-3 py-2 text-[12px] font-medium transition cursor-pointer ${
                        editDraft.mentionMode === opt.id
                          ? 'border-ink bg-black/8 dark:bg-white/12 text-ink'
                          : 'border-subtle text-ink-soft hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">
                  Pinterest aesthetic keywords (comma separated)
                </label>
                <input
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  placeholder="warm morning tea, minimalist desk, golden hour walk"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[12px] font-medium text-ink-soft">
                    Plug slide photos / App screenshots
                  </label>
                  <label className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Add screenshot
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUploadAsset(e.target.files, 'screenshot')}
                    />
                  </label>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {(editDraft.screenshots || []).map((src, idx) => (
                    <div key={idx} className="relative h-28 w-20 shrink-0 rounded-lg overflow-hidden border border-subtle">
                      <img src={resolveImageSrc(src)} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditDraft({
                            ...editDraft,
                            screenshots: editDraft.screenshots.filter((_, i) => i !== idx),
                          })
                        }
                        className="absolute top-1 right-1 rounded-full bg-black/70 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-ink-soft space-y-2">
              <Package className="h-9 w-9 opacity-50" />
              <p>Add your first app or product to tailor hooks and plug slides.</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Product Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <h3 className="font-editorial text-xl font-medium text-ink">Add product or app</h3>
              <button onClick={() => setShowAdd(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">
                  Website or App Store URL
                </label>
                <div className="flex gap-2">
                  <input
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://yourapp.com or App Store link"
                    className="flex-1 rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAutoFetch}
                    disabled={fetchingUrl}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-3 py-2 text-[12.5px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    {fetchingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
                    Fetch
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">Name</label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Lull Journal"
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">Niche</label>
                  <select
                    value={newNiche}
                    onChange={(e) => setNewNiche(e.target.value)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                  >
                    {niches.map((n) => (
                      <option key={n} value={n} className="text-black">{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">Short plain brief</label>
                <textarea
                  value={newBrief}
                  onChange={(e) => setNewBrief(e.target.value)}
                  rows={3}
                  placeholder="One or two plain sentences explaining what your app does and who it helps."
                  className="w-full rounded-xl border border-subtle bg-transparent p-3 text-[13px] text-ink focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-xl border border-subtle px-4 py-2 text-[13px] text-ink-soft cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  Add product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
