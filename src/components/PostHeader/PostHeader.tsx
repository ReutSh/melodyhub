import { Link } from 'react-router';
import type { User } from '../../types';
import { Avatar } from '../Avatar';
import { Timestamp } from '../Timestamp';
import styles from './PostHeader.module.css';

export interface PostHeaderProps {
  author: User;
  createdAt: string;
  /** id for the author's name, so the post's <article> can be labelled by it. */
  nameId?: string;
}

/** Author (avatar and name, both linking to the profile), handle and time. */
export function PostHeader({ author, createdAt, nameId }: PostHeaderProps) {
  const profilePath = `/users/${author.id}`;
  return (
    <header className={styles.header}>
      <Avatar name={author.name} src={author.avatarUrl} size="md" to={profilePath} decorative />
      <div className={styles.who}>
        <Link to={profilePath} className={styles.name} id={nameId} title={author.name}>
          {author.name}
        </Link>
        <span className={styles.handle} title={author.handle}>
          {author.handle}
        </span>
      </div>
      <Timestamp iso={createdAt} />
    </header>
  );
}
