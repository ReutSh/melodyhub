import { useState } from 'react';
import { Link } from 'react-router';
import { getAvatarColorIndex, getInitials } from '../../utils/avatar';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon';
import styles from './Avatar.module.css';

export interface AvatarProps {
  /** Used for the initials, the color and the default label. */
  name: string;
  /** Photo URL. Without one, or if it fails to load, initials are shown. */
  src?: string;
  size: 'sm' | 'md' | 'lg';
  /**
   * true when the name is shown right next to the avatar: it's then hidden from assistive tech,
   * and as a link it's left out of the Tab order, because the name link does the same job.
   */
  decorative?: boolean;
  /** Accessible label when not decorative. Defaults to the name. */
  label?: string;
  /** Makes the avatar a link (e.g. to the profile). */
  to?: string;
}

const PIXELS = { sm: 32, md: 44, lg: 112 } as const;
const COLOR_CLASSES = [styles.color1, styles.color2, styles.color3, styles.color4];

export function Avatar({ name, src, size, decorative: decorativeProp = false, label = name, to }: AvatarProps) {
  // With nothing to announce (empty name, no label), hide it rather than give it an empty name.
  const decorative = decorativeProp || label.trim() === '';
  // Remember which URL failed, so a new src is tried again.
  const [failedSrc, setFailedSrc] = useState<string>();
  const showPhoto = src !== undefined && src !== '' && src !== failedSrc;
  const alt = decorative ? '' : label;

  let avatar;
  if (showPhoto) {
    avatar = (
      <img
        className={cx(styles.avatar, styles[size])}
        src={src}
        alt={alt}
        width={PIXELS[size]}
        height={PIXELS[size]}
        // The large profile avatar is near the top of the page, so it loads right away.
        loading={size === 'lg' ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => {
          setFailedSrc(src);
        }}
      />
    );
  } else {
    const initials = getInitials(name);
    avatar = (
      <span
        className={cx(styles.avatar, styles.fallback, styles[size], COLOR_CLASSES[getAvatarColorIndex(name)])}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : alt}
        aria-hidden={decorative ? true : undefined}
      >
        {initials ? <span aria-hidden="true">{initials}</span> : <Icon name="person" />}
      </span>
    );
  }

  if (!to) return avatar;
  return (
    <Link to={to} className={styles.link} tabIndex={decorative ? -1 : undefined} aria-hidden={decorative ? true : undefined}>
      {avatar}
    </Link>
  );
}
