import React from 'react';
import type { AspectRatioType, BrandMentionMode, Product, Slide } from '../types';
import { resolveImageSrc } from '../lib/api';

interface Props {
  slide: Slide;
  aspectRatio?: AspectRatioType;
  product?: Product | null;
  mentionMode?: BrandMentionMode;
  useOriginal?: boolean;
  className?: string;
  compact?: boolean;
}

function isDarkHex(hex: string): boolean {
  const c = (hex || '#ffffff').replace('#', '');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

export const SlidePreviewCard: React.FC<Props> = ({
  slide,
  aspectRatio = '3:4',
  product,
  mentionMode,
  useOriginal = false,
  className = '',
  compact = false,
}) => {
  const imgUrl = useOriginal ? slide.originalImageUrl || slide.imageUrl : slide.imageUrl;
  const resolved = resolveImageSrc(imgUrl);
  const [c1, c2] = slide.fallbackGradient || ['#24272f', '#4f5768'];
  const effectiveMention = mentionMode || product?.mentionMode || 'both';
  const showPlug = Boolean(slide.isPlugSlide && product && effectiveMention !== 'none');

  return (
    <div
      className={`relative overflow-hidden select-none ${
        aspectRatio === '9:16' ? 'aspect-[9/16]' : 'aspect-[3/4]'
      } ${className}`}
      style={{
        background: slide.plainPaper
          ? slide.paperBg || '#f6f3ec'
          : `linear-gradient(155deg, ${c1}, ${c2})`,
      }}
    >
      {!slide.plainPaper && resolved && (
        <img
          src={resolved}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}

      {!slide.plainPaper && (slide.darken ?? 0.34) > 0 && (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(10, 10, 12, ${slide.darken ?? 0.34})` }}
        />
      )}

      {/* Text blocks scaled proportionally via CSS container queries / relative sizing */}
      <div className="absolute inset-0 pointer-events-none">
        {(slide.blocks || []).map((block) => {
          const strokeColor = isDarkHex(block.color) ? '#ffffff' : '#0e0e10';
          const scaleFactor = compact ? 0.21 : 0.32;
          const fontPx = Math.max(8, Math.round((block.fontSize || 40) * scaleFactor));
          const fontFamily =
            block.fontFamily === 'Newsreader'
              ? '"Newsreader", Georgia, serif'
              : block.fontFamily === 'Caveat'
                ? '"Caveat", cursive'
                : block.fontFamily === 'Oswald'
                  ? '"Oswald", Impact, sans-serif'
                  : '"Inter", sans-serif';

          return (
            <div
              key={block.id}
              style={{
                position: 'absolute',
                left: `${block.x}%`,
                top: `${block.y}%`,
                width: `${block.width}%`,
                transform: 'translate(-50%, -50%)',
                textAlign: block.align,
                fontFamily,
                fontSize: `${fontPx}px`,
                fontWeight: block.fontWeight || 700,
                lineHeight: 1.22,
                color: block.color || '#ffffff',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {block.style === 'pill' ? (
                <span
                  style={{
                    backgroundColor: block.bgColor || '#151517',
                    padding: compact ? '1px 4px' : '2px 7px',
                    borderRadius: compact ? '4px' : '6px',
                    boxDecorationBreak: 'clone',
                    WebkitBoxDecorationBreak: 'clone',
                  }}
                >
                  {block.text}
                </span>
              ) : block.style === 'outline' ? (
                <span
                  style={{
                    WebkitTextStroke: `${Math.max(1.2, fontPx * 0.14)}px ${strokeColor}`,
                    paintOrder: 'stroke fill',
                    textShadow: `0 1px 3px rgba(0,0,0,0.45)`,
                  }}
                >
                  {block.text}
                </span>
              ) : block.style === 'shadow' ? (
                <span style={{ textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}>{block.text}</span>
              ) : (
                <span>{block.text}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Plug slide app badge */}
      {showPlug && product && (
        <div
          className="absolute bottom-[6%] left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-2 py-1 text-white backdrop-blur-sm"
          style={{ maxWidth: '84%' }}
        >
          {product.iconUrl && (effectiveMention === 'both' || effectiveMention === 'logo') && (
            <img
              src={resolveImageSrc(product.iconUrl)}
              alt=""
              className={compact ? 'h-3 w-3 rounded-[3px] object-cover' : 'h-4 w-4 rounded object-cover'}
            />
          )}
          {(effectiveMention === 'both' || effectiveMention === 'name') && (
            <span className={compact ? 'text-[8px] font-semibold truncate' : 'text-[10px] font-semibold truncate'}>
              {product.name}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
