import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { Product, ScheduledPost, Slideshow, TikTokAccount } from '../types';
import { api } from '../lib/api';
import { syncSlideshowRendersToDisk } from '../lib/slideRenderer';
import { SlidePreviewCard } from './SlidePreviewCard';

interface Props {
  slideshows: Slideshow[];
  products: Product[];
  accounts: TikTokAccount[];
  scheduledPosts: ScheduledPost[];
  onRefresh: () => Promise<void>;
  onOpenEditor: (slideshowId: string) => void;
  onNotify: (msg: string) => void;
}

type ViewMode = 'week' | 'day' | 'month';

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export const CalendarView: React.FC<Props> = ({
  slideshows,
  products,
  accounts,
  scheduledPosts,
  onRefresh,
  onOpenEditor,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || '');
  const [pickedDraftId, setPickedDraftId] = useState<string | null>(null);
  const [draggingDraftId, setDraggingDraftId] = useState<string | null>(null);
  const [draggingPostId, setDraggingPostId] = useState<string | null>(null);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newHandle, setNewHandle] = useState('');
  const [newDisplay, setNewDisplay] = useState('');
  const [newAccProduct, setNewAccProduct] = useState(products[0]?.id || '');

  const scheduledSlideshowIds = useMemo(
    () => new Set(scheduledPosts.filter((p) => p.status === 'scheduled').map((p) => p.slideshowId)),
    [scheduledPosts]
  );

  const drafts = useMemo(
    () => slideshows.filter((s) => s.status === 'draft' && !scheduledSlideshowIds.has(s.id)),
    [slideshows, scheduledSlideshowIds]
  );

  const activePost = scheduledPosts.find((p) => p.id === activePostId) || null;

  const daysToShow = useMemo(() => {
    if (viewMode === 'day') {
      const d = new Date(cursorDate);
      d.setHours(0, 0, 0, 0);
      return [d];
    }
    if (viewMode === 'week') {
      const mon = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(mon);
        d.setDate(mon.getDate() + i);
        return d;
      });
    }
    // Month grid (35 days starting Monday of first week)
    const firstOfMonth = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const gridStart = startOfWeek(firstOfMonth);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursorDate, viewMode]);

  const stepCalendar = (delta: number) => {
    const next = new Date(cursorDate);
    if (viewMode === 'day') next.setDate(next.getDate() + delta);
    else if (viewMode === 'week') next.setDate(next.getDate() + delta * 7);
    else next.setMonth(next.getMonth() + delta);
    setCursorDate(next);
  };

  const scheduleDraftOnDay = async (slideshowId: string, day: Date) => {
    const accId = selectedAccountId || accounts[0]?.id;
    if (!accId) {
      onNotify('Add or connect a TikTok account first.');
      return;
    }
    const target = new Date(day);
    target.setHours(18, 30, 0, 0);
    const ss = slideshows.find((s) => s.id === slideshowId);
    const prod = products.find((p) => p.id === ss?.productId);
    if (ss) {
      try {
        await syncSlideshowRendersToDisk(ss, prod);
      } catch {}
    }
    const created = await api.createScheduledPost({
      slideshowId,
      accountId: accId,
      scheduledFor: target.toISOString(),
      destination: 'inbox',
      privacy: 'PUBLIC_TO_EVERYONE',
    });
    await onRefresh();
    setPickedDraftId(null);
    setActivePostId(created.id);
    onNotify(`Scheduled "${ss?.title || 'slideshow'}" for ${target.toLocaleDateString()} at 18:30.`);
  };

  const movePostToDay = async (postId: string, day: Date) => {
    const existing = scheduledPosts.find((p) => p.id === postId);
    if (!existing) return;
    const prevTime = new Date(existing.scheduledFor);
    const next = new Date(day);
    next.setHours(prevTime.getHours() || 18, prevTime.getMinutes() || 30, 0, 0);
    await api.updateScheduledPost(postId, { scheduledFor: next.toISOString() });
    await onRefresh();
    onNotify(`Moved post to ${next.toLocaleDateString()}.`);
  };

  const handleSpreadWeek = async () => {
    const res = await api.spreadWeek({
      accountId: selectedAccountId || accounts[0]?.id,
      destination: 'inbox',
      privacy: 'PUBLIC_TO_EVERYONE',
    });
    await onRefresh();
    onNotify(
      res.created.length
        ? `Spread ${res.created.length} draft(s) across the week.`
        : 'No unscheduled drafts left to spread.'
    );
  };

  const handleConnectOAuth = async () => {
    try {
      const { authUrl } = await api.startTikTokOAuth();
      window.open(authUrl, 'tiktok_oauth', 'width=560,height=720');
      onNotify('Complete TikTok authorization in the popup window.');
    } catch (err: any) {
      onNotify(err.message);
    }
  };

  const handleAddSimulated = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHandle.trim()) return;
    const created = await api.addSimulatedAccount({
      handle: newHandle.trim(),
      displayName: newDisplay.trim() || newHandle.trim().replace('@', ''),
      productId: newAccProduct,
    });
    await onRefresh();
    setSelectedAccountId(created.id);
    setNewHandle('');
    setNewDisplay('');
    setShowAddAccount(false);
    onNotify(`Added simulated account ${created.handle}.`);
  };

  const handlePublishNow = async (post: ScheduledPost) => {
    setPublishingId(post.id);
    try {
      const ss = slideshows.find((s) => s.id === post.slideshowId);
      const prod = products.find((p) => p.id === ss?.productId);
      if (ss) {
        try {
          await syncSlideshowRendersToDisk(ss, prod);
        } catch {}
      }
      await api.publishPostNow(post.id);
      await onRefresh();
      onNotify('Executed TikTok publish pipeline — check logs in the inspector.');
    } finally {
      setPublishingId(null);
    }
  };

  const statusPill = (status: ScheduledPost['status']) => {
    if (status === 'posted') return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    if (status === 'sent_to_drafts') return 'bg-violet-500/15 text-violet-700 dark:text-violet-300';
    if (status === 'failed') return 'bg-red-500/15 text-red-700 dark:text-red-300';
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header + Connected Accounts Strip */}
      <header className="border-b border-subtle px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-2xl font-medium text-ink">Schedule the week</h1>
            <p className="text-[12.5px] text-ink-soft">
              Drag drafts onto days (or click a draft then a day). Up to 10 TikTok accounts, 5 posts/day each.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-subtle p-0.5 text-[12px]">
              {(['day', 'week', 'month'] as ViewMode[]).map((vm) => (
                <button
                  key={vm}
                  onClick={() => setViewMode(vm)}
                  className={`rounded-md px-3 py-1 font-medium capitalize cursor-pointer ${
                    viewMode === vm ? 'btn-primary' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {vm}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-subtle px-1.5 py-1">
              <button onClick={() => stepCalendar(-1)} className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setCursorDate(new Date())}
                className="px-2 text-[12px] font-medium text-ink cursor-pointer"
              >
                {cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </button>
              <button onClick={() => stepCalendar(1)} className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Connected Accounts Row */}
        <div className="flex flex-wrap items-center gap-2">
          {accounts.map((acc) => {
            const active = selectedAccountId === acc.id;
            return (
              <div
                key={acc.id}
                onClick={() => setSelectedAccountId(acc.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px] transition cursor-pointer ${
                  active ? 'border-ink bg-black/8 dark:bg-white/12 text-ink font-medium' : 'border-subtle text-ink-soft hover:text-ink'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    acc.mode === 'oauth' ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>{acc.handle}</span>
                <span className="text-[11px] text-ink-faint tabular-nums">
                  {acc.postsToday}/{acc.dailyLimit}
                </span>
              </div>
            );
          })}

          <button
            onClick={() => setShowAddAccount(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-strong px-3 py-1 text-[12px] text-ink-soft hover:text-ink cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add account
          </button>

          <button
            onClick={handleConnectOAuth}
            className="inline-flex items-center gap-1 rounded-full border border-subtle px-3 py-1 text-[12px] text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 cursor-pointer"
          >
            <ExternalLink className="h-3 w-3" />
            Connect real TikTok OAuth
          </button>
        </div>
      </header>

      {/* Drafts Tray */}
      <div className="border-b border-subtle px-6 py-3 surface-elevated flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 overflow-x-auto flex-1">
          <div className="shrink-0">
            <div className="text-[12px] font-semibold text-ink">Drafts · {drafts.length}</div>
            <div className="text-[11px] text-ink-faint">
              {pickedDraftId ? 'Now click a day below →' : 'Drag or tap a draft'}
            </div>
          </div>

          {drafts.length > 0 ? (
            drafts.map((ss) => {
              const prod = products.find((p) => p.id === ss.productId);
              const picked = pickedDraftId === ss.id;
              return (
                <div
                  key={ss.id}
                  draggable
                  onDragStart={() => setDraggingDraftId(ss.id)}
                  onDragEnd={() => setDraggingDraftId(null)}
                  onClick={() => setPickedDraftId(picked ? null : ss.id)}
                  className={`surface-card flex items-center gap-2.5 rounded-xl p-1.5 pr-3 shrink-0 cursor-grab active:cursor-grabbing transition ${
                    picked ? 'ring-2 ring-sky-500' : 'hover:border-strong'
                  }`}
                >
                  {ss.slides[0] && (
                    <div className="w-9 shrink-0">
                      <SlidePreviewCard slide={ss.slides[0]} aspectRatio={ss.aspectRatio} compact className="rounded-md" />
                    </div>
                  )}
                  <div className="max-w-[155px]">
                    <div className="text-[12px] font-medium text-ink truncate">{ss.title}</div>
                    <div className="text-[10.5px] text-ink-faint truncate">
                      {ss.slides.length} slides · {prod?.name || ss.niche}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <span className="text-[12px] text-ink-faint">All drafts are scheduled!</span>
          )}
        </div>

        {drafts.length > 0 && (
          <button
            onClick={handleSpreadWeek}
            className="btn-primary shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Spread across the week
          </button>
        )}
      </div>

      {/* Main Calendar Grid + Post Inspector Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5">
          <div
            className={`grid gap-3 ${
              viewMode === 'day'
                ? 'grid-cols-1 max-w-xl mx-auto'
                : 'grid-cols-7'
            }`}
          >
            {daysToShow.map((day, i) => {
              const isToday = sameDay(day, new Date());
              const dayPosts = scheduledPosts
                .filter((p) => sameDay(new Date(p.scheduledFor), day))
                .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());

              return (
                <div
                  key={i}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggingDraftId) void scheduleDraftOnDay(draggingDraftId, day);
                    else if (draggingPostId) void movePostToDay(draggingPostId, day);
                    setDraggingDraftId(null);
                    setDraggingPostId(null);
                  }}
                  onClick={() => {
                    if (pickedDraftId) void scheduleDraftOnDay(pickedDraftId, day);
                  }}
                  className={`surface-card rounded-2xl p-2.5 flex flex-col gap-2 transition ${
                    viewMode === 'month' ? 'min-h-[120px]' : 'min-h-[340px]'
                  } ${
                    pickedDraftId ? 'hover:ring-2 hover:ring-sky-500 cursor-pointer' : ''
                  } ${isToday ? 'border-sky-500/50' : ''}`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-medium uppercase text-ink-faint">
                      {day.toLocaleDateString(undefined, { weekday: 'short' })}
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                        isToday ? 'btn-primary' : 'text-ink'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>

                  <div className="space-y-2 flex-1">
                    {dayPosts.map((post) => {
                      const ss = slideshows.find((s) => s.id === post.slideshowId);
                      const acc = accounts.find((a) => a.id === post.accountId);
                      const timeStr = new Date(post.scheduledFor).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <div
                          key={post.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDraggingPostId(post.id);
                          }}
                          onDragEnd={() => setDraggingPostId(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePostId(post.id);
                          }}
                          className={`surface-elevated rounded-xl p-2 space-y-1.5 cursor-pointer transition hover:border-strong ${
                            activePostId === post.id ? 'ring-2 ring-ink' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10.5px]">
                            <span className="inline-flex items-center gap-1 font-mono-code text-ink-soft">
                              <Clock className="h-3 w-3" /> {timeStr}
                            </span>
                            <span className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ${statusPill(post.status)}`}>
                              {post.status === 'sent_to_drafts' ? 'Inbox' : post.status}
                            </span>
                          </div>
                          {ss?.slides[0] && viewMode !== 'month' && (
                            <SlidePreviewCard slide={ss.slides[0]} aspectRatio={ss.aspectRatio} compact className="rounded-lg" />
                          )}
                          <div className="text-[11.5px] font-semibold text-ink line-clamp-2 leading-tight">
                            {post.title}
                          </div>
                          <div className="text-[10.5px] text-ink-faint truncate">
                            {acc?.handle || '@account'} · {post.destination === 'direct' ? 'Feed' : 'Drafts'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Post Inspector Drawer */}
        {activePost && (
          <aside className="w-[330px] shrink-0 border-l border-subtle overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-medium text-ink">Post details</h3>
              <button onClick={() => setActivePostId(null)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Title</label>
                <input
                  value={activePost.title}
                  onChange={async (e) => {
                    await api.updateScheduledPost(activePost.id, { title: e.target.value });
                    await onRefresh();
                  }}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-1.5 text-[13px] text-ink"
                />
              </div>

              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Scheduled time</label>
                <input
                  type="datetime-local"
                  value={new Date(new Date(activePost.scheduledFor).getTime() - new Date().getTimezoneOffset() * 60000)
                    .toISOString()
                    .slice(0, 16)}
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    await api.updateScheduledPost(activePost.id, {
                      scheduledFor: new Date(e.target.value).toISOString(),
                    });
                    await onRefresh();
                  }}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-1.5 text-[12.5px] text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11.5px] text-ink-soft mb-1">Destination</label>
                  <select
                    value={activePost.destination}
                    onChange={async (e) => {
                      await api.updateScheduledPost(activePost.id, { destination: e.target.value as any });
                      await onRefresh();
                    }}
                    className="w-full rounded-xl border border-subtle bg-transparent px-2.5 py-1.5 text-[12px] text-ink"
                  >
                    <option value="inbox" className="text-black">TikTok Inbox Draft</option>
                    <option value="direct" className="text-black">Direct to Feed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] text-ink-soft mb-1">Audience</label>
                  <select
                    value={activePost.privacy}
                    onChange={async (e) => {
                      await api.updateScheduledPost(activePost.id, { privacy: e.target.value as any });
                      await onRefresh();
                    }}
                    className="w-full rounded-xl border border-subtle bg-transparent px-2.5 py-1.5 text-[12px] text-ink"
                  >
                    <option value="PUBLIC_TO_EVERYONE" className="text-black">Public</option>
                    <option value="MUTUAL_FOLLOW_FRIENDS" className="text-black">Friends</option>
                    <option value="SELF_ONLY" className="text-black">Only me</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Caption</label>
                <textarea
                  value={activePost.caption}
                  onChange={async (e) => {
                    await api.updateScheduledPost(activePost.id, { caption: e.target.value });
                    await onRefresh();
                  }}
                  rows={3}
                  className="w-full rounded-xl border border-subtle bg-transparent p-2.5 text-[12.5px] text-ink"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handlePublishNow(activePost)}
                  disabled={publishingId === activePost.id}
                  className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-[12.5px] font-medium cursor-pointer"
                >
                  {publishingId === activePost.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Post now
                </button>
                <button
                  onClick={() => onOpenEditor(activePost.slideshowId)}
                  className="inline-flex items-center gap-1 rounded-xl border border-subtle px-3 py-2 text-[12.5px] text-ink hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={async () => {
                    await api.deleteScheduledPost(activePost.id);
                    setActivePostId(null);
                    await onRefresh();
                    onNotify('Removed post from calendar.');
                  }}
                  className="rounded-xl border border-subtle p-2 text-ink-faint hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Delivery Logs */}
              <div className="rounded-xl border border-subtle surface-elevated p-3 space-y-2">
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-ink">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    TikTok API / Delivery Logs
                  </span>
                  <span className="font-mono-code text-[10px] text-ink-faint uppercase">{activePost.status}</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {(activePost.logs || []).map((lg, idx) => (
                    <div
                      key={idx}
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
                      [{new Date(lg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}] {lg.message}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Add Simulated Account Modal */}
      {showAddAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div>
                <h3 className="font-editorial text-xl font-medium text-ink">Add TikTok account</h3>
                <p className="text-[12px] text-ink-soft">
                  Test scheduling locally right away, or use TikTok OAuth once Developer credentials are set in Settings.
                </p>
              </div>
              <button onClick={() => setShowAddAccount(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSimulated} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[12px] text-ink-soft mb-1">TikTok Handle</label>
                <input
                  required
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="@pace.golf"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] text-ink-soft mb-1">Display name</label>
                <input
                  value={newDisplay}
                  onChange={(e) => setNewDisplay(e.target.value)}
                  placeholder="Pace"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] text-ink-soft mb-1">Linked Product</label>
                <select
                  value={newAccProduct}
                  onChange={(e) => setNewAccProduct(e.target.value)}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id} className="text-black">{p.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccount(false)}
                  className="rounded-xl border border-subtle px-4 py-2 text-[13px] text-ink-soft cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer">
                  <Plus className="inline h-3.5 w-3.5 mr-1" />
                  Add account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
