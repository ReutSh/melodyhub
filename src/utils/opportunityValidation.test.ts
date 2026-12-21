import { describe, expect, it } from 'vitest';
import type { OpportunityInput } from '../types';
import { EMPTY_DRAFT, endsNextDay, parseOpportunityDraft, parseTags, validateOpportunityInput } from './opportunityValidation';
import type { OpportunityDraft } from './opportunityValidation';

const TODAY = new Date('2027-01-01T18:00:00.000Z');

const base: OpportunityDraft = {
  ...EMPTY_DRAFT,
  title: 'Drummer for a Friday gig',
  description: 'Two sets of soul covers in a small bar, charts provided.',
  eventDate: '2027-01-15',
  startTime: '20:00',
  timeZone: 'America/Chicago',
  location: 'The Corner Bar, Austin',
  musiciansNeeded: '1',
  contactMethod: 'message',
};

const drafts: Record<'gig' | 'collaboration' | 'jam' | 'replacement', OpportunityDraft> = {
  gig: { ...base, type: 'gig', roles: 'drums', paid: 'yes', amount: '150', currency: 'USD', basis: 'per-musician' },
  collaboration: { ...base, type: 'collaboration', eventDate: '', startTime: '', format: 'online', location: '', roles: 'vocals', genres: 'soul', paid: 'no' },
  jam: { ...base, type: 'jam', genres: 'blues', feeAmount: '5', feeCurrency: 'EUR' },
  replacement: {
    ...base,
    type: 'replacement',
    replacedRole: 'bass',
    originalGigDetails: 'Two sets, charts in advance, black clothes.',
    amount: '200',
    currency: 'USD',
    basis: 'flat-fee',
  },
};

function errorsOf(draft: OpportunityDraft) {
  const result = parseOpportunityDraft(draft, TODAY);
  return result.ok ? {} : result.errors;
}

function inputOf(draft: OpportunityDraft): OpportunityInput {
  const result = parseOpportunityDraft(draft, TODAY);
  if (!result.ok) throw new Error(`invalid: ${JSON.stringify(result.errors)}`);
  return result.input;
}

describe('parseOpportunityDraft: a valid draft of every type', () => {
  it('gig', () => {
    expect(inputOf(drafts.gig)).toMatchObject({
      type: 'gig',
      roles: ['drums'],
      musiciansNeeded: 1,
      compensation: { paid: true, amount: 150, currency: 'USD', basis: 'per-musician' },
      contact: { method: 'message' },
    });
  });

  it('collaboration: no date needed, unpaid', () => {
    const input = inputOf(drafts.collaboration);
    expect(input).toMatchObject({ type: 'collaboration', genres: ['soul'], compensation: { paid: false } });
    expect(input).not.toHaveProperty('eventDate');
  });

  it('jam: never paid, optional fee, roles may be empty (all welcome)', () => {
    expect(inputOf(drafts.jam)).toMatchObject({
      type: 'jam',
      roles: [],
      compensation: { paid: false },
      participationFee: { amount: 5, currency: 'EUR' },
    });
    expect(inputOf({ ...drafts.jam, feeAmount: '', feeCurrency: '' })).not.toHaveProperty('participationFee');
  });

  it('replacement: always paid, roles are the replaced role', () => {
    expect(inputOf(drafts.replacement)).toMatchObject({
      type: 'replacement',
      replacedRole: 'bass',
      roles: ['bass'],
      compensation: { paid: true, amount: 200, currency: 'USD', basis: 'flat-fee' },
    });
  });
});

