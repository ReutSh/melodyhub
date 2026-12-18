import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_NOW } from '../test/demo';
import * as delayModule from './delay';
import { REPLY_TIMING, replyLine } from './demo/scripts';
import type { ConversationEvent } from './messaging';
import {
  acceptRequest,
  blockUser,
  deleteConversation,
  getContactPermissions,
  getConversation,
  getMessages,
  getUnreadTotal,
  listConversations,
  markConversationRead,
  MessagingPermissionError,
  openDirectConversation,
  reportUser,
  sendMessage,
  subscribeToConversation,
  subscribeToInbox,
  unblockUser,
  updatePrivacySettings,
} from './messaging';
import { setCurrentUserId } from './session';
import { resetStore, store } from './store';

// Specs: specs/stage-1.md §14.4, §14.7, §14.8; specs/product.md §12.

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(MOCK_NOW.getTime() + 60_000), toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('inbox', () => {
  it('lists Lena’s conversations newest first, with the request flagged and unread counts', async () => {
    const inbox = await listConversations();
    expect(inbox.map((c) => c.id)).toEqual(['cv-sofia', 'cv-marisol', 'cv-sam', 'cv-kofi', 'cv-aiko', 'cv-velvet', 'cv-collective']);
    expect(inbox.find((c) => c.id === 'cv-sam')).toMatchObject({ incomingRequest: true, requestState: 'pending' });
    expect(inbox.filter((c) => c.unreadCount > 0 && !c.incomingRequest).map((c) => [c.id, c.unreadCount])).toEqual([
      ['cv-sofia', 2],
      ['cv-marisol', 3],
    ]);
    expect(inbox.find((c) => c.id === 'cv-kofi')?.peer.name).toBe('Kofi Mensah');
  });

  it('counts unread messages plus one per request for the tab, and agrees with the rows', async () => {
    const inbox = await listConversations();
    const fromRows = inbox.reduce((sum, c) => sum + (c.incomingRequest ? 1 : c.unreadCount), 0);
    expect(await getUnreadTotal()).toBe(6);
    expect(fromRows).toBe(6);
  });

  it('previews photos, voice messages and calls in words', async () => {
    const inbox = await listConversations();
    expect(inbox.find((c) => c.id === 'cv-kofi')?.preview).toBe('Legend. 🙏');
    const kofi = await getMessages('cv-kofi');
    expect(kofi.find((m) => m.kind === 'call')?.call).toMatchObject({ type: 'video', status: 'ended', durationSeconds: 134 });
  });

  it('shows Marisol her own conversations', async () => {
    setCurrentUserId('u11');
    const inbox = await listConversations();
    expect(inbox.map((c) => c.peer.id).sort()).toEqual(['u1', 'u4', 'u7']);
  });
});

describe('a conversation', () => {
  it('is not found for someone who isn’t in it', async () => {
    expect(await getConversation('cv-kofi')).not.toBeNull();
    setCurrentUserId('u5');
    expect(await getConversation('cv-kofi')).toBeNull();
    await expect(getMessages('cv-kofi')).rejects.toThrow('Conversation not found');
  });

  it('pages messages: the newest first page, then earlier ones', async () => {
    const latest = await getMessages('cv-kofi', { limit: 5 });
    expect(latest).toHaveLength(5);
    expect(latest.at(-1)?.kind === 'text' && latest.at(-1)).toMatchObject({ text: 'Legend. 🙏' });
    const earlier = await getMessages('cv-kofi', { before: latest[0]?.createdAt ?? '', limit: 50 });
    expect(earlier).toHaveLength(7);
    expect(earlier.every((m) => m.createdAt < (latest[0]?.createdAt ?? ''))).toBe(true);
  });

  it('marks it read, which updates the tab total', async () => {
    const events: number[] = [];
    const stop = subscribeToInbox((event) => events.push(event.unreadTotal));
    await markConversationRead('cv-sofia');
    stop();
    expect(events).toEqual([4]);
    expect((await listConversations()).find((c) => c.id === 'cv-sofia')?.unreadCount).toBe(0);
  });
});

