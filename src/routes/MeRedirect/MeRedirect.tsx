import { Navigate } from 'react-router';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';

/** /me: your own profile (specs/stage-1.md §14.3). */
export function MeRedirect() {
  return <Navigate to={`/users/${useCurrentUserId()}`} replace />;
}
