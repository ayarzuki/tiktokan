import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LibraryItem, Product } from '../types';
import { api, resolveImageSrc } from '../lib/api';

interface Props {
  library: LibraryItem[];
  products: Product[];
  onRefresh: () => Promise<void>;
  onOpenFolder: () => void;
  onNotify: (msg: string) => void;
}

export const LibraryView: React.FC<Props> = ({
  library,
  products,
  onRefresh,
  onOpenFolder,
  onNotify,
}) => {
  const [tab, setTab] = useState<'yours' | 'search'>('yours');
  const [searchQuery, setSearchQuery] = useState('couple aesthetic');
  const [stockItems, setStockItems] = useState<
    { id: string; title: string; url: string; author: string; source: string; tags: string[] }[]
  >([]);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);

  const runSearch = async (q = searchQuery) => {
    setSearching(true);
    try {
      const res = await api.searchMedia(q);
      setStockItems(res.items);
      setSelectedUrls([]);
    } finally {
      setSearching(false);
    }
  };

  React.useEffect(() => {
    if (tab === 'search' && stockItems.length === 0) {
      void runSearch();
    }
  }, [tab]);

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const res = await api.uploadLibraryFiles(Array.from(files));
      await onRefresh();
      onNotify(`Saved ${res.items.length} photo(s) into workspace-data/library.`);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSelected = async () => {
    const picked = stockItems.filter((it) => selectedUrls.includes(it.url));
    if (!picked.length) return;
    await api.saveStockToLibrary(picked);
    await onRefresh();
    setSelectedUrls([]);
    onNotify(`Saved ${picked.length} photo(s) to your local library.`);
  };

  const handleDelete = async (id: string) => {
    await api.deleteLibraryItem(id);
    await onRefresh();
    onNotify('Removed photo from library.');
  };

  const allKeywords = Array.from(
    new Set(products.flatMap((p) => p.pinterestKeywords || []))
  ).slice(0, 10);

  return (
    <div
      className="flex h-full flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files?.length) void handleUpload(e.dataTransfer.files);
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Library</h1>
          <p className="text-[12.5px] text-ink-soft">
            Images from Unsplash, Openverse, Pinterest keywords, or your own photos — stored locally on disk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-subtle p-0.5 text-[12px]">
            <button
              onClick={() => setTab('yours')}
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                tab === 'yours' ? 'btn-primary' : 'text-ink-soft hover:text-ink'
              }`}
            >
              Your photos ({library.length})
            </button>
            <button
              onClick={() => setTab('search')}
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                tab === 'search' ? 'btn-primary' : 'text-ink-soft hover:text-ink'
              }`}
            >
              Find photos
            </button>
          </div>

          <button
            onClick={onOpenFolder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-3 py-1.5 text-[12.5px] font-medium text-ink-soft hover:text-ink cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Open folder
          </button>

          <label className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading…' : 'Upload photos'}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleUpload(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'yours' ? (
          library.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {library.map((item) => (
                <div
                  key={item.id}
                  className="group surface-card rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[3/4] bg-zinc-900">
                    <img
                      src={resolveImageSrc(item.url)}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <button
                      onClick={() => void handleDelete(item.id)}
                      className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white hover:bg-red-600 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">
                      {item.source}
                    </span>
                  </div>
                  <div className="p-2 text-[11.5px] font-medium text-ink truncate">{item.name}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center space-y-2">
              <ImageIcon className="h-10 w-10 text-ink-faint opacity-50" />
              <p className="text-[14px] font-medium text-ink">Drop photos anywhere to add to your local folder</p>
              <p className="text-[12.5px] text-ink-soft">Or switch to Find photos to search Unsplash & curated sets.</p>
            </div>
          )
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch();
                }}
                className="flex flex-1 min-w-[260px] gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search aesthetics (e.g. couple sunset, warm matcha, study desk)…"
                    className="w-full rounded-xl border border-subtle bg-transparent pl-9 pr-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  {searching ? 'Searching…' : 'Search'}
                </button>
              </form>

              <a
                href={`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(searchQuery || 'aesthetic')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-3.5 py-2 text-[12.5px] font-medium text-ink-soft hover:text-ink"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open on Pinterest
              </a>

              {selectedUrls.length > 0 && (
                <button
                  onClick={handleSaveSelected}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Save {selectedUrls.length} selected
                </button>
              )}
            </div>

            {/* Product Pinterest keyword chips */}
            {allKeywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-ink-faint mr-1">Your product keywords:</span>
                {allKeywords.map((kw) => (
                  <button
                    key={kw}
                    onClick={() => {
                      setSearchQuery(kw);
                      void runSearch(kw);
                    }}
                    className="rounded-full border border-subtle px-2.5 py-0.5 text-[11.5px] text-ink-soft hover:border-strong hover:text-ink cursor-pointer"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {stockItems.map((item) => {
                const selected = selectedUrls.includes(item.url);
                return (
                  <div
                    key={item.id}
                    onClick={() =>
                      setSelectedUrls((prev) =>
                        prev.includes(item.url) ? prev.filter((u) => u !== item.url) : [...prev, item.url]
                      )
                    }
                    className={`relative aspect-[3/4] overflow-hidden rounded-xl border transition cursor-pointer ${
                      selected ? 'border-sky-500 ring-2 ring-sky-500' : 'border-subtle hover:border-strong'
                    }`}
                  >
                    <img
                      src={resolveImageSrc(item.url)}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div
                      className={`absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-sky-500 bg-sky-500 text-white'
                          : 'border-white/70 bg-black/45 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2.5">
                      <div className="text-[11.5px] font-medium text-white line-clamp-1">{item.title}</div>
                      <div className="text-[10px] text-white/75">{item.author}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
