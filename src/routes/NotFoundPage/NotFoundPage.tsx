import { Link } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import styles from './NotFoundPage.module.css';

export interface NotFoundPageProps {
  /** What wasn't found, e.g. "post". Defaults to a generic page message. */
  thing?: string;
}

/** Shown for unknown URLs, and (from later branches) for unknown post or user IDs. */
export function NotFoundPage({ thing = 'page' }: NotFoundPageProps) {
  useDocumentTitle('Not found');
  return (
    <section className={styles.notFound} aria-labelledby="not-found-title">
      <p className={styles.code} aria-hidden="true">
        404
      </p>
      <h1 id="not-found-title">We couldn’t find that {thing}</h1>
      <p className={styles.message}>It may have been removed, or the link might be wrong.</p>
      <Link to="/feed" className={styles.action}>
        Back to the feed
      </Link>
    </section>
  );
}
