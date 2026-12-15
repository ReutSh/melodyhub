import styles from './VideoPlayer.module.css';

export interface VideoPlayerProps {
  src: string;
  posterUrl?: string;
  width: number;
  height: number;
  /** Describes the video for assistive tech. */
  alt: string;
  title?: string;
}

/** Native video with controls; width/height reserve the space, so nothing shifts while it loads. */
export function VideoPlayer({ src, posterUrl, width, height, alt, title }: VideoPlayerProps) {
  return (
    <figure className={styles.player}>
      <video
        className={styles.video}
        src={src}
        poster={posterUrl}
        width={width}
        height={height}
        controls
        playsInline
        preload="metadata"
        aria-label={alt}
      >
        Your browser can’t play this video.
      </video>
      {title && <figcaption className={styles.caption}>{title}</figcaption>}
    </figure>
  );
}
