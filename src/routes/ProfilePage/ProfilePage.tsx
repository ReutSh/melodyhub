import { useParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

/** Placeholder: the real profile is built in feature/profile (specs/stage-1.md §12.8). */
export function ProfilePage() {
  const { userId } = useParams();
  useDocumentTitle('Profile');
  return (
    <>
      <h1>Profile</h1>
      <p>User ID: {userId}</p>
    </>
  );
}
