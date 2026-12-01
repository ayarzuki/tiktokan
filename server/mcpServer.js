import { loadData, updateData, uid } from './store.js';
import { detectBannedWords, cleanBannedWords } from './bannedWords.js';
import { generateSlideshowWithAI } from './aiEngines.js';
import { searchStockPhotos } from './mediaService.js';
import { publishScheduledPost } from './tiktokService.js';

export const MCP_TOOLS = [
  {
    name: 'list_products',
    description: 'List all apps/products configured in Slideshow Studio with their briefs, niches, and Pinterest keywords.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_product',
    description: 'Create a new product/app profile for TikTok slideshow marketing.',
    inputSchema: {
      type: 'object',
      required: ['name', 'brief'],
      properties: {
        name: { type: 'string' },
        url: { type: 'string' },
        niche: { type: 'string' },
        brief: { type: 'string' },
      },
    },
  },
  {
    name: 'list_blueprints',
    description: 'List curated and user-saved viral TikTok slideshow blueprints, optionally filtered by niche or query.',
    inputSchema: {
      type: 'object',
      properties: {
        niche: { type: 'string' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'search_research',
    description: 'Search viral TikTok research posts, winning hook breakdowns, and top comment audience demand.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        niche: { type: 'string' },
      },
    },
  },
  {
    name: 'list_slideshows',
    description: 'List all slideshows in your local workspace.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_slideshow',
    description: 'Read a slideshow including all slides, text blocks, caption, and status.',
    inputSchema: {
      type: 'object',
      required: ['slideshowId'],
      properties: { slideshowId: { type: 'string' } },
    },
  },
  {
    name: 'create_slideshow',
    description: 'Generate a new TikTok slideshow for a product (optionally remixed from a viral blueprint) with anti-slop guard.',
    inputSchema: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: { type: 'string' },
        productId: { type: 'string' },
        blueprintId: { type: 'string' },
        mode: { type: 'string', enum: ['blueprint', 'close_copy', 'scratch'] },
      },
    },
  },
  {
    name: 'update_slide_text',
    description: 'Update the text on a specific slide block inside an existing slideshow.',
    inputSchema: {
      type: 'object',
      required: ['slideshowId', 'slideIndex', 'text'],
      properties: {
        slideshowId: { type: 'string' },
        slideIndex: { type: 'number', description: '0-based slide index' },
        blockIndex: { type: 'number', description: '0-based text block index (default 0)' },
        text: { type: 'string' },
      },
    },
  },
  {
    name: 'check_banned_words',
    description: 'Scan text or a slideshow against the anti-AI-slop banned words list.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        slideshowId: { type: 'string' },
      },
    },
  },
  {
    name: 'clean_slideshow_copy',
    description: 'Strip all banned AI filler phrases from every slide and caption of a slideshow.',
    inputSchema: {
      type: 'object',
      required: ['slideshowId'],
      properties: { slideshowId: { type: 'string' } },
    },
  },
  {
    name: 'search_stock_photos',
    description: 'Search Unsplash / Openverse / Curated aesthetic photos for slides.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: { query: { type: 'string' } },
    },
  },
  {
    name: 'list_accounts',
    description: 'List connected TikTok accounts and remaining daily posting quotas.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_calendar',
    description: 'List all scheduled, draft-sent, and live posts on the content calendar.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'schedule_post',
    description: 'Schedule a slideshow to a connected TikTok account (defaults to TikTok Inbox Drafts unless destination="direct").',
    inputSchema: {
      type: 'object',
      required: ['slideshowId', 'accountId', 'scheduledFor'],
      properties: {
        slideshowId: { type: 'string' },
        accountId: { type: 'string' },
        scheduledFor: { type: 'string', description: 'ISO 8601 datetime string' },
        destination: { type: 'string', enum: ['inbox', 'direct'] },
        privacy: { type: 'string', enum: ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] },
        caption: { type: 'string' },
      },
    },
  },
  {
    name: 'post_now',
    description: 'Immediately send a slideshow to TikTok Inbox Drafts (default) or post live.',
    inputSchema: {
      type: 'object',
      required: ['slideshowId', 'accountId'],
      properties: {
        slideshowId: { type: 'string' },
        accountId: { type: 'string' },
        destination: { type: 'string', enum: ['inbox', 'direct'] },
        privacy: { type: 'string', enum: ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] },
      },
    },
  },
];

