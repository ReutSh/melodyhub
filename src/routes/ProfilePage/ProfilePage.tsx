import { useCallback } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { EmptyState } from '../../components/EmptyState';
import { Gallery } from '../../components/Gallery';
import { Icon } from '../../components/Icon';
import { PostCard } from '../../components/PostCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { commentActions, getPostsByUser, getUserById, getUserMedia, setPostLiked, setPostShared } from '../../services';
import type { User } from '../../types';
import { cx } from '../../utils/cx';
import { formatMonthYear } from '../../utils/format';
import { NotFoundPage } from '../NotFoundPage';
import { ProfileActions } from './ProfileActions';
import styles from './ProfilePage.module.css';

/** /users/:userId: a musician's profile, media gallery and posts (specs/stage-1.md §3, §12.8). */
export function ProfilePage() {
  const { userId = '' } = useParams();
  const currentUserId = useCurrentUserId();
  const loadProfile = useCallback(
    async () => {
      // The three requests are independent, so they run in parallel.
      const [user, posts, media] = await Promise.all([
        getUserById(userId),
        getPostsByUser(userId),
        getUserMedia(userId),
      ]);
      return user ? { user, posts, media } : null;
    },
    [userId],
  );
  const result = useAsync(loadProfile);
  // undefined while loading, null when there's no such user.
  const profile = result.data;
  useScrollRestoreWhenReady(result.status === 'success');

  let title = 'Profile'; // while loading
  if (profile) title = profile.user.name;
  else if (profile === null) title = 'Not found';
  // Set every title here: this effect runs after NotFoundPage's and would overwrite it.
  useDocumentTitle(title);

  // Let the route's errorElement show the error, inside the layout (specs/stage-1.md §10).
  if (result.status === 'error') throw result.error;

  if (profile === null) {
    return <NotFoundPage thing="profile" />;
  }

  if (!profile) {
    return (
      <div className={styles.page}>
        <h1 className="visually-hidden">{title}</h1>
        <Skeleton variant="profile" label="Loading the profile…" />
        <Skeleton variant="post" count={2} label="Loading posts…" />
      </div>
    );
  }

  const { user, posts, media } = profile;
  return (
    <BackLabelProvider label={`${user.name}’s profile`}>
      <div className={styles.page}>
        <ProfileHeader user={user} isCurrentUser={user.id === currentUserId} />

        <section className={styles.section} aria-labelledby="media-title">
          <h2 id="media-title" className={styles.sectionTitle}>
            Media <span className={styles.count}>{media.length}</span>
          </h2>
          {media.length > 0 ? <Gallery items={media} /> : <EmptyState title="No media yet" size="compact" />}
        </section>

        <section className={styles.section} aria-labelledby="posts-title">
          <h2 id="posts-title" className={styles.sectionTitle}>
            Posts <span className={styles.count}>{posts.length}</span>
          </h2>
          {posts.length > 0 ? (
            <ol className={styles.posts} role="list" aria-label={`Posts by ${user.name}, newest first`}>
              {posts.map((post) => (
                <li key={post.id}>
                  <PostCard
                    post={post}
                    variant="compact"
                    onLikeChange={setPostLiked}
                    onShareChange={setPostShared}
                    commentActions={commentActions}
                    currentUserId={currentUserId}
                  />
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState title="No posts yet" size="compact" />
          )}
        </section>
      </div>
    </BackLabelProvider>
  );
}

interface ProfileHeaderProps {
  user: User;
  isCurrentUser: boolean;
}

function ProfileHeader({ user, isCurrentUser }: ProfileHeaderProps) {
  return (
    <header className={styles.header}>
      {/* Decorative: the cover is a mood image, and the name and avatar identify the musician.
          Without one, a soft gradient keeps the same shape. */}
      {user.coverUrl ? (
        <img className={styles.cover} src={user.coverUrl} alt="" width={1200} height={400} />
      ) : (
        <div className={cx(styles.cover, styles.coverFallback)} />
      )}

      <div className={styles.identity}>
        <span className={styles.avatar}>
          <Avatar name={user.name} src={user.avatarUrl} label={`${user.name}’s profile photo`} size="lg" />
        </span>
        <div className={styles.names}>
          <div className={styles.nameRow}>
            <h1 className={styles.name}>{user.name}</h1>
            {isCurrentUser && <span className={styles.you}>You</span>}
          </div>
          <p className={styles.handle}>{user.handle}</p>
        </div>
      </div>

      <ProfileActions user={user} isCurrentUser={isCurrentUser} />

      <div className={styles.about}>
        <div className={styles.intro}>
          {user.bio && <p className={styles.bio}>{user.bio}</p>}
          <ul className={styles.facts} role="list">
            {user.location && (
              <li>
                <Icon name="pin" />
                <span className="visually-hidden">Location: </span>
                {user.location}
              </li>
            )}
            <li>
              <Icon name="calendar" />
              Joined {formatMonthYear(user.createdAt)}
            </li>
            {!user.allowSharing && (
              <li>
                <Icon name="lock" />
                Sharing is off by default for {user.name}’s posts
              </li>
            )}
          </ul>
        </div>

        {(user.instruments.length > 0 || user.genres.length > 0) && (
          <dl className={styles.details}>
            <TagGroup label="Instruments" tags={user.instruments} />
            <TagGroup label="Genres" tags={user.genres} />
          </dl>
        )}
      </div>
    </header>
  );
}

interface TagGroupProps {
  label: string;
  tags: string[];
}

function TagGroup({ label, tags }: TagGroupProps) {
  if (tags.length === 0) return null;
  return (
    <div className={styles.tagGroup}>
      <dt className={styles.tagLabel}>{label}</dt>
      <dd>
        <ul className={styles.tags} role="list">
          {tags.map((tag) => (
            <li key={tag} className={styles.tag}>
              {tag}
            </li>
          ))}
        </ul>
      </dd>
    </div>
  );
}
