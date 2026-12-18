import { Navigate } from 'react-router';
import type { RouteObject } from 'react-router';
import { ConversationPage } from '../routes/ConversationPage';
import { CreateOpportunityPage } from '../routes/CreateOpportunityPage';
import { FeedPage } from '../routes/FeedPage';
import { MeRedirect } from '../routes/MeRedirect';
import { MessagesPage } from '../routes/MessagesPage';
import { NotFoundPage } from '../routes/NotFoundPage';
import { OpportunityPage } from '../routes/OpportunityPage';
import { PostPage } from '../routes/PostPage';
import { PrivacySettingsPage } from '../routes/PrivacySettingsPage';
import { ProfilePage } from '../routes/ProfilePage';
import { RouteErrorPage } from '../routes/RouteErrorPage';
import { AppLayout } from './AppLayout';

/**
 * Stage 1 routes (specs/stage-1.md §3, §14.3; specs/stage-1-improvements.md §8.3). Every screen renders inside AppLayout.
 * Kept apart from the browser router so tests can render the same tree in a memory router.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    // Fallback if the layout itself fails.
    errorElement: <RouteErrorPage />,
    children: [
      {
        // Screen errors render inside the layout, so the navigation stays usable.
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <Navigate to="/feed" replace /> },
          { path: 'feed', element: <FeedPage /> },
          { path: 'posts/:postId', element: <PostPage /> },
          { path: 'users/:userId', element: <ProfilePage /> },
          { path: 'opportunities/new', element: <CreateOpportunityPage /> },
          { path: 'opportunities/:opportunityId', element: <OpportunityPage /> },
          { path: 'me', element: <MeRedirect /> },
          { path: 'messages', element: <MessagesPage /> },
          { path: 'messages/:conversationId', element: <ConversationPage /> },
          { path: 'settings/privacy', element: <PrivacySettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
