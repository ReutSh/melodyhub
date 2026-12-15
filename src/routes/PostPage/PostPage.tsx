import { useParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

/** Placeholder: the real post screen is built in feature/post-page (specs/stage-1.md §12.7). */
export function PostPage() {
  const { postId } = useParams();
  useDocumentTitle('Post');
  return (
    <>
      <h1>Post</h1>
      <p>Post ID: {postId}</p>
    </>
  );
}
