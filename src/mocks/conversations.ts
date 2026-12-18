import type { DemoClock } from '../services/demo/clock';
import type { Call, CallStatus, CallType, Conversation, ConversationMember, Message, MessageAudio, MessageImage } from '../types';
import { demoAudio, demoPhoto } from './demoMedia';

/**
 * Seeded conversations (specs/stage-1.md §14.8). Lena (u1) has 7: two with unread messages (Sofia,
 * Marisol), one with a photo and a voice message (Aiko), call entries (Kofi: a video call; Sofia: a
 * missed voice call), a request from Sam (u6), a long name and a long message (u9). Marisol (u11) has
 * 3, so the organizer persona's inbox isn't empty. The Messages tab starts at 2 + 3 unread + 1 request.
 */

type Side = 'owner' | 'peer';
type Content =
  | string
  | { image: MessageImage; text?: string }
  | { audio: MessageAudio }
  | { call: { type: CallType; status: Extract<CallStatus, 'ended' | 'missed' | 'declined' | 'cancelled'>; by: Side; seconds?: number } };
type Line = readonly [Side, Content];

interface Script {
  id: string;
  owner: string;
  peer: string;
  /** Who started it. */
  startedBy: Side;
  /** A message request from the peer, not yet accepted. */
  pendingRequest?: boolean;
  /** When the last line was sent, and the gap between lines. */
  endMinutesAgo: number;
  stepMinutes: number;
  /** The last N lines from the peer are unread for the owner. */
  unreadForOwner?: number;
  lines: readonly Line[];
}

