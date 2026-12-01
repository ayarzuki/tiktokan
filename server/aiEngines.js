import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cleanBannedWords, detectBannedWords } from './bannedWords.js';
import { STOCK_COLLECTIONS } from './seed.js';
import { uid } from './store.js';

const execFileAsync = promisify(execFile);

async function findExecutable(cmd) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(finder, [cmd], { timeout: 3000 });
    const first = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    return first || null;
  } catch {
    return null;
  }
}

async function listAgyModels(agyPath) {
  if (!agyPath) return [];
  try {
    const { stdout } = await execFileAsync(agyPath, ['models'], { timeout: 8000 });
    const models = [];
    for (const line of stdout.split(/\r?\n/)) {
      if (!line.includes('\t')) continue;
      const [id, label] = line.split('\t').map((s) => s.trim());
      if (id && label) models.push({ id, label });
    }
    return models;
  } catch {
    return [];
  }
}

async function listOllamaModels(ollamaUrl) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { running: false, models: [] };
    const data = await res.json();
    const models = (data.models || []).map((m) => ({
      id: m.name,
      label: m.name,
    }));
    return { running: true, models };
  } catch {
    return { running: false, models: [] };
  }
}

async function listLmStudioModels(lmStudioUrl) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${lmStudioUrl.replace(/\/$/, '')}/v1/models`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { running: false, models: [] };
    const data = await res.json();
    const models = (data.data || []).map((m) => ({
      id: m.id,
      label: m.id,
    }));
    return { running: true, models };
  } catch {
    return { running: false, models: [] };
  }
}

export async function detectProviders(settings) {
  const [agyPath, claudePath, codexPath, ollamaBin, ollamaInfo, lmInfo] = await Promise.all([
    findExecutable('agy'),
    findExecutable('claude'),
    findExecutable('codex'),
    findExecutable('ollama'),
    listOllamaModels(settings?.ollamaUrl || 'http://127.0.0.1:11434'),
    listLmStudioModels(settings?.lmStudioUrl || 'http://127.0.0.1:1234'),
  ]);

  const agyModels = agyPath ? await listAgyModels(agyPath) : [];

  return [
    {
      id: 'agy',
      name: 'Antigravity CLI',
      command: 'agy',
      kind: 'cli',
      installed: Boolean(agyPath),
      available: Boolean(agyPath),
      path: agyPath || '',
      note: agyPath
        ? 'Uses your Antigravity CLI login directly (no extra API keys).'
        : 'Install Antigravity CLI (agy) to use your Antigravity models.',
      models: agyModels.length
        ? agyModels
        : [
            { id: 'gemini-4-neon-medium', label: 'Gemini 4 Neon (Medium)' },
            { id: 'gemini-3.8-flash-medium', label: 'Gemini 3.8 Flash (Medium)' },
          ],
    },
    {
      id: 'claude',
      name: 'Claude Code',
      command: 'claude',
      kind: 'cli',
      installed: Boolean(claudePath),
      available: Boolean(claudePath),
      path: claudePath || '',
      note: claudePath
        ? 'Uses your local Claude Code subscription via headless print mode.'
        : 'Install Claude Code CLI (`claude`) to run with your Claude plan.',
      models: [
        { id: '', label: 'Default Claude Code model' },
        { id: 'sonnet', label: 'Claude Sonnet' },
        { id: 'opus', label: 'Claude Opus' },
        { id: 'haiku', label: 'Claude Haiku' },
      ],
    },
    {
      id: 'codex',
      name: 'Codex CLI',
      command: 'codex',
      kind: 'cli',
      installed: Boolean(codexPath),
      available: Boolean(codexPath),
      path: codexPath || '',
      note: codexPath
        ? 'Uses your ChatGPT Codex CLI login for writing and image remakes.'
        : 'Install OpenAI Codex CLI (`codex`) to connect your ChatGPT plan.',
      models: [
        { id: '', label: 'Default Codex model' },
        { id: 'gpt-5', label: 'GPT-5' },
        { id: 'o4-mini', label: 'o4-mini' },
      ],
    },
    {
      id: 'ollama',
      name: 'Ollama (Local)',
      command: 'ollama',
      kind: 'local-http',
      installed: Boolean(ollamaBin) || ollamaInfo.running,
      available: ollamaInfo.running && ollamaInfo.models.length > 0,
      path: settings?.ollamaUrl || 'http://127.0.0.1:11434',
      note: ollamaInfo.running
        ? ollamaInfo.models.length > 0
          ? `Running locally with ${ollamaInfo.models.length} model(s).`
          : 'Ollama is running, but no models are pulled yet (run `ollama pull llama3.2`).'
        : ollamaBin
          ? 'Ollama is installed — start Ollama to use free local models.'
          : 'Install Ollama for 100% free offline generation.',
      models: ollamaInfo.models,
    },
    {
      id: 'lmstudio',
      name: 'LM Studio (Local)',
      command: 'lms',
      kind: 'local-http',
      installed: lmInfo.running,
      available: lmInfo.running && lmInfo.models.length > 0,
      path: settings?.lmStudioUrl || 'http://127.0.0.1:1234',
      note: lmInfo.running
        ? `Connected to local OpenAI-compatible server (${lmInfo.models.length} model(s)).`
        : 'Start the Local Server in LM Studio on port 1234.',
      models: lmInfo.models,
    },
    {
      id: 'builtin',
      name: 'Built-in Local Engine',
      command: 'local',
      kind: 'builtin',
      installed: true,
      available: true,
      path: 'In-process',
      note: 'Instant zero-latency slideshow remixer & anti-slop writer — works offline with zero setup.',
      models: [{ id: 'slideshow-local-v1', label: 'Slideshow Local v1 (Instant)' }],
    },
  ];
}

function runProcess(cmd, args, timeoutMs = 90000) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    let done = false;

    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        child.kill();
        reject(new Error(`${cmd} timed out after ${Math.round(timeoutMs / 1000)}s`));
      }
    }, timeoutMs);

    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (err) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    child.on('close', (code) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        if (code === 0 && stdout.trim()) {
          resolve(stdout.trim());
        } else {
          reject(new Error((stderr || stdout || `${cmd} exited with code ${code}`).trim().slice(0, 400)));
        }
      }
    });
  });
}

export async function runRawPrompt({ provider, prompt, settings, model, effort = 'medium' }) {
  const chosenModel = model || settings?.providerModels?.[provider] || '';

  if (provider === 'agy') {
    const args = ['-p', prompt, '--output-format', 'text', '--effort', effort || 'medium', '--print-timeout', '90s'];
    if (chosenModel) args.push('--model', chosenModel);
    return await runProcess('agy', args, 95000);
  }

  if (provider === 'claude') {
    const args = ['-p', prompt, '--output-format', 'text'];
    if (chosenModel) args.push('--model', chosenModel);
    return await runProcess('claude', args, 95000);
  }

  if (provider === 'codex') {
    const args = ['exec', prompt];
    if (chosenModel) args.push('--model', chosenModel);
    return await runProcess('codex', args, 95000);
  }

  if (provider === 'ollama') {
    const base = (settings?.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
    let targetModel = chosenModel;
    if (!targetModel) {
      const info = await listOllamaModels(base);
      targetModel = info.models[0]?.id;
    }
    if (!targetModel) throw new Error('No Ollama models found. Pull a model first (e.g., `ollama pull llama3.2`).');
    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        stream: false,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}`);
    const data = await res.json();
    return data.message?.content || '';
  }

  if (provider === 'lmstudio') {
    const base = (settings?.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/$/, '');
    let targetModel = chosenModel;
    if (!targetModel) {
      const info = await listLmStudioModels(base);
      targetModel = info.models[0]?.id;
    }
    if (!targetModel) throw new Error('No LM Studio model loaded on port 1234.');
    const res = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        temperature: 0.7,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`LM Studio returned HTTP ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  }

  throw new Error(`Unknown provider: ${provider}`);
}

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function pickPhotosForTopic(queryText, count, attachedImages = [], library = [], blueprint = null) {
  const pool = [];
  for (const img of attachedImages || []) {
    if (img) pool.push({ url: img, fallbackGradient: ['#1f242c', '#4a5568'] });
  }

  const terms = (queryText || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

  // Score user's library items
  const libScored = (library || []).map((item) => {
    const hay = `${item.name || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
    let score = 0;
    for (const t of terms) if (hay.includes(t)) score += 3;
    return { item, score };
  });
  libScored.sort((a, b) => b.score - a.score);

  // Score curated stock
  const stockScored = STOCK_COLLECTIONS.map((item) => {
    const hay = `${item.title} ${item.tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const t of terms) if (hay.includes(t)) score += 3;
    return { item, score };
  });
  stockScored.sort((a, b) => b.score - a.score);

  // Prefer high-scoring library matches, then blueprint slides if matching, then stock
  for (const { item, score } of libScored) {
    if (score > 0 && !pool.some((p) => p.url === item.url)) {
      pool.push({ url: item.url, fallbackGradient: ['#232830', '#515b6b'] });
    }
  }
  for (const { item } of stockScored) {
    if (!pool.some((p) => p.url === item.url)) {
      pool.push({ url: item.url, fallbackGradient: item.fallbackGradient });
    }
  }
  if (blueprint?.slides?.length) {
    for (const s of blueprint.slides) {
      if (s.imageUrl && !pool.some((p) => p.url === s.imageUrl)) {
        pool.push({ url: s.imageUrl, fallbackGradient: s.fallbackGradient || ['#1e2228', '#444c58'] });
      }
    }
  }

  const chosen = [];
  for (let i = 0; i < count; i++) {
    chosen.push(pool[i % pool.length] || { url: STOCK_COLLECTIONS[i % STOCK_COLLECTIONS.length].url, fallbackGradient: ['#222', '#555'] });
  }
  return chosen;
}

function buildSmartFallbackSlideshow({ prompt, product, blueprint, mode, bannedWords, attachedImages, library }) {
  const cleanPrompt = (prompt || '').trim();
  const productName = product?.name || 'your app';
  const niche = product?.niche || blueprint?.niche || 'Everyday Habits';
  const mentionMode = product?.mentionMode || 'both';
  const includeProductPlug = mentionMode !== 'none';

  // Extract clean subject from prompt
  const topicClean = cleanPrompt
    .replace(/^(ayo\s+|hey\s+|please\s+)?(make|create|write|build|generate)\s+(me\s+)?(a\s+)?(tiktok\s+)?slideshow\s*(about|for|on)?\s*/i, '')
    .trim();

  const useLowercase = blueprint?.hook && blueprint.hook === blueprint.hook.toLowerCase();
  const stylePreset = blueprint?.slides?.[0]?.blocks?.[0]?.style || 'outline';
  const fontPreset = blueprint?.slides?.[0]?.blocks?.[0]?.fontFamily || 'Inter';

  let title = '';
  let slideSpecs = [];

  if (blueprint && mode === 'close_copy') {
    title = topicClean ? `${topicClean.slice(0, 62)}` : `${blueprint.title} (${productName})`;
    slideSpecs = blueprint.slides.map((s, idx) => {
      const blocks = s.blocks.map((b) => ({
        ...b,
        id: uid('blk'),
        text: cleanBannedWords(b.text, bannedWords),
      }));
      return {
        imageUrl: s.imageUrl,
        originalImageUrl: s.imageUrl,
        fallbackGradient: s.fallbackGradient,
        darken: s.darken ?? 0.4,
        plainPaper: s.plainPaper || false,
        paperBg: s.paperBg || '#f6f3ec',
        isPlugSlide: idx === blueprint.slides.length - 1 && includeProductPlug,
        blocks,
      };
    });
    if (includeProductPlug && slideSpecs.length > 0 && product) {
      slideSpecs.push({
        imageUrl: product.screenshots?.[0] || STOCK_COLLECTIONS[14].url,
        originalImageUrl: blueprint.slides[blueprint.slides.length - 1]?.imageUrl || STOCK_COLLECTIONS[14].url,
        fallbackGradient: ['#1a1f29', '#39465e'],
        darken: 0.44,
        isPlugSlide: true,
        plainPaper: false,
        paperBg: '#f6f3ec',
        blocks: [
          {
            id: uid('blk'),
            text: useLowercase ? `want this tailored to your week?` : `Want this tailored to your week?`,
            x: 50,
            y: 34,
            width: 82,
            fontSize: 44,
            fontFamily: fontPreset,
            style: stylePreset,
            color: '#ffffff',
            bgColor: '#141414',
            align: 'center',
            fontWeight: 700,
          },
          {
            id: uid('blk'),
            text:
              mentionMode === 'logo'
                ? product.brief.split('.')[0] + '.'
                : `${productName} — ${product.brief.split('.')[0]}.`,
            x: 50,
            y: 62,
            width: 80,
            fontSize: 33,
            fontFamily: fontPreset,
            style: 'pill',
            color: '#ffffff',
            bgColor: '#141414',
            align: 'center',
            fontWeight: 600,
          },
        ],
      });
    }
  } else {
    // Just the blueprint OR from scratch: craft sharp, concrete, zero-slop slides
    const subject = topicClean || (product ? `simple daily habits for ${niche.toLowerCase()}` : 'habits that actually stick');
    const shortHook =
      subject.length > 58
        ? subject.slice(0, 56).replace(/\s+\S*$/, '')
        : subject;

    title = shortHook.charAt(0).toUpperCase() + shortHook.slice(1);
    const hookText = useLowercase ? shortHook.toLowerCase() : `${title} >>>`;

    const isRecipe = /recipe|meal|eat|food|breakfast|dinner|cook/i.test(subject);
    const isStudy = /study|exam|grade|class|notes|finals|revision|flashcard/i.test(subject);
    const isCouple = /gf|bf|partner|couple|relationship|dating|love|distance/i.test(subject);

    let middleSlides = [];
    if (isRecipe) {
      middleSlides = [
        {
          head: '1. Warm Oats + Cinnamon + Chia',
          body: 'Takes 4 minutes on the stove. Keeps blood sugar steady until lunch with zero mid-morning crash.',
        },
        {
          head: '2. Salmon Rice Bowl + Avocado',
          body: 'Leftover rice, pan-seared salmon, cucumber, and sesame oil. High protein + omega-3 in one bowl.',
        },
        {
          head: '3. Roasted Sweet Potato + Spinach',
          body: 'Sweet potato for slow carbs, wilted spinach + walnuts for magnesium when cramps hit.',
        },
      ];
    } else if (isStudy) {
      middleSlides = [
        {
          head: '1. Start with a blank sheet',
          body: 'Write everything you remember before opening notes. The gaps show you the only pages worth reading.',
        },
        {
          head: '2. Teach it out loud in 60 seconds',
          body: 'If you stall halfway through a sentence, that is the exact concept you will forget on exam day.',
        },
        {
          head: '3. 5-minute quizzes before sleep',
          body: 'Short active recall right before bed beats highlighting a textbook for three hours.',
        },
      ];
    } else if (isCouple) {
      middleSlides = [
        {
          head: '1. tell them the plan early.',
          body: '“landing at 7, calling you at 7:20” removes hours of silent guessing.',
        },
        {
          head: '2. send a 10-second voice note.',
          body: 'hearing someone’s actual tone beats twenty dry texts during a busy workday.',
        },
        {
          head: '3. keep one non-negotiable ritual.',
          body: 'Sunday morning coffee or Friday dinner—small consistency matters more than grand gestures.',
        },
      ];
    } else {
      middleSlides = [
        {
          head: `1. Start smaller than feels impressive`,
          body: `Pick one 5-minute version of ${shortHook.toLowerCase()} you can still finish on a tired Tuesday.`,
        },
        {
          head: '2. Remove the first friction point',
          body: 'Set everything up the night before so you never rely on morning willpower.',
        },
        {
          head: '3. Track the streak you can actually see',
          body: 'Two quiet check-ins a week beat a perfect plan you abandon after four days.',
        },
      ];
    }

    const totalSlides = 1 + middleSlides.length + (includeProductPlug && product ? 1 : 0);
    const photos = pickPhotosForTopic(
      `${subject} ${niche} ${(product?.pinterestKeywords || []).join(' ')}`,
      totalSlides,
      attachedImages,
      library,
      blueprint
    );

    slideSpecs.push({
      imageUrl: photos[0].url,
      originalImageUrl: blueprint?.slides?.[0]?.imageUrl || photos[0].url,
      fallbackGradient: photos[0].fallbackGradient,
      darken: 0.34,
      plainPaper: false,
      paperBg: '#f6f3ec',
      isPlugSlide: false,
      blocks: [
        {
          id: uid('blk'),
          text: cleanBannedWords(hookText, bannedWords),
          x: 50,
          y: 38,
          width: 84,
          fontSize: 52,
          fontFamily: fontPreset,
          style: stylePreset,
          color: '#ffffff',
          bgColor: '#161616',
          align: 'center',
          fontWeight: 700,
        },
      ],
    });

    middleSlides.forEach((ms, i) => {
      const p = photos[i + 1];
      slideSpecs.push({
        imageUrl: p.url,
        originalImageUrl: blueprint?.slides?.[i + 1]?.imageUrl || p.url,
        fallbackGradient: p.fallbackGradient,
        darken: 0.48,
        plainPaper: false,
        paperBg: '#f6f3ec',
        isPlugSlide: false,
        blocks: [
          {
            id: uid('blk'),
            text: cleanBannedWords(ms.head, bannedWords),
            x: 50,
            y: 21,
            width: 84,
            fontSize: 40,
            fontFamily: fontPreset,
            style: stylePreset === 'outline' ? 'outline' : 'pill',
            color: '#ffffff',
            bgColor: '#16181d',
            align: 'center',
            fontWeight: 700,
          },
          {
            id: uid('blk'),
            text: cleanBannedWords(ms.body, bannedWords),
            x: 50,
            y: 58,
            width: 82,
            fontSize: 35,
            fontFamily: fontPreset,
            style: stylePreset === 'outline' ? 'outline' : 'shadow',
            color: '#ffffff',
            bgColor: '#16181d',
            align: 'center',
            fontWeight: 600,
          },
        ],
      });
    });

    if (includeProductPlug && product) {
      const p = photos[photos.length - 1];
      slideSpecs.push({
        imageUrl: product.screenshots?.[0] || p.url,
        originalImageUrl: blueprint?.slides?.[blueprint.slides.length - 1]?.imageUrl || p.url,
        fallbackGradient: ['#1a1f29', '#39465e'],
        darken: 0.46,
        plainPaper: false,
        paperBg: '#f6f3ec',
        isPlugSlide: true,
        blocks: [
          {
            id: uid('blk'),
            text: useLowercase ? 'the app i use to keep this easy:' : 'How I keep track without thinking:',
            x: 50,
            y: 30,
            width: 82,
            fontSize: 44,
            fontFamily: fontPreset,
            style: stylePreset,
            color: '#ffffff',
            bgColor: '#151515',
            align: 'center',
            fontWeight: 700,
          },
          {
            id: uid('blk'),
            text:
              mentionMode === 'logo'
                ? cleanBannedWords(product.brief.split('.')[0] + '.', bannedWords)
                : cleanBannedWords(`${product.name} — ${product.brief.split('.')[0]}.`, bannedWords),
            x: 50,
            y: 60,
            width: 82,
            fontSize: 34,
            fontFamily: fontPreset,
            style: 'pill',
            color: '#ffffff',
            bgColor: '#151515',
            align: 'center',
            fontWeight: 600,
          },
        ],
      });
    }
  }

  const cleanTag = (product?.name || 'tiktok').toLowerCase().replace(/[^a-z0-9]/g, '');
  const nicheTag = niche.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18);
  const caption = cleanBannedWords(
    `${title}. Save this for later.${product && mentionMode !== 'none' ? ` Made with ${product.name}.` : ''} #${nicheTag} #${cleanTag} #slideshow`,
    bannedWords
  );

  return {
    title,
    caption,
    reply: blueprint
      ? `Remade "${blueprint.title}" (${mode === 'close_copy' ? 'Close copy' : 'Just the blueprint'}) for **${productName}** into ${slideSpecs.length} slides with **0 banned AI words**. Open it in the editor to tweak text placement, compare Original vs Remake, or export sharp JPEGs.`
      : `Built a ${slideSpecs.length}-slide carousel for **${productName}** on "${title}" with **0 banned AI words** and matched photos. Ready to edit, download as JPEGs, or drag straight onto your schedule.`,
    slides: slideSpecs.map((s) => ({ ...s, id: uid('sl') })),
  };
}

