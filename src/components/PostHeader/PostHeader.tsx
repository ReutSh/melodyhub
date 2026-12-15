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
      <Avatar src={author.avatarUrl} alt="" size="md" to={profilePath} />
      <div className={styles.who}>
        <Link to={profilePath} className={styles.name} id={nameId}>
          {author.name}
        </Link>
        <span className={styles.handle}>{author.handle}</span>
      </div>
      <Timestamp iso={createdAt} />
    </header>
  );
}