async function executeMcpTool(name, args = {}) {
  const data = loadData();

  switch (name) {
    case 'list_products':
      return data.products;

    case 'create_product': {
      return updateData((d) => {
        const prod = {
          id: uid('prod'),
          name: args.name,
          url: args.url || '',
          niche: args.niche || 'Other',
          brief: args.brief || '',
          iconUrl: '',
          mentionMode: 'both',
          pinterestKeywords: [],
          screenshots: [],
          createdAt: new Date().toISOString(),
        };
        d.products.unshift(prod);
        return prod;
      });
    }

    case 'list_blueprints': {
      let list = data.blueprints;
      if (args.niche) list = list.filter((b) => b.niche.toLowerCase().includes(args.niche.toLowerCase()));
      if (args.query) {
        const q = args.query.toLowerCase();
        list = list.filter((b) => `${b.title} ${b.hook} ${b.account} ${b.niche}`.toLowerCase().includes(q));
      }
      return list.map((b) => ({
        id: b.id,
        title: b.title,
        hook: b.hook,
        account: b.account,
        niche: b.niche,
        views: b.views,
        multiplier: b.multiplier,
        slideCount: b.slides.length,
        formatNotes: b.formatNotes,
      }));
    }

    case 'search_research': {
      let list = data.research;
      if (args.niche) list = list.filter((r) => r.niche.toLowerCase().includes(args.niche.toLowerCase()));
      if (args.query) {
        const q = args.query.toLowerCase();
        list = list.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
      }
      return list;
    }

    case 'list_slideshows':
      return data.slideshows.map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        productId: s.productId,
        slideCount: s.slides.length,
        updatedAt: s.updatedAt,
      }));

    case 'get_slideshow': {
      const found = data.slideshows.find((s) => s.id === args.slideshowId);
      if (!found) throw new Error('Slideshow not found');
      return found;
    }

    case 'create_slideshow': {
      const product = data.products.find((p) => p.id === args.productId) || data.products[0] || null;
      const blueprint = data.blueprints.find((b) => b.id === args.blueprintId) || null;
      const gen = await generateSlideshowWithAI({
        prompt: args.prompt,
        product,
        blueprint,
        mode: args.mode || 'blueprint',
        library: data.library,
        settings: data.settings,
        requestedProvider: 'builtin', // avoid recursive CLI deadlock when an external agent calls MCP
      });
      const created = updateData((d) => {
        const ss = {
          id: uid('ss'),
          title: gen.title,
          caption: gen.caption,
          productId: product?.id || '',
          blueprintId: blueprint?.id || '',
          niche: product?.niche || blueprint?.niche || 'Other',
          status: 'draft',
          aspectRatio: blueprint?.aspectRatio || '3:4',
          mentionMode: product?.mentionMode || 'both',
          isFavorite: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          slides: gen.slides,
        };
        d.slideshows.unshift(ss);
        return ss;
      });
      return created;
    }

    case 'update_slide_text': {
      return updateData((d) => {
        const ss = d.slideshows.find((s) => s.id === args.slideshowId);
        if (!ss) throw new Error('Slideshow not found');
        const sl = ss.slides[args.slideIndex];
        if (!sl) throw new Error('Slide index out of bounds');
        const bIdx = args.blockIndex ?? 0;
        if (!sl.blocks[bIdx]) throw new Error('Text block index out of bounds');
        sl.blocks[bIdx].text = args.text;
        ss.updatedAt = new Date().toISOString();
        return sl;
      });
    }

    case 'check_banned_words': {
      let text = args.text || '';
      if (args.slideshowId) {
        const ss = data.slideshows.find((s) => s.id === args.slideshowId);
        if (!ss) throw new Error('Slideshow not found');
        text = [ss.title, ss.caption, ...ss.slides.flatMap((s) => s.blocks.map((b) => b.text))].join('\n');
      }
      const hits = detectBannedWords(text, data.settings.bannedWords);
      return { hitCount: hits.length, hits };
    }

    case 'clean_slideshow_copy': {
      return updateData((d) => {
        const ss = d.slideshows.find((s) => s.id === args.slideshowId);
        if (!ss) throw new Error('Slideshow not found');
        ss.title = cleanBannedWords(ss.title, d.settings.bannedWords);
        ss.caption = cleanBannedWords(ss.caption, d.settings.bannedWords);
        for (const sl of ss.slides) {
          for (const b of sl.blocks) {
            b.text = cleanBannedWords(b.text, d.settings.bannedWords);
          }
        }
        ss.updatedAt = new Date().toISOString();
        return ss;
      });
    }

    case 'search_stock_photos':
      return await searchStockPhotos(args.query, data.settings.unsplashAccessKey);

    case 'list_accounts':
      return data.accounts.map(({ accessToken, refreshToken, ...safe }) => safe);

    case 'list_calendar':
      return data.scheduledPosts;

    case 'schedule_post': {
      const ss = data.slideshows.find((s) => s.id === args.slideshowId);
      if (!ss) throw new Error('Slideshow not found');
      const created = updateData((d) => {
        const post = {
          id: uid('post'),
          slideshowId: ss.id,
          accountId: args.accountId,
          title: ss.title,
          caption: args.caption || ss.caption,
          scheduledFor: args.scheduledFor,
          destination: args.destination || 'inbox',
          privacy: args.privacy || 'PUBLIC_TO_EVERYONE',
          status: 'scheduled',
          logs: [{ time: new Date().toISOString(), level: 'info', message: 'Scheduled via MCP tool.' }],
          publishId: '',
          createdAt: new Date().toISOString(),
        };
        d.scheduledPosts.push(post);
        const sObj = d.slideshows.find((x) => x.id === ss.id);
        if (sObj) sObj.status = 'scheduled';
        return post;
      });
      return created;
    }

    case 'post_now': {
      const ss = data.slideshows.find((s) => s.id === args.slideshowId);
      if (!ss) throw new Error('Slideshow not found');
      const created = updateData((d) => {
        const post = {
          id: uid('post'),
          slideshowId: ss.id,
          accountId: args.accountId,
          title: ss.title,
          caption: ss.caption,
          scheduledFor: new Date().toISOString(),
          destination: args.destination || 'inbox',
          privacy: args.privacy || 'PUBLIC_TO_EVERYONE',
          status: 'scheduled',
          logs: [{ time: new Date().toISOString(), level: 'info', message: 'Triggered Post Now via MCP tool.' }],
          publishId: '',
          createdAt: new Date().toISOString(),
        };
        d.scheduledPosts.push(post);
        return post;
      });
      return await publishScheduledPost(created.id);
    }

    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }
}

