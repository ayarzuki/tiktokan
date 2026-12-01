export type NavSection =
  | 'chat'
  | 'slideshows'
  | 'blueprints'
  | 'research'
  | 'library'
  | 'products'
  | 'calendar'
  | 'settings';

export type TextStyleType = 'outline' | 'shadow' | 'plain' | 'pill';
export type BrandMentionMode = 'both' | 'name' | 'logo' | 'none';
export type AspectRatioType = '3:4' | '9:16';

export interface TextBlock {
  id: string;
  text: string;
  x: number; // 0-100 (%)
  y: number; // 0-100 (%)
  width: number; // 20-96 (%)
  fontSize: number; // px relative to 1080px canvas width
  fontFamily: string;
  style: TextStyleType;
  color: string;
  bgColor: string;
  align: 'left' | 'center' | 'right';
  fontWeight: number;
}

export interface Slide {
  id: string;
  imageUrl: string;
  originalImageUrl?: string;
  fallbackGradient?: [string, string];
  darken: number; // 0..0.72
  isPlugSlide?: boolean;
  plainPaper?: boolean;
  paperBg?: string;
  blocks: TextBlock[];
}

export interface Product {
  id: string;
  name: string;
  url: string;
  niche: string;
  brief: string;
  iconUrl: string;
  mentionMode: BrandMentionMode;
  pinterestKeywords: string[];
  screenshots: string[];
  createdAt: string;
}

export interface Blueprint {
  id: string;
  title: string;
  hook: string;
  account: string;
  niche: string;
  views: number;
  likes: number;
  saves: number;
  comments: number;
  multiplier: string;
  totalPatternViews: string;
  isYours: boolean;
  isFavorite: boolean;
  sourceUrl?: string;
  formatNotes: string;
  aspectRatio: AspectRatioType;
  slides: Slide[];
}

export interface ResearchComment {
  user: string;
  text: string;
  likes: number;
}

export interface ResearchItem {
  id: string;
  title: string;
  account: string;
  niche: string;
  tiktokUrl: string;
  views: number;
  likes: number;
  saves: number;
  commentsCount: number;
  slideCount: number;
  coverImage: string;
  fallbackGradient?: [string, string];
  blueprintId?: string;
  hookAnalysis: {
    wordCount: number;
    patternLabel: string;
    multiplier: string;
    patternViews: string;
    note: string;
    slots: { label: string; options: string[] }[];
  };
  topComments: ResearchComment[];
  demandInsight: {
    keyword: string;
    mentions: number;
    summary: string;
    suggestedPrompt: string;
  };
}

export interface Slideshow {
  id: string;
  title: string;
  caption: string;
  productId: string;
  blueprintId?: string;
  niche: string;
  status: 'draft' | 'scheduled' | 'sent_to_drafts' | 'posted';
  aspectRatio: AspectRatioType;
  mentionMode: BrandMentionMode;
  isFavorite: boolean;
  providerUsed?: string;
  createdAt: string;
  updatedAt: string;
  slides: Slide[];
}

export interface LibraryItem {
  id: string;
  name: string;
  url: string;
  source: string;
  tags: string[];
  createdAt: string;
}

export interface TikTokAccount {
  id: string;
  handle: string;
  displayName: string;
  productId: string;
  mode: 'simulated' | 'oauth';
  avatarUrl: string;
  dailyLimit: number;
  postsToday: number;
  connectedAt: string;
  hasToken?: boolean;
}

export interface PostLog {
  time: string;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface ScheduledPost {
  id: string;
  slideshowId: string;
  accountId: string;
  title: string;
  caption: string;
  scheduledFor: string;
  destination: 'inbox' | 'direct';
  privacy: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY';
  status: 'scheduled' | 'publishing' | 'posted' | 'sent_to_drafts' | 'failed';
  logs: PostLog[];
  publishId?: string;
  publishedAt?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  attachments?: string[];
  pictureSource?: string;
  slideshowId?: string;
  researchIds?: string[];
  createdAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  productId: string;
  waitingForUser?: boolean;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ProviderInfo {
  id: string;
  name: string;
  command: string;
  kind: 'cli' | 'local-http' | 'builtin';
  installed: boolean;
  available: boolean;
  path: string;
  note: string;
  models: { id: string; label: string }[];
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultProvider: string;
  providerModels: Record<string, string>;
  thinkingEffort: 'low' | 'medium' | 'high';
  ollamaUrl: string;
  lmStudioUrl: string;
  unsplashAccessKey: string;
  bannedWords: string[];
  tiktokClientKey: string;
  tiktokClientSecret: string;
  tiktokRedirectUri: string;
  mcpEnabled: boolean;
  mcpToken: string;
}

export interface WorkspaceSummary {
  rootPath: string;
  libraryPath: string;
  rendersPath: string;
  researchPath: string;
  dataFilePath: string;
  libraryFiles: number;
  renderFiles: number;
  researchFiles: number;
}

export interface BootstrapPayload {
  products: Product[];
  blueprints: Blueprint[];
  research: ResearchItem[];
  slideshows: Slideshow[];
  library: LibraryItem[];
  accounts: TikTokAccount[];
  scheduledPosts: ScheduledPost[];
  chats: ChatThread[];
  settings: AppSettings;
  niches: string[];
  workspace: WorkspaceSummary;
  mcpToolsCount: number;
  mcpEndpoint: string;
}
