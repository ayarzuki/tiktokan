import React, { useState } from 'react';
import {
  BookmarkPlus,
  Eye,
  Heart,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ResearchItem } from '../types';
import { resolveImageSrc } from '../lib/api';
import { formatCompactNumber } from '../lib/bannedWords';

interface Props {
  research: ResearchItem[];
  niches: string[];
  onMakeBlueprint: (researchId: string) => Promise<void>;
  onTurnIntoSlideshow: (prompt: string, blueprintId?: string) => void;
  onAddResearch: (payload: {
    tiktokUrl: string;
    title: string;
    account: string;
    niche: string;
    views: number;
    likes: number;
    commentsText: string;
  }) => Promise<void>;
}

export const ResearchView: React.FC<Props> = ({
  research,
  niches,
  onMakeBlueprint,
  onTurnIntoSlideshow,
  onAddResearch,
}) => {
  const [query, setQuery] = useState('');
  const [niche, setNiche] = useState('');
  const [selectedId, setSelectedId] = useState<string>(research[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);

  const [formUrl, setFormUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formAccount, setFormAccount] = useState('');
  const [formNiche, setFormNiche] = useState(niches[0] || 'Other');
  const [formViews, setFormViews] = useState('450000');
  const [formLikes, setFormLikes] = useState('52000');
  const [formComments, setFormComments] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = research.filter((r) => {
    if (niche && r.niche !== niche) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      const hay = `${r.title} ${r.account} ${r.niche} ${r.demandInsight?.summary || ''} ${r.topComments.map((c) => c.text).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const active = filtered.find((r) => r.id === selectedId) || filtered[0] || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onAddResearch({
        tiktokUrl: formUrl,
        title: formTitle,
        account: formAccount,
        niche: formNiche,
        views: Number(formViews) || 0,
        likes: Number(formLikes) || 0,
        commentsText: formComments,
      });
      setShowAdd(false);
      setFormUrl('');
      setFormTitle('');
      setFormAccount('');
      setFormComments('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Study what works</h1>
          <p className="text-[12.5px] text-ink-soft">
            Inspect winning hooks, recursive performance multipliers, and what commenters are begging for next.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search niche, hooks, comments…"
              className="w-56 rounded-lg border border-subtle bg-transparent pl-8 pr-3 py-1.5 text-[12.5px] text-ink placeholder:text-ink-faint focus:outline-none"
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
            onClick={() => setShowAdd(true)}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Save TikTok post
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Viral Feed List */}
        <div className="w-[340px] shrink-0 border-r border-subtle overflow-y-auto p-4 space-y-3">
          {filtered.map((item) => {
            const isActive = active?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`surface-card rounded-2xl p-3 flex gap-3 transition cursor-pointer ${
                  isActive ? 'ring-2 ring-ink' : 'hover:border-strong'
                }`}
              >
                <img
                  src={resolveImageSrc(item.coverImage)}
                  alt=""
                  className="h-24 w-[70px] shrink-0 rounded-xl object-cover bg-zinc-800"
                />
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-ink-faint">
                      <span className="truncate font-medium text-ink-soft">{item.account}</span>
                      <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {item.hookAnalysis.multiplier}
                      </span>
                    </div>
                    <h3 className="mt-1 text-[13px] font-semibold text-ink line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-ink-faint tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" /> {formatCompactNumber(item.views)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3" /> {formatCompactNumber(item.likes)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3 w-3" /> {formatCompactNumber(item.commentsCount)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Deep Virality Breakdown */}
        <div className="flex-1 overflow-y-auto p-6">
          {active ? (
            <div className="mx-auto max-w-3xl space-y-6">
              {/* Header card */}
              <div className="surface-card rounded-2xl p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="flex gap-4">
                  <img
                    src={resolveImageSrc(active.coverImage)}
                    alt=""
                    className="h-32 w-24 shrink-0 rounded-xl object-cover bg-zinc-800"
                  />
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[12px] text-ink-soft">
                      <span className="font-semibold text-ink">{active.account}</span>
                      <span>·</span>
                      <span>{active.niche}</span>
                      <span>·</span>
                      <span>{active.slideCount} slides</span>
                    </div>
                    <h2 className="font-editorial text-2xl font-medium text-ink">{active.title}</h2>
                    <div className="flex flex-wrap gap-4 pt-1 text-[13px] tabular-nums">
                      <div>
                        <div className="text-[11px] text-ink-faint">Views</div>
                        <div className="font-semibold text-ink">{formatCompactNumber(active.views)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-ink-faint">Likes</div>
                        <div className="font-semibold text-ink">{formatCompactNumber(active.likes)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-ink-faint">Saves</div>
                        <div className="font-semibold text-ink">{formatCompactNumber(active.saves)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-ink-faint">Pattern lift</div>
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {active.hookAnalysis.multiplier} · {active.hookAnalysis.patternViews}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => void onMakeBlueprint(active.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-3 py-2 text-[12.5px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                    Make into a blueprint
                  </button>
                  <button
                    onClick={() =>
                      onTurnIntoSlideshow(
                        active.demandInsight?.suggestedPrompt || `Remake "${active.title}"`,
                        active.blueprintId
                      )
                    }
                    className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Remake for my app
                  </button>
                </div>
              </div>

              {/* Section 1: Winning Hook Structure */}
              <div className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[15px] font-semibold text-ink">The winning hook pattern</h3>
                    <p className="text-[12.5px] text-ink-soft">{active.hookAnalysis.patternLabel}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-3 py-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-300">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {active.hookAnalysis.note}
                  </span>
                </div>

                <div className="flex flex-wrap items-start gap-2.5">
                  {active.hookAnalysis.slots.map((slot, i) => (
                    <div
                      key={i}
                      className="surface-elevated rounded-xl px-3.5 py-2.5 min-w-[110px]"
                    >
                      <div className="text-[10.5px] font-medium uppercase tracking-wider text-ink-faint mb-1.5">
                        {slot.label}
                      </div>
                      <div className="space-y-1">
                        {slot.options.map((opt, j) => (
                          <div
                            key={j}
                            className={`rounded-md px-2 py-0.5 text-[12.5px] ${
                              j === 0
                                ? 'bg-black/8 dark:bg-white/12 font-semibold text-ink'
                                : 'text-ink-soft'
                            }`}
                          >
                            {opt}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 2: What People Ask (Comment Mining) */}
              <div className="surface-card rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-ink">What people ask in the comments</h3>
                  <p className="text-[12.5px] text-ink-soft">
                    Unanswered viewer demand you can turn into your next viral part 2.
                  </p>
                </div>

                {/* Highlighted Demand Callout */}
                {active.demandInsight && (
                  <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[13px] font-semibold text-ink">
                        {active.demandInsight.summary}
                      </div>
                      <div className="text-[12px] text-ink-soft">
                        Suggested angle: “{active.demandInsight.suggestedPrompt}”
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onTurnIntoSlideshow(active.demandInsight.suggestedPrompt, active.blueprintId)
                      }
                      className="btn-primary shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Build this slideshow
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {active.topComments.map((c, idx) => (
                    <div
                      key={idx}
                      className="surface-elevated rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-semibold text-ink-soft">{c.user}</div>
                        <div className="text-[13px] text-ink">{c.text}</div>
                      </div>
                      <span className="shrink-0 text-[11.5px] font-medium text-ink-faint tabular-nums">
                        ♥ {formatCompactNumber(c.likes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-ink-soft">
              No research entries match your filter.
            </div>
          )}
        </div>
      </div>

      {/* Add TikTok Research Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <h3 className="font-editorial text-xl font-medium text-ink">Save TikTok research locally</h3>
              <button onClick={() => setShowAdd(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div>
                <label className="block text-[12px] text-ink-soft mb-1">TikTok Post URL (optional)</label>
                <input
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@creator/photo/..."
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-ink-soft mb-1">Hook / Title</label>
                  <input
                    required={!formUrl}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Auto-fetched if URL entered"
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-ink-soft mb-1">Creator handle</label>
                  <input
                    value={formAccount}
                    onChange={(e) => setFormAccount(e.target.value)}
                    placeholder="@creator"
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] text-ink-soft mb-1">Niche</label>
                  <select
                    value={formNiche}
                    onChange={(e) => setFormNiche(e.target.value)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-2.5 py-2 text-[12.5px] text-ink"
                  >
                    {niches.map((n) => (
                      <option key={n} value={n} className="text-black">{n}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-ink-soft mb-1">Views</label>
                  <input
                    type="number"
                    value={formViews}
                    onChange={(e) => setFormViews(e.target.value)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-ink-soft mb-1">Likes</label>
                  <input
                    type="number"
                    value={formLikes}
                    onChange={(e) => setFormLikes(e.target.value)}
                    className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[13px] text-ink"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] text-ink-soft mb-1">Top comments (one per line)</label>
                <textarea
                  value={formComments}
                  onChange={(e) => setFormComments(e.target.value)}
                  rows={3}
                  placeholder={'part 2 with recipes??\nwhat app is this'}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink focus:outline-none"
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
                  disabled={saving}
                  className="btn-primary rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer"
                >
                  {saving ? 'Saving…' : 'Save research'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
