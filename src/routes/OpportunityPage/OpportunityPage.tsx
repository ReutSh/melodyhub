import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { BackLink } from '../../components/BackLink';
import { Icon } from '../../components/Icon';
import { OpportunityCard } from '../../components/OpportunityCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { exportIcs, getOpportunityById, opportunityActions } from '../../services';
import { openDirectConversation } from '../../services/messaging';
import { useFromState } from '../../hooks/useFromState';
import { downloadFile } from '../../utils/download';
import { readFrom } from '../../utils/navigation';
import { NotFoundPage } from '../NotFoundPage';
import styles from './OpportunityPage.module.css';

/** Router state the create and edit forms add when they open the opportunity: the message to show. */
function noticeFromState(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null) return undefined;
  if ((state as { published?: unknown }).published === true) return 'Your opportunity is published';
  if ((state as { saved?: unknown }).saved === true) return 'Your changes are saved';
  return undefined;
}

/**
 * /opportunities/:opportunityId: one opportunity with its contact and details (specs/stage-1-improvements.md §8.3).
 * Keyed by id: the router keeps this element mounted when only the id changes (e.g. Back from a new
 * opportunity to the one the form was opened from), and per-page state like the published flag must not carry over.
 */
export function OpportunityPage() {
  const { opportunityId = '' } = useParams();
  return <OpportunityScreen key={opportunityId} opportunityId={opportunityId} />;
}

function OpportunityScreen({ opportunityId }: { opportunityId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const fromState = useFromState();
  const loadOpportunity = useCallback(() => getOpportunityById(opportunityId), [opportunityId]);
  const result = useAsync(loadOpportunity);
  // undefined while loading, null when there's no such opportunity.
  const opportunity = result.data;
  useScrollRestoreWhenReady(result.status === 'success');

  // Read once: the flag is cleared from history below, so a refresh doesn't show the message again.
  const [notice] = useState(() => noticeFromState(location.state));
  const published = notice !== undefined;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const loaded = Boolean(opportunity);

  // Clear the flag once, keeping the Back context, so a refresh or Back/Forward doesn't announce it again.
  const clearedRef = useRef(false);
  useEffect(() => {
    if (!published || clearedRef.current) return;
    clearedRef.current = true;
    const from = readFrom(location.state);
    void navigate(`${location.pathname}${location.search}`, { replace: true, state: from ? { from } : null });
  }, [published, location, navigate]);

  useEffect(() => {
    if (published && loaded) headingRef.current?.focus();
  }, [published, loaded]);

  let title = 'Opportunity'; // while loading
  if (opportunity) title = opportunity.title;
  else if (opportunity === null) title = 'Not found';
  // Set every title here: this effect runs after NotFoundPage's and would overwrite it.
  useDocumentTitle(title);

  if (result.status === 'error') throw result.error;

  if (opportunity === null) {
    return <NotFoundPage thing="opportunity" />;
  }

  return (
    <BackLabelProvider label="this opportunity">
      <div className={styles.page}>
        <BackLink />

        {/* Always in the page (empty and zero-height until needed), so the message is announced. */}
        <div className={styles.status} role="status">
          {published && loaded && (
            <p className={styles.published}>
              <Icon name="check" />
              {notice}
            </p>
          )}
        </div>

        {opportunity ? (
          <OpportunityCard
            opportunity={opportunity}
            variant="full"
            actions={opportunityActions}
            headingRef={headingRef}
            onAddToCalendar={async () => {
              const file = await exportIcs({ opportunityId: opportunity.id }, { baseUrl: window.location.origin });
              downloadFile(file.filename, file.content, 'text/calendar;charset=utf-8');
            }}
            onMessageAuthor={async () => {
              const conversation = await openDirectConversation(opportunity.authorId);
              await navigate(`/messages/${conversation.id}`, { state: fromState });
            }}
          />
        ) : (
          <>
            {/* The card's title becomes the h1 once loaded. */}
            <h1 className="visually-hidden">{title}</h1>
            <Skeleton variant="post" count={1} label="Loading the opportunity…" />
          </>
        )}
      </div>
    </BackLabelProvider>
  );
}