const SCRIPTS: readonly Script[] = [
  {
    id: 'cv-kofi',
    owner: 'u1',
    peer: 'u2',
    startedBy: 'peer',
    endMinutesAgo: 60 * 20,
    stepMinutes: 95,
    lines: [
      ['peer', 'Yo Lena! Heard the trio set at Blue Lantern. That reharm on the last tune 🔥'],
      ['owner', 'Thank you! That was a happy accident at soundcheck, honestly.'],
      ['peer', 'The best ones are. Any chance you’d lay some Rhodes on a beat I’m finishing?'],
      ['owner', 'Send it over, I’d love to hear it.'],
      ['peer', 'Bouncing it now. 92 BPM, F minor, very dusty.'],
      ['owner', 'Got it. The bridge is begging for a ninth chord.'],
      ['peer', { call: { type: 'video', status: 'ended', by: 'peer', seconds: 134 } }],
      ['peer', 'That call helped a lot. Let me cut the arrangement down.'],
      ['owner', 'Sounds good. I can track at home on Thursday.'],
      ['peer', 'Perfect. No rush.'],
      ['owner', 'Sending stems by the weekend.'],
      ['peer', 'Legend. 🙏'],
    ],
  },
  {
    id: 'cv-sofia',
    owner: 'u1',
    peer: 'u3',
    startedBy: 'owner',
    endMinutesAgo: 35,
    stepMinutes: 240,
    unreadForOwner: 2,
    lines: [
      ['owner', 'Sofia! Loved "Paper Lanterns". Would you sing on one of my originals?'],
      ['peer', 'Oh, I’d be honoured. What’s the tune?'],
      ['owner', '"Blue Hour". It’s a slow ballad, key of D♭ for now.'],
      ['peer', 'D♭ might sit a little low for me. Could we try E♭?'],
      ['owner', 'Of course, I’ll rewrite the chart.'],
      ['peer', { call: { type: 'voice', status: 'missed', by: 'peer' } }],
      ['owner', 'Sorry I missed your call, I was teaching. Tomorrow evening?'],
      ['peer', 'Tomorrow works. I wrote a second verse, by the way.'],
      ['peer', 'I just sent the lyric sheet, let me know what you think!'],
      ['peer', 'Also: are you around for a run-through next week?'],
    ],
  },
  {
    id: 'cv-marisol',
    owner: 'u1',
    peer: 'u11',
    startedBy: 'peer',
    endMinutesAgo: 90,
    stepMinutes: 300,
    unreadForOwner: 3,
    lines: [
      ['peer', 'Hi Lena, Marisol from The Lantern Room. Your trio came highly recommended.'],
      ['owner', 'Hi Marisol! Thanks for reaching out.'],
      ['peer', 'We’re programming our late-night jazz nights. Would you play a set?'],
      ['owner', 'I’d love to. What’s the format?'],
      ['peer', 'Two 45-minute sets, 10 PM start, house piano (a 1960s Steinway B).'],
      ['owner', 'That piano alone is worth the trip. What does it pay?'],
      ['peer', '$250 per musician plus a dinner, and we film the second set.'],
      ['owner', 'That works. Can I bring my own bassist?'],
      ['peer', 'Absolutely. Can you send a short bio for the listing?'],
      ['owner', 'Sure, I’ll send it tonight.'],
      ['peer', 'Got the bio, thank you!'],
      ['peer', 'One more thing: could you do a 20-minute soundcheck at 8:30?'],
      ['peer', 'And let me know if you’d like me to save a table for guests.'],
    ],
  },
  {
    id: 'cv-aiko',
    owner: 'u1',
    peer: 'u5',
    startedBy: 'owner',
    endMinutesAgo: 60 * 26,
    stepMinutes: 180,
    lines: [
      ['owner', 'Aiko, your tritone sub question made my week. Want to trade arrangements?'],
      ['peer', 'Yes please! I’m writing string parts for a quartet this month.'],
      ['peer', { image: demoPhoto(3), text: 'Here’s my set list for Friday.' }],
      ['owner', 'Gorgeous handwriting, and a brave opener.'],
      ['owner', { audio: demoAudio(0, 12) }],
      ['peer', 'That voicing! Can I steal it for the viola part?'],
      ['owner', 'Steal away.'],
      ['peer', { audio: demoAudio(1, 9) }],
      ['owner', 'Love it. Let’s record both next month.'],
    ],
  },
  {
    id: 'cv-velvet',
    owner: 'u1',
    peer: 'u7',
    startedBy: 'peer',
    endMinutesAgo: 60 * 24 * 4,
    stepMinutes: 210,
    lines: [
      ['peer', 'Hey Lena, we need keys for a one-off cover set. Interested?'],
      ['owner', 'What’s the set?'],
      ['peer', 'Mostly 80s synth-pop. Very silly, very loud.'],
      ['owner', 'I’m in for silly and loud.'],
      ['peer', 'Brilliant. Rehearsal is Wednesday at our place.'],
      ['owner', 'I’ll bring the Juno.'],
      ['peer', 'The Juno!! Our drummer just cheered.'],
      ['owner', 'See you then.'],
    ],
  },
  {
    // Edge case: a very long name, and a very long message.
    id: 'cv-collective',
    owner: 'u1',
    peer: 'u9',
    startedBy: 'peer',
    endMinutesAgo: 60 * 24 * 9,
    stepMinutes: 360,
    lines: [
      ['peer', 'Hello from the Collective! We’re looking for a pianist for our season-opening concert.'],
      ['owner', 'Hello! Tell me more.'],
      [
        'peer',
        'Here is everything in one place, so nothing gets lost: three rehearsals in the big hall (the first is a read-through, the second a full run with strings, the third a dress rehearsal with the horns and lights), a programme of Brahms, two new commissions and a film-music medley, a concert of about two hours with an interval, black concert dress, charts sent at least two weeks ahead, parking behind the hall, and a fee that we will confirm once the venue signs. We would love you to play the piano part in the second commission, which has a long cadenza near the end.',
      ],
      ['owner', 'That sounds wonderful. Could you send the cadenza first?'],
      ['peer', 'Of course. The composer is still revising it, but a draft is on the way.'],
      ['owner', 'Thanks! I’ll look at it this week.'],
      ['peer', 'Wonderful. We’ll keep you posted on the dates.'],
      ['owner', 'Perfect.'],
    ],
  },
  {
    // A message request from a non-connection (product §12.3): one message until Lena accepts.
    id: 'cv-sam',
    owner: 'u1',
    peer: 'u6',
    startedBy: 'peer',
    pendingRequest: true,
    endMinutesAgo: 60 * 5,
    stepMinutes: 1,
    lines: [['peer', 'Hi Lena! I teach folk guitar in Galway and I’m curious about jazz piano lessons online. Do you teach?']],
  },
  {
    id: 'cv-marisol-velvet',
    owner: 'u11',
    peer: 'u7',
    startedBy: 'owner',
    endMinutesAgo: 60 * 30,
    stepMinutes: 200,
    lines: [
      ['owner', 'Hey Velvet Static, want a Saturday headline slot at The Lantern Room?'],
      ['peer', 'Always. What’s the date?'],
      ['owner', 'Next month, doors at 8. Door split 70/30 in your favour.'],
      ['peer', 'Deal. Can we bring our own sound engineer?'],
      ['owner', 'Yes, they can use the house desk.'],
      ['peer', 'Amazing. Posters coming your way.'],
      ['owner', 'Perfect, I’ll put them up this week.'],
      ['peer', 'See you then!'],
    ],
  },
  {
    id: 'cv-marisol-dmitri',
    owner: 'u11',
    peer: 'u4',
    startedBy: 'peer',
    endMinutesAgo: 60 * 50,
    stepMinutes: 150,
    lines: [
      ['peer', 'Hi Marisol, could the bass workshop use the back room on a Sunday?'],
      ['owner', 'Hi Dmitri! Sundays from 2 PM are free.'],
      ['peer', 'Great. About twelve people, mostly beginners.'],
      ['owner', 'The room fits fifteen. Do you need amps?'],
      ['peer', 'Two small combos would be perfect.'],
      ['owner', 'Done. I’ll list it as a workshop.'],
      ['peer', 'Thank you!'],
      ['owner', 'My pleasure. See you Sunday.'],
    ],
  },
];

