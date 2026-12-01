import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Calendar,
  Check,
  Columns2,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Redo2,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AspectRatioType,
  BrandMentionMode,
  LibraryItem,
  Product,
  ScheduledPost,
  Slide,
  Slideshow,
  TextBlock,
  TextStyleType,
  TikTokAccount,
} from '../types';
import { api, resolveImageSrc } from '../lib/api';
import { findBannedWords } from '../lib/bannedWords';
import {
  downloadSingleSlideJpeg,
  downloadSlideshowZip,
  syncSlideshowRendersToDisk,
} from '../lib/slideRenderer';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  slideshow: Slideshow;
  products: Product[];
  library: LibraryItem[];
  accounts: TikTokAccount[];
  bannedWords: string[];
  onBack: () => void;
  onSaveSlideshow: (updated: Slideshow) => Promise<void>;
  onPostCreated: (post: ScheduledPost) => void;
  onNotify: (msg: string) => void;
}

const COLOR_SWATCHES = ['#ffffff', '#141416', '#fde047', '#fda4af', '#93c5fd', '#86efac', '#fed7aa'];
const FONTS = [
  { id: 'Inter', label: 'TikTok Sans' },
  { id: 'Newsreader', label: 'Editorial Serif' },
  { id: 'Oswald', label: 'Condensed Bold' },
  { id: 'Caveat', label: 'Handwriting' },
];
const DARKEN_STEPS = [
  { label: 'None', value: 0 },
  { label: 'Light', value: 0.2 },
  { label: 'Medium', value: 0.36 },
  { label: 'Dark', value: 0.52 },
  { label: 'Darkest', value: 0.68 },
];

