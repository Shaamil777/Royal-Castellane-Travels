import { objectPositionFor, srcSetFor } from '@/content/media';
import type { MediaImage } from '@/content/media';
import ResilientImage from './ResilientImage';

type MediaImgProps = Readonly<{
  image: MediaImage;
  /** Tells the browser how wide the image is drawn, so it can pick the right file. */
  sizes?: string;
  priority?: boolean;
  className?: string;
}>;

/** Renders a MediaImage: dimensions (no layout shift), srcSet, alt text and focal point. */
export default function MediaImg({ image, sizes, priority = false, className }: MediaImgProps) {
  return (
    <ResilientImage
      className={className}
      src={image.src}
      srcSet={srcSetFor(image)}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={priority ? 'eager' : 'lazy'}
      objectPosition={objectPositionFor(image)}
    />
  );
}
