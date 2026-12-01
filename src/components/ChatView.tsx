import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookmarkPlus,
  Calendar,
  Check,
  Compass,
  Download,
  Edit3,
  HelpCircle,
  Loader2,
  Paperclip,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ChatThread,
  Product,
  ProviderInfo,
  ResearchItem,
  Slideshow,
} from '../types';
import { api, resolveImageSrc } from '../lib/api';
import { downloadSlideshowZip } from '../lib/slideRenderer';
import { formatCompactNumber } from '../lib/bannedWords';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  chat: ChatThread | null;
  products: Product[];
  slideshows: Slideshow[];
  research: ResearchItem[];
  providers: ProviderInfo[];
  defaultProvider: string;
  onSendMessage: (payload: {
    chatId: string;
    text: string;
    productId: string;
    pictureSource: string;
    attachments: string[];
    selectedSlideshowId: string;
    provider: string;
    model: string;
  }) => Promise<void>;
  onOpenEditor: (slideshowId: string) => void;
  onGoToCalendar: () => void;
  onMakeBlueprintFromResearch: (researchId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const PICTURE_SOURCES = [
  { id: 'stock', label: 'Unsplash & Stock', tip: 'Matches clean editorial photography from Unsplash/Openverse/curated sets.' },
  { id: 'pinterest', label: 'Pinterest keywords', tip: 'Uses your product’s saved Pinterest aesthetic keywords to guide photo matching.' },
  { id: 'library', label: 'Your library', tip: 'Prioritizes photos uploaded into your local workspace-data/library folder.' },
  { id: 'auto', label: 'Auto', tip: 'Lets the agent mix your attached photos, local library, and matched stock.' },
];

const STARTER_PROMPTS = [
  "make a slideshow for Sola, how to eat for each phase of ur cycle",
  "research what's going viral in relationships right now",
  "write a 5-slide study guide for finals week for Flashquest",
  "make a carousel of 3-ingredient recipes for luteal phase cravings",
];

export const ChatView: React.FC<Props> = ({
  chat,
  products,
  slideshows,
  research,
  providers,
  defaultProvider,
  onSendMessage,
  onOpenEditor,
  onGoToCalendar,
  onMakeBlueprintFromResearch,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(chat?.productId || products[0]?.id || '');
  const [pictureSource, setPictureSource] = useState('stock');
  const [showSourceTip, setShowSourceTip] = useState<string | null>(null);
  const [provider, setProvider] = useState(defaultProvider || 'auto');
  const [model, setModel] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [selectedSlideshowId, setSelectedSlideshowId] = useState('');
  const [sending, setSending] = useState(false);
  const [queuedMessages, setQueuedMessages] = useState<string[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (chat?.productId) setSelectedProductId(chat.productId);
  }, [chat?.id, chat?.productId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages?.length, sending]);

  const activeProviderObj = providers.find((p) => p.id === provider);
  const selectedSlideshow = slideshows.find((s) => s.id === selectedSlideshowId);

  const handleUploadAttachments = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!arr.length) return;
    try {
      const res = await api.uploadLibraryFiles(arr, 'chat-attachment');
      const urls = res.items.map((it) => it.url);
      setAttachments((prev) => [...prev, ...urls]);
      onNotify(`Attached ${urls.length} photo${urls.length > 1 ? 's' : ''} (saved to local library).`);
    } catch (err: any) {
      onNotify(`Upload failed: ${err.message}`);
    }
  };

  const dispatchPrompt = async (promptText: string) => {
    if (!chat || !promptText.trim()) return;
    setSending(true);
    try {
      await onSendMessage({
        chatId: chat.id,
        text: promptText.trim(),
        productId: selectedProductId,
        pictureSource,
        attachments,
        selectedSlideshowId,
        provider,
        model,
      });
      setAttachments([]);
      setSelectedSlideshowId('');
    } finally {
      setSending(false);
    }
  };

  // Process queued messages sequentially once current turn finishes
  useEffect(() => {
    if (!sending && queuedMessages.length > 0) {
      const [next, ...rest] = queuedMessages;
      setQueuedMessages(rest);
      void dispatchPrompt(next);
    }
  }, [sending, queuedMessages]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || !chat) return;
    setInput('');
    if (sending) {
      setQueuedMessages((prev) => [...prev, text]);
      onNotify('Queued message — it will run as soon as this reply finishes.');
      return;
    }
    await dispatchPrompt(text);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData.items || []);
    const imageFiles = items
      .filter((it) => it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (imageFiles.length > 0) {
      e.preventDefault();
      void handleUploadAttachments(imageFiles);
    }
  };

  if (!chat) {
    return (
      <div className="flex h-full items-center justify-center text-ink-soft">
        Select or start a chat from the sidebar.
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) void handleUploadAttachments(e.dataTransfer.files);
      }}
    >
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-3 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-sky-500 bg-sky-500/10 backdrop-blur-xs">
          <div className="rounded-xl bg-black/80 px-5 py-3 text-sm font-medium text-white">
            Drop photos here to attach them to your slideshow prompt
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-6 py-3">
        <div className="flex items-center gap-3">
          <h1 className="font-editorial text-[21px] font-medium text-ink">{chat.title}</h1>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="rounded-lg border border-subtle bg-transparent px-2.5 py-1 text-[12.5px] font-medium text-ink focus:outline-none"
          >
            <option value="">No product plug</option>
            {products.map((p) => (
              <option key={p.id} value={p.id} className="text-black">
                Product: {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Local AI CLI / Model Switcher */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-subtle surface-card px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value);
                setModel('');
              }}
              className="bg-transparent text-[12px] font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="auto" className="text-black">Auto (Local CLI / Engine)</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id} className="text-black">
                  {p.name} {p.available ? '●' : '(not running)'}
                </option>
              ))}
            </select>
          </div>

          {activeProviderObj && activeProviderObj.models.length > 0 && (
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="max-w-[190px] rounded-lg border border-subtle surface-card px-2 py-1 text-[12px] text-ink-soft focus:outline-none cursor-pointer"
            >
              <option value="" className="text-black">Default model</option>
              {activeProviderObj.models.map((m) => (
                <option key={m.id} value={m.id} className="text-black">
                  {m.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {chat.messages.length === 0 && (
            <div className="pt-8 pb-4 text-center space-y-5">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-subtle surface-card px-3.5 py-1 text-[12px] text-ink-soft">
                <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                Ask your local agent to research, write, or remix slideshows
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
                Make slideshows that get millions of views.
              </h2>
              <p className="mx-auto max-w-md text-[14px] text-ink-soft">
                Runs with Antigravity CLI (<code className="font-mono-code text-xs">agy</code>), Claude Code, Codex, Ollama, LM Studio, or the instant built-in local engine.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-left">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setInput(sp)}
                    className="surface-card rounded-xl p-3.5 text-[13px] text-ink-soft hover:text-ink hover:border-strong transition cursor-pointer"
                  >
                    “{sp}”
                  </button>
                ))}
              </div>
            </div>
          )}

          {chat.messages.map((msg) => {
            const linkedSlideshow = msg.slideshowId
              ? slideshows.find((s) => s.id === msg.slideshowId)
              : null;
            const linkedProduct = linkedSlideshow
              ? products.find((p) => p.id === linkedSlideshow.productId)
              : null;
            const linkedResearch = (msg.researchIds || [])
              .map((id) => research.find((r) => r.id === id))
              .filter((r): r is ResearchItem => Boolean(r));

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#181715] text-white dark:bg-[#f3f2ef] dark:text-[#161617]'
                      : 'surface-card text-ink'
                  }`}
                >
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {msg.attachments.map((url, idx) => (
                        <img
                          key={idx}
                          src={resolveImageSrc(url)}
                          alt=""
                          className="h-14 w-12 rounded-lg object-cover border border-white/15"
                        />
                      ))}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                  {msg.role === 'assistant' && msg.provider && (
                    <div className="mt-1.5 text-[11px] text-ink-faint">
                      Engine: <span className="font-mono-code">{msg.provider}</span>
                    </div>
                  )}
                </div>

                {/* Inline Generated Slideshow Card */}
                {linkedSlideshow && (
                  <div className="mt-3 w-full surface-card rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-semibold text-ink">{linkedSlideshow.title}</h3>
                        <p className="text-[12px] text-ink-faint">
                          {linkedSlideshow.slides.length} slides · {linkedProduct?.name || linkedSlideshow.niche}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() =>
                            setSelectedSlideshowId(
                              selectedSlideshowId === linkedSlideshow.id ? '' : linkedSlideshow.id
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition cursor-pointer ${
                            selectedSlideshowId === linkedSlideshow.id
                              ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'border-subtle text-ink-soft hover:text-ink'
                          }`}
                        >
                          {selectedSlideshowId === linkedSlideshow.id && <Check className="h-3.5 w-3.5" />}
                          Select
                        </button>
                        <button
                          onClick={() => onOpenEditor(linkedSlideshow.id)}
                          className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit slides
                        </button>
                        <button
                          onClick={async () => {
                            onNotify('Rendering sharp 1080px JPEGs…');
                            await downloadSlideshowZip(linkedSlideshow, linkedProduct);
                            onNotify('Downloaded ZIP & saved renders to workspace-data/renders!');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1 text-[12px] text-ink-soft hover:text-ink transition cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          JPEGs
                        </button>
                        <button
                          onClick={onGoToCalendar}
                          className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1 text-[12px] text-ink-soft hover:text-ink transition cursor-pointer"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          Schedule
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2.5 overflow-x-auto pb-1">
                      {linkedSlideshow.slides.map((sl, i) => (
                        <div
                          key={sl.id}
                          onClick={() => onOpenEditor(linkedSlideshow.id)}
                          className="w-[124px] shrink-0 cursor-pointer group"
                        >
                          <SlidePreviewCard
                            slide={sl}
                            aspectRatio={linkedSlideshow.aspectRatio}
                            product={linkedProduct}
                            mentionMode={linkedSlideshow.mentionMode}
                            compact
                            className="rounded-xl border border-subtle shadow-xs group-hover:scale-[1.02] transition"
                          />
                          <div className="mt-1 text-center text-[10.5px] text-ink-faint">
                            Slide {i + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Inline Viral Research Results */}
                {linkedResearch.length > 0 && (
                  <div className="mt-3 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {linkedResearch.map((resItem) => (
                      <div key={resItem.id} className="surface-card rounded-2xl p-3.5 flex gap-3">
                        <img
                          src={resolveImageSrc(resItem.coverImage)}
                          alt=""
                          className="h-24 w-[72px] shrink-0 rounded-lg object-cover bg-zinc-800"
                        />
                        <div className="min-w-0 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] text-ink-faint">
                              <Compass className="h-3 w-3" />
                              <span>{resItem.account}</span>
                              <span>·</span>
                              <span className="font-semibold text-ink">{formatCompactNumber(resItem.views)} views</span>
                            </div>
                            <p className="mt-1 text-[13px] font-medium text-ink line-clamp-2">
                              {resItem.title}
                            </p>
                            <p className="mt-1 text-[11.5px] text-ink-soft line-clamp-2">
                              {resItem.demandInsight?.summary}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              onClick={() => onMakeBlueprintFromResearch(resItem.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-subtle px-2 py-1 text-[11px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                            >
                              <BookmarkPlus className="h-3 w-3" />
                              Make into a blueprint
                            </button>
                            <button
                              onClick={() => setInput(resItem.demandInsight?.suggestedPrompt || `Remake "${resItem.title}"`)}
                              className="rounded-md px-2 py-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                            >
                              Remake →
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Live Slide Generation Progress Placeholders */}
          {sending && (
            <div className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                  Writing hooks, checking banned words & matching photos…
                </span>
                <span className="text-[11px] text-ink-faint font-mono-code">{provider}</span>
              </div>
              <div className="grid grid-cols-5 gap-2.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="aspect-[3/4] rounded-xl border border-subtle bg-black/4 dark:bg-white/5 animate-pulse flex flex-col items-center justify-center p-2 text-center"
                  >
                    <span className="text-[11px] font-medium text-ink-faint">Slide {n}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {queuedMessages.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[12px] text-amber-800 dark:text-amber-200 flex items-center justify-between">
              <span>Queued ({queuedMessages.length}): “{queuedMessages[0]}”</span>
              <button
                onClick={() => setQueuedMessages([])}
                className="text-[11px] underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-subtle px-6 py-4">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-2.5">
          {/* Selected slideshow / attachments chips */}
          {(selectedSlideshow || attachments.length > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedSlideshow && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-[12px] font-medium text-sky-700 dark:text-sky-300">
                  Selected: {selectedSlideshow.title}
                  <button type="button" onClick={() => setSelectedSlideshowId('')}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
              {attachments.map((url, idx) => (
                <div key={idx} className="relative">
                  <img
                    src={resolveImageSrc(url)}
                    alt=""
                    className="h-12 w-10 rounded-lg object-cover border border-subtle"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute -top-1.5 -right-1.5 rounded-full bg-black text-white p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Picture source chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-ink-faint mr-1">Pictures:</span>
            {PICTURE_SOURCES.map((src) => (
              <div key={src.id} className="relative inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setPictureSource(src.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition cursor-pointer ${
                    pictureSource === src.id
                      ? 'border-ink bg-black/8 dark:bg-white/14 text-ink'
                      : 'border-subtle text-ink-soft hover:text-ink'
                  }`}
                >
                  {src.label}
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSourceTip(showSourceTip === src.id ? null : src.id);
                    }}
                    className="opacity-60 hover:opacity-100"
                    title={src.tip}
                  >
                    <HelpCircle className="h-3 w-3" />
                  </span>
                </button>
                {showSourceTip === src.id && (
                  <div className="absolute bottom-7 left-0 z-30 w-56 rounded-lg border border-subtle surface-card p-2 text-[11px] text-ink-soft shadow-lg">
                    {src.tip}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="surface-card flex items-end gap-2 rounded-2xl p-2 shadow-xs focus-within:border-strong transition">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleUploadAttachments(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach photos (or drop / paste)"
              className="rounded-xl p-2 text-ink-soft hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink transition cursor-pointer"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={2}
              placeholder="Ask for a slideshow, paste photos, or say “research viral hooks in wellness”…"
              className="flex-1 resize-none bg-transparent py-1.5 text-[14px] text-ink placeholder:text-ink-faint focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl disabled:opacity-40 transition cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
