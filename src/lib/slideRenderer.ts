import JSZip from 'jszip';
import type { AspectRatioType, BrandMentionMode, Product, Slide, Slideshow, TextBlock } from '../types';
import { api, resolveImageSrc } from './api';

export interface RenderOptions {
  aspectRatio?: AspectRatioType;
  product?: Product | null;
  mentionMode?: BrandMentionMode;
  useOriginalImage?: boolean;
  scale?: number; // 1 = 1080px wide
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const resolved = resolveImageSrc(src);
  if (imageCache.has(resolved)) return imageCache.get(resolved)!;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = resolved;
  });
  imageCache.set(resolved, p);
  return p;
}

function isColorDark(hex: string): boolean {
  const c = hex.replace('#', '');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function renderSlideToCanvas(
  slide: Slide,
  opts: RenderOptions = {}
): Promise<HTMLCanvasElement> {
  const scale = opts.scale ?? 1;
  const width = Math.round(1080 * scale);
  const height = Math.round((opts.aspectRatio === '9:16' ? 1920 : 1440) * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Wait briefly for web fonts if available
  try {
    await document.fonts?.ready;
  } catch {}

  // 1. Background (plain editorial paper OR cover-cropped photo + fallback atmospheric gradient)
  if (slide.plainPaper) {
    ctx.fillStyle = slide.paperBg || '#f6f3ec';
    ctx.fillRect(0, 0, width, height);
  } else {
    const [c1, c2] = slide.fallbackGradient || ['#22252c', '#4b5563'];
    const grad = ctx.createLinearGradient(0, 0, width * 0.6, height);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const imgUrl = opts.useOriginalImage ? slide.originalImageUrl || slide.imageUrl : slide.imageUrl;
    const img = await loadImage(imgUrl);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      // Trim 1px edge line if photo has border artifacts
      const inset = img.naturalWidth > 40 ? 2 : 0;
      const sx = inset;
      const sy = inset;
      const sw = img.naturalWidth - inset * 2;
      const sh = img.naturalHeight - inset * 2;

      const imgRatio = sw / sh;
      const canvasRatio = width / height;
      let drawW = width;
      let drawH = height;
      let dx = 0;
      let dy = 0;
      if (imgRatio > canvasRatio) {
        drawH = height;
        drawW = height * imgRatio;
        dx = (width - drawW) / 2;
      } else {
        drawW = width;
        drawH = width / imgRatio;
        dy = (height - drawH) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
    }

    // Darken image scrim for crisp readability
    const darken = Math.max(0, Math.min(0.78, slide.darken ?? 0.34));
    if (darken > 0) {
      ctx.fillStyle = `rgba(10, 10, 12, ${darken})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 2. Render text blocks (WYSIWYG matching SlideEditor)
  for (const block of slide.blocks || []) {
    drawTextBlock(ctx, block, width, height, scale);
  }

  // 3. Render Product Icon / Name Badge on Plug Slides
  const mentionMode = opts.mentionMode || opts.product?.mentionMode || 'both';
  if (slide.isPlugSlide && opts.product && mentionMode !== 'none') {
    await drawProductBadge(ctx, opts.product, mentionMode, width, height, scale);
  }

  return canvas;
}

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  block: TextBlock,
  width: number,
  height: number,
  scale: number
) {
  const fontSize = Math.round((block.fontSize || 42) * scale);
  const lineHeight = fontSize * 1.24;
  const maxWidth = ((block.width || 82) / 100) * width;
  const fontFamily =
    block.fontFamily === 'Newsreader'
      ? '"Newsreader", Georgia, serif'
      : block.fontFamily === 'Caveat'
        ? '"Caveat", cursive'
        : block.fontFamily === 'Oswald'
          ? '"Oswald", Impact, sans-serif'
          : '"Inter", -apple-system, BlinkMacSystemFont, sans-serif';

  ctx.save();
  ctx.font = `${block.fontWeight || 700} ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const lines = wrapTextLines(ctx, block.text || '', maxWidth);
  const totalHeight = lines.length * lineHeight;
  const centerX = ((block.x ?? 50) / 100) * width;
  const centerY = ((block.y ?? 40) / 100) * height;
  const startY = centerY - totalHeight / 2 + lineHeight / 2;

  const align = block.align || 'center';
  ctx.textAlign = align;
  const anchorX =
    align === 'left'
      ? centerX - maxWidth / 2
      : align === 'right'
        ? centerX + maxWidth / 2
        : centerX;

  const textColor = block.color || '#ffffff';

  lines.forEach((line, idx) => {
    if (!line) return;
    const ly = startY + idx * lineHeight;

    if (block.style === 'pill') {
      const m = ctx.measureText(line);
      const padX = fontSize * 0.36;
      const padY = fontSize * 0.2;
      const pillW = m.width + padX * 2;
      const pillH = fontSize * 1.18 + padY * 0.5;
      const pillX =
        align === 'left'
          ? anchorX - padX
          : align === 'right'
            ? anchorX - m.width - padX
            : anchorX - pillW / 2;
      const pillY = ly - pillH / 2;

      ctx.fillStyle = block.bgColor || '#151517';
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, fontSize * 0.24);
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.fillText(line, anchorX, ly);
    } else if (block.style === 'outline') {
      // Smooth round line joins eliminate letter spikes (slideshow.sh v0.1.37)
      // Auto-contrasting stroke so dark text never gets dark outline (v0.1.19)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = Math.max(4, fontSize * 0.16);
      ctx.strokeStyle = isColorDark(textColor) ? '#ffffff' : '#0e0e10';
      ctx.strokeText(line, anchorX, ly);
      ctx.fillStyle = textColor;
      ctx.fillText(line, anchorX, ly);
    } else if (block.style === 'shadow') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = fontSize * 0.28;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = fontSize * 0.08;
      ctx.fillStyle = textColor;
      ctx.fillText(line, anchorX, ly);
      ctx.shadowColor = 'transparent';
    } else {
      ctx.fillStyle = textColor;
      ctx.fillText(line, anchorX, ly);
    }
  });

  ctx.restore();
}

async function drawProductBadge(
  ctx: CanvasRenderingContext2D,
  product: Product,
  mentionMode: BrandMentionMode,
  width: number,
  height: number,
  scale: number
) {
  const showIcon = Boolean(product.iconUrl) && (mentionMode === 'both' || mentionMode === 'logo');
  const showName = mentionMode === 'both' || mentionMode === 'name';
  if (!showIcon && !showName) return;

  ctx.save();
  const iconSize = Math.round(58 * scale);
  const fontSize = Math.round(32 * scale);
  ctx.font = `700 ${fontSize}px "Inter", sans-serif`;

  const nameW = showName ? ctx.measureText(product.name).width : 0;
  const gap = showIcon && showName ? Math.round(18 * scale) : 0;
  const padX = Math.round(28 * scale);
  const padY = Math.round(18 * scale);
  const badgeW = padX * 2 + (showIcon ? iconSize : 0) + gap + nameW;
  const badgeH = Math.max(iconSize, fontSize) + padY * 2;
  const bx = (width - badgeW) / 2;
  const by = height - badgeH - Math.round(78 * scale);

  ctx.fillStyle = 'rgba(18, 18, 22, 0.84)';
  drawRoundedRect(ctx, bx, by, badgeW, badgeH, Math.round(26 * scale));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.stroke();

  let cursorX = bx + padX;
  if (showIcon && product.iconUrl) {
    const iconImg = await loadImage(product.iconUrl);
    const iy = by + (badgeH - iconSize) / 2;
    if (iconImg) {
      ctx.save();
      drawRoundedRect(ctx, cursorX, iy, iconSize, iconSize, Math.round(14 * scale));
      ctx.clip();
      ctx.drawImage(iconImg, cursorX, iy, iconSize, iconSize);
      ctx.restore();
    }
    cursorX += iconSize + gap;
  }

  if (showName) {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(product.name, cursorX, by + badgeH / 2);
  }
  ctx.restore();
}

export async function renderSlideToJpegDataUrl(slide: Slide, opts: RenderOptions = {}): Promise<string> {
  const canvas = await renderSlideToCanvas(slide, opts);
  return canvas.toDataURL('image/jpeg', 0.91);
}

export async function downloadSingleSlideJpeg(
  slide: Slide,
  filename: string,
  opts: RenderOptions = {}
): Promise<void> {
  const dataUrl = await renderSlideToJpegDataUrl(slide, { ...opts, scale: 1 });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.jpg') ? filename : `${filename}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadSlideshowZip(
  slideshow: Slideshow,
  product?: Product | null
): Promise<void> {
  const zip = new JSZip();
  const safeName = (slideshow.title || 'slideshow').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42);
  const renderedDataUrls: string[] = [];

  for (let i = 0; i < slideshow.slides.length; i++) {
    const slide = slideshow.slides[i];
    const dataUrl = await renderSlideToJpegDataUrl(slide, {
      aspectRatio: slideshow.aspectRatio,
      product,
      mentionMode: slideshow.mentionMode,
      scale: 1,
    });
    renderedDataUrls.push(dataUrl);
    const base64 = dataUrl.split(',')[1];
    zip.file(`${safeName}-slide-${String(i + 1).padStart(2, '0')}.jpg`, base64, { base64: true });
  }

  if (slideshow.caption) {
    zip.file('caption.txt', `${slideshow.title}\n\n${slideshow.caption}\n`);
  }

  // Also persist JPEGs into workspace-data/renders/<id>/ automatically!
  try {
    await api.saveRenders(slideshow.id, renderedDataUrls);
  } catch {}

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}-slides.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function syncSlideshowRendersToDisk(
  slideshow: Slideshow,
  product?: Product | null
): Promise<string[]> {
  const dataUrls: string[] = [];
  for (const slide of slideshow.slides) {
    const dataUrl = await renderSlideToJpegDataUrl(slide, {
      aspectRatio: slideshow.aspectRatio,
      product,
      mentionMode: slideshow.mentionMode,
      scale: 1,
    });
    dataUrls.push(dataUrl);
  }
  const res = await api.saveRenders(slideshow.id, dataUrls);
  return res.files;
}
