import type {
  AppSettings,
  Blueprint,
  BootstrapPayload,
  ChatThread,
  LibraryItem,
  Product,
  ProviderInfo,
  ResearchItem,
  ScheduledPost,
  Slideshow,
  TikTokAccount,
} from '../types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { error: text };
  }
  if (!res.ok) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export function resolveImageSrc(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('/workspace-files/') || url.startsWith('blob:')) {
    return url;
  }
  if (/^https?:\/\//i.test(url)) {
    return `/api/media/proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  openWorkspaceFolder: () => request<{ ok: boolean; path: string }>('/api/workspace/open', { method: 'POST' }),

  // Providers
  getProviders: () => request<{ providers: ProviderInfo[] }>('/api/providers'),
  testProvider: (provider: string, model?: string) =>
    request<{ ok: boolean; provider: string; latencyMs: number; reply?: string; error?: string }>(
      '/api/providers/test',
      { method: 'POST', body: JSON.stringify({ provider, model }) }
    ),

  // Products
  fetchProductFromUrl: (url: string) =>
    request<{ name: string; url: string; brief: string; iconUrl: string }>('/api/products/from-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  createProduct: (payload: Partial<Product>) =>
    request<Product>('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id: string, payload: Partial<Product>) =>
    request<Product>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id: string) => request<{ ok: boolean }>(`/api/products/${id}`, { method: 'DELETE' }),

  // Blueprints
  importBlueprintUrl: (payload: { url: string; niche?: string; notes?: string; slideTexts?: string[] }) =>
    request<Blueprint>('/api/blueprints/import-url', { method: 'POST', body: JSON.stringify(payload) }),
  toggleFavoriteBlueprint: (id: string) =>
    request<Blueprint>(`/api/blueprints/${id}/favorite`, { method: 'POST' }),
  deleteBlueprint: (id: string) => request<{ ok: boolean }>(`/api/blueprints/${id}`, { method: 'DELETE' }),

  // Research
  addResearch: (payload: {
    tiktokUrl?: string;
    title?: string;
    account?: string;
    niche?: string;
    views?: number;
    likes?: number;
    commentsText?: string;
  }) => request<ResearchItem>('/api/research', { method: 'POST', body: JSON.stringify(payload) }),
  researchToBlueprint: (id: string) =>
    request<Blueprint>(`/api/research/${id}/to-blueprint`, { method: 'POST' }),

  // Slideshows
  generateSlideshow: (payload: {
    prompt?: string;
    productId?: string;
    blueprintId?: string;
    mode?: 'blueprint' | 'close_copy' | 'scratch';
    pictureSource?: string;
    batchCount?: number;
    attachedImages?: string[];
    provider?: string;
    model?: string;
  }) =>
    request<{ slideshows: Slideshow[]; reply: string; providerUsed: string }>('/api/slideshows/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSlideshow: (id: string, payload: Partial<Slideshow>) =>
    request<Slideshow>(`/api/slideshows/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSlideshow: (id: string) => request<{ ok: boolean }>(`/api/slideshows/${id}`, { method: 'DELETE' }),
  cleanSlideshowCopy: (id: string) =>
    request<Slideshow>(`/api/slideshows/${id}/clean-copy`, { method: 'POST' }),
  toggleFavoriteSlideshow: (id: string) =>
    request<{ slideshow: Slideshow; blueprint: Blueprint | null }>(
      `/api/slideshows/${id}/favorite-blueprint`,
      { method: 'POST' }
    ),
  saveRenders: (id: string, images: string[]) =>
    request<{ ok: boolean; dir: string; files: string[] }>(`/api/slideshows/${id}/renders`, {
      method: 'POST',
      body: JSON.stringify({ images }),
    }),

  // Chat
  createChat: (payload: { title?: string; productId?: string }) =>
    request<ChatThread>('/api/chats', { method: 'POST', body: JSON.stringify(payload) }),
  deleteChat: (id: string) => request<{ ok: boolean }>(`/api/chats/${id}`, { method: 'DELETE' }),
  sendChatMessage: (
    chatId: string,
    payload: {
      text: string;
      productId?: string;
      pictureSource?: string;
      attachments?: string[];
      selectedSlideshowId?: string;
      provider?: string;
      model?: string;
    }
  ) =>
    request<{ userMessage: any; assistantMessage: any; slideshow: Slideshow | null }>(
      `/api/chats/${chatId}/messages`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Library & Stock Search
  searchMedia: (q: string) =>
    request<{
      source: string;
      items: {
        id: string;
        title: string;
        url: string;
        thumbUrl: string;
        author: string;
        source: string;
        tags: string[];
      }[];
    }>(`/api/media/search?q=${encodeURIComponent(q)}`),
  uploadLibraryFiles: (files: File[], tags = '') => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    fd.append('tags', tags);
    return request<{ items: LibraryItem[] }>('/api/library/upload', { method: 'POST', body: fd });
  },
  saveStockToLibrary: (items: { url: string; title?: string; source?: string; tags?: string[] }[]) =>
    request<{ items: LibraryItem[] }>('/api/library/save-url', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  deleteLibraryItem: (id: string) => request<{ ok: boolean }>(`/api/library/${id}`, { method: 'DELETE' }),

  // TikTok & Calendar
  startTikTokOAuth: () => request<{ authUrl: string; state: string }>('/api/tiktok/oauth/start'),
  addSimulatedAccount: (payload: { handle: string; displayName?: string; productId?: string }) =>
    request<TikTokAccount>('/api/accounts/simulated', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAccount: (id: string) => request<{ ok: boolean }>(`/api/accounts/${id}`, { method: 'DELETE' }),
  createScheduledPost: (payload: {
    slideshowId: string;
    accountId: string;
    scheduledFor?: string;
    destination: 'inbox' | 'direct';
    privacy: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY';
    title?: string;
    caption?: string;
    postNow?: boolean;
  }) => request<ScheduledPost>('/api/schedule', { method: 'POST', body: JSON.stringify(payload) }),
  updateScheduledPost: (id: string, payload: Partial<ScheduledPost>) =>
    request<ScheduledPost>(`/api/schedule/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteScheduledPost: (id: string) => request<{ ok: boolean }>(`/api/schedule/${id}`, { method: 'DELETE' }),
  publishPostNow: (id: string) =>
    request<ScheduledPost>(`/api/schedule/${id}/publish-now`, { method: 'POST' }),
  spreadWeek: (payload: {
    accountId?: string;
    destination?: 'inbox' | 'direct';
    privacy?: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY';
  }) => request<{ created: ScheduledPost[] }>('/api/schedule/spread-week', { method: 'POST', body: JSON.stringify(payload) }),

  // Settings
  updateSettings: (payload: Partial<AppSettings>) =>
    request<AppSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  rotateMcpToken: () => request<{ mcpToken: string }>('/api/settings/rotate-mcp-token', { method: 'POST' }),
};
