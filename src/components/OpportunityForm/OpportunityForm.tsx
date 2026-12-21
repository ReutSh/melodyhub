import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, SyntheticEvent } from 'react';
import type { OpportunityInput, OpportunityType } from '../../types';
import { cx } from '../../utils/cx';
import { CURRENCIES, EVENT_KIND_LABELS, EVENT_KINDS, OPPORTUNITY_TYPE_CONFIG, OPPORTUNITY_TYPES, PAYMENT_BASES, PAYMENT_BASIS_LABELS } from '../../utils/opportunity';
import { EMPTY_DRAFT, endsNextDay, OpportunityValidationError, parseOpportunityDraft, parseTags, SubmitCancelled } from '../../utils/opportunityValidation';
import { isValidTimeZone, timeZoneOptions, todayIn, viewerTimeZone } from '../../utils/time';
import type { OpportunityDraft, OpportunityErrors, OpportunityField } from '../../utils/opportunityValidation';
import { Icon, OPPORTUNITY_TYPE_ICONS } from '../Icon';
import { fieldId } from './fieldId';
import { ChoiceGroup, SelectField, TextField } from './fields';
import styles from './OpportunityForm.module.css';

export interface OpportunityFormProps {
  /** "Now": dates before today, in the chosen time zone, are refused. */
  now: Date;
  /** The zone the form starts in. Defaults to the browser's. */
  viewerZone?: string;
  /**
   * Publishes the opportunity and moves on. Rejects with OpportunityValidationError to show field
   * errors, or with any other error for a general "couldn't publish" message.
   */
  onSubmit: (input: OpportunityInput) => Promise<void>;
  /** Editing: the saved opportunity as a draft. The type can't change once published. */
  initialDraft?: OpportunityDraft;
  /** "Publish opportunity" by default; "Save changes" when editing. */
  submitLabel?: string;
  savingLabel?: string;
}


/** The order fields appear in, for the error summary. */
const FIELD_ORDER: readonly OpportunityField[] = [
  'type',
  'title',
  'description',
  'eventDate',
  'startTime',
  'endTime',
  'timeZone',
  'deadlineDate',
  'deadlineTime',
  'format',
  'location',
  'onlineUrl',
  'eventKind',
  'capacityLimit',
  'capacity',
  'waitlist',
  'musiciansNeeded',
  'roles',
  'genres',
  'replacedRole',
  'originalGigDetails',
  'paid',
  'amount',
  'currency',
  'basis',
  'feeAmount',
  'feeCurrency',
  'priceAmount',
  'priceCurrency',
  'contactMethod',
  'contactValue',
];

/** Per-type labels (specs/stage-1-improvements.md §8.5 table). */
const LABELS: Readonly<Record<OpportunityType, { description: string; location: string; musicians: string; roles: string }>> = {
  gig: { description: 'Description', location: 'Location', musicians: 'Musicians needed', roles: 'Instruments or roles' },
  collaboration: {
    description: 'Project description',
    location: 'Location, or Remote',
    musicians: 'Collaborators needed',
    roles: 'Skills or instruments',
  },
  jam: { description: 'Description', location: 'Location', musicians: 'Participants needed', roles: 'Instruments welcome' },
  replacement: { description: 'Description', location: 'Venue', musicians: 'Replacements needed', roles: '' },
  event: { description: 'Description', location: 'Venue and city', musicians: '', roles: '' },
};

