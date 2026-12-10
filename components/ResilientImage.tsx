'use client';

import { useState, type CSSProperties } from 'react';
import { FALLBACK_IMAGE_SRC, resolveImageSrc } from '@/content/media';

export { FALLBACK_IMAGE_SRC, resolveImageSrc };

export type ResilientImageProps = Readonly<{
  src?: string | null;
  srcSet?: string;
  sizes?: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  objectPosition?: string;
  style?: CSSProperties;
}>;

/**
 * Renders an <img> with a deterministic, zero-layout-shift branded fallback
 * whenever src is empty/missing or fails to load in the browser.
 */
export default function ResilientImage({
  src,
  srcSet,
  sizes,
  alt,
  width,
  height,
  className,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  objectPosition,
  style,
}: ResilientImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = typeof src === 'string' ? src.trim() : '';
  const usingFallback = trimmedSrc.length === 0 || failedSrc === trimmedSrc;
  const activeSrc = usingFallback ? FALLBACK_IMAGE_SRC : trimmedSrc;

  const mergedStyle: CSSProperties | undefined =
    objectPosition || style
      ? { ...style, ...(objectPosition ? { objectPosition } : {}) }
      : undefined;

  return (
    <img
      className={className}
      src={activeSrc}
      srcSet={usingFallback ? undefined : srcSet}
      sizes={usingFallback ? undefined : sizes}
      width={width}
      height={height}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      style={mergedStyle}
      data-image-fallback={usingFallback ? 'true' : undefined}
      onError={() => {
        if (trimmedSrc && failedSrc !== trimmedSrc) {
          setFailedSrc(trimmedSrc);
        }
      }}
    />
  );
}
