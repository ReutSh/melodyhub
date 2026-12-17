import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { MediaAttachment, MediaType } from '../../types';
import { formatDuration } from '../../utils/format';
import { Icon } from '../Icon';
import type { IconName } from '../Icon';
import { ImageViewer } from '../ImageViewer';
import styles from './Gallery.module.css';

export interface GalleryProps {
  items: MediaAttachment[];
}

const ICONS: Record<MediaType, IconName> = { audio: 'music', video: 'video', image: 'image' };
const TYPE_LABELS: Record<MediaType, string> = { audio: 'Audio', video: 'Video', image: 'Photo' };

function thumbnailOf(media: MediaAttachment): string | undefined {
  return media.type === 'image' ? media.url : media.posterUrl;
}

function labelOf(media: MediaAttachment): string {
  const kind = TYPE_LABELS[media.type];
  const name = media.title ?? media.alt;
  return media.type === 'image' ? `${kind}: ${name}` : `${kind}: ${name} (${formatDuration(media.durationSeconds)})`;
}

/** A grid of thumbnails (2, then 3, then 4 columns). Each tile opens the post it belongs to. */
export function Gallery({ items }: GalleryProps) {
  const fromState = useFromState();
  return (
    <ul className={styles.grid}>
      {items.map((media) => {
        const thumbnail = thumbnailOf(media);
        return (
          <li key={media.id} className={styles.cell}>
            <Link to={`/posts/${media.postId}`} state={fromState} className={styles.tile} aria-label={labelOf(media)}>
              {thumbnail ? (
                <ImageViewer src={thumbnail} alt="" width={400} height={400} fit="cover" />
              ) : (
                <span className={styles.fallback}>
                  <Icon name={ICONS[media.type]} className={styles.fallbackIcon} />
                </span>
              )}
              {media.type !== 'image' && (
                <span className={styles.badge}>
                  <Icon name={ICONS[media.type]} className={styles.badgeIcon} />
                  {formatDuration(media.durationSeconds)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
