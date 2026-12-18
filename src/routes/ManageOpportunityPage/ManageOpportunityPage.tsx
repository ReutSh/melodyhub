import { useCallback, useEffect, useRef, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { BackLink } from '../../components/BackLink';
import buttons from '../../components/Button/Button.module.css';
import { Dialog } from '../../components/Dialog';
import { OrganizerOnly } from '../../components/OrganizerOnly';
import { Skeleton } from '../../components/Skeleton';
import { Timestamp } from '../../components/Timestamp';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFromState } from '../../hooks/useFromState';
import { countPeopleToNotify, getOpportunityById, getParticipants, setOpportunityStatus, setParticipationStatus } from '../../services';
import type { OpportunityWithDetails, ParticipantWithUser, StatusChange } from '../../types';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { formatSpots, formatStatusNotice, participationKindFor, STATUS_BADGES } from '../../utils/opportunity';
import { todayIn, utcToZonedParts, viewerTimeZone, zonedToUtc } from '../../utils/time';
import { NotFoundPage } from '../NotFoundPage';
import styles from './ManageOpportunityPage.module.css';

type Tab = 'pending' | 'confirmed' | 'waitlisted' | 'declined';
type Decision = 'confirmed' | 'declined' | 'waitlisted';
const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'waitlisted', label: 'Waitlisted' },
  { value: 'declined', label: 'Declined' },
];
const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab.value === value);

/** A rule's or the organizer check's own message, or a general one. */
const messageOf = (error: unknown, fallback: string): string =>
  error instanceof Error && (error.name === 'OpportunityRuleError' || error.name === 'OrganizerOnlyError') ? error.message : fallback;

interface Loaded {
  opportunity: OpportunityWithDetails;
  people: ParticipantWithUser[];
  notify: number;
}

/** /opportunities/:opportunityId/manage (product §13.5): spots, people in tabs, and the status actions. Organizer only. */
export function ManageOpportunityPage() {
  const { opportunityId = '' } = useParams();
  return <ManageScreen key={opportunityId} opportunityId={opportunityId} />;
}

