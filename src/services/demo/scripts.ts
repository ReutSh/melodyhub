/**
 * Scripted behaviour of the mock users (specs/stage-1.md §14.4). Constants, so tests can use fake timers.
 */

/** After you send: your message shows Read, then "{Name} is typing…", then their reply arrives. */
export const REPLY_TIMING = {
  readAfterMs: 1000,
  typingAfterMs: 1200,
  replyAfterMs: 3200,
} as const;

/** Calls: an outgoing call connects after 3 s; an incoming one is missed after 30 s. */
export const CALL_TIMING = {
  connectAfterMs: 3000,
  missedAfterMs: 30_000,
} as const;

/** Reply lines per user, used in turn. Users without their own lines use DEFAULT_REPLIES. */
export const REPLIES: Readonly<Record<string, readonly string[]>> = {
  u1: ['Sounds great, let me check my calendar.', 'Ha, love that.', 'Thanks! Talk soon.'],
  u2: ['For sure, I’m free most evenings this week.', 'Sending you a rough mix in a bit.', 'Let’s lock it in 🎛️'],
  u3: ['Yes! I’ll bring the new lyrics.', 'That key works much better for me.', 'Can’t wait to sing this one.'],
  u4: ['Good idea. I’ll bring the five-string.', 'Low end is covered.', 'See you at rehearsal.'],
  u5: ['Lovely, I’ll write it out tonight.', 'The viola part is almost done.', 'Let’s record it next week.'],
  u6: ['Thanks for getting back to me!', 'Online lessons would suit me perfectly.', 'I’ll send over some times.'],
  u7: ['Wicked. We’re in.', 'Bring the Juno, obviously.', 'Turn it up!'],
  u8: ['Thank you, I’ll get back to you shortly.', 'Noted with thanks.', 'Speak soon.'],
  u9: ['The whole ensemble says yes!', 'We’ll send the parts this week.', 'Wonderful, see you in the big hall.'],
  u10: ['Hi!', 'Sounds good.', 'Thanks.'],
  u11: ['Perfect, I’ll add you to the listing.', 'The Lantern Room would love that.', 'Great, I’ll confirm the details tomorrow.'],
};

export const DEFAULT_REPLIES: readonly string[] = ['Sounds good!', 'Thanks for the message.', 'Talk soon.'];

export function replyLine(userId: string, index: number): string {
  const lines = REPLIES[userId] ?? DEFAULT_REPLIES;
  return lines[index % lines.length] ?? DEFAULT_REPLIES[0] ?? '';
}
