import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_NOW } from '../test/demo';
import { callEntryLabel } from '../utils/messaging';
import {
  answerCall,
  cancelCall,
  declineCall,
  endCall,
  getCallCapabilities,
  settleOrphanedCalls,
  simulateIncomingCall,
  startCall,
  subscribeToCall,
  subscribeToIncomingCalls,
} from './calls';
import { CALL_TIMING } from './demo/scripts';
import { blockUser, getMessages, getUnreadTotal, listConversations, updatePrivacySettings } from './messaging';
import { setCurrentUserId } from './session';
import { store } from './store';

// The call state machine (specs/stage-1.md §14.4; specs/product.md §12.2).

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(MOCK_NOW.getTime() + 60_000), toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

async function lastEntry(conversationId: string) {
  const messages = await getMessages(conversationId);
  const last = messages.at(-1);
  return last?.kind === 'call' && last.call ? callEntryLabel(last.call) : undefined;
}

describe('outgoing calls', () => {
  it('offers in-app calls in Stage 1', () => {
    expect(getCallCapabilities()).toEqual({ inAppCalls: true, meetingLinks: false });
  });

  it('rings, connects after 3 s, and ends with a "Video call · m:ss" entry of the real length', async () => {
    const call = await startCall('cv-kofi', 'video');
    expect(call).toMatchObject({ status: 'ringing', callerId: 'u1', calleeId: 'u2', peer: { name: 'Kofi Mensah' } });
    const updates: string[] = [];
    const stop = subscribeToCall(call.id, (c) => updates.push(c.status));

    await vi.advanceTimersByTimeAsync(CALL_TIMING.connectAfterMs);
    expect(updates).toEqual(['ongoing']);
    await vi.advanceTimersByTimeAsync(134_000);
    const ended = await endCall(call.id);
    stop();
    expect(ended).toMatchObject({ status: 'ended', durationSeconds: 134 });
    expect(await lastEntry('cv-kofi')).toBe('Video call · 2:14');
  });

  it('is "Cancelled" when hung up before it connects', async () => {
    const call = await startCall('cv-kofi', 'voice');
    await cancelCall(call.id);
    await vi.advanceTimersByTimeAsync(CALL_TIMING.connectAfterMs);
    expect(store.calls.find((c) => c.id === call.id)?.status).toBe('cancelled');
    expect(await lastEntry('cv-kofi')).toBe('Cancelled');
  });

  it('refuses a second call, a blocked person, and someone whose settings don’t allow it', async () => {
    const call = await startCall('cv-kofi', 'voice');
    await expect(startCall('cv-sofia', 'voice')).rejects.toThrow('You’re already in a call');
    await endCall(call.id);

    await blockUser('u3');
    await expect(startCall('cv-sofia', 'voice')).rejects.toThrow('You blocked Sofia Reyes');
    await expect(startCall('cv-sam', 'voice')).rejects.toThrow("Accept Sam O'Brien's message to reply");
  });
});

describe('incoming calls (demo tools)', () => {
  it('rings for me; Accept connects and End records it', async () => {
    const seen: string[] = [];
    const stop = subscribeToIncomingCalls((c) => seen.push(c.peer.name));
    const call = simulateIncomingCall('u3', 'voice');
    stop();
    expect(seen).toEqual(['Sofia Reyes']);
    expect(call).toMatchObject({ conversationId: 'cv-sofia', callerId: 'u3', status: 'ringing' });
    await answerCall(call.id);
    await vi.advanceTimersByTimeAsync(65_000);
    await endCall(call.id);
    expect(await lastEntry('cv-sofia')).toBe('Voice call · 1:05');
  });

  it('adds "Declined" when declined; answered and declined calls aren’t unread, missed ones are', async () => {
    const before = await getUnreadTotal();
    const call = simulateIncomingCall('u3', 'video');
    await declineCall(call.id);
    expect(await lastEntry('cv-sofia')).toBe('Declined');
    const answered = simulateIncomingCall('u3', 'voice');
    await answerCall(answered.id);
    await endCall(answered.id);
    expect(await getUnreadTotal()).toBe(before);
  });

  it('rejects, rather than throws, for an unknown call', async () => {
    await expect(endCall('nope')).rejects.toThrow('Call not found');
  });

  it('becomes an unread "Missed voice call" after 30 s', async () => {
    const before = await getUnreadTotal();
    simulateIncomingCall('u3', 'voice');
    await vi.advanceTimersByTimeAsync(CALL_TIMING.missedAfterMs);
    expect(await lastEntry('cv-sofia')).toBe('Missed voice call');
    expect(await getUnreadTotal()).toBe(before + 1);
  });

  it('creates an accepted conversation when there is none', async () => {
    // Kofi and Sofia are connected and have no conversation yet.
    setCurrentUserId('u3');
    const call = simulateIncomingCall('u2', 'voice');
    const conversation = (await listConversations()).find((c) => c.id === call.conversationId);
    // No messages until the call ends, so it isn't listed yet.
    expect(conversation).toBeUndefined();
    await declineCall(call.id);
    expect((await listConversations()).find((c) => c.id === call.conversationId)).toMatchObject({ requestState: 'accepted', preview: 'Declined' });
  });

  it('is refused when I’ve turned calls off, or blocked the caller', async () => {
    await updatePrivacySettings({ whoCanCall: 'nobody' });
    // Lena started her conversation with Sofia, so Sofia can still call her…
    const sofia = simulateIncomingCall('u3', 'voice');
    await declineCall(sofia.id);
    // …but The Velvet Static started theirs, so Lena's "Nobody" applies.
    expect(() => simulateIncomingCall('u7', 'voice')).toThrow("The Velvet Static can’t call: Lena Park isn't accepting calls");
    await blockUser('u2');
    expect(() => simulateIncomingCall('u2', 'voice')).toThrow("Kofi Mensah can’t call: This person isn't accepting calls");
  });
});

describe('after a refresh', () => {
  it('closes calls saved while ringing or connected, with an entry', async () => {
    // Rows as a reload would find them: saved, with no timer running.
    store.calls.push(
      { id: 'saved-ringing', conversationId: 'cv-aiko', callerId: 'u5', calleeId: 'u1', type: 'voice', status: 'ringing', createdAt: new Date().toISOString() },
      { id: 'saved-ongoing', conversationId: 'cv-velvet', callerId: 'u1', calleeId: 'u7', type: 'video', status: 'ongoing', createdAt: new Date(Date.now() - 70_000).toISOString(), startedAt: new Date(Date.now() - 60_000).toISOString() },
    );
    settleOrphanedCalls();
    expect(store.calls.find((c) => c.id === 'saved-ringing')?.status).toBe('missed');
    expect(store.calls.find((c) => c.id === 'saved-ongoing')).toMatchObject({ status: 'ended', durationSeconds: 60 });
    expect(await lastEntry('cv-aiko')).toBe('Missed voice call');
    expect(await lastEntry('cv-velvet')).toBe('Video call · 1:00');
  });

  it('leaves a call that is still running alone', async () => {
    const call = await startCall('cv-kofi', 'voice');
    settleOrphanedCalls();
    expect(store.calls.find((c) => c.id === call.id)?.status).toBe('ringing');
  });
});
