import { useId, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { ContactMethod, OpportunityType, OpportunityWithDetails, Participation, ParticipationStatus, Spots } from '../../types';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import {
  formatCompensation,
  formatDeadline,
  formatEventWhen,
  formatMoney,
  formatParticipationFee,
  formatPlace,
  formatSpots,
  formatStatusNotice,
  isPastOpportunity,
  participationKindFor,
  scheduledStart,
  STATUS_BADGES,
  statusAfterMyChange,
  typeLabel,
} from '../../utils/opportunity';
import { Avatar } from '../Avatar';
import { Icon, OPPORTUNITY_TYPE_ICONS } from '../Icon';
import type { IconName } from '../Icon';
import { ParticipationAction } from '../ParticipationAction';
import { SaveButton } from '../SaveButton';
import { Timestamp } from '../Timestamp';
import styles from './OpportunityCard.module.css';

/** The writes a card needs; the screen passes the service functions (components never import services). */
export interface OpportunityActions {
  respond: (opportunityId: string, options: { message?: string }) => Promise<Participation>;
  withdraw: (opportunityId: string) => Promise<Participation>;
  setSaved: (opportunityId: string, saved: boolean) => Promise<{ saved: boolean }>;
}

export interface OpportunityCardProps {
  opportunity: OpportunityWithDetails;
  /** 'compact' (feed, hub): the whole card opens the opportunity. 'full' (its page): contact and gig details too. */
  variant: 'compact' | 'full';
  actions: OpportunityActions;
  /** The full variant's title is the page's h1; the page moves focus to it after publishing. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Decides whether the date and deadline have passed. Defaults to now. */
  now?: Date;
  /** The zone times are shown in. Defaults to the browser's. */
  viewerZone?: string;
  /**
   * For contact by message: opens the conversation with the author (the full variant). Rejects with
   * the reason to show, e.g. "Marisol Vega isn't accepting new messages".
   */
  onMessageAuthor?: () => Promise<void>;
  /** Full variant: downloads this opportunity as an .ics file. Shown when it has a date or a deadline. */
  onAddToCalendar?: () => Promise<void>;
}

const counted = (status: ParticipationStatus | undefined) => ({
  confirmed: status === 'confirmed' ? 1 : 0,
  waitlisted: status === 'waitlisted' ? 1 : 0,
  pending: status === 'pending' ? 1 : 0,
});

/** The loaded spots, adjusted for my own change since (the server's count catches up on the next load). */
function adjustSpots(spots: Spots, loaded: ParticipationStatus | undefined, shown: ParticipationStatus | undefined): Spots {
  const before = counted(loaded);
  const after = counted(shown);
  return {
    total: spots.total,
    confirmed: spots.confirmed - before.confirmed + after.confirmed,
    waitlisted: spots.waitlisted - before.waitlisted + after.waitlisted,
    pending: spots.pending - before.pending + after.pending,
  };
}

/** What the people needed are called, per type: "2 musicians", "1 replacement". */
const NEEDED_NOUN: Readonly<Record<Exclude<OpportunityType, 'event'>, string>> = {
  gig: 'musician',
  collaboration: 'collaborator',
  jam: 'participant',
  replacement: 'replacement',
};

const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase('en') + text.slice(1);

/** A phone number as a tel: URL: digits, with a leading + kept. */
const telHref = (phone: string): string => `tel:${phone.trim().startsWith('+') ? '+' : ''}${phone.replace(/\D/g, '')}`;

function Tags({ items, label }: { items: string[]; label: string }) {
  return (
    <ul className={styles.tags} aria-label={label}>
      {items.map((item) => (
        <li key={item} className={styles.tag}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function Fact({ icon, label, children, emphasized = false }: { icon: IconName; label: string; children: ReactNode; emphasized?: boolean }) {
  return (
    <div className={cx(styles.fact, emphasized && styles.emphasized)}>
      <dt>
        <Icon name={icon} className={styles.factIcon} />
        <span className="visually-hidden">{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

interface ContactProps {
  contact: ContactMethod;
  name: string;
  own: boolean;
  /** After the date: the method is still named, without a button (nothing to respond to). */
  past: boolean;
  onMessage: (() => Promise<void>) | undefined;
}

/** "Message {name}": opens the conversation, or says why it can't. */
function MessageAuthor({ name, onMessage }: { name: string; onMessage: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.messageButton}
        aria-disabled={busy ? 'true' : undefined}
        onClick={() => {
          if (busy) return;
          setBusy(true);
          setError('');
          onMessage().then(
            () => {
              setBusy(false);
            },
            (reason: unknown) => {
              setBusy(false);
              setError(reason instanceof Error && reason.name !== 'Error' ? reason.message : 'Couldn’t open the conversation. Please try again.');
            },
          );
        }}
      >
        <Icon name="comment" />
        Message {name}
      </button>
      <p className={styles.note} role="alert">
        {error}
      </p>
    </>
  );
}

function Contact({ contact, name, own, past, onMessage }: ContactProps) {
  switch (contact.method) {
    case 'email':
      return (
        <a href={`mailto:${contact.value}`} className={styles.contactLink}>
          <Icon name="mail" />
          {contact.value}
        </a>
      );
    case 'phone':
      return (
        <a href={telHref(contact.value)} className={styles.contactLink}>
          <Icon name="phone" />
          {contact.value}
        </a>
      );
    case 'message':
      return own || past || !onMessage ? (
        <p className={styles.contactText}>
          <Icon name="comment" />
          {own ? 'People message you on MelodyHub' : `Message ${name} on MelodyHub`}
        </p>
      ) : (
        <MessageAuthor name={name} onMessage={onMessage} />
      );
  }
}

/**
 * An opportunity or event (specs/stage-1-improvements.md §8.4, specs/stage-1.md §14.5): type and status
 * badges, the postponed or cancelled notice, when and where, spots, the deadline, then the action
 * (product §13.2) and Save. The organizer sees Manage and Edit instead.
 */
export function OpportunityCard({ opportunity, variant, actions, headingRef, now: nowProp, viewerZone, onMessageAuthor, onAddToCalendar }: OpportunityCardProps) {
  const titleId = useId();
  const fromState = useFromState();
  const [now] = useState(() => nowProp ?? new Date());
  const loaded = opportunity.myParticipation?.status;
  const [myStatus, setMyStatus] = useState<ParticipationStatus | undefined>(loaded);
  const compact = variant === 'compact';
  const path = `/opportunities/${opportunity.id}`;
  const profilePath = `/users/${opportunity.author.id}`;
  const past = isPastOpportunity(opportunity, { now, viewerZone });
  const own = opportunity.isMine;
  const cancelled = opportunity.status === 'cancelled';
  const Heading = compact ? 'h2' : 'h1';
  const shownStatus = statusAfterMyChange(opportunity, loaded, myStatus);
  const statusBadge = STATUS_BADGES[shownStatus];
  const notice = formatStatusNotice(opportunity, { now, viewerZone });
  const deadline = formatDeadline(opportunity, { now, viewerZone });
  const spots = adjustSpots(opportunity.spots, loaded, myStatus);

  let pay: ReactNode;
  if (opportunity.type === 'jam') {
    pay = (
      <Fact icon="money" label="Cost to join">
        <span className={cx(styles.payBadge, opportunity.participationFee ? styles.fee : styles.unpaid)}>
          {formatParticipationFee(opportunity.participationFee)}
        </span>
      </Fact>
    );
  } else if (opportunity.type === 'event') {
    pay = (
      <Fact icon="money" label="Price">
        <span className={cx(styles.payBadge, opportunity.price ? styles.fee : styles.unpaid)}>
          {opportunity.price ? `Tickets · ${formatMoney(opportunity.price.amount, opportunity.price.currency)}` : 'Free'}
        </span>
      </Fact>
    );
  } else {
    pay = (
      <Fact icon="money" label="Pay" emphasized={opportunity.type === 'replacement'}>
        <span className={cx(styles.payBadge, opportunity.compensation.paid ? styles.paid : styles.unpaid)}>
          {formatCompensation(opportunity.compensation)}
        </span>
      </Fact>
    );
  }

  let who: ReactNode;
  if (opportunity.type === 'event') {
    who = formatSpots(opportunity, spots);
  } else {
    const needed = pluralize(opportunity.musiciansNeeded, NEEDED_NOUN[opportunity.type]);
    if (opportunity.type === 'replacement') who = `${needed} · ${capitalize(opportunity.replacedRole)}`;
    else if (opportunity.roles.length === 0) who = `${needed} · All instruments welcome`;
    else
      who = (
        <span className={styles.withTags}>
          {needed}
          <Tags items={opportunity.roles} label="Instruments and roles" />
        </span>
      );
  }

  const spotsLine = opportunity.type === 'event' ? undefined : formatSpots(opportunity, spots);
  let action: ReactNode;
  if (own) {
    action = compact ? (
      <p className={styles.closed}>
        Your opportunity ·{' '}
        {participationKindFor(opportunity) === 'application' ? pluralize(spots.pending, 'pending applicant') : formatSpots(opportunity, spots)}
      </p>
    ) : (
      <div className={styles.ownerActions}>
        <Link to={`${path}/manage`} state={fromState} className={styles.ownerLink}>
          <Icon name="users" />
          Manage{spots.pending > 0 ? ` (${String(spots.pending)} pending)` : ''}
        </Link>
        {!cancelled && (
          <Link to={`${path}/edit`} state={fromState} className={styles.ownerLink}>
            <Icon name="edit" />
            Edit
          </Link>
        )}
      </div>
    );
  } else if (past) {
    action = <p className={styles.closed}>This date has passed</p>;
  } else {
    action = (
      <ParticipationAction
        opportunity={opportunity}
        now={now}
        onRespond={(message) => actions.respond(opportunity.id, message ? { message } : {})}
        onWithdraw={() => actions.withdraw(opportunity.id)}
        onStatusChange={setMyStatus}
      />
    );
  }

  return (
    <article className={cx(styles.card, compact && styles.compact, cancelled && styles.cancelled)} aria-labelledby={titleId}>
      <div className={styles.band}>
        <span className={styles.badge}>
          <Icon name={OPPORTUNITY_TYPE_ICONS[opportunity.type]} />
          {typeLabel(opportunity)}
        </span>
        <span className={styles.badges}>
          {statusBadge && <span className={cx(styles.statusBadge, styles[`status-${shownStatus}`])}>{statusBadge}</span>}
          {past && <span className={styles.passedBadge}>Date passed</span>}
        </span>
      </div>

      <div className={styles.body}>
        <Heading id={titleId} ref={headingRef} className={styles.title} tabIndex={compact ? undefined : -1}>
          {cancelled ? <s>{opportunity.title}</s> : opportunity.title}
        </Heading>

        {compact && (
          // "Stretched link", as on PostCard: clicking anywhere on the card opens the opportunity.
          <Link to={path} state={fromState} className={styles.stretchedLink}>
            <span className="visually-hidden">Open opportunity: {opportunity.title}</span>
          </Link>
        )}

        {notice && (
          <p className={cx(styles.notice, cancelled && styles.noticeCancelled)}>
            <Icon name="alert" />
            {notice}
          </p>
        )}

        <dl className={styles.facts}>
          {opportunity.type === 'replacement' && pay}
          <Fact icon="calendar" label="When">
            {formatEventWhen(opportunity, { now, viewerZone })}
          </Fact>
          <Fact icon="pin" label="Where">
            {formatPlace(opportunity)}
          </Fact>
          <Fact icon="users" label={opportunity.type === 'event' ? 'Spots' : 'Needed'}>
            {who}
          </Fact>
          {opportunity.type !== 'replacement' && pay}
          {(opportunity.type === 'collaboration' || opportunity.type === 'jam' || opportunity.type === 'event') && (
            <Fact icon="tag" label="Genres">
              <Tags items={opportunity.genres} label="Genres" />
            </Fact>
          )}
        </dl>

        {(deadline ?? spotsLine) !== undefined && (
          <p className={styles.meta}>
            {[deadline, spotsLine].filter(Boolean).join(' · ')}
          </p>
        )}

        <p className={cx(styles.description, compact && styles.clamped)}>{opportunity.description}</p>

        {!compact && opportunity.type === 'replacement' && (
          <section className={styles.section} aria-labelledby={`${titleId}-gig`}>
            <h2 id={`${titleId}-gig`} className={styles.sectionTitle}>
              Original gig details
            </h2>
            <p className={styles.description}>{opportunity.originalGigDetails}</p>
          </section>
        )}

        {!compact && opportunity.onlineUrl && !cancelled && (
          <p className={styles.contactText}>
            <Icon name="video" />
            <a href={opportunity.onlineUrl} className={styles.contactLink} rel="noreferrer" target="_blank">
              Online link
            </a>
          </p>
        )}

        <footer className={styles.footer}>
          <div className={styles.organizer}>
            <Avatar name={opportunity.author.name} src={opportunity.author.avatarUrl} size="sm" to={profilePath} decorative />
            <span className={styles.organizerText}>
              <Link to={profilePath} className={styles.organizerName} title={opportunity.author.name}>
                {opportunity.author.name}
              </Link>
              <span className={styles.posted}>
                Posted <Timestamp iso={opportunity.createdAt} />
              </span>
            </span>
          </div>

          <div className={styles.actions}>
            {action}
            {!own && <SaveButton saved={opportunity.savedByMe} label={opportunity.title} onChange={(saved) => actions.setSaved(opportunity.id, saved)} />}
            {!compact && onAddToCalendar && (scheduledStart(opportunity) ?? opportunity.deadline) && <AddToCalendar title={opportunity.title} onAdd={onAddToCalendar} />}
          </div>
        </footer>

        {!compact && (
          <section className={styles.section} aria-labelledby={`${titleId}-contact`}>
            <h2 id={`${titleId}-contact`} className={styles.sectionTitle}>
              Contact
            </h2>
            <Contact contact={opportunity.contact} name={opportunity.author.name} own={own} past={past || cancelled} onMessage={onMessageAuthor} />
          </section>
        )}
      </div>
    </article>
  );
}

/** "Add to calendar": downloads an .ics file; says so when done, or that it failed. */
function AddToCalendar({ title, onAdd }: { title: string; onAdd: () => Promise<void> }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  return (
    <>
      <button
        type="button"
        className={styles.calendarButton}
        aria-disabled={state === 'busy' ? 'true' : undefined}
        onClick={() => {
          if (state === 'busy') return;
          setState('busy');
          onAdd().then(
            () => {
              setState('done');
            },
            () => {
              setState('failed');
            },
          );
        }}
      >
        <Icon name="download" />
        Add to calendar
        <span className="visually-hidden">: {title}</span>
      </button>
      <span className={state === 'failed' ? styles.calendarError : styles.calendarStatus} role="status">
        {state === 'done' && 'Downloaded. Open the file to add it to your calendar app.'}
        {state === 'failed' && 'Couldn’t create the calendar file. Try again.'}
      </span>
    </>
  );
}
