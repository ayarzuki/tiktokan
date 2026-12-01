import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import {
  DATA_DIR,
  LIBRARY_DIR,
  RENDERS_DIR,
  ROOT_DIR,
  ensureWorkspaceDirs,
  getWorkspaceSummary,
  loadData,
  uid,
  updateData,
} from './store.js';
import { NICHES, STOCK_COLLECTIONS } from './seed.js';
import { detectProviders, generateSlideshowWithAI, runRawPrompt } from './aiEngines.js';
import { fetchTikTokOembed, fetchUrlMetadata, proxyAndCacheImage, searchStockPhotos } from './mediaService.js';
import {
  completeTikTokOAuth,
  publishScheduledPost,
  startSchedulerWorker,
  startTikTokOAuth,
} from './tiktokService.js';
import { handleMcpRequest, MCP_TOOLS } from './mcpServer.js';
import { cleanBannedWords, detectBannedWords } from './bannedWords.js';

const PORT = Number(process.env.PORT || 41741);

ensureWorkspaceDirs();
loadData();
startSchedulerWorker();

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Static local workspace files (library photos, rendered slide JPEGs, research assets)
app.use(
  '/workspace-files',
  express.static(DATA_DIR, {
    setHeaders: (res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-cache');
    },
  })
);

// Multer storage for local Library uploads
const libraryUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureWorkspaceDirs();
      cb(null, LIBRARY_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '.jpg') || '.jpg';
      cb(null, `${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function sanitizeAccount(acc) {
  const { accessToken, refreshToken, ...safe } = acc;
  return {
    ...safe,
    hasToken: Boolean(accessToken),
  };
}

// ---------- BOOTSTRAP & WORKSPACE ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, port: PORT, mcpTools: MCP_TOOLS.length });
});

app.get('/api/bootstrap', (_req, res) => {
  const data = loadData();
  res.json({
    ...data,
    accounts: data.accounts.map(sanitizeAccount),
    niches: NICHES,
    workspace: getWorkspaceSummary(),
    mcpToolsCount: MCP_TOOLS.length,
    mcpEndpoint: `http://127.0.0.1:${PORT}/mcp`,
  });
});

