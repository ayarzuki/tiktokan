import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LIBRARY_DIR, ensureWorkspaceDirs } from './store.js';
import { STOCK_COLLECTIONS } from './seed.js';

const CACHE_DIR = path.join(LIBRARY_DIR, '_cache');

function ensureCacheDir() {
  ensureWorkspaceDirs();
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

export async function proxyAndCacheImage(targetUrl) {
  ensureCacheDir();
  const parsed = new URL(targetUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http/https image URLs are supported');
  }

  const hash = crypto.createHash('sha1').update(targetUrl).digest('hex');
  const existingMeta = path.join(CACHE_DIR, `${hash}.meta.json`);
  const existingBin = path.join(CACHE_DIR, `${hash}.bin`);

  if (fs.existsSync(existingBin) && fs.existsSync(existingMeta)) {
    const meta = JSON.parse(fs.readFileSync(existingMeta, 'utf8'));
    return {
      buffer: fs.readFileSync(existingBin),
      contentType: meta.contentType || 'image/jpeg',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SlideshowStudio/1.0 (+local-first)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`Image fetch failed (${res.status})`);
    }
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const arr = await res.arrayBuffer();
    const buffer = Buffer.from(arr);
    fs.writeFileSync(existingBin, buffer);
    fs.writeFileSync(existingMeta, JSON.stringify({ contentType, url: targetUrl, cachedAt: new Date().toISOString() }));
    return { buffer, contentType };
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchStockPhotos(query, unsplashAccessKey = '') {
  const q = (query || '').trim();
  const results = [];

  // 1. Live Unsplash search if user configured an Unsplash Access Key
  if (unsplashAccessKey && q) {
    try {
      const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=12&orientation=portrait`;
      const res = await fetch(url, {
        headers: { Authorization: `Client-ID ${unsplashAccessKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        for (const photo of json.results || []) {
          results.push({
            id: `unsplash_${photo.id}`,
            title: photo.alt_description || photo.description || q,
            url: photo.urls?.regular || photo.urls?.full,
            thumbUrl: photo.urls?.small || photo.urls?.thumb,
            author: photo.user?.name || 'Unsplash',
            source: 'unsplash',
            tags: [q],
          });
        }
        if (results.length > 0) return { source: 'unsplash', items: results };
      }
    } catch (err) {
      console.warn('Unsplash search fallback:', err.message);
    }
  }

  // 2. Live Wikimedia Commons / Openverse free photo search (no key required!) for broader matching
  if (q) {
    try {
      const openverseUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=10&aspect_ratio=tall&mature=false`;
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(openverseUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'SlideshowStudio/1.0' },
      });
      clearTimeout(t);
      if (res.ok) {
        const json = await res.json();
        for (const item of json.results || []) {
          if (!item.url) continue;
          results.push({
            id: `ov_${item.id}`,
            title: item.title || q,
            url: item.url,
            thumbUrl: item.thumbnail || item.url,
            author: item.creator || 'Openverse',
            source: 'openverse',
            tags: (item.tags || []).slice(0, 4).map((t) => t.name || t),
          });
        }
      }
    } catch {
      // ignore network error and fall through to curated library
    }
  }

  // 3. Curated high-aesthetic Unsplash stock collection (always available & scored by tag relevance)
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = STOCK_COLLECTIONS.map((item) => {
    const hay = `${item.title} ${item.tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (hay.includes(term)) score += 3;
      if (item.tags.some((tg) => tg.includes(term) || term.includes(tg))) score += 2;
    }
    return { item, score };
  })
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      thumbUrl: item.url,
      author: 'Curated Aesthetic',
      source: 'curated',
      tags: item.tags,
      fallbackGradient: item.fallbackGradient,
    }));

  const combined = [...scored.slice(0, 8), ...results].slice(0, 16);
  return {
    source: results.length > 0 ? 'mixed' : 'curated',
    items: combined,
  };
}

export async function fetchUrlMetadata(rawUrl) {
  let targetUrl = (rawUrl || '').trim();
  if (!targetUrl) throw new Error('URL is required');
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  const parsed = new URL(targetUrl);
  const fallbackName = parsed.hostname.replace(/^www\./, '').split('.')[0];
  const capitalized = fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 SlideshowStudio/1.0' },
    });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    const descMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
    const iconMatch =
      html.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ||
      html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);

    let iconUrl = '';
    if (iconMatch?.[1]) {
      try {
        iconUrl = new URL(iconMatch[1], targetUrl).toString();
      } catch {}
    }

    const rawTitle = (ogTitle?.[1] || titleMatch?.[1] || capitalized).trim();
    const shortName = rawTitle.split(/[:|\-–—]/)[0].trim().slice(0, 40) || capitalized;
    const brief = (descMatch?.[1] || `${shortName} — product imported from ${parsed.hostname}.`).trim();

    return {
      name: shortName,
      url: targetUrl,
      brief,
      iconUrl,
    };
  } catch {
    return {
      name: capitalized,
      url: targetUrl,
      brief: `${capitalized} — added from ${parsed.hostname}. Edit this brief to tell your AI agent what makes it useful.`,
      iconUrl: '',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTikTokOembed(tiktokUrl) {
  const url = (tiktokUrl || '').trim();
  if (!url) throw new Error('TikTok URL is required');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('oEmbed unavailable');
    const data = await res.json();
    return {
      title: data.title || 'Imported TikTok Slideshow',
      account: data.author_unique_id ? `@${data.author_unique_id}` : data.author_name || '@creator',
      thumbnailUrl: data.thumbnail_url || '',
    };
  } catch {
    const handleMatch = url.match(/@([a-zA-Z0-9._]+)/);
    return {
      title: 'Imported TikTok Slideshow',
      account: handleMatch ? `@${handleMatch[1]}` : '@creator',
      thumbnailUrl: '',
    };
  } finally {
    clearTimeout(timer);
  }
}
