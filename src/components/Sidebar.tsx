import React from 'react';
import {
  Calendar,
  Compass,
  Film,
  FolderOpen,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Moon,
  Package,
  Plus,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react';
import type { ChatThread, NavSection, TikTokAccount } from '../types';

interface Props {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  chats: ChatThread[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
  onOpenNewSlideshow: () => void;
  onOpenWorkspaceFolder: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  isGeneratingCount: number;
  slideshowsCount: number;
  scheduledCount: number;
  accounts: TikTokAccount[];
  mcpEnabled: boolean;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }>; shortcut: string }[] = [
  { id: 'chat', label: 'Chat', icon: MessageSquare, shortcut: '1' },
  { id: 'slideshows', label: 'Slideshows', icon: Layers, shortcut: '2' },
  { id: 'blueprints', label: 'Blueprints', icon: LayoutGrid, shortcut: '3' },
  { id: 'research', label: 'Research', icon: Compass, shortcut: '4' },
  { id: 'library', label: 'Library', icon: ImageIcon, shortcut: '5' },
  { id: 'products', label: 'Products', icon: Package, shortcut: '6' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, shortcut: '7' },
  { id: 'settings', label: 'Settings', icon: Settings, shortcut: '8' },
];

export const Sidebar: React.FC<Props> = ({
  activeSection,
  onSelectSection,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onOpenNewSlideshow,
  onOpenWorkspaceFolder,
  theme,
  onToggleTheme,
  onOpenHelp,
  isGeneratingCount,
  slideshowsCount,
  scheduledCount,
  accounts,
  mcpEnabled,
}) => {
  const hasRealOauth = accounts.some((a) => a.mode === 'oauth');

  return (
    <aside
      className="relative flex h-full w-[248px] shrink-0 flex-col border-r border-subtle select-none"
      style={{ background: 'var(--bg-sidebar)' }}
    >
      {/* Subtle sky tint at top of sidebar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: 'var(--sky-top)' }}
      />

      {/* Brand Header */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#181715] text-white shadow-sm overflow-hidden">
            <div
              className="absolute inset-0 opacity-60"
              style={{
                background: 'radial-gradient(circle at 80% 20%, #fb923c 0%, transparent 55%)',
              }}
            />
            <Film className="relative h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-editorial text-[19px] font-medium tracking-tight text-ink leading-none">
                slideshow
              </span>
              <span className="rounded bg-black/5 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-ink-soft">
                local
              </span>
            </div>
            <p className="text-[11px] text-ink-faint leading-tight mt-0.5">TikTok studio</p>
          </div>
        </div>
        <button
          onClick={onOpenHelp}
          title="Quick guide & shortcuts"
          className="rounded-md p-1.5 text-ink-faint hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink transition"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="relative z-10 px-3 pb-2.5">
        <button
          onClick={onOpenNewSlideshow}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium shadow-xs transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New slideshow
        </button>
      </div>

      {/* Navigation */}
      <nav className="relative z-10 px-2.5 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectSection(item.id)}
              className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition cursor-pointer ${
                active
                  ? 'bg-black/8 dark:bg-white/12 text-ink'
                  : 'text-ink-soft hover:bg-black/4 dark:hover:bg-white/6 hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0 opacity-80" />
                <span>{item.label}</span>
              </span>
              <span className="flex items-center gap-1.5">
                {item.id === 'slideshows' && isGeneratingCount > 0 && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" />
                )}
                {item.id === 'slideshows' && slideshowsCount > 0 && isGeneratingCount === 0 && (
                  <span className="text-[11px] text-ink-faint tabular-nums">{slideshowsCount}</span>
                )}
                {item.id === 'calendar' && scheduledCount > 0 && (
                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {scheduledCount}
                  </span>
                )}
                {item.id === 'settings' && !hasRealOauth && (
                  <span
                    title="TikTok API in local simulation mode — add OAuth credentials in Settings to publish live"
                    className="h-2 w-2 rounded-full bg-amber-500"
                  />
                )}
                <span className="hidden group-hover:inline text-[10px] text-ink-faint font-mono-code">
                  ^{item.shortcut}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Chats List */}
      <div className="relative z-10 mt-4 flex-1 overflow-y-auto px-2.5">
        <div className="flex items-center justify-between px-2 pb-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">
            Chats
          </span>
          <button
            onClick={onNewChat}
            title="New chat (Ctrl+T)"
            className="rounded p-1 text-ink-faint hover:bg-black/5 dark:hover:bg-white/10 hover:text-ink transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-0.5">
          {chats.map((chat) => {
            const isSelected = activeSection === 'chat' && activeChatId === chat.id;
            return (
              <div
                key={chat.id}
                onClick={() => {
                  onSelectChat(chat.id);
                  onSelectSection('chat');
                }}
                className={`group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] transition cursor-pointer ${
                  isSelected
                    ? 'bg-black/8 dark:bg-white/12 text-ink font-medium'
                    : 'text-ink-soft hover:bg-black/4 dark:hover:bg-white/6 hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  {chat.waitingForUser ? (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" title="Waiting for your reply" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-transparent" />
                  )}
                  <span className="truncate">{chat.title}</span>
                </span>
                {chats.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteChat(chat.id);
                    }}
                    title="Delete chat"
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-ink-faint hover:text-red-500 transition"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Background Status + Footer */}
      <div className="relative z-10 border-t border-subtle p-2.5 space-y-2">
        {isGeneratingCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-sky-500/10 px-2.5 py-2 text-[12px] text-sky-700 dark:text-sky-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="truncate">
              Making {isGeneratingCount} slideshow{isGeneratingCount > 1 ? 's' : ''}…
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-1">
          <button
            onClick={onOpenWorkspaceFolder}
            title="Open local workspace-data folder"
            className="flex flex-1 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] text-ink-soft hover:bg-black/5 dark:hover:bg-white/8 hover:text-ink transition cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Local folder</span>
          </button>

          <button
            onClick={() => onSelectSection('settings')}
            title={mcpEnabled ? 'Local MCP Server active on :41741/mcp' : 'MCP Server disabled'}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-ink-soft hover:bg-black/5 dark:hover:bg-white/8 transition cursor-pointer"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${mcpEnabled ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
            MCP
          </button>

          <button
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-black/5 dark:hover:bg-white/8 hover:text-ink transition cursor-pointer"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
