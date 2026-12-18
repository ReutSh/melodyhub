import { Navigate } from 'react-router';
import type { RouteObject } from 'react-router';
import { CalendarPage } from '../routes/CalendarPage';
import { ConversationPage } from '../routes/ConversationPage';
import { CreateOpportunityPage } from '../routes/CreateOpportunityPage';
import { EditOpportunityPage } from '../routes/EditOpportunityPage';
import { ManageOpportunityPage } from '../routes/ManageOpportunityPage';
import { FeedPage } from '../routes/FeedPage';
import { MeRedirect } from '../routes/MeRedirect';
import { MessagesPage } from '../routes/MessagesPage';
import { MyCalendarPage } from '../routes/MyCalendarPage';
import { NotFoundPage } from '../routes/NotFoundPage';
import { OpportunitiesPage } from '../routes/OpportunitiesPage';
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
          { path: 'opportunities', element: <OpportunitiesPage /> },
          { path: 'opportunities/new', element: <CreateOpportunityPage /> },
          { path: 'opportunities/calendar', element: <CalendarPage /> },
          { path: 'opportunities/:opportunityId', element: <OpportunityPage /> },
          { path: 'opportunities/:opportunityId/edit', element: <EditOpportunityPage /> },
          { path: 'opportunities/:opportunityId/manage', element: <ManageOpportunityPage /> },
          { path: 'me', element: <MeRedirect /> },
          { path: 'me/calendar', element: <MyCalendarPage /> },
          { path: 'messages', element: <MessagesPage /> },
          { path: 'messages/:conversationId', element: <ConversationPage /> },
          { path: 'settings/privacy', element: <PrivacySettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
