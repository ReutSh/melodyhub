import type { DemoClock } from '../services/demo/clock';
import type { Opportunity } from '../types';

/**
 * Musician opportunities (specs/stage-1-improvements.md §8.2): at least 2 of each type,
 * events over the next three months (dates relative to now, specs/stage-1.md §14.2). Includes a paid and an unpaid gig, a remote collaboration, a jam
 * with a fee, a replacement with long gig details, and one with a long title and description.
 */
export function buildOpportunities(t: DemoClock): Opportunity[] {
  return [
    {
      id: 'o1',
      type: 'gig',
      authorId: 'u1',
      title: 'Bassist and drummer for a jazz trio residency',
      description:
        'My trio has a monthly Friday residency at a small Brooklyn listening room. Looking for an upright bassist and a drummer who love standards and can follow a loose set list. Two sets of 45 minutes.',
      ...t.scheduleOnWeekday(5, 30, '20:00', '23:00', 'America/New_York'), // a Friday
      location: 'Blue Lantern Room, Brooklyn, NY',
      musiciansNeeded: 2,
      roles: ['upright bass', 'drums'],
      compensation: { paid: true, amount: 250, currency: 'USD', basis: 'per-musician' },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 1, hours: 15 }),
    },
    {
      id: 'o2',
      type: 'gig',
      authorId: 'u6',
      title: 'Folk fundraiser: fiddle and harmony vocals',
      description:
        'Benefit night for the community music school. Volunteers only, but there is a great crowd, food, and a raffle. Need a fiddle player and someone for harmony vocals on 5 songs.',
      ...t.schedule(52, '18:30', undefined, 'America/Los_Angeles'),
      location: 'Riverside Community Hall, Portland, OR',
      musiciansNeeded: 2,
      roles: ['fiddle', 'harmony vocals'],
      compensation: { paid: false },
      contact: { method: 'email', value: 'sam.folk@example.com' },
      createdAt: t.ago({ days: 5, hours: 21 }),
    },
    {
      id: 'o3',
      type: 'collaboration',
      authorId: 'u2',
      title: 'Remote: vocalist for a lo-fi EP',
      description:
        'I have five finished beats for an EP and need a vocalist (R&B or neo-soul) to write and record toplines from home. Credits and an even split of streaming income.',
      location: 'Remote',
      musiciansNeeded: 1,
      roles: ['vocals', 'songwriting'],
      genres: ['lo-fi', 'R&B', 'neo-soul'],
      compensation: { paid: false },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 2, hours: 12 }),
    },
    {
      id: 'o4',
      type: 'collaboration',
      authorId: 'u7',
      title: 'String arranger for our next single',
      description:
        'We want a small string section on our next single and need someone to write the arrangement and, ideally, record it. Two weeks of back and forth, then one recording session.',
      ...t.schedule(86, '18:00', undefined, 'Europe/London'),
      location: 'Manchester, UK (or remote)',
      musiciansNeeded: 1,
      roles: ['string arranger', 'violin'],
      genres: ['indie rock', 'shoegaze'],
      compensation: { paid: true, amount: 600, currency: 'GBP', basis: 'flat-fee' },
      contact: { method: 'email', value: 'band@velvetstatic.example' },
      createdAt: t.ago({ days: 7, hours: 22, minutes: 30 }),
    },
    {
      id: 'o5',
      type: 'jam',
      authorId: 'u4',
      title: 'Monday metal jam',
      description:
        'Open jam for heavy music. Bring your own sticks, guitars and pedals; the backline (amps, kit, PA) is provided. Covers in the first hour, then whatever we make up.',
      ...t.scheduleOnWeekday(1, 26, '19:00', '22:00', 'Europe/Berlin'), // a Monday
      location: 'Rehearsal room 4, Berlin-Neukölln',
      musiciansNeeded: 8,
      roles: [],
      genres: ['metal', 'progressive'],
      participationFee: { amount: 10, currency: 'EUR' },
      compensation: { paid: false },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 4, hours: 1 }),
    },
    {
      id: 'o6',
      type: 'jam',
      authorId: 'u5',
      title: 'Chamber music reading session',
      description:
        'Sight-reading afternoon for string players: Haydn and Mozart quartets, nothing performed. Relaxed, friendly, coffee provided. Violas especially welcome.',
      ...t.schedule(67, '14:00', '17:00', 'Europe/Vienna'),
      location: 'Musikschule Wien, Vienna',
      musiciansNeeded: 6,
      roles: ['violin', 'viola', 'cello'],
      genres: ['classical'],
      compensation: { paid: false },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 10, hours: 18 }),
    },
    {
      id: 'o7',
      type: 'replacement',
      authorId: 'u7',
      title: 'Sub drummer for two UK club shows',
      description:
        'Our drummer is on paternity leave. We need a sub for two club shows on our UK tour. Songs are mid-tempo indie with a lot of floor-tom; charts and stems provided.',
      ...t.schedule(58, '21:00', '22:30', 'Europe/London'),
      location: 'The Deaf Institute, Manchester',
      musiciansNeeded: 1,
      replacedRole: 'drums',
      roles: ['drums'],
      originalGigDetails:
        'Two shows on consecutive nights: Manchester first, then Leeds. 14-song set, about 75 minutes, no click. One full rehearsal two days before the first show, 6–10 PM. Backline kit provided; bring your own cymbals and snare. Travel and a hotel night in Leeds are covered. Dress code: all black. Load-in 6 PM, soundcheck 7 PM.',
      compensation: { paid: true, amount: 300, currency: 'GBP', basis: 'per-performance' },
      contact: { method: 'phone', value: '+44 161 555 0123' },
      createdAt: t.ago({ days: 1, hours: 1, minutes: 30 }),
    },
    {
      id: 'o8',
      type: 'replacement',
      authorId: 'u3',
      title: 'Keys player to cover one wedding',
      description:
        'Our keys player double-booked. Need someone for a wedding set: pop and soul covers, mostly piano and organ sounds. Easy-going band, good food.',
      ...t.schedule(80, '16:00', '22:00', 'America/Chicago'),
      location: 'Hill Country Barn, Austin, TX',
      musiciansNeeded: 1,
      replacedRole: 'keys',
      roles: ['keys'],
      originalGigDetails: 'Ceremony at 4, two sets in the evening. Set list and charts in advance.',
      compensation: { paid: true, amount: 400, currency: 'USD', basis: 'flat-fee' },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 4, hours: 13, minutes: 15 }),
    },
    {
      // Edge case: a long title and a long description (specs/stage-1-improvements.md §3).
      id: 'o9',
      type: 'gig',
      authorId: 'u9',
      title: 'Twelve horn players, eight strings and one very patient upright bassist for a season-opening concert',
      description:
        'The Collective is putting on its biggest show yet: a full evening of new arrangements for horns, strings and rhythm section, in a converted warehouse with very good acoustics and very bad heating. We need twelve horn players (trumpets, trombones, saxophones and two French horns), eight string players, and an upright bassist who can read and keep their cool.\n\nRehearsals run across three evenings in the two weeks before the show. Parts are sent a month ahead, and you will get recordings of every chart. Expect a mix of big band, chamber pop and film music, with a few surprises.\n\nWe pay per musician and cover dinner on every rehearsal night. Bring layers.',
      ...t.schedule(73, '19:30', '22:30', 'Asia/Jerusalem'),
      location: 'Warehouse 9, Jaffa Port, Tel Aviv-Yafo',
      musiciansNeeded: 21,
      roles: ['trumpet', 'trombone', 'saxophone', 'French horn', 'violin', 'viola', 'cello', 'upright bass'],
      compensation: { paid: true, amount: 1200, currency: 'ILS', basis: 'per-musician' },
      contact: { method: 'email', value: 'collective@example.com' },
      createdAt: t.ago({ days: 6, hours: 22 }),
    },
    {
      id: 'o10',
      type: 'collaboration',
      authorId: 'u8',
      title: 'Cello and theremin duo, anyone?',
      description:
        'Half-serious, half-art-project: I want to record a few Bach movements with cello and theremin. Looking for a second player (any melody instrument) who finds this as funny and beautiful as I do.',
      location: 'Remote',
      musiciansNeeded: 1,
      roles: ['any melody instrument'],
      genres: ['classical', 'experimental'],
      compensation: { paid: false },
      contact: { method: 'message' },
      createdAt: t.ago({ days: 8, hours: 23, minutes: 45 }),
    },
  ];
}