describe('sending and the scripted reply', () => {
  it('stores the message, then the other person reads, types and replies on schedule', async () => {
    const events: ConversationEvent[] = [];
    const stop = subscribeToConversation('cv-kofi', (event) => events.push(event));
    const sent = await sendMessage('cv-kofi', { kind: 'text', text: 'Are you free for a session Friday?' });
    expect(sent).toMatchObject({ kind: 'text', senderId: 'u1' });
    expect(events.map((e) => e.type)).toEqual(['message.created']);

    await vi.advanceTimersByTimeAsync(REPLY_TIMING.readAfterMs);
    expect(events.at(-1)).toMatchObject({ type: 'member.read', userId: 'u2' });
    const details = await getConversation('cv-kofi');
    expect((details?.peerLastReadAt ?? '') >= sent.createdAt).toBe(true);

    await vi.advanceTimersByTimeAsync(REPLY_TIMING.typingAfterMs - REPLY_TIMING.readAfterMs);
    expect(events.at(-1)).toEqual({ type: 'typing.changed', userId: 'u2', typing: true });

    await vi.advanceTimersByTimeAsync(REPLY_TIMING.replyAfterMs - REPLY_TIMING.typingAfterMs);
    stop();
    const reply = events.at(-1);
    expect(reply?.type === 'message.created' && reply.message).toMatchObject({ senderId: 'u2', kind: 'text' });
    expect(events.some((e) => e.type === 'typing.changed' && !e.typing)).toBe(true);
    const messages = await getMessages('cv-kofi');
    expect(messages.at(-1)).toMatchObject({ senderId: 'u2', text: replyLine('u2', 6) });
  });

  it('replies once to a burst of messages', async () => {
    await sendMessage('cv-kofi', { kind: 'text', text: 'One' });
    await vi.advanceTimersByTimeAsync(500);
    await sendMessage('cv-kofi', { kind: 'text', text: 'Two' });
    await vi.advanceTimersByTimeAsync(REPLY_TIMING.replyAfterMs + 100);
    const replies = (await getMessages('cv-kofi')).slice(-3);
    expect(replies.map((m) => m.senderId)).toEqual(['u1', 'u1', 'u2']);
  });

  it('doesn’t reply after a reset', async () => {
    await sendMessage('cv-kofi', { kind: 'text', text: 'Hello?' });
    resetStore(MOCK_NOW);
    await vi.advanceTimersByTimeAsync(REPLY_TIMING.replyAfterMs + 100);
    expect((await getMessages('cv-kofi')).some((m) => m.kind === 'text' && m.text === 'Hello?')).toBe(false);
    expect((await getMessages('cv-kofi')).at(-1)).toMatchObject({ text: 'Legend. 🙏' });
  });

  it('leaves nothing behind when the send fails', async () => {
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValueOnce(new Error('Simulated network error'));
    const before = store.messages.length;
    await expect(sendMessage('cv-kofi', { kind: 'text', text: 'Lost' })).rejects.toThrow('Simulated network error');
    expect(store.messages).toHaveLength(before);
  });

  it('marks my own message as read by me, so it never counts as unread', async () => {
    await markConversationRead('cv-sofia');
    await sendMessage('cv-sofia', { kind: 'text', text: 'See you then' });
    expect(await getUnreadTotal()).toBe(4);
  });
});

describe('requests (product §12.3)', () => {
  it('lets the recipient accept a request, which moves it into the inbox', async () => {
    const before = await getConversation('cv-sam');
    expect(before?.canMessage).toEqual({ allowed: false, reason: "Accept Sam O'Brien's message to reply" });
    expect(before?.incomingRequest).toBe(true);
    await acceptRequest('cv-sam');
    const after = await getConversation('cv-sam');
    expect(after?.conversation.requestState).toBe('accepted');
    expect(after?.canMessage).toEqual({ allowed: true });
    expect(await getUnreadTotal()).toBe(5);
  });

  it('lets the sender send one message until it’s accepted', async () => {
    setCurrentUserId('u6');
    const details = await getConversation('cv-sam');
    expect(details?.canMessage).toEqual({ allowed: false, reason: 'You can send more once Lena Park accepts' });
    await expect(sendMessage('cv-sam', { kind: 'text', text: 'Hello again?' })).rejects.toThrow(MessagingPermissionError);
  });

  it('makes a new conversation with a non-connection a request, with one message allowed', async () => {
    setCurrentUserId('u6');
    const opened = await openDirectConversation('u3');
    expect(opened.requestState).toBe('pending');
    await sendMessage(opened.id, { kind: 'text', text: 'Hi Sofia!' });
    await expect(sendMessage(opened.id, { kind: 'text', text: 'Hi again!' })).rejects.toThrow('You can send more once Sofia Reyes accepts');
    await vi.advanceTimersByTimeAsync(REPLY_TIMING.replyAfterMs + 100);
    expect(await getMessages(opened.id)).toHaveLength(1);
    setCurrentUserId('u3');
    const inbox = await listConversations();
    expect(inbox.find((c) => c.id === opened.id)).toMatchObject({ incomingRequest: true });
  });

  it('opens the existing conversation instead of a second one, and starts accepted with a connection', async () => {
    expect((await openDirectConversation('u2')).id).toBe('cv-kofi');
    // Sofia and Kofi are connected and have no conversation yet.
    setCurrentUserId('u3');
    const opened = await openDirectConversation('u2');
    expect(opened.requestState).toBe('accepted');
  });

  it('lets the recipient delete a request', async () => {
    await deleteConversation('cv-sam');
    expect(await getConversation('cv-sam')).toBeNull();
    expect(await getUnreadTotal()).toBe(5);
  });
});