describe('parseOpportunityDraft: conditional fields', () => {
  it('requires a type first', () => {
    expect(errorsOf(EMPTY_DRAFT)).toEqual({ type: 'Choose a type of opportunity.' });
  });

  it('reads only the chosen type’s fields: values kept from another type are ignored', () => {
    const switched: OpportunityDraft = { ...drafts.gig, type: 'jam', genres: 'funk', replacedRole: 'left over', originalGigDetails: 'x' };
    const input = inputOf(switched);
    expect(input).not.toHaveProperty('replacedRole');
    expect(input.type === 'jam' && input.compensation).toEqual({ paid: false }); // a gig's pay isn't carried into a jam
  });

  it('ignores pay fields left from a gig after switching to a jam, even invalid ones', () => {
    const leftover: OpportunityDraft = { ...drafts.gig, type: 'jam', genres: 'funk', paid: 'yes', amount: 'abc', currency: '', basis: '' };
    expect(parseOpportunityDraft(leftover, TODAY)).toMatchObject({ ok: true, input: { compensation: { paid: false } } });
  });

  it('hides pay amounts when unpaid: no amount, currency or basis is needed', () => {
    expect(errorsOf({ ...drafts.gig, paid: 'no', amount: '', currency: '', basis: '' })).toEqual({});
  });

  it('requires the amount, currency and basis when paid', () => {
    expect(errorsOf({ ...drafts.gig, amount: '', currency: '', basis: '' })).toEqual({
      amount: 'Add the amount.',
      currency: 'Choose a currency.',
      basis: 'Choose how it’s paid.',
    });
  });

  it('asks whether gigs and collaborations are paid', () => {
    expect(errorsOf({ ...drafts.gig, paid: '' }).paid).toBe('Say whether it’s paid.');
    expect(errorsOf({ ...drafts.collaboration, paid: '' }).paid).toBe('Say whether it’s paid.');
  });

  it('a replacement can’t be published without compensation', () => {
    expect(errorsOf({ ...drafts.replacement, paid: 'no', amount: '', currency: '', basis: '' })).toMatchObject({
      amount: 'Replacements are always paid: add the amount.',
      currency: 'Choose a currency.',
      basis: 'Choose how it’s paid.',
    });
  });

  it('a collaboration time needs a date; an end time needs a start time', () => {
    expect(errorsOf({ ...drafts.collaboration, startTime: '18:00' }).startTime).toBe('Add a date for this time, or clear the time.');
    expect(errorsOf({ ...drafts.collaboration, endTime: '18:00' }).endTime).toBe('Add a start time first.');
    expect(errorsOf({ ...drafts.collaboration, eventDate: '2027-02-01', startTime: '18:00' })).toEqual({});
    // A date needs a start time: times are stored as instants.
    expect(errorsOf({ ...drafts.collaboration, eventDate: '2027-02-01' }).startTime).toBe('Choose a start time.');
  });

  it('contact details depend on the method', () => {
    expect(errorsOf({ ...drafts.gig, contactMethod: '' }).contactMethod).toBe('Choose how people should contact you.');
    expect(errorsOf({ ...drafts.gig, contactMethod: 'email', contactValue: '' }).contactValue).toBe('Add your email address.');
    expect(errorsOf({ ...drafts.gig, contactMethod: 'phone', contactValue: '' }).contactValue).toBe('Add your phone number.');
    expect(inputOf({ ...drafts.gig, contactMethod: 'email', contactValue: ' me@example.com ' }).contact).toEqual({
      method: 'email',
      value: 'me@example.com',
    });
  });
});