export async function handleMcpRequest(req, res) {
  const data = loadData();
  if (!data.settings?.mcpEnabled) {
    return res.status(403).json({
      jsonrpc: '2.0',
      id: req.body?.id ?? null,
      error: { code: -32001, message: 'Local MCP server is disabled in Settings.' },
    });
  }

  const auth = req.headers.authorization || '';
  const expected = `Bearer ${data.settings.mcpToken}`;
  if (auth !== expected) {
    return res.status(401).json({
      jsonrpc: '2.0',
      id: req.body?.id ?? null,
      error: { code: -32002, message: 'Unauthorized. Pass Authorization: Bearer <mcpToken> from Settings.' },
    });
  }

  const { jsonrpc = '2.0', id = null, method, params = {} } = req.body || {};

  try {
    if (method === 'initialize') {
      return res.json({
        jsonrpc,
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'slideshow-studio-mcp', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      });
    }

    if (method === 'notifications/initialized') {
      return res.status(204).end();
    }

    if (method === 'tools/list') {
      return res.json({
        jsonrpc,
        id,
        result: { tools: MCP_TOOLS },
      });
    }

    if (method === 'tools/call') {
      const output = await executeMcpTool(params.name, params.arguments || {});
      return res.json({
        jsonrpc,
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        },
      });
    }

    return res.status(400).json({
      jsonrpc,
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    return res.json({
      jsonrpc,
      id,
      result: {
        isError: true,
        content: [{ type: 'text', text: `Error: ${err.message}` }],
      },
    });
  }
}