const CURRENCY_OPTIONS = CURRENCIES.map((currency) => ({ value: currency, label: currency }));
const BASIS_OPTIONS = PAYMENT_BASES.map((basis) => ({ value: basis, label: PAYMENT_BASIS_LABELS[basis] }));
const PAID_OPTIONS = [
  { value: 'yes', label: 'Yes, it’s paid' },
  { value: 'no', label: 'No, unpaid' },
] as const;
const FORMAT_OPTIONS = [
  { value: 'in_person', label: 'In person' },
  { value: 'online', label: 'Online' },
  { value: 'hybrid', label: 'Both' },
] as const;
const KIND_OPTIONS = EVENT_KINDS.map((kind) => ({ value: kind, label: EVENT_KIND_LABELS[kind] }));
const CAPACITY_OPTIONS = [
  { value: 'limited', label: 'Limited' },
  { value: 'none', label: 'No limit' },
] as const;
const WAITLIST_OPTIONS = [
  { value: 'no', label: 'No: it closes when it’s full' },
  { value: 'yes', label: 'Yes: new people join a waitlist' },
] as const;
const CONTACT_OPTIONS = [
  { value: 'message', label: 'Message me on MelodyHub' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
] as const;

export const PUBLISH_ERROR_MESSAGE = 'Couldn’t publish your opportunity. Check your connection and try again.';

/** A preview of the parsed tags. Hidden from assistive tech: the input already holds the same text. */
function TagPreview({ value }: { value: string }) {
  const tags = parseTags(value);
  if (tags.length === 0) return null;
  return (
    <ul className={styles.tagPreview} aria-hidden="true">
      {tags.map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  );
}

/**
 * Create an Opportunity (specs/stage-1-improvements.md §8.5): choose a type, then fill in that type's
 * fields. Errors show once a field is left, and all at once on submit, with a summary that takes focus.
 * Fields of other types are removed from the page but keep their values, so switching back restores them.
 */
export function OpportunityForm({
  now,
  viewerZone = viewerTimeZone(),
  onSubmit,
  initialDraft,
  submitLabel = 'Publish opportunity',
  savingLabel = 'Publishing…',
}: OpportunityFormProps) {
  const editing = initialDraft !== undefined;
  const [draft, setDraft] = useState<OpportunityDraft>(
    () =>
      initialDraft ?? {
        ...EMPTY_DRAFT,
        timeZone: viewerZone,
        contactMethod: 'message',
        currency: 'USD',
        feeCurrency: 'USD',
        priceCurrency: 'USD',
      },
  );
  const zoneGroups = useMemo(() => {
    const { common, others } = timeZoneOptions(viewerZone);
    const toOption = (zone: string) => ({ value: zone, label: zone.replace(/_/g, ' ') });
    return [
      { label: 'Common time zones', options: common.map(toOption) },
      { label: 'All time zones', options: others.map(toOption) },
    ];
  }, [viewerZone]);
  // The earliest date the picker offers: today where it happens.
  const minDate = todayIn(isValidTimeZone(draft.timeZone) ? draft.timeZone : viewerZone, now);
  const [touched, setTouched] = useState<ReadonlySet<OpportunityField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<OpportunityErrors>({});
  const [saving, setSaving] = useState(false);
  const [publishError, setPublishError] = useState<string>();
  const [summaryFocus, setSummaryFocus] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  // Editing: the saved date and deadline may stay, even once passed.
  const keptEventDate = initialDraft?.eventDate;
  const keptDeadline = initialDraft?.deadlineDate;
  const parsed = useMemo(
    () => parseOpportunityDraft(draft, now, { eventDate: keptEventDate, deadlineDate: keptDeadline }),
    [draft, now, keptEventDate, keptDeadline],
  );
  const errors: OpportunityErrors = parsed.ok ? {} : parsed.errors;
  const overnight = endsNextDay(draft.startTime, draft.endTime);
  const errorFor = (field: OpportunityField): string | undefined =>
    serverErrors[field] ?? (submitted || touched.has(field) ? errors[field] : undefined);
  const summary = submitted ? FIELD_ORDER.flatMap((field) => (errorFor(field) ? [{ field, message: errorFor(field) ?? '' }] : [])) : [];

  // After a failed submit, focus the summary so its list of problems is read out and reachable.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const change = (field: OpportunityField, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => {
      if (!(field in current)) return current;
      return Object.fromEntries(Object.entries(current).filter(([key]) => key !== field));
    });
  };
  const blur = (field: OpportunityField) => {
    setTouched((current) => (current.has(field) ? current : new Set(current).add(field)));
  };

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setPublishError(undefined);
    if (!parsed.ok) {
      setSubmitted(true);
      setSummaryFocus((count) => count + 1);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(parsed.input);
    } catch (error) {
      if (error instanceof SubmitCancelled) {
        // Backed out of a confirmation: nothing to say.
      } else if (error instanceof OpportunityValidationError) {
        setServerErrors(error.fieldErrors);
        setSubmitted(true);
        setSummaryFocus((count) => count + 1);
      } else {
        setPublishError(error instanceof Error && error.name === 'OpportunityRuleError' ? error.message : PUBLISH_ERROR_MESSAGE);
      }
    } finally {
      // Harmless after a successful publish has navigated away: React ignores it once unmounted.
      setSaving(false);
    }
  };

  const goToField = (event: MouseEvent<HTMLAnchorElement>, field: OpportunityField) => {
    event.preventDefault();
    document.getElementById(fieldId(field))?.focus();
  };

  const type = draft.type;
  const common = { onChange: change, onBlur: blur };

  return (
    <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
      {summary.length > 0 && (
        <div ref={summaryRef} className={styles.summary} role="group" tabIndex={-1} aria-labelledby="opportunity-error-summary-title">
          <h2 id="opportunity-error-summary-title" className={styles.summaryTitle}>
            <Icon name="alert" />
            {summary.length === 1 ? 'Fix 1 thing before publishing' : `Fix ${String(summary.length)} things before publishing`}
          </h2>
          <ul className={styles.summaryList}>
            {summary.map(({ field, message }) => (
              <li key={field}>
                <a
                  href={`#${fieldId(field)}`}
                  onClick={(event) => {
                    goToField(event, field);
                  }}
                >
                  {message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className={styles.typeGroup}>
        <legend className={styles.legend}>
          <h2 className={styles.stepTitle}>
            <span className={styles.step}>1</span> {editing ? 'Type' : 'Choose a type'}
          </h2>
        </legend>
        {editing && <p className={styles.note}>The type can’t change once it’s published.</p>}
        <div className={styles.typeCards}>
          {(editing ? OPPORTUNITY_TYPES.filter((option) => option === type) : OPPORTUNITY_TYPES).map((option, index) => {
            const id = index === 0 ? fieldId('type') : `${fieldId('type')}-${option}`;
            const config = OPPORTUNITY_TYPE_CONFIG[option];
            return (
              <label key={option} htmlFor={id} className={cx(styles.typeCard, type === option && styles.typeCardChecked)}>
                <input
                  id={id}
                  type="radio"
                  name="type"
                  value={option}
                  className={styles.typeInput}
                  checked={type === option}
                  aria-invalid={errorFor('type') ? true : undefined}
                  aria-describedby={cx(`${id}-description`, errorFor('type') && 'opportunity-type-error')}
                  onChange={() => {
                    change('type', option);
                  }}
                  onBlur={() => {
                    blur('type');
                  }}
                />
                <Icon name={OPPORTUNITY_TYPE_ICONS[option]} className={styles.typeIcon} />
                <span className={styles.typeName}>{config.badge}</span>
                <span id={`${id}-description`} className={styles.typeDescription}>
                  {config.description}
                </span>
              </label>
            );
          })}
        </div>
        {errorFor('type') && (
          <p id="opportunity-type-error" className={styles.error}>
            <Icon name="alert" className={styles.errorIcon} />
            {errorFor('type')}
          </p>
        )}
      </fieldset>

      {type === '' ? (
        <p className={styles.placeholder}>Choose a type to see what to fill in.</p>
      ) : (
        // Keyed by type, so the fields fade in again when the type changes.
        <div key={type} className={styles.details}>
          <h2 className={styles.stepTitle}>
            <span className={styles.step}>2</span> {OPPORTUNITY_TYPE_CONFIG[type].badge} details
          </h2>

          <section className={styles.group} aria-labelledby="opportunity-about">
            <h3 id="opportunity-about" className={styles.groupTitle}>
              About
            </h3>
            {type === 'event' && (
              <ChoiceGroup field="eventKind" legend="What kind of event?" value={draft.eventKind} options={KIND_OPTIONS} error={errorFor('eventKind')} onChange={change} onBlur={blur} />
            )}
            <TextField {...common} field="title" label="Title" value={draft.title} error={errorFor('title')} hint="5 to 100 characters" />
            <TextField
              {...common}
              field="description"
              label={LABELS[type].description}
              value={draft.description}
              error={errorFor('description')}
              hint="What should musicians know? At least 20 characters."
              multiline
              rows={5}
            />
          </section>

          <section className={styles.group} aria-labelledby="opportunity-when">
            <h3 id="opportunity-when" className={styles.groupTitle}>
              When and where
            </h3>
            <div className={styles.row}>
              <TextField
                {...common}
                field="eventDate"
                label="Date"
                type="date"
                min={minDate}
                optional={!OPPORTUNITY_TYPE_CONFIG[type].dateRequired}
                value={draft.eventDate}
                error={errorFor('eventDate')}
              />
              <TextField
                {...common}
                field="startTime"
                label="Start time"
                type="time"
                optional={!OPPORTUNITY_TYPE_CONFIG[type].dateRequired}
                value={draft.startTime}
                error={errorFor('startTime')}
              />
              <TextField
                {...common}
                field="endTime"
                label="End time"
                type="time"
                optional
                value={draft.endTime}
                error={errorFor('endTime')}
                extraDescription={overnight ? 'opportunity-endTime-overnight' : undefined}
              >
                {/* Below the box, so the time boxes stay level; an earlier end time is the next day. */}
                {overnight && (
                  <p id="opportunity-endTime-overnight" className={styles.hint}>
                    Ends the next day
                  </p>
                )}
              </TextField>
            </div>
            <SelectField
              {...common}
              field="timeZone"
              label="Time zone"
              hint="Where it happens. Everyone sees the times in their own zone."
              optional={!OPPORTUNITY_TYPE_CONFIG[type].dateRequired}
              value={draft.timeZone}
              error={errorFor('timeZone')}
              options={[]}
              groups={zoneGroups}
            />
            <div className={styles.row}>
              <TextField
                {...common}
                field="deadlineDate"
                label={type === 'event' || type === 'jam' ? 'Sign-up deadline' : 'Application deadline'}
                type="date"
                min={minDate}
                optional
                value={draft.deadlineDate}
                error={errorFor('deadlineDate')}
                hint="When responses close"
              />
              <TextField
                {...common}
                field="deadlineTime"
                label="Deadline time"
                type="time"
                optional
                value={draft.deadlineTime}
                error={errorFor('deadlineTime')}
                hint="11:59 PM if left empty"
              />
            </div>
            <ChoiceGroup field="format" legend="Where does it happen?" value={draft.format} options={FORMAT_OPTIONS} error={errorFor('format')} onChange={change} onBlur={blur} />
            {draft.format !== 'online' && (
              <TextField
                {...common}
                field="location"
                label={LABELS[type].location}
                value={draft.location}
                error={errorFor('location')}
                autoComplete="off"
              />
            )}
            {draft.format !== 'in_person' && (
              <TextField
                {...common}
                field="onlineUrl"
                label="Online link"
                hint="For example, the video call or stream. Participants see it on the page."
                optional
                value={draft.onlineUrl}
                error={errorFor('onlineUrl')}
              />
            )}
          </section>

          <section className={styles.group} aria-labelledby="opportunity-who">
            <h3 id="opportunity-who" className={styles.groupTitle}>
              {type === 'event' ? 'Who can come' : 'Who you need'}
            </h3>
            {type === 'event' ? (
              <>
                <ChoiceGroup
                  field="capacityLimit"
                  legend="How many people can come?"
                  value={draft.capacityLimit}
                  options={CAPACITY_OPTIONS}
                  onChange={change}
                  onBlur={blur}
                />
                {draft.capacityLimit === 'limited' && (
                  <TextField
                    {...common}
                    field="capacity"
                    label="Capacity"
                    hint="A whole number from 1 to 10,000"
                    inputMode="numeric"
                    value={draft.capacity}
                    error={errorFor('capacity')}
                  />
                )}
              </>
            ) : (
              <TextField
                {...common}
                field="musiciansNeeded"
                label={LABELS[type].musicians}
                hint="A whole number from 1 to 50"
                inputMode="numeric"
                value={draft.musiciansNeeded}
                error={errorFor('musiciansNeeded')}
              />
            )}
            {(type !== 'event' || draft.capacityLimit === 'limited') && (
              <ChoiceGroup field="waitlist" legend="When it’s full, keep a waitlist?" value={draft.waitlist} options={WAITLIST_OPTIONS} onChange={change} onBlur={blur} />
            )}
            {type === 'event' ? null : type === 'replacement' ? (
              <>
                <TextField
                  {...common}
                  field="replacedRole"
                  label="Instrument or role being replaced"
                  hint="For example: drums"
                  value={draft.replacedRole}
                  error={errorFor('replacedRole')}
                />
                <TextField
                  {...common}
                  field="originalGigDetails"
                  label="Original gig details"
                  hint="Set list, dress code, rehearsals, load-in: whatever the sub needs to know."
                  multiline
                  value={draft.originalGigDetails}
                  error={errorFor('originalGigDetails')}
                />
              </>
            ) : (
              <TextField
                {...common}
                field="roles"
                label={LABELS[type].roles}
                hint={type === 'jam' ? 'Separate with commas. Leave empty if all instruments are welcome.' : 'Separate with commas'}
                optional={type === 'jam'}
                value={draft.roles}
                error={errorFor('roles')}
              >
                <TagPreview value={draft.roles} />
              </TextField>
            )}
            {(type === 'collaboration' || type === 'jam' || type === 'event') && (
              <TextField {...common} field="genres" label="Genres" hint="Separate with commas" value={draft.genres} error={errorFor('genres')}>
                <TagPreview value={draft.genres} />
              </TextField>
            )}
          </section>

          <section className={styles.group} aria-labelledby="opportunity-pay">
            <h3 id="opportunity-pay" className={styles.groupTitle}>
              {type === 'jam' ? 'Cost to join' : type === 'event' ? 'Price' : 'Pay'}
            </h3>
            {type === 'event' && (
              <div className={styles.row}>
                <TextField
                  {...common}
                  field="priceAmount"
                  label="Ticket price"
                  hint="Information only: there’s no ticketing. Leave empty if it’s free."
                  optional
                  inputMode="decimal"
                  value={draft.priceAmount}
                  error={errorFor('priceAmount')}
                />
                <SelectField
                  {...common}
                  field="priceCurrency"
                  label="Currency"
                  optional
                  value={draft.priceCurrency}
                  options={CURRENCY_OPTIONS}
                  error={errorFor('priceCurrency')}
                />
              </div>
            )}
            {(type === 'gig' || type === 'collaboration') && (
              <ChoiceGroup field="paid" legend="Is it paid?" value={draft.paid} options={PAID_OPTIONS} error={errorFor('paid')} onChange={change} onBlur={blur} />
            )}
            {type === 'replacement' && (
              <p id="opportunity-pay-note" className={styles.note}>
                Replacements are always paid
              </p>
            )}
            {(type === 'replacement' || ((type === 'gig' || type === 'collaboration') && draft.paid === 'yes')) && (
              <div className={cx(styles.row, styles.fadeIn)}>
                <TextField
                  {...common}
                  field="amount"
                  label="Amount"
                  inputMode="decimal"
                  value={draft.amount}
                  error={errorFor('amount')}
                  extraDescription={type === 'replacement' ? 'opportunity-pay-note' : undefined}
                />
                <SelectField
                  {...common}
                  field="currency"
                  label="Currency"
                  value={draft.currency}
                  options={CURRENCY_OPTIONS}
                  error={errorFor('currency')}
                  extraDescription={type === 'replacement' ? 'opportunity-pay-note' : undefined}
                />
                <SelectField
                  {...common}
                  field="basis"
                  label="How it’s paid"
                  value={draft.basis}
                  options={BASIS_OPTIONS}
                  error={errorFor('basis')}
                  extraDescription={type === 'replacement' ? 'opportunity-pay-note' : undefined}
                />
              </div>
            )}
            {type === 'jam' && (
              <div className={styles.row}>
                <TextField
                  {...common}
                  field="feeAmount"
                  label="Participation fee"
                  hint="Leave empty if it’s free to join"
                  optional
                  inputMode="decimal"
                  value={draft.feeAmount}
                  error={errorFor('feeAmount')}
                />
                <SelectField
                  {...common}
                  field="feeCurrency"
                  label="Currency"
                  optional
                  value={draft.feeCurrency}
                  options={CURRENCY_OPTIONS}
                  error={errorFor('feeCurrency')}
                />
              </div>
            )}
          </section>

          <section className={styles.group} aria-labelledby="opportunity-contact">
            <h3 id="opportunity-contact" className={styles.groupTitle}>
              Contact
            </h3>
            <ChoiceGroup
              field="contactMethod"
              legend="How should people reach you?"
              value={draft.contactMethod}
              options={CONTACT_OPTIONS}
              error={errorFor('contactMethod')}
              onChange={change}
              onBlur={blur}
            />
            {(draft.contactMethod === 'email' || draft.contactMethod === 'phone') && (
              <TextField
                {...common}
                key={draft.contactMethod}
                field="contactValue"
                label={draft.contactMethod === 'email' ? 'Email address' : 'Phone number'}
                type={draft.contactMethod === 'email' ? 'email' : 'tel'}
                autoComplete={draft.contactMethod === 'email' ? 'email' : 'tel'}
                inputMode={draft.contactMethod === 'email' ? 'email' : 'tel'}
                value={draft.contactValue}
                error={errorFor('contactValue')}
              />
            )}
          </section>
        </div>
      )}

      <div className={styles.actions}>
        <button type="submit" className={styles.submit} aria-disabled={saving || undefined}>
          {saving ? savingLabel : submitLabel}
        </button>
        {/* Always rendered, so the message is announced reliably when it appears. */}
        <p className={styles.publishError} role="alert">
          {publishError ?? ''}
        </p>
      </div>
    </form>
  );
}
