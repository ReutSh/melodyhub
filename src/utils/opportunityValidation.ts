import type { ContactMethod, Currency, OpportunityInput, OpportunityType, PaymentBasis } from '../types';
import { CURRENCIES, OPPORTUNITY_TYPE_CONFIG, OPPORTUNITY_TYPES, PAYMENT_BASES } from './opportunity';
import { isValidTimeZone, parseDateParts, parseTime, todayIn } from './time';

/**
 * Validation shared by the create form and the service, the way a server would share it
 * (specs/stage-1-improvements.md §8.5). Pure: `now` is passed in, and dates are checked in the
 * opportunity's own time zone (specs/product.md §16).
 */

/** The form's state: strings for every field, so half-filled forms are representable. */
export interface OpportunityDraft {
  type: OpportunityType | '';
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  /** IANA zone the date and times are in. The form starts it at the viewer's zone. */
  timeZone: string;
  location: string;
  musiciansNeeded: string;
  /** Comma-separated. */
  roles: string;
  /** Comma-separated. */
  genres: string;
  replacedRole: string;
  originalGigDetails: string;
  paid: 'yes' | 'no' | '';
  amount: string;
  currency: Currency | '';
  basis: PaymentBasis | '';
  feeAmount: string;
  feeCurrency: Currency | '';
  contactMethod: ContactMethod['method'] | '';
  contactValue: string;
}

/** Flat field keys: also each input's `name` and its `id` suffix. */
export type OpportunityField = keyof OpportunityDraft;

export type OpportunityErrors = Partial<Record<OpportunityField, string>>;

export const EMPTY_DRAFT: OpportunityDraft = {
  type: '',
  title: '',
  description: '',
  eventDate: '',
  startTime: '',
  endTime: '',
  timeZone: '',
  location: '',
  musiciansNeeded: '',
  roles: '',
  genres: '',
  replacedRole: '',
  originalGigDetails: '',
  paid: '',
  amount: '',
  currency: '',
  basis: '',
  feeAmount: '',
  feeCurrency: '',
  contactMethod: '',
  contactValue: '',
};

/** Thrown by createOpportunity when the input is invalid; carries the same errors the form shows. */
export class OpportunityValidationError extends Error {
  readonly fieldErrors: OpportunityErrors;

  constructor(fieldErrors: OpportunityErrors) {
    super('The opportunity has invalid fields');
    this.name = 'OpportunityValidationError';
    this.fieldErrors = fieldErrors;
  }
}

const LIMITS = {
  title: { min: 5, max: 100 },
  description: { min: 20, max: 2000 },
  originalGigDetails: { min: 10, max: 1000 },
  location: { max: 120 },
  tag: { max: 40 },
  tags: { max: 20 },
  replacedRole: { max: 40 },
  musicians: { min: 1, max: 50 },
  amount: { max: 1_000_000 },
} as const;

/** "drums, bass ,, keys" → ["drums", "bass", "keys"], without duplicates (case-insensitive). */
export function parseTags(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of value.split(',')) {
    const tag = raw.trim().replace(/\s+/g, ' ');
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      tags.push(tag);
    }
  }
  return tags;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS = /^[+\d\s()-]+$/;

/** `name` is the field as a noun, e.g. "title": "Add a title.", "Make the title at least …". */
function checkText(errors: OpportunityErrors, field: OpportunityField, value: string, name: string, min: number, max: number) {
  const length = value.trim().length;
  const article = /^[aeiou]/.test(name) ? 'an' : 'a';
  if (length === 0) errors[field] = `Add ${article} ${name}.`;
  else if (length < min) errors[field] = `Make the ${name} at least ${String(min)} characters.`;
  else if (length > max) errors[field] = `Keep the ${name} to ${String(max)} characters or fewer.`;
}

function checkAmount(errors: OpportunityErrors, field: OpportunityField, amount: number, label: string) {
  if (!Number.isFinite(amount) || amount <= 0) errors[field] = `Enter ${label} greater than 0.`;
  else if (amount > LIMITS.amount.max) errors[field] = `Enter ${label} up to 1,000,000.`;
  // Compare in cents with a tolerance: 19.99 * 100 is 1998.9999999999998 in floating point.
  else if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6) errors[field] = 'Use at most 2 decimal places.';
}

function checkTags(errors: OpportunityErrors, field: 'roles' | 'genres', tags: string[], min: number) {
  const noun = field === 'roles' ? 'instruments or roles' : 'genres';
  if (tags.length < min) errors[field] = field === 'roles' ? 'List at least one instrument or role.' : 'List at least one genre.';
  else if (tags.length > LIMITS.tags.max) errors[field] = `List up to ${String(LIMITS.tags.max)} ${noun}.`;
  else if (tags.some((tag) => tag.trim().length > LIMITS.tag.max)) errors[field] = `Keep each one to ${String(LIMITS.tag.max)} characters or fewer.`;
}

