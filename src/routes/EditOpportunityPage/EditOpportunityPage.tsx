import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { BackLink } from '../../components/BackLink';
import buttons from '../../components/Button/Button.module.css';
import { Dialog } from '../../components/Dialog';
import { OpportunityForm } from '../../components/OpportunityForm';
import { OrganizerOnly } from '../../components/OrganizerOnly';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getOpportunityById, updateOpportunity } from '../../services';
import type { OpportunityInput } from '../../types';
import { pluralize } from '../../utils/format';
import { readFrom } from '../../utils/navigation';
import { opportunityToDraft, SubmitCancelled } from '../../utils/opportunityValidation';
import { NotFoundPage } from '../NotFoundPage';
import styles from './EditOpportunityPage.module.css';

/** /opportunities/:opportunityId/edit: the create form, prefilled (product §13.5). Organizer only. */
export function EditOpportunityPage() {
  const { opportunityId = '' } = useParams();
  return <EditScreen key={opportunityId} opportunityId={opportunityId} />;
}

function EditScreen({ opportunityId }: { opportunityId: string }) {
  const [now] = useState(() => new Date());
  const navigate = useNavigate();
  const location = useLocation();
  const from = readFrom(location.state);
  const load = useCallback(() => getOpportunityById(opportunityId), [opportunityId]);
  const result = useAsync(load);
  const opportunity = result.data;
  const draft = useMemo(() => (opportunity ? opportunityToDraft(opportunity) : undefined), [opportunity]);
  // The postponement question waits for an answer: resolve(true) saves, resolve(false) goes back to the form.
  const [confirming, setConfirming] = useState<((answer: boolean) => void) | undefined>();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  let title = 'Edit';
  if (opportunity) title = `Edit: ${opportunity.title}`;
  else if (opportunity === null) title = 'Not found';
  useDocumentTitle(title);

  const participants = opportunity ? opportunity.spots.confirmed + opportunity.spots.pending + opportunity.spots.waitlisted : 0;

  const save = useCallback(
    async (input: OpportunityInput) => {
      if (!draft) return;
      const moved =
        draft.eventDate !== '' && (input.eventDate !== draft.eventDate || input.startTime !== draft.startTime || input.timeZone !== draft.timeZone);
      if (moved && participants > 0) {
        const answer = await new Promise<boolean>((resolve) => {
          setConfirming(() => resolve);
        });
        setConfirming(undefined);
        if (!answer) throw new SubmitCancelled();
      }
      await updateOpportunity(opportunityId, input);
      if (!mountedRef.current) return;
      // Replaces the form's entry, so Back from the opportunity goes where Edit was opened from.
      await navigate(`/opportunities/${opportunityId}`, { replace: true, state: { ...(from ? { from } : {}), saved: true } });
    },
    [draft, participants, opportunityId, navigate, from],
  );

  if (result.status === 'error') throw result.error;
  if (opportunity === null) return <NotFoundPage thing="opportunity" />;
  if (opportunity && !opportunity.isMine) return <OrganizerOnly opportunityId={opportunityId} />;
  if (opportunity?.status === 'cancelled') return <OrganizerOnly opportunityId={opportunityId} title="A cancelled opportunity can’t be edited" />;

  return (
    <div className={styles.page}>
      <BackLink />
      <header className={styles.header}>
        <h1>Edit opportunity</h1>
        {opportunity && <p className={styles.subtitle}>{opportunity.title}</p>}
      </header>
      {opportunity && draft ? (
        <OpportunityForm now={now} initialDraft={draft} onSubmit={save} submitLabel="Save changes" savingLabel="Saving…" />
      ) : (
        <Skeleton variant="post" count={1} label="Loading the opportunity…" />
      )}
      {confirming && (
        <Dialog
          title="Change the date?"
          onClose={() => {
            confirming(false);
          }}
        >
          <p>
            Participants will see this as a postponement: the old date stays in the notice, and{' '}
            {pluralize(participants, 'person', 'people')} will be notified.
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={buttons.secondary}
              onClick={() => {
                confirming(false);
              }}
            >
              Keep editing
            </button>
            <button
              type="button"
              className={buttons.primary}
              onClick={() => {
                confirming(true);
              }}
            >
              Save as a postponement
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
