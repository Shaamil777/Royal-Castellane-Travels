import type { CSSProperties } from "react";

/**
 * Media model shared by every homepage section. Components render these objects and never
 * hard-code a file path, so a CMS can later supply the same shape (an uploaded asset, its
 * alt text and a focal point) without any component changes.
 */

/** Focal point as percentages of the image: { x: 50, y: 50 } is the centre. */
export type FocalPoint = Readonly<{ x: number; y: number }>;

export type MediaImage = Readonly<{
  src: string;
  alt: string;
  /** Pixel size of `src`. Used for width and height attributes (prevents layout shift) and srcSet. */
  width: number;
  height: number;
  /** Optional high-density file, and its real pixel width. */
  src2x?: string;
  width2x?: number;
  /** Which part of the image must stay visible when it is cropped. Defaults to the centre. */
  focal?: FocalPoint;
}>;

/** A decorative photograph used as quiet atmosphere behind a section. */
export type SectionBackground = Readonly<{
  src: string;
  focal?: FocalPoint;
  /** 0 to 1. Keep low so text stays readable. */
  opacity?: number;
}>;

export const srcSetFor = (image: MediaImage): string | undefined =>
  image.src2x && image.width2x ? `${image.src} ${image.width}w, ${image.src2x} ${image.width2x}w` : undefined;

export const objectPositionFor = (image: MediaImage): string | undefined =>
  image.focal ? `${image.focal.x}% ${image.focal.y}%` : undefined;

/** CSS custom properties read by the `.rc-bg` rules in agency-brand.css. */
export const backgroundStyle = (background?: SectionBackground): CSSProperties | undefined => {
  if (!background) return undefined;
  const style: Record<string, string> = { "--rc-bg-image": `url(${background.src})` };
  if (background.focal) style["--rc-bg-pos"] = `${background.focal.x}% ${background.focal.y}%`;
  if (typeof background.opacity === "number") style["--rc-bg-opacity"] = String(background.opacity);
  return style as CSSProperties;
};

const FALLBACK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" role="img" aria-label="Image unavailable"><rect width="800" height="600" fill="#E3E5DB"/><rect x="32" y="32" width="736" height="536" fill="none" stroke="#5B634F" stroke-opacity="0.25" stroke-width="2"/><path d="M260 390l95-110 75 82 55-62 95 90H260z" fill="#5B634F" fill-opacity="0.25"/><circle cx="330" cy="235" r="32" fill="#5B634F" fill-opacity="0.25"/></svg>';

export const FALLBACK_IMAGE_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(FALLBACK_SVG)}`;

export function resolveImageSrc(src?: string | null): string {
  return typeof src === "string" && src.trim().length > 0 ? src.trim() : FALLBACK_IMAGE_SRC;
}
