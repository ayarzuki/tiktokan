import React, { useCallback, useEffect, useState } from 'react';
import { HelpCircle, Loader2, X } from 'lucide-react';
import type { BootstrapPayload, NavSection, ProviderInfo, Slideshow } from './types';
import { api } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { SlideshowsView } from './components/SlideshowsView';
import { SlideEditor } from './components/SlideEditor';
import { BlueprintsView } from './components/BlueprintsView';
import { ResearchView } from './components/ResearchView';
import { LibraryView } from './components/LibraryView';
import { ProductsView } from './components/ProductsView';
import { CalendarView } from './components/CalendarView';
import { SettingsView } from './components/SettingsView';
import { NewSlideshowModal } from './components/NewSlideshowModal';

const NAV_ORDER: NavSection[] = [
  'chat',
  'slideshows',
  'blueprints',
  'research',
  'library',
  'products',
  'calendar',
  'settings',
];

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [activeSection, setActiveSection] = useState<NavSection>('chat');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [editingSlideshowId, setEditingSlideshowId] = useState<string | null>(null);
  const [isGeneratingCount, setIsGeneratingCount] = useState(0);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newModalBlueprintId, setNewModalBlueprintId] = useState('');
  const [newModalPrompt, setNewModalPrompt] = useState('');
  const [newModalMode, setNewModalMode] = useState<'blueprint' | 'close_copy' | 'scratch'>('blueprint');

  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshBootstrap = useCallback(async () => {
    const payload = await api.bootstrap();
    setData(payload);
    setActiveChatId((prev) => prev || payload.chats[0]?.id || null);
    document.documentElement.classList.toggle('dark', payload.settings.theme === 'dark');
  }, []);

  const refreshProviders = useCallback(async () => {
    try {
      const res = await api.getProviders();
      setProviders(res.providers);
    } catch {}
  }, []);

  useEffect(() => {
    refreshBootstrap().catch((err) => setBootError(err.message));
    void refreshProviders();

    // Listen for TikTok OAuth popup success message
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'TIKTOK_CONNECTED') {
        void refreshBootstrap();
        notify('Connected TikTok account via OAuth!');
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [refreshBootstrap, refreshProviders, notify]);

  // Global keyboard shortcuts (Ctrl+1..8 sections, Ctrl+T new chat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        setEditingSlideshowId(null);
        setActiveSection(NAV_ORDER[Number(e.key) - 1]);
      } else if (e.key.toLowerCase() === 't' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        void handleNewChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data]);

  const handleNewChat = async () => {
    const created = await api.createChat({
      title: 'New chat',
      productId: data?.products[0]?.id || '',
    });
    await refreshBootstrap();
    setActiveChatId(created.id);
    setEditingSlideshowId(null);
    setActiveSection('chat');
  };

  const handleDeleteChat = async (id: string) => {
    await api.deleteChat(id);
    await refreshBootstrap();
    if (activeChatId === id) {
      const remaining = data?.chats.filter((c) => c.id !== id) || [];
      setActiveChatId(remaining[0]?.id || null);
    }
  };

  const handleToggleTheme = async () => {
    if (!data) return;
    const next = data.settings.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    await api.updateSettings({ theme: next });
    await refreshBootstrap();
  };

  const handleOpenWorkspaceFolder = async () => {
    try {
      const res = await api.openWorkspaceFolder();
      notify(`Opened local folder: ${res.path}`);
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleSendChatMessage = async (payload: {
    chatId: string;
    text: string;
    productId: string;
    pictureSource: string;
    attachments: string[];
    selectedSlideshowId: string;
    provider: string;
    model: string;
  }) => {
    setIsGeneratingCount((c) => c + 1);
    try {
      await api.sendChatMessage(payload.chatId, payload);
      await refreshBootstrap();
    } catch (err: any) {
      notify(`Chat error: ${err.message}`);
    } finally {
      setIsGeneratingCount((c) => Math.max(0, c - 1));
    }
  };

  const handleGenerateSlideshow = async (payload: {
    prompt: string;
    productId: string;
    blueprintId: string;
    mode: 'blueprint' | 'close_copy' | 'scratch';
    pictureSource: string;
    batchCount: number;
    provider: string;
  }) => {
    setIsGeneratingCount((c) => c + payload.batchCount);
    setEditingSlideshowId(null);
    setActiveSection('slideshows');
    notify(`Generating ${payload.batchCount} slideshow${payload.batchCount > 1 ? 's' : ''} in background…`);
    try {
      const res = await api.generateSlideshow(payload);
      await refreshBootstrap();
      notify(`Created ${res.slideshows.length} slideshow${res.slideshows.length > 1 ? 's' : ''} (${res.providerUsed})!`);
      if (res.slideshows.length === 1) {
        setEditingSlideshowId(res.slideshows[0].id);
      }
    } catch (err: any) {
      notify(`Generation failed: ${err.message}`);
    } finally {
      setIsGeneratingCount((c) => Math.max(0, c - payload.batchCount));
    }
  };

  const handleSaveSlideshow = useCallback(
    async (updated: Slideshow) => {
      await api.updateSlideshow(updated.id, updated);
      await refreshBootstrap();
    },
    [refreshBootstrap]
  );

  if (bootError) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-3">
        <h1 className="font-editorial text-2xl font-medium text-ink">Unable to connect to local server</h1>
        <p className="text-[13px] text-ink-soft max-w-md">{bootError}</p>
        <button
          onClick={() => {
            setBootError(null);
            refreshBootstrap().catch((e) => setBootError(e.message));
          }}
          className="btn-primary rounded-lg px-4 py-2 text-[13px] font-medium cursor-pointer"
        >
          Retry connection
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-ink-soft">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-[13px]">Loading local workspace…</span>
      </div>
    );
  }

  const editingSlideshow = editingSlideshowId
    ? data.slideshows.find((s) => s.id === editingSlideshowId) || null
    : null;
  const activeChat = data.chats.find((c) => c.id === activeChatId) || data.chats[0] || null;
  const scheduledUpcoming = data.scheduledPosts.filter((p) => p.status === 'scheduled').length;

  return (
    <div className="flex h-full w-full overflow-hidden">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setEditingSlideshowId(null);
          setActiveSection(sec);
        }}
        chats={data.chats}
        activeChatId={activeChat?.id || null}
        onSelectChat={(id) => {
          setEditingSlideshowId(null);
          setActiveChatId(id);
        }}
        onNewChat={() => void handleNewChat()}
        onDeleteChat={(id) => void handleDeleteChat(id)}
        onOpenNewSlideshow={() => {
          setNewModalBlueprintId('');
          setNewModalPrompt('');
          setNewModalMode('blueprint');
          setNewModalOpen(true);
        }}
        onOpenWorkspaceFolder={() => void handleOpenWorkspaceFolder()}
        theme={data.settings.theme}
        onToggleTheme={() => void handleToggleTheme()}
        onOpenHelp={() => setHelpOpen(true)}
        isGeneratingCount={isGeneratingCount}
        slideshowsCount={data.slideshows.length}
        scheduledCount={scheduledUpcoming}
        accounts={data.accounts}
        mcpEnabled={data.settings.mcpEnabled}
      />

      <main className="flex-1 min-w-0 h-full overflow-hidden">
        {editingSlideshow ? (
          <SlideEditor
            key={editingSlideshow.id}
            slideshow={editingSlideshow}
            products={data.products}
            library={data.library}
            accounts={data.accounts}
            bannedWords={data.settings.bannedWords}
            onBack={() => setEditingSlideshowId(null)}
            onSaveSlideshow={handleSaveSlideshow}
            onPostCreated={() => void refreshBootstrap()}
            onNotify={notify}
          />
        ) : activeSection === 'chat' ? (
          <ChatView
            chat={activeChat}
            products={data.products}
            slideshows={data.slideshows}
            research={data.research}
            providers={providers}
            defaultProvider={data.settings.defaultProvider}
            onSendMessage={handleSendChatMessage}
            onOpenEditor={(id) => setEditingSlideshowId(id)}
            onGoToCalendar={() => setActiveSection('calendar')}
            onMakeBlueprintFromResearch={async (resId) => {
              await api.researchToBlueprint(resId);
              await refreshBootstrap();
              notify('Saved research post into your Blueprints!');
            }}
            onNotify={notify}
          />
        ) : activeSection === 'slideshows' ? (
          <SlideshowsView
            slideshows={data.slideshows}
            products={data.products}
            isGeneratingCount={isGeneratingCount}
            onOpenEditor={(id) => setEditingSlideshowId(id)}
            onOpenNewSlideshow={() => {
              setNewModalBlueprintId('');
              setNewModalPrompt('');
              setNewModalMode('blueprint');
              setNewModalOpen(true);
            }}
            onToggleFavorite={async (id) => {
              const res = await api.toggleFavoriteSlideshow(id);
              await refreshBootstrap();
              notify(
                res.blueprint
                  ? 'Hearted! Format saved into Blueprints → Yours.'
                  : 'Removed from favorites.'
              );
            }}
            onDelete={async (id) => {
              await api.deleteSlideshow(id);
              await refreshBootstrap();
              notify('Deleted slideshow.');
            }}
            onNotify={notify}
          />
        ) : activeSection === 'blueprints' ? (
          <BlueprintsView
            blueprints={data.blueprints}
            niches={data.niches}
            onRemixBlueprint={(bpId, mode) => {
              setNewModalBlueprintId(bpId);
              setNewModalPrompt('');
              setNewModalMode(mode);
              setNewModalOpen(true);
            }}
            onToggleFavorite={async (id) => {
              await api.toggleFavoriteBlueprint(id);
              await refreshBootstrap();
            }}
            onImportUrl={async (payload) => {
              await api.importBlueprintUrl(payload);
              await refreshBootstrap();
              notify('Imported TikTok blueprint into Blueprints → Yours!');
            }}
            onDelete={async (id) => {
              await api.deleteBlueprint(id);
              await refreshBootstrap();
              notify('Deleted blueprint.');
            }}
          />
        ) : activeSection === 'research' ? (
          <ResearchView
            research={data.research}
            niches={data.niches}
            onMakeBlueprint={async (id) => {
              await api.researchToBlueprint(id);
              await refreshBootstrap();
              notify('Added viral format to Blueprints → Yours!');
            }}
            onTurnIntoSlideshow={(prompt, bpId) => {
              setNewModalBlueprintId(bpId || '');
              setNewModalPrompt(prompt);
              setNewModalMode(bpId ? 'blueprint' : 'scratch');
              setNewModalOpen(true);
            }}
            onAddResearch={async (payload) => {
              await api.addResearch(payload);
              await refreshBootstrap();
              notify('Saved TikTok research to workspace-data/research.');
            }}
          />
        ) : activeSection === 'library' ? (
          <LibraryView
            library={data.library}
            products={data.products}
            onRefresh={refreshBootstrap}
            onOpenFolder={() => void handleOpenWorkspaceFolder()}
            onNotify={notify}
          />
        ) : activeSection === 'products' ? (
          <ProductsView
            products={data.products}
            niches={data.niches}
            onRefresh={refreshBootstrap}
            onNotify={notify}
          />
        ) : activeSection === 'calendar' ? (
          <CalendarView
            slideshows={data.slideshows}
            products={data.products}
            accounts={data.accounts}
            scheduledPosts={data.scheduledPosts}
            onRefresh={refreshBootstrap}
            onOpenEditor={(id) => setEditingSlideshowId(id)}
            onNotify={notify}
          />
        ) : (
          <SettingsView
            settings={data.settings}
            providers={providers}
            accounts={data.accounts}
            workspace={data.workspace}
            mcpEndpoint={data.mcpEndpoint}
            mcpToolsCount={data.mcpToolsCount}
            onRefresh={refreshBootstrap}
            onRefreshProviders={refreshProviders}
            onOpenFolder={() => void handleOpenWorkspaceFolder()}
            onNotify={notify}
          />
        )}
      </main>

      {/* Global New Slideshow Modal */}
      <NewSlideshowModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        products={data.products}
        blueprints={data.blueprints}
        providers={providers}
        initialBlueprintId={newModalBlueprintId}
        initialPrompt={newModalPrompt}
        initialMode={newModalMode}
        onGenerate={handleGenerateSlideshow}
      />

      {/* Quick Tour / Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-sky-500" />
                <h3 className="font-editorial text-xl font-medium text-ink">How Slideshow Studio works</h3>
              </div>
              <button onClick={() => setHelpOpen(false)} className="rounded p-1 text-ink-faint hover:text-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px] text-ink-soft leading-relaxed">
              <p><strong className="text-ink">1. Ask your agent:</strong> Chat with Antigravity CLI (<code className="font-mono-code">agy</code>), Claude Code, Codex, Ollama, LM Studio, or the instant local engine. Drop or paste photos right into chat.</p>
              <p><strong className="text-ink">2. Study what works:</strong> Inspect viral TikTok hooks, performance multipliers, and top comment demand in <strong>Research</strong>, then convert winners into reusable <strong>Blueprints</strong>.</p>
              <p><strong className="text-ink">3. Edit like TikTok:</strong> Drag text, double-click to edit inline, resize wrap width & scale, compare Original vs Remake, strip AI filler words, and export sharp 1080px JPEGs / ZIP.</p>
              <p><strong className="text-ink">4. Plan your posts:</strong> Drag drafts onto the <strong>Calendar</strong> (or Spread across the week), connect real TikTok OAuth in <strong>Settings</strong>, or control the whole app from your CLI via the built-in <strong>Local MCP Server</strong>.</p>
              <div className="rounded-xl surface-elevated p-3 text-[12px] font-mono-code text-ink">
                Ctrl+1..8 Switch tabs · Ctrl+T New chat · Ctrl+Z / Ctrl+Shift+Z Undo/Redo in editor
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#181715] text-white dark:bg-[#f3f2ef] dark:text-[#161617] px-4 py-2.5 text-[13px] font-medium shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
