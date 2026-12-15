import { cx } from '../../utils/cx';
import styles from './ImageViewer.module.css';

export interface ImageViewerProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** 'contain' keeps the whole image (posts); 'cover' fills a square tile (galleries). */
  fit?: 'contain' | 'cover';
}

/** A lazy-loaded image whose width/height reserve its space, so the layout doesn't shift. */
export function ImageViewer({ src, alt, width, height, fit = 'contain' }: ImageViewerProps) {
  return (
    <img
      className={cx(styles.image, fit === 'cover' && styles.cover)}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
    />
  );
}
