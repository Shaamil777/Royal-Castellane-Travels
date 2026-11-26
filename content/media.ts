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