app.post('/api/workspace/open', (_req, res) => {
  ensureWorkspaceDirs();
  try {
    if (process.platform === 'win32') {
      spawn('explorer.exe', [DATA_DIR], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [DATA_DIR], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [DATA_DIR], { detached: true, stdio: 'ignore' }).unref();
    }
    res.json({ ok: true, path: DATA_DIR });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- AI PROVIDERS ----------
app.get('/api/providers', async (_req, res) => {
  const data = loadData();
  const providers = await detectProviders(data.settings);
  res.json({ providers });
});

app.post('/api/providers/test', async (req, res) => {
  const { provider, model } = req.body || {};
  const data = loadData();
  const started = Date.now();
  try {
    if (provider === 'builtin') {
      return res.json({
        ok: true,
        provider: 'builtin',
        latencyMs: 4,
        reply: 'Built-in Local Engine is ready (instant offline generation).',
      });
    }
    const reply = await runRawPrompt({
      provider,
      model,
      effort: 'low',
      settings: data.settings,
      prompt: 'Reply with exactly: Slideshow Studio connected.',
    });
    res.json({
      ok: true,
      provider,
      latencyMs: Date.now() - started,
      reply: reply.slice(0, 200),
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      provider,
      latencyMs: Date.now() - started,
      error: err.message,
    });
  }
});

// ---------- PRODUCTS ----------
app.post('/api/products/from-url', async (req, res) => {
  try {
    const meta = await fetchUrlMetadata(req.body?.url);
    res.json(meta);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/products', (req, res) => {
  const { name, url, niche, brief, iconUrl, mentionMode, pinterestKeywords, screenshots } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Product name is required' });
  const created = updateData((d) => {
    const product = {
      id: uid('prod'),
      name: name.trim(),
      url: (url || '').trim(),
      niche: niche || 'Other',
      brief: (brief || '').trim(),
      iconUrl: iconUrl || '',
      mentionMode: mentionMode || (iconUrl ? 'both' : 'name'),
      pinterestKeywords: Array.isArray(pinterestKeywords) ? pinterestKeywords : [],
      screenshots: Array.isArray(screenshots) ? screenshots : [],
      createdAt: new Date().toISOString(),
    };
    d.products.unshift(product);
    return product;
  });
  res.json(created);
});

app.put('/api/products/:id', (req, res) => {
  const updated = updateData((d) => {
    const prod = d.products.find((p) => p.id === req.params.id);
    if (!prod) return null;
    const fields = ['name', 'url', 'niche', 'brief', 'iconUrl', 'mentionMode', 'pinterestKeywords', 'screenshots'];
    for (const f of fields) {
      if (req.body[f] !== undefined) prod[f] = req.body[f];
    }
    return prod;
  });
  if (!updated) return res.status(404).json({ error: 'Product not found' });
  res.json(updated);
});

app.delete('/api/products/:id', (req, res) => {
  updateData((d) => {
    d.products = d.products.filter((p) => p.id !== req.params.id);
  });
  res.json({ ok: true });
});

// ---------- BLUEPRINTS ----------
app.post('/api/blueprints/import-url', async (req, res) => {
  try {
    const { url, niche, notes, slideTexts } = req.body || {};
    const meta = await fetchTikTokOembed(url);
    const lines = Array.isArray(slideTexts) && slideTexts.length
      ? slideTexts
      : [meta.title, '1. First concrete point from this viral format', '2. Second concrete point with real specifics', '3. Simple closing takeaway'];

    const created = updateData((d) => {
      const bp = {
        id: uid('bp'),
        title: meta.title.slice(0, 72),
        hook: lines[0] || meta.title,
        account: meta.account || '@imported',
        niche: niche || 'Other',
        views: 0,
        likes: 0,
        saves: 0,
        comments: 0,
        multiplier: 'Yours',
        totalPatternViews: 'Imported',
        isYours: true,
        isFavorite: true,
        sourceUrl: url || '',
        formatNotes: notes || 'Imported from TikTok link.',
        aspectRatio: '3:4',
        slides: lines.map((txt, idx) => ({
          id: uid('bps'),
          imageUrl: idx === 0 && meta.thumbnailUrl ? meta.thumbnailUrl : STOCK_COLLECTIONS[idx % STOCK_COLLECTIONS.length].url,
          originalImageUrl: idx === 0 && meta.thumbnailUrl ? meta.thumbnailUrl : STOCK_COLLECTIONS[idx % STOCK_COLLECTIONS.length].url,
          fallbackGradient: STOCK_COLLECTIONS[idx % STOCK_COLLECTIONS.length].fallbackGradient,
          darken: 0.36,
          isPlugSlide: false,
          plainPaper: false,
          paperBg: '#f6f3ec',
          blocks: [
            {
              id: uid('tb'),
              text: String(txt).trim(),
              x: 50,
              y: idx === 0 ? 36 : 44,
              width: 82,
              fontSize: idx === 0 ? 50 : 38,
              fontFamily: 'Inter',
              style: 'outline',
              color: '#ffffff',
              bgColor: '#161616',
              align: 'center',
              fontWeight: 700,
            },
          ],
        })),
      };
      d.blueprints.unshift(bp);
      return bp;
    });

    res.json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/blueprints/:id/favorite', (req, res) => {
  const updated = updateData((d) => {
    const bp = d.blueprints.find((b) => b.id === req.params.id);
    if (!bp) return null;
    bp.isFavorite = !bp.isFavorite;
    if (bp.isFavorite) bp.isYours = true;
    return bp;
  });
  if (!updated) return res.status(404).json({ error: 'Blueprint not found' });
  res.json(updated);
});

app.delete('/api/blueprints/:id', (req, res) => {
  updateData((d) => {
    d.blueprints = d.blueprints.filter((b) => b.id !== req.params.id);
  });
  res.json({ ok: true });
});

// ---------- RESEARCH ----------
app.post('/api/research', async (req, res) => {
  try {
    const { tiktokUrl, title, account, niche, views, likes, commentsText } = req.body || {};
    let resolvedTitle = (title || '').trim();
    let resolvedAccount = (account || '').trim();
    let coverImage = STOCK_COLLECTIONS[0].url;

    if (tiktokUrl && !resolvedTitle) {
      const oembed = await fetchTikTokOembed(tiktokUrl);
      resolvedTitle = oembed.title;
      resolvedAccount = resolvedAccount || oembed.account;
      if (oembed.thumbnailUrl) coverImage = oembed.thumbnailUrl;
    }

    const words = (resolvedTitle || 'How to build better daily habits').split(/\s+/).filter(Boolean);
    const parsedComments = (commentsText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, i) => ({ user: `viewer_${i + 1}`, text, likes: Math.max(40, 620 - i * 110) }));

    const created = updateData((d) => {
      const item = {
        id: uid('res'),
        title: resolvedTitle || 'Saved TikTok Research',
        account: resolvedAccount || '@creator',
        niche: niche || 'Other',
        tiktokUrl: tiktokUrl || '',
        views: Number(views) || 120000,
        likes: Number(likes) || 14500,
        saves: Math.round((Number(likes) || 14500) * 1.15),
        commentsCount: parsedComments.length * 18 || 140,
        slideCount: 5,
        coverImage,
        fallbackGradient: ['#232730', '#4f5869'],
        blueprintId: '',
        hookAnalysis: {
          wordCount: words.length,
          patternLabel: `${niche || 'Custom'} · ${words.length} words`,
          multiplier: '3×',
          patternViews: `${Math.round((Number(views) || 120000) / 1000)}K`,
          note: 'Saved locally to workspace-data/research',
          slots: [
            { label: 'Hook', options: [words.slice(0, 3).join(' ')] },
            { label: 'Promise', options: [words.slice(3).join(' ') || 'daily habit'] },
          ],
        },
        topComments: parsedComments.length
          ? parsedComments
          : [{ user: 'reader_1', text: 'part 2 please!!', likes: 340 }],
        demandInsight: {
          keyword: 'part 2',
          mentions: 34,
          summary: 'Viewers are asking for a step-by-step follow-up carousel.',
          suggestedPrompt: `Remake "${resolvedTitle || 'this viral hook'}" as a clear step-by-step slideshow`,
        },
      };
      d.research.unshift(item);
      // Persist JSON snapshot inside workspace-data/research/ just like slideshow.sh
      fs.writeFileSync(
        path.join(DATA_DIR, 'research', `${item.id}.json`),
        JSON.stringify(item, null, 2),
        'utf8'
      );
      return item;
    });

    res.json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/research/:id/to-blueprint', (req, res) => {
  const data = loadData();
  const item = data.research.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Research item not found' });

  const bp = updateData((d) => {
    const existing = item.blueprintId && d.blueprints.find((b) => b.id === item.blueprintId);
    if (existing) {
      existing.isYours = true;
      existing.isFavorite = true;
      return existing;
    }
    const created = {
      id: uid('bp'),
      title: item.title,
      hook: item.title,
      account: item.account,
      niche: item.niche,
      views: item.views,
      likes: item.likes,
      saves: item.saves,
      comments: item.commentsCount,
      multiplier: item.hookAnalysis?.multiplier || '3×',
      totalPatternViews: item.hookAnalysis?.patternViews || '',
      isYours: true,
      isFavorite: true,
      formatNotes: item.hookAnalysis?.patternLabel || 'Converted from Research.',
      aspectRatio: '3:4',
      slides: [
        {
          id: uid('bps'),
          imageUrl: item.coverImage || STOCK_COLLECTIONS[0].url,
          originalImageUrl: item.coverImage || STOCK_COLLECTIONS[0].url,
          fallbackGradient: item.fallbackGradient || ['#222', '#444'],
          darken: 0.35,
          isPlugSlide: false,
          plainPaper: false,
          paperBg: '#f6f3ec',
          blocks: [
            {
              id: uid('tb'),
              text: item.title,
              x: 50,
              y: 36,
              width: 84,
              fontSize: 50,
              fontFamily: 'Inter',
              style: 'outline',
              color: '#ffffff',
              bgColor: '#161616',
              align: 'center',
              fontWeight: 700,
            },
          ],
        },
        ...[1, 2, 3].map((n) => ({
          id: uid('bps'),
          imageUrl: STOCK_COLLECTIONS[n % STOCK_COLLECTIONS.length].url,
          originalImageUrl: STOCK_COLLECTIONS[n % STOCK_COLLECTIONS.length].url,
          fallbackGradient: STOCK_COLLECTIONS[n % STOCK_COLLECTIONS.length].fallbackGradient,
          darken: 0.45,
          isPlugSlide: false,
          plainPaper: false,
          paperBg: '#f6f3ec',
          blocks: [
            {
              id: uid('tb'),
              text: `${n}. Key point adapted from ${item.account}'s winning structure`,
              x: 50,
              y: 46,
              width: 82,
              fontSize: 38,
              fontFamily: 'Inter',
              style: 'outline',
              color: '#ffffff',
              bgColor: '#161616',
              align: 'center',
              fontWeight: 700,
            },
          ],
        })),
      ],
    };
    d.blueprints.unshift(created);
    const r = d.research.find((x) => x.id === item.id);
    if (r) r.blueprintId = created.id;
    return created;
  });

  res.json(bp);
});

// ---------- SLIDESHOWS ----------
app.post('/api/slideshows/generate', async (req, res) => {
  try {
    const {
      prompt = '',
      productId = '',
      blueprintId = '',
      mode = 'blueprint',
      pictureSource = 'stock',
      batchCount = 1,
      attachedImages = [],
      provider,
      model,
    } = req.body || {};

    const data = loadData();
    const product = data.products.find((p) => p.id === productId) || data.products[0] || null;
    const blueprint = data.blueprints.find((b) => b.id === blueprintId) || null;
    const count = Math.min(Math.max(Number(batchCount) || 1, 1), 5);

    const createdSlideshows = [];
    for (let i = 0; i < count; i++) {
      const effectivePrompt =
        count > 1
          ? `${prompt || blueprint?.title || product?.niche || 'viral carousel'} (variation ${i + 1} of ${count}, fresh angle)`
          : prompt || blueprint?.title || `Helpful TikTok slideshow for ${product?.name || 'my app'}`;

      const gen = await generateSlideshowWithAI({
        prompt: effectivePrompt,
        product,
        blueprint,
        mode,
        pictureSource,
        attachedImages,
        library: data.library,
        settings: data.settings,
        requestedProvider: provider,
        requestedModel: model,
      });

      const saved = updateData((d) => {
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
          providerUsed: gen.providerUsed,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          slides: gen.slides,
        };
        d.slideshows.unshift(ss);
        return ss;
      });
      createdSlideshows.push({ slideshow: saved, reply: gen.reply, providerUsed: gen.providerUsed });
    }

    res.json({
      slideshows: createdSlideshows.map((x) => x.slideshow),
      reply: createdSlideshows[0]?.reply || '',
      providerUsed: createdSlideshows[0]?.providerUsed || 'builtin',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/slideshows/:id', (req, res) => {
  const updated = updateData((d) => {
    const ss = d.slideshows.find((s) => s.id === req.params.id);
    if (!ss) return null;
    const allowed = ['title', 'caption', 'productId', 'aspectRatio', 'mentionMode', 'slides', 'status', 'isFavorite'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) ss[key] = req.body[key];
    }
    ss.updatedAt = new Date().toISOString();
    return ss;
  });
  if (!updated) return res.status(404).json({ error: 'Slideshow not found' });
  res.json(updated);
});

app.delete('/api/slideshows/:id', (req, res) => {
  updateData((d) => {
    d.slideshows = d.slideshows.filter((s) => s.id !== req.params.id);
    d.scheduledPosts = d.scheduledPosts.filter((p) => p.slideshowId !== req.params.id);
  });
  res.json({ ok: true });
});

app.post('/api/slideshows/:id/clean-copy', (req, res) => {
  const updated = updateData((d) => {
    const ss = d.slideshows.find((s) => s.id === req.params.id);
    if (!ss) return null;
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
  if (!updated) return res.status(404).json({ error: 'Slideshow not found' });
  res.json(updated);
});

app.post('/api/slideshows/:id/favorite-blueprint', (req, res) => {
  const result = updateData((d) => {
    const ss = d.slideshows.find((s) => s.id === req.params.id);
    if (!ss) return null;
    ss.isFavorite = !ss.isFavorite;
    let blueprint = null;
    if (ss.isFavorite) {
      blueprint = {
        id: uid('bp'),
        title: ss.title,
        hook: ss.slides[0]?.blocks?.[0]?.text || ss.title,
        account: '@you',
        niche: ss.niche || 'Other',
        views: 0,
        likes: 0,
        saves: 0,
        comments: 0,
        multiplier: 'Saved',
        totalPatternViews: 'Yours',
        isYours: true,
        isFavorite: true,
        formatNotes: `Saved from your slideshow "${ss.title}".`,
        aspectRatio: ss.aspectRatio || '3:4',
        slides: JSON.parse(JSON.stringify(ss.slides)),
      };
      d.blueprints.unshift(blueprint);
    }
    return { slideshow: ss, blueprint };
  });
  if (!result) return res.status(404).json({ error: 'Slideshow not found' });
  res.json(result);
});

// Save rendered WYSIWYG JPEG data URLs straight into workspace-data/renders/<slideshowId>/
app.post('/api/slideshows/:id/renders', (req, res) => {
  const { images = [] } = req.body || {};
  if (!Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ error: 'No rendered images provided' });
  }
  const targetDir = path.join(RENDERS_DIR, req.params.id);
  fs.mkdirSync(targetDir, { recursive: true });
  const savedPaths = [];
  images.forEach((dataUrl, idx) => {
    const match = String(dataUrl).match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
    if (!match) return;
    const ext = match[1].toLowerCase() === 'png' ? 'png' : 'jpg';
    const fileName = `slide-${String(idx + 1).padStart(2, '0')}.${ext}`;
    const fullPath = path.join(targetDir, fileName);
    fs.writeFileSync(fullPath, Buffer.from(match[2], 'base64'));
    savedPaths.push(`/workspace-files/renders/${req.params.id}/${fileName}`);
  });
  res.json({ ok: true, dir: targetDir, files: savedPaths, workspace: getWorkspaceSummary() });
});

// ---------- CHAT WORKSPACE ----------
app.post('/api/chats', (req, res) => {
  const { title = 'New chat', productId = '' } = req.body || {};
  const chat = updateData((d) => {
    const c = {
      id: uid('chat'),
      title,
      productId: productId || d.products[0]?.id || '',
      waitingForUser: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    d.chats.unshift(c);
    return c;
  });
  res.json(chat);
});

app.delete('/api/chats/:id', (req, res) => {
  updateData((d) => {
    d.chats = d.chats.filter((c) => c.id !== req.params.id);
  });
  res.json({ ok: true });
});

app.post('/api/chats/:id/messages', async (req, res) => {
  try {
    const {
      text = '',
      productId = '',
      pictureSource = 'stock',
      attachments = [],
      selectedSlideshowId = '',
      provider,
      model,
    } = req.body || {};

    if (!text.trim()) return res.status(400).json({ error: 'Message text is required' });

    const data = loadData();
    const chat = data.chats.find((c) => c.id === req.params.id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const userMsg = {
      id: uid('msg'),
      role: 'user',
      text: text.trim(),
      attachments,
      pictureSource,
      selectedSlideshowId,
      createdAt: new Date().toISOString(),
    };

    updateData((d) => {
      const c = d.chats.find((x) => x.id === req.params.id);
      if (!c) return;
      c.messages.push(userMsg);
      if (c.messages.length === 1 || c.title === 'New chat') {
        c.title = text.trim().slice(0, 34);
      }
      if (productId) c.productId = productId;
      c.updatedAt = new Date().toISOString();
    });

    const latest = loadData();
    const product = latest.products.find((p) => p.id === (productId || chat.productId)) || latest.products[0] || null;
    const isResearchQuery = /\b(research|find viral|what works|hooks|study|trending|viral in)\b/i.test(text) && !/\b(make|create|write|remake|build|generate)\b/i.test(text);

    if (isResearchQuery) {
      const terms = text.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      let matches = latest.research.filter((r) => {
        const hay = `${r.title} ${r.niche} ${r.account} ${r.demandInsight?.summary || ''}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      });
      if (matches.length === 0) matches = latest.research.slice(0, 3);

      const assistantMsg = {
        id: uid('msg'),
        role: 'assistant',
        provider: provider || 'local',
        text: `Found **${matches.length} high-performing slideshows** matching your niche research. Click **Make into a blueprint** on any result below, or ask me to remake one for **${product?.name || 'your app'}**.`,
        researchIds: matches.map((m) => m.id),
        createdAt: new Date().toISOString(),
      };

      updateData((d) => {
        const c = d.chats.find((x) => x.id === req.params.id);
        if (c) {
          c.messages.push(assistantMsg);
          c.waitingForUser = true;
          c.updatedAt = new Date().toISOString();
        }
      });

      return res.json({ userMessage: userMsg, assistantMessage: assistantMsg, slideshow: null });
    }

    // Match relevant blueprint (or selected slideshow as base!)
    let blueprint = null;
    if (selectedSlideshowId) {
      const baseSs = latest.slideshows.find((s) => s.id === selectedSlideshowId);
      if (baseSs) {
        blueprint = {
          id: baseSs.blueprintId || baseSs.id,
          title: baseSs.title,
          hook: baseSs.slides[0]?.blocks?.[0]?.text || baseSs.title,
          account: '@selected',
          niche: baseSs.niche,
          views: 0,
          formatNotes: 'Remake of the slideshow selected in chat.',
          aspectRatio: baseSs.aspectRatio,
          slides: baseSs.slides,
        };
      }
    }
    if (!blueprint && product) {
      blueprint = latest.blueprints.find((b) => b.niche === product.niche) || null;
    }

    const gen = await generateSlideshowWithAI({
      prompt: text,
      product,
      blueprint,
      mode: selectedSlideshowId ? 'close_copy' : 'blueprint',
      pictureSource,
      attachedImages: attachments,
      library: latest.library,
      settings: latest.settings,
      requestedProvider: provider,
      requestedModel: model,
    });

    const newSlideshow = updateData((d) => {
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
        providerUsed: gen.providerUsed,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        slides: gen.slides,
      };
      d.slideshows.unshift(ss);
      return ss;
    });

    const assistantMsg = {
      id: uid('msg'),
      role: 'assistant',
      provider: gen.providerUsed,
      text: gen.reply,
      slideshowId: newSlideshow.id,
      createdAt: new Date().toISOString(),
    };

    updateData((d) => {
      const c = d.chats.find((x) => x.id === req.params.id);
      if (c) {
        c.messages.push(assistantMsg);
        c.waitingForUser = false;
        c.updatedAt = new Date().toISOString();
      }
    });

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      slideshow: newSlideshow,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- MEDIA & LIBRARY ----------
app.get('/api/media/search', async (req, res) => {
  const data = loadData();
  const q = String(req.query.q || '');
  const result = await searchStockPhotos(q, data.settings.unsplashAccessKey);
  res.json(result);
});

app.get('/api/media/proxy', async (req, res) => {
  const targetUrl = String(req.query.url || '');
  if (!targetUrl) return res.status(400).send('Missing url');
  try {
    const { buffer, contentType } = await proxyAndCacheImage(targetUrl);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (err) {
    res.status(502).send(err.message);
  }
});

app.post('/api/library/upload', libraryUpload.array('files', 20), (req, res) => {
  const files = req.files || [];
  const tags = String(req.body?.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const created = updateData((d) => {
    const added = [];
    for (const f of files) {
      const item = {
        id: uid('lib'),
        name: f.originalname.replace(/\.[^.]+$/, ''),
        url: `/workspace-files/library/${f.filename}`,
        source: 'local',
        tags: tags.length ? tags : ['uploaded'],
        createdAt: new Date().toISOString(),
      };
      d.library.unshift(item);
      added.push(item);
    }
    return added;
  });

  res.json({ items: created, workspace: getWorkspaceSummary() });
});

app.post('/api/library/save-url', (req, res) => {
  const { items = [] } = req.body || {};
  const created = updateData((d) => {
    const added = [];
    for (const it of items) {
      if (!it.url) continue;
      if (d.library.some((x) => x.url === it.url)) continue;
      const entry = {
        id: uid('lib'),
        name: it.title || 'Saved photo',
        url: it.url,
        source: it.source || 'stock',
        tags: it.tags || [],
        createdAt: new Date().toISOString(),
      };
      d.library.unshift(entry);
      added.push(entry);
    }
    return added;
  });
  res.json({ items: created });
});

app.delete('/api/library/:id', (req, res) => {
  updateData((d) => {
    const target = d.library.find((x) => x.id === req.params.id);
    if (target?.url?.startsWith('/workspace-files/library/')) {
      const filePath = path.join(LIBRARY_DIR, path.basename(target.url));
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {}
      }
    }
    d.library = d.library.filter((x) => x.id !== req.params.id);
  });
  res.json({ ok: true, workspace: getWorkspaceSummary() });
});

// ---------- TIKTOK OAUTH, ACCOUNTS & SCHEDULER ----------
app.get('/api/tiktok/oauth/start', (_req, res) => {
  try {
    const result = startTikTokOAuth();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/tiktok/oauth/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  if (error) {
    return res.status(400).send(`<h2>TikTok OAuth declined</h2><p>${error_description || error}</p>`);
  }
  try {
    const acc = await completeTikTokOAuth({ code: String(code || ''), state: String(state || '') });
    res.send(`<!doctype html><html><body style="font-family:system-ui;padding:40px;max-width:480px;margin:auto">
      <h2>Connected ${acc.handle}</h2>
      <p>Your TikTok account is now saved locally in Slideshow Studio. You can close this window and return to the app.</p>
      <script>if (window.opener) { window.opener.postMessage({ type: 'TIKTOK_CONNECTED' }, '*'); setTimeout(() => window.close(), 1200); }</script>
    </body></html>`);
  } catch (err) {
    res.status(400).send(`<h2>Connection failed</h2><p>${err.message}</p>`);
  }
});

app.post('/api/accounts/simulated', (req, res) => {
  const { handle, displayName, productId } = req.body || {};
  const data = loadData();
  if (data.accounts.length >= 10) {
    return res.status(400).json({ error: 'Account limit reached (10 connected accounts).' });
  }
  const cleanHandle = (handle || '@new.account').trim().startsWith('@')
    ? (handle || '@new.account').trim()
    : `@${(handle || 'new.account').trim()}`;

  const created = updateData((d) => {
    const acc = {
      id: uid('acc'),
      handle: cleanHandle,
      displayName: (displayName || cleanHandle.replace('@', '')).trim(),
      productId: productId || d.products[0]?.id || '',
      mode: 'simulated',
      avatarUrl: '',
      dailyLimit: 5,
      postsToday: 0,
      connectedAt: new Date().toISOString(),
      accessToken: '',
      refreshToken: '',
      openId: '',
    };
    d.accounts.push(acc);
    return acc;
  });
  res.json(sanitizeAccount(created));
});

app.delete('/api/accounts/:id', (req, res) => {
  updateData((d) => {
    d.accounts = d.accounts.filter((a) => a.id !== req.params.id);
  });
  res.json({ ok: true });
});

app.post('/api/schedule', async (req, res) => {
  try {
    const {
      slideshowId,
      accountId,
      scheduledFor,
      destination = 'inbox',
      privacy = 'PUBLIC_TO_EVERYONE',
      title,
      caption,
      postNow = false,
    } = req.body || {};

    const data = loadData();
    const ss = data.slideshows.find((s) => s.id === slideshowId);
    if (!ss) return res.status(404).json({ error: 'Slideshow not found' });
    const acc = data.accounts.find((a) => a.id === accountId) || data.accounts[0];
    if (!acc) return res.status(400).json({ error: 'Connect or add a TikTok account first.' });

    const created = updateData((d) => {
      const post = {
        id: uid('post'),
        slideshowId: ss.id,
        accountId: acc.id,
        title: title || ss.title,
        caption: caption !== undefined ? caption : ss.caption,
        scheduledFor: postNow ? new Date().toISOString() : scheduledFor || new Date(Date.now() + 3600 * 1000).toISOString(),
        destination,
        privacy,
        status: 'scheduled',
        logs: [
          {
            time: new Date().toISOString(),
            level: 'info',
            message: postNow
              ? `Starting immediate ${destination === 'direct' ? 'direct feed post' : 'TikTok inbox draft'} to ${acc.handle}...`
              : `Scheduled for ${new Date(scheduledFor).toLocaleString()} on ${acc.handle} (${destination === 'direct' ? 'Direct feed' : 'TikTok Inbox Draft'}).`,
          },
        ],
        publishId: '',
        createdAt: new Date().toISOString(),
      };
      d.scheduledPosts.push(post);
      const sRef = d.slideshows.find((x) => x.id === ss.id);
      if (sRef && !postNow) sRef.status = 'scheduled';
      return post;
    });

    if (postNow) {
      const published = await publishScheduledPost(created.id);
      return res.json(published);
    }

    res.json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/schedule/:id', (req, res) => {
  const updated = updateData((d) => {
    const post = d.scheduledPosts.find((p) => p.id === req.params.id);
    if (!post) return null;
    for (const key of ['scheduledFor', 'destination', 'privacy', 'accountId', 'title', 'caption', 'status']) {
      if (req.body[key] !== undefined) post[key] = req.body[key];
    }
    return post;
  });
  if (!updated) return res.status(404).json({ error: 'Scheduled post not found' });
  res.json(updated);
});

app.delete('/api/schedule/:id', (req, res) => {
  updateData((d) => {
    const target = d.scheduledPosts.find((p) => p.id === req.params.id);
    d.scheduledPosts = d.scheduledPosts.filter((p) => p.id !== req.params.id);
    if (target) {
      const stillScheduled = d.scheduledPosts.some((p) => p.slideshowId === target.slideshowId && p.status === 'scheduled');
      const ss = d.slideshows.find((s) => s.id === target.slideshowId);
      if (ss && ss.status === 'scheduled' && !stillScheduled) ss.status = 'draft';
    }
  });
  res.json({ ok: true });
});

app.post('/api/schedule/:id/publish-now', async (req, res) => {
  try {
    const result = await publishScheduledPost(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/schedule/spread-week', (req, res) => {
  const { accountId, destination = 'inbox', privacy = 'PUBLIC_TO_EVERYONE' } = req.body || {};
  const result = updateData((d) => {
    const scheduledIds = new Set(d.scheduledPosts.filter((p) => p.status === 'scheduled').map((p) => p.slideshowId));
    const drafts = d.slideshows.filter((s) => s.status === 'draft' && !scheduledIds.has(s.id));
    const acc = d.accounts.find((a) => a.id === accountId) || d.accounts[0];
    if (!acc || drafts.length === 0) return [];

    const created = [];
    const base = new Date();
    const primeHours = [18, 19, 12, 20, 17, 11, 19];
    drafts.forEach((ss, idx) => {
      const dayOffset = idx + 1;
      const dt = new Date(base);
      dt.setDate(dt.getDate() + dayOffset);
      dt.setHours(primeHours[idx % primeHours.length], 30, 0, 0);
      const post = {
        id: uid('post'),
        slideshowId: ss.id,
        accountId: acc.id,
        title: ss.title,
        caption: ss.caption,
        scheduledFor: dt.toISOString(),
        destination,
        privacy,
        status: 'scheduled',
        logs: [{ time: new Date().toISOString(), level: 'info', message: `Auto-spread onto week calendar for ${dt.toLocaleString()}.` }],
        publishId: '',
        createdAt: new Date().toISOString(),
      };
      d.scheduledPosts.push(post);
      ss.status = 'scheduled';
      created.push(post);
    });
    return created;
  });
  res.json({ created: result });
});

// ---------- SETTINGS & BANNED WORDS ----------
app.put('/api/settings', (req, res) => {
  const updated = updateData((d) => {
    d.settings = {
      ...d.settings,
      ...req.body,
      providerModels: {
        ...(d.settings.providerModels || {}),
        ...(req.body?.providerModels || {}),
      },
    };
    return d.settings;
  });
  res.json(updated);
});

app.post('/api/settings/rotate-mcp-token', (_req, res) => {
  const updated = updateData((d) => {
    d.settings.mcpToken = `ss_${crypto.randomBytes(16).toString('hex')}`;
    return d.settings;
  });
  res.json({ mcpToken: updated.mcpToken });
});

app.post('/api/banned-words/check', (req, res) => {
  const data = loadData();
  const hits = detectBannedWords(req.body?.text || '', data.settings.bannedWords);
  res.json({ hits, count: hits.length });
});

// ---------- LOCAL MCP SERVER ----------
app.post('/mcp', handleMcpRequest);

// Serve production Vite build when running `npm start`
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/mcp') || req.path.startsWith('/workspace-files')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  slideshow studio server listening on http://127.0.0.1:${PORT}`);
  console.log(`  Local workspace folder : ${DATA_DIR}`);
  console.log(`  Local MCP endpoint     : http://127.0.0.1:${PORT}/mcp (${MCP_TOOLS.length} tools)\n`);
});