export interface SeededMessaging {
  conversations: Conversation[];
  conversationMembers: ConversationMember[];
  messages: Message[];
  calls: Call[];
}

export function buildMessaging(t: DemoClock): SeededMessaging {
  const result: SeededMessaging = { conversations: [], conversationMembers: [], messages: [], calls: [] };

  for (const script of SCRIPTS) {
    const userOf = (side: Side) => (side === 'owner' ? script.owner : script.peer);
    const count = script.lines.length;
    const minutesAgo = (index: number) => script.endMinutesAgo + (count - 1 - index) * script.stepMinutes;
    const timeOf = (index: number) => t.ago({ minutes: minutesAgo(index) });

    script.lines.forEach(([side, content], index) => {
      const base = { id: `${script.id}-m${String(index + 1)}`, conversationId: script.id, senderId: userOf(side), createdAt: timeOf(index) };
      if (typeof content === 'string') {
        result.messages.push({ ...base, kind: 'text', text: content });
      } else if ('image' in content) {
        result.messages.push({ ...base, kind: 'image', image: content.image, ...(content.text ? { text: content.text } : {}) });
      } else if ('audio' in content) {
        result.messages.push({ ...base, kind: 'audio', audio: content.audio });
      } else {
        const { type, status, by, seconds } = content.call;
        const callId = `${script.id}-call${String(index + 1)}`;
        const callerId = userOf(by);
        const endedAt = timeOf(index);
        const answered = status === 'ended';
        const ringStart = new Date(Date.parse(endedAt) - ((seconds ?? 0) + 20) * 1000).toISOString();
        result.calls.push({
          id: callId,
          conversationId: script.id,
          callerId,
          calleeId: callerId === script.owner ? script.peer : script.owner,
          type,
          status,
          createdAt: ringStart,
          ...(answered ? { startedAt: new Date(Date.parse(endedAt) - (seconds ?? 0) * 1000).toISOString() } : {}),
          endedAt,
          ...(answered ? { durationSeconds: seconds ?? 0 } : {}),
        });
        result.messages.push({ ...base, senderId: callerId, kind: 'call', callId });
      }
    });

    const first = timeOf(0);
    const last = timeOf(count - 1);
    result.conversations.push({
      id: script.id,
      kind: 'direct',
      createdBy: userOf(script.startedBy),
      createdAt: first,
      lastActivityAt: last,
      requestState: script.pendingRequest ? 'pending' : 'accepted',
      ...(script.pendingRequest ? { requestedBy: userOf(script.startedBy) } : {}),
    });
    // The owner has read everything but the last N lines; the peer has read everything.
    const unread = script.unreadForOwner ?? 0;
    const ownerReadIndex = count - 1 - unread;
    result.conversationMembers.push(
      {
        conversationId: script.id,
        userId: script.owner,
        joinedAt: first,
        ...(script.pendingRequest || ownerReadIndex < 0 ? {} : { lastReadAt: timeOf(ownerReadIndex) }),
      },
      { conversationId: script.id, userId: script.peer, joinedAt: first, lastReadAt: last },
    );
  }
  return result;
}
