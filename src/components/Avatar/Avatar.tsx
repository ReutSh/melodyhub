import { Link } from 'react-router';
import { cx } from '../../utils/cx';
import styles from './Avatar.module.css';

export interface AvatarProps {
  src: string;
  /** Usually the person's name. Use "" when a visible name sits right next to it. */
  alt: string;
  size: 'sm' | 'md' | 'lg';
  /** Makes the avatar a link (e.g. to the profile). */
  to?: string;
}

const PIXELS = { sm: 32, md: 44, lg: 112 } as const;

export function Avatar({ src, alt, size, to }: AvatarProps) {
  const image = (
    <img
      className={cx(styles.avatar, styles[size])}
      src={src}
      alt={alt}
      width={PIXELS[size]}
      height={PIXELS[size]}
      // The large profile avatar is near the top of the page, so it loads right away.
      loading={size === 'lg' ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
  if (!to) return image;
  return (
    <Link to={to} className={styles.link} tabIndex={alt ? undefined : -1} aria-hidden={alt ? undefined : true}>
      {image}
    </Link>
  );
}