function ManageScreen({ opportunityId }: { opportunityId: string }) {
  const [params] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: Tab = isTab(tabParam) ? tabParam : 'pending';
  const fromState = useFromState();
  const [state, setState] = useState<Loaded | null | 'forbidden'>();
  const [loadError, setLoadError] = useState<Error>();
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [dialog, setDialog] = useState<'postpone' | 'cancel'>();
  // Decisions still being saved: the People section is aria-busy until they're done.
  const [saving, setSaving] = useState(0);
  const savingRef = useRef(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLHeadingElement>(null);

  // In parallel. The organizer-only reads fail for anyone else, or for an unknown id: the first read
  // says which, and any other failure is rethrown.
  const reload = useCallback(async () => {
    let failure: unknown;
    const hold = (error: unknown) => {
      failure = error;
      return undefined;
    };
    const [opportunity, people, notify] = await Promise.all([
      getOpportunityById(opportunityId),
      getParticipants(opportunityId).catch(hold),
      countPeopleToNotify(opportunityId).catch(hold),
    ]);
    if (!opportunity) return null;
    if (!opportunity.isMine) return 'forbidden' as const;
    if (!people || notify === undefined) throw failure instanceof Error ? failure : new Error('Couldn’t load the people');
    return { opportunity, people, notify };
  }, [opportunityId]);

  useEffect(() => {
    let ignore = false;
    reload().then(
      (loaded) => {
        if (!ignore) setState(loaded);
      },
      (reason: unknown) => {
        if (!ignore) setLoadError(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
    return () => {
      ignore = true;
    };
  }, [reload]);

  const loaded = typeof state === 'object' && state !== null ? state : undefined;
  let title = 'Manage';
  if (loaded) title = `Manage: ${loaded.opportunity.title}`;
  else if (state === null) title = 'Not found';
  useDocumentTitle(title);

  if (loadError) throw loadError;
  if (state === null) return <NotFoundPage thing="opportunity" />;
  if (state === 'forbidden') return <OrganizerOnly opportunityId={opportunityId} />;
  if (!loaded) {
    return (
      <div className={styles.page}>
        <BackLink />
        <h1 className="visually-hidden">Manage</h1>
        <Skeleton variant="post" count={1} label="Loading…" />
      </div>
    );
  }

  const { opportunity, people, notify } = loaded;
  const cancelled = opportunity.status === 'cancelled';
  const isEvent = opportunity.type === 'event';
  const noun = isEvent ? 'event' : 'opportunity';
  const counts = Object.fromEntries(TABS.map(({ value }) => [value, people.filter((p) => p.status === value).length])) as Record<Tab, number>;
  const spots = { total: opportunity.spots.total, confirmed: counts.confirmed, waitlisted: counts.waitlisted, pending: counts.pending };
  const shown = people.filter((p) => p.status === tab);
  const notice = formatStatusNotice(opportunity);
  const badge = STATUS_BADGES[opportunity.status];
  const applications = participationKindFor(opportunity) === 'application';

  /** Replaces what's shown with the saved truth, unless more decisions are still on their way. */
  const refresh = () => {
    reload().then(
      (next) => {
        if (savingRef.current === 0 && next && next !== 'forbidden') setState(next);
      },
      () => {
        // The screen keeps what it shows; the next action or visit loads again.
      },
    );
  };

  /** Moves a person at once; puts them back with a message if the save fails, then reloads the truth. */
  const decide = (person: ParticipantWithUser, status: Decision) => {
    const previous = person.status;
    setError('');
    setState((current) =>
      typeof current === 'object' && current !== null
        ? { ...current, people: current.people.map((p) => (p.id === person.id ? { ...p, status } : p)) }
        : current,
    );
    setAnnouncement(`${person.user.name} moved to ${TABS.find((t) => t.value === status)?.label ?? status}`);
    panelRef.current?.focus();
    savingRef.current += 1;
    setSaving(savingRef.current);
    setParticipationStatus(person.id, status)
      .finally(() => {
        savingRef.current -= 1;
        setSaving(savingRef.current);
      })
      .then(refresh, (reason: unknown) => {
        setState((current) =>
          typeof current === 'object' && current !== null
            ? { ...current, people: current.people.map((p) => (p.id === person.id ? { ...p, status: previous } : p)) }
            : current,
        );
        setAnnouncement('');
        setError(messageOf(reason, `Couldn’t update ${person.user.name}. Please try again.`));
      });
  };

  /** Saves a status change, then reloads (reopening can promote people) and puts focus on the title. */
  const changeStatus = async (change: StatusChange, done: string) => {
    setError('');
    try {
      const opportunityNext = await setOpportunityStatus(opportunityId, change);
      setState((current) => (typeof current === 'object' && current !== null ? { ...current, opportunity: opportunityNext } : current));
      setAnnouncement(done);
      setDialog(undefined);
      // The button that was used may be gone (Cancel removes them all): the title keeps focus on the page.
      titleRef.current?.focus();
      refresh();
    } catch (reason) {
      throw new Error(messageOf(reason, 'That didn’t work. Please try again.'), { cause: reason });
    }
  };

  const quick = (change: StatusChange, done: string) => {
    changeStatus(change, done).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : 'That didn’t work. Please try again.');
    });
  };

  const organizerSet = opportunity.statusSource === 'organizer';
  // Reopen undoes "Mark as full". A postponement stays until the organizer postpones again with a date.
  const canReopen = organizerSet && (opportunity.status === 'full' || opportunity.status === 'waitlist');
  const decisionButtons = (person: ParticipantWithUser) => {
    const options: { status: Decision; label: string }[] = [];
    if (person.status !== 'confirmed') options.push({ status: 'confirmed', label: person.status === 'waitlisted' ? 'Confirm' : 'Approve' });
    if (person.status !== 'declined' && applications) options.push({ status: 'declined', label: 'Decline' });
    if (person.status !== 'waitlisted') options.push({ status: 'waitlisted', label: 'Waitlist' });
    return options;
  };

  return (
    <BackLabelProvider label="Manage">
      <div className={styles.page}>
        <BackLink />
        <header className={styles.header}>
          <p className={styles.eyebrow}>Manage {noun}</p>
          <h1 ref={titleRef} tabIndex={-1} className={styles.title}>{cancelled ? <s>{opportunity.title}</s> : opportunity.title}</h1>
          <p className={styles.links}>
            <Link to={`/opportunities/${opportunityId}`} state={fromState}>
              View the {noun}
            </Link>
            {!cancelled && (
              <Link to={`/opportunities/${opportunityId}/edit`} state={fromState}>
                Edit
              </Link>
            )}
          </p>
          {badge && <span className={cx(styles.badge, styles[`status-${opportunity.status}`])}>{badge}</span>}
          {notice && <p className={styles.notice}>{notice}</p>}
        </header>

        <div className={styles.live} role="status">
          {announcement}
        </div>
        <p className={styles.error} role="alert">
          {error}
        </p>

        <section className={styles.card} aria-labelledby="spots-title">
          <h2 id="spots-title" className={styles.sectionTitle}>
            Spots
          </h2>
          <p className={styles.meterText}>{formatSpots(opportunity, spots)}</p>
          {spots.total !== null && (
            <div className={styles.meter} aria-hidden="true">
              <span style={{ width: `${String(Math.min(100, (spots.confirmed / spots.total) * 100))}%` }} />
            </div>
          )}
          <p className={styles.small}>
            {counts.pending} pending · {counts.waitlisted} waitlisted
          </p>
        </section>

        <section className={styles.card} aria-labelledby="people-title" aria-busy={saving > 0 ? 'true' : undefined}>
          <h2 id="people-title" className={styles.sectionTitle}>
            People
          </h2>
          <nav aria-label="People by status">
            <ul className={styles.tabs}>
              {TABS.map(({ value, label }) => (
                <li key={value}>
                  <Link
                    to={{ search: value === 'pending' ? '' : `?tab=${value}` }}
                    replace
                    className={styles.tab}
                    aria-current={tab === value ? 'page' : undefined}
                  >
                    {label} <span className={styles.tabCount}>{counts[value]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <h3 ref={panelRef} tabIndex={-1} className={styles.panelTitle}>
            {TABS.find((t) => t.value === tab)?.label} ({shown.length})
          </h3>
          {shown.length === 0 ? (
            <p className={styles.small}>No one here.</p>
          ) : (
            <ul className={styles.people}>
              {shown.map((person) => (
                <li key={person.id} className={styles.person}>
                  <div className={styles.personHead}>
                    <Avatar name={person.user.name} src={person.user.avatarUrl} size="sm" to={`/users/${person.user.id}`} decorative />
                    <div>
                      <Link to={`/users/${person.user.id}`} state={fromState} className={styles.personName}>
                        {person.user.name}
                      </Link>
                      <p className={styles.small}>
                        {person.kind === 'application' ? 'Applied' : person.kind === 'rsvp' ? 'RSVPed' : 'Registered'} <Timestamp iso={person.createdAt} />
                      </p>
                    </div>
                  </div>
                  {person.message && <p className={styles.message}>“{person.message}”</p>}
                  {!cancelled && (
                    <div className={styles.personActions}>
                      {decisionButtons(person).map((option) => (
                        <button
                          key={option.status}
                          type="button"
                          className={option.status === 'confirmed' ? buttons.primary : buttons.secondary}
                          aria-label={`${option.label} ${person.user.name}`}
                          onClick={() => {
                            decide(person, option.status);
                          }}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {!cancelled && (
          <section className={styles.card} aria-labelledby="status-title">
            <h2 id="status-title" className={styles.sectionTitle}>
              Status
            </h2>
            <div className={styles.statusActions}>
              {canReopen ? (
                <button
                  type="button"
                  className={buttons.secondary}
                  onClick={() => {
                    quick({ status: 'open' }, 'Reopened: spots now update automatically');
                  }}
                >
                  Reopen
                </button>
              ) : (
                !organizerSet &&
                opportunity.status !== 'full' && (
                  <button
                    type="button"
                    className={buttons.secondary}
                    onClick={() => {
                      quick({ status: 'full' }, 'Marked as full');
                    }}
                  >
                    Mark as full
                  </button>
                )
              )}
              <button
                type="button"
                className={buttons.secondary}
                onClick={() => {
                  setDialog('postpone');
                }}
              >
                Postpone
              </button>
              <button
                type="button"
                className={buttons.danger}
                onClick={() => {
                  setDialog('cancel');
                }}
              >
                Cancel {noun}
              </button>
            </div>
          </section>
        )}

        {dialog === 'cancel' && (
          <CancelDialog
            noun={noun}
            notify={notify}
            onClose={() => {
              setDialog(undefined);
            }}
            onConfirm={(reason) => changeStatus({ status: 'cancelled', ...(reason ? { reason } : {}) }, `The ${noun} is cancelled`)}
          />
        )}
        {dialog === 'postpone' && (
          <PostponeDialog
            noun={noun}
            notify={notify}
            opportunity={opportunity}
            onClose={() => {
              setDialog(undefined);
            }}
            onConfirm={(change) => changeStatus(change, `The ${noun} is postponed`)}
          />
        )}
      </div>
    </BackLabelProvider>
  );
}

interface ConfirmProps {
  noun: string;
  notify: number;
  onClose: () => void;
}

const notifyLine = (notify: number) =>
  notify === 0 ? 'No one has responded or saved it yet.' : `${pluralize(notify, 'person', 'people')} will be notified.`;

function CancelDialog({ noun, notify, onClose, onConfirm }: ConfirmProps & { onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    onConfirm(reason.trim()).catch((reasonError: unknown) => {
      setBusy(false);
      setError(reasonError instanceof Error ? reasonError.message : 'That didn’t work. Please try again.');
    });
  };
  return (
    <Dialog title={`Cancel this ${noun}?`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className={styles.dialogText}>Cancelling is final. {notifyLine(notify)}</p>
        <label className={styles.label} htmlFor="cancel-reason">
          Reason <span className={styles.optional}>(optional, shown to everyone)</span>
        </label>
        <input
          id="cancel-reason"
          className={styles.input}
          maxLength={200}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
        <p className={styles.error} role="alert">
          {error}
        </p>
        <div className={styles.dialogActions}>
          <button type="button" className={buttons.secondary} onClick={onClose}>
            Keep it
          </button>
          <button type="submit" className={buttons.danger} aria-disabled={busy ? 'true' : undefined}>
            {busy ? 'Cancelling…' : `Cancel ${noun}`}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function PostponeDialog({
  noun,
  notify,
  opportunity,
  onClose,
  onConfirm,
}: ConfirmProps & { opportunity: OpportunityWithDetails; onConfirm: (change: StatusChange) => Promise<void> }) {
  const zone = opportunity.timeZone ?? viewerTimeZone();
  const start = opportunity.startsAt ? utcToZonedParts(opportunity.startsAt, zone) : undefined;
  const [mode, setMode] = useState<'date' | 'tba'>('date');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(start?.time ?? '20:00');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (mode === 'date' && (!date || !time)) {
      setError('Choose the new date and time, or “To be announced”.');
      return;
    }
    setBusy(true);
    setError('');
    const change: StatusChange = {
      status: 'postponed',
      ...(mode === 'date' ? { startsAt: zonedToUtc(date, time, zone), timeZone: zone } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };
    onConfirm(change).catch((reasonError: unknown) => {
      setBusy(false);
      setError(reasonError instanceof Error ? reasonError.message : 'That didn’t work. Please try again.');
    });
  };
  return (
    <Dialog title={`Postpone this ${noun}?`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className={styles.dialogText}>{notifyLine(notify)} They can withdraw if the new date doesn’t work.</p>
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>New date</legend>
          <label className={styles.radio}>
            <input
              type="radio"
              name="postpone-mode"
              checked={mode === 'date'}
              onChange={() => {
                setMode('date');
              }}
            />
            A new date
          </label>
          {mode === 'date' && (
            <div className={styles.row}>
              <label className={styles.inline}>
                Date
                <input
                  type="date"
                  className={styles.input}
                  min={todayIn(zone)}
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                  }}
                />
              </label>
              <label className={styles.inline}>
                Start time
                <input
                  type="time"
                  className={styles.input}
                  value={time}
                  onChange={(event) => {
                    setTime(event.target.value);
                  }}
                />
              </label>
            </div>
          )}
          <label className={styles.radio}>
            <input
              type="radio"
              name="postpone-mode"
              checked={mode === 'tba'}
              onChange={() => {
                setMode('tba');
              }}
            />
            To be announced (responses pause)
          </label>
        </fieldset>
        <label className={styles.label} htmlFor="postpone-reason">
          Reason <span className={styles.optional}>(optional, shown to everyone)</span>
        </label>
        <input
          id="postpone-reason"
          className={styles.input}
          maxLength={200}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
        <p className={styles.hint}>Times are in {zone.replace(/_/g, ' ')}, where it happens.</p>
        <p className={styles.error} role="alert">
          {error}
        </p>
        <div className={styles.dialogActions}>
          <button type="button" className={buttons.secondary} onClick={onClose}>
            Keep the date
          </button>
          <button type="submit" className={buttons.primary} aria-disabled={busy ? 'true' : undefined}>
            {busy ? 'Postponing…' : 'Postpone'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