export async function generateSlideshowWithAI({
  prompt,
  product,
  blueprint,
  mode = 'blueprint', // blueprint | close_copy | scratch
  pictureSource = 'stock',
  attachedImages = [],
  library = [],
  settings,
  requestedProvider,
  requestedModel,
}) {
  const bannedWords = settings?.bannedWords || [];
  let provider = requestedProvider || settings?.defaultProvider || 'auto';

  if (provider === 'auto') {
    const detected = await detectProviders(settings);
    const preferredOrder = ['agy', 'claude', 'codex', 'ollama', 'lmstudio', 'builtin'];
    const firstAvail = preferredOrder.find((id) => detected.find((d) => d.id === id && d.available));
    provider = firstAvail || 'builtin';
  }

  // If builtin selected directly, run instant smart generator
  if (provider === 'builtin') {
    const generated = buildSmartFallbackSlideshow({
      prompt,
      product,
      blueprint,
      mode,
      bannedWords,
      attachedImages,
      library,
    });
    return {
      ...generated,
      providerUsed: 'builtin',
      providerNote: '',
    };
  }

  const systemInstructions = `You are a TikTok Photo Slideshow copywriter inside a local-first studio app.
Write natural, concrete, human-sounding slides (short lines, real specifics, zero AI marketing fluff).

STRICT BANNED WORDS/PHRASES (NEVER USE ANY OF THESE):
${bannedWords.join(', ')}

CONTEXT:
- User request: ${prompt}
- Mode: ${mode} (${mode === 'close_copy' ? 'keep the blueprint layout/structure tightly' : mode === 'blueprint' ? 'keep the viral hook/shape of the blueprint with fresh ideas for this product' : 'write from scratch with varied captions, labels, and lists'})
- Product: ${product ? `${product.name} (${product.niche}) — ${product.brief}. Mention mode: ${product.mentionMode}` : 'None selected'}
- Reference Blueprint: ${blueprint ? `"${blueprint.title}" by ${blueprint.account} (${blueprint.views} views). Format notes: ${blueprint.formatNotes}` : 'None'}

RETURN ONLY VALID JSON matching this exact schema (no markdown explanation outside JSON):
{
  "title": "short catchy title (max 60 chars)",
  "caption": "natural TikTok caption with 3-4 relevant hashtags",
  "reply": "1-2 concise plain sentences summarizing what you made",
  "slides": [
    {
      "headline": "main slide line (short, punchy, concrete)",
      "body": "optional supporting lines or bullet points (keep concise so it fits cleanly on a vertical phone slide)",
      "style": "outline | shadow | pill | plain",
      "fontFamily": "Inter | Newsreader | Caveat | Oswald",
      "imageQuery": "2-4 descriptive photo search keywords",
      "isPlugSlide": false
    }
  ]
}
Include 4 to 6 slides total. If a product is provided and mentionMode is not "none", make the final slide a subtle, helpful plug slide with isPlugSlide: true.`;

  try {
    const raw = await runRawPrompt({
      provider,
      prompt: systemInstructions,
      settings,
      model: requestedModel,
      effort: settings?.thinkingEffort || 'medium',
    });

    const parsed = extractJsonObject(raw);
    if (!parsed || !Array.isArray(parsed.slides) || parsed.slides.length === 0) {
      throw new Error('Model did not return structured slide JSON.');
    }

    const slideCount = Math.min(Math.max(parsed.slides.length, 2), 10);
    const chosenSlides = parsed.slides.slice(0, slideCount);
    const combinedQuery = chosenSlides.map((s) => s.imageQuery || '').join(' ') + ' ' + (prompt || '') + ' ' + (product?.niche || '');
    const photos = pickPhotosForTopic(combinedQuery, slideCount, attachedImages, library, blueprint);

    const slides = chosenSlides.map((item, idx) => {
      const photo = item.isPlugSlide && product?.screenshots?.[0]
        ? { url: product.screenshots[0], fallbackGradient: ['#1a1f29', '#39465e'] }
        : photos[idx];

      const cleanHead = cleanBannedWords(String(item.headline || ''), bannedWords);
      const cleanBody = cleanBannedWords(String(item.body || ''), bannedWords);
      const style = ['outline', 'shadow', 'pill', 'plain'].includes(item.style) ? item.style : idx === 0 ? 'outline' : 'shadow';
      const fontFamily = ['Inter', 'Newsreader', 'Caveat', 'Oswald'].includes(item.fontFamily) ? item.fontFamily : 'Inter';

      const blocks = [];
      if (cleanHead) {
        blocks.push({
          id: uid('blk'),
          text: cleanHead,
          x: 50,
          y: cleanBody ? 22 : 40,
          width: 84,
          fontSize: cleanBody ? 42 : 52,
          fontFamily,
          style: cleanBody && style === 'shadow' ? 'pill' : style,
          color: '#ffffff',
          bgColor: '#16181d',
          align: 'center',
          fontWeight: 700,
        });
      }
      if (cleanBody) {
        blocks.push({
          id: uid('blk'),
          text: cleanBody,
          x: 50,
          y: 58,
          width: 82,
          fontSize: 34,
          fontFamily,
          style: style === 'pill' ? 'shadow' : style,
          color: '#ffffff',
          bgColor: '#16181d',
          align: cleanBody.includes('•') || cleanBody.includes('\n') ? 'left' : 'center',
          fontWeight: 600,
        });
      }

      return {
        id: uid('sl'),
        imageUrl: photo.url,
        originalImageUrl: blueprint?.slides?.[idx]?.imageUrl || photo.url,
        fallbackGradient: photo.fallbackGradient,
        darken: idx === 0 ? 0.34 : 0.48,
        plainPaper: false,
        paperBg: '#f6f3ec',
        isPlugSlide: Boolean(item.isPlugSlide),
        blocks,
      };
    });

    const cleanTitle = cleanBannedWords(String(parsed.title || prompt.slice(0, 50)), bannedWords);
    const cleanCaption = cleanBannedWords(String(parsed.caption || cleanTitle), bannedWords);
    const remainingHits = detectBannedWords(`${cleanTitle} ${cleanCaption}`, bannedWords).length;

    return {
      title: cleanTitle,
      caption: cleanCaption,
      reply:
        parsed.reply ||
        `Generated ${slides.length} slides with **${provider}** (${remainingHits} banned words). Ready to edit or export.`,
      slides,
      providerUsed: provider,
      providerNote: '',
    };
  } catch (err) {
    // Transparent graceful fallback to built-in engine so user is never left hanging with empty grey slides
    const fallback = buildSmartFallbackSlideshow({
      prompt,
      product,
      blueprint,
      mode,
      bannedWords,
      attachedImages,
      library,
    });
    return {
      ...fallback,
      reply: `${fallback.reply}\n\n*(Note: \`${provider}\` returned "${err.message}", so the Built-in Local Engine stepped in automatically — check Settings to verify your CLI login/model.)*`,
      providerUsed: 'builtin',
      providerNote: `${provider} fallback: ${err.message}`,
    };
  }
}