describe('validation rules', () => {
  const field = (draft: OpportunityDraft, name: keyof OpportunityDraft) => errorsOf(draft)[name];

  it('title 5–100 and description 20–2000 characters, trimmed', () => {
    expect(field({ ...drafts.gig, title: '   ' }, 'title')).toBe('Add a title.');
    expect(field({ ...drafts.replacement, originalGigDetails: '' }, 'originalGigDetails')).toBe('Add a description of the original gig.');
    expect(field({ ...drafts.gig, title: ' Gig ' }, 'title')).toBe('Make the title at least 5 characters.');
    expect(field({ ...drafts.gig, title: 'x'.repeat(101) }, 'title')).toBe('Keep the title to 100 characters or fewer.');
    expect(field({ ...drafts.gig, title: 'x'.repeat(100) }, 'title')).toBeUndefined();
    expect(field({ ...drafts.gig, description: 'Too short.' }, 'description')).toBe('Make the description at least 20 characters.');
    expect(field({ ...drafts.gig, description: 'x'.repeat(2001) }, 'description')).toBe('Keep the description to 2000 characters or fewer.');
  });

  it('dates: required where the type needs one, real, and not in the past', () => {
    expect(field({ ...drafts.gig, eventDate: '' }, 'eventDate')).toBe('Choose a date.');
    expect(field({ ...drafts.gig, eventDate: '2027-02-30' }, 'eventDate')).toBe('Enter a real date.');
    expect(field({ ...drafts.gig, eventDate: '2026-12-31' }, 'eventDate')).toBe('Choose today or a later date.');
    expect(field({ ...drafts.gig, eventDate: '2027-01-01' }, 'eventDate')).toBeUndefined();
    expect(field({ ...drafts.gig, timeZone: '' }, 'timeZone')).toBe('Choose a time zone.');
    expect(field({ ...drafts.gig, timeZone: 'Mars/Olympus' }, 'timeZone')).toBe('Choose a time zone.');
  });

  it('times: valid HH:mm, required where needed; an earlier end time is the next day, the same time isn’t allowed', () => {
    expect(field({ ...drafts.jam, startTime: '' }, 'startTime')).toBe('Choose a start time.');
    expect(field({ ...drafts.jam, startTime: '25:00' }, 'startTime')).toBe('Enter a valid start time.');
    expect(field({ ...drafts.jam, endTime: '20:00' }, 'endTime')).toBe('The end time can’t be the same as the start time.');
    expect(field({ ...drafts.jam, endTime: '19:00' }, 'endTime')).toBeUndefined(); // overnight
    expect(field({ ...drafts.jam, endTime: '22:00' }, 'endTime')).toBeUndefined();
  });

  it('endsNextDay: only when the end time is earlier than the start', () => {
    expect(endsNextDay('22:00', '01:00')).toBe(true);
    expect(endsNextDay('20:00', '23:00')).toBe(false);
    expect(endsNextDay('20:00', '20:00')).toBe(false);
    expect(endsNextDay('20:00', '')).toBe(false);
  });

  it('musicians needed: a whole number from 1 to 50', () => {
    expect(field({ ...drafts.gig, musiciansNeeded: '' }, 'musiciansNeeded')).toBe('Enter how many musicians you need.');
    for (const bad of ['0', '51', '1.5', 'two', '-3', '1e1', '0x1A', '+5']) {
      expect(field({ ...drafts.gig, musiciansNeeded: bad }, 'musiciansNeeded'), bad).toBe('Enter a whole number from 1 to 50.');
    }
    expect(field({ ...drafts.gig, musiciansNeeded: '50' }, 'musiciansNeeded')).toBeUndefined();
  });

  it('amounts: positive, up to 1,000,000, at most 2 decimals', () => {
    expect(field({ ...drafts.gig, amount: '0' }, 'amount')).toBe('Enter an amount greater than 0.');
    expect(field({ ...drafts.gig, amount: '1000000.01' }, 'amount')).toBe('Enter an amount up to 1,000,000.');
    expect(field({ ...drafts.gig, amount: '10.555' }, 'amount')).toBe('Use at most 2 decimal places.');
    expect(field({ ...drafts.gig, amount: '$10' }, 'amount')).toBe('Enter the amount as a number, like 250 or 99.50.');
    // Amounts that aren't exact in binary floating point still count as 2 decimals.
    for (const ok of ['99.50', '19.99', '0.29', '1.1', '4.35', '0.07', '999999.99']) {
      expect(field({ ...drafts.gig, amount: ok }, 'amount'), ok).toBeUndefined();
    }
    expect(field({ ...drafts.jam, feeAmount: 'free' }, 'feeAmount')).toBe('Enter the fee as a number, like 10.');
    expect(field({ ...drafts.jam, feeCurrency: '' }, 'feeCurrency')).toBe('Choose a currency.');
  });

  it('email and phone formats', () => {
    for (const bad of ['me', 'me@', 'me@example', 'me @example.com']) {
      expect(field({ ...drafts.gig, contactMethod: 'email', contactValue: bad }, 'contactValue'), bad).toBe(
        'Enter an email address like name@example.com.',
      );
    }
    for (const bad of ['123456', '+1 (555) 123-4567-8901-23', 'call me']) {
      expect(field({ ...drafts.gig, contactMethod: 'phone', contactValue: bad }, 'contactValue'), bad).toBe(
        'Enter a phone number with 7 to 15 digits.',
      );
    }
    expect(field({ ...drafts.gig, contactMethod: 'phone', contactValue: '+44 161 555-0123' }, 'contactValue')).toBeUndefined();
  });

  it('role and genre minimums per type', () => {
    expect(field({ ...drafts.gig, roles: ' , ' }, 'roles')).toBe('List at least one instrument or role.');
    expect(field({ ...drafts.collaboration, roles: '' }, 'roles')).toBe('List at least one instrument or role.');
    expect(field({ ...drafts.collaboration, genres: '' }, 'genres')).toBe('List at least one genre.');
    expect(field({ ...drafts.jam, genres: '' }, 'genres')).toBe('List at least one genre.');
    expect(field({ ...drafts.jam, roles: '' }, 'roles')).toBeUndefined();
    expect(field({ ...drafts.replacement, replacedRole: '' }, 'replacedRole')).toBe('Say which instrument or role needs a sub.');
    // A missing replaced role is reported once, on the field the form shows, not also on `roles`.
    expect(field({ ...drafts.replacement, replacedRole: '' }, 'roles')).toBeUndefined();
    expect(field({ ...drafts.replacement, originalGigDetails: 'short' }, 'originalGigDetails')).toBe(
      'Make the description of the original gig at least 10 characters.',
    );
    expect(field({ ...drafts.gig, roles: Array.from({ length: 21 }, (_, i) => `r${String(i)}`).join(',') }, 'roles')).toBe('List up to 20 instruments or roles.');
  });

  it('location: required in person or hybrid, not online; a link only online', () => {
    expect(field({ ...drafts.gig, location: ' ' }, 'location')).toBe('Add a location.');
    expect(field({ ...drafts.gig, format: 'hybrid', location: '' }, 'location')).toBe('Add a location.');
    expect(field({ ...drafts.collaboration, location: '' }, 'location')).toBeUndefined();
    expect(field({ ...drafts.collaboration, onlineUrl: 'zoom' }, 'onlineUrl')).toBe('Enter a link that starts with https://');
    expect(field({ ...drafts.collaboration, onlineUrl: 'https://example.com/room' }, 'onlineUrl')).toBeUndefined();
  });

  it('deadline: a real day before it starts, at 23:59 unless a time is given', () => {
    expect(field({ ...drafts.gig, deadlineDate: '2027-01-14' }, 'deadlineDate')).toBeUndefined();
    expect(field({ ...drafts.gig, deadlineDate: '2027-01-15', deadlineTime: '20:00' }, 'deadlineDate')).toBe('The deadline must be before it starts.');
    expect(field({ ...drafts.gig, deadlineDate: '2026-12-31' }, 'deadlineDate')).toBe('Choose today or a later date.');
    expect(field({ ...drafts.gig, deadlineTime: '12:00' }, 'deadlineDate')).toBe('Add a date for the deadline, or clear its time.');
  });

  it('events: a kind, genres, a capacity or no limit, and an optional price', () => {
    const event: OpportunityDraft = { ...base, type: 'event', eventKind: 'workshop', genres: 'jazz', capacity: '12', musiciansNeeded: '' };
    expect(errorsOf(event)).toEqual({});
    expect(inputOf({ ...event, capacityLimit: 'none', capacity: '' })).toMatchObject({ capacity: null });
    expect(field({ ...event, capacity: '' }, 'capacity')).toBe('Enter how many people can come, or choose no limit.');
    expect(field({ ...event, capacity: '0' }, 'capacity')).toBe('Enter a whole number from 1 to 10,000, or choose no limit.');
    expect(field({ ...event, eventKind: '' }, 'eventKind')).toBe('Choose a show, workshop or open mic.');
    expect(field({ ...event, genres: '' }, 'genres')).toBe('List at least one genre.');
    expect(inputOf({ ...event, priceAmount: '15', priceCurrency: 'USD' })).toMatchObject({ price: { amount: 15, currency: 'USD' } });
    expect(field({ ...event, priceAmount: 'free' }, 'priceAmount')).toBe('Enter the price as a number, like 15.');
  });
});

