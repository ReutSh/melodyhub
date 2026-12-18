import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { BackLink } from '../../components/BackLink';
import { OpportunityForm } from '../../components/OpportunityForm';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { createOpportunity } from '../../services';
import type { OpportunityInput } from '../../types';
import { readFrom } from '../../utils/navigation';
import styles from './CreateOpportunityPage.module.css';

/** /opportunities/new: Create an Opportunity (specs/stage-1-improvements.md §8.5). */
export function CreateOpportunityPage() {
  // Fixed for the life of the form, so validation doesn't re-run on a new "now" every render.
  const [now] = useState(() => new Date());
  useDocumentTitle('Create an Opportunity');
  const location = useLocation();
  const navigate = useNavigate();
  const from = readFrom(location.state);
  // If the user leaves while publishing, don't pull them back to the new opportunity afterwards.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Replaces the form's history entry, passing on its own Back context, so Back from the new
  // opportunity lands where the user came from (specs/stage-1-improvements.md §5).
  const publish = useCallback(
    async (input: OpportunityInput) => {
      const created = await createOpportunity(input);
      if (!mountedRef.current) return;
      await navigate(`/opportunities/${created.id}`, { replace: true, state: { ...(from ? { from } : {}), published: true } });
    },
    [from, navigate],
  );

  return (
    <div className={styles.page}>
      <BackLink />
      <header className={styles.header}>
        <h1>Create an Opportunity</h1>
        <p className={styles.subtitle}>Find musicians for a gig, a project, a jam session or a sub, or post an event.</p>
      </header>
      <OpportunityForm now={now} onSubmit={publish} />
    </div>
  );
}