/** Validates a complete input, the way the server will. Returns an empty object when it's valid. */
export function validateOpportunityInput(input: OpportunityInput, now: Date): OpportunityErrors {
  const errors: OpportunityErrors = {};
  if (!OPPORTUNITY_TYPES.includes(input.type)) {
    return { type: 'Choose a type of opportunity.' };
  }
  const config = OPPORTUNITY_TYPE_CONFIG[input.type];

  checkText(errors, 'title', input.title, 'title', LIMITS.title.min, LIMITS.title.max);
  checkText(errors, 'description', input.description, 'description', LIMITS.description.min, LIMITS.description.max);

  // When. "Today" is today where it happens.
  const zone = input.timeZone !== undefined && isValidTimeZone(input.timeZone) ? input.timeZone : undefined;
  if (input.eventDate) {
    if (!zone) errors.timeZone = 'Choose a time zone.';
    if (!parseDateParts(input.eventDate)) errors.eventDate = 'Enter a real date.';
    else if (zone && input.eventDate < todayIn(zone, now)) errors.eventDate = 'Choose today or a later date.';
  } else if (config.dateRequired) {
    errors.eventDate = 'Choose a date.';
  }
  if (input.startTime) {
    if (parseTime(input.startTime) === undefined) errors.startTime = 'Enter a valid start time.';
    else if (!input.eventDate) errors.startTime = 'Add a date for this time, or clear the time.';
  } else if (config.dateRequired || input.eventDate) {
    // A date needs a time: stored times are instants (specs/product.md §16).
    errors.startTime = 'Choose a start time.';
  }
  if (input.endTime) {
    const end = parseTime(input.endTime);
    const start = input.startTime ? parseTime(input.startTime) : undefined;
    if (end === undefined) errors.endTime = 'Enter a valid end time.';
    else if (!input.startTime) errors.endTime = 'Add a start time first.';
    else if (start !== undefined && end <= start) errors.endTime = 'The end time must be after the start time.';
  }

  // Where and who
  const location = input.location.trim();
  if (!location) errors.location = input.type === 'collaboration' ? 'Add a location, or write “Remote”.' : 'Add a location.';
  else if (location.length > LIMITS.location.max) errors.location = `Keep the location to ${String(LIMITS.location.max)} characters or fewer.`;

  if (!Number.isInteger(input.musiciansNeeded) || input.musiciansNeeded < LIMITS.musicians.min || input.musiciansNeeded > LIMITS.musicians.max) {
    errors.musiciansNeeded = 'Enter a whole number from 1 to 50.';
  }

  if (input.type === 'replacement') {
    const role = input.replacedRole.trim();
    if (!role) errors.replacedRole = 'Say which instrument or role needs a sub.';
    else if (role.length > LIMITS.replacedRole.max) errors.replacedRole = `Keep it to ${String(LIMITS.replacedRole.max)} characters or fewer.`;
    // Only once there's a role: a missing one is reported on its own field, which the form shows.
    if (role && (input.roles.length !== 1 || input.roles[0]?.trim() !== role)) {
      errors.roles = 'A replacement lists only the role being replaced.';
    }
    checkText(errors, 'originalGigDetails', input.originalGigDetails, 'description of the original gig', LIMITS.originalGigDetails.min, LIMITS.originalGigDetails.max);
  } else {
    checkTags(errors, 'roles', input.roles, config.minRoles);
  }
  if (input.type === 'collaboration' || input.type === 'jam') {
    checkTags(errors, 'genres', input.genres, config.minGenres);
  }

  // Pay. The casts widen what the types already forbid: input may come from outside TypeScript, as on a server.
  const { compensation } = input;
  if (input.type === 'replacement' && !(compensation as { paid: boolean }).paid) {
    errors.amount = 'Replacements are always paid: add the amount.';
  } else if (input.type === 'jam' && (compensation as { paid: boolean }).paid) {
    errors.paid = 'Jam sessions aren’t paid. Add a participation fee instead, if there is one.';
  } else if (compensation.paid) {
    checkAmount(errors, 'amount', compensation.amount, 'an amount');
    if (!CURRENCIES.includes(compensation.currency)) errors.currency = 'Choose a currency.';
    if (!PAYMENT_BASES.includes(compensation.basis)) errors.basis = 'Choose how it’s paid.';
  }
  if (input.type === 'jam' && input.participationFee) {
    checkAmount(errors, 'feeAmount', input.participationFee.amount, 'a fee');
    if (!CURRENCIES.includes(input.participationFee.currency)) errors.feeCurrency = 'Choose a currency.';
  }

  // Contact
  const { contact } = input;
  if (contact.method === 'email') {
    if (!EMAIL.test(contact.value.trim())) errors.contactValue = 'Enter an email address like name@example.com.';
  } else if (contact.method === 'phone') {
    const digits = contact.value.replace(/\D/g, '').length;
    if (!PHONE_CHARS.test(contact.value.trim()) || digits < 7 || digits > 15) {
      errors.contactValue = 'Enter a phone number with 7 to 15 digits.';
    }
  } else if ((contact.method as string) !== 'message') {
    errors.contactMethod = 'Choose how people should contact you.';
  }

  return errors;
}