describe('validateOpportunityInput (the server-side check)', () => {
  it('accepts every valid parsed draft', () => {
    for (const draft of Object.values(drafts)) {
      expect(validateOpportunityInput(inputOf(draft), TODAY)).toEqual({});
    }
  });

  it('rejects an unpaid replacement even if the type system is bypassed', () => {
    const input = { ...inputOf(drafts.replacement), compensation: { paid: false } } as unknown as OpportunityInput;
    expect(validateOpportunityInput(input, TODAY).amount).toBe('Replacements are always paid: add the amount.');
  });

  it('rejects a paid jam, and a replacement whose roles aren’t the replaced role', () => {
    const paidJam = { ...inputOf(drafts.jam), compensation: { paid: true, amount: 5, currency: 'USD', basis: 'hourly' } } as unknown as OpportunityInput;
    expect(validateOpportunityInput(paidJam, TODAY).paid).toBe('Jam sessions aren’t paid. Add a participation fee instead, if there is one.');
    const replacement = { ...inputOf(drafts.replacement), roles: ['bass', 'keys'] } as OpportunityInput;
    expect(validateOpportunityInput(replacement, TODAY).roles).toBe('A replacement lists only the role being replaced.');
  });

  it('rejects an unknown type or contact method', () => {
    expect(validateOpportunityInput({ ...inputOf(drafts.gig), type: 'party' } as unknown as OpportunityInput, TODAY)).toEqual({
      type: 'Choose a type of opportunity.',
    });
    expect(
      validateOpportunityInput({ ...inputOf(drafts.gig), contact: { method: 'fax' } } as unknown as OpportunityInput, TODAY).contactMethod,
    ).toBe('Choose how people should contact you.');
  });
});

describe('parseTags', () => {
  it('splits on commas, trims, collapses spaces and drops empties and duplicates', () => {
    expect(parseTags(' drums,  upright   bass ,, Drums, keys ')).toEqual(['drums', 'upright bass', 'keys']);
    expect(parseTags('')).toEqual([]);
  });
});

describe('editing: kept dates', () => {
  it('accepts a passed date or deadline when it is the saved one, and refuses a new past one', () => {
    const now = new Date('2027-03-01T12:00:00Z');
    const input = { ...inputOf(drafts.gig), eventDate: '2027-03-10', deadlineDate: '2027-02-20' };
    expect(validateOpportunityInput(input, now).deadlineDate).toBe('Choose today or a later date.');
    expect(validateOpportunityInput(input, now, { deadlineDate: '2027-02-20' }).deadlineDate).toBeUndefined();
    expect(validateOpportunityInput({ ...input, deadlineDate: '2027-02-21' }, now, { deadlineDate: '2027-02-20' }).deadlineDate).toBe(
      'Choose today or a later date.',
    );
  });
});
