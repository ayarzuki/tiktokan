import React, { useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  FolderOpen,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Shield,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { AppSettings, ProviderInfo, TikTokAccount, WorkspaceSummary } from '../types';
import { api } from '../lib/api';

interface Props {
  settings: AppSettings;
  providers: ProviderInfo[];
  accounts: TikTokAccount[];
  workspace: WorkspaceSummary;
  mcpEndpoint: string;
  mcpToolsCount: number;
  onRefresh: () => Promise<void>;
  onRefreshProviders: () => Promise<void>;
  onOpenFolder: () => void;
  onNotify: (msg: string) => void;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  providers,
  accounts,
  workspace,
  mcpEndpoint,
  mcpToolsCount,
  onRefresh,
  onRefreshProviders,
  onOpenFolder,
  onNotify,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [bannedText, setBannedText] = useState((settings.bannedWords || []).join(', '));
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);

  React.useEffect(() => {
    setDraft(settings);
    setBannedText((settings.bannedWords || []).join(', '));
  }, [settings]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify('Copied to clipboard!');
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const bannedWords = bannedText
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean);
      await api.updateSettings({ ...draft, bannedWords });
      await onRefresh();
      onNotify('Saved local settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingId(providerId);
    try {
      const res = await api.testProvider(providerId, draft.providerModels?.[providerId]);
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: true, text: `Connected in ${res.latencyMs}ms: ${res.reply}` },
      }));
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: false, text: err.message },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const agyMcpCmd = `agy mcp add --header "Authorization: Bearer ${draft.mcpToken}" slideshow ${mcpEndpoint}`;
  const claudeMcpCmd = `claude mcp add --transport http --header "Authorization: Bearer ${draft.mcpToken}" slideshow ${mcpEndpoint}`;
  const genericMcpJson = JSON.stringify(
    {
      mcpServers: {
        slideshow: {
          url: mcpEndpoint,
          headers: { Authorization: `Bearer ${draft.mcpToken}` },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-subtle px-6 py-4">
        <div>
          <h1 className="font-editorial text-2xl font-medium text-ink">Settings & Local MCP</h1>
          <p className="text-[12.5px] text-ink-soft">
            Connect your local AI CLIs (Antigravity CLI, Claude Code, Codex, Ollama, LM Studio), MCP harness, and TikTok API.
          </p>
        </div>
        <button
          onClick={() => void handleSave()}
          disabled={saving}
          className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* 1. Local AI Engines & CLIs */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5 text-sky-500" />
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">Local AI Models & CLIs</h2>
                  <p className="text-[12px] text-ink-soft">
                    Use the AI subscriptions or free local models you already run — no upsold tokens.
                  </p>
                </div>
              </div>
              <button
                onClick={async () => {
                  setDetecting(true);
                  await onRefreshProviders();
                  setDetecting(false);
                  onNotify('Re-scanned local CLIs & servers.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-3 py-1.5 text-[12px] font-medium text-ink-soft hover:text-ink cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${detecting ? 'animate-spin' : ''}`} />
                Re-scan CLIs
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {providers.map((p) => {
                const test = testResults[p.id];
                return (
                  <div key={p.id} className="surface-elevated rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              p.available ? 'bg-emerald-500' : p.installed ? 'bg-amber-500' : 'bg-zinc-400'
                            }`}
                          />
                          <span className="text-[13.5px] font-semibold text-ink">{p.name}</span>
                          <code className="rounded bg-black/6 dark:bg-white/10 px-1.5 py-0.5 font-mono-code text-[10.5px] text-ink-soft">
                            {p.command}
                          </code>
                        </div>
                        <p className="mt-1 text-[11.5px] text-ink-soft leading-snug">{p.note}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleTestProvider(p.id)}
                        disabled={testingId === p.id || !p.available}
                        className="shrink-0 rounded-lg border border-subtle px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        {testingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Test'}
                      </button>
                    </div>

                    {p.models.length > 0 && (
                      <select
                        value={draft.providerModels?.[p.id] || ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            providerModels: { ...(draft.providerModels || {}), [p.id]: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-subtle bg-transparent px-2.5 py-1.5 text-[12px] text-ink"
                      >
                        <option value="" className="text-black">Default model</option>
                        {p.models.map((m) => (
                          <option key={m.id} value={m.id} className="text-black">
                            {m.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {test && (
                      <div
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-mono-code ${
                          test.ok
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-500/12 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {test.text}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-subtle">
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Default AI Engine</label>
                <select
                  value={draft.defaultProvider}
                  onChange={(e) => setDraft({ ...draft, defaultProvider: e.target.value })}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink"
                >
                  <option value="auto" className="text-black">Auto (best detected)</option>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id} className="text-black">{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Thinking level</label>
                <select
                  value={draft.thinkingEffort}
                  onChange={(e) => setDraft({ ...draft, thinkingEffort: e.target.value as any })}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] text-ink"
                >
                  <option value="low" className="text-black">Low (fastest)</option>
                  <option value="medium" className="text-black">Medium (Recommended)</option>
                  <option value="high" className="text-black">High (slower, deep hooks)</option>
                </select>
                {draft.thinkingEffort === 'high' && (
                  <p className="mt-1 text-[10.5px] text-amber-600 dark:text-amber-300">
                    Medium is recommended — High can take much longer per slideshow without noticeably better hooks.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Ollama / LM Studio URLs</label>
                <div className="flex gap-1.5">
                  <input
                    value={draft.ollamaUrl}
                    onChange={(e) => setDraft({ ...draft, ollamaUrl: e.target.value })}
                    placeholder="http://127.0.0.1:11434"
                    className="w-1/2 rounded-xl border border-subtle bg-transparent px-2 py-2 text-[11.5px] text-ink font-mono-code"
                  />
                  <input
                    value={draft.lmStudioUrl}
                    onChange={(e) => setDraft({ ...draft, lmStudioUrl: e.target.value })}
                    placeholder="http://127.0.0.1:1234"
                    className="w-1/2 rounded-xl border border-subtle bg-transparent px-2 py-2 text-[11.5px] text-ink font-mono-code"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Local MCP Server */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-5 w-5 text-emerald-500" />
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">
                    Local MCP Server · {mcpToolsCount} tools
                  </h2>
                  <p className="text-[12px] text-ink-soft">
                    MCP in two clicks. Paste into Antigravity CLI, Claude Code, Codex, or Cursor so your agent can research, remix, and schedule directly.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.mcpEnabled}
                  onChange={(e) => setDraft({ ...draft, mcpEnabled: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
                Enabled on 127.0.0.1
              </label>
            </div>

            <div className="space-y-2.5">
              {[
                { key: 'agy', label: 'Antigravity CLI (agy)', cmd: agyMcpCmd },
                { key: 'claude', label: 'Claude Code', cmd: claudeMcpCmd },
              ].map((item) => (
                <div key={item.key} className="surface-elevated rounded-xl p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold text-ink-soft">{item.label}</span>
                    <button
                      onClick={() => void copyText(item.key, item.cmd)}
                      className="inline-flex items-center gap-1 rounded-md border border-subtle px-2 py-0.5 text-[11px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      {copiedKey === item.key ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                  </div>
                  <code className="block overflow-x-auto font-mono-code text-[11.5px] text-ink">
                    {item.cmd}
                  </code>
                </div>
              ))}

              <details className="surface-elevated rounded-xl p-3">
                <summary className="cursor-pointer text-[12px] font-medium text-ink-soft">
                  Cursor / Claude Desktop / Any MCP client JSON
                </summary>
                <div className="mt-2 flex justify-end">
                  <button
                    onClick={() => void copyText('json', genericMcpJson)}
                    className="inline-flex items-center gap-1 rounded-md border border-subtle px-2 py-0.5 text-[11px] text-ink cursor-pointer"
                  >
                    <Copy className="h-3 w-3" /> Copy JSON
                  </button>
                </div>
                <pre className="mt-1 overflow-x-auto font-mono-code text-[11px] text-ink">{genericMcpJson}</pre>
              </details>

              <div className="flex items-center justify-between text-[11.5px] text-ink-faint">
                <span>Bearer token protects your local MCP endpoint.</span>
                <button
                  onClick={async () => {
                    const res = await api.rotateMcpToken();
                    setDraft({ ...draft, mcpToken: res.mcpToken });
                    await onRefresh();
                    onNotify('Rotated local MCP bearer token.');
                  }}
                  className="text-ink-soft underline hover:text-ink cursor-pointer"
                >
                  Rotate token
                </button>
              </div>
            </div>
          </section>

          {/* 3. TikTok Content Posting API + Unsplash */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-amber-500" />
              <div>
                <h2 className="text-[16px] font-semibold text-ink">TikTok Content Posting API & Media Keys</h2>
                <p className="text-[12px] text-ink-soft">
                  Works in realistic Local Simulation Mode out of the box. Add your TikTok Developer Client Key & Secret to publish live via OAuth 2.0 PKCE.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">TikTok Client Key</label>
                <input
                  value={draft.tiktokClientKey}
                  onChange={(e) => setDraft({ ...draft, tiktokClientKey: e.target.value })}
                  placeholder="awxxxxxxxxxxxxxx"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] font-mono-code text-ink"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">TikTok Client Secret</label>
                <input
                  type="password"
                  value={draft.tiktokClientSecret}
                  onChange={(e) => setDraft({ ...draft, tiktokClientSecret: e.target.value })}
                  placeholder="••••••••••••••••"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] font-mono-code text-ink"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">OAuth Redirect URI</label>
                <input
                  value={draft.tiktokRedirectUri}
                  onChange={(e) => setDraft({ ...draft, tiktokRedirectUri: e.target.value })}
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12px] font-mono-code text-ink"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-ink-soft mb-1">Unsplash Access Key (optional)</label>
                <input
                  type="password"
                  value={draft.unsplashAccessKey}
                  onChange={(e) => setDraft({ ...draft, unsplashAccessKey: e.target.value })}
                  placeholder="Optional — curated & Openverse work without a key"
                  className="w-full rounded-xl border border-subtle bg-transparent px-3 py-2 text-[12.5px] font-mono-code text-ink"
                />
              </div>
            </div>

            {/* Connected Accounts Management */}
            {accounts.length > 0 && (
              <div className="border-t border-subtle pt-3 space-y-2">
                <div className="text-[12px] font-medium text-ink-soft">Connected TikTok accounts ({accounts.length}/10)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {accounts.map((acc) => (
                    <div key={acc.id} className="surface-elevated rounded-xl px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="text-[13px] font-semibold text-ink">{acc.handle}</div>
                        <div className="text-[11px] text-ink-faint">
                          {acc.mode === 'oauth' ? 'Live TikTok OAuth' : 'Local Simulation'} · {acc.postsToday}/{acc.dailyLimit} posts today
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await api.deleteAccount(acc.id);
                          await onRefresh();
                          onNotify(`Removed ${acc.handle}.`);
                        }}
                        className="rounded p-1.5 text-ink-faint hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 4. Anti-AI-Slop Banned Words */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 text-violet-500" />
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Anti-AI-Slop Banned Words</h2>
                <p className="text-[12px] text-ink-soft">
                  Simple words, real details — automatically blocked during generation and flagged in the editor.
                </p>
              </div>
            </div>
            <textarea
              value={bannedText}
              onChange={(e) => setBannedText(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-subtle bg-transparent p-3 text-[12.5px] text-ink focus:outline-none"
            />
          </section>

          {/* 5. Local-First Data Folder */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FolderOpen className="h-5 w-5 text-sky-500" />
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">Your library lives on your machine</h2>
                  <p className="text-[12px] text-ink-soft">
                    No account. No cloud sync. Images, rendered slide JPEGs, research, and data.json sit in one local folder.
                  </p>
                </div>
              </div>
              <button
                onClick={onOpenFolder}
                className="rounded-lg border border-subtle px-3 py-1.5 text-[12.5px] font-medium text-ink hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                Open in Explorer
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[12px]">
              <div className="surface-elevated rounded-xl p-3">
                <div className="font-mono-code font-medium text-ink">library/</div>
                <div className="text-ink-faint mt-0.5">{workspace.libraryFiles} local photo files</div>
              </div>
              <div className="surface-elevated rounded-xl p-3">
                <div className="font-mono-code font-medium text-ink">renders/</div>
                <div className="text-ink-faint mt-0.5">{workspace.renderFiles} rendered slide JPEGs</div>
              </div>
              <div className="surface-elevated rounded-xl p-3">
                <div className="font-mono-code font-medium text-ink">research/</div>
                <div className="text-ink-faint mt-0.5">{workspace.researchFiles} saved research files</div>
              </div>
              <div className="surface-elevated rounded-xl p-3">
                <div className="font-mono-code font-medium text-ink">data.json</div>
                <div className="text-ink-faint mt-0.5">Posts, briefs & settings</div>
              </div>
            </div>
            <div className="font-mono-code text-[11px] text-ink-faint truncate">{workspace.rootPath}</div>
          </section>
        </div>
      </div>
    </div>
  );
};
