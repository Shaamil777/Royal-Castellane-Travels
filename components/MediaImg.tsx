import { objectPositionFor, srcSetFor } from '@/content/media';
import type { MediaImage } from '@/content/media';

type MediaImgProps = Readonly<{
  image: MediaImage;
  /** Tells the browser how wide the image is drawn, so it can pick the right file. */
  sizes?: string;
  priority?: boolean;
  className?: string;
}>;

/** Renders a MediaImage: dimensions (no layout shift), srcSet, alt text and focal point. */
export default function MediaImg({ image, sizes, priority = false, className }: MediaImgProps) {
  const objectPosition = objectPositionFor(image);
  return (
    <img
      className={className}
      src={image.src}
      srcSet={srcSetFor(image)}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={priority ? 'eager' : 'lazy'}
      style={objectPosition ? { objectPosition } : undefined}
    />
  );
}
