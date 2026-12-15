import { isRouteErrorResponse, Link, useNavigate, useRouteError } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { NotFoundPage } from '../NotFoundPage';
import styles from './RouteErrorPage.module.css';

/** Route errorElement: shown when a screen throws while rendering. */
export function RouteErrorPage() {
  const error = useRouteError();
  const navigate = useNavigate();
  const isNotFound = isRouteErrorResponse(error) && error.status === 404;
  // Set the title here only: the parent's effect runs after NotFoundPage's and would overwrite it.
  useDocumentTitle(isNotFound ? 'Not found' : 'Something went wrong');

  if (isNotFound) {
    return <NotFoundPage />;
  }

  return (
    <section className={styles.error} aria-labelledby="route-error-title">
      <h1 id="route-error-title">Something went wrong</h1>
      <p className={styles.message} role="alert">
        This screen couldn’t be loaded. Please try again.
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => void navigate(0)}>
          Try again
        </button>
        <Link to="/feed" className={styles.secondary}>
          Back to the feed
        </Link>
      </div>
    </section>
  );
}