/** "12" → 12; "", "1e3", "12abc" → NaN. Only plain decimal numbers count. */
function parseNumber(value: string): number {
  const trimmed = value.trim();
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export type ParseResult = { ok: true; input: OpportunityInput } | { ok: false; errors: OpportunityErrors };

/**
 * Turns the form's strings into an OpportunityInput, checking everything the form can check.
 * Only the fields of the chosen type are read, so values kept from another type are ignored.
 */
export function parseOpportunityDraft(draft: OpportunityDraft, now: Date): ParseResult {
  if (draft.type === '') return { ok: false, errors: { type: 'Choose a type of opportunity.' } };
  const errors: OpportunityErrors = {};
  const type = draft.type;

  // Fields the typed input can't express on its own (choices left blank, unparseable numbers).
  // Digits only: Number() would also accept "1e1" or "0x1A".
  const musiciansText = draft.musiciansNeeded.trim();
  const musiciansNeeded = /^\d+$/.test(musiciansText) ? Number(musiciansText) : Number.NaN;
  if (musiciansText === '') errors.musiciansNeeded = 'Enter how many musicians you need.';

  let contact: ContactMethod = { method: 'message' };
  if (draft.contactMethod === 'email' || draft.contactMethod === 'phone') {
    if (!draft.contactValue.trim()) {
      errors.contactValue = draft.contactMethod === 'email' ? 'Add your email address.' : 'Add your phone number.';
    }
    contact = { method: draft.contactMethod, value: draft.contactValue.trim() };
  } else if (draft.contactMethod === '') {
    errors.contactMethod = 'Choose how people should contact you.';
  }

  // Only gigs and collaborations ask; a replacement is always paid and a jam never is.
  const paidRequired = type === 'replacement';
  const paid = paidRequired || ((type === 'gig' || type === 'collaboration') && draft.paid === 'yes');
  if (!paidRequired && (type === 'gig' || type === 'collaboration') && draft.paid === '') {
    errors.paid = 'Say whether it’s paid.';
  }
  const amount = parseNumber(draft.amount);
  if (paid && draft.amount.trim() === '') errors.amount = paidRequired ? 'Replacements are always paid: add the amount.' : 'Add the amount.';
  else if (paid && Number.isNaN(amount)) errors.amount = 'Enter the amount as a number, like 250 or 99.50.';
  if (paid && draft.currency === '') errors.currency = 'Choose a currency.';
  if (paid && draft.basis === '') errors.basis = 'Choose how it’s paid.';

  const common = {
    title: draft.title.trim(),
    description: draft.description.trim(),
    location: draft.location.trim(),
    musiciansNeeded,
    contact,
    ...(draft.eventDate ? { eventDate: draft.eventDate } : {}),
    ...(draft.startTime ? { startTime: draft.startTime } : {}),
    ...(draft.endTime ? { endTime: draft.endTime } : {}),
    ...(draft.timeZone ? { timeZone: draft.timeZone } : {}),
  };
  const paidCompensation = {
    paid: true as const,
    amount,
    currency: draft.currency || 'USD',
    basis: draft.basis || 'per-musician',
  };

  let input: OpportunityInput;
  switch (type) {
    case 'gig':
    case 'collaboration': {
      const compensation = paid ? paidCompensation : { paid: false as const };
      input =
        type === 'gig'
          ? { ...common, type, eventDate: common.eventDate ?? '', startTime: common.startTime ?? '', roles: parseTags(draft.roles), compensation }
          : { ...common, type, roles: parseTags(draft.roles), genres: parseTags(draft.genres), compensation };
      break;
    }
    case 'jam': {
      const hasFee = draft.feeAmount.trim() !== '';
      const feeAmount = parseNumber(draft.feeAmount);
      if (hasFee && Number.isNaN(feeAmount)) errors.feeAmount = 'Enter the fee as a number, like 10.';
      if (hasFee && draft.feeCurrency === '') errors.feeCurrency = 'Choose a currency.';
      input = {
        ...common,
        type,
        eventDate: common.eventDate ?? '',
        startTime: common.startTime ?? '',
        roles: parseTags(draft.roles),
        genres: parseTags(draft.genres),
        compensation: { paid: false },
        ...(hasFee ? { participationFee: { amount: feeAmount, currency: draft.feeCurrency || 'USD' } } : {}),
      };
      break;
    }
    case 'replacement': {
      const replacedRole = draft.replacedRole.trim();
      input = {
        ...common,
        type,
        eventDate: common.eventDate ?? '',
        startTime: common.startTime ?? '',
        replacedRole,
        roles: replacedRole ? [replacedRole] : [],
        originalGigDetails: draft.originalGigDetails.trim(),
        compensation: paidCompensation,
      };
      break;
    }
  }

  // The shared rules add anything not already reported for that field.
  const shared = validateOpportunityInput(input, now);
  const all: OpportunityErrors = { ...shared, ...errors };
  return Object.keys(all).length === 0 ? { ok: true, input } : { ok: false, errors: all };
}
