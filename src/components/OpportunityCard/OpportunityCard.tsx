import { useId, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { ContactMethod, OpportunityType, OpportunityWithDetails } from '../../types';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import {
  formatCompensation,
  formatEventWhen,
  formatParticipationFee,
  isPastOpportunity,
  OPPORTUNITY_TYPE_CONFIG,
} from '../../utils/opportunity';
import { Avatar } from '../Avatar';
import { Icon, OPPORTUNITY_TYPE_ICONS } from '../Icon';
import type { IconName } from '../Icon';
import { InterestButton } from '../InterestButton';
import { Timestamp } from '../Timestamp';
import styles from './OpportunityCard.module.css';

export interface OpportunityCardProps {
  opportunity: OpportunityWithDetails;
  /** 'compact' (feed): the whole card opens the opportunity. 'full' (its page): contact and gig details too. */
  variant: 'compact' | 'full';
  /** The signed-in user: authors see their own response count instead of the button. */
  currentUserId: string;
  /** Saves a response; the screen passes the service function (components never import services). */
  onInterestChange: (opportunityId: string, interested: boolean) => Promise<{ interested: boolean; count: number }>;
  /** The full variant's title is the page's h1; the page moves focus to it after publishing. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Decides whether the date has passed. Defaults to now. */
  now?: Date;
  /** The zone times are shown in. Defaults to the browser's. */
  viewerZone?: string;
  /**
   * For contact by message: opens the conversation with the author (the full variant). Rejects with
   * the reason to show, e.g. "Marisol Vega isn't accepting new messages".
   */
  onMessageAuthor?: () => Promise<void>;
}

/** What the people needed are called, per type: "2 musicians", "1 replacement". */
const NEEDED_NOUN: Readonly<Record<OpportunityType, string>> = {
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

/** A musician opportunity: a gig, collaboration, jam session or replacement (specs/stage-1-improvements.md §8.4). */
export function OpportunityCard({ opportunity, variant, currentUserId, onInterestChange, headingRef, now, viewerZone, onMessageAuthor }: OpportunityCardProps) {
  const titleId = useId();
  const fromState = useFromState();
  const compact = variant === 'compact';
  const config = OPPORTUNITY_TYPE_CONFIG[opportunity.type];
  const path = `/opportunities/${opportunity.id}`;
  const profilePath = `/users/${opportunity.author.id}`;
  const past = isPastOpportunity(opportunity, { now, viewerZone });
  const own = opportunity.author.id === currentUserId;
  const Heading = compact ? 'h2' : 'h1';

  const needed = pluralize(opportunity.musiciansNeeded, NEEDED_NOUN[opportunity.type]);
  const pay =
    opportunity.type === 'jam' ? (
      <Fact icon="money" label="Cost to join">
        <span className={cx(styles.payBadge, opportunity.participationFee ? styles.fee : styles.unpaid)}>
          {formatParticipationFee(opportunity.participationFee)}
        </span>
      </Fact>
    ) : (
      <Fact icon="money" label="Pay" emphasized={opportunity.type === 'replacement'}>
        <span className={cx(styles.payBadge, opportunity.compensation.paid ? styles.paid : styles.unpaid)}>
          {formatCompensation(opportunity.compensation)}
        </span>
      </Fact>
    );

  return (
    <article className={cx(styles.card, compact && styles.compact)} aria-labelledby={titleId}>
      <div className={styles.band}>
        <span className={styles.badge}>
          <Icon name={OPPORTUNITY_TYPE_ICONS[opportunity.type]} />
          {config.badge}
        </span>
        {past && <span className={styles.passedBadge}>Date passed</span>}
      </div>

      <div className={styles.body}>
        <Heading id={titleId} ref={headingRef} className={styles.title} tabIndex={compact ? undefined : -1}>
          {opportunity.title}
        </Heading>

        {compact && (
          // "Stretched link", as on PostCard: clicking anywhere on the card opens the opportunity.
          <Link to={path} state={fromState} className={styles.stretchedLink}>
            <span className="visually-hidden">Open opportunity: {opportunity.title}</span>
          </Link>
        )}

        <dl className={styles.facts}>
          {opportunity.type === 'replacement' && pay}
          <Fact icon="calendar" label="When">
            {formatEventWhen(opportunity, { now, viewerZone })}
          </Fact>
          <Fact icon="pin" label="Where">
            {opportunity.location}
          </Fact>
          <Fact icon="users" label="Needed">
            {opportunity.type === 'replacement' ? (
              `${needed} · ${capitalize(opportunity.replacedRole)}`
            ) : opportunity.roles.length === 0 ? (
              `${needed} · All instruments welcome`
            ) : (
              <span className={styles.withTags}>
                {needed}
                <Tags items={opportunity.roles} label="Instruments and roles" />
              </span>
            )}
          </Fact>
          {opportunity.type !== 'replacement' && pay}
          {(opportunity.type === 'collaboration' || opportunity.type === 'jam') && (
            <Fact icon="tag" label="Genres">
              <Tags items={opportunity.genres} label="Genres" />
            </Fact>
          )}
        </dl>

        <p className={cx(styles.description, compact && styles.clamped)}>{opportunity.description}</p>

        {!compact && opportunity.type === 'replacement' && (
          <section className={styles.section} aria-labelledby={`${titleId}-gig`}>
            <h2 id={`${titleId}-gig`} className={styles.sectionTitle}>
              Original gig details
            </h2>
            <p className={styles.description}>{opportunity.originalGigDetails}</p>
          </section>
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

          {past ? (
            <p className={styles.closed}>
              This date has passed · {opportunity.interestedCount} interested
            </p>
          ) : own ? (
            <p className={styles.closed}>
              Your opportunity · {opportunity.interestedCount} interested
            </p>
          ) : (
            <InterestButton
              type={opportunity.type}
              interested={opportunity.interestedByCurrentUser}
              count={opportunity.interestedCount}
              onChange={(interested) => onInterestChange(opportunity.id, interested)}
            />
          )}
        </footer>

        {!compact && (
          <section className={styles.section} aria-labelledby={`${titleId}-contact`}>
            <h2 id={`${titleId}-contact`} className={styles.sectionTitle}>
              Contact
            </h2>
            <Contact contact={opportunity.contact} name={opportunity.author.name} own={own} past={past} onMessage={onMessageAuthor} />
          </section>
        )}
      </div>
    </article>
  );
}
