import { formatDuration } from '../../utils/format';
import { Icon } from '../Icon';
import styles from './AudioPlayer.module.css';

export interface AudioPlayerProps {
  src: string;
  title?: string;
  /** Cover art. */
  posterUrl?: string;
  durationSeconds: number;
  /** Describes the recording for assistive tech. */
  alt: string;
}

/** A track card: cover art, title, duration and the native audio controls. */
export function AudioPlayer({ src, title, posterUrl, durationSeconds, alt }: AudioPlayerProps) {
  return (
    <figure className={styles.player}>
      {posterUrl ? (
        <img className={styles.cover} src={posterUrl} alt="" width={64} height={64} loading="lazy" decoding="async" />
      ) : (
        <span className={styles.coverFallback} aria-hidden="true">
          <Icon name="music" />
        </span>
      )}
      <div className={styles.body}>
        <figcaption className={styles.caption}>
          <span className={styles.title} title={title}>
            {title ?? 'Audio'}
          </span>
          <span className={styles.duration}>{formatDuration(durationSeconds)}</span>
        </figcaption>
        <audio className={styles.audio} src={src} controls preload="metadata" aria-label={alt}>
          Your browser can’t play this audio.
        </audio>
      </div>
    </figure>
  );
}