function isDarkHex(hex: string): boolean {
  const c = (hex || '#ffffff').replace('#', '');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

export const SlideEditor: React.FC<Props> = ({
  slideshow,
  products,
  library,
  accounts,
  bannedWords,
  onBack,
  onSaveSlideshow,
  onPostCreated,
  onNotify,
}) => {
  const [draft, setDraft] = useState<Slideshow>(() => JSON.parse(JSON.stringify(slideshow)));
  const [history, setHistory] = useState<Slideshow[]>([]);
  const [future, setFuture] = useState<Slideshow[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    slideshow.slides[0]?.blocks[0]?.id || null
  );
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [viewStrip, setViewStrip] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);
  const [saving, setSaving] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoQuery, setPhotoQuery] = useState('');
  const [stockResults, setStockResults] = useState<{ id: string; title: string; url: string }[]>([]);
  const [searchingStock, setSearchingStock] = useState(false);

  // Publish / Schedule modal state
  const [showPostModal, setShowPostModal] = useState(false);
  const [postAccountId, setPostAccountId] = useState(accounts[0]?.id || '');
  const [postDestination, setPostDestination] = useState<'inbox' | 'direct'>('inbox');
  const [postPrivacy, setPostPrivacy] = useState<'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY'>('PUBLIC_TO_EVERYONE');
  const [postTiming, setPostTiming] = useState<'now' | 'schedule'>('now');
  const [scheduleDatetime, setScheduleDatetime] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [publishing, setPublishing] = useState(false);
  const [publishedResult, setPublishedResult] = useState<ScheduledPost | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const activeSlide = draft.slides[activeSlideIdx] || draft.slides[0];
  const selectedBlock = activeSlide?.blocks.find((b) => b.id === selectedBlockId) || null;
  const linkedProduct = products.find((p) => p.id === draft.productId) || null;

  const commitDraft = useCallback((updater: (prev: Slideshow) => Slideshow, recordHistory = true) => {
    setDraft((prev) => {
      const next = updater(JSON.parse(JSON.stringify(prev)));
      if (recordHistory) {
        setHistory((h) => [...h.slice(-24), prev]);
        setFuture([]);
      }
      dirtyRef.current = true;
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [draftRef.current, ...f]);
      setDraft(previous);
      dirtyRef.current = true;
      return h.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const [next, ...rest] = f;
      setHistory((h) => [...h, draftRef.current]);
      setDraft(next);
      dirtyRef.current = true;
      return rest;
    });
  }, []);

  const persistNow = useCallback(async (showToast = false) => {
    setSaving(true);
    try {
      await onSaveSlideshow(draftRef.current);
      dirtyRef.current = false;
      if (showToast) onNotify('Saved slideshow changes.');
    } finally {
      setSaving(false);
    }
  }, [onSaveSlideshow, onNotify]);

  // Save changes automatically when leaving editor (slideshow.sh v0.1.25)
  useEffect(() => {
    return () => {
      if (dirtyRef.current) {
        void onSaveSlideshow(draftRef.current);
      }
    };
  }, [onSaveSlideshow]);

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Shift+Z, Backspace to remove picked text block
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isInput) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if ((e.key === 'Backspace' || e.key === 'Delete') && !isInput && selectedBlockId && !inlineEditingId) {
        e.preventDefault();
        commitDraft((prev) => {
          const sl = prev.slides[activeSlideIdx];
          if (sl) sl.blocks = sl.blocks.filter((b) => b.id !== selectedBlockId);
          return prev;
        });
        setSelectedBlockId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, selectedBlockId, inlineEditingId, activeSlideIdx, commitDraft]);

  // Anti-AI-slop live scan across entire slideshow
  const bannedHits = useMemo(() => {
    const allText = [
      draft.title,
      draft.caption,
      ...draft.slides.flatMap((s) => s.blocks.map((b) => b.text)),
    ].join('\n');
    return findBannedWords(allText, bannedWords);
  }, [draft, bannedWords]);

  const handleStripBannedWords = async () => {
    await persistNow(false);
    const cleaned = await api.cleanSlideshowCopy(draft.id);
    setDraft(cleaned);
    await onSaveSlideshow(cleaned);
    onNotify('Stripped AI filler words — copy now sounds natural.');
  };

  // Dragging & Resizing a text block directly on the vertical TikTok canvas
  const startBlockInteraction = (
    e: React.PointerEvent,
    block: TextBlock,
    mode: 'move' | 'width-right' | 'width-left' | 'scale'
  ) => {
    e.stopPropagation();
    if (inlineEditingId === block.id) return;
    setSelectedBlockId(block.id);

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = block.x;
    const origY = block.y;
    const origW = block.width;
    const origSize = block.fontSize;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      if (Math.abs(ev.clientX - startX) > 2 || Math.abs(ev.clientY - startY) > 2) moved = true;

      setDraft((prev) => {
        const next: Slideshow = JSON.parse(JSON.stringify(prev));
        const target = next.slides[activeSlideIdx]?.blocks.find((b) => b.id === block.id);
        if (!target) return prev;
        if (mode === 'move') {
          target.x = Math.round(Math.max(8, Math.min(92, origX + dxPct)));
          target.y = Math.round(Math.max(6, Math.min(92, origY + dyPct)));
        } else if (mode === 'width-right') {
          target.width = Math.round(Math.max(24, Math.min(95, origW + dxPct * 2)));
        } else if (mode === 'width-left') {
          target.width = Math.round(Math.max(24, Math.min(95, origW - dxPct * 2)));
        } else if (mode === 'scale') {
          target.fontSize = Math.round(Math.max(20, Math.min(96, origSize + (ev.clientX - startX) * 0.28)));
        }
        dirtyRef.current = true;
        return next;
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        setHistory((h) => [...h.slice(-24), draft]);
        setFuture([]);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const updateSelectedBlock = (patch: Partial<TextBlock>, record = true) => {
    if (!selectedBlockId) return;
    commitDraft((prev) => {
      const target = prev.slides[activeSlideIdx]?.blocks.find((b) => b.id === selectedBlockId);
      if (target) Object.assign(target, patch);
      return prev;
    }, record);
  };

  const updateActiveSlide = (patch: Partial<Slide>) => {
    commitDraft((prev) => {
      const sl = prev.slides[activeSlideIdx];
      if (sl) Object.assign(sl, patch);
      return prev;
    });
  };

  const addTextBlock = () => {
    const newId = `blk_${Date.now()}`;
    commitDraft((prev) => {
      prev.slides[activeSlideIdx]?.blocks.push({
        id: newId,
        text: 'Double-click to type',
        x: 50,
        y: 50,
        width: 80,
        fontSize: 42,
        fontFamily: 'Inter',
        style: 'outline',
        color: '#ffffff',
        bgColor: '#161618',
        align: 'center',
        fontWeight: 700,
      });
      return prev;
    });
    setSelectedBlockId(newId);
  };

  const addSlide = (asPlug = false) => {
    const newSlide: Slide = {
      id: `sl_${Date.now()}`,
      imageUrl: asPlug && linkedProduct?.screenshots?.[0]
        ? linkedProduct.screenshots[0]
        : activeSlide?.imageUrl || '',
      originalImageUrl: activeSlide?.imageUrl || '',
      fallbackGradient: ['#1f242c', '#454f63'],
      darken: asPlug ? 0.46 : 0.36,
      isPlugSlide: asPlug,
      plainPaper: false,
      paperBg: '#f6f3ec',
      blocks: asPlug && linkedProduct
        ? [
            {
              id: `blk_${Date.now()}_a`,
              text: 'Want this built into your daily routine?',
              x: 50,
              y: 34,
              width: 82,
              fontSize: 44,
              fontFamily: 'Inter',
              style: 'outline',
              color: '#ffffff',
              bgColor: '#151517',
              align: 'center',
              fontWeight: 700,
            },
            {
              id: `blk_${Date.now()}_b`,
              text: `${linkedProduct.name} — ${linkedProduct.brief.split('.')[0]}.`,
              x: 50,
              y: 62,
              width: 82,
              fontSize: 33,
              fontFamily: 'Inter',
              style: 'pill',
              color: '#ffffff',
              bgColor: '#151517',
              align: 'center',
              fontWeight: 600,
            },
          ]
        : [
            {
              id: `blk_${Date.now()}`,
              text: `Slide ${draft.slides.length + 1}`,
              x: 50,
              y: 44,
              width: 80,
              fontSize: 46,
              fontFamily: 'Inter',
              style: 'outline',
              color: '#ffffff',
              bgColor: '#151517',
              align: 'center',
              fontWeight: 700,
            },
          ],
    };

    commitDraft((prev) => {
      prev.slides.push(newSlide);
      return prev;
    });
    setActiveSlideIdx(draft.slides.length);
    setSelectedBlockId(newSlide.blocks[0]?.id || null);
  };

  const duplicateCurrentSlide = () => {
    if (!activeSlide) return;
    const copy: Slide = JSON.parse(JSON.stringify(activeSlide));
    copy.id = `sl_${Date.now()}`;
    copy.blocks = copy.blocks.map((b, i) => ({ ...b, id: `blk_${Date.now()}_${i}` }));
    commitDraft((prev) => {
      prev.slides.splice(activeSlideIdx + 1, 0, copy);
      return prev;
    });
    setActiveSlideIdx(activeSlideIdx + 1);
    setSelectedBlockId(copy.blocks[0]?.id || null);
  };

  const deleteCurrentSlide = () => {
    if (draft.slides.length <= 1) return;
    commitDraft((prev) => {
      prev.slides.splice(activeSlideIdx, 1);
      return prev;
    });
    const nextIdx = Math.max(0, activeSlideIdx - 1);
    setActiveSlideIdx(nextIdx);
    setSelectedBlockId(null);
  };

  const handleAutoContrast = () => {
    commitDraft((prev) => {
      for (const sl of prev.slides) {
        if (sl.plainPaper) continue;
        sl.darken = Math.max(sl.darken || 0, 0.48);
        for (const b of sl.blocks) {
          b.color = '#ffffff';
        }
      }
      return prev;
    });
    onNotify('Darkened photos together & switched slide text to crisp white for readability.');
  };

  const handleSearchStock = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSearchingStock(true);
    try {
      const res = await api.searchMedia(photoQuery || draft.niche || 'aesthetic');
      setStockResults(res.items);
    } finally {
      setSearchingStock(false);
    }
  };

  const handleUploadSlidePhoto = async (files: FileList | null) => {
    if (!files?.length) return;
    const res = await api.uploadLibraryFiles(Array.from(files), 'slide-photo');
    const url = res.items[0]?.url;
    if (url) {
      updateActiveSlide({ imageUrl: url, plainPaper: false });
      setShowPhotoModal(false);
      onNotify('Uploaded photo to local library & applied to slide.');
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postAccountId) {
      onNotify('Add or connect a TikTok account first in Calendar or Settings.');
      return;
    }
    setPublishing(true);
    setPublishedResult(null);
    try {
      await persistNow(false);
      // Sync crisp 1080px rendered slide JPEGs to workspace-data/renders/<id>/ before posting/scheduling!
      await syncSlideshowRendersToDisk(draftRef.current, linkedProduct);
      const res = await api.createScheduledPost({
        slideshowId: draft.id,
        accountId: postAccountId,
        destination: postDestination,
        privacy: postPrivacy,
        title: draft.title,
        caption: draft.caption,
        postNow: postTiming === 'now',
        scheduledFor: postTiming === 'schedule' ? new Date(scheduleDatetime).toISOString() : undefined,
      });
      setPublishedResult(res);
      onPostCreated(res);
      onNotify(
        postTiming === 'now'
          ? res.status === 'posted'
            ? 'Posted live to TikTok!'
            : 'Delivered to TikTok Inbox Drafts!'
          : 'Scheduled on your calendar!'
      );
    } catch (err: any) {
      onNotify(`Publish error: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const resolvedImg = resolveImageSrc(activeSlide?.imageUrl);
  const resolvedOrigImg = resolveImageSrc(activeSlide?.originalImageUrl || activeSlide?.imageUrl);
  const [g1, g2] = activeSlide?.fallbackGradient || ['#22252c', '#4a5263'];
  const effectiveMention = draft.mentionMode || linkedProduct?.mentionMode || 'both';

  // Canvas preview width is ~360px, while final JPEG is 1080px => 1/3 scale factor for WYSIWYG font size!
  const previewScale = 0.34;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Editor Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={async () => {
              if (dirtyRef.current) await persistNow(false);
              onBack();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-[12.5px] font-medium text-ink-soft hover:text-ink transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <input
            value={draft.title}
            onChange={(e) => {
              dirtyRef.current = true;
              setDraft({ ...draft, title: e.target.value });
            }}
            className="min-w-[180px] max-w-[300px] truncate rounded-lg bg-transparent px-2 py-1 font-editorial text-[19px] font-medium text-ink focus:bg-black/5 dark:focus:bg-white/8 focus:outline-none"
          />

          {/* Banned word status pill */}
          {bannedHits.length === 0 ? (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              0 banned words
            </span>
          ) : (
            <button
              onClick={handleStripBannedWords}
              title={`Found AI filler: ${bannedHits.join(', ')}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11.5px] font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {bannedHits.length} banned phrase{bannedHits.length > 1 ? 's' : ''} · Strip
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={undo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-subtle p-1.5 text-ink-soft hover:text-ink disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="rounded-lg border border-subtle p-1.5 text-ink-soft hover:text-ink disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setViewStrip(!viewStrip)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition cursor-pointer ${
              viewStrip ? 'border-ink bg-black/8 dark:bg-white/12 text-ink' : 'border-subtle text-ink-soft hover:text-ink'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            View as slideshow
          </button>
          <button
            onClick={() => persistNow(true)}
            disabled={saving}
            className="rounded-lg border border-subtle px-2.5 py-1.5 text-[12px] font-medium text-ink-soft hover:text-ink cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            onClick={async () => {
              onNotify('Exporting all slides as sharp 1080px JPEGs…');
              await downloadSlideshowZip(draft, linkedProduct);
              onNotify('Downloaded ZIP & saved to workspace-data/renders!');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download all
          </button>
          <button
            onClick={() => {
              setPublishedResult(null);
              setShowPostModal(true);
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Post / Schedule
          </button>
        </div>
      </header>

      {/* Main Editor Body */}
      {viewStrip ? (
        /* Side-by-side full slideshow strip view (slideshow.sh v0.1.45) */
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-8 flex items-center gap-5">
          {draft.slides.map((sl, i) => (
            <div key={sl.id} className="w-[260px] shrink-0 space-y-2.5">
              <div
                onClick={() => {
                  setActiveSlideIdx(i);
                  setViewStrip(false);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void downloadSingleSlideJpeg(sl, `${draft.title}-slide-${i + 1}`, {
                    aspectRatio: draft.aspectRatio,
                    product: linkedProduct,
                    mentionMode: draft.mentionMode,
                  });
                  onNotify(`Downloaded slide ${i + 1} as JPEG.`);
                }}
                className="cursor-pointer rounded-2xl overflow-hidden border border-subtle shadow-lg hover:scale-[1.01] transition"
              >
                <SlidePreviewCard
                  slide={sl}
                  aspectRatio={draft.aspectRatio}
                  product={linkedProduct}
                  mentionMode={draft.mentionMode}
                />
              </div>
              <div className="flex items-center justify-between px-1 text-[12px] text-ink-soft">
                <span>Slide {i + 1} {sl.isPlugSlide ? '· Plug' : ''}</span>
                <button
                  onClick={() => {
                    void downloadSingleSlideJpeg(sl, `${draft.title}-slide-${i + 1}`, {
                      aspectRatio: draft.aspectRatio,
                      product: linkedProduct,
                      mentionMode: draft.mentionMode,
                    });
                    onNotify(`Downloaded slide ${i + 1} JPEG.`);
                  }}
                  className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  JPEG
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Slide Filmstrip */}
          <div className="w-[144px] shrink-0 border-r border-subtle overflow-y-auto p-3 space-y-2.5">
            {draft.slides.map((sl, idx) => (
              <div
                key={sl.id}
                onClick={() => {
                  setActiveSlideIdx(idx);
                  setSelectedBlockId(sl.blocks[0]?.id || null);
                  setInlineEditingId(null);
                }}
                className={`group relative rounded-xl p-1 transition cursor-pointer ${
                  idx === activeSlideIdx
                    ? 'ring-2 ring-ink bg-black/5 dark:bg-white/10'
                    : 'hover:bg-black/4 dark:hover:bg-white/6'
                }`}
              >
                <SlidePreviewCard
                  slide={sl}
                  aspectRatio={draft.aspectRatio}
                  product={linkedProduct}
                  mentionMode={draft.mentionMode}
                  compact
                  className="rounded-lg"
                />
                <div className="mt-1 flex items-center justify-between px-1 text-[10.5px] text-ink-faint">
                  <span>{idx + 1} {sl.isPlugSlide ? '· Plug' : ''}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void downloadSingleSlideJpeg(sl, `${draft.title}-slide-${idx + 1}`, {
                        aspectRatio: draft.aspectRatio,
                        product: linkedProduct,
                        mentionMode: draft.mentionMode,
                      });
                      onNotify(`Downloaded slide ${idx + 1} JPEG.`);
                    }}
                    title="Download slide JPEG"
                    className="opacity-0 group-hover:opacity-100 hover:text-ink"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}

            <button
              onClick={() => addSlide(false)}
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-strong py-2 text-[11.5px] font-medium text-ink-soft hover:text-ink transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add slide
            </button>
            {linkedProduct && (
              <button
                onClick={() => addSlide(true)}
                className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-sky-500/40 bg-sky-500/5 py-2 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/12 transition cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                + Plug slide
              </button>
            )}
          </div>

          {/* Center Interactive TikTok Canvas Stage */}
          <div className="flex-1 flex flex-col items-center justify-center overflow-y-auto p-6 bg-black/[0.025] dark:bg-black/25">
            {/* Stage Controls Above Canvas */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-[12px]">
              <button
                onClick={addTextBlock}
                className="surface-card inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium text-ink hover:border-strong cursor-pointer"
              >
                <Type className="h-3.5 w-3.5" />
                Add text
              </button>
              <button
                onClick={() => {
                  setShowPhotoModal(true);
                  void handleSearchStock();
                }}
                className="surface-card inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium text-ink hover:border-strong cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Swap photo
              </button>
              <button
                onClick={() => setCompareMode(!compareMode)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition cursor-pointer ${
                  compareMode
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'surface-card text-ink-soft hover:text-ink'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {compareMode ? 'Remake / Original' : 'Compare original'}
              </button>
              <button
                onClick={duplicateCurrentSlide}
                title="Duplicate slide"
                className="surface-card rounded-lg p-1.5 text-ink-soft hover:text-ink cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={deleteCurrentSlide}
                disabled={draft.slides.length <= 1}
                title="Delete slide"
                className="surface-card rounded-lg p-1.5 text-ink-soft hover:text-red-500 disabled:opacity-35 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* WYSIWYG Vertical TikTok Phone Canvas */}
            {activeSlide && (
              <div
                ref={canvasRef}
                onClick={() => {
                  setSelectedBlockId(null);
                  setInlineEditingId(null);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void downloadSingleSlideJpeg(activeSlide, `${draft.title}-slide-${activeSlideIdx + 1}`, {
                    aspectRatio: draft.aspectRatio,
                    product: linkedProduct,
                    mentionMode: draft.mentionMode,
                  });
                  onNotify(`Downloaded slide ${activeSlideIdx + 1} JPEG.`);
                }}
                className={`relative overflow-hidden rounded-2xl shadow-2xl border border-black/15 dark:border-white/10 select-none ${
                  draft.aspectRatio === '9:16' ? 'w-[310px] aspect-[9/16]' : 'w-[368px] aspect-[3/4]'
                }`}
                style={{
                  background: activeSlide.plainPaper
                    ? activeSlide.paperBg || '#f6f3ec'
                    : `linear-gradient(155deg, ${g1}, ${g2})`,
                }}
              >
                {/* Background image */}
                {!activeSlide.plainPaper && resolvedImg && (
                  <img
                    src={resolvedImg}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                )}

                {/* Original vs Remake split comparison layer */}
                {compareMode && !activeSlide.plainPaper && resolvedOrigImg && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
                    >
                      <img
                        src={resolvedOrigImg}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-3 left-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-medium text-white">
                        Original
                      </span>
                    </div>
                    <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      Remake
                    </span>
                    <div
                      className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow"
                      style={{ left: `${compareSplit}%` }}
                    />
                  </>
                )}

                {/* Darken Scrim */}
                {!activeSlide.plainPaper && (activeSlide.darken ?? 0.34) > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: `rgba(10, 10, 12, ${activeSlide.darken ?? 0.34})` }}
                  />
                )}

                {/* Draggable, Double-Click-Editable Text Blocks */}
                {activeSlide.blocks.map((block) => {
                  const isSelected = block.id === selectedBlockId;
                  const isEditing = block.id === inlineEditingId;
                  const fontPx = Math.max(11, Math.round((block.fontSize || 42) * previewScale));
                  const strokeColor = isDarkHex(block.color) ? '#ffffff' : '#0e0e10';
                  const fontFamily =
                    block.fontFamily === 'Newsreader'
                      ? '"Newsreader", Georgia, serif'
                      : block.fontFamily === 'Caveat'
                        ? '"Caveat", cursive'
                        : block.fontFamily === 'Oswald'
                          ? '"Oswald", Impact, sans-serif'
                          : '"Inter", sans-serif';

                  return (
                    <div
                      key={block.id}
                      onPointerDown={(e) => startBlockInteraction(e, block, 'move')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBlockId(block.id);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setSelectedBlockId(block.id);
                        setInlineEditingId(block.id);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${block.x}%`,
                        top: `${block.y}%`,
                        width: `${block.width}%`,
                        transform: 'translate(-50%, -50%)',
                        textAlign: block.align,
                        fontFamily,
                        fontSize: `${fontPx}px`,
                        fontWeight: block.fontWeight || 700,
                        lineHeight: 1.24,
                        color: block.color || '#ffffff',
                        cursor: isEditing ? 'text' : 'grab',
                      }}
                      className={`group rounded-lg p-1 transition-shadow ${
                        isSelected ? 'ring-2 ring-sky-400 ring-offset-0' : 'hover:ring-1 hover:ring-white/40'
                      }`}
                    >
                      {isEditing ? (
                        <textarea
                          autoFocus
                          value={block.text}
                          onChange={(e) => updateSelectedBlock({ text: e.target.value }, false)}
                          onBlur={() => setInlineEditingId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setInlineEditingId(null);
                          }}
                          rows={Math.max(2, block.text.split('\n').length)}
                          className="w-full resize-none bg-black/55 rounded p-1 text-center text-white focus:outline-none"
                          style={{
                            textAlign: block.align,
                            fontFamily,
                            fontSize: `${fontPx}px`,
                            fontWeight: block.fontWeight || 700,
                            lineHeight: 1.24,
                            color: block.color || '#ffffff',
                          }}
                        />
                      ) : (
                        <div className="whitespace-pre-wrap break-words">
                          {block.style === 'pill' ? (
                            <span
                              style={{
                                backgroundColor: block.bgColor || '#151517',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                boxDecorationBreak: 'clone',
                                WebkitBoxDecorationBreak: 'clone',
                              }}
                            >
                              {block.text}
                            </span>
                          ) : block.style === 'outline' ? (
                            <span
                              style={{
                                WebkitTextStroke: `${Math.max(1.8, fontPx * 0.14)}px ${strokeColor}`,
                                paintOrder: 'stroke fill',
                                textShadow: '0 1px 4px rgba(0,0,0,0.45)',
                              }}
                            >
                              {block.text}
                            </span>
                          ) : block.style === 'shadow' ? (
                            <span style={{ textShadow: '0 2px 10px rgba(0,0,0,0.82)' }}>{block.text}</span>
                          ) : (
                            <span>{block.text}</span>
                          )}
                        </div>
                      )}

                      {/* Side wrap-width handles + Corner scale handle (matching slideshow.sh v0.1.16) */}
                      {isSelected && !isEditing && (
                        <>
                          <div
                            onPointerDown={(e) => startBlockInteraction(e, block, 'width-left')}
                            title="Drag to adjust wrap width"
                            className="absolute top-1/2 -left-2 h-5 w-2 -translate-y-1/2 rounded-full bg-sky-400 cursor-ew-resize shadow"
                          />
                          <div
                            onPointerDown={(e) => startBlockInteraction(e, block, 'width-right')}
                            title="Drag to adjust wrap width"
                            className="absolute top-1/2 -right-2 h-5 w-2 -translate-y-1/2 rounded-full bg-sky-400 cursor-ew-resize shadow"
                          />
                          <div
                            onPointerDown={(e) => startBlockInteraction(e, block, 'scale')}
                            title="Drag corner to scale font size"
                            className="absolute -bottom-2 -right-2 h-3.5 w-3.5 rounded-full bg-white border-2 border-sky-500 cursor-nwse-resize shadow"
                          />
                          <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-mono-code text-white">
                            Y {block.y}% · W {block.width}%
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Product Plug Slide Badge */}
                {activeSlide.isPlugSlide && linkedProduct && effectiveMention !== 'none' && (
                  <div className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-white/15 bg-black/80 px-3 py-1.5 text-white backdrop-blur-sm">
                    {linkedProduct.iconUrl && (effectiveMention === 'both' || effectiveMention === 'logo') && (
                      <img
                        src={resolveImageSrc(linkedProduct.iconUrl)}
                        alt=""
                        className="h-5 w-5 rounded object-cover"
                      />
                    )}
                    {(effectiveMention === 'both' || effectiveMention === 'name') && (
                      <span className="text-[12.5px] font-semibold">{linkedProduct.name}</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Compare Slider Control */}
            {compareMode && (
              <div className="mt-3 flex items-center gap-3 w-[320px]">
                <span className="text-[11px] text-ink-soft">Original</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={compareSplit}
                  onChange={(e) => setCompareSplit(Number(e.target.value))}
                  className="flex-1 accent-sky-500"
                />
                <span className="text-[11px] text-ink-soft">Remake</span>
              </div>
            )}

            <p className="mt-3 text-[11.5px] text-ink-faint">
              Drag text to move · Double-click text to edit inline · Right-click slide to download JPEG
            </p>
          </div>

          {/* Right Inspector Panel */}
          <aside className="w-[310px] shrink-0 border-l border-subtle overflow-y-auto p-4 space-y-5">
            {/* Selected Text Controls */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">
                  Text style
                </h3>
                {selectedBlock && (
                  <button
                    onClick={() => {
                      commitDraft((prev) => {
                        prev.slides[activeSlideIdx].blocks = prev.slides[activeSlideIdx].blocks.filter(
                          (b) => b.id !== selectedBlock.id
                        );
                        return prev;
                      });
                      setSelectedBlockId(null);
                    }}
                    className="text-[11.5px] text-red-500 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              {selectedBlock ? (
                <div className="space-y-3">
                  <textarea
                    value={selectedBlock.text}
                    onChange={(e) => updateSelectedBlock({ text: e.target.value }, false)}
                    rows={3}
                    className="w-full rounded-xl border border-subtle bg-transparent p-2.5 text-[13px] text-ink focus:border-strong focus:outline-none"
                    placeholder="Type slide text…"
                  />

                  {/* Style buttons: Outline, Shadow, Plain, Pill */}
                  <div className="grid grid-cols-4 gap-1">
                    {(['outline', 'shadow', 'plain', 'pill'] as TextStyleType[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => updateSelectedBlock({ style: st })}
                        className={`rounded-lg border py-1.5 text-[11.5px] font-medium capitalize transition cursor-pointer ${
                          selectedBlock.style === st
                            ? 'border-ink bg-black/8 dark:bg-white/14 text-ink'
                            : 'border-subtle text-ink-soft hover:text-ink'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {/* Font family & alignment */}
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedBlock.fontFamily}
                      onChange={(e) => updateSelectedBlock({ fontFamily: e.target.value })}
                      className="flex-1 rounded-lg border border-subtle bg-transparent px-2.5 py-1.5 text-[12px] text-ink focus:outline-none"
                    >
                      {FONTS.map((f) => (
                        <option key={f.id} value={f.id} className="text-black">
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex rounded-lg border border-subtle overflow-hidden">
                      {(['left', 'center', 'right'] as const).map((al) => {
                        const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                        return (
                          <button
                            key={al}
                            onClick={() => updateSelectedBlock({ align: al })}
                            className={`p-1.5 cursor-pointer ${
                              selectedBlock.align === al
                                ? 'bg-black/10 dark:bg-white/15 text-ink'
                                : 'text-ink-soft hover:text-ink'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color swatches */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px] text-ink-soft">
                      <span>Colour</span>
                      <input
                        type="color"
                        value={selectedBlock.color}
                        onChange={(e) => updateSelectedBlock({ color: e.target.value })}
                        className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updateSelectedBlock({ color: hex })}
                          className={`h-6 w-6 rounded-full border cursor-pointer transition ${
                            selectedBlock.color.toLowerCase() === hex
                              ? 'ring-2 ring-sky-500 scale-110'
                              : 'border-black/20'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Position & Size sliders */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-[11.5px] text-ink-soft">
                      <span>Vertical position</span>
                      <span className="font-mono-code tabular-nums">{selectedBlock.y}%</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={92}
                      value={selectedBlock.y}
                      onChange={(e) => updateSelectedBlock({ y: Number(e.target.value) }, false)}
                      className="w-full accent-sky-500"
                    />
                    <div className="flex items-center justify-between text-[11.5px] text-ink-soft">
                      <span>Font size</span>
                      <span className="font-mono-code tabular-nums">{selectedBlock.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={22}
                      max={86}
                      value={selectedBlock.fontSize}
                      onChange={(e) => updateSelectedBlock({ fontSize: Number(e.target.value) }, false)}
                      className="w-full accent-sky-500"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[12.5px] text-ink-faint">
                  Click any text on the slide to customize style, color, font, and placement.
                </p>
              )}
            </section>

            {/* Slide & Photo Controls */}
            {activeSlide && (
              <section className="space-y-3 border-t border-subtle pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">
                    Slide photo
                  </h3>
                  <button
                    onClick={handleAutoContrast}
                    className="text-[11.5px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Auto contrast all
                  </button>
                </div>

                <div>
                  <div className="text-[11.5px] text-ink-soft mb-1.5">Darken image</div>
                  <div className="grid grid-cols-5 gap-1">
                    {DARKEN_STEPS.map((st) => (
                      <button
                        key={st.label}
                        onClick={() => updateActiveSlide({ darken: st.value, plainPaper: false })}
                        className={`rounded-md border py-1 text-[10.5px] font-medium transition cursor-pointer ${
                          Math.abs((activeSlide.darken ?? 0.34) - st.value) < 0.08 && !activeSlide.plainPaper
                            ? 'border-ink bg-black/8 dark:bg-white/14 text-ink'
                            : 'border-subtle text-ink-soft hover:text-ink'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-[12.5px] text-ink">Plain paper text card</label>
                  <input
                    type="checkbox"
                    checked={Boolean(activeSlide.plainPaper)}
                    onChange={(e) =>
                      updateActiveSlide({
                        plainPaper: e.target.checked,
                        darken: e.target.checked ? 0 : 0.36,
                      })
                    }
                    className="h-4 w-4 accent-sky-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-[12.5px] text-ink">Show product plug badge</label>
                  <input
                    type="checkbox"
                    checked={Boolean(activeSlide.isPlugSlide)}
                    onChange={(e) => updateActiveSlide({ isPlugSlide: e.target.checked })}
                    className="h-4 w-4 accent-sky-500 cursor-pointer"
                  />
                </div>
              </section>
            )}

            {/* Deck Settings & TikTok Caption */}
            <section className="space-y-3 border-t border-subtle pt-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">
                Deck & Caption
              </h3>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-ink-soft mb-1">Aspect ratio</label>
                  <select
                    value={draft.aspectRatio}
                    onChange={(e) =>
                      commitDraft((p) => {
                        p.aspectRatio = e.target.value as AspectRatioType;
                        return p;
                      })
                    }
                    className="w-full rounded-lg border border-subtle bg-transparent px-2 py-1.5 text-[12px] text-ink"
                  >
                    <option value="3:4" className="text-black">3:4 (1080×1440)</option>
                    <option value="9:16" className="text-black">9:16 (1080×1920)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-ink-soft mb-1">Brand mention</label>
                  <select
                    value={draft.mentionMode}
                    onChange={(e) =>
                      commitDraft((p) => {
                        p.mentionMode = e.target.value as BrandMentionMode;
                        return p;
                      })
                    }
                    className="w-full rounded-lg border border-subtle bg-transparent px-2 py-1.5 text-[12px] text-ink"
                  >
                    <option value="both" className="text-black">Both (Icon + Name)</option>
                    <option value="name" className="text-black">Name only</option>
                    <option value="logo" className="text-black">Only use logo</option>
                    <option value="none" className="text-black">Don't mention</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-ink-soft mb-1">TikTok caption & hashtags</label>
                <textarea
                  value={draft.caption}
                  onChange={(e) => {
                    dirtyRef.current = true;
                    setDraft({ ...draft, caption: e.target.value });
                  }}
                  rows={3}
                  className="w-full rounded-xl border border-subtle bg-transparent p-2.5 text-[12.5px] text-ink focus:outline-none"
                  placeholder="Write your TikTok post caption…"
                />
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* Swap Photo Modal */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
              <h3 className="font-editorial text-xl font-medium text-ink">Choose slide photo</h3>
              <button onClick={() => setShowPhotoModal(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="flex gap-2">
                <form onSubmit={handleSearchStock} className="flex flex-1 gap-2">
                  <input
                    value={photoQuery}
                    onChange={(e) => setPhotoQuery(e.target.value)}
                    placeholder="Search Unsplash & aesthetic photos (e.g. couple sunset, study desk)…"
                    className="flex-1 rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                  <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-[12.5px] font-medium cursor-pointer">
                    {searchingStock ? 'Searching…' : 'Search'}
                  </button>
                </form>
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-3 py-2 text-[12.5px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadSlidePhoto(e.target.files)}
                  />
                </label>
              </div>

              {library.length > 0 && (
                <div>
                  <div className="mb-2 text-[11.5px] font-medium uppercase tracking-wider text-ink-faint">
                    Your local library
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {library.slice(0, 10).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          updateActiveSlide({ imageUrl: item.url, plainPaper: false });
                          setShowPhotoModal(false);
                        }}
                        className="aspect-[3/4] overflow-hidden rounded-lg border border-subtle hover:ring-2 hover:ring-sky-500 cursor-pointer"
                      >
                        <img src={resolveImageSrc(item.url)} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 text-[11.5px] font-medium uppercase tracking-wider text-ink-faint">
                  Stock & Aesthetic Matches
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {stockResults.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => {
                        updateActiveSlide({ imageUrl: st.url, plainPaper: false });
                        setShowPhotoModal(false);
                      }}
                      className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-subtle hover:ring-2 hover:ring-sky-500 cursor-pointer"
                    >
                      <img src={resolveImageSrc(st.url)} alt="" className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 text-[10.5px] text-white line-clamp-1">
                        {st.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Post Now / Schedule to TikTok Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div>
                <h3 className="font-editorial text-2xl font-medium text-ink">Post to TikTok</h3>
                <p className="text-[12px] text-ink-soft">
                  Straight to the feed, or to your TikTok inbox drafts to add trending audio.
                </p>
              </div>
              <button onClick={() => setShowPostModal(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="p-5 space-y-4">
              {/* Account picker */}
              <div>
                <label className="block text-[12px] font-medium text-ink-soft mb-1">TikTok Account</label>
                <select
                  value={postAccountId}
                  onChange={(e) => setPostAccountId(e.target.value)}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id} className="text-black">
                      {a.handle} ({a.postsToday}/{a.dailyLimit} today · {a.mode === 'oauth' ? 'Live API' : 'Simulated'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination: Inbox Drafts vs Direct Feed */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPostDestination('inbox')}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    postDestination === 'inbox' ? 'border-ink bg-black/6 dark:bg-white/10' : 'border-subtle'
                  }`}
                >
                  <div className="text-[13px] font-semibold text-ink">Send to my inbox</div>
                  <div className="text-[11px] text-ink-soft mt-0.5">
                    Recommended · Finish in TikTok & add trending sound
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPostDestination('direct')}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    postDestination === 'direct' ? 'border-ink bg-black/6 dark:bg-white/10' : 'border-subtle'
                  }`}
                >
                  <div className="text-[13px] font-semibold text-ink">Post to the feed</div>
                  <div className="text-[11px] text-ink-soft mt-0.5">
                    Publishes directly via Content Posting API
                  </div>
                </button>
              </div>

              {/* Audience & Timing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">Who can see it</label>
                  <select
                    value={postPrivacy}
                    onChange={(e) => setPostPrivacy(e.target.value as any)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink"
                  >
                    <option value="PUBLIC_TO_EVERYONE" className="text-black">Public</option>
                    <option value="MUTUAL_FOLLOW_FRIENDS" className="text-black">Friends</option>
                    <option value="SELF_ONLY" className="text-black">Only me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">When</label>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-subtle p-1">
                    <button
                      type="button"
                      onClick={() => setPostTiming('now')}
                      className={`rounded-lg py-1 text-[12px] font-medium cursor-pointer ${
                        postTiming === 'now' ? 'btn-primary' : 'text-ink-soft'
                      }`}
                    >
                      Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostTiming('schedule')}
                      className={`rounded-lg py-1 text-[12px] font-medium cursor-pointer ${
                        postTiming === 'schedule' ? 'btn-primary' : 'text-ink-soft'
                      }`}
                    >
                      Schedule
                    </button>
                  </div>
                </div>
              </div>

              {postTiming === 'schedule' && (
                <div>
                  <label className="block text-[12px] font-medium text-ink-soft mb-1">Scheduled time</label>
                  <input
                    type="datetime-local"
                    value={scheduleDatetime}
                    onChange={(e) => setScheduleDatetime(e.target.value)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                  />
                </div>
              )}

              {/* Live TikTok Delivery Logs */}
              {publishedResult && (
                <div className="rounded-xl border border-subtle bg-black/5 dark:bg-black/35 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-ink">
                    <span className="flex items-center gap-1.5">
                      <Check className="h-4 w-4 text-emerald-500" />
                      Status: {publishedResult.status.replace(/_/g, ' ')}
                    </span>
                    {publishedResult.publishId && (
                      <span className="font-mono-code text-[10.5px] text-ink-faint">
                        {publishedResult.publishId}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {publishedResult.logs.map((lg, i) => (
                      <div
                        key={i}
                        className={`font-mono-code text-[11px] leading-snug ${
                          lg.level === 'error'
                            ? 'text-red-500'
                            : lg.level === 'success'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : lg.level === 'warn'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-ink-soft'
                        }`}
                      >
                        • {lg.message}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="rounded-xl border border-subtle px-4 py-2 text-[13px] text-ink-soft hover:text-ink cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Rendering & sending…
                    </>
                  ) : postTiming === 'now' ? (
                    <>
                      <Send className="h-4 w-4" />
                      {postDestination === 'direct' ? 'Post live now' : 'Send to TikTok drafts'}
                    </>
                  ) : (
                    <>
                      <Calendar className="h-4 w-4" />
                      Schedule post
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