describe('privacy settings and blocks (product §12.3)', () => {
  it('refuses a new conversation when their settings don’t allow it, with the reason', async () => {
    // Dmitri (u4): connections only; Lena isn't connected to him.
    await expect(openDirectConversation('u4')).rejects.toThrow('Dmitri Volkov only accepts messages from connections');
    // Maximiliana (u8): nobody.
    await expect(openDirectConversation('u8')).rejects.toThrow(MessagingPermissionError);
    expect(await getContactPermissions('u8')).toEqual({
      canMessage: { allowed: false, reason: "Maximiliana Konstantinopoulou-Vanderbilt isn't accepting new messages" },
      canCall: { allowed: false, reason: "Maximiliana Konstantinopoulou-Vanderbilt isn't accepting calls" },
      hasConversation: false,
    });
  });

  it('allows no call to a non-connection before a conversation exists: it would be a request', async () => {
    // Noa (u10) accepts calls from connections only; with "Everyone" the first contact is still a request.
    store.users.forEach((u) => {
      if (u.id === 'u10') u.whoCanCall = 'everyone';
    });
    expect((await getContactPermissions('u10')).canCall).toEqual({ allowed: false, reason: 'Message Noa first: calls open once they accept' });
  });

  it('keeps conversations I started working both ways when I choose Nobody', async () => {
    // Lena started the conversation with Sofia.
    await updatePrivacySettings({ whoCanMessage: 'nobody', whoCanCall: 'nobody' });
    setCurrentUserId('u3');
    expect((await getConversation('cv-sofia'))?.canMessage).toEqual({ allowed: true });
    expect((await getConversation('cv-sofia'))?.canCall).toEqual({ allowed: true });
    // But nobody new can reach her.
    setCurrentUserId('u6');
    await expect(openDirectConversation('u1')).resolves.toMatchObject({ id: 'cv-sam' });
    setCurrentUserId('u4');
    await expect(openDirectConversation('u1')).rejects.toThrow("Lena Park isn't accepting new messages");
  });

  it('applies the call setting to calls in conversations the other person didn’t start', async () => {
    // Kofi started cv-kofi; Lena starts cv-sofia. Sofia allows connections, and they're connected.
    expect((await getConversation('cv-sofia'))?.canCall).toEqual({ allowed: true });
    setCurrentUserId('u3');
    await updatePrivacySettings({ whoCanCall: 'nobody' });
    setCurrentUserId('u1');
    expect((await getConversation('cv-sofia'))?.canCall).toEqual({ allowed: false, reason: "Sofia Reyes isn't accepting calls" });
  });

  it('stops both directions when blocked; the blocked person sees only "isn’t accepting"', async () => {
    await blockUser('u2');
    const mine = await getConversation('cv-kofi');
    expect(mine?.blockedByMe).toBe(true);
    expect(mine?.canMessage).toEqual({ allowed: false, reason: 'You blocked Kofi Mensah' });
    await expect(sendMessage('cv-kofi', { kind: 'text', text: 'x' })).rejects.toThrow('You blocked Kofi Mensah');

    setCurrentUserId('u2');
    const theirs = await getConversation('cv-kofi');
    expect(theirs?.canMessage).toEqual({ allowed: false, reason: "This person isn't accepting messages" });
    expect(theirs?.canCall).toEqual({ allowed: false, reason: "This person isn't accepting calls" });

    setCurrentUserId('u1');
    await unblockUser('u2');
    expect((await getConversation('cv-kofi'))?.canMessage).toEqual({ allowed: true });
  });

  it('removes a pending request when its sender is blocked', async () => {
    await blockUser('u6');
    expect(await getConversation('cv-sam')).toBeNull();
    expect(store.blocks).toEqual([expect.objectContaining({ blockerId: 'u1', blockedId: 'u6' })]);
  });

  it('cancels a scripted reply when a block lands before it', async () => {
    await sendMessage('cv-kofi', { kind: 'text', text: 'Hello' });
    await blockUser('u2');
    await vi.advanceTimersByTimeAsync(REPLY_TIMING.replyAfterMs + 100);
    expect((await getMessages('cv-kofi')).at(-1)).toMatchObject({ senderId: 'u1', text: 'Hello' });
  });

  it('drops a block, a report or a privacy change that finishes after a reset', async () => {
    const resolvers: (() => void)[] = [];
    vi.spyOn(delayModule, 'simulateWrite').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    const pending = [blockUser('u2'), reportUser('u6', 'spam'), updatePrivacySettings({ whoCanMessage: 'nobody' })];
    resetStore(MOCK_NOW);
    resolvers.forEach((resolve) => {
      resolve();
    });
    for (const write of pending) await expect(write).rejects.toThrow('The demo data was reset while saving');
    expect(store.blocks).toEqual([]);
    expect(store.reports).toEqual([]);
    expect(store.users.find((u) => u.id === 'u1')?.whoCanMessage).toBe('everyone');
  });

  it('stores a report with the reason and trimmed note', async () => {
    await reportUser('u6', 'spam', '  sent me ads  ');
    expect(store.reports).toEqual([
      expect.objectContaining({ reporterId: 'u1', target: { type: 'user', userId: 'u6' }, reason: 'spam', note: 'sent me ads', status: 'open' }),
    ]);
  });
});
